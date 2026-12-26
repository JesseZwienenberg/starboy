/** Everything flat that is not the profile: signs, parts, rings and glows, in one draw call. */
import {
  CanvasTexture, Color, CustomBlending, DynamicDrawUsage, InstancedBufferAttribute, InstancedBufferGeometry,
  LinearMipmapLinearFilter, Mesh, OneFactor, OneMinusSrcAlphaFactor, PlaneGeometry, ShaderMaterial,
} from 'three';
import { FORCES, PART_IDS, type Force, type PartId } from '../contracts/index.ts';
import { ANSWER_SIGNS, FORCE_SIGNS, PART_SIGNS } from './signs.ts';

export type SignId = Force | PartId | keyof typeof ANSWER_SIGNS;
/** Drawn as lines like the signs, so no font has to be there in time. */
const DIGITS = [
  'M12 4c-3.6 0-5 3.6-5 8s1.4 8 5 8 5-3.6 5-8-1.4-8-5-8z', 'M8.5 7.5L13 4v16', 'M7.3 8.3C7.5 5.6 9.4 4 12 4c2.7 0 4.7 1.7 4.7 4.2 0 3.6-5.2 6.3-9.7 11.8h10',
  'M7.5 5.6C8.7 4.6 10.2 4 11.8 4c2.7 0 4.6 1.5 4.6 3.8S14.6 11.5 11.5 11.5c3.5 0 5.5 1.6 5.5 4.2S15 20 12 20c-2 0-3.8-.7-5-2', 'M14.5 20V4L6.5 15.2h11.3',
  'M16 4H8.7l-.9 7.2c1.2-.9 2.5-1.3 3.9-1.3 3.1 0 5.3 2 5.3 5S14.8 20 11.7 20c-1.9 0-3.6-.7-4.7-1.9', 'M15.8 5C14.9 4.3 13.8 4 12.7 4 8.9 4 7 7.5 7 13c0 4.5 1.9 7 5 7 2.9 0 5-2 5-4.9s-2-4.8-4.7-4.8c-2.2 0-4.2 1.2-5.2 3.2',
  'M7 4h10L10.5 20', 'M12 4c-2.6 0-4.4 1.5-4.4 3.7s1.8 3.7 4.4 3.7 4.4-1.5 4.4-3.7S14.6 4 12 4zM12 11.4c-3 0-5 1.7-5 4.3S9 20 12 20s5-1.7 5-4.3-2-4.3-5-4.3z',
  'M8.2 19c.9.7 2 1 3.1 1 3.8 0 5.7-3.5 5.7-9 0-4.5-1.9-7-5-7-2.9 0-5 2-5 4.9s2 4.8 4.7 4.8c2.2 0 4.2-1.2 5.2-3.2',
];
const PATHS: readonly (readonly [string, string])[] = Object.entries({ ...FORCE_SIGNS, ...PART_SIGNS, ...ANSWER_SIGNS });
const SIGNS: readonly string[] = [...FORCES, ...PART_IDS, ...Object.keys(ANSWER_SIGNS), ...DIGITS.keys()].map(String);
const CELL = 96;
const MOST = 220;

const KIND = { sign: 0, part: 1, ring: 2, arc: 3, glow: 4, star: 5, shade: 6 } as const;
const BLACK = new Color(0);

function drawAtlas(): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = CELL * SIGNS.length;
  canvas.height = CELL;
  const g = canvas.getContext('2d')!;
  g.strokeStyle = '#fff';
  g.lineCap = g.lineJoin = 'round';
  const paths = new Map(PATHS);
  SIGNS.forEach((sign, i) => {
    g.setTransform(CELL / 28, 0, 0, CELL / 28, i * CELL + (CELL * 2) / 28, (CELL * 2) / 28);
    const digit = DIGITS[Number(sign)];
    g.lineWidth = digit ? 2.7 : 1.9;
    g.stroke(new Path2D(digit ?? paths.get(sign)));
  });
  return canvas;
}

