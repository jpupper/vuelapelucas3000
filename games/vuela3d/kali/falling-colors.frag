// Falling Colors — Kali / Fullscreen Code
// https://fullscreencode.com/kali/obras/code/falling-colors-qmulpe/index.html
// Adaptación para Vuela 3000 3D · WebGL 2
uniform float time;
uniform vec2 mouse;
uniform vec2 resolution;

#define iResolution resolution
#define iMouse mouse
#define iTime time

// shadertoy begin ----------------------------------------------------

#define t iTime*.2
float maxdist = 60.;
vec3 col;

mat2 rot(float a)
{
    float s = sin(a), c = cos(a);
    return mat2(c, s, -s, c);
}

float de(vec3 p)
{
    float z = p.z;
    vec3 ot = vec3(1000);
    float m = 1000.;
    float sc = 1.;
    p.xy *= rot(p.z * .1 + t * 3.);
    p = abs(4. - mod(p, 8.));
    vec3 cp=p;
    for (int i = 0; i < 20; i++)
    {

        p.xy = abs(p.xy + .5)-abs(p.xy - .5) - p.xy;

        float s=2.;
        p = p * s - 2.;

        p.xz *= rot(.3);

        sc =sc* s;
        if(i<3) ot = min(ot, abs(p));
        m = min(m, abs(length(p.x)));
    }
    col = exp(-3. * ot);
    col *= step(.5,fract(-t * 3. +z*.03+m*.05));
    return (length(p.xy) / sc - .1) * .5;
}

vec3 normal(vec3 p) {
    vec3 e=vec3(0.,.001,0.);
    return normalize(vec3(de(p+e.yxx),de(p+e.xyx),de(p+e.xxy))-de(p));
}

vec3 march(vec3 from, vec3 dir)
{
    float d, td = 0.;
    vec3 p, c = vec3(0), ot = vec3(1000), g=c;
    for (int i = 0; i < 80; i++)
    {
        p = from + dir * td;
        d = de(p);
        td += max(.002, abs(d));
        if (d<.001 || td > maxdist) break;
        g = max(col*max(0.,2.-d),g);

    }
    if (d<.001) {
        vec3 n=normal(p);
        c = (.5+col) * max(0.,dot(dir,-n));
    }

    return (c+pow(g,vec3(1.5)))*exp(-.07*td);
}

void mainImage( out vec4 fragColor, in vec2 fragCoord )
{
    // Normalized pixel coordinates (from 0 to 1)
    vec2 uv = fragCoord / iResolution.xy-.5;
    uv.x*=iResolution.x / iResolution.y;
    vec3 dir = normalize(vec3(uv, .5));
    vec3 from = vec3(cos(t*2.) * 0., 1., t*20.);
    dir.yz *= rot((mouse.y-.5)*3.);
    dir.xz *= rot((mouse.x-.5)*3.);
    dir.xy *= rot(t);
    vec3 c = march(from, dir);
    fragColor = vec4(c,1.0);
}
// shadertoy end --------------------------------------------------------

void main() {
    vec4 color = vec4(0.);
    mainImage(color,gl_FragCoord.xy);
    gl_FragColor = color;
}
