precision highp float;

// ============================================================================
//  SHIP & POWER-UP SHADER FX OVERLAY (WebGL Transparent Layer)
//  - Escudo   : Campo de fuerza HEXAGONAL esferico con brillo Fresnel y scan
//  - Slowmode : Glow + STROBO ultra lento hipnotico (nave + atmosfera)
//  - Vida     : Llamarada procedural de FUEGO FBM al agarrar +1 vida
//  - Iman     : Campo de flujo magnetico / glow suave con lineas de atraccion
//  - Mejoras  : Glow volumetrico con rayos suaves alrededor de cada item volador
// ============================================================================

uniform vec2 resolution;
uniform float time;

// Estado de la nave (en coordenadas normalizadas 0..1, origen abajo-izquierda)
uniform vec2 uShipPos;
uniform float uShipRadius;       // radio base normalizado por resolution.y

// Intensidades activas (0..1, con parpadeo suave al expirar)
uniform float uShield;           // 0..1
uniform float uShieldFlash;      // 0..1 destello al bloquear policia
uniform float uSlowmo;           // 0..1
uniform float uMagnet;           // 0..1
uniform float uMagnetRadius;     // radio magnetico normalizado por resolution.y
uniform float uVidaBurst;        // 0..1 decae tras agarrar vida (efecto fuego!)
uniform float uBombBurst;        // 0..1 decae tras agarrar bomba (onda expansiva total)
uniform vec2 uBombOrigin;        // origen normalizado de la explosion de bomba

// Hasta 6 items voladores visibles: xy = pos normalizada, z = radio, w = tipo (1..5)
// 1=escudo, 2=vida, 3=slowmode, 4=iman, 5=bomba
uniform int uItemCount;
uniform vec4 uItems[6];

#define PI 3.14159265359

float hash21(vec2 p) {
    p = fract(p * vec2(127.1, 311.7));
    p += dot(p, p + 34.5);
    return fract(p.x * p.y);
}

float vnoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(
        mix(hash21(i + vec2(0.0, 0.0)), hash21(i + vec2(1.0, 0.0)), u.x),
        mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x),
        u.y
    );
}

float fbm(vec2 p) {
    float v = 0.0;
    float a = 0.5;
    mat2 m = mat2(0.8, 0.6, -0.6, 0.8);
    for (int i = 0; i < 4; i++) {
        v += a * vnoise(p);
        p = m * p * 2.05;
        a *= 0.5;
    }
    return v;
}

// Distancia a borde hexagonal (0 en borde, 0.5 en centro de celda)
vec4 hexCoords(vec2 uv) {
    vec2 r = vec2(1.0, 1.7320508);
    vec2 h = r * 0.5;
    vec2 a = mod(uv, r) - h;
    vec2 b = mod(uv - h, r) - h;
    vec2 gv = dot(a, a) < dot(b, b) ? a : b;
    vec2 id = uv - gv;
    float d = max(dot(abs(gv), normalize(r)), abs(gv.x));
    return vec4(gv.x, gv.y, 0.5 - d, hash21(floor(id * 10.0) * 0.1));
}

vec3 itemColor(float t) {
    if (t < 1.5) return vec3(0.18, 0.78, 1.0);   // escudo: cyan electrico
    if (t < 2.5) return vec3(1.0, 0.28, 0.36);   // vida: rojo-rosa fuego
    if (t < 3.5) return vec3(0.55, 0.98, 0.58);  // slowmode: verde-violeta chill
    if (t < 4.5) return vec3(1.0, 0.78, 0.12);   // iman: dorado magnetico
    return vec3(1.0, 0.36, 0.08);                // bomba: naranja explosivo
}

vec3 itemAccent(float t) {
    if (t < 1.5) return vec3(1.0, 0.92, 0.25);
    if (t < 2.5) return vec3(1.0, 0.78, 0.20);
    if (t < 3.5) return vec3(0.62, 0.32, 0.98);
    if (t < 4.5) return vec3(1.0, 0.12, 0.52);
    return vec3(1.0, 0.94, 0.25);                // bomba: chispa amarilla
}

