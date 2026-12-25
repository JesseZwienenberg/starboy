/** Background and glow of the style study, only for the preview. The game itself uses `src/sky/stage`. */
const NOISE = /* glsl */ `
vec3 h3(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.xxy+p.yxx)*p.zyx);}
float h1(vec3 p){return h3(p).x;}
float vn(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(h1(i),h1(i+vec3(1,0,0)),f.x),mix(h1(i+vec3(0,1,0)),h1(i+vec3(1,1,0)),f.x),f.y),mix(mix(h1(i+vec3(0,0,1)),h1(i+vec3(1,0,1)),f.x),mix(h1(i+vec3(0,1,1)),h1(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fb(vec3 p){return vn(p)*.52+vn(p*2.1+7.)*.27+vn(p*4.3+3.)*.14+vn(p*8.9+1.)*.07;}`;

export const backdrop = {
  vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.);}',
  fragmentShader: /* glsl */ `varying vec3 d;uniform float uTime;${NOISE}
void main(){
  vec3 v=normalize(d);float n=fb(v*2.6+vec3(0.,0.,uTime*.004)),m=fb(v*4.3+9.+n*1.3);
  vec3 c=mix(vec3(.002,.004,.014),vec3(.004,.010,.032),smoothstep(-.4,.5,v.y));
  float band=exp(-pow((v.y*.86-v.x*.5-.12+(.5-n)*.5)*2.6,2.));
  c+=band*(vec3(.055,.022,.13)*smoothstep(.3,.8,m)+vec3(.006,.065,.12)*smoothstep(.45,.8,n)*1.1+vec3(.30,.13,.06)*smoothstep(.6,.85,m*n*1.9)*.7);
  for(int k=0;k<3;k++){vec3 q=v*(70.+float(k)*75.),i=floor(q),r=h3(i);float e=length(fract(q)-.5-(r-.5)*.6);
    c+=step(.972-.02*band,r.x)*smoothstep(.16,.0,e)*mix(vec3(.6,.75,1.),vec3(1.,.82,.6),r.y)*(.35+1.7*pow(r.z,6.));}
  gl_FragColor=vec4(c,1.);
}`,
};

export const fullScreen = 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}';

export const blur = /* glsl */ `varying vec2 u;uniform sampler2D map;uniform vec2 step;uniform float threshold;
void main(){vec3 s=vec3(0.);float w=0.;
  for(int i=-6;i<=6;i++){float f=float(i),g=exp(-f*f/12.);vec3 c=min(texture2D(map,u+step*f).rgb,vec3(6.));
    if(threshold>0.)c*=smoothstep(threshold,threshold*2.,max(c.r,max(c.g,c.b)));s+=c*g;w+=g;}
  gl_FragColor=vec4(s/w,1.);}`;

export const finish = /* glsl */ `varying vec2 u;uniform sampler2D map,near,mid,wide;
vec3 aces(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
vec3 srgb(vec3 c){return mix(1.055*pow(max(c,0.),vec3(1./2.4))-.055,c*12.92,vec3(lessThan(c,vec3(.0031308))));}
void main(){
  vec3 c=texture2D(map,u).rgb+.85*(texture2D(near,u).rgb*.62+texture2D(mid,u).rgb*.12+texture2D(wide,u).rgb*.13);
  c=srgb(aces(c*1.2));c=mix(vec3(dot(c,vec3(.3,.6,.1))),c,1.12);
  c*=1.-.45*smoothstep(.2,.8,length(u-.5));gl_FragColor=vec4(c,1.);}`;
