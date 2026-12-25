/** The attempt as the height profile of a cycling stage: height is weight, colour is what is asked. */
import {
  BufferAttribute, BufferGeometry, Color, CustomBlending, Mesh, OneFactor, OneMinusSrcAlphaFactor, ShaderMaterial, Vector2,
} from 'three';
import { FORCES, type ChallengeDef } from '../contracts/index.ts';
import { forceColor, WARM } from './colors.ts';

export interface ProfileShape {
  /** Number of ticks. */
  length: number;
  /** Where each phase starts, in ticks, and the end. */
  edges: readonly number[];
  /** Height from 0 to 1 at a place in ticks. */
  height(tick: number): number;
  /** How the demand is divided over the four forces there; together 1. */
  shares(tick: number): [number, number, number, number];
}

const smooth = (t: number): number => { const x = Math.min(1, Math.max(0, t)); return x * x * (3 - 2 * x); };

export function profileShape(challenge: ChallengeDef): ProfileShape {
  const total = challenge.phases.map((phase) => phase.demand.reduce((a, b) => a + b, 0));
  const highest = Math.max(...total, 0.01);
  const edges = [0];
  for (const phase of challenge.phases) edges.push(edges.at(-1)! + phase.ticks);
  const length = edges.at(-1)!;
  /** The phase at a place, and how far it has blended into its neighbour near an edge. */
  const around = (tick: number, reach: number): { a: number; b: number; t: number } => {
    let i = 0;
    while (i < total.length - 1 && tick >= edges[i + 1]!) i++;
    const from = edges[i]!, to = edges[i + 1]!, wide = Math.min(reach, (to - from) / 2);
    if (tick < from + wide && i > 0) return { a: i - 1, b: i, t: smooth(0.5 + (tick - from) / (2 * wide)) };
    if (tick > to - wide && i < total.length - 1) return { a: i, b: i + 1, t: smooth(0.5 - (to - tick) / (2 * wide)) };
    return { a: i, b: i, t: 0 };
  };
  return {
    length, edges,
    height(tick) {
      const { a, b, t } = around(tick, 2.6);
      // Differences between phases count for more than they weigh, or a boss that never lets up is a plain.
      const steep = (weight: number): number => Math.pow(weight / highest, 1.7);
      const base = steep(total[a]!) * (1 - t) + steep(total[b]!) * t;
      // Small bumps, so it reads as a road through hills and not as a bar chart.
      const bump = 0.032 * Math.sin(tick * 0.52) + 0.014 * Math.sin(tick * 1.13 + 1);
      // Before the start and after the finish the land slopes down.
      const outside = smooth(Math.max(-tick, tick - length) / LEAD);
      return Math.min(1, Math.max(0.1, 0.2 + 0.74 * base + bump)) * (1 - 0.55 * outside);
    },
    shares(tick) {
      const { a, b, t } = around(tick, 0.7);
      return FORCES.map((_, f) =>
        (challenge.phases[a]!.demand[f]! / Math.max(0.01, total[a]!)) * (1 - t) + (challenge.phases[b]!.demand[f]! / Math.max(0.01, total[b]!)) * t,
      ) as [number, number, number, number];
    },
  };
}

const COLUMNS = 420;
/** Land before the start and after the finish, in ticks. */
export const LEAD = 6;

const tickAt = (column: number, length: number): number => (column / COLUMNS) * (length + 2 * LEAD) - LEAD;

/** The profile in CSS pixels: `place` says where it is, `walked` how far you are. */
export class ProfileMesh {
  readonly mesh: Mesh<BufferGeometry, ShaderMaterial>;
  private readonly scars: BufferAttribute;
  private readonly length: number;

