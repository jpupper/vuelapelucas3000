precision highp float;

// ============================================================================
//  COMPOSITE FINAL — Combina CAPA FINAL (shader fondo ya desplazado) +
//  CAPA GALERIA (buffer de flyers) con modo de fusion, opacidad y colormix.
// ============================================================================

uniform vec2 resolution;
uniform sampler2D uBgTex;
uniform sampler2D uFlyerTex;

uniform float uOpacity;
uniform float colormix;
uniform float blendmode; // 0:Normal, 1:Screen, 2:Add, 3:Lighten, 4:MatrixMix, 5:Overlay

vec3 applyBlend(vec3 base, vec3 top, float alpha, float mode) {
    int m = int(floor(mode + 0.5));
    vec3 blended = top;
    if (m == 1) {
        blended = 1.0 - (1.0 - base) * (1.0 - top);
    } else if (m == 2) {
        blended = min(base + top, vec3(1.0));
    } else if (m == 3) {
        blended = max(base, top);
    } else if (m == 4) {
        blended = mix(base, top * (0.45 + 0.85 * base), clamp(length(top) * 0.85, 0.0, 1.0));
    } else if (m == 5) {
        vec3 low = 2.0 * base * top;
        vec3 high = 1.0 - 2.0 * (1.0 - base) * (1.0 - top);
        blended = mix(low, high, step(vec3(0.5), base));
    }
    return mix(base, blended, clamp(alpha, 0.0, 1.0));
}

void main() {
    vec2 uv = gl_FragCoord.xy / resolution;
    vec3 bgCol = texture2D(uBgTex, uv).rgb;
    vec4 fl = texture2D(uFlyerTex, uv);

    float alpha = clamp(fl.a * uOpacity, 0.0, 1.0);
    if (alpha <= 0.001) {
        gl_FragColor = vec4(bgCol, 1.0);
        return;
    }

    vec3 flyerCol = mix(fl.rgb, fl.rgb * (0.35 + 1.15 * bgCol), colormix);
    vec3 finalCol = applyBlend(bgCol, flyerCol, alpha, blendmode);

    gl_FragColor = vec4(finalCol, 1.0);
}
