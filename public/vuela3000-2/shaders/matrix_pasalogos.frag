precision highp float;

// ============================================================================
//  MATRIX ITERATIONS PASALOGOS — Galeria Parallax con Subdivision fract()
//  Basado en matrixiterations (jpupper / Guipper / JP Shader Editor)
//  Renderiza el buffer RGBA de flyers/fotos parallax (con blur por capa,
//  fundido de bordes y cambio de flyers por crossfade suave en tileCycle).
//  Este buffer alimenta tanto el FLYER DISPLACE del shader de fondo como el
//  compositor final.
// ============================================================================

uniform vec2 resolution;
uniform float time;
uniform float uScrollPhase;
uniform float uTileCyclePhase;  // fase integrada en JS para transiciones sin saltos
uniform float uTileCycleActive; // 1.0 cuando tileCycle > 0

uniform sampler2D uAtlas0;
uniform sampler2D uAtlas1;

uniform float uGridSize;      // tiles por lado en cada atlas (ej. 6.0 u 8.0)
uniform float uTotalImages;   // cantidad total de imagenes activas
uniform float uAtlas0Count;   // cuantas imagenes estan en atlas 0
uniform float uUseAtlas1;     // 1.0 si hay imagenes en atlas 1

// Parametros Matrix Iterations + Pasalogos Parallax
uniform float uEnabled;
uniform float cnt;              // capas / iteraciones (mapeado 1..10)
uniform float zoom;             // escala base de la grilla
uniform float zoom_index;       // diferencia de escala entre capas (parallax)
uniform float fractalize;       // subdivision fract() base
uniform float fractalize_index; // subdivision fract() incremental por capa
uniform float parallax;         // diferencia de velocidad entre fondo y frente
uniform float spacing;          // margen/espaciado entre flyers dentro de cada celda
uniform float density;          // probabilidad de celda ocupada
uniform float jitter;           // variacion organica de posicion y tamano por celda
uniform float freq;             // rotacion progresiva por capa (matrixiterations)
uniform float fase;             // angulo base
uniform float speedrot;         // velocidad de rotacion
uniform float speedy;           // deriva vertical
uniform float layerFade;        // atenuacion atmosferica de capas lejanas
uniform float edgeFade;         // fundido/feather de bordes de cada flyer (0..1)
uniform float depthBlur;        // blur por capa desde la 2da capa (0=nitido, 1=total blur)

#define PI 3.14159265359

float mapr(float _value, float _low2, float _high2) {
    return _low2 + (_high2 - _low2) * _value;
}

mat2 scale2d(vec2 _scale) {
    return mat2(_scale.x, 0.0, 0.0, _scale.y);
}

mat2 rotate2d(float _angle) {
    float c = cos(_angle);
    float s = sin(_angle);
    return mat2(c, -s, s, c);
}

float hash21(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
}

vec2 hash22(vec2 p) {
    float n = hash21(p);
    return vec2(n, hash21(p + n + 19.19));
}

// Muestrea una imagen por indice desde el atlas 0 o atlas 1
vec4 sampleAtlas(float imgIdx, vec2 localUv) {
    vec2 safeUv = clamp(localUv, vec2(0.004), vec2(0.996));
    float idx = floor(mod(imgIdx, max(1.0, uTotalImages)));
    float gs = max(1.0, uGridSize);

    if (idx < uAtlas0Count || uUseAtlas1 < 0.5) {
        float col = mod(idx, gs);
        float row = floor(idx / gs);
        vec2 tileOrigin = vec2(col, (gs - 1.0) - row) / gs;
        vec2 atlasUv = tileOrigin + safeUv / gs;
        return texture2D(uAtlas0, atlasUv);
    } else {
        float idx1 = idx - uAtlas0Count;
        float col = mod(idx1, gs);
        float row = floor(idx1 / gs);
        vec2 tileOrigin = vec2(col, (gs - 1.0) - row) / gs;
        vec2 atlasUv = tileOrigin + safeUv / gs;
        return texture2D(uAtlas1, atlasUv);
    }
}

