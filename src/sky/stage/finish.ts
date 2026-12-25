import {
  AdditiveBlending, HalfFloatType, LinearFilter, Mesh, NoBlending, OrthographicCamera, PlaneGeometry, Scene,
  ShaderMaterial, Vector2, WebGLRenderTarget, type Texture, type WebGLRenderer,
} from 'three';
import type { StageLook } from '../../contracts/view.ts';
import { NOISE } from './noise.ts';

const COVER = 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}';
const GLOW_LEVELS = 6;
/** How much each size of glow counts, from narrow to wide, for `StageLook.glow` 1 and 1. */
const NARROW = [0.5, 0.36, 0.2, 0, 0, 0];
const WIDE = [0, 0, 0.1, 0.24, 0.32, 0.34];

/** Draws one shader over a whole target. */
export class ScreenPass {
  private readonly mesh = new Mesh(new PlaneGeometry(2, 2));
  private readonly scene = new Scene();
  private readonly camera = new OrthographicCamera(-1, 1, 1, -1, 0, 1);

  constructor() {
    this.mesh.frustumCulled = false;
    this.scene.add(this.mesh);
  }

  draw(renderer: WebGLRenderer, material: ShaderMaterial, target: WebGLRenderTarget | null) {
    this.mesh.material = material;
    renderer.setRenderTarget(target);
    renderer.render(this.scene, this.camera);
  }
}

/**
 * Turns a drawn scene into the finished picture. The glow is made by halving the
 * picture step by step and softly building it up again. Skipping sizes on the way,
 * as the style test did, is what made its vertical stripes.
 */
export class Finish {
  readonly input: WebGLRenderTarget;
  private readonly down: WebGLRenderTarget[] = [];
  private readonly up: WebGLRenderTarget[] = [];
  private readonly screen = new ScreenPass();
  private readonly halve = new ShaderMaterial({
    uniforms: { source: { value: null as Texture | null }, texel: { value: new Vector2() }, threshold: { value: 0 } },
    blending: NoBlending, depthTest: false, depthWrite: false, vertexShader: COVER,
    fragmentShader: /* glsl */ `varying vec2 vUv;uniform sampler2D source;uniform vec2 texel;uniform float threshold;
vec3 at(float x,float y){vec3 c=min(texture2D(source,vUv+vec2(x,y)*texel).rgb,vec3(7.));
  return threshold>0.?c*smoothstep(threshold,threshold*2.2,max(c.r,max(c.g,c.b))):c;}
void main(){
  vec3 c=at(0.,0.)*.125;
  c+=(at(-1.,-1.)+at(1.,-1.)+at(-1.,1.)+at(1.,1.))*.125;
  c+=(at(-2.,0.)+at(2.,0.)+at(0.,-2.)+at(0.,2.))*.0625;
  c+=(at(-2.,-2.)+at(2.,-2.)+at(-2.,2.)+at(2.,2.))*.03125;
  gl_FragColor=vec4(c,1.);}`,
  });
  private readonly build = new ShaderMaterial({
    uniforms: {
      own: { value: null as Texture | null }, wider: { value: null as Texture | null },
      texel: { value: new Vector2() }, weight: { value: 0 }, last: { value: 0 },
    },
    blending: NoBlending, depthTest: false, depthWrite: false, vertexShader: COVER,
    fragmentShader: /* glsl */ `varying vec2 vUv;uniform sampler2D own,wider;uniform vec2 texel;uniform float weight,last;
vec3 at(float x,float y){return texture2D(wider,vUv+vec2(x,y)*texel).rgb;}
void main(){
  vec3 c=texture2D(own,vUv).rgb*weight;
  c+=(at(0.,0.)*4.+(at(-1.,0.)+at(1.,0.)+at(0.,-1.)+at(0.,1.))*2.+at(-1.,-1.)+at(1.,-1.)+at(-1.,1.)+at(1.,1.))*last/16.;
  gl_FragColor=vec4(c,1.);}`,
  });
  private readonly output = new ShaderMaterial({
    uniforms: {
      picture: { value: null as Texture | null }, glow: { value: null as Texture | null },
      exposure: { value: 1 }, vignette: { value: 0.4 }, fade: { value: 1 }, time: { value: 0 },
    },
    blending: NoBlending, depthTest: false, depthWrite: false, vertexShader: COVER,
    fragmentShader: /* glsl */ `varying vec2 vUv;uniform sampler2D picture,glow;uniform float exposure,vignette,fade,time;
${NOISE}
vec3 film(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
vec3 toScreen(vec3 c){return mix(1.055*pow(max(c,0.),vec3(1./2.4))-.055,c*12.92,step(c,vec3(.0031308)));}
void main(){
  vec3 c=texture2D(picture,vUv).rgb+texture2D(glow,vUv).rgb;
  c=toScreen(film(c*exposure*fade));
  c=mix(vec3(dot(c,vec3(.3,.6,.1))),c,1.12);
  c*=1.-vignette*smoothstep(.2,.8,length(vUv-.5));
  // A little grain keeps dark gradients free of bands.
  c+=(hash1(vec3(gl_FragCoord.xy,floor(time*20.)))-.5)*.018;
  gl_FragColor=vec4(c,1.);}`,
  });