/** Filled anew every frame: call `clear`, then add in the order of drawing, then `commit`. */
export class Marks {
  readonly mesh: Mesh<InstancedBufferGeometry, ShaderMaterial>;
  private count = 0;
  private readonly attributes: { place: InstancedBufferAttribute; tint: InstancedBufferAttribute; look: InstancedBufferAttribute };
  private readonly atlas = new CanvasTexture(drawAtlas());

  constructor() {
    this.atlas.minFilter = LinearMipmapLinearFilter;
    const make = (): InstancedBufferAttribute => new InstancedBufferAttribute(new Float32Array(MOST * 4), 4).setUsage(DynamicDrawUsage) as InstancedBufferAttribute;
    this.attributes = { place: make(), tint: make(), look: make() };
    const square = new PlaneGeometry(2, 2);
    const geometry = new InstancedBufferGeometry();
    geometry.setIndex(square.index);
    geometry.setAttribute('position', square.getAttribute('position'));
    for (const [name, attribute] of Object.entries(this.attributes)) geometry.setAttribute(name, attribute);
    this.mesh = new Mesh(geometry, new ShaderMaterial({
      transparent: true, depthTest: false, depthWrite: false,
      blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor,
      uniforms: { atlas: { value: this.atlas }, time: { value: 0 } },
      vertexShader: /* glsl */ `attribute vec4 place,tint,look;varying vec2 at;varying vec4 vTint,vLook;varying float vHalf,vSign;
void main(){at=position.xy;vTint=tint;vLook=look;vHalf=place.z;vSign=place.w;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(place.xy+position.xy*place.z,0.,1.);}`,
      fragmentShader: /* glsl */ `uniform sampler2D atlas;uniform float time;varying vec2 at;varying vec4 vTint,vLook;varying float vHalf,vSign;
float sign_(vec2 p){if(max(abs(p.x),abs(p.y))>1.)return 0.;return texture2D(atlas,vec2((vSign+.5+p.x*.498)/${SIGNS.length}.,.5+p.y*.5)).a;}
void main(){
  float r=length(at),px=1./vHalf,strength=vTint.a;vec3 c=vTint.rgb;
  vec4 o=vec4(0.);
  if(vLook.x<.5){float s=sign_(at);o=vec4(c*s*vLook.y,s*.6);}
  else if(vLook.x<1.5){
    // A part: its sign on a dark disc, in a ring that shows how fresh it still is.
    float flash=vLook.y,fresh=vLook.z,state=vLook.w,R=.5;
    float disc=smoothstep(R+px,R-px,r);
    float turn=atan(at.x,at.y)/6.2832+.5;turn=fract(turn+.5);
    float ring=smoothstep(2.4*px,1.1*px,abs(r-R));
    float awake=state<.5?1.:state<1.5?.55:state<2.5?.16:state<3.5?.42:.08;
    float breathe=state>2.5&&state<3.5?.75+.25*sin(time*2.6):1.;
    float dash=state>1.5&&state<2.5?step(.5,fract(turn*12.)):1.;
    float full=smoothstep(fresh+.012,fresh-.004,turn);
    vec3 pale=mix(vec3(dot(c,vec3(.3,.6,.1)))*.7,c,.25+.75*awake);
    float s=sign_(at/.36);
    vec3 col=mix(vec3(.008,.010,.030),c*.35,flash*.8);
    col+=pale*s*(.35+.75*awake+2.2*flash)*breathe;
    col=mix(col,pale*(mix(.10,.55+.55*awake,full)+1.8*flash)*dash,ring);
    float a=max(disc*.88,ring);
    float halo=exp(-max(r-R,0.)*7.)*(1.-disc)*smoothstep(1.,.7,r);
    o=vec4(col*a+c*halo*(.05*awake+1.1*flash),a);
  }
  else if(vLook.x<2.5){float w=vLook.y*px;float g=exp(-pow((r-.86)/w,2.));o=vec4(c*g,0.);}
  else if(vLook.x<3.5){
    // Reserve: an arc around you that empties from the left.
    float turn=clamp(.5+atan(at.x,at.y)/(2.*vLook.z),0.,1.);
    float inside=step(abs(atan(at.x,at.y)),vLook.z);
    float g=exp(-pow((r-.86)/(1.5*px),2.))*inside;
    float full=smoothstep(vLook.y+.01,vLook.y-.01,turn);
    float near=exp(-pow((turn-vLook.y)*26.,2.));
    o=vec4(c*g*(mix(.10,.95,full)+near*1.4),g*.5);
  }
  else if(vLook.x<4.5){float g=exp(-r*r*5.)*(1.-r);o=vec4(c*max(g,0.),0.);}
  else if(vLook.x>5.5)o=vec4(0.,0.,0.,smoothstep(1.,.3,r));
  else{float g=exp(-r*r*60.)*2.4+exp(-r*r*9.)*.35*(1.-r)+(exp(-abs(at.x)*60.)*exp(-abs(at.y)*5.)+exp(-abs(at.y)*60.)*exp(-abs(at.x)*5.))*(1.-r);o=vec4(c*max(g,0.),0.);}
  gl_FragColor=o*strength;
}`,
    }));
    this.mesh.frustumCulled = false;
  }

