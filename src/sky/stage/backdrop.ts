import {
  BufferGeometry, Color, Float32BufferAttribute, Group, HalfFloatType, Matrix4, Mesh, NoBlending, PerspectiveCamera,
  PlaneGeometry, Points, ShaderMaterial, Vector2, Vector3, Vector4, WebGLRenderTarget, type WebGLRenderer,
} from 'three';
import { hash } from '../map/hash.ts';
import { LIGHT, ScreenPass } from './finish.ts';
import { NOISE } from './noise.ts';

export interface BackdropOptions {
  /** Small stars far away. */
  stars?: number;
  /** 0 to 1: how bright the clouds are. */
  clouds?: number;
}

/** A glow of one colour in the clouds, in units of half the picture's height around its middle. */
export interface Aura { x: number; y: number; radius: number; color: Color; strength: number }

const MOST_AURAS = 6;
/** The clouds are soft, so they are drawn small and stretched. In CSS pixels per drawn pixel. */
const SHRINK = 2.6;

/**
 * Night sky for any scene: clouds of light and far stars. Add `object` to the scene
 * and call `prepare` from the scene's own `prepare`.
 */
export class Backdrop {
  readonly object = new Group();
  readonly auras: Aura[] = [];
  /** Turns the sky a little, for depth while the camera slides. In radians. */
  readonly turn = new Vector2();
  /** Dims everything, for a moment that needs the attention. */
  dim = 1;
  private readonly target = new WebGLRenderTarget(4, 4, { type: HalfFloatType, depthBuffer: false });
  private readonly screen = new ScreenPass();
  private readonly size = new Vector2();
  private readonly facing = new Matrix4();
  private readonly turning = new Matrix4();
  private readonly paint: ShaderMaterial;
  private readonly cover: ShaderMaterial;
  private readonly far: ShaderMaterial;

