/* ============================================================================
   VuelaGame — Background WebGL Engine + Matrix Iterations Pasalogos Atlas
   ----------------------------------------------------------------------------
   CAPA FINAL   : Shader de fondo (vuelapelucas-fondo / videosintedge / original)
   CAPA GALERIA : matrix_pasalogos.frag con subdivision fract() + Texture Atlases
                  de todos los flyers, fotos y dibujos de vuelapelucas3000.com.ar
   ============================================================================ */

(function () {
    'use strict';

    const STORAGE_KEY = 'vuela.2.config';

    const VERT_SRC = `
        attribute vec2 aPos;
        void main() {
            gl_Position = vec4(aPos, 0.0, 1.0);
        }
    `;

    const ORIGINAL_BG_FRAG = `
        precision mediump float;
        uniform vec2 resolution;
        uniform float time;
        uniform float masterBrightness;
        #define pi 3.14159265359
        mat2 rotate2d(float _angle) {
            return mat2(cos(_angle), -sin(_angle), sin(_angle), cos(_angle));
        }
        mat2 scale(vec2 _scale) {
            return mat2(_scale.x, 0.0, 0.0, _scale.y);
        }
        float random2(vec2 st, float seed) {
            return fract(sin(dot(st.xy + seed, vec2(12.9898, 78.233))) * 43758.5453123);
        }
        void main() {
            vec2 uv = gl_FragCoord.xy / resolution;
            float fix = resolution.x / resolution.y;
            uv.x *= fix;
            vec3 dib = vec3(1.0);
            const int mcnt = 10;
            for (int i = 1; i < mcnt; i++) {
                float fase = float(i) * pi * 2.0 / float(mcnt);
                vec2 uv2 = uv;
                uv2.x += time * 0.5;
                uv2 -= vec2(0.5);
                uv2 = scale(vec2(0.001 * float(i))) * uv2;
                uv2 += vec2(0.5);
                float e = random2(uv2 * vec2(0.001, 0.0005) * float(i), time * 0.000001 + fase);
                dib += vec3(e) * 0.2;
            }
            dib /= (float(mcnt) + 1.0);
            dib = smoothstep(0.15, 0.5, dib);
            gl_FragColor = vec4(dib * masterBrightness, 1.0);
        }
    `;

    function getDefaultConfig() {
        return {
            shaderMode: 'vuelapelucas-fondo',
            masterBrightness: 0.85,
            vuelapelucasFondo: {
                speed: 0.18,
                scale: 0.35,
                colorCycle: 0.20,
                contrast: 0.50,
                brightness: 0.65,
                flyerDisplace: 0.25
            },
            videosintedge: {
                v1: 0.308,
                v1_amp: 0.364,
                v2: 0.23,
                v2_amp: 0.706,
                v3: 0.542,
                v3_amp: 0.33,
                v4: 0.196,
                v4_amp: 0.572,
                faser: 0.466,
                faseg: 0.128,
                faseb: 0.06,
                speed: 0.5,
                e_force: 0.5,
                effect_mix: 0.85,
                effect_exp: 0.666,
                color_mix: 1.0,
                sample_size: 0.706,
                brightness: 1.0
            },
            pasalogos: {
                enabled: true,
                source: 'flyers',
                opacity: 0.88,
                baseSpeed: 0.18,
                direction: 1,
                difficultyFactor: 1.0,
                cnt: 0.38,
                zoom: 0.28,
                zoom_index: 0.58,
                fractalize: 0.15,
                fractalize_index: 0.25,
                parallax: 0.78,
                spacing: 0.34,
                density: 0.62,
                jitter: 0.55,
                freq: 0.0,
                fase: 0.5,
                speedrot: 0.5,
                speedy: 0.5,
                layerFade: 0.45,
                edgeFade: 0.0,
                depthBlur: 0.0,
                colormix: 0.10,
                blendmode: 0,
                tileCycle: 0.0
            },
            ship: {
                mode: 'classic',
                scale: 1.0,
                offsetX: 0.25,
                flipX: false,
                showFire: true,
                customImagePath: '',
                flagAmp: 1.0,
                flagSpeed: 1.0,
                flagInertia: 1.0,
                flagShading: 0.35
            },
            game: {
                maxLives: 5,
                powerupsEnabled: true,
                powerupInterval: 9,
                powerupDuration: 8,
                slowFactor: 0.35,
                magnetMult: 3.0,
                powerupSize: 78,
                adapttv: false,
                tvAspect: 1.333
            },
            audio: {
                enabled: true,
                masterVolume: 0.78,
                sfxVolume: 0.82,
                musicVolume: 0.45,
                tracks: {
                    pad: 0.70,
                    bass: 0.65,
                    chiptune: 0.62,
                    bells: 0.55
                },
                sfx: {
                    gameStart: 0.90,
                    jump: 0.75,
                    wigPop: 0.90,
                    policeHit: 0.95,
                    shieldBlock: 0.85,
                    powerup: 0.90,
                    bomba: 0.95,
                    letters: 0.85,
                    gameOver: 0.90
                }
            },
            shadow: {
                enabled: true,
                offsetX: 6,
                offsetY: 8,
                blur: 0,
                opacity: 0.85,
                color: '#080418',
                doublePass: true
            }
        };
    }

    function deepMerge(base, override) {
        if (!override || typeof override !== 'object') return base;
        const out = Array.isArray(base) ? base.slice() : Object.assign({}, base);
        for (const k of Object.keys(override)) {
            if (
                base[k] &&
                typeof base[k] === 'object' &&
                !Array.isArray(base[k]) &&
                override[k] &&
                typeof override[k] === 'object'
            ) {
                out[k] = deepMerge(base[k], override[k]);
            } else if (override[k] !== undefined) {
                out[k] = override[k];
            }
        }
        return out;
    }

    class VuelaBgEngine {
        constructor() {
            this.config = getDefaultConfig();
            this.canvas = null;
            this.gl = null;
            this.fxCanvas = null;
            this.fxGl = null;
            this.fxProgram = null;
            this.fxQuadBuf = null;
            this.fxState = null;
            this.programs = {};
            this.quadBuf = null;
            this.fboBg = null;
            this.texBg = null;
            this.fboAux = null;
            this.texAux = null;
            this.fboFlyers = null;
            this.texFlyers = null;
            this.atlasTex0 = null;
            this.atlasTex1 = null;
            this.atlasMeta = {
                gridSize: 6,
                totalImages: 0,
                atlas0Count: 0,
                useAtlas1: 0,
                source: ''
            };
            this.manifest = null;
            this.imageCache = new Map();
            this.startTime = performance.now();
            this.lastFrameTime = performance.now();
            this.scrollPhase = 0;
            this.fondoTime = 0;
            this.tileCyclePhase = 0;
            this.gameDifficulty = 1.0;
            this.isReady = false;
            this.statusText = 'Inicializando WebGL...';
            this.statusListeners = [];
            this.shipListeners = [];
            this.saveListeners = [];
            this.hasUnsavedChanges = false;
            this._buildToken = 0;
        }

        markDirty() {
            this.hasUnsavedChanges = true;
            this.saveListeners.forEach(fn => {
                try { fn(false); } catch (e) {}
            });
        }

        onSaveState(fn) {
            this.saveListeners.push(fn);
        }

        getDefaultConfig() {
            return getDefaultConfig();
        }

        async loadConfigFromServer() {
            const def = getDefaultConfig();
            let saved;
            try { saved = JSON.parse(localStorage.getItem(STORAGE_KEY)); } catch {}
            if (saved) return deepMerge(def, saved);
            try {
                const resp = await fetch('config.json');
                return deepMerge(def, await resp.json());
            } catch { return def; }
        }

        // En la web, P y S sólo personalizan esta máquina.
        async saveConfig() {
            try {
                localStorage.setItem(STORAGE_KEY, JSON.stringify(this.config));
                this.hasUnsavedChanges = false;
                this.saveListeners.forEach(fn => fn(true));
                return true;
            } catch { return false; }
        }

        async uploadCustomShip(dataUrl) {
            if (!/^data:image\/(png|webp|gif|jpeg);base64,/i.test(dataUrl)) return null;
            this.config.ship.customImagePath = dataUrl;
            return dataUrl;
        }

        async resetConfig() {
            const customPath = this.config.ship.customImagePath || '';
            this.config = getDefaultConfig();
            this.config.ship.customImagePath = customPath;
            await this.saveConfig();
            this.rebuildAtlasForSource(this.config.pasalogos.source);
            this.notifyShipChange();
        }

        onStatus(fn) {
            this.statusListeners.push(fn);
            fn(this.statusText, this.atlasMeta);
        }

        setStatus(msg) {
            this.statusText = msg;
            this.statusListeners.forEach(fn => {
                try { fn(msg, this.atlasMeta); } catch (e) {}
            });
        }

        onShipChange(fn) {
            this.shipListeners.push(fn);
        }

        notifyShipChange() {
            this.shipListeners.forEach(fn => {
                try { fn(this.config.ship); } catch (e) {}
            });
        }

        getLogicalSize() {
            const winW = Math.max(1, window.innerWidth);
            const winH = Math.max(1, window.innerHeight);
            const g = this.config && this.config.game;
            if (g && g.adapttv) {
                const aspect = Math.max(0.8, Math.min(2.2, Number(g.tvAspect) || (4 / 3)));
                return {
                    w: Math.max(320, Math.round(winH * aspect)),
                    h: winH,
                    adapttv: true
                };
            }
            // Mantener el tamaño relativo del HUD y los saltos en el teléfono.
            const scale = Math.max(1, 900 / winW, 720 / winH);
            return { w: Math.round(winW * scale), h: Math.round(winH * scale), adapttv: false };
        }

        applyDisplayMode() {
            this.resize(true);
            if (typeof window.vuelaApplyCanvasResolution === 'function') {
                window.vuelaApplyCanvasResolution();
            }
        }

        setGameDifficulty(mult) {
            if (typeof mult === 'number' && isFinite(mult)) {
                this.gameDifficulty = Math.max(1.0, mult);
            }
        }

        setShipFxState(state) {
            this.fxState = state || null;
        }

        async init() {
            this.createCanvas();
            if (!this.gl) {
                this.setStatus('Error: WebGL no disponible');
                return;
            }

            this.setupQuad();
            this.createFxCanvas();
            this.resize();
            window.addEventListener('resize', () => this.resize());

            try {
                const [savedCfg, fondoSrc, vsSrc, edgesSrc, matrixSrc, compSrc, fxSrc, manifestResp] = await Promise.all([
                    this.loadConfigFromServer(),
                    fetch('shaders/vuelapelucas-fondo.frag').then(r => r.text()),
                    fetch('shaders/videosinte.frag').then(r => r.text()),
                    fetch('shaders/ima_edges.frag').then(r => r.text()),
                    fetch('shaders/matrix_pasalogos.frag').then(r => r.text()),
                    fetch('shaders/composite.frag').then(r => r.text()),
                    fetch('shaders/ship_fx.frag').then(r => r.text()),
                    fetch('img/vuelapelucas/manifest.json').then(r => r.json())
                ]);

                this.config = savedCfg;
                this.hasUnsavedChanges = false;
                this.manifest = manifestResp;

                if (this.config.ship && this.config.ship.customImagePath && typeof window.vuelaSetCustomShipImage === 'function') {
                    window.vuelaSetCustomShipImage(this.config.ship.customImagePath);
                }
                this.notifyShipChange();
                this.applyDisplayMode();
                this.saveListeners.forEach(fn => {
                    try { fn(true); } catch (e) {}
                });

                this.programs.fondo = this.createProgram(VERT_SRC, fondoSrc, 'vuelapelucas-fondo');
                this.programs.videosinte = this.createProgram(VERT_SRC, vsSrc, 'videosinte');
                this.programs.ima_edges = this.createProgram(VERT_SRC, edgesSrc, 'ima_edges');
                this.programs.original = this.createProgram(VERT_SRC, ORIGINAL_BG_FRAG, 'original');
                this.programs.matrix = this.createProgram(VERT_SRC, matrixSrc, 'matrix_pasalogos');
                this.programs.composite = this.createProgram(VERT_SRC, compSrc, 'composite');

                if (this.fxGl) {
                    this.fxProgram = this.createProgramForGl(this.fxGl, VERT_SRC, fxSrc, 'ship_fx');
                }

                this.atlasTex0 = this.createEmptyTexture();
                this.atlasTex1 = this.createEmptyTexture();

                this.isReady = true;
                this.startLoop();

                await this.rebuildAtlasForSource(this.config.pasalogos.source);
            } catch (err) {
                console.error('[BgEngine] Error inicializando:', err);
                this.setStatus('Error cargando shaders/manifest');
            }
        }

        createCanvas() {
            let c = document.getElementById('bg-webgl-canvas');
            if (!c) {
                c = document.createElement('canvas');
                c.id = 'bg-webgl-canvas';
                c.style.cssText =
                    'position:fixed;top:0;left:0;width:100vw;height:100vh;' +
                    'z-index:0;pointer-events:none;display:block;background:#000;';
                if (document.body.firstChild) {
                    document.body.insertBefore(c, document.body.firstChild);
                } else {
                    document.body.appendChild(c);
                }
            }
            this.canvas = c;
            this.gl = c.getContext('webgl', {
                alpha: false,
                antialias: false,
                premultipliedAlpha: false,
                preserveDrawingBuffer: false
            });
        }

        setupQuad() {
            const gl = this.gl;
            this.quadBuf = gl.createBuffer();
            gl.bindBuffer(gl.ARRAY_BUFFER, this.quadBuf);
            gl.bufferData(
                gl.ARRAY_BUFFER,
                new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
                gl.STATIC_DRAW
            );
        }

        createFxCanvas() {
            let c = document.getElementById('fx-webgl-canvas');
            if (!c) {
                c = document.createElement('canvas');
                c.id = 'fx-webgl-canvas';
                c.style.cssText =
                    'position:fixed;top:0;left:0;width:100vw;height:100vh;' +
                    'z-index:2;pointer-events:none;display:block;background:transparent;';
                document.body.appendChild(c);
            }
            this.fxCanvas = c;
            this.fxGl = c.getContext('webgl', {
                alpha: true,
                antialias: false,
                premultipliedAlpha: true,
                preserveDrawingBuffer: false
            });
            if (this.fxGl) {
                const gl = this.fxGl;
                this.fxQuadBuf = gl.createBuffer();
                gl.bindBuffer(gl.ARRAY_BUFFER, this.fxQuadBuf);
                gl.bufferData(
                    gl.ARRAY_BUFFER,
                    new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
                    gl.STATIC_DRAW
                );
            }
        }

        compileShaderForGl(gl, type, src, label) {
            const sh = gl.createShader(type);
            gl.shaderSource(sh, src);
            gl.compileShader(sh);
            if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
                console.error('[BgEngine] Shader compile error (' + label + '):', gl.getShaderInfoLog(sh));
                gl.deleteShader(sh);
                return null;
            }
            return sh;
        }

        createProgramForGl(gl, vSrc, fSrc, label) {
            const vs = this.compileShaderForGl(gl, gl.VERTEX_SHADER, vSrc, label + ':vert');
            const fs = this.compileShaderForGl(gl, gl.FRAGMENT_SHADER, fSrc, label + ':frag');
            if (!vs || !fs) return null;
            const prog = gl.createProgram();
            gl.attachShader(prog, vs);
            gl.attachShader(prog, fs);
            gl.linkProgram(prog);
            if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
                console.error('[BgEngine] Link error (' + label + '):', gl.getProgramInfoLog(prog));
                return null;
            }
            prog._aPos = gl.getAttribLocation(prog, 'aPos');
            prog._locs = {};
            return prog;
        }

        compileShader(type, src, label) {
            return this.compileShaderForGl(this.gl, type, src, label);
        }

        createProgram(vSrc, fSrc, label) {
            return this.createProgramForGl(this.gl, vSrc, fSrc, label);
        }

        getUniformLoc(prog, name) {
            if (!(name in prog._locs)) {
                prog._locs[name] = this.gl.getUniformLocation(prog, name);
            }
            return prog._locs[name];
        }

        setU1f(prog, name, v) {
            const loc = this.getUniformLoc(prog, name);
            if (loc !== null) this.gl.uniform1f(loc, v);
        }

        setU2f(prog, name, x, y) {
            const loc = this.getUniformLoc(prog, name);
            if (loc !== null) this.gl.uniform2f(loc, x, y);
        }

        setU1i(prog, name, v) {
            const loc = this.getUniformLoc(prog, name);
            if (loc !== null) this.gl.uniform1i(loc, v);
        }

        createFBO(w, h) {
            const gl = this.gl;
            const tex = gl.createTexture();
            gl.bindTexture(gl.TEXTURE_2D, tex);
            gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

            const fbo = gl.createFramebuffer();
            gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
            gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
            gl.bindFramebuffer(gl.FRAMEBUFFER, null);
            return { fbo, tex };
        }

        createEmptyTexture() {
            const gl = this.gl;
            const tex = gl.createTexture();
            gl.bindTexture(gl.TEXTURE_2D, tex);
            gl.texImage2D(
                gl.TEXTURE_2D,
                0,
                gl.RGBA,
                1,
                1,
                0,
                gl.RGBA,
                gl.UNSIGNED_BYTE,
                new Uint8Array([0, 0, 0, 0])
            );
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
            return tex;
        }

        resize(force) {
            if (!this.canvas || !this.gl) return;
            const sz = this.getLogicalSize();
            const dpr = Math.min(window.devicePixelRatio || 1, 1.5, 1280 / Math.max(sz.w, sz.h));
            const w = Math.max(1, Math.floor(sz.w * dpr));
            const h = Math.max(1, Math.floor(sz.h * dpr));
            if (!force && this.canvas.width === w && this.canvas.height === h && this.fboBg) return;

            this.canvas.width = w;
            this.canvas.height = h;
            if (this.fxCanvas) {
                this.fxCanvas.width = w;
                this.fxCanvas.height = h;
            }

            const gl = this.gl;
            if (this.fboBg) { gl.deleteFramebuffer(this.fboBg); gl.deleteTexture(this.texBg); }
            if (this.fboAux) { gl.deleteFramebuffer(this.fboAux); gl.deleteTexture(this.texAux); }
            if (this.fboFlyers) { gl.deleteFramebuffer(this.fboFlyers); gl.deleteTexture(this.texFlyers); }

            const bg = this.createFBO(w, h);
            this.fboBg = bg.fbo;
            this.texBg = bg.tex;

            const aux = this.createFBO(w, h);
            this.fboAux = aux.fbo;
            this.texAux = aux.tex;

            const fl = this.createFBO(w, h);
            this.fboFlyers = fl.fbo;
            this.texFlyers = fl.tex;
        }

        getUrlsForSource(source) {
            if (!this.manifest) return [];
            const flyers = this.manifest.flyers || [];
            const galeria = this.manifest.galeria || [];
            const pancho = this.manifest.panchodraw || [];
            if (source === 'flyers') return flyers.slice();
            if (source === 'galeria') return galeria.slice();
            if (source === 'panchodraw') return pancho.slice();
            if (source === 'flyers+galeria') return flyers.concat(galeria);
            return flyers.concat(galeria, pancho);
        }

        loadImageCached(url) {
            if (this.imageCache.has(url)) return this.imageCache.get(url);
            const p = new Promise(resolve => {
                const img = new Image();
                img.onload = () => resolve(img);
                img.onerror = () => resolve(null);
                img.src = url;
            });
            this.imageCache.set(url, p);
            return p;
        }

        uploadAtlasCanvas(tex, canvas) {
            const gl = this.gl;
            gl.bindTexture(gl.TEXTURE_2D, tex);
            gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
            gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, canvas);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        }

        drawAtlasBatch(images, gridSize, atlasPx) {
            const c = document.createElement('canvas');
            c.width = atlasPx;
            c.height = atlasPx;
            const ctx = c.getContext('2d');
            ctx.clearRect(0, 0, atlasPx, atlasPx);

            const tile = atlasPx / gridSize;
            const margin = Math.max(4, Math.floor(tile * 0.02));
            const inner = tile - margin * 2;

            for (let i = 0; i < images.length; i++) {
                const img = images[i];
                if (!img || !img.naturalWidth || !img.naturalHeight) continue;
                const col = i % gridSize;
                const row = Math.floor(i / gridSize);

                const scale = Math.min(inner / img.naturalWidth, inner / img.naturalHeight);
                const dw = img.naturalWidth * scale;
                const dh = img.naturalHeight * scale;
                const dx = col * tile + (tile - dw) * 0.5;
                const dy = row * tile + (tile - dh) * 0.5;
                ctx.drawImage(img, dx, dy, dw, dh);
            }
            return c;
        }

        async rebuildAtlasForSource(source) {
            if (!this.gl || !this.manifest) return;
            const token = ++this._buildToken;
            const urls = this.getUrlsForSource(source);
            if (!urls.length) {
                this.atlasMeta.totalImages = 0;
                this.setStatus('Sin imagenes en ' + source);
                return;
            }

            this.setStatus('Cargando ' + urls.length + ' imagenes (' + source + ')...');
            const loaded = (await Promise.all(urls.map(u => this.loadImageCached(u)))).filter(Boolean);
            if (token !== this._buildToken) return;

            const maxTex = this.gl.getParameter(this.gl.MAX_TEXTURE_SIZE) || 4096;
            const atlasPx = Math.min(4096, maxTex);

            let gridSize = 6;
            if (loaded.length > 36) gridSize = 8;
            const capPerAtlas = gridSize * gridSize;

            const batch0 = loaded.slice(0, capPerAtlas);
            const batch1 = loaded.slice(capPerAtlas, capPerAtlas * 2);

            const canvas0 = this.drawAtlasBatch(batch0, gridSize, atlasPx);
            this.uploadAtlasCanvas(this.atlasTex0, canvas0);

            if (batch1.length > 0) {
                const canvas1 = this.drawAtlasBatch(batch1, gridSize, atlasPx);
                this.uploadAtlasCanvas(this.atlasTex1, canvas1);
            }

            this.atlasMeta = {
                gridSize,
                totalImages: batch0.length + batch1.length,
                atlas0Count: batch0.length,
                useAtlas1: batch1.length > 0 ? 1 : 0,
                source
            };

            const labelMap = {
                flyers: 'Flyers',
                galeria: 'Galeria',
                panchodraw: 'PanchoDraw',
                'flyers+galeria': 'Flyers + Galeria',
                all: 'Todo'
            };
            this.setStatus(
                'Atlas listo: ' +
                    this.atlasMeta.totalImages +
                    ' imgs (' +
                    (labelMap[source] || source) +
                    ', ' +
                    gridSize +
                    'x' +
                    gridSize +
                    (batch1.length ? ' x2' : '') +
                    ')'
            );
        }

        drawQuad(prog) {
            const gl = this.gl;
            gl.bindBuffer(gl.ARRAY_BUFFER, this.quadBuf);
            gl.enableVertexAttribArray(prog._aPos);
            gl.vertexAttribPointer(prog._aPos, 2, gl.FLOAT, false, 0, 0);
            gl.drawArrays(gl.TRIANGLES, 0, 6);
        }

        renderFrame(now) {
            const gl = this.gl;
            const dt = Math.min(0.1, (now - this.lastFrameTime) * 0.001);
            this.lastFrameTime = now;
            const t = (now - this.startTime) * 0.001;

            const w = this.canvas.width;
            const h = this.canvas.height;
            const cfg = this.config;
            const pg = cfg.pasalogos;
            const f = cfg.vuelapelucasFondo;

            // Velocidad integrada del fondo Vuelapelucas:
            // speed = 0.0 -> se clava en 0 sin moverse; speed = 0.18 -> velocidad identica a la web (0.2)
            if (f.speed > 0.0001) {
                this.fondoTime += dt * (f.speed / 0.18) * 0.2;
            }

            // Velocidad integrada de la galeria (acelera con dificultad) y del crossfade tileCycle
            const diffBoost = 1.0 + Math.max(0.0, this.gameDifficulty - 1.0) * pg.difficultyFactor * 2.2;
            const dir = pg.direction >= 0 ? 1.0 : -1.0;
            this.scrollPhase += dt * pg.baseSpeed * diffBoost * dir;

            const tileCycleActive = pg.tileCycle > 0.001 ? 1.0 : 0.0;
            if (tileCycleActive > 0.5) {
                this.tileCyclePhase += dt * pg.tileCycle * 0.35;
            }

            gl.viewport(0, 0, w, h);

            // --- PASS 1: BUFFER DE FLYERS (matrix_pasalogos -> fboFlyers) ---
            const mx = this.programs.matrix;
            if (mx && this.fboFlyers) {
                gl.bindFramebuffer(gl.FRAMEBUFFER, this.fboFlyers);
                if (!pg.enabled || this.atlasMeta.totalImages < 1) {
                    gl.clearColor(0, 0, 0, 0);
                    gl.clear(gl.COLOR_BUFFER_BIT);
                } else {
                    gl.useProgram(mx);

                    gl.activeTexture(gl.TEXTURE0);
                    gl.bindTexture(gl.TEXTURE_2D, this.atlasTex0);
                    this.setU1i(mx, 'uAtlas0', 0);

                    gl.activeTexture(gl.TEXTURE1);
                    gl.bindTexture(gl.TEXTURE_2D, this.atlasTex1);
                    this.setU1i(mx, 'uAtlas1', 1);

                    this.setU2f(mx, 'resolution', w, h);
                    this.setU1f(mx, 'time', t);
                    this.setU1f(mx, 'uScrollPhase', this.scrollPhase);
                    this.setU1f(mx, 'uTileCyclePhase', this.tileCyclePhase);
                    this.setU1f(mx, 'uTileCycleActive', tileCycleActive);

                    this.setU1f(mx, 'uGridSize', this.atlasMeta.gridSize);
                    this.setU1f(mx, 'uTotalImages', this.atlasMeta.totalImages);
                    this.setU1f(mx, 'uAtlas0Count', this.atlasMeta.atlas0Count);
                    this.setU1f(mx, 'uUseAtlas1', this.atlasMeta.useAtlas1);

                    this.setU1f(mx, 'uEnabled', pg.enabled ? 1.0 : 0.0);
                    this.setU1f(mx, 'cnt', pg.cnt);
                    this.setU1f(mx, 'zoom', pg.zoom);
                    this.setU1f(mx, 'zoom_index', pg.zoom_index);
                    this.setU1f(mx, 'fractalize', pg.fractalize);
                    this.setU1f(mx, 'fractalize_index', pg.fractalize_index);
                    this.setU1f(mx, 'parallax', pg.parallax);
                    this.setU1f(mx, 'spacing', pg.spacing);
                    this.setU1f(mx, 'density', pg.density);
                    this.setU1f(mx, 'jitter', pg.jitter);
                    this.setU1f(mx, 'freq', pg.freq);
                    this.setU1f(mx, 'fase', pg.fase);
                    this.setU1f(mx, 'speedrot', pg.speedrot);
                    this.setU1f(mx, 'speedy', pg.speedy);
                    this.setU1f(mx, 'layerFade', pg.layerFade);
                    this.setU1f(mx, 'edgeFade', pg.edgeFade !== undefined ? pg.edgeFade : 0.0);
                    this.setU1f(mx, 'depthBlur', pg.depthBlur !== undefined ? pg.depthBlur : 0.0);

                    this.drawQuad(mx);
                }
            }

            // --- PASS 2: CAPA FINAL (Shader de fondo recibiendo uFlyerTex -> fboBg) ---
            if (cfg.shaderMode === 'videosintedge' && this.programs.videosinte && this.programs.ima_edges) {
                const vs = this.programs.videosinte;
                const v = cfg.videosintedge;
                gl.bindFramebuffer(gl.FRAMEBUFFER, this.fboAux);
                gl.useProgram(vs);
                this.setU2f(vs, 'resolution', w, h);
                this.setU1f(vs, 'time', t);
                this.setU1f(vs, 'v1', v.v1);
                this.setU1f(vs, 'v1_amp', v.v1_amp);
                this.setU1f(vs, 'v2', v.v2);
                this.setU1f(vs, 'v2_amp', v.v2_amp);
                this.setU1f(vs, 'v3', v.v3);
                this.setU1f(vs, 'v3_amp', v.v3_amp);
                this.setU1f(vs, 'v4', v.v4);
                this.setU1f(vs, 'v4_amp', v.v4_amp);
                this.setU1f(vs, 'faser', v.faser);
                this.setU1f(vs, 'faseg', v.faseg);
                this.setU1f(vs, 'faseb', v.faseb);
                this.setU1f(vs, 'speed', v.speed);
                this.setU1f(vs, 'e_force', v.e_force);
                this.drawQuad(vs);

                const ed = this.programs.ima_edges;
                gl.bindFramebuffer(gl.FRAMEBUFFER, this.fboBg);
                gl.useProgram(ed);
                this.setU2f(ed, 'resolution', w, h);
                gl.activeTexture(gl.TEXTURE0);
                gl.bindTexture(gl.TEXTURE_2D, this.texAux);
                this.setU1i(ed, 'iChannel0', 0);
                this.setU1f(ed, 'effect_mix', v.effect_mix);
                this.setU1f(ed, 'effect_exp', v.effect_exp);
                this.setU1f(ed, 'color_mix', v.color_mix);
                this.setU1f(ed, 'sample_size', v.sample_size);
                this.setU1f(ed, 'brightness', v.brightness);
                this.setU1f(ed, 'masterBrightness', cfg.masterBrightness);
                this.drawQuad(ed);
            } else if (cfg.shaderMode === 'original' && this.programs.original) {
                const pr = this.programs.original;
                gl.bindFramebuffer(gl.FRAMEBUFFER, this.fboBg);
                gl.useProgram(pr);
                this.setU2f(pr, 'resolution', w, h);
                this.setU1f(pr, 'time', t);
                this.setU1f(pr, 'masterBrightness', cfg.masterBrightness);
                this.drawQuad(pr);
            } else if (this.programs.fondo) {
                const pr = this.programs.fondo;
                gl.bindFramebuffer(gl.FRAMEBUFFER, this.fboBg);
                gl.useProgram(pr);
                gl.activeTexture(gl.TEXTURE0);
                gl.bindTexture(gl.TEXTURE_2D, this.texFlyers);
                this.setU1i(pr, 'uFlyerTex', 0);
                this.setU2f(pr, 'resolution', w, h);
                this.setU1f(pr, 'time', this.fondoTime);
                this.setU1f(pr, 'flyerDisplace', f.flyerDisplace !== undefined ? f.flyerDisplace : 0.25);
                this.setU1f(pr, 'speed', f.speed);
                this.setU1f(pr, 'scale', f.scale);
                this.setU1f(pr, 'colorCycle', f.colorCycle);
                this.setU1f(pr, 'contrast', f.contrast);
                this.setU1f(pr, 'brightness', f.brightness);
                this.setU1f(pr, 'masterBrightness', cfg.masterBrightness);
                this.drawQuad(pr);
            }

            // --- PASS 3: COMPOSITE FINAL (fboBg + fboFlyers -> pantalla) ---
            const comp = this.programs.composite;
            if (comp) {
                gl.bindFramebuffer(gl.FRAMEBUFFER, null);
                gl.useProgram(comp);

                gl.activeTexture(gl.TEXTURE0);
                gl.bindTexture(gl.TEXTURE_2D, this.texBg);
                this.setU1i(comp, 'uBgTex', 0);

                gl.activeTexture(gl.TEXTURE1);
                gl.bindTexture(gl.TEXTURE_2D, this.texFlyers);
                this.setU1i(comp, 'uFlyerTex', 1);

                this.setU2f(comp, 'resolution', w, h);
                this.setU1f(comp, 'uOpacity', pg.enabled ? pg.opacity : 0.0);
                this.setU1f(comp, 'colormix', pg.colormix);
                this.setU1f(comp, 'blendmode', pg.blendmode);

                this.drawQuad(comp);
            }

            // --- PASS 4: OVERLAY WEBGL FX (ship_fx.frag sobre la nave y mejoras) ---
            this.renderFxOverlay(t);
        }

        renderFxOverlay(t) {
            const gl = this.fxGl;
            const prog = this.fxProgram;
            if (!gl || !prog || !this.fxCanvas) return;

            const w = this.fxCanvas.width;
            const h = this.fxCanvas.height;
            gl.viewport(0, 0, w, h);

            const st = this.fxState;
            const hasAny =
                st &&
                (st.shield > 0.005 ||
                    st.slowmo > 0.005 ||
                    st.magnet > 0.005 ||
                    st.vidaBurst > 0.005 ||
                    st.bombBurst > 0.005 ||
                    (st.items && st.items.length > 0));

            if (!hasAny) {
                gl.clearColor(0, 0, 0, 0);
                gl.clear(gl.COLOR_BUFFER_BIT);
                return;
            }

            gl.clearColor(0, 0, 0, 0);
            gl.clear(gl.COLOR_BUFFER_BIT);
            gl.useProgram(prog);

            const uLoc = name => {
                if (!(name in prog._locs)) prog._locs[name] = gl.getUniformLocation(prog, name);
                return prog._locs[name];
            };

            const set1f = (n, v) => { const l = uLoc(n); if (l !== null) gl.uniform1f(l, v); };
            const set2f = (n, x, y) => { const l = uLoc(n); if (l !== null) gl.uniform2f(l, x, y); };
            const set1i = (n, v) => { const l = uLoc(n); if (l !== null) gl.uniform1i(l, v); };

            set2f('resolution', w, h);
            set1f('time', t);
            set2f('uShipPos', st.shipX || 0.25, st.shipY || 0.5);
            set1f('uShipRadius', st.shipRadius || 0.08);
            set1f('uShield', st.shield || 0);
            set1f('uShieldFlash', st.shieldFlash || 0);
            set1f('uSlowmo', st.slowmo || 0);
            set1f('uMagnet', st.magnet || 0);
            set1f('uMagnetRadius', st.magnetRadius || 0.22);
            set1f('uVidaBurst', st.vidaBurst || 0);
            set1f('uBombBurst', st.bombBurst || 0);
            set2f('uBombOrigin', st.bombX !== undefined ? st.bombX : (st.shipX || 0.25), st.bombY !== undefined ? st.bombY : (st.shipY || 0.5));

            const items = st.items || [];
            const cnt = Math.min(6, items.length);
            set1i('uItemCount', cnt);
            const packed = new Float32Array(24);
            for (let i = 0; i < cnt; i++) {
                packed[i * 4] = items[i][0];
                packed[i * 4 + 1] = items[i][1];
                packed[i * 4 + 2] = items[i][2];
                packed[i * 4 + 3] = items[i][3];
            }
            const itemsLoc = uLoc('uItems[0]');
            if (itemsLoc !== null) {
                gl.uniform4fv(itemsLoc, packed);
            }

            gl.bindBuffer(gl.ARRAY_BUFFER, this.fxQuadBuf);
            gl.enableVertexAttribArray(prog._aPos);
            gl.vertexAttribPointer(prog._aPos, 2, gl.FLOAT, false, 0, 0);
            gl.drawArrays(gl.TRIANGLES, 0, 6);
        }

        startLoop() {
            const tick = now => {
                if (this.isReady) {
                    this.renderFrame(now);
                }
                requestAnimationFrame(tick);
            };
            requestAnimationFrame(tick);
        }
    }

    window.vuelaBgEngine = new VuelaBgEngine();
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', () => window.vuelaBgEngine.init());
    } else {
        window.vuelaBgEngine.init();
    }
})();
