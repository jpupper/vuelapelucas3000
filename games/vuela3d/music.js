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

  function duckMusic(amount = 0.25, holdSec = 0.7, releaseSec = 0.5) {
    if (!ctx || !musicGain) return;
    const now = ctx.currentTime;
    const base = clamp(cfg.musicVolume ?? 0.68, 0, 1.5) * (menuMode ? 0.72 : 1.0);
    musicGain.gain.cancelScheduledValues(now);
    musicGain.gain.setValueAtTime(musicGain.gain.value, now);
    musicGain.gain.linearRampToValueAtTime(base * amount, now + 0.04);
    musicGain.gain.setValueAtTime(base * amount, now + holdSec);
    musicGain.gain.linearRampToValueAtTime(base, now + holdSec + releaseSec);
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

    // 1) "BOING-POP!" elástico tipo cartoon/arcade cuando sale volando la peluca
    const boing = ctx.createOscillator();
    const boingG = ctx.createGain();
    boing.type = 'sine';
    boing.frequency.setValueAtTime(240, now);
    boing.frequency.exponentialRampToValueAtTime(720, now + 0.055);
    boing.frequency.exponentialRampToValueAtTime(1180, now + 0.115);
    boingG.gain.setValueAtTime(0.0001, now);
    boingG.gain.linearRampToValueAtTime(0.24 * lvl, now + 0.008);
    boingG.gain.exponentialRampToValueAtTime(0.0008, now + 0.14);
    boing.connect(boingG);
    boingG.connect(sfxGain);
    boing.start(now);
    boing.stop(now + 0.15);

    // 2) Soplido de aire / "fwoosh" de la peluca saliendo disparada
    if (noiseBuffer) {
      const n = ctx.createBufferSource();
      n.buffer = noiseBuffer;
      const f = ctx.createBiquadFilter();
      f.type = 'bandpass';
      f.frequency.setValueAtTime(900, now);
      f.frequency.exponentialRampToValueAtTime(4200, now + 0.09);
      f.Q.value = 1.9;
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(0.0001, now);
      ng.gain.linearRampToValueAtTime(0.09 * lvl, now + 0.014);
      ng.gain.exponentialRampToValueAtTime(0.0008, now + 0.11);
      n.connect(f);
      f.connect(ng);
      ng.connect(sfxGain);
      n.start(now, Math.random(), 0.12);
    }

    // 3) Destello chiptune brillante ascendente (3 notas rápidas según la racha)
    [pitch, pitch * 1.25, pitch * 1.5].forEach((f, idx) => {
      const t = now + 0.018 + idx * 0.028;
      const o = ctx.createOscillator();
      const flt = ctx.createBiquadFilter();
      const g = ctx.createGain();
      o.type = idx === 2 ? 'triangle' : 'square';
      o.frequency.setValueAtTime(f, t);
      o.frequency.exponentialRampToValueAtTime(f * 1.03, t + 0.14);
      flt.type = 'lowpass';
      flt.frequency.setValueAtTime(4200, t);
      flt.frequency.exponentialRampToValueAtTime(1400, t + 0.24);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime((idx === 2 ? 0.14 : 0.11) * lvl, t + 0.006);
      g.gain.exponentialRampToValueAtTime(0.0008, t + (idx === 2 ? 0.28 : 0.18));
      o.connect(flt);
      flt.connect(g);
      g.connect(sfxGain);
      g.connect(delayNode);
      o.start(t);
      o.stop(t + 0.30);
    });
  }

  // Explosión arcade épica al destruir un policía (escudo o peluca x2)
  function playBlast() {
    const lvl = canPlay('bomba');
    if (!lvl) return;
    const now = ctx.currentTime;

    // 1) Golpe sub-grave con patada inicial bien contundente
    const sub = ctx.createOscillator();
    const subG = ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(240, now);
    sub.frequency.exponentialRampToValueAtTime(68, now + 0.08);
    sub.frequency.exponentialRampToValueAtTime(28, now + 0.44);
    subG.gain.setValueAtTime(0.0001, now);
    subG.gain.linearRampToValueAtTime(0.46 * lvl, now + 0.006);
    subG.gain.exponentialRampToValueAtTime(0.001, now + 0.48);
    sub.connect(subG);
    subG.connect(sfxGain);
    sub.start(now);
    sub.stop(now + 0.50);

    // 2) Estallido crujiente de doble capa (cuerpo grave + chispas agudas)
    if (noiseBuffer) {
      const n1 = ctx.createBufferSource();
      n1.buffer = noiseBuffer;
      const f1 = ctx.createBiquadFilter();
      f1.type = 'lowpass';
      f1.frequency.setValueAtTime(3400, now);
      f1.frequency.exponentialRampToValueAtTime(150, now + 0.44);
      f1.Q.value = 1.6;
      const ng1 = ctx.createGain();
      ng1.gain.setValueAtTime(0.32 * lvl, now);
      ng1.gain.exponentialRampToValueAtTime(0.001, now + 0.46);
      n1.connect(f1);
      f1.connect(ng1);
      ng1.connect(sfxGain);
      n1.start(now, Math.random() * 0.6, 0.48);

      const n2 = ctx.createBufferSource();
      n2.buffer = noiseBuffer;
      const f2 = ctx.createBiquadFilter();
      f2.type = 'bandpass';
      f2.frequency.setValueAtTime(2800, now + 0.02);
      f2.frequency.exponentialRampToValueAtTime(900, now + 0.24);
      f2.Q.value = 2.4;
      const ng2 = ctx.createGain();
      ng2.gain.setValueAtTime(0.18 * lvl, now + 0.02);
      ng2.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
      n2.connect(f2);
      f2.connect(ng2);
      ng2.connect(sfxGain);
      n2.start(now + 0.02, Math.random() * 0.6, 0.28);
    }

    // 3) Mini sirena policial que "muere" cayendo al instante del impacto
    const siren = ctx.createOscillator();
    const sirenG = ctx.createGain();
    siren.type = 'sawtooth';
    siren.frequency.setValueAtTime(920, now);
    siren.frequency.exponentialRampToValueAtTime(140, now + 0.16);
    sirenG.gain.setValueAtTime(0.0001, now);
    sirenG.gain.linearRampToValueAtTime(0.11 * lvl, now + 0.008);
    sirenG.gain.exponentialRampToValueAtTime(0.0008, now + 0.17);
    siren.connect(sirenG);
    sirenG.connect(sfxGain);
    siren.start(now);
    siren.stop(now + 0.18);

    // 4) Remate triunfal chiptune (+200!)
    [523.25, 659.25, 783.99, 1046.50, 1318.51].forEach((fr, i) => {
      const t = now + 0.04 + i * 0.028;
      const o = ctx.createOscillator();
      const flt = ctx.createBiquadFilter();
      const g = ctx.createGain();
      o.type = 'square';
      o.frequency.setValueAtTime(fr, t);
      flt.type = 'lowpass';
      flt.frequency.setValueAtTime(4200, t);
      flt.frequency.exponentialRampToValueAtTime(1500, t + 0.30);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.105 * lvl, t + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0008, t + (i === 4 ? 0.42 : 0.24));
      o.connect(flt);
      flt.connect(g);
      g.connect(sfxGain);
      g.connect(delayNode);
      o.start(t);
      o.stop(t + 0.45);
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

  // Game Over expresivo arcade: caída cromática con vibrato, sub dramático y ducking de música
  function playGameOver() {
    const lvl = canPlay('gameOver');
    if (!lvl) return;
    const now = ctx.currentTime;
    duckMusic(0.22, 1.05, 0.6);

    // Impacto inicial + bajada de potencia tipo consola apagándose
    const drop = ctx.createOscillator();
    const dropG = ctx.createGain();
    drop.type = 'sawtooth';
    drop.frequency.setValueAtTime(220, now);
    drop.frequency.exponentialRampToValueAtTime(48, now + 0.36);
    const dropF = ctx.createBiquadFilter();
    dropF.type = 'lowpass';
    dropF.frequency.setValueAtTime(1100, now);
    dropF.frequency.exponentialRampToValueAtTime(140, now + 0.38);
    dropG.gain.setValueAtTime(0.22 * lvl, now);
    dropG.gain.exponentialRampToValueAtTime(0.001, now + 0.40);
    drop.connect(dropF);
    dropF.connect(dropG);
    dropG.connect(sfxGain);
    drop.start(now);
    drop.stop(now + 0.42);

    // Frase arcade descendente clásica con nota final larga y caída de tono (wah-wah-waaaah)
    const phrase = [
      { f: 523.25, t: 0.08, d: 0.16, bend: 0.98 },
      { f: 493.88, t: 0.24, d: 0.16, bend: 0.98 },
      { f: 466.16, t: 0.40, d: 0.16, bend: 0.97 },
      { f: 440.00, t: 0.56, d: 0.20, bend: 0.96 },
      { f: 392.00, t: 0.78, d: 0.68, bend: 0.78 }
    ];
    phrase.forEach(({ f, t: off, d, bend }, i) => {
      const t = now + off;
      const o1 = ctx.createOscillator();
      const o2 = ctx.createOscillator();
      const flt = ctx.createBiquadFilter();
      const g = ctx.createGain();
      o1.type = 'square';
      o2.type = 'triangle';
      o1.frequency.setValueAtTime(f, t);
      o1.frequency.exponentialRampToValueAtTime(f * bend, t + d);
      o2.frequency.setValueAtTime(f * 0.5, t);
      o2.frequency.exponentialRampToValueAtTime(f * 0.5 * bend, t + d);

      // Vibrato en la nota final larga
      if (i === phrase.length - 1) {
        const lfo = ctx.createOscillator();
        const lfoG = ctx.createGain();
        lfo.frequency.value = 6.2;
        lfoG.gain.value = 9;
        lfo.connect(lfoG);
        lfoG.connect(o1.frequency);
        lfo.start(t);
        lfo.stop(t + d + 0.05);
      }

      flt.type = 'lowpass';
      flt.frequency.setValueAtTime(2400, t);
      flt.frequency.exponentialRampToValueAtTime(520, t + d);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.14 * lvl, t + 0.015);
      g.gain.setValueAtTime(0.11 * lvl, t + d * 0.55);
      g.gain.exponentialRampToValueAtTime(0.0008, t + d + 0.06);

      o1.connect(flt);
      o2.connect(flt);
      flt.connect(g);
      g.connect(sfxGain);
      g.connect(delayNode);
      o1.start(t);
      o2.start(t);
      o1.stop(t + d + 0.08);
      o2.stop(t + d + 0.08);
    });
  }

  // Fanfarria triunfal de victoria al entrar al Ranking / Top 10 / Victoria
  function playRankingVictory() {
    const lvl = canPlay('gameStart');
    if (!lvl) return;
    const now = ctx.currentTime;
    duckMusic(0.32, 1.15, 0.55);

    // Melodía triunfal estilo podio arcade: ta-ta-ta-TAAA · ta-TAAAAAA!
    const melody = [
      { f: 523.25, t: 0.00, d: 0.11 }, // C5
      { f: 659.25, t: 0.10, d: 0.11 }, // E5
      { f: 783.99, t: 0.20, d: 0.11 }, // G5
      { f: 1046.50, t: 0.31, d: 0.24 }, // C6
      { f: 783.99, t: 0.56, d: 0.12 }, // G5
      { f: 1046.50, t: 0.69, d: 0.65 }  // C6 final brillante
    ];
    melody.forEach(({ f, t: off, d }, i) => {
      const t = now + off;
      const o1 = ctx.createOscillator();
      const o2 = ctx.createOscillator();
      const flt = ctx.createBiquadFilter();
      const g = ctx.createGain();
      o1.type = 'square';
      o2.type = 'sawtooth';
      o1.frequency.setValueAtTime(f, t);
      o2.frequency.setValueAtTime(f * 0.5, t);
      o2.detune.setValueAtTime(4, t);
      flt.type = 'lowpass';
      flt.frequency.setValueAtTime(1600, t);
      flt.frequency.exponentialRampToValueAtTime(4600, t + 0.035);
      flt.frequency.exponentialRampToValueAtTime(2200, t + d);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime((i === melody.length - 1 ? 0.15 : 0.12) * lvl, t + 0.01);
      g.gain.setValueAtTime(0.11 * lvl, t + d * 0.65);
      g.gain.exponentialRampToValueAtTime(0.0008, t + d + 0.08);
      o1.connect(flt);
      o2.connect(flt);
      flt.connect(g);
      g.connect(sfxGain);
      g.connect(delayNode);
      o1.start(t);
      o2.start(t);
      o1.stop(t + d + 0.10);
      o2.stop(t + d + 0.10);
    });

    // Acorde de celebración brillante sobre el remate final (C6 + E6 + G6)
    [1046.50, 1318.51, 1567.98].forEach((f, idx) => {
      const t = now + 0.69 + idx * 0.025;
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = 'triangle';
      o.frequency.setValueAtTime(f, t);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.095 * lvl, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0008, t + 0.72);
      o.connect(g);
      g.connect(sfxGain);
      g.connect(delayNode);
      o.start(t);
      o.stop(t + 0.75);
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
    playGameOver,
    playRankingVictory
  };
}
