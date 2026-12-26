import { DoubleSide, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, PlaneGeometry, ShaderMaterial, Color } from 'three';
import type { StarId } from '../../contracts/index.ts';
import { HEART, type SkyGraph } from '../map/index.ts';
import { COOL } from '../palette.ts';
import { LIGHT } from '../stage/finish.ts';
import type { ChartMap, ChartStar } from './chart-star.ts';
import type { SkyUniforms } from './lines.ts';
import { colorOf } from './stars.ts';

export interface PathLook {
  lit: number;
  /** Leads from what is lit to a star that can be chosen. */
  open: number;
  attention: number;
  /** How far the line has been drawn, 0 to 1. */
  drawn: number;
}

/** All paths in one draw call. Light runs through them, away from the Heart. */
export class PathField {
  readonly mesh: Mesh<InstancedBufferGeometry, ShaderMaterial>;
  /** From the star nearest to the Heart to the other. In the order of `map.paths`. */
  readonly ends: readonly (readonly [StarId, StarId])[];
  private readonly look: InstancedBufferAttribute;

  constructor(map: ChartMap, graph: SkyGraph<ChartStar>, uniforms: SkyUniforms) {
    const stars = new Map(map.stars.map((star) => [star.id, star]));
    this.ends = map.paths.map(([a, b]) => (graph.depth(a) <= graph.depth(b) ? [a, b] : [b, a]));
    // The distance light has travelled when it reaches a star.
    const travelled = new Map<StarId, number>([[HEART, 0]]);
    for (const [id, distance] of travelled) for (const next of graph.neighbours(id)) {
      const [a, b] = [stars.get(id)!, stars.get(next)!];
      if (!travelled.has(next)) travelled.set(next, distance + Math.hypot(a.x - b.x, a.y - b.y));
    }
    const count = this.ends.length;
    const line = new Float32Array(count * 4);
    const colorA = new Float32Array(count * 4);
    const colorB = new Float32Array(count * 3);
    this.look = new InstancedBufferAttribute(new Float32Array(count * 4), 4);
    this.ends.forEach(([from, to], i) => {
      const [a, b] = [stars.get(from)!, stars.get(to)!];
      line.set([a.x, a.y, b.x, b.y], i * 4);
      // Away from the Heart a path has the colour of where it goes.
      const color = a.kind === 'heart' ? colorOf(a).lerp(colorOf(b), 0.5) : colorOf(a);
      colorA.set([color.r, color.g, color.b, travelled.get(from) ?? 0], i * 4);
      (b.kind === 'duo' ? colorOf(b).lerp(colorOf(a), 0.5) : colorOf(b)).toArray(colorB, i * 3);
      this.look.setXYZW(i, 0, 0, 1, 1);
    });
    const square = new PlaneGeometry(2, 2);
    const geometry = new InstancedBufferGeometry();
    geometry.setIndex(square.index);
    geometry.setAttribute('position', square.getAttribute('position'));
    geometry.setAttribute('line', new InstancedBufferAttribute(line, 4));
    geometry.setAttribute('colorA', new InstancedBufferAttribute(colorA, 4));
    geometry.setAttribute('colorB', new InstancedBufferAttribute(colorB, 3));
    geometry.setAttribute('look', this.look);
    geometry.instanceCount = count;
    this.mesh = new Mesh(geometry, pathMaterial(uniforms));
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 2;
  }

  setLook(index: number, look: PathLook) {
    this.look.setXYZW(index, look.lit, look.open, look.attention, look.drawn);
    this.look.needsUpdate = true;
  }

  dispose() {
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}

const pathMaterial = (uniforms: SkyUniforms) => new ShaderMaterial({
  ...LIGHT, side: DoubleSide, depthTest: false,
  uniforms: { ...uniforms, cool: { value: new Color(COOL) } },
  vertexShader: /* glsl */ `attribute vec4 line,colorA,look;attribute vec3 colorB;uniform float pixel,far;
varying float t,e,along,outer,thin;varying vec3 tint;varying vec4 vLook;
void main(){
  vec2 a=line.xy,b=line.zw,way=b-a;float len=length(way);way/=len;
  t=position.x*.5+.5;e=position.y;vLook=look;
  along=colorA.w+t*len;
  tint=mix(colorA.rgb,colorB,t);
  // The bright core of a lit path, and the line of an unlit one.
  thin=max(mix(.013,.034,look.x),pixel*mix(.55,.9,look.x));
  outer=max(mix(.05,.17,look.x),thin+pixel*1.5);
  vec2 p=mix(a,b,t)+vec2(-way.y,way.x)*e*outer;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(p,0.,1.);
}`,
  fragmentShader: /* glsl */ `uniform float time,pixel,dim,far;uniform vec3 cool;
varying float t,e,along,outer,thin;varying vec3 tint;varying vec4 vLook;
void main(){
  if(t>vLook.w+.002)discard;
  float d=abs(e)*outer;
  float core=smoothstep(thin+pixel*.7,max(thin-pixel*.5,0.),d);
  float run=pow(.5+.5*sin(along*2.6-time*2.2),8.);
  vec3 on=tint*(core*(.62+1.7*run)+pow(1.-abs(e),2.)*(.26+.30*run))+vec3(1.)*core*run*.22;
  vec3 off=mix(cool,tint,.18)*core*mix(.21,.17,far);
  // A path you can take next is dotted with light that runs ahead.
  off+=vLook.y*tint*core*(.22+.75*pow(.5+.5*sin(along*15.-time*2.6),6.));
  vec3 c=mix(off,on,vLook.x)*min(vLook.z,1.);
  float tip=vLook.w<.995?smoothstep(vLook.w-.25,vLook.w,t)*core*2.:0.;
  gl_FragColor=vec4((c+tint*tip)*dim,1.);
}`,
});
