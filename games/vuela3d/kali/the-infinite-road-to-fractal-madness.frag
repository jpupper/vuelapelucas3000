// The Infinite Road to Fractal Madness — Kali / Fullscreen Code
// https://fullscreencode.com/kali/obras/code/the-infinite-road-to-fractal-madness-qmaqme/index.html
// Adaptación para Vuela 3000 3D · WebGL 2
uniform float time;
uniform vec2 mouse;
uniform float mousedown;
uniform vec2 resolution;

uniform float vibra;
uniform float post;
uniform float fparam;
uniform float rx;
uniform float fxrand;

#define iResolution resolution
#define mouse ((mouse-.5)*2.)
#define iTime time

// shadertoy begin ----------------------------------------------------

// "Infinite Fractal Roads" by Kali

#define ang radians(-37.)

const int Iterations=17;
const float width=.22;
const float detail=.00003;
const float Scale=2.30;

vec3 lightdir=normalize(vec3(0.,-0.15,-1.));
vec3 skydir=normalize(vec3(0.,-1.,0.));

mat2 rota=mat2(cos(ang),sin(ang),-sin(ang),cos(ang));
mat2 rota2=mat2(cos(-ang),sin(-ang),-sin(-ang),cos(-ang));

float ot=0.;
float det=0.;

float de(vec3 pos) {
    vec4 p = vec4(pos,1.);
    ot=1000.;
    for (int i=0; i<Iterations; i++) {
        p.xyz = vec3(2.)-abs(abs(p.xyz+vec3(1.,1.5,-1.))-vec3(2.))-vec3(1.,.94,0.);
        float r2 = dot(p.xyz, p.xyz);
        ot = clamp(ot,0.,r2);
        p*=Scale/clamp(r2,0.,1.);
        p = p + vec4(pos.yxz,Scale);
    }
    return length(p.xy)/p.w;
}

vec3 normal(vec3 p) {
    vec3 e = vec3(0.0,det,0.0);

    return normalize(vec3(
            de(p+e.yxx)-de(p-e.yxx),
            de(p+e.xyx)-de(p-e.xyx),
            de(p+e.xxy)-de(p-e.xxy)
            )
        );
}

float shadow(vec3 pos, vec3 sdir) {
        float totalDist =5.0*detail, sh=1.;
        for (int steps=0; steps<20; steps++) {
            if (totalDist<.3) {
                vec3 p = pos - totalDist * sdir;
                float dist = de(p);
                if (dist < det)  sh=0.2;
                totalDist += dist;
            }
        }
        return sh;
}

float AO( in vec3 pos, in vec3 nor ) //by iq... but I had to unroll it! (Firefox fault)
{
    float ao = 1.0;
    float aoi = 0.0;
    float totao = 0.0;
    float sca = 20.0;
    float hr;
    vec3 aopos;
    float dd;
    hr = .015 + .01*float(aoi*aoi);
    aopos =  nor * hr + pos;
    dd = de( aopos );
    totao += -(dd-hr)*sca;
    sca *= 0.4;
    aoi++;
    hr = .015 + .01*float(aoi*aoi);
    aopos =  nor * hr + pos;
    dd = de( aopos );
    totao += -(dd-hr)*sca;
    sca *= 0.4;
    aoi++;
    hr = .015 + .01*float(aoi*aoi);
    aopos =  nor * hr + pos;
    dd = de( aopos );
    totao += -(dd-hr)*sca;
    sca *= 0.4;
    aoi++;
    hr = .015 + .01*float(aoi*aoi);
    aopos =  nor * hr + pos;
    dd = de( aopos );
    totao += -(dd-hr)*sca;
    sca *= 0.4;
    aoi++;
    hr = .015 + .01*float(aoi*aoi);
    aopos =  nor * hr + pos;
    dd = de( aopos );
    totao += -(dd-hr)*sca;
    sca *= 0.4;
    aoi++;
    return 1.0 - clamp( totao, 0.0, 1.0 );
}

vec3 light(in vec3 p, in vec3 dir) {
    vec3 n=normal(p);
    float sh=shadow(p, lightdir);
    float ao=AO(p, n);
    float diff=max(0.,dot(lightdir,-n));
    float amb=(.2+.6*max(0.,dot(normalize(skydir),-n)))*ao;
    vec3 r = reflect(lightdir,n);
    float spec=max(0.,dot(dir,-r));
    return (diff*1.5+pow(spec,20.)*.4)*sh*vec3(1,.9,.65)+amb*vec3(.8,.9,1.);
        }

vec3 raymarch(in vec3 from, in vec3 dir)
{
    float st,d=1., totdist=st=0.;
    vec3 p, col;
    for (int i=0; i<300; i++) {
        if (d>det && totdist<1.) {
            p=from+totdist*dir;
            d=de(p);
            det=detail*(1.+totdist*20.);
            totdist+=d;
            st+=max(0.,.035-d);
        }
    }
    float l=pow(max(0.,dot(normalize(-dir),normalize(lightdir))),4.);
    vec3 backg=vec3(.6,.8,1.)*.4*(.4+clamp(l,0.,.6))+vec3(1.,.9,.7)*l*.5;
    float y=(p.xy*rota2).y;
    if (d<det) {
        ot=clamp(pow(ot,2.)*4.,0.,1.);
        col=.5+vec3(ot*ot,ot,ot*ot*ot*1.1)*.7;
        col*=light(p-det*dir, dir);
        col = mix(col, backg, 1.0-exp(-9.*totdist*totdist));
    } else {
        col=backg;
    }
    return col+st*vec3(1.,.95,.8)*.05;
}

mat2 rot(float a) {
    float s=sin(a), c=cos(a);
    return mat2(c,s,-s,c);
}

void mainImage( out vec4 fragColor, in vec2 fragCoord )
{
    float t=radians(45.-iTime*10.);
    vec2 uv = fragCoord.xy / iResolution.xy*2.-1.;
    uv.y*=iResolution.y/iResolution.x;
    vec2 uv2=uv;
    float a=iTime*.3;

    uv.y-=.1;
    float h=sin(iTime*.3)*.011;

    vec3 from=vec3(-4.99+h,1.25-h,-3.+iTime*.05);
    vec3 dir=normalize(vec3(uv,.7));
    dir.yz*=rot(clamp(mouse.y*2.,-1.5,1.5));
    dir.xz*=rot(clamp(mouse.x*2.,-1.5,1.5));
    dir.xy*=rota;
    vec3 col=raymarch(from,dir);
    vec3 flare=vec3(1,.95,.93)*pow(max(0.,.8-length(uv2-mouse*1.5))/.8,1.5)*.3;
    col*=exp(-.5*length(uv2));

    col=col*vec3(1.1,1.03,1.)+vec3(.05,.02,.0);
    col+=vec3(1,.85,.7)*pow(max(0.,.4-length(dir.xy))/.3,2.)*.3;
    fragColor = vec4(col,1.);
}

// shadertoy end --------------------------------------------------------

void main() {
    vec4 color = vec4(0.);
    mainImage(color,gl_FragCoord.xy);
    gl_FragColor = color;
}
