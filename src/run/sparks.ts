/** Specks of light that travel from one place to another. The graphics chip moves them. */
import { BufferAttribute, BufferGeometry, DynamicDrawUsage, Points, ShaderMaterial, type Color } from 'three';
import { LIGHT } from '../sky/stage/index.ts';

const MOST = 900;

export interface Flight {
  from: readonly [number, number];
  to: readonly [number, number];
  /** On the clock of `update`, in seconds. */
  start: number;
  length: number;
  color: Color;
  /** Across, in CSS pixels. */
  size: number;
  light?: number;
  /** How far the path bows out sideways, in pixels. */
  bow?: number;
  /** Fades out on the way instead of arriving. */
  dies?: boolean;
}

export class Sparks {
  readonly points: Points<BufferGeometry, ShaderMaterial>;
  private next = 0;
  private seed = 1;

  constructor() {
    const geometry = new BufferGeometry();
    const add = (name: string, size: number): void => {
      geometry.setAttribute(name, new BufferAttribute(new Float32Array(MOST * size), size).setUsage(DynamicDrawUsage));
    };
    add('position', 3);
    add('goal', 2);
    add('timing', 2);
    add('tint', 3);
    add('look', 3);
    this.points = new Points(geometry, new ShaderMaterial({
      ...LIGHT, depthTest: false, uniforms: { time: { value: 0 }, dots: { value: 1 }, strength: { value: 1 } },
      vertexShader: /* glsl */ `attribute vec2 goal,timing;attribute vec3 tint,look;uniform float time,dots,strength;varying vec3 c;
void main(){
  float t=(time-timing.x)/max(timing.y,.001);
  if(t<0.||t>1.||timing.y<=0.){gl_Position=vec4(2.,2.,2.,1.);gl_PointSize=0.;c=vec3(0.);return;}
  vec2 way=goal-position.xy;float e=look.z>.5?1.-pow(1.-t,2.6):t*t*(3.-2.*t);
  vec2 p=position.xy+way*e+vec2(-way.y,way.x)/max(length(way),1.)*look.y*4.*e*(1.-e);
  gl_Position=projectionMatrix*modelViewMatrix*vec4(p,0.,1.);
  gl_PointSize=look.x*dots*(look.z>.5?1.-.5*t:.6+.8*sin(3.14*t));
  c=strength*tint*(look.z>.5?pow(1.-t,1.6):smoothstep(0.,.12,t)*(1.-.4*smoothstep(.85,1.,t)));
}`,
      fragmentShader: 'varying vec3 c;void main(){float d=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(c*(exp(-d*d*13.)*2.4+exp(-d*d*3.)*.35*(1.-d)),1.);}',
    }));
    this.points.frustumCulled = false;
  }

  /** Repeatable, so that the same attempt always looks the same. */
  random(low = 0, high = 1): number {
    this.seed = (this.seed * 16807) % 2147483647;
    return low + (this.seed / 2147483647) * (high - low);
  }

  fly({ from, to, start, length, color, size, light = 1, bow = 0, dies = false }: Flight): void {
    const i = this.next;
    this.next = (i + 1) % MOST;
    const { position, goal, timing, tint, look } = this.points.geometry.attributes as Record<string, BufferAttribute>;
    position!.setXYZ(i, from[0], from[1], 0);
    goal!.setXY(i, to[0], to[1]);
    timing!.setXY(i, start, length);
    tint!.setXYZ(i, color.r * light, color.g * light, color.b * light);
    look!.setXYZ(i, size, bow, dies ? 1 : 0);
    for (const attribute of [position, goal, timing, tint, look]) attribute!.needsUpdate = true;
  }

  /** One bright speck with a tail. */
  comet(flight: Flight, tail: number): void {
    for (let i = 0; i < tail; i++) {
      const share = 1 - i / tail;
      this.fly({ ...flight, start: flight.start + i * 0.016, size: flight.size * (0.35 + 0.65 * share), light: (flight.light ?? 1) * share * share });
    }
  }

  burst(at: readonly [number, number], count: number, reach: number, start: number, length: number, color: Color, size: number, light = 1): void {
    for (let i = 0; i < count; i++) {
      const angle = this.random(0, Math.PI * 2), away = reach * (0.25 + 0.75 * this.random());
      this.fly({
        from: at, to: [at[0] + Math.cos(angle) * away, at[1] + Math.sin(angle) * away], start,
        length: length * this.random(0.5, 1), color, size: size * this.random(0.5, 1.2), light, dies: true,
      });
    }
  }

  update(time: number, dots: number, strength = 1): void {
    this.points.material.uniforms.time!.value = time;
    this.points.material.uniforms.dots!.value = dots;
    this.points.material.uniforms.strength!.value = strength;
  }

  clear(): void {
    this.seed = 1;
    const timing = this.points.geometry.getAttribute('timing') as BufferAttribute;
    (timing.array as Float32Array).fill(0);
    timing.needsUpdate = true;
  }

  dispose(): void {
    this.points.geometry.dispose();
    this.points.material.dispose();
  }
}
