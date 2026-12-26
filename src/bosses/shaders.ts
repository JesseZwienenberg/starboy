/** Shaders of a boss, taken from the star style of the style study and made to stand on their own. */

const NOISE = /* glsl */ `
float h1(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
vec3 h3(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.xxy+p.yxx)*p.zyx);}
float vn(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(h1(i),h1(i+vec3(1,0,0)),f.x),mix(h1(i+vec3(0,1,0)),h1(i+vec3(1,1,0)),f.x),f.y),mix(mix(h1(i+vec3(0,0,1)),h1(i+vec3(1,0,1)),f.x),mix(h1(i+vec3(0,1,1)),h1(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fb(vec3 p){return vn(p)*.52+vn(p*2.1+7.)*.27+vn(p*4.3+3.)*.14+vn(p*8.9+1.)*.07;}`;

/** Everything on a boss moves through this, so stars, lines and eyes stay on the skin. */
const SWAY = /* glsl */ `
attribute float part,sway;
uniform float uTime,uSway,uBodyParts;
#ifdef JOINTS
attribute vec4 joints,weights;
uniform mat4 uJoints[JOINTS];
mat4 carried(){return uJoints[int(joints.x)]*weights.x+uJoints[int(joints.y)]*weights.y+uJoints[int(joints.z)]*weights.z+uJoints[int(joints.w)]*weights.w;}
vec3 turned(vec3 n){return mat3(carried())*n;}
#else
vec3 turned(vec3 n){return n;}
#endif
vec3 swayed(vec3 p){
  #ifdef JOINTS
  p=(carried()*vec4(p,1.)).xyz;
  #endif
  float own=max(0.,part-uBodyParts+1.),reach=sway*sway*uSway;
  return p+reach*vec3(sin(uTime*.55+own*1.9),.5*sin(uTime*.8+own),.8*cos(uTime*.43+own*2.7));
}`;

export const bodyVertex = /* glsl */ `
attribute float mark;
${SWAY}
varying vec3 vPos,vNorm,vAt;
varying float vPart,vSway,vMark;
void main(){
  vPos=position;vNorm=turned(normal);vPart=part;vSway=sway;vMark=mark;vAt=swayed(position);
  gl_Position=projectionMatrix*modelViewMatrix*vec4(vAt,1.);
}`;

