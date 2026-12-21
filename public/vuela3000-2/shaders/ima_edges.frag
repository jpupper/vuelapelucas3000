precision highp float;

// Pass 2 de nodeeditor-0857 ("videosintedge", autor: jpupper): ima_edges
uniform vec2 resolution;
uniform sampler2D iChannel0;

uniform float effect_mix;
uniform float effect_exp;
uniform float color_mix;
uniform float sample_size;
uniform float brightness;
uniform float masterBrightness;

void main() {
    vec2 uv = gl_FragCoord.xy / resolution;
    float size = floor(2.0 + sample_size * 8.0);
    float it = size * size;
    vec3 C = texture2D(iChannel0, uv).rgb;
    vec3 R = vec3(0.0);

    for (int i = 0; i < 100; i++) {
        float fi = float(i);
        if (fi >= it) break;
        vec2 p = vec2(mod(fi, size), floor(fi / size)) - floor(size * 0.5);
        vec3 aC = texture2D(iChannel0, (gl_FragCoord.xy + p) / resolution).rgb;
        R += pow(distance(C, aC), max(0.05, effect_exp * 3.0));
    }

    R /= max(1.0, it);
    R = mix(R, C * R, color_mix);
    R *= 1.0 + brightness * 50.0;
    R = mix(C, R, effect_mix);
    R *= masterBrightness;

    gl_FragColor = vec4(R, 1.0);
}
