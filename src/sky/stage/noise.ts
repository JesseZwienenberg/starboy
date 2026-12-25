/** Noise for shaders: `hash1`, `hash3`, `valueNoise` and `clouds`, all from 0 to 1. */
export const NOISE = /* glsl */ `
float hash1(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
vec3 hash3(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.xxy+p.yxx)*p.zyx);}
float valueNoise(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(mix(hash1(i),hash1(i+vec3(1,0,0)),f.x),mix(hash1(i+vec3(0,1,0)),hash1(i+vec3(1,1,0)),f.x),f.y),
    mix(mix(hash1(i+vec3(0,0,1)),hash1(i+vec3(1,0,1)),f.x),mix(hash1(i+vec3(0,1,1)),hash1(i+vec3(1,1,1)),f.x),f.y),f.z);}
float clouds(vec3 p){return valueNoise(p)*.52+valueNoise(p*2.1+7.)*.27+valueNoise(p*4.3+3.)*.14+valueNoise(p*8.9+1.)*.07;}
`;
