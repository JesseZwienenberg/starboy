import { Color, DoubleSide, Mesh, PlaneGeometry, ShaderMaterial } from 'three';
import { LIGHT } from '../stage/finish.ts';
import type { Point, SkyUniforms } from './lines.ts';

const VERTEX = /* glsl */ `varying vec2 at;void main(){at=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`;

function mark(uniforms: SkyUniforms, more: Record<string, { value: unknown }>, head: string, body: string) {
  const mesh = new Mesh(new PlaneGeometry(2, 2), new ShaderMaterial({
    ...LIGHT, side: DoubleSide, depthTest: false, uniforms: { ...uniforms, ...more },
    vertexShader: VERTEX, fragmentShader: `varying vec2 at;uniform float time,pixel;${head}void main(){float d=length(at),a=atan(at.y,at.x);${body}}`,
  }));
  mesh.frustumCulled = false;
  mesh.renderOrder = 7;
  mesh.visible = false;
  return mesh;
}

/** The sight around the chosen star. */
export function createSight(uniforms: SkyUniforms) {
  const shown = { value: 0 };
  const size = { value: 1 };
  const mesh = mark(uniforms, { shown, size }, 'uniform float shown,size;', /* glsl */ `
float p=pixel/size;
float r=.80+.02*sin(time*2.6);
float ring=smoothstep(p*1.7,p*.6,abs(d-r));
float turn=a+time*.22;
float gaps=smoothstep(.10,.16,abs(sin(turn*2.)));
float marks=smoothstep(p*1.6,p*.5,abs(sin(turn*2.))*d*.5)*step(r-.10,d)*step(d,r+.15);
gl_FragColor=vec4(vec3(1.,.88,.64)*(ring*gaps*.95+marks*1.1)*shown,1.);`);
  let radius = 1;
  return {
    mesh,
    place([x, y]: Point, starRadius: number) {
      mesh.position.set(x, y, 0.06);
      radius = starRadius;
    },
    update(target: boolean, ease: number) {
      shown.value += ((target ? 1 : 0) - shown.value) * ease;
      mesh.visible = shown.value > 0.01;
      size.value = Math.max(radius, uniforms.pixel.value * 23) * (1.6 - 0.6 * shown.value);
      mesh.scale.setScalar(size.value);
    },
  };
}

/** A wave of light that runs out over the chart. */
export function createWave(uniforms: SkyUniforms) {
  const age = { value: 0 };
  const tint = { value: new Color() };
  /** The wave is as thin around a large flash as around a small one. */
  const thin = { value: 1 };
  const mesh = mark(uniforms, { age, tint, thin }, 'uniform float age,thin;uniform vec3 tint;', /* glsl */ `
float r=1.-exp(-age*1.9);
float gone=max(1.-age/1.9,0.);
float wave=exp(-pow((d-r*.92)*(46.+30.*gone)*thin,2.))+.4*exp(-pow((d-r*(.92-.12/thin))*70.*thin,2.))+.16*exp(-pow(max(r*.92-d,0.)*9.*thin,2.))*step(d,r*.92);
wave*=gone*gone;
float flash=(exp(-d*(15.+30.*age))*1.9+exp(-d*d*(60.+300.*age))*1.6)*exp(-age*4.2);
float beams=pow(.5+.5*sin(a*9.+sin(a*4.)*2.),7.)*exp(-d*5.5)*exp(-age*2.4)*1.4;
gl_FragColor=vec4((tint*(wave*1.1+beams*.8)+mix(tint,vec3(1.,.97,.9),.6)*flash+vec3(1.,.95,.85)*beams*.25)*smoothstep(1.,.85,d),1.);`);
  return {
    mesh,
    place([x, y]: Point, color: Color, size: number) {
      mesh.position.set(x, y, 0.05);
      mesh.scale.setScalar(size);
      tint.value.copy(color);
      thin.value = size / 5;
    },
    /** Seconds since the flash; below 0 there is nothing. */
    set(seconds: number) {
      age.value = seconds;
      mesh.visible = seconds >= 0 && seconds < 1.9;
    },
  };
}
