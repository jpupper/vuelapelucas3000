// Last Trip — Kali / Fullscreen Code
// https://fullscreencode.com/kali/obras/code/last-trip-qmxz3e/index.html
// Adaptación para Vuela 3000 3D · WebGL 2
uniform float time;
uniform vec2 mouse;
uniform vec2 resolution;
uniform float fxrand;

#define iResolution resolution
#define iMouse mouse
#define iTime time

// shadertoy begin ----------------------------------------------------

#define hash1 rnd(fxrand)
#define hash2 rnd(fxrand+.1)
#define hash3 rnd(fxrand+.2)
#define hash4 rnd(fxrand+.3)
#define hash5 rnd(fxrand+.4)
#define hash6 rnd(fxrand+.5)
#define hash7 rnd(fxrand+.6)

mat2 rot(float a)
{
    float s=sin(a);
    float c=cos(a);
    return mat2(c,s,-s,c);
}

float rnd(float p)
{
    p*=1234.5678;
    p = fract(p * .1031);
    p *= p + 33.33;
    return fract(2.*p*p);
}

float s;
float t;
vec3 ot;
vec3 colo=vec3(0);

float de(vec3 p)
{
  float z=p.z;
  ot=vec3(100);
  colo=p;
  float sc=1.;
  p.xy*=rot(p.z*0.1);
  p=abs(15.-mod(p,30.))-1.;
  for (int i=0; i<10; i++) {
    p.xy*=rot(1.6);
    p.yz*=rot(.8);
    ot=min(ot,abs(p.xyz))+max(0.,1.-iTime*2.+abs(p.y)*.2-2.)*.2;
    p.xy=abs(p.xy+5.)-abs(p.xy-5.)-p.xy;
    float s=1.5;
    sc*=s;
    p=p*s-1.5;
  }
  colo=smoothstep(.3,.25,ot);
  return (length(p)/sc-.5)*.8;

}

vec3 march(vec3 from, vec3 dir) {
  float d, td=rnd(dir.x*123.321+sin(dir.y*321.321)*131.54)*.01;
  vec3 p, c=vec3(0.);
  for (int i=0; i<50; i++)
  {
    p=from+dir*td;
    d=de(p);
    td+=max(.005,abs(d));
    c+=colo*exp(-.05*td);
  }
  return (c*c*.02);

}

void mainImage( out vec4 fragColor, in vec2 fragCoord )
{
  t=hash1*1345.321+iTime*.015;
  s=1.;
  vec2 uv = vec2(gl_FragCoord.x / iResolution.x, gl_FragCoord.y / iResolution.y);
  uv-=.5;
  uv.x*=iResolution.x/iResolution.y;
  uv*=rot(floor(hash6*4.)*radians(60.));
  t+=floor(length(uv)*3.2+fract(uv.x)*sign(hash5-.5))*2.;// else t+=floor(length(uv.y+uv.x)*1.5-t*100.);
  vec3 dir=normalize(vec3(uv,.5+s*.3));
  vec3 from=vec3(cos(t*.5)*2.,sin(t)*2.,t*200.);
  from.xy*=rot(hash3*100.);
  dir.yz*=rot(hash3*3.);
  vec3 c = march(from,dir);
  c=abs(cross(c,dir));

  c=min(vec3(2.5),c);
  c=vec3(1.,.9,.6)-c*.3;
  c=max(vec3(0.),c);
  c=mix(vec3(length(c))*.7,c,.7)+(.5-rnd(uv.x+sin(uv.y*123.485)))*.2;
  fragColor = vec4(c,1.);
}
// shadertoy end --------------------------------------------------------

void main() {
    vec4 color = vec4(0.);
    mainImage(color,gl_FragCoord.xy);
    gl_FragColor = color;
}