  constructor(shape: ProfileShape) {
    this.length = shape.length;
    const count = (COLUMNS + 1) * 2;
    const along = new Float32Array(count * 3), shares = new Float32Array(count * 4), tops = new Float32Array(count);
    const index: number[] = [];
    for (let i = 0; i <= COLUMNS; i++) {
      const tick = tickAt(i, shape.length);
      for (const v of [0, 1]) {
        const k = i * 2 + v;
        along.set([tick / shape.length, v, 0], k * 3);
        shares.set(shape.shares(tick), k * 4);
        tops[k] = shape.height(tick);
      }
      if (i < COLUMNS) index.push(i * 2, i * 2 + 2, i * 2 + 1, i * 2 + 1, i * 2 + 2, i * 2 + 3);
    }
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new BufferAttribute(along, 3));
    geometry.setAttribute('shares', new BufferAttribute(shares, 4));
    geometry.setAttribute('top', new BufferAttribute(tops, 1));
    this.scars = new BufferAttribute(new Float32Array(count), 1);
    geometry.setAttribute('scar', this.scars);
    geometry.setIndex(index);
    this.mesh = new Mesh(geometry, new ShaderMaterial({
      transparent: true, depthTest: false, depthWrite: false,
      blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor,
      uniforms: {
        origin: { value: new Vector2() }, size: { value: new Vector2(1, 1) }, walked: { value: 0 }, time: { value: 0 },
        phases: { value: 0 }, present: { value: 1 }, colors: { value: FORCES.map(forceColor) }, warm: { value: new Color(WARM) },
      },
      vertexShader: /* glsl */ `attribute vec4 shares;attribute float top,scar;uniform vec2 origin,size;
varying vec4 vShares;varying float vAlong,vUp,vTop,vScar;
void main(){
  // A little room above the edge, for its light.
  float high=top*size.y;vUp=position.y*(high+10.);vTop=high;vAlong=position.x;vShares=shares;vScar=scar;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(origin+vec2(position.x*size.x,vUp),0.,1.);
}`,
      fragmentShader: /* glsl */ `uniform vec3 colors[4],warm;uniform vec2 size;uniform float walked,time,present;
varying vec4 vShares;varying float vAlong,vUp,vTop,vScar;
void main(){
  float up=clamp(vUp/vTop,0.,1.),depth=vTop-vUp;
  // It rises out of the dark, so there is no edge at the bottom.
  float rise=smoothstep(0.,.55*size.y,vUp);
  // What is asked most lies on top, the rest below it like layers of earth.
  vec4 s=vShares;vec3 c=vec3(0.);float level=1.,edge=1.;
  for(int n=0;n<4;n++){
    int k=0;float most=-1.;
    for(int i=0;i<4;i++)if(s[i]>most){most=s[i];k=i;}
    float low=level-most,wide=2./vTop;
    c+=colors[k]*smoothstep(low-wide,low+wide,up)*(1.-smoothstep(level-wide,level+wide,up)*step(.01,1.-level));
    if(low>.02)edge*=smoothstep(.6,2.,abs(up-low)*vTop);
    s[k]=-1.;level=low;
  }
  float passed=smoothstep(walked+.004,walked-.004,vAlong);
  float inside=smoothstep(-.8,.8,depth);
  vec3 body=c*mix(.10,.36,passed)*(.18+.82*pow(up,2.2))*mix(.6,1.,edge)*(.25+.75*rise);
  float lines=smoothstep(1.2,.2,abs(mod(depth,13.)-6.5))*.10;
  body+=warm*lines*mix(.5,1.,passed);
  float crest=exp(-abs(depth)*mix(.75,.5,passed));
  vec3 light=mix(warm*.55,mix(warm,c,.35)*1.25,passed)*crest;
  // Light runs along the part you have done.
  light+=warm*crest*passed*1.1*pow(.5+.5*sin(vAlong*46.-time*2.4),10.);
  // Where you fell short the edge is burnt.
  light=mix(light,vec3(1.,.16,.10)*exp(-abs(depth-1.)*.32)*(1.1+.3*sin(time*3.+vAlong*90.)),vScar*.9);
  body=mix(body,vec3(.20,.02,.03),vScar*.6*up*up*up);
  float land=smoothstep(-.10,-.0,vAlong)*smoothstep(1.10,1.,vAlong);
  light*=.35+.65*land;body*=.4+.6*land;
  float a=inside*.92*smoothstep(0.,.30*size.y,vUp);inside=min(inside,a*1.1);
  gl_FragColor=vec4(body*inside+light,a)*present;
}`,
    }));
    this.mesh.frustumCulled = false;
  }

  /** Marks the tick as one where something was missing. */
  scar(tick: number, amount: number): void {
    for (let i = 0; i <= COLUMNS; i++) {
      const away = Math.abs(tickAt(i, this.length) - tick - 0.5);
      const value = amount * smooth(1.35 - away);
      for (const k of [i * 2, i * 2 + 1]) this.scars.setX(k, Math.max(this.scars.getX(k), value));
    }
    this.scars.needsUpdate = true;
  }

  place(x: number, y: number, width: number, height: number, walked: number, time: number, present: number): void {
    const u = this.mesh.material.uniforms;
    u.origin!.value.set(x, y);
    u.size!.value.set(width, height);
    u.walked!.value = walked;
    u.time!.value = time;
    u.present!.value = present;
  }

  dispose(): void {
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}