// Muestrea una imagen con blur bokeh/gaussiano clampeado dentro del tile
vec4 sampleAtlasBlurred(float imgIdx, vec2 localUv, float blurAmount) {
    if (blurAmount <= 0.005) {
        return sampleAtlas(imgIdx, localUv);
    }

    float r1 = blurAmount * 0.042;
    float r2 = blurAmount * 0.095;

    vec4 acc = sampleAtlas(imgIdx, localUv) * 0.16;

    acc += sampleAtlas(imgIdx, localUv + vec2( r1,  0.0)) * 0.055;
    acc += sampleAtlas(imgIdx, localUv + vec2(-r1,  0.0)) * 0.055;
    acc += sampleAtlas(imgIdx, localUv + vec2( 0.0,  r1)) * 0.055;
    acc += sampleAtlas(imgIdx, localUv + vec2( 0.0, -r1)) * 0.055;
    float d1 = r1 * 0.7071;
    acc += sampleAtlas(imgIdx, localUv + vec2( d1,  d1)) * 0.055;
    acc += sampleAtlas(imgIdx, localUv + vec2(-d1,  d1)) * 0.055;
    acc += sampleAtlas(imgIdx, localUv + vec2( d1, -d1)) * 0.055;
    acc += sampleAtlas(imgIdx, localUv + vec2(-d1, -d1)) * 0.055;

    acc += sampleAtlas(imgIdx, localUv + vec2( r2,  0.0)) * 0.05;
    acc += sampleAtlas(imgIdx, localUv + vec2(-r2,  0.0)) * 0.05;
    acc += sampleAtlas(imgIdx, localUv + vec2( 0.0,  r2)) * 0.05;
    acc += sampleAtlas(imgIdx, localUv + vec2( 0.0, -r2)) * 0.05;
    float d2 = r2 * 0.7071;
    acc += sampleAtlas(imgIdx, localUv + vec2( d2,  d2)) * 0.05;
    acc += sampleAtlas(imgIdx, localUv + vec2(-d2,  d2)) * 0.05;
    acc += sampleAtlas(imgIdx, localUv + vec2( d2, -d2)) * 0.05;
    acc += sampleAtlas(imgIdx, localUv + vec2(-d2, -d2)) * 0.05;

    return acc;
}

