/* ============================================================================
   VuelaShipCloth — Separacion inteligente + fisica de bandera/sabana en tela
   para img/vuelapelucas/nave-vuelapelu.png (1717x286).
   ----------------------------------------------------------------------------
   - Separa automaticamente la cola roja ("VUELAPELUCAS 3000") de la nave azul
     siguiendo la linea diagonal exacta de la aleta trasera (x = 856.4 + 0.133*y).
   - Simula una cadena de 30 nodos de tela con:
       1) Inercia / estela (wake) que reacciona al subir y bajar la nave.
       2) Ondas viajeras armonicas de bandera/sabana en el viento (acelera con
          la dificultad del juego).
       3) Sombreado de pliegues de tela (source-atop) para volumen 3D sutil.
   - Compone cola + nave en un buffer unificado para que drawWithPixelShadow()
     proyecte UNA sola sombra pixel-art limpia sin artefactos entre tiras.
   ============================================================================ */

(function () {
    'use strict';

    const SRC_W = 1717;
    const SRC_H = 286;
    const TAIL_CUT_W = 892;   // cubre hasta pasada la costura diagonal
    const BODY_START_X = 860; // empieza justo antes de la punta superior de la aleta
    const BODY_W = SRC_W - BODY_START_X;
    const NOZZLE_Y_NORM = 168 / SRC_H; // centro vertical de union cola-aleta (~58.7%)

    function seamXForY(y, hScale) {
        const sy = y / hScale;
        return (856.4 + 0.133 * sy) * hScale;
    }

    class VuelaShipCloth {
        constructor(segments = 30) {
            this.segments = segments;
            this.ready = false;
            this.tailCanvas = null;
            this.bodyCanvas = null;
            this.srcW = SRC_W;
            this.srcH = SRC_H;

            // Estado fisico de la cadena (0 = anclado a la nave, N = punta izquierda)
            this.yOff = new Float32Array(segments + 1);
            this.yPrev = new Float32Array(segments + 1);
            this.velY = new Float32Array(segments + 1);
            this.phase = 0;
            this.lastTime = 0;
            this.lastShipY = null;

            // Buffers reutilizables para renderizar sin basura de memoria
            this.bannerBuf = document.createElement('canvas');
            this.bannerCtx = this.bannerBuf.getContext('2d');
            this.compBuf = document.createElement('canvas');
            this.compCtx = this.compBuf.getContext('2d');
        }

        ensureSprites(p5Img) {
            if (this.ready) return true;
            if (!p5Img || !p5Img.width || !p5Img.height) return false;

            const srcEl = p5Img.canvas || p5Img.elt;
            if (!srcEl) return false;

            const w = p5Img.width;
            const h = p5Img.height;
            this.srcW = w;
            this.srcH = h;

            const sx = w / SRC_W;
            const sy = h / SRC_H;
            const tailW = Math.min(w, Math.round(TAIL_CUT_W * sx));
            const bodyX = Math.max(0, Math.round(BODY_START_X * sx));
            const bodyW = w - bodyX;

            const tmp = document.createElement('canvas');
            tmp.width = w;
            tmp.height = h;
            const tctx = tmp.getContext('2d');
            tctx.drawImage(srcEl, 0, 0, w, h);
            const fullData = tctx.getImageData(0, 0, w, h).data;

            // --- 1) Canvas de la COLA ("VUELAPELUCAS 3000") ---
            const tailC = document.createElement('canvas');
            tailC.width = tailW;
            tailC.height = h;
            const tailCtx = tailC.getContext('2d');
            const tailImg = tailCtx.createImageData(tailW, h);
            const td = tailImg.data;

            for (let y = 0; y < h; y++) {
                const seam = seamXForY(y, sy);
                let lastRedR = 235, lastRedG = 62, lastRedB = 28, lastRedA = 0, lastRedX = -1;
                for (let x = 0; x < tailW; x++) {
                    const si = (y * w + x) * 4;
                    const di = (y * tailW + x) * 4;
                    const r = fullData[si];
                    const g = fullData[si + 1];
                    const b = fullData[si + 2];
                    const a = fullData[si + 3];

                    const isBlue = b > r + 25;
                    if (x <= seam + 1 && !isBlue) {
                        td[di] = r;
                        td[di + 1] = g;
                        td[di + 2] = b;
                        td[di + 3] = a;
                        if (a > 120 && r > b + 35 && x > seam - 18) {
                            lastRedR = r;
                            lastRedG = g;
                            lastRedB = b;
                            lastRedA = a;
                            lastRedX = x;
                        }
                    } else if (lastRedA > 120 && x > lastRedX && x <= seam + Math.round(10 * sx)) {
                        // Pequeña lengueta roja metida debajo de la aleta azul para cero grietas al doblar
                        td[di] = lastRedR;
                        td[di + 1] = lastRedG;
                        td[di + 2] = lastRedB;
                        td[di + 3] = lastRedA;
                    }
                }
            }
            tailCtx.putImageData(tailImg, 0, 0);
            this.tailCanvas = tailC;

            // --- 2) Canvas del CUERPO DE LA NAVE AZUL ---
            const bodyC = document.createElement('canvas');
            bodyC.width = bodyW;
            bodyC.height = h;
            const bodyCtx = bodyC.getContext('2d');
            const bodyImg = bodyCtx.createImageData(bodyW, h);
            const bd = bodyImg.data;

            for (let y = 0; y < h; y++) {
                const seam = seamXForY(y, sy);
                for (let lx = 0; lx < bodyW; lx++) {
                    const x = bodyX + lx;
                    const si = (y * w + x) * 4;
                    const di = (y * bodyW + lx) * 4;
                    const r = fullData[si];
                    const g = fullData[si + 1];
                    const b = fullData[si + 2];
                    const a = fullData[si + 3];

                    const isRed = r > b + 25;
                    if (x >= seam - 1 && !(x < seam + 4 && isRed)) {
                        bd[di] = r;
                        bd[di + 1] = g;
                        bd[di + 2] = b;
                        bd[di + 3] = a;
                    }
                }
            }
            bodyCtx.putImageData(bodyImg, 0, 0);
            this.bodyCanvas = bodyC;

            this.tailW = tailW;
            this.bodyX = bodyX;
            this.bodyW = bodyW;
            this.ready = true;
            return true;
        }

        resetPhysics() {
            this.yOff.fill(0);
            this.yPrev.fill(0);
            this.velY.fill(0);
            this.lastShipY = null;
        }

        stepPhysics(shipY, shipVelY, shipAngle, cfg) {
            const now = performance.now();
            const dt = this.lastTime ? Math.min(0.05, (now - this.lastTime) * 0.001) : 1 / 60;
            this.lastTime = now;

            const flagAmp = cfg.flagAmp !== undefined ? cfg.flagAmp : 1.0;
            const flagSpeed = cfg.flagSpeed !== undefined ? cfg.flagSpeed : 1.0;
            const flagInertia = cfg.flagInertia !== undefined ? cfg.flagInertia : 1.0;

            let diffMult = 1.0;
            if (window.vuelaBgEngine && typeof window.vuelaBgEngine.gameDifficulty === 'number') {
                diffMult = window.vuelaBgEngine.gameDifficulty;
            }

            // Avance de la fase del viento (acelera con la dificultad del juego)
            const windFactor = (1.0 + (diffMult - 1.0) * 0.85) * flagSpeed;
            this.phase += dt * 7.8 * windFactor;

            // Desplazamiento vertical real de la nave desde el frame anterior
            let dy = 0;
            if (this.lastShipY !== null && typeof shipY === 'number') {
                dy = shipY - this.lastShipY;
                // Evitar saltos bruscos si reinicia la partida
                if (Math.abs(dy) > 120) {
                    this.resetPhysics();
                    dy = 0;
                }
            }
            if (typeof shipY === 'number') {
                this.lastShipY = shipY;
            }

            const N = this.segments;
            // Adveccion de la estela hacia atras (de nodo 0 a nodo N)
            // Cuanto mas rapido el viento, mas rapido viaja el latigazo hasta la punta
            const advect = Math.min(0.92, dt * 16.0 * Math.max(0.4, windFactor));

            this.yPrev.set(this.yOff);
            this.yOff[0] = 0;

            // Inclinacion inicial en el anclaje: sigue sutilmente la rotacion de la nave
            const pitchPull = -Math.sin(shipAngle || 0) * 18.0 * flagInertia;

            for (let i = 1; i <= N; i++) {
                const u = i / N; // 0 = pegado a la nave, 1 = punta libre izquierda

                // Hereda la posicion del nodo de adelante (propagacion de onda por la tela)
                let target = this.yPrev[i - 1] * 0.965;

                // Cuando la nave sube (dy < 0), el aire deja la cola atras abajo (-dy > 0)
                // Efecto mas fuerte en el cuerpo medio/punta para que parezca bandera suelta
                const wakeImpulse = (-dy * 0.85 * flagInertia) * (0.25 + 0.95 * u);

                // Integracion suave hacia el nodo anterior + impulso de movimiento
                let nextY = this.yPrev[i] + (target - this.yPrev[i]) * advect + wakeImpulse;

                // Leve tendencia a alinearse con el eje del viento (gravedad/tension aerodinamica)
                nextY *= Math.pow(0.972, dt * 60);

                // Inclinacion suave cerca del encastre de la aleta
                if (i <= 5) {
                    const nearWeight = (1.0 - i / 6) * 0.14;
                    nextY += (pitchPull * u - nextY) * nearWeight;
                }

                // Tope de seguridad para que nunca se salga del buffer
                this.yOff[i] = Math.max(-95, Math.min(95, nextY));
            }

            // Dos pasadas de suavizado espacial para textura sedosa de tela/sabana
            for (let pass = 0; pass < 2; pass++) {
                for (let i = 1; i < N; i++) {
                    this.yOff[i] = this.yOff[i - 1] * 0.22 + this.yOff[i] * 0.56 + this.yOff[i + 1] * 0.22;
                }
            }

            this._flagAmp = flagAmp;
            this._flagShading = cfg.flagShading !== undefined ? cfg.flagShading : 0.35;
        }

        // Calcula el desplazamiento Y total en un nodo u=[0..1]: inercia + ondas de bandera
        getTotalNodeY(i, scaleFactor) {
            const N = this.segments;
            const u = i / N;
            // Envolvente: 0 rigido en la aleta, crece suavemente hacia la punta flameante
            const env = Math.pow(u, 1.32);
            const amp = this._flagAmp * scaleFactor;

            // Onda principal de bandera + segundo armonico de sabana/fuego
            const w1 = Math.sin(u * 8.2 - this.phase) * 34.0;
            const w2 = Math.sin(u * 15.5 - this.phase * 1.62 + 0.8) * 12.5;
            const w3 = Math.sin(u * 4.2 - this.phase * 0.58) * 11.0;
            const wave = (w1 + w2 + w3) * env * amp;

            return this.yOff[i] * Math.max(0.55, scaleFactor * 3.8) + wave;
        }

        render(p5Img, drawH, shipY, shipVelY, shipAngle, cfg) {
            if (!this.ensureSprites(p5Img)) return null;

            this.stepPhysics(shipY, shipVelY, shipAngle, cfg);

            const sc = drawH / this.srcH;
            const tailDrawW = this.tailW * sc;
            const bodyDrawW = this.bodyW * sc;
            const overlapW = (this.tailW - this.bodyX) * sc;
            const totalW = tailDrawW + bodyDrawW - overlapW;

            // Margen vertical generoso para flameo amplio + rotacion de la nave
            const padY = Math.ceil(Math.max(70, drawH * 1.65));
            const padX = Math.ceil(Math.max(30, drawH * 0.6));

            const bBufW = Math.ceil(tailDrawW + padX * 2);
            const bBufH = Math.ceil(drawH + padY * 2);
            if (this.bannerBuf.width !== bBufW || this.bannerBuf.height !== bBufH) {
                this.bannerBuf.width = bBufW;
                this.bannerBuf.height = bBufH;
            }

            const cBufW = Math.ceil(totalW + padX * 2);
            const cBufH = Math.ceil(drawH + padY * 2);
            if (this.compBuf.width !== cBufW || this.compBuf.height !== cBufH) {
                this.compBuf.width = cBufW;
                this.compBuf.height = cBufH;
            }

            // 1) Precalcular posiciones (x, y) de los N+1 nodos de la bandera en bannerBuf
            const N = this.segments;
            const segW = tailDrawW / N;
            const anchorX = padX + tailDrawW; // borde derecho de la cola (unido a la aleta)
            const baseTopY = padY;

            const xs = new Float32Array(N + 1);
            const ys = new Float32Array(N + 1);
            xs[0] = anchorX;
            ys[0] = 0;

            for (let i = 1; i <= N; i++) {
                ys[i] = this.getTotalNodeY(i, sc);
                // Acortamiento horizontal realista de tela (cuando sube/baja en onda, se acorta levemente en X)
                const dySeg = ys[i] - ys[i - 1];
                const dxSeg = Math.sqrt(Math.max(segW * segW * 0.45, segW * segW - dySeg * dySeg * 0.28));
                xs[i] = xs[i - 1] - dxSeg;
            }

            // 2) Renderizar las N tiras de tela en bannerBuf
            const bctx = this.bannerCtx;
            bctx.clearRect(0, 0, bBufW, bBufH);
            bctx.imageSmoothingEnabled = true;

            const srcSegW = this.tailW / N;
            const shading = this._flagShading;

            // Dibujar de punta izquierda (N-1) hacia anclaje derecho (0)
            for (let i = N - 1; i >= 0; i--) {
                // Nodo i = borde derecho de esta tira; nodo i+1 = borde izquierdo
                const xR = xs[i];
                const yR = ys[i];
                const xL = xs[i + 1];
                const yL = ys[i + 1];

                const dx = xR - xL;
                const dy = yR - yL;
                const segLen = Math.hypot(dx, dy);
                const angle = Math.atan2(dy, dx);

                // Leve estiramiento/compresion vertical estilo sabana flameando en 3D
                const uMid = (i + 0.5) / N;
                const billow = 1.0 + Math.cos(uMid * 8.2 - this.phase) * 0.045 * Math.pow(uMid, 1.1) * this._flagAmp;

                const srcX = this.tailW - (i + 1) * srcSegW;
                const drawSliceW = segLen + 1.6; // solapamiento 1.6px para cero grietas

                bctx.save();
                bctx.translate((xL + xR) * 0.5, baseTopY + drawH * 0.5 + (yL + yR) * 0.5);
                bctx.rotate(angle);
                bctx.scale(1.0, billow);
                bctx.drawImage(
                    this.tailCanvas,
                    Math.max(0, srcX - 0.5),
                    0,
                    Math.min(this.tailW - Math.max(0, srcX - 0.5), srcSegW + 1.0),
                    this.srcH,
                    -drawSliceW * 0.5,
                    -drawH * 0.5,
                    drawSliceW,
                    drawH
                );
                bctx.restore();
            }

            // 3) Sombreado de pliegues de tela (source-atop: solo pinta sobre la cola roja/blanca!)
            if (shading > 0.01) {
                bctx.save();
                bctx.globalCompositeOperation = 'source-atop';
                for (let i = N - 1; i >= 0; i--) {
                    const xR = xs[i];
                    const yR = ys[i];
                    const xL = xs[i + 1];
                    const yL = ys[i + 1];
                    const slope = (yR - yL) / Math.max(1, xR - xL);
                    const intensity = Math.max(-1, Math.min(1, slope * 1.45)) * shading;
                    if (Math.abs(intensity) < 0.015) continue;

                    bctx.fillStyle =
                        intensity > 0
                            ? 'rgba(255, 245, 200, ' + (intensity * 0.34).toFixed(3) + ')'
                            : 'rgba(28, 0, 18, ' + (-intensity * 0.42).toFixed(3) + ')';

                    const cx = (xL + xR) * 0.5;
                    const cy = baseTopY + drawH * 0.5 + (yL + yR) * 0.5;
                    const wStrip = Math.hypot(xR - xL, yR - yL) + 2.2;
                    bctx.save();
                    bctx.translate(cx, cy);
                    bctx.rotate(Math.atan2(yR - yL, xR - xL));
                    bctx.fillRect(-wStrip * 0.5, -drawH * 0.65, wStrip, drawH * 1.3);
                    bctx.restore();
                }
                bctx.restore();
            }

            // 4) Componer cola flameante + nave azul rotada en compBuf
            const cctx = this.compCtx;
            cctx.clearRect(0, 0, cBufW, cBufH);

            // Centro de la nave azul dentro de compBuf
            const bodyLeftX = padX + tailDrawW - overlapW;
            const bodyPivotX = bodyLeftX + bodyDrawW * 0.48;
            const bodyPivotY = padY + drawH * 0.5;

            // Posicion exacta de la aleta/boquilla tras rotar la nave azul por shipAngle
            const relNozzleX = (padX + tailDrawW) - bodyPivotX;
            const relNozzleY = (padY + drawH * NOZZLE_Y_NORM) - bodyPivotY;
            const cosA = Math.cos(shipAngle || 0);
            const sinA = Math.sin(shipAngle || 0);
            const rotNozzleX = bodyPivotX + relNozzleX * cosA - relNozzleY * sinA;
            const rotNozzleY = bodyPivotY + relNozzleX * sinA + relNozzleY * cosA;

            // Dibujar la bandera anclada exactamente al punto rotado de la aleta trasera
            const bannerShiftX = rotNozzleX - anchorX;
            const bannerShiftY = rotNozzleY - (padY + drawH * NOZZLE_Y_NORM);
            cctx.drawImage(this.bannerBuf, bannerShiftX, bannerShiftY);

            // Dibujar la nave azul rigida ENCIMA del encastre (tapa limpio cualquier union)
            cctx.save();
            cctx.translate(bodyPivotX, bodyPivotY);
            cctx.rotate(shipAngle || 0);
            cctx.drawImage(
                this.bodyCanvas,
                0,
                0,
                this.bodyW,
                this.srcH,
                bodyLeftX - bodyPivotX,
                -drawH * 0.5,
                bodyDrawW,
                drawH
            );
            cctx.restore();

            // Devolver canvas compuesto + pivote para que Avion lo centre exactamente en this.pos
            return {
                canvas: this.compBuf,
                pivotX: bodyPivotX,
                pivotY: bodyPivotY,
                tipOffsetX: (xs[N] + bannerShiftX) - bodyPivotX,
                tipOffsetY: (padY + drawH * NOZZLE_Y_NORM + ys[N] + bannerShiftY) - bodyPivotY
            };
        }
    }

    window.VuelaShipCloth = VuelaShipCloth;
})();
