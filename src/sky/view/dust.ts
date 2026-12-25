import { BufferGeometry, Color, Float32BufferAttribute, Points, ShaderMaterial, Vector2, Vector3 } from 'three';
import { hash } from '../map/hash.ts';
import { LIGHT } from '../stage/finish.ts';
import type { Point, SkyUniforms } from './lines.ts';

/** GLSL for a soft round speck. */
const SPECK = 'float d=length(gl_PointCoord-.5)*2.;float speck=exp(-d*d*9.)*1.6+exp(-d*d*2.6)*.22*(1.-d);';
const seeds = (name: string, count: number) =>
  Array.from({ length: count }, (_, i) => [0, 1, 2, 3].map((k) => hash(`${name}/${i}/${k}`))).flat();

/** Specks that hang in front of and behind the chart, for depth. */
export function createDust(extent: number, uniforms: SkyUniforms) {
  const count = 420;
  const seed = seeds('dust', count);
  const place = seed.flatMap((value, i) => (i % 4 === 3 ? [] : [i % 4 === 2 ? value * 7 - 4 : (value * 2 - 1) * extent * 1.2]));
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(place, 3));
  geometry.setAttribute('seed', new Float32BufferAttribute(seed, 4));
  const points = new Points(geometry, new ShaderMaterial({
    ...LIGHT, depthTest: false, uniforms,
    vertexShader: /* glsl */ `attribute vec4 seed;uniform float time,pixel,dots,far;varying float bright;
void main(){
  vec3 p=position+vec3(sin(time*.11+seed.w*40.),cos(time*.09+seed.x*30.),0.)*.5;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
  gl_PointSize=dots*clamp((.03+.05*seed.w)/pixel,1.6,9.);
  bright=(.10+.30*seed.z*seed.z)*(.6+.4*sin(time*.8+seed.y*30.));
}`,
    fragmentShader: `varying float bright;uniform float dim;void main(){${SPECK}gl_FragColor=vec4(vec3(.62,.72,1.)*speck*bright*dim,1.);}`,
  }));
  points.frustumCulled = false;
  points.renderOrder = 6;
  return points;
}

/** Stardust that gathers in one point and then bursts out of it. */
export class Burst {
  readonly points: Points<BufferGeometry, ShaderMaterial>;
  private readonly uniforms;

  constructor(shared: SkyUniforms, count = 260) {
    this.uniforms = {
      ...shared, middle: { value: new Vector2() }, tint: { value: new Color() }, spread: { value: 1 },
      gather: { value: 0 }, burst: { value: 0 },
    };
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new Float32BufferAttribute(new Float32Array(count * 3), 3));
    geometry.setAttribute('seed', new Float32BufferAttribute(seeds('burst', count), 4));
    this.points = new Points(geometry, new ShaderMaterial({
      ...LIGHT, depthTest: false, uniforms: this.uniforms,
      vertexShader: /* glsl */ `attribute vec4 seed;uniform float time,pixel,dots,gather,burst,spread;uniform vec2 middle;varying float bright,hot;
void main(){
  float angle=seed.x*6.283,r,b;
  if(burst<=0.){
    float t=clamp((gather-seed.y*.45)/.55,0.,1.);
    float ease=t*t*(3.-2.*t);
    r=mix(1.3+2.2*seed.z,.02,ease*ease);angle+=ease*3.4;
    b=smoothstep(0.,.25,t)*(1.-smoothstep(.93,1.,t))*(.35+1.2*ease);
  }else{
    float speed=.35+2.7*seed.z*seed.z;
    r=speed*(1.-exp(-burst*3.2));angle+=.25*burst*(seed.w-.5);
    b=1.7*pow(max(1.-burst*(.34+.3*seed.y),0.),2.)*(.6+.4*sin(burst*26.*seed.w+seed.y*9.));
  }
  gl_Position=projectionMatrix*modelViewMatrix*vec4(middle+vec2(cos(angle),sin(angle))*r*spread,.1+seed.w*.5,1.);
  gl_PointSize=dots*clamp((.05+.10*pow(seed.w,3.))/pixel,2.5,16.);
  bright=b;hot=step(.55,seed.w);
}`,
      fragmentShader: `varying float bright,hot;uniform vec3 tint;void main(){${SPECK}gl_FragColor=vec4(mix(tint,vec3(1.,.88,.66),hot*.7)*speck*bright,1.);}`,
    }));
    this.points.frustumCulled = false;
    this.points.renderOrder = 8;
    this.points.visible = false;
  }

  place([x, y]: Point, color: Color, spread: number) {
    this.uniforms.middle.value.set(x, y);
    this.uniforms.tint.value.copy(color);
    this.uniforms.spread.value = spread;
  }

  /** `gather` from 0 to 1, then `burst` in seconds. */
  set(gather: number, burst: number) {
    this.uniforms.gather.value = gather;
    this.uniforms.burst.value = burst;
    this.points.visible = (gather > 0 && gather < 1) || (burst > 0 && burst < 3);
  }

  dispose() {
    this.points.geometry.dispose();
    this.points.material.dispose();
  }
}

/** A cloud of dust that falls into the sky and becomes stars. */
export function createRain(shared: SkyUniforms, targets: readonly Point[], from: Point, color: Color) {
  const each = 110;
  const goal: number[] = [];
  const order: number[] = [];
  targets.forEach(([x, y], i) => {
    for (let k = 0; k < each; k++) {
      goal.push(x, y, 0);
      order.push(targets.length > 1 ? i / (targets.length - 1) : 0);
    }
  });
  const uniforms = {
    ...shared, progress: { value: 0 }, from: { value: new Vector3(from[0], from[1], 0) }, tint: { value: color },
  };
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(goal, 3));
  geometry.setAttribute('order', new Float32BufferAttribute(order, 1));
  geometry.setAttribute('seed', new Float32BufferAttribute(seeds('rain', targets.length * each), 4));
  const points = new Points(geometry, new ShaderMaterial({
    ...LIGHT, depthTest: false, uniforms,
    vertexShader: /* glsl */ `attribute vec4 seed;attribute float order;uniform float time,pixel,dots,progress;uniform vec3 from;varying float bright,hot;
void main(){
  float t=clamp((progress-order*.38-seed.x*.16)/.46,0.,1.);
  float ease=t*t*(3.-2.*t);
  vec3 start=from+vec3((seed.y-.5)*5.,(seed.z-.5)*2.6,seed.w*1.5);
  vec3 p=mix(start,position,ease);
  float swing=sin(ease*3.1416);
  float a=seed.w*6.283+ease*5.;
  p.xy+=vec2(cos(a),sin(a))*swing*(.35+1.1*seed.z);
  p.xy+=vec2(sin(time*.9+seed.x*30.),cos(time*.7+seed.y*30.))*.12*(1.-ease);
  gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
  gl_PointSize=dots*clamp((.05+.08*pow(seed.w,3.))/pixel,2.2,14.);
  bright=smoothstep(0.,.10,progress-seed.y*.05)*(1.-smoothstep(.95,1.,t))*(.45+.8*ease);
  hot=step(.4,seed.x);
}`,
    fragmentShader: `varying float bright,hot;uniform vec3 tint;void main(){${SPECK}gl_FragColor=vec4(mix(tint,vec3(1.,.82,.52),hot*.75)*speck*bright,1.);}`,
  }));
  points.frustumCulled = false;
  points.renderOrder = 8;
  return {
    points,
    set(progress: number) {
      uniforms.progress.value = progress;
    },
    dispose() {
      geometry.dispose();
      points.material.dispose();
    },
  };
}
