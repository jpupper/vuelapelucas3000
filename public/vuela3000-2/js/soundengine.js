/* ============================================================================
   VUELA AUDIO ENGINE — Diseño Sonoro 100% Procedural (Web Audio API)
   ----------------------------------------------------------------------------
   Mezclador completo por pista y por sonido (todo parametrizable desde Panel P
   -> pestaña SONIDO y guardado en config.json con tecla S):
   - Pistas de musica: Pads ambiente, Bajo chill, Melodia Chiptune alegre, Campanitas
   - SFX individuales: gameStart, jump, wigPop, policeHit, shieldBlock,
                       powerup, bomba, letters, gameOver
   ============================================================================ */

(function () {
    'use strict';

    const PENTA_HIGH = [698.46, 783.99, 880.0, 1046.5, 1174.66, 1396.91]; // F5..F6
    const MELODY_BELLS = [349.23, 392.0, 440.0, 523.25, 587.33, 659.25, 783.99];

    // Progresion chill en F Mayor: Fmaj9 -> Dm9 -> Bbmaj7 -> C6/9
    const CHORDS = [
        { bass: 87.31,  notes: [174.61, 220.0, 261.63, 329.63, 392.0] },  // Fmaj9
        { bass: 73.42,  notes: [146.83, 220.0, 261.63, 329.63, 349.23] }, // Dm9
        { bass: 116.54, notes: [174.61, 220.0, 233.08, 293.66, 349.23] }, // Bbmaj7
        { bass: 65.41,  notes: [164.81, 196.0, 220.0, 293.66, 329.63] }   // C6/9
    ];

    // Frases alegres chiptune suaves (16 corcheas por acorde, 0 = silencio) en F Mayor
    // Diseñadas para sonar felices, livianas y nunca saturar sobre los pads chill
    const CHIP_PATTERNS = [
        // Sobre Fmaj9
        [
            [523.25, 0, 587.33, 698.46, 0, 880.0, 783.99, 0, 698.46, 0, 587.33, 659.25, 783.99, 0, 698.46, 0],
            [698.46, 0, 783.99, 880.0, 1046.5, 0, 880.0, 0, 783.99, 698.46, 0, 587.33, 523.25, 0, 0, 0]
        ],
        // Sobre Dm9
        [
            [587.33, 0, 698.46, 880.0, 0, 783.99, 698.46, 0, 523.25, 0, 587.33, 659.25, 0, 587.33, 0, 0],
            [880.0, 0, 783.99, 698.46, 0, 587.33, 698.46, 783.99, 0, 659.25, 0, 587.33, 523.25, 0, 0, 0]
        ],
        // Sobre Bbmaj7
        [
            [466.16, 0, 587.33, 698.46, 0, 783.99, 698.46, 0, 587.33, 698.46, 880.0, 0, 783.99, 0, 0, 0],
            [698.46, 0, 587.33, 698.46, 783.99, 0, 880.0, 0, 783.99, 698.46, 587.33, 0, 523.25, 0, 0, 0]
        ],
        // Sobre C6/9
        [
            [523.25, 0, 659.25, 783.99, 0, 880.0, 783.99, 659.25, 0, 587.33, 659.25, 783.99, 0, 659.25, 0, 0],
            [783.99, 0, 880.0, 1046.5, 0, 880.0, 783.99, 659.25, 587.33, 0, 659.25, 0, 523.25, 0, 0, 0]
        ]
    ];

    function defaultAudioConfig() {
        return {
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
        };
    }

    class VuelaAudioEngine {
        constructor() {
            this.ctx = null;
            this.masterGain = null;
            this.compressor = null;
            this.sfxGain = null;
            this.musicGain = null;
            this.musicFilter = null;
            this.padBus = null;
            this.bassBus = null;
            this.chiptuneBus = null;
            this.bellsBus = null;
            this.delayNode = null;
            this.delayFeedback = null;
            this.delayWet = null;
            this.noiseBuffer = null;

            this.unlocked = false;
            this.musicTimer = null;
            this.stepIndex = 0;
            this.chordIndex = 0;
            this.phraseVariant = 0;
            this.wigStreak = 0;
            this.lastWigTime = 0;
            this.lastWigSoundMs = 0;

            this.bindUnlockListeners();
        }

        getConfig() {
            const def = defaultAudioConfig();
            const raw = (window.vuelaBgEngine && window.vuelaBgEngine.config && window.vuelaBgEngine.config.audio) || {};
            return {
                enabled: raw.enabled !== undefined ? raw.enabled : def.enabled,
                masterVolume: raw.masterVolume !== undefined ? raw.masterVolume : def.masterVolume,
                sfxVolume: raw.sfxVolume !== undefined ? raw.sfxVolume : def.sfxVolume,
                musicVolume: raw.musicVolume !== undefined ? raw.musicVolume : def.musicVolume,
                tracks: Object.assign({}, def.tracks, raw.tracks || {}),
                sfx: Object.assign({}, def.sfx, raw.sfx || {})
            };
        }

        getSfxLevel(name) {
            const cfg = this.getConfig();
            const val = cfg.sfx && cfg.sfx[name] !== undefined ? cfg.sfx[name] : 0.85;
            return Math.max(0, Math.min(1.5, val));
        }

        bindUnlockListeners() {
            const unlock = () => {
                this.ensureContext();
                if (this.ctx && this.ctx.state === 'suspended') {
                    this.ctx.resume().then(() => {
                        this.unlocked = true;
                        this.startAmbientMusic();
                    }).catch(() => {});
                } else if (this.ctx) {
                    this.unlocked = true;
                    this.startAmbientMusic();
                }
            };
            ['pointerdown', 'keydown', 'touchstart'].forEach(ev => {
                window.addEventListener(ev, unlock, { passive: true, capture: true });
            });
        }

        ensureContext() {
            if (this.ctx) return this.ctx;
            const AC = window.AudioContext || window.webkitAudioContext;
            if (!AC) return null;

            const ctx = new AC();
            this.ctx = ctx;

            // Compresor suave master para que nunca sature ni clippee
            this.compressor = ctx.createDynamicsCompressor();
            this.compressor.threshold.value = -16;
            this.compressor.knee.value = 20;
            this.compressor.ratio.value = 4.5;
            this.compressor.attack.value = 0.008;
            this.compressor.release.value = 0.22;

            this.masterGain = ctx.createGain();
            this.sfxGain = ctx.createGain();
            this.musicGain = ctx.createGain();

            // Buses independientes por pista musical
            this.padBus = ctx.createGain();
            this.bassBus = ctx.createGain();
            this.chiptuneBus = ctx.createGain();
            this.bellsBus = ctx.createGain();

            // Filtro calido general de la musica (baja en Slowmode / Pausa)
            this.musicFilter = ctx.createBiquadFilter();
            this.musicFilter.type = 'lowpass';
            this.musicFilter.frequency.value = 2200;
            this.musicFilter.Q.value = 0.65;

            // Filtro suave especifico para la melodia chiptune (mata asperezas agudas -> nunca satura)
            const chipFilter = ctx.createBiquadFilter();
            chipFilter.type = 'lowpass';
            chipFilter.frequency.value = 1850;
            chipFilter.Q.value = 0.8;

            // Eco estilo cinta sutil
            this.delayNode = ctx.createDelay(1.0);
            this.delayNode.delayTime.value = 0.37;
            this.delayFeedback = ctx.createGain();
            this.delayFeedback.gain.value = 0.24;
            this.delayWet = ctx.createGain();
            this.delayWet.gain.value = 0.22;
            const delayFilter = ctx.createBiquadFilter();
            delayFilter.type = 'lowpass';
            delayFilter.frequency.value = 1500;

            this.delayNode.connect(delayFilter);
            delayFilter.connect(this.delayFeedback);
            this.delayFeedback.connect(this.delayNode);
            delayFilter.connect(this.delayWet);
            this.delayWet.connect(this.masterGain);

            // Conexion de pistas al bus de musica
            this.padBus.connect(this.musicFilter);
            this.bassBus.connect(this.musicFilter);
            this.chiptuneBus.connect(chipFilter);
            chipFilter.connect(this.musicFilter);
            this.bellsBus.connect(this.musicFilter);

            this.musicFilter.connect(this.musicGain);
            this.musicGain.connect(this.masterGain);
            this.musicGain.connect(this.delayNode);

            this.sfxGain.connect(this.masterGain);
            this.masterGain.connect(this.compressor);
            this.compressor.connect(ctx.destination);

            // Buffer de ruido blanco reutilizable
            const len = ctx.sampleRate * 2;
            const buf = ctx.createBuffer(1, len, ctx.sampleRate);
            const data = buf.getChannelData(0);
            for (let i = 0; i < len; i++) {
                data[i] = Math.random() * 2 - 1;
            }
            this.noiseBuffer = buf;

            this.applyVolumes();
            return ctx;
        }

        applyVolumes() {
            if (!this.ctx) return;
            const cfg = this.getConfig();
            const now = this.ctx.currentTime;
            const master = cfg.enabled === false ? 0 : Math.max(0, Math.min(1, cfg.masterVolume));
            const sfx = Math.max(0, Math.min(1.5, cfg.sfxVolume));
            const music = Math.max(0, Math.min(1.5, cfg.musicVolume));

            this.masterGain.gain.setTargetAtTime(master, now, 0.04);
            this.sfxGain.gain.setTargetAtTime(sfx, now, 0.04);
            this.musicGain.gain.setTargetAtTime(music, now, 0.06);

            this.padBus.gain.setTargetAtTime(Math.max(0, cfg.tracks.pad), now, 0.06);
            this.bassBus.gain.setTargetAtTime(Math.max(0, cfg.tracks.bass), now, 0.06);
            this.chiptuneBus.gain.setTargetAtTime(Math.max(0, cfg.tracks.chiptune), now, 0.06);
            this.bellsBus.gain.setTargetAtTime(Math.max(0, cfg.tracks.bells), now, 0.06);
        }

        setAmbientMood(isSlowmode, isPaused) {
            if (!this.ctx || !this.musicFilter) return;
            this.applyVolumes();
            const now = this.ctx.currentTime;
            let targetFreq = 2250;
            if (isSlowmode) targetFreq = 460;
            else if (isPaused) targetFreq = 750;
            this.musicFilter.frequency.setTargetAtTime(targetFreq, now, 0.25);
        }

        canPlaySfx(sfxKey) {
            const cfg = this.getConfig();
            if (cfg.enabled === false) return 0;
            const level = sfxKey ? this.getSfxLevel(sfxKey) : 1.0;
            if (level <= 0.001) return 0;
            const ctx = this.ensureContext();
            if (!ctx) return 0;
            if (ctx.state === 'suspended') {
                ctx.resume().catch(() => {});
            }
            this.applyVolumes();
            return level;
        }

        // ====================================================================
        // 1) ARRANCAR EL JUEGO
        // ====================================================================
        playGameStart() {
            const lvl = this.canPlaySfx('gameStart');
            if (!lvl) return;
            const ctx = this.ctx;
            const now = ctx.currentTime;
            const notes = [349.23, 440.0, 523.25, 659.25, 783.99];

            notes.forEach((freq, idx) => {
                const t = now + idx * 0.055;
                const osc = ctx.createOscillator();
                const osc2 = ctx.createOscillator();
                const gain = ctx.createGain();
                const filt = ctx.createBiquadFilter();

                osc.type = 'triangle';
                osc.frequency.setValueAtTime(freq, t);
                osc2.type = 'sine';
                osc2.frequency.setValueAtTime(freq * 2, t);

                filt.type = 'lowpass';
                filt.frequency.setValueAtTime(2400, t);
                filt.frequency.exponentialRampToValueAtTime(900, t + 0.45);

                const g2 = ctx.createGain();
                g2.gain.value = 0.22;

                gain.gain.setValueAtTime(0.0001, t);
                gain.gain.linearRampToValueAtTime(0.16 * lvl, t + 0.015);
                gain.gain.exponentialRampToValueAtTime(0.0008, t + 0.48);

                osc.connect(filt);
                osc2.connect(g2);
                g2.connect(filt);
                filt.connect(gain);
                gain.connect(this.sfxGain);
                gain.connect(this.delayNode);

                osc.start(t);
                osc2.start(t);
                osc.stop(t + 0.52);
                osc2.stop(t + 0.52);
            });
        }

        // ====================================================================
        // 2) SUBIR LA NAVE — Muy sutil y no invasivo
        // ====================================================================
        playJump() {
            const lvl = this.canPlaySfx('jump');
            if (!lvl) return;
            const ctx = this.ctx;
            const now = ctx.currentTime;
            const pitchJitter = 0.95 + Math.random() * 0.1;

            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(235 * pitchJitter, now);
            osc.frequency.exponentialRampToValueAtTime(340 * pitchJitter, now + 0.068);

            gain.gain.setValueAtTime(0.0001, now);
            gain.gain.linearRampToValueAtTime(0.085 * lvl, now + 0.01);
            gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.085);

            osc.connect(gain);
            gain.connect(this.sfxGain);
            osc.start(now);
            osc.stop(now + 0.09);

            if (this.noiseBuffer) {
                const src = ctx.createBufferSource();
                src.buffer = this.noiseBuffer;
                const filt = ctx.createBiquadFilter();
                filt.type = 'bandpass';
                filt.frequency.setValueAtTime(1350 * pitchJitter, now);
                filt.Q.value = 2.2;

                const ng = ctx.createGain();
                ng.gain.setValueAtTime(0.0001, now);
                ng.gain.linearRampToValueAtTime(0.028 * lvl, now + 0.008);
                ng.gain.exponentialRampToValueAtTime(0.0006, now + 0.055);

                src.connect(filt);
                filt.connect(ng);
                ng.connect(this.sfxGain);
                src.start(now, Math.random() * 1.2, 0.06);
            }
        }

        // ====================================================================
        // 3) VOLAR PELUCA
        // ====================================================================
        playWigPop() {
            const lvl = this.canPlaySfx('wigPop');
            if (!lvl) return;
            const perfNow = performance.now();
            if (perfNow - this.lastWigSoundMs < 38) return;
            this.lastWigSoundMs = perfNow;

            const ctx = this.ctx;
            const now = ctx.currentTime;

            if (perfNow - this.lastWigTime < 1400) {
                this.wigStreak = Math.min(this.wigStreak + 1, PENTA_HIGH.length - 1);
            } else {
                this.wigStreak = 0;
            }
            this.lastWigTime = perfNow;

            const popOsc = ctx.createOscillator();
            const popGain = ctx.createGain();
            popOsc.type = 'sine';
            popOsc.frequency.setValueAtTime(320, now);
            popOsc.frequency.exponentialRampToValueAtTime(860, now + 0.085);

            popGain.gain.setValueAtTime(0.0001, now);
            popGain.gain.linearRampToValueAtTime(0.14 * lvl, now + 0.01);
            popGain.gain.exponentialRampToValueAtTime(0.0008, now + 0.11);

            popOsc.connect(popGain);
            popGain.connect(this.sfxGain);
            popOsc.start(now);
            popOsc.stop(now + 0.12);

            const chimeFreq = PENTA_HIGH[this.wigStreak];
            const bell = ctx.createOscillator();
            const bellGain = ctx.createGain();
            bell.type = 'triangle';
            bell.frequency.setValueAtTime(chimeFreq, now + 0.025);

            bellGain.gain.setValueAtTime(0.0001, now + 0.025);
            bellGain.gain.linearRampToValueAtTime(0.11 * lvl, now + 0.038);
            bellGain.gain.exponentialRampToValueAtTime(0.0008, now + 0.32);

            bell.connect(bellGain);
            bellGain.connect(this.sfxGain);
            bellGain.connect(this.delayNode);
            bell.start(now + 0.025);
            bell.stop(now + 0.34);
        }

        // ====================================================================
        // 4) PEGARLE A UN POLICIA — Sonido malo
        // ====================================================================
        playPoliceHit() {
            const lvl = this.canPlaySfx('policeHit');
            if (!lvl) return;
            const ctx = this.ctx;
            const now = ctx.currentTime;

            const sub = ctx.createOscillator();
            const subG = ctx.createGain();
            sub.type = 'triangle';
            sub.frequency.setValueAtTime(165, now);
            sub.frequency.exponentialRampToValueAtTime(42, now + 0.24);
            subG.gain.setValueAtTime(0.0001, now);
            subG.gain.linearRampToValueAtTime(0.28 * lvl, now + 0.01);
            subG.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
            sub.connect(subG);
            subG.connect(this.sfxGain);
            sub.start(now);
            sub.stop(now + 0.30);

            const filt = ctx.createBiquadFilter();
            filt.type = 'lowpass';
            filt.frequency.setValueAtTime(980, now);
            filt.frequency.exponentialRampToValueAtTime(140, now + 0.26);
            filt.Q.value = 3.2;

            const buzzG = ctx.createGain();
            buzzG.gain.setValueAtTime(0.0001, now);
            buzzG.gain.linearRampToValueAtTime(0.16 * lvl, now + 0.012);
            buzzG.gain.exponentialRampToValueAtTime(0.001, now + 0.28);

            [116.54, 123.47].forEach(f => {
                const o = ctx.createOscillator();
                o.type = 'sawtooth';
                o.frequency.setValueAtTime(f, now);
                o.frequency.linearRampToValueAtTime(f * 0.72, now + 0.26);
                o.connect(filt);
                o.start(now);
                o.stop(now + 0.29);
            });
            filt.connect(buzzG);
            buzzG.connect(this.sfxGain);

            if (this.noiseBuffer) {
                const nSrc = ctx.createBufferSource();
                nSrc.buffer = this.noiseBuffer;
                const nFilt = ctx.createBiquadFilter();
                nFilt.type = 'bandpass';
                nFilt.frequency.value = 520;
                nFilt.Q.value = 1.1;
                const nG = ctx.createGain();
                nG.gain.setValueAtTime(0.18 * lvl, now);
                nG.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
                nSrc.connect(nFilt);
                nFilt.connect(nG);
                nG.connect(this.sfxGain);
                nSrc.start(now, Math.random(), 0.12);
            }
        }

        // Rebote de escudo
        playShieldBlock() {
            const lvl = this.canPlaySfx('shieldBlock');
            if (!lvl) return;
            const ctx = this.ctx;
            const now = ctx.currentTime;
            [523.25, 783.99, 1046.5].forEach((f, i) => {
                const o = ctx.createOscillator();
                const g = ctx.createGain();
                o.type = 'sine';
                o.frequency.setValueAtTime(f, now + i * 0.02);
                o.frequency.exponentialRampToValueAtTime(f * 1.18, now + 0.2);
                g.gain.setValueAtTime(0.0001, now + i * 0.02);
                g.gain.linearRampToValueAtTime(0.11 * lvl, now + i * 0.02 + 0.01);
                g.gain.exponentialRampToValueAtTime(0.0008, now + 0.28);
                o.connect(g);
                g.connect(this.sfxGain);
                g.connect(this.delayNode);
                o.start(now + i * 0.02);
                o.stop(now + 0.30);
            });
        }

        // Game Over
        playGameOver() {
            const lvl = this.canPlaySfx('gameOver');
            if (!lvl) return;
            const ctx = this.ctx;
            const now = ctx.currentTime;
            [392.0, 349.23, 293.66, 220.0].forEach((f, idx) => {
                const t = now + idx * 0.13;
                const o = ctx.createOscillator();
                const g = ctx.createGain();
                o.type = 'triangle';
                o.frequency.setValueAtTime(f, t);
                o.frequency.exponentialRampToValueAtTime(f * 0.94, t + 0.35);
                g.gain.setValueAtTime(0.0001, t);
                g.gain.linearRampToValueAtTime(0.14 * lvl, t + 0.02);
                g.gain.exponentialRampToValueAtTime(0.001, t + 0.42);
                o.connect(g);
                g.connect(this.sfxGain);
                o.start(t);
                o.stop(t + 0.45);
            });
        }

        // ====================================================================
        // 5) ELEGIR LETRAS DEL RANKING (cambio, avance de casilla y guardado)
        // ====================================================================
        playLetterChange(charCode) {
            const lvl = this.canPlaySfx('letters');
            if (!lvl) return;
            const ctx = this.ctx;
            const now = ctx.currentTime;

            // Pitch chiptune suave que sube sutilmente de la A (65) a la Z (90)
            const idx = Math.max(0, Math.min(25, (charCode || 65) - 65));
            const baseFreq = 440 * Math.pow(2, (idx % 12) / 12) * (idx >= 12 ? 1.25 : 1.0);

            const o = ctx.createOscillator();
            const f = ctx.createBiquadFilter();
            const g = ctx.createGain();

            o.type = 'square';
            o.frequency.setValueAtTime(baseFreq, now);
            o.frequency.exponentialRampToValueAtTime(baseFreq * 1.08, now + 0.045);

            f.type = 'lowpass';
            f.frequency.value = 1900;

            g.gain.setValueAtTime(0.0001, now);
            g.gain.linearRampToValueAtTime(0.095 * lvl, now + 0.006);
            g.gain.exponentialRampToValueAtTime(0.0008, now + 0.07);

            o.connect(f);
            f.connect(g);
            g.connect(this.sfxGain);
            o.start(now);
            o.stop(now + 0.08);
        }

        playLetterLock(isFinal) {
            const lvl = this.canPlaySfx('letters');
            if (!lvl) return;
            const ctx = this.ctx;
            const now = ctx.currentTime;

            const notes = isFinal
                ? [523.25, 659.25, 783.99, 1046.5] // Fanfarria corta al guardar las 3 letras
                : [523.25, 698.46];                // Doble ping alegre al pasar a la siguiente letra

            notes.forEach((fr, i) => {
                const t = now + i * 0.055;
                const o = ctx.createOscillator();
                const f = ctx.createBiquadFilter();
                const g = ctx.createGain();
                o.type = 'square';
                o.frequency.setValueAtTime(fr, t);
                f.type = 'lowpass';
                f.frequency.value = 2100;
                g.gain.setValueAtTime(0.0001, t);
                g.gain.linearRampToValueAtTime(0.09 * lvl, t + 0.008);
                g.gain.exponentialRampToValueAtTime(0.0008, t + (isFinal ? 0.28 : 0.14));
                o.connect(f);
                f.connect(g);
                g.connect(this.sfxGain);
                g.connect(this.delayNode);
                o.start(t);
                o.stop(t + 0.30);
            });
        }

        // ====================================================================
        // 6) AGARRAR UN POWER-UP
        // ====================================================================
        playPowerup(type) {
            const isBomb = type === 'bomba';
            const lvl = this.canPlaySfx(isBomb ? 'bomba' : 'powerup');
            if (!lvl) return;
            const ctx = this.ctx;
            const now = ctx.currentTime;

            if (isBomb) {
                const boom = ctx.createOscillator();
                const boomG = ctx.createGain();
                boom.type = 'sine';
                boom.frequency.setValueAtTime(115, now);
                boom.frequency.exponentialRampToValueAtTime(26, now + 0.55);
                boomG.gain.setValueAtTime(0.0001, now);
                boomG.gain.linearRampToValueAtTime(0.36 * lvl, now + 0.012);
                boomG.gain.exponentialRampToValueAtTime(0.001, now + 0.65);
                boom.connect(boomG);
                boomG.connect(this.sfxGain);
                boom.start(now);
                boom.stop(now + 0.68);

                if (this.noiseBuffer) {
                    const n = ctx.createBufferSource();
                    n.buffer = this.noiseBuffer;
                    const f = ctx.createBiquadFilter();
                    f.type = 'lowpass';
                    f.frequency.setValueAtTime(1800, now);
                    f.frequency.exponentialRampToValueAtTime(140, now + 0.62);
                    const ng = ctx.createGain();
                    ng.gain.setValueAtTime(0.28 * lvl, now);
                    ng.gain.exponentialRampToValueAtTime(0.001, now + 0.65);
                    n.connect(f);
                    f.connect(ng);
                    ng.connect(this.sfxGain);
                    n.start(now, Math.random() * 0.5, 0.7);
                }

                [523.25, 698.46, 880.0, 1046.5].forEach((fr, i) => {
                    const t = now + 0.08 + i * 0.04;
                    const o = ctx.createOscillator();
                    const g = ctx.createGain();
                    o.type = 'triangle';
                    o.frequency.setValueAtTime(fr, t);
                    g.gain.setValueAtTime(0.0001, t);
                    g.gain.linearRampToValueAtTime(0.11 * lvl, t + 0.015);
                    g.gain.exponentialRampToValueAtTime(0.0008, t + 0.42);
                    o.connect(g);
                    g.connect(this.sfxGain);
                    g.connect(this.delayNode);
                    o.start(t);
                    o.stop(t + 0.45);
                });
                return;
            }

            if (type === 'slowmode') {
                [659.25, 587.33, 440.0].forEach((fr, i) => {
                    const t = now + i * 0.075;
                    const o = ctx.createOscillator();
                    const f = ctx.createBiquadFilter();
                    const g = ctx.createGain();
                    o.type = 'triangle';
                    o.frequency.setValueAtTime(fr, t);
                    o.frequency.exponentialRampToValueAtTime(fr * 0.72, t + 0.45);
                    f.type = 'lowpass';
                    f.frequency.setValueAtTime(1800, t);
                    f.frequency.exponentialRampToValueAtTime(380, t + 0.45);
                    g.gain.setValueAtTime(0.0001, t);
                    g.gain.linearRampToValueAtTime(0.14 * lvl, t + 0.025);
                    g.gain.exponentialRampToValueAtTime(0.0008, t + 0.52);
                    o.connect(f);
                    f.connect(g);
                    g.connect(this.sfxGain);
                    g.connect(this.delayNode);
                    o.start(t);
                    o.stop(t + 0.55);
                });
                return;
            }

            if (type === 'vida') {
                [523.25, 659.25, 783.99, 1046.5].forEach((fr, i) => {
                    const t = now + i * 0.06;
                    const o = ctx.createOscillator();
                    const g = ctx.createGain();
                    o.type = 'triangle';
                    o.frequency.setValueAtTime(fr, t);
                    g.gain.setValueAtTime(0.0001, t);
                    g.gain.linearRampToValueAtTime(0.15 * lvl, t + 0.012);
                    g.gain.exponentialRampToValueAtTime(0.0008, t + 0.36);
                    o.connect(g);
                    g.connect(this.sfxGain);
                    g.connect(this.delayNode);
                    o.start(t);
                    o.stop(t + 0.38);
                });
                if (this.noiseBuffer) {
                    const n = ctx.createBufferSource();
                    n.buffer = this.noiseBuffer;
                    const f = ctx.createBiquadFilter();
                    f.type = 'bandpass';
                    f.frequency.setValueAtTime(420, now);
                    f.frequency.exponentialRampToValueAtTime(1600, now + 0.25);
                    f.Q.value = 1.6;
                    const ng = ctx.createGain();
                    ng.gain.setValueAtTime(0.0001, now);
                    ng.gain.linearRampToValueAtTime(0.12 * lvl, now + 0.04);
                    ng.gain.exponentialRampToValueAtTime(0.001, now + 0.35);
                    n.connect(f);
                    f.connect(ng);
                    ng.connect(this.sfxGain);
                    n.start(now, Math.random(), 0.38);
                }
                return;
            }

            if (type === 'escudo') {
                [440.0, 523.25, 659.25, 987.77].forEach((fr, i) => {
                    const t = now + i * 0.045;
                    const o = ctx.createOscillator();
                    const g = ctx.createGain();
                    o.type = 'sine';
                    o.frequency.setValueAtTime(fr, t);
                    o.frequency.exponentialRampToValueAtTime(fr * 1.03, t + 0.4);
                    g.gain.setValueAtTime(0.0001, t);
                    g.gain.linearRampToValueAtTime(0.13 * lvl, t + 0.02);
                    g.gain.exponentialRampToValueAtTime(0.0008, t + 0.48);
                    o.connect(g);
                    g.connect(this.sfxGain);
                    g.connect(this.delayNode);
                    o.start(t);
                    o.stop(t + 0.50);
                });
                return;
            }

            // IMAN
            [392.0, 523.25, 783.99, 1174.66].forEach((fr, i) => {
                const t = now + i * 0.045;
                const o = ctx.createOscillator();
                const g = ctx.createGain();
                o.type = 'sine';
                o.frequency.setValueAtTime(fr * 0.92, t);
                o.frequency.exponentialRampToValueAtTime(fr, t + 0.14);
                g.gain.setValueAtTime(0.0001, t);
                g.gain.linearRampToValueAtTime(0.13 * lvl, t + 0.012);
                g.gain.exponentialRampToValueAtTime(0.0008, t + 0.34);
                o.connect(g);
                g.connect(this.sfxGain);
                g.connect(this.delayNode);
                o.start(t);
                o.stop(t + 0.36);
            });
        }

        // ====================================================================
        // 7) MUSICA AMBIENTE CHILL + MELODIA ALEGRE CHIPTUNE SUAVE (4 PISTAS)
        // ====================================================================
        startAmbientMusic() {
            if (this.musicTimer) return;
            if (!this.ctx) return;

            const stepMs = 340; // ~88 BPM corchea chill-alegre super comoda
            this.playAmbientStep();
            this.musicTimer = setInterval(() => this.playAmbientStep(), stepMs);
        }

        playAmbientStep() {
            if (!this.ctx || this.ctx.state !== 'running') return;
            const cfg = this.getConfig();
            if (cfg.enabled === false || cfg.musicVolume <= 0.001) return;

            const ctx = this.ctx;
            const now = ctx.currentTime;
            const stepInBar = this.stepIndex % 16;
            const curChordIdx = this.chordIndex % CHORDS.length;
            const chord = CHORDS[curChordIdx];

            // --- PISTA 1 (PADS) & PISTA 2 (BAJO): cada 16 pasos cambia el acorde ---
            if (stepInBar === 0) {
                if (cfg.tracks.pad > 0.001) {
                    chord.notes.forEach((freq, idx) => {
                        const o = ctx.createOscillator();
                        const g = ctx.createGain();
                        o.type = idx % 2 === 0 ? 'triangle' : 'sine';
                        o.frequency.setValueAtTime(freq * (1 + (idx - 2) * 0.0014), now);

                        const peak = 0.044;
                        g.gain.setValueAtTime(0.0001, now);
                        g.gain.linearRampToValueAtTime(peak, now + 0.75);
                        g.gain.setValueAtTime(peak * 0.85, now + 3.8);
                        g.gain.exponentialRampToValueAtTime(0.0006, now + 5.7);

                        o.connect(g);
                        g.connect(this.padBus);
                        o.start(now);
                        o.stop(now + 5.8);
                    });
                }

                if (cfg.tracks.bass > 0.001) {
                    const bass = ctx.createOscillator();
                    const bg = ctx.createGain();
                    bass.type = 'sine';
                    bass.frequency.setValueAtTime(chord.bass, now);
                    bg.gain.setValueAtTime(0.0001, now);
                    bg.gain.linearRampToValueAtTime(0.12, now + 0.12);
                    bg.gain.exponentialRampToValueAtTime(0.0008, now + 4.4);
                    bass.connect(bg);
                    bg.connect(this.bassBus);
                    bass.start(now);
                    bass.stop(now + 4.5);
                }
            }

            // Segundo toque de bajo suave en el paso 8 (pulso relajado)
            if (stepInBar === 8 && cfg.tracks.bass > 0.001) {
                const bass2 = ctx.createOscillator();
                const bg2 = ctx.createGain();
                bass2.type = 'sine';
                bass2.frequency.setValueAtTime(chord.bass * 1.5, now); // 5ta suave
                bg2.gain.setValueAtTime(0.0001, now);
                bg2.gain.linearRampToValueAtTime(0.065, now + 0.08);
                bg2.gain.exponentialRampToValueAtTime(0.0008, now + 2.4);
                bass2.connect(bg2);
                bg2.connect(this.bassBus);
                bass2.start(now);
                bass2.stop(now + 2.5);
            }

            // --- PISTA 3: MELODIA ALEGRE CHIPTUNE SUAVE (sin saturar!) ---
            if (cfg.tracks.chiptune > 0.001) {
                const variants = CHIP_PATTERNS[curChordIdx];
                const pattern = variants[this.phraseVariant % variants.length];
                const noteFreq = pattern[stepInBar];
                if (noteFreq > 0) {
                    // Onda cuadrada suave + sub-triangulo calido, envolvente limpia y volumen contenido
                    const sq = ctx.createOscillator();
                    const tri = ctx.createOscillator();
                    const g = ctx.createGain();
                    const triG = ctx.createGain();

                    sq.type = 'square';
                    sq.frequency.setValueAtTime(noteFreq, now);
                    tri.type = 'triangle';
                    tri.frequency.setValueAtTime(noteFreq * 0.5, now);
                    triG.gain.value = 0.45;

                    const accent = (stepInBar % 4 === 0) ? 1.0 : 0.78;
                    const peak = 0.042 * accent;
                    g.gain.setValueAtTime(0.0001, now);
                    g.gain.linearRampToValueAtTime(peak, now + 0.012);
                    g.gain.exponentialRampToValueAtTime(0.0007, now + 0.30);

                    sq.connect(g);
                    tri.connect(triG);
                    triG.connect(g);
                    g.connect(this.chiptuneBus);

                    sq.start(now);
                    tri.start(now);
                    sq.stop(now + 0.32);
                    tri.stop(now + 0.32);
                }
            }

            // --- PISTA 4: CAMPANITAS AMBIENTE SUAVES ---
            if ((stepInBar === 3 || stepInBar === 11) && cfg.tracks.bells > 0.001) {
                if (Math.random() < 0.65) {
                    const freq = MELODY_BELLS[Math.floor(Math.random() * MELODY_BELLS.length)] * 2.0;
                    const o = ctx.createOscillator();
                    const g = ctx.createGain();
                    o.type = 'sine';
                    o.frequency.setValueAtTime(freq, now);

                    const vel = 0.026 + Math.random() * 0.02;
                    g.gain.setValueAtTime(0.0001, now);
                    g.gain.linearRampToValueAtTime(vel, now + 0.02);
                    g.gain.exponentialRampToValueAtTime(0.0007, now + 1.35);

                    o.connect(g);
                    g.connect(this.bellsBus);
                    o.start(now);
                    o.stop(now + 1.4);
                }
            }

            this.stepIndex++;
            if (this.stepIndex % 16 === 0) {
                this.chordIndex++;
                if (this.chordIndex % CHORDS.length === 0) {
                    this.phraseVariant = (this.phraseVariant + 1) % 2;
                }
            }
        }
    }

    window.vuelaAudio = new VuelaAudioEngine();
})();