  constructor({ stars = 9000, clouds = 1 }: BackdropOptions = {}) {
    this.paint = new ShaderMaterial({
      blending: NoBlending, depthTest: false, depthWrite: false,
      uniforms: {
        time: { value: 0 }, facing: { value: this.facing }, reach: { value: new Vector2(1, 1) }, clouds_: { value: clouds },
        auras: { value: Array.from({ length: MOST_AURAS }, () => new Vector4()) },
        auraColors: { value: Array.from({ length: MOST_AURAS }, () => new Vector3()) },
      },
      vertexShader: 'varying vec2 at;void main(){at=position.xy;gl_Position=vec4(position.xy,0.,1.);}',
      fragmentShader: /* glsl */ `varying vec2 at;uniform float time,clouds_;uniform mat4 facing;uniform vec2 reach;
uniform vec4 auras[${MOST_AURAS}];uniform vec3 auraColors[${MOST_AURAS}];
${NOISE}
void main(){
  vec3 v=normalize(mat3(facing)*vec3(at*reach,-1.));
  float n=clouds(v*2.6+vec3(0.,0.,time*.004)),m=clouds(v*4.3+9.+n*1.3);
  float lanes=smoothstep(.42,.62,clouds(v*6.5+vec3(m*2.,3.,time*.003)));
  vec3 c=mix(vec3(.0022,.0040,.0150),vec3(.0045,.0100,.0340),smoothstep(-.4,.5,v.y));
  float band=exp(-pow((v.y*.86-v.x*.5-.10+(.5-n)*.55)*2.5,2.));
  float fine=clouds(v*17.+n*3.);
  vec3 light=vec3(.036,.014,.112)*smoothstep(.3,.8,m)+vec3(.005,.050,.108)*smoothstep(.45,.8,n)*1.1
    +vec3(.20,.060,.085)*smoothstep(.62,.95,m*n*1.9)*.45;
  c+=clouds_*(.22+.78*band)*light*(1.-.7*lanes)*(.35+1.3*fine);
  for(int i=0;i<${MOST_AURAS};i++){
    vec2 d=(at*vec2(reach.x/reach.y,1.)-auras[i].xy)/max(auras[i].z,.001);
    c+=auraColors[i]*auras[i].w*exp(-dot(d,d)*1.6)*(.2+1.6*m*fine*1.6)*(1.-.6*lanes);
  }
  gl_FragColor=vec4(c,1.);}`,
    });
    this.cover = new ShaderMaterial({
      blending: NoBlending, depthTest: false, depthWrite: false,
      uniforms: { picture: { value: this.target.texture }, dim: { value: 1 } },
      vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,1.,1.);}',
      fragmentShader: 'varying vec2 vUv;uniform sampler2D picture;uniform float dim;void main(){gl_FragColor=vec4(texture2D(picture,vUv).rgb*dim,1.);}',
    });
    const cover = new Mesh(new PlaneGeometry(2, 2), this.cover);
    cover.renderOrder = -20;

    const places: number[] = [];
    const looks: number[] = [];
    for (let i = 0; i < stars; i++) {
      const [a, b, c, d] = [0, 1, 2, 3].map((k) => hash(`far/${i}/${k}`)) as [number, number, number, number];
      const up = a * 2 - 1;
      const flat = Math.sqrt(1 - up * up);
      places.push(Math.cos(b * Math.PI * 2) * flat, up, Math.sin(b * Math.PI * 2) * flat);
      looks.push(c, d);
    }
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new Float32BufferAttribute(places, 3));
    geometry.setAttribute('look', new Float32BufferAttribute(looks, 2));
    this.far = new ShaderMaterial({
      ...LIGHT, depthTest: false,
      uniforms: { time: { value: 0 }, facing: { value: this.facing }, reach: this.paint.uniforms.reach!, pixel: { value: 1 }, dim: { value: 1 } },
      vertexShader: /* glsl */ `attribute vec2 look;uniform mat4 facing;uniform vec2 reach;uniform float time,pixel,dim;varying vec3 tint;
void main(){
  vec3 v=transpose(mat3(facing))*position;
  gl_Position=vec4(v.xy/reach,0.,-v.z);
  float size=1.3+3.2*pow(look.x,9.);
  gl_PointSize=size*pixel*2.;
  float blink=.75+.25*sin(time*(.6+look.y)+look.y*40.);
  tint=mix(vec3(.60,.75,1.),vec3(1.,.82,.62),look.y)*(.10+.30*look.x*look.x+1.3*pow(look.x,9.))*blink*dim;
}`,
      fragmentShader: 'varying vec3 tint;void main(){float d=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(tint*(exp(-d*d*14.)*2.2+exp(-d*d*3.5)*.18*(1.-d)),1.);}',
    });
    const far = new Points(geometry, this.far);
    far.renderOrder = -19;
    cover.frustumCulled = far.frustumCulled = false;
    this.object.add(cover, far);
  }

  /** Call once per frame before the scene is drawn. */
  prepare(renderer: WebGLRenderer, camera: PerspectiveCamera, time: number) {
    renderer.getSize(this.size);
    const [width, height] = [Math.ceil(this.size.x / SHRINK), Math.ceil(this.size.y / SHRINK)];
    if (this.target.width !== width || this.target.height !== height) this.target.setSize(width, height);
    const up = Math.tan((camera.fov * Math.PI) / 360) / camera.zoom;
    this.paint.uniforms.reach!.value.set(up * camera.aspect, up);
    this.turning.makeRotationY(this.turn.x);
    this.facing.makeRotationX(this.turn.y).premultiply(this.turning).premultiply(camera.matrixWorld).setPosition(0, 0, 0);
    this.paint.uniforms.time!.value = this.far.uniforms.time!.value = time;
    this.cover.uniforms.dim!.value = this.far.uniforms.dim!.value = this.dim;
    this.far.uniforms.pixel!.value = renderer.getPixelRatio();
    for (let i = 0; i < MOST_AURAS; i++) {
      const aura = this.auras[i];
      this.paint.uniforms.auras!.value[i].set(aura?.x ?? 0, aura?.y ?? 0, aura?.radius ?? 1, aura?.strength ?? 0);
      if (aura) this.paint.uniforms.auraColors!.value[i].set(aura.color.r, aura.color.g, aura.color.b);
    }
    this.screen.draw(renderer, this.paint, this.target);
  }

  dispose() {
    this.target.dispose();
    for (const material of [this.paint, this.cover, this.far]) material.dispose();
  }
}