  clear(time: number): void {
    this.count = 0;
    this.mesh.material.uniforms.time!.value = time;
  }

  private add(kind: number, x: number, y: number, half: number, color: Color, strength: number, a = 0, b = 0, c = 0, sign = 0): void {
    if (this.count >= MOST || strength <= 0.003) return;
    const { place, tint, look } = this.attributes;
    place.setXYZW(this.count, x, y, half, sign);
    tint.setXYZW(this.count, color.r, color.g, color.b, strength);
    look.setXYZW(this.count, kind, a, b, c);
    this.count++;
  }

  sign(sign: SignId, x: number, y: number, size: number, color: Color, strength: number, light = 1): void {
    this.add(KIND.sign, x, y, size / 2, color, strength, light, 0, 0, SIGNS.indexOf(sign));
  }
  /** A whole number, with its middle at `x`. */
  number(value: number, x: number, y: number, size: number, color: Color, strength: number, light = 1): void {
    const digits = String(Math.max(0, Math.round(value)));
    const step = size * 0.54;
    [...digits].forEach((digit, i) => this.add(
      KIND.sign, x + (i - (digits.length - 1) / 2) * step, y, size / 2, color, strength, light, 0, 0, SIGNS.indexOf(digit)));
  }
  /** `state`: 0 working, 1 idle, 2 exhausted, 3 resting on order, 4 out. `radius` is that of the disc. */
  part(part: PartId, x: number, y: number, radius: number, color: Color, strength: number, flash: number, fresh: number, state: number): void {
    this.add(KIND.part, x, y, radius * 2, color, strength, flash, fresh, state, SIGNS.indexOf(part));
  }
  ring(x: number, y: number, radius: number, width: number, color: Color, strength: number): void {
    this.add(KIND.ring, x, y, radius / 0.86, color, strength, width);
  }
  /** `reach`: half the angle of the arc, around straight up. */
  arc(x: number, y: number, radius: number, share: number, reach: number, color: Color, strength: number): void {
    this.add(KIND.arc, x, y, radius / 0.86, color, strength, share, reach);
  }
  glow(x: number, y: number, radius: number, color: Color, strength: number): void {
    this.add(KIND.glow, x, y, radius, color, strength);
  }
  /** Darkens what is behind it, so a number can be read there. */
  shade(x: number, y: number, radius: number, strength: number): void {
    this.add(KIND.shade, x, y, radius, BLACK, strength);
  }
  star(x: number, y: number, radius: number, color: Color, strength: number): void {
    this.add(KIND.star, x, y, radius, color, strength);
  }

  commit(): void {
    this.mesh.geometry.instanceCount = this.count;
    for (const attribute of Object.values(this.attributes)) attribute.needsUpdate = true;
  }

  dispose(): void {
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
    this.atlas.dispose();
  }
}