void main() {
    vec2 uv = gl_FragCoord.xy / resolution;
    float aspect = resolution.x / resolution.y;

    vec3 outCol = vec3(0.0);
    float outAlpha = 0.0;

    // ------------------------------------------------------------------------
    // 1) GLOW VOLUMETRICO SHADER ALREDEDOR DE LAS MEJORAS VOLADORAS
    // ------------------------------------------------------------------------
    for (int i = 0; i < 6; i++) {
        if (i >= uItemCount) break;
        vec4 it = uItems[i];
        vec2 dp = uv - it.xy;
        dp.x *= aspect;
        float r = length(dp);
        float rad = max(0.02, it.z);

        if (r < rad * 3.0) {
            float nr = r / rad;
            float ang = atan(dp.y, dp.x);
            float rays = 0.72 + 0.28 * sin(ang * 6.0 - time * 2.4 + float(i) * 1.7);
            float pulse = 0.88 + 0.12 * sin(time * 4.2 + float(i) * 2.1);

            // Halo suave tipo bloom GPU + anillo energetico fino
            float glow = exp(-nr * nr * 1.15) * 0.62 * rays * pulse;
            float ring = exp(-pow((nr - 0.92) * 7.5, 2.0)) * 0.48 * pulse;
            float shimmer = 0.5 + 0.5 * sin(ang * 3.0 + time * 3.2 - nr * 5.0);

            vec3 c1 = itemColor(it.w);
            vec3 c2 = itemAccent(it.w);
            vec3 col = mix(c1, c2, shimmer * 0.55);

            float a = clamp(glow + ring, 0.0, 0.85);
            outCol += col * a;
            outAlpha = max(outAlpha, a * 0.78);
        }
    }

    // Coordenadas relativas a la nave (corregidas por aspecto)
    vec2 sp = uv - uShipPos;
    sp.x *= aspect;
    float sDist = length(sp);
    float sRad = max(0.04, uShipRadius);

    // ------------------------------------------------------------------------
    // 2) IMAN: GLOW MAGNETICO SUAVE + ONDAS DE ATRACCION HACIA LA NAVE
    // ------------------------------------------------------------------------
    if (uMagnet > 0.01) {
        float mRad = max(sRad * 1.5, uMagnetRadius);
        float mr = sDist / mRad;
        if (mr < 1.35) {
            float ang = atan(sp.y, sp.x);
            // Ondas suaves viajando hacia adentro (succion magnetica)
            float waveIn = sin(mr * 16.0 + time * 5.5 + sin(ang * 4.0 - time * 2.0) * 0.6) * 0.5 + 0.5;
            waveIn = pow(waveIn, 3.0);

            float fieldMask = smoothstep(1.08, 0.75, mr) * smoothstep(0.15, 0.45, mr);
            float outerRim = exp(-pow((mr - 0.96) * 16.0, 2.0));
            float coreGlow = exp(-pow(sDist / (sRad * 1.45), 2.0)) * 0.55;

            vec3 magCol = mix(vec3(1.0, 0.82, 0.15), vec3(1.0, 0.12, 0.55), 0.5 + 0.5 * sin(ang * 2.0 - time * 2.5));
            float a = (waveIn * fieldMask * 0.34 + outerRim * 0.65 + coreGlow * 0.5) * uMagnet;
            outCol += magCol * a * 1.25;
            outAlpha = max(outAlpha, clamp(a, 0.0, 0.82));
        }
    }

    // ------------------------------------------------------------------------
    // 3) SLOWMODE: STROBO ULTRA LENTO HIPNOTICO + GLOW SOBRE LA NAVE
    // ------------------------------------------------------------------------
    if (uSlowmo > 0.01) {
        // Strobo MUY lento y suave (ciclo ~2.8 segundos con pico luminoso largo y respiro oscuro)
        float slowWave = sin(time * 2.15) * 0.5 + 0.5;
        float strobe = pow(slowWave, 2.6);
        float subPulse = sin(time * 0.95 + 1.1) * 0.5 + 0.5;

        // Glow envolvente alrededor de la nave que respira con el strobo lento
        float nr = sDist / (sRad * 1.9);
        float ang = atan(sp.y, sp.x);
        float auraNoise = 0.75 + 0.25 * fbm(sp * 9.0 + vec2(time * 0.4, -time * 0.3));
        float shipGlow = exp(-nr * nr * 0.85) * (0.28 + 0.68 * strobe) * auraNoise;
        float slowRing = exp(-pow((nr - (0.65 + 0.38 * subPulse)) * 7.0, 2.0)) * (0.22 + 0.55 * strobe);

        vec3 slowCol1 = vec3(0.42, 0.98, 0.68); // menta psicodelico
        vec3 slowCol2 = vec3(0.62, 0.28, 1.0);  // violeta profundo
        vec3 slowCol = mix(slowCol2, slowCol1, 0.5 + 0.5 * sin(ang * 2.0 - time * 0.8 + nr * 2.0));

        // Sutil flash strobo lento atmosferico en los bordes de pantalla
        vec2 edgeD = abs(uv - 0.5) * 2.0;
        float vig = smoothstep(0.45, 1.35, length(edgeD));
        float bgStrobe = vig * (0.06 + 0.22 * strobe) * uSlowmo;

        float aShip = (shipGlow + slowRing) * uSlowmo;
        outCol += slowCol * (aShip * 1.15 + bgStrobe);
        outAlpha = max(outAlpha, clamp(aShip * 0.8 + bgStrobe * 0.85, 0.0, 0.82));
    }

    // ------------------------------------------------------------------------
    // 4) ESCUDO: DOMO HEXAGONAL ENERGETICO CON BRILLO FRESNEL Y SCANLINE
    // ------------------------------------------------------------------------
    if (uShield > 0.01) {
        // Domo ligeramente ovalado para envolver la nave con elegancia
        vec2 ep = vec2(sp.x / (sRad * 1.62), sp.y / (sRad * 1.28));
        float er = length(ep);

        if (er < 1.22) {
            // Proyeccion esferica sobre el domo para que los hexagonos se curven en 3D
            float z = sqrt(max(0.001, 1.0 - min(er * er, 0.999)));
            vec2 domeUv = ep / (0.45 + z * 0.65);

            // Grilla hexagonal animada
            vec4 hc = hexCoords(domeUv * 5.8 + vec2(time * 0.25, -time * 0.15));
            float hexEdge = smoothstep(0.085, 0.012, hc.z);

            // Onda de escaneo cruzando el escudo
            float scan = smoothstep(0.35, 0.0, abs(fract(domeUv.x * 0.45 - time * 0.55) - 0.5));
            // Destello celular por celda hexagonal
            float cellShimmer = 0.55 + 0.45 * sin(time * 3.5 + hc.w * 25.0);

            // Borde Fresnel luminoso + interior semitransparente para ver bien la nave
            float inside = smoothstep(1.03, 0.93, er);
            float fresnel = pow(clamp(er, 0.0, 1.0), 2.4);
            float outerGlow = exp(-pow((er - 1.0) * 9.5, 2.0));

            vec3 hexCyan = vec3(0.16, 0.84, 1.0);
            vec3 hexGold = vec3(1.0, 0.92, 0.30);
            vec3 hexCol = mix(hexCyan, hexGold, scan * 0.55 + fresnel * 0.25);
            hexCol = mix(hexCol, vec3(1.0), uShieldFlash * 0.75);

            float hexPattern = hexEdge * (0.32 + 0.68 * fresnel + scan * 0.45) * cellShimmer;
            float fillDome = (0.08 + 0.34 * fresnel + uShieldFlash * 0.45) * inside;
            float a = (hexPattern * inside + fillDome + outerGlow * (0.72 + uShieldFlash * 0.5)) * uShield;

            outCol += hexCol * a * 1.3;
            outAlpha = max(outAlpha, clamp(a * 0.88, 0.0, 0.92));
        }
    }

    // ------------------------------------------------------------------------
    // 5) VIDA (+1 VIDA): EFECTO DE FUEGO VOLUMETRICO PROCEDURAL SOBRE LA NAVE
    // ------------------------------------------------------------------------
    if (uVidaBurst > 0.01) {
        // Coordenadas de llama alrededor de la nave (sube hacia arriba en Y)
        vec2 fp = sp / (sRad * 1.65);
        // Ensancha abajo y se afina en lenguas hacia arriba
        float flameY = fp.y;
        if (length(fp) < 2.2) {
            vec2 nUv = vec2(fp.x * 2.8, fp.y * 1.7 - time * 5.8);
            float n1 = fbm(nUv);
            float n2 = fbm(nUv * 2.1 + vec2(3.1, -time * 3.5));
            float turb = n1 * 0.68 + n2 * 0.32;

            // Forma de llamarada envolviendo y subiendo desde la nave
            float radial = length(vec2(fp.x * 1.05, (fp.y - 0.18) * 0.82));
            float flameShape = (1.15 - radial) + (turb - 0.42) * 0.95;
            // Mas intenso al subir un poco
            flameShape *= smoothstep(-1.15, -0.25, flameY);
            float flame = smoothstep(0.18, 0.85, flameShape) * uVidaBurst;

            // Anillo expansivo de calor al instante de agarrar la vida
            float shockR = (1.0 - uVidaBurst) * 2.1 + 0.35;
            float shock = exp(-pow((length(fp) - shockR) * 8.0, 2.0)) * uVidaBurst * 0.7;

            // Paleta de fuego caliente (rojo -> naranja Pamilo -> amarillo -> nucleo blanco)
            vec3 fireCol = mix(vec3(0.95, 0.14, 0.08), vec3(1.0, 0.56, 0.05), clamp(flame * 1.5, 0.0, 1.0));
            fireCol = mix(fireCol, vec3(1.0, 0.95, 0.45), smoothstep(0.45, 0.92, flame));
            fireCol += vec3(0.35, 0.25, 0.1) * shock;

            float a = clamp(flame * 0.92 + shock, 0.0, 0.95);
            outCol += fireCol * a * 1.35;
            outAlpha = max(outAlpha, a * 0.88);
        }
    }

    // ------------------------------------------------------------------------
    // 6) BOMBA: ONDA EXPANSIVA SUPERNOVA + LLAMARADA RADIAL EN TODA LA PANTALLA
    // ------------------------------------------------------------------------
    if (uBombBurst > 0.01) {
        vec2 bp = uv - uBombOrigin;
        bp.x *= aspect;
        float bDist = length(bp);
        float progress = 1.0 - uBombBurst; // 0 -> 1 al expandirse

        // Radio de onda expansiva que barre toda la pantalla
        float waveR = progress * (aspect * 1.35 + 0.45);
        float ang = atan(bp.y, bp.x);
        float jagged = (fbm(vec2(ang * 3.2, progress * 6.0)) - 0.5) * 0.09;

        // Anillo principal ardiente + segundo anillo energetico interior
        float ring1 = exp(-pow((bDist - waveR + jagged) * 14.0, 2.0));
        float ring2 = exp(-pow((bDist - waveR * 0.74 - jagged * 0.6) * 18.0, 2.0)) * 0.75;

        // Nucleo explosivo inicial + destello calido global que decae rapido
        float coreFlash = exp(-bDist * 3.8) * pow(uBombBurst, 1.5) * 1.1;
        float screenFlash = pow(uBombBurst, 3.2) * 0.55;

        vec3 blastCol = mix(vec3(1.0, 0.24, 0.06), vec3(1.0, 0.92, 0.28), clamp(ring1 + coreFlash, 0.0, 1.0));
        blastCol = mix(blastCol, vec3(1.0, 0.98, 0.92), pow(uBombBurst, 2.4) * 0.65);

        float a = clamp((ring1 * 0.95 + ring2 * 0.65) * pow(uBombBurst, 0.55) + coreFlash + screenFlash, 0.0, 0.96);
        outCol += blastCol * a * 1.4;
        outAlpha = max(outAlpha, a * 0.92);
    }

    // Salida en premultiplied alpha para blending suave y luminoso sobre el canvas p5
    outCol = min(outCol, vec3(1.6));
    gl_FragColor = vec4(outCol, clamp(outAlpha, 0.0, 1.0));
}
