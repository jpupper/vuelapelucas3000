// Tech Twister — Kali / Fullscreen Code
// https://fullscreencode.com/kali/obras/code/tech-twister-qmdupr/index.html
// Adaptación para Vuela 3000 3D · WebGL 2
uniform float time;
uniform vec2 mouse;
uniform vec2 resolution;
uniform float fxrand;

#define iResolution resolution
#define iMouse mouse
#define iTime time

// shadertoy begin ----------------------------------------------------

float hash12(vec2 p)
{
    vec3 p3  = fract(vec3(p.xyx) * .1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
}

float hash(float p)
{
    p*=1234.5678;
    p = fract(p * .1031);
    p *= p + 33.33;
    return fract(2.*p*p);
}

vec3 hr(vec3 c)
{
    vec4 K = vec4(1.0, 2.0 / 3.0, 1.0 / 3.0, 3.0);
    vec3 p = abs(fract(c.xxx + K.xyz) * 6.0 - K.www);
    return c.z * mix(K.xxx, clamp(p - K.xxx, 0.0, 1.0), c.y);
}

#define hash1 hash(fxrand)
#define hash2 hash(fxrand+.12)
#define hash3 hash(fxrand+.23)
#define hash4 hash(fxrand+.34)
#define hash5 hash(fxrand+.45)
#define hash6 hash(fxrand+.56)
#define hash7 hash(fxrand+.67)

mat2 rot(float a) {
    float s=sin(a),c=cos(a);
    return mat2(c,s,-s,c);
}

float sdTorus( vec3 p, vec2 t )
{
  vec2 q = vec2(length(p.xz)-t.x,p.y);
  return length(q)-t.y;
}

float de(vec3 p) {
    float t=-sdTorus(p,vec2(2.3,2.));

    p.y-=.9;

    return t-hash7*.2+.2;
}

vec3 march(vec3 from, vec3 dir) {
    float td=0., g=0.;
    vec3 p;
    for (int i=0; i<50; i++) {
        p=from+dir*td;
        p.x+=sin(p.y*4.+iTime*.9)*.15;
        p.z+=p.y*1.3;

        float d=de(p);
        if (d<.01) break;
        g++;
        td+=d;
    }

    p.y+=iTime*.04*sign(p.y+.5);
    p*=.002;

    float o=1000.;
    for (int i=0; i<20; i++){
        vec2 c=p.xy-2.-hash3;
        if (hash7>.5) {
            if (p.x<p.y) p.x=c.y, p.y=c.x;
        }
        else {
            if(p.x<p.y) p.x=c.y, p.y=c.x;
        }
        p=abs(p)*1.6-2.-hash2;
        if(i>15) o=min(o,abs(length(p.x)-hash6));
    }
    float m=length(p);
    m=smoothstep(2.,3.,m);
    o=smoothstep(.0,.2,o);
    return 1.-o*exp(-.05*td*td)*hr(vec3(hash1,.5,1.))*mod(gl_FragCoord.y,3.);
}

void mainImage( out vec4 fragColor, in vec2 fragCoord )
{
    vec2 uv=fragCoord/iResolution.xy-.5;
    uv.x*=iResolution.x/iResolution.y;
    float t=iTime*.1;
    vec3 from=vec3(0.,0.,-3.);
    vec3 dir=normalize(vec3(uv,.6));
    float ro=(.5-hash4)*.5;
    dir.xz*=rot(ro);
    from.xz*=rot(ro);
    vec3 col=march(from,dir);
    fragColor=vec4(col,1.);//*step(abs(uv.x),.6);
}

// shadertoy end --------------------------------------------------------

void main() {
    vec4 color = vec4(0.);
    mainImage(color,gl_FragCoord.xy);
    gl_FragColor = color;
}
