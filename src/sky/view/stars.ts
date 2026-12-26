import {
  Color, DoubleSide, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, PlaneGeometry, ShaderMaterial,
} from 'three';
import type { PointColor, RegionId, StarId } from '../../contracts/index.ts';
import { hash } from '../map/hash.ts';
import { COOL, REGION_COLORS } from '../palette.ts';
import { LIGHT } from '../stage/finish.ts';
import type { ChartMap, ChartStar } from './chart-star.ts';
import type { SkyUniforms } from './lines.ts';

export const regionColor = (region: RegionId) => new Color(REGION_COLORS[region]);

/** Half the size of the square a star is drawn in. */
const SIZE = { heart: 1.5, small: 0.36, big: 1.05, duo: 0.72, ability: 0.84, twist: 0.46 } as const;
const KIND = { heart: 0, small: 1, big: 2, duo: 3, ability: 4, twist: 5 } as const;

/** What a star looks like right now; everything moves smoothly between these. */
export interface StarLook {
  /** 0 to 1. */
  lit: number;
  choosable: number;
  /** 1 normally, less when a filter is on and this star does not match, 2 when it does. */
  attention: number;
  /** An extra flash, may be above 1. */
  flare: number;
  /** 0: not there yet. */
  present: number;
}
const LOOK: readonly (keyof StarLook)[] = ['lit', 'choosable', 'attention', 'flare'];

/** All stars in one draw call. */
export class StarField {
  readonly mesh: Mesh<InstancedBufferGeometry, ShaderMaterial>;
  private readonly index: Map<StarId, number>;
  private readonly look: InstancedBufferAttribute;
  private readonly extra: InstancedBufferAttribute;
  private readonly spark: InstancedBufferAttribute;

  constructor(map: ChartMap, uniforms: SkyUniforms) {
    const count = map.stars.length;
    this.index = new Map(map.stars.map((star, i) => [star.id, i]));
    const place = new Float32Array(count * 4);
    const color = new Float32Array(count * 3);
    const other = new Float32Array(count * 3);
    this.spark = new InstancedBufferAttribute(new Float32Array(count * 3), 3);
    this.look = new InstancedBufferAttribute(new Float32Array(count * 4), 4);
    this.extra = new InstancedBufferAttribute(new Float32Array(count * 3), 3);
    map.stars.forEach((star, i) => {
      place.set([star.x, star.y, SIZE[star.kind], KIND[star.kind]], i * 4);
      const own = colorOf(star);
      own.toArray(color, i * 3);
      ('otherRegion' in star && star.otherRegion ? regionColor(star.otherRegion) : own).toArray(other, i * 3);
      own.toArray(this.spark.array, i * 3);
      this.look.setXYZW(i, 0, 0, 1, 0);
      this.extra.setXYZ(i, 1, 1, hash(star.id));
    });
    const square = new PlaneGeometry(2, 2);
    const geometry = new InstancedBufferGeometry();
    geometry.setIndex(square.index);
    geometry.setAttribute('position', square.getAttribute('position'));
    geometry.setAttribute('place', new InstancedBufferAttribute(place, 4));
    geometry.setAttribute('own', new InstancedBufferAttribute(color, 3));
    geometry.setAttribute('other', new InstancedBufferAttribute(other, 3));
    geometry.setAttribute('spark', this.spark);
    geometry.setAttribute('look', this.look);
    geometry.setAttribute('extra', this.extra);
    geometry.instanceCount = count;
    this.mesh = new Mesh(geometry, starMaterial(uniforms));
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 4;
  }

  /** A point that fits shines brighter, and every point leaves its own colour in the rays. */
  setPoint(star: ChartStar, point: PointColor | undefined) {
    const i = this.index.get(star.id);
    if (i === undefined || star.kind === 'heart') return;
    const fits = point === star.region || (point !== undefined && point === star.otherRegion);
    this.extra.setX(i, fits ? 1.5 : point === 'white' ? 1.25 : 1);
    const ray = point === 'white' ? new Color('#fff') : !point || point === 'plain' ? colorOf(star) : regionColor(point);
    this.spark.setXYZ(i, ray.r, ray.g, ray.b);
    this.extra.needsUpdate = this.spark.needsUpdate = true;
  }

  setLook(id: StarId, look: StarLook) {
    const i = this.index.get(id);
    if (i === undefined) return;
    LOOK.forEach((key, k) => {
      this.look.array[i * 4 + k] = look[key];
    });
    this.extra.setY(i, look.present);
    this.look.needsUpdate = this.extra.needsUpdate = true;
  }

