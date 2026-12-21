precision highp float;

// Pass 1 de nodeeditor-0857 ("videosintedge", autor: jpupper)
uniform vec2 resolution;
uniform float time;

uniform float v1;
uniform float v1_amp;
uniform float v2;
uniform float v2_amp;
uniform float v3;
uniform float v3_amp;
uniform float v4;
uniform float v4_amp;
uniform float faser;
uniform float faseg;
uniform float faseb;
uniform float speed;
uniform float e_force;

#define PI 3.14159265359

float mapr2(float _value, float _low2, float _high2) {
    return _low2 + (_high2 - _low2) * _value;
}

float desf2(vec2 uv, float _fase) {
    float mt = time * speed * 10.0;
    float ampmax = 5.0;
    float mv1_amp = mapr2(v1_amp, 0.0, ampmax);
    float mv2_amp = mapr2(v2_amp, 0.0, ampmax);
    float mv3_amp = mapr2(v3_amp, 0.0, ampmax);
    float mv4_amp = mapr2(v4_amp, 0.0, ampmax);

    float e = sin(uv.y * mapr2(v1, 0.0, 100.0) + mt + _fase
              + sin(uv.y * mapr2(v2, 0.0, 100.0) + mt + _fase
              + sin(uv.x * mapr2(v3, 0.0, 100.0) + mt + _fase
              + sin(uv.y * mapr2(v4, 0.0, 100.0) + mt + _fase
              ) * mv4_amp * 0.5 + mv4_amp * 0.5
              ) * mv3_amp * 0.5 + mv3_amp * 0.5
              ) * mv2_amp * 0.5 + mv2_amp * 0.5
              ) * mv1_amp * 0.5 + mv1_amp * 0.5;
    return e;
}

void main() {
    vec2 uv = gl_FragCoord.xy / resolution;

    float m_faser = faser * PI * 2.0;
    float m_faseg = faseg * PI * 2.0;
    float m_faseb = faseb * PI * 2.0;

    float e1 = desf2(uv, m_faser);
    float e2 = desf2(uv, m_faseg);
    float e3 = desf2(uv, m_faseb);

    vec3 fin = vec3(e1, e2, e3) * e_force;
    gl_FragColor = vec4(fin, 1.0);
}