export const bodyFragment = /* glsl */ `
varying vec3 vPos,vNorm; // as the model was made, so the pattern stays on the skin
varying vec3 vAt; // where it is now
varying float vPart,vSway,vMark;
uniform float uTime,uLineKind,uLineStrength,uBody,uMarkStrength,uEmbers,uPartColors,uFocus,uGone,uHasFace,uRage,uActive;
uniform vec2 uMist,uSunk;
// How high a point counts for the mist. Arms are whole, feet are not.
float raised(vec3 p){float out_=abs(p.x)-uSunk.y;return p.y-uSunk.x+9.*max(0.,out_)*step(2.6,p.y+9.*max(0.,out_-4.));}
uniform vec3 uBodyColor,uMarkColor,uFog,uRegions[6],uFaceCenter,uFaceRight,uFaceUp;
${NOISE}
vec3 partColor(float i){
  int k=int(mod(i+.5,8.));
  return k==0?uRegions[4]:k==1?uRegions[0]:k==2?uRegions[2]:k==3?uRegions[5]:k==4?uRegions[3]:k==5?uRegions[1]:k==6?vec3(.15,.75,.55):vec3(.85,.35,.75);
}
float line(float w){
  float g=abs(fract(w)-.5),f=fwidth(w);
  return smoothstep(.055+f*.8,.02,g)*(1.-smoothstep(.25,.6,f));
}
void main(){
  vec3 N=normalize(gl_FrontFacing?vNorm:-vNorm);
  // The bottom, and all of him once beaten, dissolves into stars.
  float drift=fb(vec3(vPos.xz*.5+uTime*.06,uTime*.05));
  float mist=smoothstep(uMist.x,uMist.y,raised(vPos)+(drift-.5)*2.6);
  float burn=uGone*1.5-fb(vPos*.8+3.)-.04*vPos.y;
  mist=max(mist,smoothstep(-.02,.22,burn)*step(.001,uGone));
  if(mist>.12+.88*h1(vec3(gl_FragCoord.xy,floor(uTime*8.))))discard;

  float rim=pow(1.-abs(dot(N,normalize(vec3(cameraPosition.x*.4,2.,30.)-vAt))),2.6);
  vec3 tint=mix(vec3(1.),partColor(floor(vPart+.5)),uPartColors*smoothstep(.25,.75,vSway));
  vec3 gold=mix(vec3(1.,.72,.34),tint*1.3,uPartColors*.75*smoothstep(.2,.7,vSway));
  float n=fb(vPos*.8);
  float light=max(dot(N,normalize(vec3(-.45,.55,.7))),0.);
  float back=max(dot(N,normalize(vec3(.75,.3,-.55))),0.);
  vec3 c=vec3(.012,.018,.044)+uBodyColor*uBody*(.10+.90*light*light)+vec3(.10,.22,.60)*back*(.12+uBody);
  // What stands closer to you catches more light, so an arm comes loose from the chest behind it.
  c*=mix(1.,.45+.75*smoothstep(-.5,3.6,vAt.z),step(.001,uBody));

  float w=vPos.y*3.1+n*2.2+N.x*.6;
  if(uLineKind>1.5)w=vPos.y*2.6;
  else if(uLineKind>.5)w=vPos.y*2.6+n*3.4+N.x*1.6+N.z*.8;
  c+=gold*(line(w)*uLineStrength*.30*(.35+.9*rim)*(1.-.8*vMark*uEmbers)+pow(rim,1.6)*1.25);

  float pulse=mix(1.,.25+2.2*smoothstep(.35,.75,fb(vPos*.55+vec3(0.,-uTime*.12,0.))),uEmbers);
  c+=uMarkColor*uMarkStrength*pow(vMark,2.)*pulse*mix(.55,.5,uEmbers);

  vec3 q=vPos*5.5,i=floor(q),r=h3(i);
  float star=step(.90,r.x)*smoothstep(.30,.0,length(fract(q)-.5-(r-.5)*.4));
  c+=star*mix(vec3(.7,.85,1.),gold,.5)*(1.2+3.*pow(r.y,5.))*(.7+.3*sin(uTime*2.+r.z*30.));
  c+=vec3(.05,.10,.26)*smoothstep(.45,.75,n)*.8;

  if(uHasFace>.5&&abs(vPart-1.)<.5){
    // The page: nothing on it, until there is Focus. Then line after line is written.
    vec3 d=vPos-uFaceCenter;
    vec2 f=vec2(dot(d,uFaceRight)/dot(uFaceRight,uFaceRight),dot(d,uFaceUp)/dot(uFaceUp,uFaceUp));
    float fall=.62+.38*f.y;
    c=mix(vec3(.05,.07,.18),vec3(.66,.64,.66),fall*smoothstep(.15,.95,light)*(1.-.45*dot(f,f)*.5))*(.92+.08*vn(vPos*vec3(9.,23.,9.)));
    c+=vec3(1.,.86,.62)*(pow(rim,2.)*.5+pow(vMark,2.)*.7);
    float rows=9.,row=floor((1.-f.y)*.5*rows),y=fract((1.-f.y)*.5*rows)-.5;
    float shown=smoothstep(0.,.08,uFocus*(rows+1.)-row-(f.x+1.)*.5);
    float word=smoothstep(.22,.30,vn(vec3(f.x*5.,row*7.,2.)));
    float pen=y-.20*sin(f.x*38.+row*2.+3.*vn(vec3(f.x*9.,row,1.)))*vn(vec3(f.x*16.,row*3.,5.))-.02;
    float ink=smoothstep(.10,.03,abs(pen))*word*shown*step(abs(f.x),.74+.12*h1(vec3(row,3.,1.)))*step(.5,row)*step(row,rows-1.5);
    c=mix(c,vec3(.03,.03,.09),uFocus*.55);
    c+=vec3(1.,.70,.30)*ink*1.5;
  }
  // One part has its turn; the parts before it are done and have gone dark.
  if(uActive>-.5)c*=mix(1.,abs(vPart-uActive)<.5?1.45:vPart<uActive?.34:.80,smoothstep(.15,.6,vSway));
  c*=1.+uRage*(.35+.9*rim);
  c=mix(c,uFog,mist*.35);
  c+=vec3(1.,.60,.24)*1.1*smoothstep(-.07,.0,burn)*smoothstep(.14,.0,burn)*step(.001,uGone);
  gl_FragColor=vec4(c,1.);
}`;