  dispose() {
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}

export const colorOf = (star: ChartStar) => (star.kind === 'heart' ? new Color('#fff3dc') : regionColor(star.region));

const starMaterial = (uniforms: SkyUniforms) => new ShaderMaterial({
  ...LIGHT, side: DoubleSide, depthTest: false,
  uniforms: { ...uniforms, cool: { value: new Color(COOL) } },
  vertexShader: /* glsl */ `attribute vec4 place,look;attribute vec3 own,other,spark,extra;
uniform float pixel,far,time;
varying vec2 at;varying vec3 vOwn,vOther,vSpark;varying vec4 vLook;varying vec3 vExtra;varying float kind,size;
void main(){
  at=position.xy;vOwn=own;vOther=other;vSpark=spark;vLook=look;vExtra=extra;kind=place.w;
  bool small=kind>.5&&kind<1.5||kind>4.5;
  float lit=look.x;
  size=place.z;
  if(small){
    size*=mix(.72,1.,lit)*(1.+.25*(extra.x-1.)*lit);
    // From far away only big stars and paths are left, and whatever a filter is looking for.
    size*=mix(1.,mix(.0,.75,lit),far*(1.-step(1.5,look.z)));
    size=max(size,step(1.5,look.z)*pixel*15.);
  }else{
    size*=mix(.86,1.,lit);
    // Big stars stay readable from far away, but never grow into each other.
    size=max(size,min(pixel*(kind<.5?34.:kind<2.5?21.:kind<3.5?14.:19.),kind<.5?2.6:1.35));
  }
  size*=(1.+.35*look.w)*smoothstep(0.,1.,extra.y);
  gl_Position=projectionMatrix*modelViewMatrix*vec4(place.xy+position.xy*size,.03,1.);
}`,
  fragmentShader: /* glsl */ `uniform float time,pixel,dim;uniform vec3 cool;
varying vec2 at;varying vec3 vOwn,vOther,vSpark;varying vec4 vLook;varying vec3 vExtra;varying float kind,size;
float ring(float d,float r,float w){float p=pixel/size;return smoothstep(w+p*1.1,w*.35,abs(d-r));}
float rays(vec2 q,float thin,float reach){q=abs(q);return exp(-q.x*thin)*exp(-q.y*reach)+exp(-q.y*thin)*exp(-q.x*reach);}
void main(){
  float d=length(at);if(d>1.)discard;
  float lit=vLook.x,may=vLook.y,flare=vLook.w,phase=vExtra.z*6.283;
  float breath=.5+.5*sin(time*1.9+phase);
  float twinkle=.93+.07*sin(time*(1.2+vExtra.z)+phase);
  vec3 gold=vec3(1.,.62,.24);
  vec3 body=vOwn;
  float white=dot(vSpark,vec3(.333))>.9?1.:0.;
  vec3 c=vec3(0.);
  if(kind<.5){
    // The Heart.
    float glow=exp(-d*d*16.)*1.5+exp(-d*5.)*.55;
    vec2 q=mat2(.7071,.7071,-.7071,.7071)*at;
    c=lit*(vOwn*(glow+smoothstep(.10,.03,d)*3.+rays(at,46.,3.0)*1.25+rays(q,60.,6.5)*.5)
      +gold*(ring(d,.30,.006)*.55+ring(d,.335,.004)*.3))*(.94+.06*sin(time*1.1));
    c+=(1.-lit)*vec3(.75,.85,1.)*(exp(-d*d*160.)*(.55+.5*breath)+exp(-d*7.)*.10*(.5+breath));
  }else if(kind<1.5){
    float core=smoothstep(.26,.10,d);
    vec3 on=body*(exp(-d*d*9.)*.42+core*1.35)*vExtra.x+vec3(1.)*smoothstep(.17,.04,d)*.7;
    on+=vSpark*rays(at,26.,4.2)*(.55+(vExtra.x-1.)*2.4);
    vec3 dull=mix(cool,body,.22);
    vec3 off=dull*(smoothstep(.25,.12,d)*.62+exp(-d*d*11.)*.14);
    off+=may*(mix(body,vec3(1.),.25)*(smoothstep(.25,.1,d)*(.25+.45*breath)+exp(-d*d*7.)*.22*breath)+body*ring(d,.56+.05*breath,.035)*.6);
    c=mix(off,on*twinkle,lit);
  }else if(kind>4.5){
    // A twist: a small triangle, because it changes something that is already there.
    float side=max(-at.y,max(dot(at,vec2(.866,.5)),dot(at,vec2(-.866,.5))));
    float frame=ring(side,.30,.030);
    vec3 on=body*(exp(-d*d*9.)*.45+smoothstep(.20,.06,d)*1.3)*vExtra.x+vec3(1.)*smoothstep(.13,.03,d)*.7+mix(body,vec3(1.),.35)*frame*.95;
    on+=vSpark*rays(at,28.,4.4)*(.4+(vExtra.x-1.)*2.);
    vec3 dull=mix(cool,body,.4);
    vec3 off=dull*(smoothstep(.17,.07,d)*.5+frame*.5);
    off+=may*mix(body,vec3(1.),.25)*(smoothstep(.17,.07,d)*(.25+.45*breath)+frame*(.3+.45*breath)+exp(-d*d*7.)*.18*breath);
    c=mix(off,on*twinkle,lit);
  }else if(kind>3.5){
    // An ability to learn: a diamond with a second one across it.
    float straight=abs(at.x)+abs(at.y),square=max(abs(at.x),abs(at.y));
    float frame=ring(straight,.52,.024),cross_=ring(square,.345,.014);
    float tips=smoothstep(.055,.02,abs(square-.62))*smoothstep(.05,.015,min(abs(at.x),abs(at.y)));
    vec3 rim=mix(body,vec3(1.,.90,.72),.45);
    vec3 on=body*(exp(-d*d*11.)*.6+smoothstep(.21,.09,d)*1.3)*vExtra.x+vec3(1.)*smoothstep(.15,.04,d)*.9;
    on+=vSpark*rays(at,34.,3.2)*(.8+(vExtra.x-1.)*1.3)+rim*(frame*1.0+cross_*.55+tips*.9);
    vec3 off=mix(cool,body,.35)*(smoothstep(.17,.08,d)*.6+exp(-d*d*14.)*.12)+rim*(frame*.40+cross_*.18+tips*.3);
    off+=may*(mix(body,vec3(1.),.3)*(smoothstep(.17,.08,d)*(.3+.5*breath)+exp(-d*d*9.)*.25*breath)+rim*frame*(.25+.4*breath));
    c=mix(off,on*twinkle,lit);
  }else{
    bool duo=kind>2.5;
    float r=duo?.52:.44;
    float angle=atan(at.y,at.x);
    float halves=duo?smoothstep(-.03,.03,sin(angle+time*.12)):0.;
    vec3 rim=duo?mix(vOwn,vOther,halves):gold;
    if(duo)body=mix(vOwn,vOther,.5);
    float near=duo?.17:.13;
    float band=ring(d,r,.022);
    // A finer circle outside, with four marks, so a big star is known by its shape as well.
    float marks=pow(abs(cos(2.*angle)),60.)*smoothstep(r+.02,r+.05,d)*smoothstep(r+.15,r+.11,d);
    float fine=duo?ring(d,r-.09,.012)*.6:ring(d,r+.085,.008)*.6+marks*.9;
    float beads=duo?0.:smoothstep(.5,.9,cos(angle*12.-time*.25))*ring(d,r-.075,.014);
    vec3 on=body*(exp(-d*d*13.)*.42+smoothstep(near+.04,near-.05,d)*1.15)*vExtra.x+vec3(1.)*smoothstep(near-.01,near*.3,d)*.8;
    on+=vSpark*rays(at,38.,3.8)*(.6+(vExtra.x-1.)*1.3);
    on+=rim*(band*.72+fine*.42+beads*.34);
    vec3 dull=mix(cool,body,.3);
    vec3 off=dull*(smoothstep(near+.02,near-.05,d)*.55+exp(-d*d*16.)*.10)+rim*(band*.34+fine*.16);
    off+=may*(mix(body,vec3(1.),.3)*(smoothstep(near+.02,near-.05,d)*(.3+.5*breath)+exp(-d*d*9.)*.25*breath)+rim*band*(.25+.35*breath));
    c=mix(off,on*twinkle,lit);
  }
  // A large sky seen whole is crowded: what is lit has to stand out.
  if(kind>1.5)c*=1.-.55*smoothstep(.066,.09,pixel)*(1.-lit)*(1.-clamp(vLook.z-1.,0.,1.));
  // Above 1 a star is found by a filter, below 1 it steps back.
  float found=clamp(vLook.z-1.,0.,1.);
  c*=min(vLook.z,1.);
  c+=found*vec3(1.,.93,.78)*(ring(d,.60+.22*fract(time*.5+vExtra.z*.3),.02)*(1.-fract(time*.5+vExtra.z*.3))*1.2+exp(-d*d*22.)*.6);
  c+=flare*(mix(vOwn,vec3(1.),.55)*(exp(-d*d*7.)*2.2+rays(at,22.,2.2)*1.6));
  gl_FragColor=vec4(c*smoothstep(1.,.72,d)*mix(dim,1.,min(flare+found,1.)),1.);
}`,
});