void main() {
    if (uEnabled < 0.5 || uTotalImages < 0.5) {
        gl_FragColor = vec4(0.0);
        return;
    }

    vec2 screenUv = gl_FragCoord.xy / resolution;
    float fix = resolution.x / resolution.y;
    int mapcnt = int(floor(mapr(cnt, 1.0, 10.0) + 0.5));
    float fCnt = max(1.0, float(mapcnt));

    float mapfase = mapr(fase, -PI, PI);
    float mapspeedrot = mapr(speedrot, -0.8, 0.8);
    float mapspeedy = mapr(speedy, -0.6, 0.6);

    // Acumulador premultiplicado (RGB*A, A) para composicion limpia capa sobre capa
    vec3 accumPremul = vec3(0.0);
    float accumAlpha = 0.0;

    const int MAX_LAYERS = 10;
    for (int i = 0; i < MAX_LAYERS; i++) {
        if (i >= mapcnt) break;

        float fi = float(i);
        float depth = (mapcnt == 1) ? 1.0 : fi / (fCnt - 1.0);

        vec2 uv2 = screenUv;
        uv2.x *= fix;
        vec2 center = vec2(0.5 * fix, 0.5);

        float baseScale = mix(0.45, 3.2, zoom);
        float layerScaleSpread = mix(1.0 + zoom_index * 2.4, max(0.32, 1.0 - zoom_index * 0.48), depth);
        float fracMult = (1.0 + fractalize * 2.6) * mix(1.0, 1.0 + (1.0 - depth) * 1.8, fractalize_index);

        uv2 -= center;
        float angle = (fi * PI * 2.0 * freq / max(1.0, fCnt)) + mapfase + time * mapspeedrot * (0.4 + 0.6 * depth);
        uv2 = rotate2d(angle) * uv2;
        uv2 = scale2d(vec2(baseScale * layerScaleSpread * fracMult)) * uv2;
        uv2 += center;

        float speedFactor = mix(max(0.18, 1.0 - parallax * 0.78), 1.0 + parallax * 0.95, depth);
        uv2.x -= uScrollPhase * speedFactor;
        uv2.y += time * mapspeedy * speedFactor;

        uv2 += vec2(fi * 3.713, fi * 1.917);

        vec2 cellId = floor(uv2);
        vec2 localUv = fract(uv2);

        vec2 rnd = hash22(cellId + vec2(fi * 31.7, fi * 13.3));
        float rndPresence = hash21(cellId * 1.37 + vec2(fi * 7.1, 4.2));
        float rndImg = hash21(cellId * 2.19 + vec2(fi * 17.9, 9.7));

        float layerDensity = clamp(density * mix(1.1, 0.85, depth), 0.05, 1.0);
        if (rndPresence > layerDensity) {
            continue;
        }

        float pad = mix(0.02, 0.36, spacing);
        vec2 jitterOffset = (rnd - 0.5) * jitter * pad * 1.35;
        float sizeVar = 1.0 - (hash21(cellId + vec2(5.1, fi)) * 0.35 * jitter);

        vec2 cardUv = (localUv - 0.5 - jitterOffset) / max(0.15, (1.0 - pad * 2.0) * sizeVar) + 0.5;
        if (cardUv.x < 0.0 || cardUv.x > 1.0 || cardUv.y < 0.0 || cardUv.y > 1.0) {
            continue;
        }

        // Blur por profundidad: capa 1 (frente: i == mapcnt - 1) siempre nitida;
        // a partir de la 2da capa (fromFront >= 1) aplica blur segun depthBlur (0..1)
        int fromFront = (mapcnt - 1) - i;
        float layerBlur = 0.0;
        if (fromFront >= 1 && depthBlur > 0.001) {
            float depthRank = float(fromFront) / max(1.0, fCnt - 1.0);
            layerBlur = depthBlur * mix(0.58, 1.0, depthRank);
        }

        // Cambio de flyer por FUNDIDO SUAVE (crossfade premultiplicado, sin saltos bruscos)
        float baseIdx = floor(rndImg * uTotalImages) + fi * 7.0;
        vec4 tex;
        if (uTileCycleActive > 0.5) {
            float cycleRaw = uTileCyclePhase + rnd.x * 11.3 + rnd.y * 5.7;
            float cycleStep = floor(cycleRaw);
            float cycleFrac = fract(cycleRaw);
            // 30% estable + 70% fundido cruzado suave
            float fadeT = smoothstep(0.30, 1.0, cycleFrac);

            vec4 texA = sampleAtlasBlurred(baseIdx + cycleStep, cardUv, layerBlur);
            if (fadeT > 0.002) {
                vec4 texB = sampleAtlasBlurred(baseIdx + cycleStep + 1.0, cardUv, layerBlur);
                float outA = mix(texA.a, texB.a, fadeT);
                vec3 premulMix = mix(texA.rgb * texA.a, texB.rgb * texB.a, fadeT);
                vec3 outRgb = (outA > 0.001) ? (premulMix / outA) : vec3(0.0);
                tex = vec4(outRgb, outA);
            } else {
                tex = texA;
            }
        } else {
            tex = sampleAtlasBlurred(baseIdx, cardUv, layerBlur);
        }

        if (tex.a <= 0.02) {
            continue;
        }

        // Suavizado y fundido de bordes
        float feather = 0.02 + edgeFade * 0.44 + layerBlur * 0.06;
        vec2 edge = smoothstep(vec2(0.0), vec2(feather), cardUv) * smoothstep(vec2(0.0), vec2(feather), 1.0 - cardUv);
        float edgeMask = edge.x * edge.y;

        // Atenuacion por profundidad (capas lejanas mas traslucidas)
        float depthVis = mix(1.0 - layerFade * 0.65, 1.0, depth);
        float srcA = clamp(tex.a * edgeMask * depthVis, 0.0, 1.0);

        // Porter-Duff Over en premultiplicado
        accumPremul = tex.rgb * srcA + accumPremul * (1.0 - srcA);
        accumAlpha = srcA + accumAlpha * (1.0 - srcA);
    }

    vec3 outCol = (accumAlpha > 0.001) ? (accumPremul / accumAlpha) : vec3(0.0);
    gl_FragColor = vec4(outCol, accumAlpha);
}
