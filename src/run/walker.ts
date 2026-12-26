/** You: a small figure of light that walks over the profile. */
import { Mesh, PlaneGeometry, ShaderMaterial, Vector2 } from 'three';
import { LIGHT } from '../sky/stage/index.ts';

export type Point = readonly [number, number];
const mix = (a: number, b: number, t: number): number => a + (b - a) * t;

/** Joints in units of his height, feet at 0. Pairs of points: one limb each. */
export interface Figure { bones: readonly (readonly [Point, Point])[]; head: Point }

export interface Pose {
  /** Steps taken; a whole number is two strides. */
  stride: number;
  /** 0 standing still, 1 walking. */
  pace: number;
  /** 0 upright, 1 on one knee. */
  kneel: number;
  /** 0 to 1: arms in the air. */
  cheer: number;
  /** -1 to 1: thrown back by a blow, or leaning into the climb. */
  lean: number;
}

export function limbs({ stride, pace, kneel, cheer, lean }: Pose): Figure {
  const swing = Math.sin(stride * Math.PI * 2), lift = Math.abs(Math.cos(stride * Math.PI * 2));
  const hip: Point = [0, mix(0.47 + 0.02 * lift * pace, 0.27, kneel)];
  const neck: Point = [hip[0] + 0.07 * pace + 0.24 * lean + 0.12 * kneel, hip[1] + mix(0.32, 0.27, kneel)];
  const bones: [Point, Point][] = [[hip, neck]];
  for (const side of [1, -1]) {
    const s = side * swing * pace;
    const forward = side * Math.cos(stride * Math.PI * 2);
    const standing: [Point, Point] = [
      [hip[0] + 0.12 * s + 0.045, hip[1] - 0.22],
      [0.2 * s + 0.03 * side * (1 - pace), 0.02 + 0.09 * Math.max(0, forward) * pace],
    ];
    const knelt: [Point, Point] = side > 0 ? [[0.2, 0.26], [0.19, 0.02]] : [[0.02, 0.04], [-0.2, 0.03]];
    const knee: Point = [mix(standing[0][0], knelt[0][0], kneel), mix(standing[0][1], knelt[0][1], kneel)];
    const foot: Point = [mix(standing[1][0], knelt[1][0], kneel), mix(standing[1][1], knelt[1][1], kneel)];
    bones.push([hip, knee], [knee, foot]);
    const shoulder: Point = [neck[0], neck[1] - 0.03];
    const low: [Point, Point] = [
      [shoulder[0] - 0.12 * s + 0.02 * side - 0.02, shoulder[1] - 0.16],
      [shoulder[0] - 0.2 * s + 0.06 * pace + 0.05 * side * (1 - pace), shoulder[1] - 0.28 + 0.07 * Math.max(0, -s) * pace],
    ];
    const high: [Point, Point] = [[shoulder[0] + 0.13 * side, shoulder[1] + 0.09], [shoulder[0] + 0.21 * side, shoulder[1] + 0.26]];
    const elbow: Point = [mix(low[0][0], high[0][0], cheer), mix(low[0][1], high[0][1], cheer)];
    const hand: Point = [mix(low[1][0], high[1][0], cheer), mix(low[1][1], high[1][1], cheer)];
    bones.push([shoulder, elbow], [elbow, hand]);
  }
  return { bones, head: [neck[0] + 0.03 * pace + 0.05 * lean + 0.05 * kneel, neck[1] + 0.115 - 0.03 * kneel] };
}

const BONES = 9;

export class Walker {
  readonly mesh: Mesh<PlaneGeometry, ShaderMaterial>;
  private readonly from = Array.from({ length: BONES }, () => new Vector2());
  private readonly to = Array.from({ length: BONES }, () => new Vector2());

  constructor() {
    this.mesh = new Mesh(new PlaneGeometry(2.4, 2.4), new ShaderMaterial({
      ...LIGHT, depthTest: false,
      uniforms: { from: { value: this.from }, to: { value: this.to }, head: { value: new Vector2() }, light: { value: 1 }, hurt: { value: 0 }, time: { value: 0 } },
      vertexShader: 'varying vec2 at;void main(){at=position.xy+vec2(0.,.5);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: /* glsl */ `varying vec2 at;uniform vec2 from[${BONES}],to[${BONES}],head;uniform float light,hurt,time;
void main(){
  float d=length(at-head)-.072;
  for(int i=0;i<${BONES};i++){vec2 p=at-from[i],b=to[i]-from[i];float t=clamp(dot(p,b)/max(dot(b,b),1e-5),0.,1.);
    float wide=i==0?mix(.052,.068,t):mix(.034,.024,t);float e=length(p-b*t)-wide;
    float k=.03;float h=max(k-abs(d-e),0.)/k;d=min(d,e)-h*h*k*.25;}
  float body=smoothstep(.012,-.012,d),halo=exp(-max(d,0.)*13.)*smoothstep(1.15,.6,length(at-vec2(0.,.5)));
  vec3 warm=mix(vec3(1.,.84,.58),vec3(1.,.34,.26),hurt);
  float shimmer=.85+.15*sin(at.y*22.-time*3.);
  gl_FragColor=vec4(warm*(body*(1.7*light+.10)*shimmer+halo*.42*light),1.);
}`,
    }));
    this.mesh.frustumCulled = false;
  }

  /** `x`, `y`: where his feet are. `light`: his Reserve, from 0 to 1. */
  update(x: number, y: number, height: number, pose: Pose, light: number, hurt: number, time: number): void {
    this.show(x, y, height, limbs(pose), light, hurt, time);
  }

  show(x: number, y: number, height: number, { bones, head }: Figure, light: number, hurt: number, time: number): void {
    bones.forEach(([a, b], i) => { this.from[i]!.set(...a); this.to[i]!.set(...b); });
    const u = this.mesh.material.uniforms;
    u.head!.value.set(...head);
    u.light!.value = light;
    u.hurt!.value = hurt;
    u.time!.value = time;
    this.mesh.position.set(x, y + height * 0.5, 0);
    this.mesh.scale.setScalar(height);
  }

  dispose(): void {
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}