  constructor(samples: number) {
    this.input = new WebGLRenderTarget(4, 4, { samples, type: HalfFloatType });
    for (let i = 0; i < GLOW_LEVELS; i++) {
      const target = () => new WebGLRenderTarget(4, 4, {
        type: HalfFloatType, depthBuffer: false, minFilter: LinearFilter, magFilter: LinearFilter,
      });
      this.down.push(target());
      this.up.push(target());
    }
  }

  setSize(width: number, height: number) {
    this.input.setSize(width, height);
    for (let i = 0; i < GLOW_LEVELS; i++) {
      const size = [Math.max(2, width >> (i + 1)), Math.max(2, height >> (i + 1))] as const;
      this.down[i]!.setSize(...size);
      this.up[i]!.setSize(...size);
    }
  }

  draw(renderer: WebGLRenderer, look: StageLook, fade: number, time: number) {
    const { halve, build, output } = this;
    let source = this.input;
    halve.uniforms.threshold!.value = look.threshold;
    for (const target of this.down) {
      halve.uniforms.source!.value = source.texture;
      halve.uniforms.texel!.value.set(1 / source.width, 1 / source.height);
      this.screen.draw(renderer, halve, target);
      halve.uniforms.threshold!.value = 0;
      source = target;
    }
    for (let i = GLOW_LEVELS - 1; i >= 0; i--) {
      const wider = i === GLOW_LEVELS - 1 ? this.down[i]! : this.up[i + 1]!;
      build.uniforms.own!.value = this.down[i]!.texture;
      build.uniforms.wider!.value = wider.texture;
      build.uniforms.texel!.value.set(1 / wider.width, 1 / wider.height);
      build.uniforms.weight!.value = NARROW[i]! * look.glow[0] + WIDE[i]! * look.glow[1];
      build.uniforms.last!.value = i === GLOW_LEVELS - 1 ? 0 : 1;
      this.screen.draw(renderer, build, this.up[i]!);
    }
    output.uniforms.picture!.value = this.input.texture;
    output.uniforms.glow!.value = this.up[0]!.texture;
    output.uniforms.exposure!.value = look.exposure;
    output.uniforms.vignette!.value = look.vignette;
    output.uniforms.fade!.value = fade;
    output.uniforms.time!.value = time;
    this.screen.draw(renderer, output, null);
  }

  dispose() {
    for (const target of [this.input, ...this.down, ...this.up]) target.dispose();
    for (const material of [this.halve, this.build, this.output]) material.dispose();
  }
}

/** Shared settings for everything that is made of light. */
export const LIGHT = { transparent: true, depthWrite: false, blending: AdditiveBlending } as const;