/** Lines and stars of the constellation. `uPixels`: pixels per unit at distance 1. */
export const constellationVertex = /* glsl */ `
${SWAY}
uniform float uPixels,uGone;
uniform vec2 uMist,uSunk;
// How high a point counts for the mist. Arms are whole, feet are not.
float raised(vec3 p){float out_=abs(p.x)-uSunk.y;return p.y-uSunk.x+9.*max(0.,out_)*step(2.6,p.y+9.*max(0.,out_-4.));}
varying float vAlpha;
void main(){
  vec3 p=swayed(position)+turned(normal)*uGone*uGone*(1.+3.*fract(position.x*17.+position.z*5.));
  vec4 v=modelViewMatrix*vec4(p,1.);
  v.xyz*=1.+.12/v.z; // a little towards you, so the skin does not cover it
  gl_Position=projectionMatrix*v;
  vAlpha=smoothstep(.2,2.4,raised(position))*(1.-smoothstep(.75,1.,uGone));
  #ifdef POINTS
  gl_PointSize=uPixels*(.10+.34*pow(fract(position.x*37.+position.y*91.),4.))*(1.+uGone)/-v.z;
  #else
  vAlpha*=1.-smoothstep(.0,.5,uGone);
  #endif
}`;

export const linesFragment = /* glsl */ `
varying float vAlpha;
void main(){gl_FragColor=vec4(vec3(1.,.80,.48)*.55*vAlpha,1.);}`;

export const starsFragment = /* glsl */ `
varying float vAlpha;
void main(){
  vec2 p=gl_PointCoord-.5;float d=length(p);
  float s=smoothstep(.5,.0,d)*.35+smoothstep(.13,.02,d)*1.6+smoothstep(.03,.0,min(abs(p.x),abs(p.y)))*smoothstep(.5,.0,d)*.9;
  gl_FragColor=vec4(vec3(1.,.90,.72)*s*vAlpha*1.5,1.);
}`;

export const eyesVertex = /* glsl */ `
${SWAY}
uniform float uPixels,uEyeSize,uOpen,uActive,uRage;
varying float vAwake;
void main(){
  vAwake=uActive<-.5||abs(part-uActive)<.5?1.:part<uActive?.0:.55;
  vec4 v=modelViewMatrix*vec4(swayed(position),1.);
  v.xyz*=1.+.35/v.z;
  gl_Position=projectionMatrix*v;
  gl_PointSize=uPixels*uEyeSize*uOpen*(1.+.7*uRage)/-v.z;
}`;

export const eyesFragment = /* glsl */ `
uniform vec3 uEyeColor;
uniform float uTime,uOpen;
varying float vAwake;
void main(){
  float d=length(gl_PointCoord-.5),halo=smoothstep(.5,.0,d);
  gl_FragColor=vec4(uEyeColor*uOpen*vAwake*(halo*halo*.8+smoothstep(.12,.03,d)*3.)*(.85+.15*sin(uTime*1.7)),1.);
}`;
