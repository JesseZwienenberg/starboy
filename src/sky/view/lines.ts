import { BufferGeometry, Color, DoubleSide, Float32BufferAttribute, ShaderMaterial, type IUniform } from 'three';
import { LIGHT } from '../stage/finish.ts';

/** Values that every shader in the sky shares. */
export interface SkyUniforms {
  [name: string]: IUniform;
  time: IUniform<number>;
  /** Sky units per CSS pixel. */
  pixel: IUniform<number>;
  /** 1 when only big stars and paths are left. */
  far: IUniform<number>;
  /** Device pixels per CSS pixel, for points. */
  dots: IUniform<number>;
  /** The sky exists up to this distance from the Heart. */
  reveal: IUniform<number>;
  /** 1 normally, lower while one star has all the attention. */
  dim: IUniform<number>;
}

export type Point = readonly [x: number, y: number];
export interface Line { points: readonly Point[]; color: Color; width: number }

/** Lines with width, all in one geometry. They never get thinner than a pixel. */
export function lineGeometry(lines: readonly Line[], z = 0): BufferGeometry {
  const place: number[] = [];
  /** Normal, half the width, and the distance along the line with the sign of the side. */
  const side: number[] = [];
  const color: number[] = [];
  const index: number[] = [];
  for (const line of lines) {
    let along = 0;
    line.points.forEach((point, i) => {
      const before = line.points[i - 1] ?? point;
      const after = line.points[i + 1] ?? point;
      const [dx, dy] = [after[0] - before[0], after[1] - before[1]];
      const length = Math.hypot(dx, dy) || 1;
      along += Math.hypot(point[0] - before[0], point[1] - before[1]);
      for (const e of [-1, 1]) {
        place.push(point[0], point[1], z);
        side.push((-dy / length) * e, (dx / length) * e, line.width / 2, (along + 0.001) * e);
        color.push(line.color.r, line.color.g, line.color.b);
      }
      const v = place.length / 3 - 2;
      if (i) index.push(v - 2, v, v - 1, v - 1, v, v + 1);
    });
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(place, 3));
  geometry.setAttribute('side', new Float32BufferAttribute(side, 4));
  geometry.setAttribute('color', new Float32BufferAttribute(color, 3));
  geometry.setIndex(index);
  return geometry;
}

const SHARED = ['time', 'pixel', 'far', 'dim', 'dots', 'reveal'];

/** Soft-edged lines of light. `strength` is GLSL that may use `along`, the distance along the line, and `at`, the place. */
export const lineMaterial = (uniforms: SkyUniforms & Record<string, IUniform>, strength = '1.') => new ShaderMaterial({
  ...LIGHT, side: DoubleSide, vertexColors: true, uniforms,
  vertexShader: /* glsl */ `attribute vec4 side;uniform float pixel;varying vec3 tint;varying float edge,soft,along;varying vec2 at;
void main(){
  float half_=max(side.z,pixel*.55);
  float outer=half_+pixel*.6;
  soft=pixel*1.2/outer;
  // A line that is drawn wider than it is, is fainter.
  tint=color*sqrt(side.z/half_);
  edge=sign(side.w);
  along=abs(side.w);at=position.xy;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(position+vec3(side.xy*outer,0.),1.);
}`,
  fragmentShader: /* glsl */ `varying vec3 tint;varying float edge,soft,along;varying vec2 at;uniform float time,far,dim,reveal;
${Object.keys(uniforms).filter((name) => !SHARED.includes(name)).map((name) => `uniform float ${name};`).join('')}
void main(){gl_FragColor=vec4(tint*smoothstep(1.,1.-soft,abs(edge))*dim*smoothstep(reveal,reveal-1.5,length(at))*(${strength}),1.);}`,
});
