// Trypta — Kali / Fullscreen Code
// https://fullscreencode.com/kali/obras/code/trypta-qmqbe5/index.html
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
#define hash2 rnd(fxrand+.11)
#define hash3 rnd(fxrand+.22)
#define hash4 rnd(fxrand+.33)
#define hash5 rnd(fxrand+.44)
#define hash6 rnd(fxrand+.55)
#define hash7 rnd(fxrand+.66)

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

vec3 fractal(vec2 uv) {
    float t=iTime*.01;
    vec2 p=uv*1.;
    float m=100.;
    for (int i=0; i<11; i++) {
        if (float(i+2)>iTime*5.) break;
        p*=rot(.5+hash1*2.+t);
        p=sin(p+hash2*.17)/max(.3+hash3*.2,dot(p,p))-0.15;
        m=min(m,abs(length(p)-.9-hash4*.2));
    }
    m=1.-exp(-15.*m);
    vec3 col = vec3(m*2.,abs(p))*m;

    return col;
}

void mainImage( out vec4 fragColor, in vec2 fragCoord )
{
    // Normalized pixel coordinates (from 0 to 1)
    vec2 uv = fragCoord/iResolution.xy-.5;
    uv.x*=iResolution.x/iResolution.y;
    // Time varying pixel color
    vec3 col = fractal(uv);
    col=mix(vec3(length(col))*.7,col,.7);//*step(abs(uv.x),.3);
    // Output to screen
    fragColor = vec4(col,1.0)-rnd(uv.x+sin(uv.y*123.321))*.15;
}

// shadertoy end --------------------------------------------------------

void main() {
    vec4 color = vec4(0.);
    mainImage(color,gl_FragCoord.xy);
    gl_FragColor = color;
}
