// Motor de audio para VUELA 3000 3D (Web Audio API):
// - Banda sonora principal: vp3000.mp3 (tema chiptune oficial en loop sin cortes),
//   con velocidad dinámica según el puntaje, efecto cámara lenta y ecualizador de 3 bandas.
// - Efectos de sonido (SFX) procedurales dinámicos y enérgicos para cada evento del juego.

const WIG_SCALE = [523.25, 587.33, 659.25, 783.99, 880.00, 1046.50, 1174.66, 1318.51];
const TRACK_URL = 'vp3000.mp3';

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
// Convierte un slider [0..2] (neutro en 1.0) a dB [-12..+9]
const eqDb = (val) => {
  const v = clamp(val ?? 1, 0, 2);
  return v <= 1 ? (v - 1) * 12 : (v - 1) * 9;
};

export function createAudio(cfg) {
  let ctx = null;
  let masterGain = null, compressor = null, sfxGain = null, musicGain = null;
  let trackGain = null, eqBass = null, eqMid = null, eqHigh = null, musicFilter = null;
  let delayNode = null, delayWet = null;
  let noiseBuffer = null;

  let unlocked = false;
  let musicBuffer = null;
  let musicSource = null;
  let loadingMusic = false;
  let speed = 1;
  let slowMode = false;
  let menuMode = true;

  let wigStreak = 0;
  let lastWigMs = 0;
  let lastWigSfxMs = 0;

  // Precargar los bytes del MP3 en paralelo mientras carga la escena 3D
  const trackBytes = typeof fetch === 'function'
    ? fetch(TRACK_URL).then(r => (r.ok ? r.arrayBuffer() : null)).catch(() => null)
    : Promise.resolve(null);

  function sfxLevel(name) {
    const val = cfg.sfx?.[name];
    return clamp(val ?? 0.85, 0, 1.5);
  }

  function targetPlaybackRate() {
    if (slowMode) return 0.72;
    if (menuMode) return 0.98;
    return clamp(1 + (speed - 1) * 0.1, 0.95, 1.16);
  }

  function updatePlaybackRate() {
    if (!ctx || !musicSource) return;
    musicSource.playbackRate.setTargetAtTime(targetPlaybackRate(), ctx.currentTime, 0.14);
  }

  function ensureContext() {
    if (ctx) return ctx;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;

    ctx = new AC();

    compressor = ctx.createDynamicsCompressor();
    compressor.threshold.value = -13;
    compressor.knee.value = 18;
    compressor.ratio.value = 4.5;
    compressor.attack.value = 0.005;
    compressor.release.value = 0.18;

    masterGain = ctx.createGain();
    sfxGain = ctx.createGain();
    musicGain = ctx.createGain();
    trackGain = ctx.createGain();

    // Ecualizador de 3 bandas sobre el tema chiptune VP3000
    eqBass = ctx.createBiquadFilter();
    eqBass.type = 'lowshelf';
    eqBass.frequency.value = 150;

    eqMid = ctx.createBiquadFilter();
    eqMid.type = 'peaking';
    eqMid.frequency.value = 950;
    eqMid.Q.value = 0.9;

    eqHigh = ctx.createBiquadFilter();
    eqHigh.type = 'highshelf';
    eqHigh.frequency.value = 3800;

    musicFilter = ctx.createBiquadFilter();
    musicFilter.type = 'lowpass';
    musicFilter.frequency.value = 1800;
    musicFilter.Q.value = 0.7;

    // Eco sutil para los SFX (pelucas, explosiones, powerups)
    delayNode = ctx.createDelay(1.0);
    delayNode.delayTime.value = 0.27;
    const delayFeedback = ctx.createGain();
    delayFeedback.gain.value = 0.22;
    delayWet = ctx.createGain();
    delayWet.gain.value = 0.16;
    const delayFilter = ctx.createBiquadFilter();
    delayFilter.type = 'bandpass';
    delayFilter.frequency.value = 1400;
    delayFilter.Q.value = 0.7;

    delayNode.connect(delayFilter);
    delayFilter.connect(delayFeedback);
    delayFeedback.connect(delayNode);
    delayFilter.connect(delayWet);
    delayWet.connect(masterGain);

    trackGain.connect(eqBass);
    eqBass.connect(eqMid);
    eqMid.connect(eqHigh);
    eqHigh.connect(musicFilter);
    musicFilter.connect(musicGain);
    musicGain.connect(masterGain);

    sfxGain.connect(masterGain);
    masterGain.connect(compressor);
    compressor.connect(ctx.destination);

    // Ruido blanco reutilizable para impactos, explosiones y whooshes
    const len = ctx.sampleRate * 2;
    noiseBuffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;

    applyVolumes();
    return ctx;
  }

  function startTrackLoop() {
    if (!ctx || !musicBuffer || musicSource) return;
    const src = ctx.createBufferSource();
    src.buffer = musicBuffer;
    src.loop = true;
    // Recorte del padding LAME inicial (~31 ms) para loop exacto de 13 compases
    src.loopStart = Math.min(0.031, Math.max(0, musicBuffer.duration - 0.5));
    src.loopEnd = musicBuffer.duration;
    src.playbackRate.value = targetPlaybackRate();
    src.connect(trackGain);
    src.start(0, src.loopStart);
    musicSource = src;
  }

  function ensureMusicLoaded() {
    if (!ctx || musicBuffer || loadingMusic) return;
    loadingMusic = true;
    trackBytes
      .then(buf => {
        if (!buf) return null;
        return ctx.decodeAudioData(buf.slice(0));
      })
      .then(decoded => {
        if (!decoded) return;
        musicBuffer = decoded;
        startTrackLoop();
      })
      .catch(() => {})
      .finally(() => {
        loadingMusic = false;
      });
  }

  function applyVolumes() {
    if (!ctx) return;
    const now = ctx.currentTime;
    const master = cfg.enabled === false ? 0 : clamp(cfg.masterVolume ?? 0.78, 0, 1);
    const sfx = clamp(cfg.sfxVolume ?? 0.85, 0, 1.5);
    const music = clamp(cfg.musicVolume ?? 0.68, 0, 1.5);
    const t = cfg.tracks || {};

    masterGain.gain.setTargetAtTime(master, now, 0.035);
    sfxGain.gain.setTargetAtTime(sfx, now, 0.035);
    musicGain.gain.setTargetAtTime(music * (menuMode ? 0.72 : 1.0), now, 0.06);

    trackGain.gain.setTargetAtTime(clamp(t.chiptune ?? 1, 0, 2), now, 0.05);
    eqBass.gain.setTargetAtTime(eqDb(t.bass), now, 0.06);
    eqMid.gain.setTargetAtTime(eqDb(t.pad), now, 0.06);
    eqHigh.gain.setTargetAtTime(eqDb(t.bells), now, 0.06);
  }

  function setSpeed(nextSpeed) {
    speed = clamp(Number(nextSpeed) || 1, 0.5, 2.6);
    updatePlaybackRate();
  }

  function setAmbientMood(isSlow, isMenu) {
    slowMode = Boolean(isSlow);
    menuMode = Boolean(isMenu);
    if (!ctx || !musicFilter) return;
    applyVolumes();
    updatePlaybackRate();
    const now = ctx.currentTime;
    const cutoff = slowMode ? 540 : menuMode ? 1900 : 18000;
    musicFilter.frequency.setTargetAtTime(cutoff, now, 0.15);
    if (delayWet) delayWet.gain.setTargetAtTime(slowMode ? 0.30 : 0.16, now, 0.16);
  }

  function canPlay(key) {
    if (cfg.enabled === false) return 0;
    const lvl = key ? sfxLevel(key) : 1;
    if (lvl <= 0.001) return 0;
    const c = ensureContext();
    if (!c) return 0;
    if (c.state === 'suspended') c.resume().catch(() => {});
    applyVolumes();
    return lvl;
  }

  // Desbloqueo automático al primer gesto del usuario
  function unlock() {
    ensureContext();
    if (!ctx) return;
    const begin = () => {
      unlocked = true;
      ensureMusicLoaded();
      if (musicBuffer && !musicSource) startTrackLoop();
    };
    if (ctx.state === 'suspended') {
      ctx.resume().then(begin).catch(() => {});
    } else {
      begin();
    }
  }
  ['pointerdown', 'keydown', 'touchstart'].forEach(ev => {
    window.addEventListener(ev, unlock, { passive: true, capture: true });
  });

  // ==========================================================================
  // EFECTOS DE SONIDO DINÁMICOS (ARCADE CHIPTUNE + PUNCH)
  // ==========================================================================

  function playGameStart() {
    const lvl = canPlay('gameStart');
    if (!lvl) return;
    const now = ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.50, 1318.51];
    notes.forEach((f, i) => {
      const t = now + i * 0.052;
      const o1 = ctx.createOscillator();
      const o2 = ctx.createOscillator();
      const filt = ctx.createBiquadFilter();
      const g = ctx.createGain();
      o1.type = 'square';
      o2.type = 'triangle';
      o1.frequency.setValueAtTime(f, t);
      o2.frequency.setValueAtTime(f * 0.5, t);
      filt.type = 'lowpass';
      filt.frequency.setValueAtTime(1200, t);
      filt.frequency.exponentialRampToValueAtTime(3800, t + 0.03);
      filt.frequency.exponentialRampToValueAtTime(1400, t + 0.30);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.13 * lvl, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0008, t + (i === notes.length - 1 ? 0.42 : 0.18));
      o1.connect(filt);
      o2.connect(filt);
      filt.connect(g);
      g.connect(sfxGain);
      g.connect(delayNode);
      o1.start(t);
      o2.start(t);
      o1.stop(t + 0.45);
      o2.stop(t + 0.45);
    });
  }

  function playJump() {
    const lvl = canPlay('jump');
    if (!lvl) return;
    const now = ctx.currentTime;
    const jitter = 0.94 + Math.random() * 0.12;

    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = 'triangle';
    o.frequency.setValueAtTime(220 * jitter, now);
    o.frequency.exponentialRampToValueAtTime(510 * jitter, now + 0.062);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.11 * lvl, now + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0008, now + 0.08);
    o.connect(g);
    g.connect(sfxGain);
    o.start(now);
    o.stop(now + 0.085);

    if (noiseBuffer) {
      const n = ctx.createBufferSource();
      n.buffer = noiseBuffer;
      const f = ctx.createBiquadFilter();
      f.type = 'bandpass';
      f.frequency.setValueAtTime(1600 * jitter, now);
      f.frequency.exponentialRampToValueAtTime(3400 * jitter, now + 0.048);
      f.Q.value = 2.6;
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(0.0001, now);
      ng.gain.linearRampToValueAtTime(0.04 * lvl, now + 0.005);
      ng.gain.exponentialRampToValueAtTime(0.0008, now + 0.05);
      n.connect(f);
      f.connect(ng);
      ng.connect(sfxGain);
      n.start(now, Math.random(), 0.055);
    }
  }

  function playWigPop() {
    const lvl = canPlay('wigPop');
    if (!lvl) return;
    const perfNow = performance.now();
    if (perfNow - lastWigSfxMs < 35) return;
    lastWigSfxMs = perfNow;

    if (perfNow - lastWigMs < 1500) wigStreak = Math.min(wigStreak + 1, WIG_SCALE.length - 1);
    else wigStreak = 0;
    lastWigMs = perfNow;

    const now = ctx.currentTime;
    const pitch = WIG_SCALE[wigStreak];

    const pop = ctx.createOscillator();
    const popG = ctx.createGain();
    pop.type = 'sine';
    pop.frequency.setValueAtTime(300, now);
    pop.frequency.exponentialRampToValueAtTime(980, now + 0.072);
    popG.gain.setValueAtTime(0.0001, now);
    popG.gain.linearRampToValueAtTime(0.17 * lvl, now + 0.008);
    popG.gain.exponentialRampToValueAtTime(0.0008, now + 0.11);
    pop.connect(popG);
    popG.connect(sfxGain);
    pop.start(now);
    pop.stop(now + 0.12);

    [pitch, pitch * 1.25].forEach((f, idx) => {
      const t = now + 0.02 + idx * 0.018;
      const o = ctx.createOscillator();
      const flt = ctx.createBiquadFilter();
      const g = ctx.createGain();
      o.type = idx === 0 ? 'square' : 'triangle';
      o.frequency.setValueAtTime(f, t);
      flt.type = 'lowpass';
      flt.frequency.setValueAtTime(3400, t);
      flt.frequency.exponentialRampToValueAtTime(1000, t + 0.22);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime((idx === 0 ? 0.11 : 0.09) * lvl, t + 0.007);
      g.gain.exponentialRampToValueAtTime(0.0008, t + 0.25);
      o.connect(flt);
      flt.connect(g);
      g.connect(sfxGain);
      g.connect(delayNode);
      o.start(t);
      o.stop(t + 0.27);
    });
  }

  function playBlast() {
    const lvl = canPlay('bomba');
    if (!lvl) return;
    const now = ctx.currentTime;

    const sub = ctx.createOscillator();
    const subG = ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(165, now);
    sub.frequency.exponentialRampToValueAtTime(34, now + 0.34);
    subG.gain.setValueAtTime(0.0001, now);
    subG.gain.linearRampToValueAtTime(0.36 * lvl, now + 0.008);
    subG.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
    sub.connect(subG);
    subG.connect(sfxGain);
    sub.start(now);
    sub.stop(now + 0.40);

    if (noiseBuffer) {
      const n = ctx.createBufferSource();
      n.buffer = noiseBuffer;
      const f = ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.setValueAtTime(2800, now);
      f.frequency.exponentialRampToValueAtTime(220, now + 0.32);
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(0.24 * lvl, now);
      ng.gain.exponentialRampToValueAtTime(0.001, now + 0.34);
      n.connect(f);
      f.connect(ng);
      ng.connect(sfxGain);
      n.start(now, Math.random() * 0.8, 0.36);
    }

    [523.25, 659.25, 783.99, 1046.50].forEach((fr, i) => {
      const t = now + 0.025 + i * 0.024;
      const o = ctx.createOscillator();
      const flt = ctx.createBiquadFilter();
      const g = ctx.createGain();
      o.type = 'square';
      o.frequency.setValueAtTime(fr, t);
      flt.type = 'lowpass';
      flt.frequency.setValueAtTime(3600, t);
      flt.frequency.exponentialRampToValueAtTime(1200, t + 0.28);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.095 * lvl, t + 0.009);
      g.gain.exponentialRampToValueAtTime(0.0008, t + 0.30);
      o.connect(flt);
      flt.connect(g);
      g.connect(sfxGain);
      g.connect(delayNode);
      o.start(t);
      o.stop(t + 0.33);
    });
  }

  function playCombo() {
    const lvl = canPlay('powerup');
    if (!lvl) return;
    const now = ctx.currentTime;
    [523.25, 659.25, 783.99, 987.77, 1046.50, 1318.51].forEach((fr, i) => {
      const t = now + i * 0.042;
      const o = ctx.createOscillator();
      const flt = ctx.createBiquadFilter();
      const g = ctx.createGain();
      o.type = 'square';
      o.frequency.setValueAtTime(fr, t);
      flt.type = 'lowpass';
      flt.frequency.value = 3000;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.10 * lvl, t + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0008, t + 0.32);
      o.connect(flt);
      flt.connect(g);
      g.connect(sfxGain);
      g.connect(delayNode);
      o.start(t);
      o.stop(t + 0.35);
    });
  }

  function playPoliceHit() {
    const lvl = canPlay('policeHit');
    if (!lvl) return;
    const now = ctx.currentTime;

    const sub = ctx.createOscillator();
    const subG = ctx.createGain();
    sub.type = 'triangle';
    sub.frequency.setValueAtTime(180, now);
    sub.frequency.exponentialRampToValueAtTime(40, now + 0.25);
    subG.gain.setValueAtTime(0.32 * lvl, now);
    subG.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
    sub.connect(subG);
    subG.connect(sfxGain);
    sub.start(now);
    sub.stop(now + 0.30);

    const filt = ctx.createBiquadFilter();
    filt.type = 'lowpass';
    filt.frequency.setValueAtTime(1400, now);
    filt.frequency.exponentialRampToValueAtTime(180, now + 0.28);
    filt.Q.value = 3.5;
    const bg = ctx.createGain();
    bg.gain.setValueAtTime(0.16 * lvl, now);
    bg.gain.exponentialRampToValueAtTime(0.001, now + 0.30);
    [155.56, 164.81].forEach(f => {
      const o = ctx.createOscillator();
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(f, now);
      o.frequency.linearRampToValueAtTime(f * 0.65, now + 0.28);
      o.connect(filt);
      o.start(now);
      o.stop(now + 0.31);
    });
    filt.connect(bg);
    bg.connect(sfxGain);

    if (noiseBuffer) {
      const n = ctx.createBufferSource();
      n.buffer = noiseBuffer;
      const nf = ctx.createBiquadFilter();
      nf.type = 'bandpass';
      nf.frequency.value = 650;
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(0.2 * lvl, now);
      ng.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
      n.connect(nf);
      nf.connect(ng);
      ng.connect(sfxGain);
      n.start(now, Math.random(), 0.13);
    }
  }

  function playShieldBlock() {
    const lvl = canPlay('shieldBlock');
    if (!lvl) return;
    const now = ctx.currentTime;
    [523.25, 783.99, 1174.66].forEach((f, i) => {
      const t = now + i * 0.018;
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = 'triangle';
      o.frequency.setValueAtTime(f, t);
      o.frequency.exponentialRampToValueAtTime(f * 1.28, t + 0.18);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.13 * lvl, t + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0008, t + 0.24);
      o.connect(g);
      g.connect(sfxGain);
      g.connect(delayNode);
      o.start(t);
      o.stop(t + 0.26);
    });
  }

  function playPowerup(kind) {
    const isBomb = kind === 'bomba';
    const lvl = canPlay(isBomb ? 'bomba' : 'powerup');
    if (!lvl) return;
    const now = ctx.currentTime;

    if (isBomb) {
      const boom = ctx.createOscillator();
      const boomG = ctx.createGain();
      boom.type = 'sine';
      boom.frequency.setValueAtTime(140, now);
      boom.frequency.exponentialRampToValueAtTime(24, now + 0.58);
      boomG.gain.setValueAtTime(0.0001, now);
      boomG.gain.linearRampToValueAtTime(0.42 * lvl, now + 0.01);
      boomG.gain.exponentialRampToValueAtTime(0.001, now + 0.65);
      boom.connect(boomG);
      boomG.connect(sfxGain);
      boom.start(now);
      boom.stop(now + 0.68);

      if (noiseBuffer) {
        const n = ctx.createBufferSource();
        n.buffer = noiseBuffer;
        const f = ctx.createBiquadFilter();
        f.type = 'lowpass';
        f.frequency.setValueAtTime(2600, now);
        f.frequency.exponentialRampToValueAtTime(140, now + 0.62);
        const ng = ctx.createGain();
        ng.gain.setValueAtTime(0.32 * lvl, now);
        ng.gain.exponentialRampToValueAtTime(0.001, now + 0.64);
        n.connect(f);
        f.connect(ng);
        ng.connect(sfxGain);
        n.start(now, Math.random() * 0.5, 0.68);
      }

      [523.25, 659.25, 783.99, 1046.50, 1318.51].forEach((fr, i) => {
        const t = now + 0.06 + i * 0.035;
        const o = ctx.createOscillator();
        const flt = ctx.createBiquadFilter();
        const g = ctx.createGain();
        o.type = 'square';
        o.frequency.setValueAtTime(fr, t);
        flt.type = 'lowpass';
        flt.frequency.value = 2800;
        g.gain.setValueAtTime(0.0001, t);
        g.gain.linearRampToValueAtTime(0.095 * lvl, t + 0.01);
        g.gain.exponentialRampToValueAtTime(0.0008, t + 0.40);
        o.connect(flt);
        flt.connect(g);
        g.connect(sfxGain);
        g.connect(delayNode);
        o.start(t);
        o.stop(t + 0.43);
      });
      return;
    }

    if (kind === 'slowmode') {
      [783.99, 659.25, 523.25, 392.00].forEach((fr, i) => {
        const t = now + i * 0.065;
        const o = ctx.createOscillator();
        const f = ctx.createBiquadFilter();
        const g = ctx.createGain();
        o.type = 'triangle';
        o.frequency.setValueAtTime(fr, t);
        o.frequency.exponentialRampToValueAtTime(fr * 0.68, t + 0.42);
        f.type = 'lowpass';
        f.frequency.setValueAtTime(2200, t);
        f.frequency.exponentialRampToValueAtTime(340, t + 0.42);
        g.gain.setValueAtTime(0.0001, t);
        g.gain.linearRampToValueAtTime(0.15 * lvl, t + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0008, t + 0.48);
        o.connect(f);
        f.connect(g);
        g.connect(sfxGain);
        g.connect(delayNode);
        o.start(t);
        o.stop(t + 0.50);
      });
      return;
    }

    const seq = kind === 'vida'
      ? [523.25, 659.25, 783.99, 1046.50, 1318.51]
      : kind === 'escudo'
      ? [440.00, 587.33, 783.99, 987.77, 1174.66]
      : [392.00, 523.25, 659.25, 880.00, 1174.66];

    seq.forEach((fr, i) => {
      const t = now + i * 0.04;
      const o = ctx.createOscillator();
      const flt = ctx.createBiquadFilter();
      const g = ctx.createGain();
      o.type = kind === 'escudo' ? 'triangle' : 'square';
      o.frequency.setValueAtTime(kind === 'iman' ? fr * 0.88 : fr, t);
      o.frequency.exponentialRampToValueAtTime(fr * 1.02, t + 0.14);
      flt.type = 'lowpass';
      flt.frequency.setValueAtTime(3400, t);
      flt.frequency.exponentialRampToValueAtTime(1100, t + 0.3);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.105 * lvl, t + 0.009);
      g.gain.exponentialRampToValueAtTime(0.0008, t + 0.32);
      o.connect(flt);
      flt.connect(g);
      g.connect(sfxGain);
      g.connect(delayNode);
      o.start(t);
      o.stop(t + 0.35);
    });
  }

  function playLetterChange(charCode) {
    const lvl = canPlay('letters');
    if (!lvl) return;
    const now = ctx.currentTime;
    const idx = clamp((charCode || 65) - 65, 0, 25);
    const freq = WIG_SCALE[idx % WIG_SCALE.length] * (idx >= 16 ? 1.25 : idx >= 8 ? 1.0 : 0.75);
    const o = ctx.createOscillator();
    const f = ctx.createBiquadFilter();
    const g = ctx.createGain();
    o.type = 'square';
    o.frequency.setValueAtTime(freq, now);
    o.frequency.exponentialRampToValueAtTime(freq * 1.08, now + 0.04);
    f.type = 'lowpass';
    f.frequency.value = 2200;
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.095 * lvl, now + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0008, now + 0.068);
    o.connect(f);
    f.connect(g);
    g.connect(sfxGain);
    o.start(now);
    o.stop(now + 0.075);
  }

  function playLetterLock(isFinal) {
    const lvl = canPlay('letters');
    if (!lvl) return;
    const now = ctx.currentTime;
    const notes = isFinal ? [523.25, 659.25, 783.99, 1046.50, 1318.51] : [523.25, 783.99];
    notes.forEach((fr, i) => {
      const t = now + i * 0.048;
      const o = ctx.createOscillator();
      const f = ctx.createBiquadFilter();
      const g = ctx.createGain();
      o.type = 'square';
      o.frequency.setValueAtTime(fr, t);
      f.type = 'lowpass';
      f.frequency.value = 2600;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.095 * lvl, t + 0.007);
      g.gain.exponentialRampToValueAtTime(0.0008, t + (isFinal ? 0.34 : 0.14));
      o.connect(f);
      f.connect(g);
      g.connect(sfxGain);
      g.connect(delayNode);
      o.start(t);
      o.stop(t + 0.36);
    });
  }

  function playGameOver() {
    const lvl = canPlay('gameOver');
    if (!lvl) return;
    const now = ctx.currentTime;
    [523.25, 493.88, 440.00, 392.00, 261.63].forEach((f, idx) => {
      const t = now + idx * 0.11;
      const o = ctx.createOscillator();
      const flt = ctx.createBiquadFilter();
      const g = ctx.createGain();
      o.type = 'square';
      o.frequency.setValueAtTime(f, t);
      o.frequency.exponentialRampToValueAtTime(f * 0.93, t + 0.28);
      flt.type = 'lowpass';
      flt.frequency.setValueAtTime(2000, t);
      flt.frequency.exponentialRampToValueAtTime(600, t + 0.32);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.11 * lvl, t + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0008, t + (idx === 4 ? 0.50 : 0.25));
      o.connect(flt);
      flt.connect(g);
      g.connect(sfxGain);
      g.connect(delayNode);
      o.start(t);
      o.stop(t + 0.54);
    });
  }

  return {
    get ctx() { return ctx; },
    get unlocked() { return unlocked; },
    applyVolumes,
    setSpeed,
    setAmbientMood,
    playGameStart,
    playJump,
    playWigPop,
    playBlast,
    playCombo,
    playPoliceHit,
    playShieldBlock,
    playPowerup,
    playLetterChange,
    playLetterLock,
    playGameOver
  };
}
