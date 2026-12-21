// Motor de audio procedural Funk-Cumbia alegre para VUELA 3000 3D (Web Audio API).
// 4 pistas mezclables: guitarra a contratiempo (pad), bajo funk (bass),
// acordeón y bronces (chiptune) y percusión + güiro (bells), más SFX dinámicos.

const CHORDS = [
  // C6/9 · Am7 · Fmaj7 · G9 (alegre, bailable y con groove funk-cumbia)
  { root: 65.41, fifth: 98.00, oct: 130.81, pass: 110.00, guitar: [261.63, 329.63, 392.00, 440.00], brass: [523.25, 659.25, 783.99] },
  { root: 55.00, fifth: 82.41, oct: 110.00, pass: 98.00,  guitar: [220.00, 261.63, 329.63, 392.00], brass: [440.00, 523.25, 659.25] },
  { root: 87.31, fifth: 130.81, oct: 174.61, pass: 146.83, guitar: [261.63, 329.63, 349.23, 440.00], brass: [523.25, 659.25, 698.46] },
  { root: 98.00, fifth: 146.83, oct: 196.00, pass: 164.81, guitar: [246.94, 293.66, 349.23, 440.00], brass: [493.88, 587.33, 783.99] }
];

// Escala alegre en Do Mayor / pentatónica para rachas de pelucas
const WIG_SCALE = [523.25, 587.33, 659.25, 783.99, 880.00, 1046.50, 1174.66, 1318.51];

// Dos secciones (A: acordeón cumbiero saltarín, B: respuesta sincopada y trinos)
const LEAD_A = [
  [523.25, 0, 659.25, 783.99, 0, 880.00, 783.99, 0, 659.25, 0, 783.99, 659.25, 587.33, 0, 523.25, 0],
  [440.00, 0, 523.25, 659.25, 0, 783.99, 659.25, 0, 523.25, 587.33, 659.25, 0, 523.25, 0, 440.00, 0],
  [698.46, 0, 659.25, 587.33, 0, 523.25, 587.33, 659.25, 0, 698.46, 880.00, 0, 783.99, 0, 659.25, 0],
  [783.99, 0, 880.00, 783.99, 659.25, 0, 587.33, 0, 659.25, 783.99, 0, 987.77, 880.00, 783.99, 659.25, 0]
];

const LEAD_B = [
  [1046.50, 0, 880.00, 783.99, 0, 659.25, 783.99, 0, 880.00, 0, 1046.50, 0, 880.00, 783.99, 659.25, 0],
  [880.00, 0, 783.99, 659.25, 0, 523.25, 659.25, 783.99, 0, 880.00, 0, 783.99, 659.25, 0, 523.25, 0],
  [880.00, 0, 1046.50, 880.00, 0, 698.46, 783.99, 880.00, 0, 1046.50, 1174.66, 0, 1046.50, 880.00, 783.99, 0],
  [987.77, 0, 1174.66, 987.77, 880.00, 0, 783.99, 0, 880.00, 987.77, 1174.66, 0, 1046.50, 0, 783.99, 0]
];

// Bajo tumbao cumbiero + síncopa slap-funk: r=raíz, 5=quinta, 8=octava, p=paso, g=ghost
const BASS_PATTERN = ['r', 0, 0, 'g', 0, 0, '5', 0, 'r', 0, '8', 0, '5', 0, 'p', 'g'];

// Guitarra a contratiempo (skank cumbiero + rasgueo funk muted)
// 2 = acorde abierto wah, 1 = rasgueo fantasma corto
const GUITAR_PATTERN = [0, 1, 2, 0, 0, 1, 2, 1, 0, 1, 2, 0, 0, 1, 2, 1];

// Güiro cumbiero: 2 = raspado largo, 1 = raspado corto doble
const GUIRO_PATTERN = [2, 0, 1, 1, 2, 0, 1, 1, 2, 0, 1, 1, 2, 0, 1, 1];

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

export function createAudio(cfg) {
  let ctx = null;
  let masterGain = null, compressor = null, sfxGain = null, musicGain = null, musicFilter = null;
  let guitarBus = null, bassBus = null, leadBus = null, percBus = null;
  let delayNode = null, delayWet = null;
  let noiseBuffer = null;

  let unlocked = false;
  let scheduler = null;
  let nextStepTime = 0;
  let step = 0;
  let bar = 0;
  let speed = 1;
  let slowMode = false;
  let menuMode = true;

  let wigStreak = 0;
  let lastWigMs = 0;
  let lastWigSfxMs = 0;

  function sfxLevel(name) {
    const val = cfg.sfx?.[name];
    return clamp(val ?? 0.85, 0, 1.5);
  }

  function ensureContext() {
    if (ctx) return ctx;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;

    ctx = new AC();

    compressor = ctx.createDynamicsCompressor();
    compressor.threshold.value = -14;
    compressor.knee.value = 18;
    compressor.ratio.value = 5;
    compressor.attack.value = 0.005;
    compressor.release.value = 0.18;

    masterGain = ctx.createGain();
    sfxGain = ctx.createGain();
    musicGain = ctx.createGain();

    guitarBus = ctx.createGain();
    bassBus = ctx.createGain();
    leadBus = ctx.createGain();
    percBus = ctx.createGain();

    musicFilter = ctx.createBiquadFilter();
    musicFilter.type = 'lowpass';
    musicFilter.frequency.value = 2600;
    musicFilter.Q.value = 0.7;

    // Eco dub-cumbia sutil en estéreo / cinta
    delayNode = ctx.createDelay(1.0);
    delayNode.delayTime.value = 0.28;
    const delayFeedback = ctx.createGain();
    delayFeedback.gain.value = 0.22;
    delayWet = ctx.createGain();
    delayWet.gain.value = 0.18;
    const delayFilter = ctx.createBiquadFilter();
    delayFilter.type = 'bandpass';
    delayFilter.frequency.value = 1350;
    delayFilter.Q.value = 0.7;

    delayNode.connect(delayFilter);
    delayFilter.connect(delayFeedback);
    delayFeedback.connect(delayNode);
    delayFilter.connect(delayWet);
    delayWet.connect(masterGain);

    guitarBus.connect(musicFilter);
    bassBus.connect(musicFilter);
    leadBus.connect(musicFilter);
    percBus.connect(musicFilter);

    musicFilter.connect(musicGain);
    musicGain.connect(masterGain);

    sfxGain.connect(masterGain);
    masterGain.connect(compressor);
    compressor.connect(ctx.destination);

    // Buffer de ruido blanco reutilizable para güiro, snare, hi-hats y explosiones
    const len = ctx.sampleRate * 2;
    noiseBuffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;

    applyVolumes();
    return ctx;
  }

  function applyVolumes() {
    if (!ctx) return;
    const now = ctx.currentTime;
    const master = cfg.enabled === false ? 0 : clamp(cfg.masterVolume ?? 0.78, 0, 1);
    const sfx = clamp(cfg.sfxVolume ?? 0.85, 0, 1.5);
    const music = clamp(cfg.musicVolume ?? 0.58, 0, 1.5);
    const t = cfg.tracks || {};

    masterGain.gain.setTargetAtTime(master, now, 0.035);
    sfxGain.gain.setTargetAtTime(sfx, now, 0.035);
    musicGain.gain.setTargetAtTime(music * (menuMode ? 0.8 : 1.0), now, 0.06);

    guitarBus.gain.setTargetAtTime(Math.max(0, t.pad ?? 0.9), now, 0.05);
    bassBus.gain.setTargetAtTime(Math.max(0, t.bass ?? 1.0), now, 0.05);
    leadBus.gain.setTargetAtTime(Math.max(0, t.chiptune ?? 0.88), now, 0.05);
    percBus.gain.setTargetAtTime(Math.max(0, t.bells ?? 0.95), now, 0.05);
  }

  function setSpeed(nextSpeed) {
    speed = clamp(Number(nextSpeed) || 1, 0.5, 2.6);
  }

  function setAmbientMood(isSlow, isMenu) {
    slowMode = Boolean(isSlow);
    menuMode = Boolean(isMenu);
    if (!ctx || !musicFilter) return;
    applyVolumes();
    const now = ctx.currentTime;
    const cutoff = slowMode ? 520 : menuMode ? 1750 : 6200;
    musicFilter.frequency.setTargetAtTime(cutoff, now, 0.16);
    if (delayWet) delayWet.gain.setTargetAtTime(slowMode ? 0.34 : 0.16, now, 0.18);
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

  // ==========================================================================
  // INSTRUMENTOS DE LA BANDA FUNK-CUMBIA
  // ==========================================================================

  function playGuitarSkank(t, chord, accent) {
    if ((cfg.tracks?.pad ?? 0) <= 0.001) return;
    const filt = ctx.createBiquadFilter();
    filt.type = 'bandpass';
    filt.Q.value = accent === 2 ? 2.4 : 3.6;
    const peakFreq = accent === 2 ? 2550 : 1650;
    filt.frequency.setValueAtTime(640, t);
    filt.frequency.exponentialRampToValueAtTime(peakFreq, t + 0.018);
    filt.frequency.exponentialRampToValueAtTime(820, t + (accent === 2 ? 0.11 : 0.045));

    const env = ctx.createGain();
    const peak = accent === 2 ? 0.075 : 0.032;
    const dur = accent === 2 ? 0.125 : 0.048;
    env.gain.setValueAtTime(0.0001, t);
    env.gain.linearRampToValueAtTime(peak, t + 0.006);
    env.gain.exponentialRampToValueAtTime(0.0008, t + dur);

    filt.connect(env);
    env.connect(guitarBus);
    if (accent === 2) env.connect(delayNode);

    const notes = accent === 2 ? chord.guitar : chord.guitar.slice(1, 3);
    notes.forEach((f, idx) => {
      const o = ctx.createOscillator();
      o.type = idx % 2 === 0 ? 'sawtooth' : 'triangle';
      o.frequency.setValueAtTime(f * (1 + (idx - 1.5) * 0.0012), t);
      o.connect(filt);
      o.start(t + idx * 0.003);
      o.stop(t + dur + 0.02);
    });
  }

  function playFunkBass(t, freq, kind) {
    if ((cfg.tracks?.bass ?? 0) <= 0.001) return;
    const ghost = kind === 'g';
    const slap = kind === '8' || kind === 'p';
    const dur = ghost ? 0.055 : slap ? 0.15 : 0.21;

    const sub = ctx.createOscillator();
    const body = ctx.createOscillator();
    const filt = ctx.createBiquadFilter();
    const env = ctx.createGain();

    sub.type = 'sine';
    sub.frequency.setValueAtTime(freq, t);
    body.type = 'sawtooth';
    body.frequency.setValueAtTime(freq * (slap ? 2 : 1), t);

    filt.type = 'lowpass';
    filt.Q.value = slap ? 4.2 : 1.8;
    filt.frequency.setValueAtTime(slap ? 1550 : ghost ? 520 : 880, t);
    filt.frequency.exponentialRampToValueAtTime(210, t + dur);

    const subG = ctx.createGain();
    subG.gain.value = ghost ? 0.35 : 0.85;
    const bodyG = ctx.createGain();
    bodyG.gain.value = slap ? 0.55 : ghost ? 0.25 : 0.42;

    const peak = ghost ? 0.08 : slap ? 0.17 : 0.20;
    env.gain.setValueAtTime(0.0001, t);
    env.gain.linearRampToValueAtTime(peak, t + 0.007);
    env.gain.exponentialRampToValueAtTime(0.0008, t + dur);

    sub.connect(subG);
    body.connect(bodyG);
    subG.connect(filt);
    bodyG.connect(filt);
    filt.connect(env);
    env.connect(bassBus);

    sub.start(t);
    body.start(t);
    sub.stop(t + dur + 0.02);
    body.stop(t + dur + 0.02);
  }

  function playAccordionNote(t, freq, dur) {
    if ((cfg.tracks?.chiptune ?? 0) <= 0.001) return;
    const filt = ctx.createBiquadFilter();
    filt.type = 'lowpass';
    filt.frequency.setValueAtTime(2400, t);
    filt.frequency.exponentialRampToValueAtTime(1450, t + dur);
    filt.Q.value = 1.6;

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, t);
    env.gain.linearRampToValueAtTime(0.082, t + 0.012);
    env.gain.setValueAtTime(0.068, t + dur * 0.55);
    env.gain.exponentialRampToValueAtTime(0.0008, t + dur);

    filt.connect(env);
    env.connect(leadBus);
    env.connect(delayNode);

    // Dos lengüetas desafinadas estilo acordeón cumbiero
    [-6, 6].forEach(cents => {
      const o = ctx.createOscillator();
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(freq, t);
      o.detune.setValueAtTime(cents, t);
      o.connect(filt);
      o.start(t);
      o.stop(t + dur + 0.02);
    });
  }

  function playBrassStab(t, notes, dur = 0.14) {
    if ((cfg.tracks?.chiptune ?? 0) <= 0.001) return;
    const filt = ctx.createBiquadFilter();
    filt.type = 'lowpass';
    filt.frequency.setValueAtTime(520, t);
    filt.frequency.exponentialRampToValueAtTime(3200, t + 0.025);
    filt.frequency.exponentialRampToValueAtTime(1100, t + dur);
    filt.Q.value = 1.4;

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, t);
    env.gain.linearRampToValueAtTime(0.068, t + 0.015);
    env.gain.exponentialRampToValueAtTime(0.0008, t + dur);

    filt.connect(env);
    env.connect(leadBus);
    env.connect(delayNode);

    notes.forEach((f, i) => {
      const o = ctx.createOscillator();
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(f, t);
      o.detune.setValueAtTime((i - 1) * 5, t);
      o.connect(filt);
      o.start(t);
      o.stop(t + dur + 0.02);
    });
  }

  function playKick(t, accent = 1) {
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(148, t);
    o.frequency.exponentialRampToValueAtTime(46, t + 0.095);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.24 * accent, t + 0.004);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
    o.connect(g);
    g.connect(percBus);
    o.start(t);
    o.stop(t + 0.15);
  }

  function playSnare(t, accent = 1) {
    if (noiseBuffer) {
      const n = ctx.createBufferSource();
      n.buffer = noiseBuffer;
      const f = ctx.createBiquadFilter();
      f.type = 'bandpass';
      f.frequency.setValueAtTime(1950, t);
      f.Q.value = 1.1;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.11 * accent, t + 0.003);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.095);
      n.connect(f);
      f.connect(g);
      g.connect(percBus);
      n.start(t, Math.random(), 0.11);
    }
    const tone = ctx.createOscillator();
    const tg = ctx.createGain();
    tone.type = 'triangle';
    tone.frequency.setValueAtTime(220, t);
    tone.frequency.exponentialRampToValueAtTime(125, t + 0.055);
    tg.gain.setValueAtTime(0.09 * accent, t);
    tg.gain.exponentialRampToValueAtTime(0.001, t + 0.065);
    tone.connect(tg);
    tg.connect(percBus);
    tone.start(t);
    tone.stop(t + 0.07);
  }

  function playGuiro(t, kind) {
    if (!noiseBuffer) return;
    const isLong = kind === 2;
    const dur = isLong ? 0.095 : 0.042;
    const n = ctx.createBufferSource();
    n.buffer = noiseBuffer;

    const f = ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.setValueAtTime(isLong ? 3400 : 4600, t);
    f.frequency.linearRampToValueAtTime(isLong ? 5200 : 3900, t + dur);
    f.Q.value = 4.5;

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(isLong ? 0.062 : 0.048, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0008, t + dur);

    n.connect(f);
    f.connect(g);
    g.connect(percBus);
    n.start(t, Math.random() * 1.2, dur + 0.01);
  }

  function playConga(t, high) {
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = 'triangle';
    const startF = high ? 370 : 255;
    o.frequency.setValueAtTime(startF, t);
    o.frequency.exponentialRampToValueAtTime(startF * 0.72, t + 0.08);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.11, t + 0.005);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.11);
    o.connect(g);
    g.connect(percBus);
    o.start(t);
    o.stop(t + 0.12);
  }

  function playCowbell(t) {
    const g = ctx.createGain();
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = 1200;
    f.Q.value = 2.6;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.055, t + 0.003);
    g.gain.exponentialRampToValueAtTime(0.0008, t + 0.075);
    f.connect(g);
    g.connect(percBus);
    [560, 845].forEach(freq => {
      const o = ctx.createOscillator();
      o.type = 'square';
      o.frequency.setValueAtTime(freq, t);
      o.connect(f);
      o.start(t);
      o.stop(t + 0.08);
    });
  }

  // ==========================================================================
  // SECUENCIADOR CON LOOKAHEAD PRECISO
  // ==========================================================================

  function stepDuration() {
    // 106 BPM base -> hasta ~128 BPM con el puntaje, 74 BPM en cámara lenta
    const bpm = slowMode ? 74 : menuMode ? 100 : 106 + (speed - 1) * 15;
    return 60 / bpm / 4; // semicorchea
  }

  function scheduleStep(idx, t) {
    if (cfg.enabled === false || (cfg.musicVolume ?? 0) <= 0.001) return;
    const chord = CHORDS[bar % CHORDS.length];
    const sectionB = Math.floor(bar / 4) % 2 === 1;
    const dur = stepDuration();

    // 1) Guitarra a contratiempo (wah funk-cumbia)
    const gHit = GUITAR_PATTERN[idx];
    if (gHit && (!menuMode || gHit === 2)) {
      playGuitarSkank(t, chord, gHit);
    }

    // 2) Bajo funk-cumbia (tumbao + slap)
    const bHit = BASS_PATTERN[idx];
    if (bHit) {
      const freq = bHit === 'r' ? chord.root
        : bHit === '5' ? chord.fifth
        : bHit === '8' ? chord.oct
        : bHit === 'p' ? chord.pass
        : chord.root * 2;
      playFunkBass(t, freq, bHit);
    }

    // 3) Acordeón + bronces
    const leadBar = (sectionB ? LEAD_B : LEAD_A)[bar % 4];
    const note = leadBar[idx];
    if (note && (!menuMode || idx % 2 === 0)) {
      playAccordionNote(t, note, dur * (idx % 4 === 0 ? 1.8 : 1.25));
    }
    if (!menuMode && (idx === 0 || idx === 10 || (bar % 4 === 3 && idx === 14))) {
      playBrassStab(t, chord.brass, idx === 14 ? 0.18 : 0.12);
    }

    // 4) Percusión + güiro
    if ((cfg.tracks?.bells ?? 0) > 0.001) {
      const guiro = GUIRO_PATTERN[idx];
      if (guiro) playGuiro(t, guiro);

      if (idx === 0 || idx === 4 || idx === 8 || idx === 12) {
        playKick(t, menuMode ? 0.65 : 1.0);
      } else if (!menuMode && bar % 2 === 1 && idx === 14) {
        playKick(t, 0.72);
      }

      if (!menuMode && (idx === 4 || idx === 12)) {
        playSnare(t, 0.95);
      } else if (!menuMode && bar % 4 === 3 && (idx === 13 || idx === 15)) {
        playSnare(t, 0.65);
      }

      if (idx === 6 || idx === 14) playConga(t, true);
      else if (idx === 10 || idx === 15) playConga(t, false);

      if (!menuMode && speed > 1.2 && (idx === 0 || idx === 6 || idx === 12)) {
        playCowbell(t);
      }
    }
  }

  function tickScheduler() {
    if (!ctx || ctx.state !== 'running') return;
    const lookahead = 0.11;
    if (nextStepTime < ctx.currentTime - 0.15) nextStepTime = ctx.currentTime + 0.02;
    while (nextStepTime < ctx.currentTime + lookahead) {
      const swing = (step % 2 === 1) ? stepDuration() * 0.08 : 0;
      scheduleStep(step, nextStepTime + swing);
      nextStepTime += stepDuration();
      step = (step + 1) % 16;
      if (step === 0) bar = (bar + 1) % 8;
    }
  }

  function startMusic() {
    if (scheduler || !ctx) return;
    nextStepTime = ctx.currentTime + 0.04;
    scheduler = setInterval(tickScheduler, 25);
  }

  // Desbloqueo automático al primer gesto del usuario
  function unlock() {
    ensureContext();
    if (!ctx) return;
    if (ctx.state === 'suspended') {
      ctx.resume().then(() => {
        unlocked = true;
        startMusic();
      }).catch(() => {});
    } else {
      unlocked = true;
      startMusic();
    }
  }
  ['pointerdown', 'keydown', 'touchstart'].forEach(ev => {
    window.addEventListener(ev, unlock, { passive: true, capture: true });
  });

  // ==========================================================================
  // EFECTOS DE SONIDO REDISEÑADOS (DINÁMICOS, PUNCHY Y MUSICALES)
  // ==========================================================================

  function playGameStart() {
    const lvl = canPlay('gameStart');
    if (!lvl) return;
    const now = ctx.currentTime;
    // Fanfarria funky-cumbia ascendente con bronces + güiro de arranque
    const notes = [523.25, 659.25, 783.99, 1046.50, 1318.51];
    notes.forEach((f, i) => {
      const t = now + i * 0.055;
      const o1 = ctx.createOscillator();
      const o2 = ctx.createOscillator();
      const filt = ctx.createBiquadFilter();
      const g = ctx.createGain();
      o1.type = 'sawtooth';
      o2.type = 'triangle';
      o1.frequency.setValueAtTime(f, t);
      o2.frequency.setValueAtTime(f * 0.5, t);
      filt.type = 'lowpass';
      filt.frequency.setValueAtTime(900, t);
      filt.frequency.exponentialRampToValueAtTime(3600, t + 0.03);
      filt.frequency.exponentialRampToValueAtTime(1400, t + 0.32);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.15 * lvl, t + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0008, t + (i === notes.length - 1 ? 0.45 : 0.2));
      o1.connect(filt);
      o2.connect(filt);
      filt.connect(g);
      g.connect(sfxGain);
      g.connect(delayNode);
      o1.start(t);
      o2.start(t);
      o1.stop(t + 0.48);
      o2.stop(t + 0.48);
    });
  }

  function playJump() {
    const lvl = canPlay('jump');
    if (!lvl) return;
    const now = ctx.currentTime;
    const jitter = 0.94 + Math.random() * 0.12;

    // Slap-whoosh rápido y elástico que no satura al tocar seguido
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = 'triangle';
    o.frequency.setValueAtTime(210 * jitter, now);
    o.frequency.exponentialRampToValueAtTime(480 * jitter, now + 0.065);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.12 * lvl, now + 0.007);
    g.gain.exponentialRampToValueAtTime(0.0008, now + 0.085);
    o.connect(g);
    g.connect(sfxGain);
    o.start(now);
    o.stop(now + 0.09);

    if (noiseBuffer) {
      const n = ctx.createBufferSource();
      n.buffer = noiseBuffer;
      const f = ctx.createBiquadFilter();
      f.type = 'bandpass';
      f.frequency.setValueAtTime(1500 * jitter, now);
      f.frequency.exponentialRampToValueAtTime(3200 * jitter, now + 0.05);
      f.Q.value = 2.6;
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(0.0001, now);
      ng.gain.linearRampToValueAtTime(0.045 * lvl, now + 0.006);
      ng.gain.exponentialRampToValueAtTime(0.0008, now + 0.055);
      n.connect(f);
      f.connect(ng);
      ng.connect(sfxGain);
      n.start(now, Math.random(), 0.06);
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

    // Pop elástico estilo cuica/boing alegre
    const pop = ctx.createOscillator();
    const popG = ctx.createGain();
    pop.type = 'sine';
    pop.frequency.setValueAtTime(290, now);
    pop.frequency.exponentialRampToValueAtTime(980, now + 0.075);
    popG.gain.setValueAtTime(0.0001, now);
    popG.gain.linearRampToValueAtTime(0.18 * lvl, now + 0.008);
    popG.gain.exponentialRampToValueAtTime(0.0008, now + 0.11);
    pop.connect(popG);
    popG.connect(sfxGain);
    pop.start(now);
    pop.stop(now + 0.12);

    // Acorde clavinet/marimba brillante en racha
    [pitch, pitch * 1.25].forEach((f, idx) => {
      const t = now + 0.02 + idx * 0.018;
      const o = ctx.createOscillator();
      const flt = ctx.createBiquadFilter();
      const g = ctx.createGain();
      o.type = idx === 0 ? 'triangle' : 'sawtooth';
      o.frequency.setValueAtTime(f, t);
      flt.type = 'lowpass';
      flt.frequency.setValueAtTime(3400, t);
      flt.frequency.exponentialRampToValueAtTime(900, t + 0.22);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime((idx === 0 ? 0.15 : 0.07) * lvl, t + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0008, t + 0.26);
      o.connect(flt);
      flt.connect(g);
      g.connect(sfxGain);
      g.connect(delayNode);
      o.start(t);
      o.stop(t + 0.28);
    });
  }

  // Explosión triunfal + bronce funk (+200 por escudo o peluca teledirigida)
  function playBlast() {
    const lvl = canPlay('bomba');
    if (!lvl) return;
    const now = ctx.currentTime;

    // Sub punch explosivo
    const sub = ctx.createOscillator();
    const subG = ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(160, now);
    sub.frequency.exponentialRampToValueAtTime(34, now + 0.34);
    subG.gain.setValueAtTime(0.0001, now);
    subG.gain.linearRampToValueAtTime(0.36 * lvl, now + 0.008);
    subG.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
    sub.connect(subG);
    subG.connect(sfxGain);
    sub.start(now);
    sub.stop(now + 0.40);

    // Estallido crujiente de ruido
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

    // Golpe triunfal de bronces funky (C5 - E5 - G5 - C6)
    [523.25, 659.25, 783.99, 1046.50].forEach((fr, i) => {
      const t = now + 0.03 + i * 0.025;
      const o = ctx.createOscillator();
      const flt = ctx.createBiquadFilter();
      const g = ctx.createGain();
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(fr, t);
      flt.type = 'lowpass';
      flt.frequency.setValueAtTime(3800, t);
      flt.frequency.exponentialRampToValueAtTime(1200, t + 0.28);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.11 * lvl, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0008, t + 0.32);
      o.connect(flt);
      flt.connect(g);
      g.connect(sfxGain);
      g.connect(delayNode);
      o.start(t);
      o.stop(t + 0.35);
    });
  }

  function playCombo() {
    const lvl = canPlay('powerup');
    if (!lvl) return;
    const now = ctx.currentTime;
    [523.25, 659.25, 783.99, 987.77, 1046.50, 1318.51].forEach((fr, i) => {
      const t = now + i * 0.045;
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(fr, t);
      const flt = ctx.createBiquadFilter();
      flt.type = 'lowpass';
      flt.frequency.value = 3200;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.12 * lvl, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0008, t + 0.35);
      o.connect(flt);
      flt.connect(g);
      g.connect(sfxGain);
      g.connect(delayNode);
      o.start(t);
      o.stop(t + 0.38);
    });
  }

  function playPoliceHit() {
    const lvl = canPlay('policeHit');
    if (!lvl) return;
    const now = ctx.currentTime;

    // Impacto grave + bocinazo disonante estilo sirena caída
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
    bg.gain.setValueAtTime(0.17 * lvl, now);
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
      // Mega explosión funk-cumbia con sub profundo y brass en cascada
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
        const g = ctx.createGain();
        o.type = 'sawtooth';
        o.frequency.setValueAtTime(fr, t);
        const flt = ctx.createBiquadFilter();
        flt.type = 'lowpass';
        flt.frequency.value = 2800;
        g.gain.setValueAtTime(0.0001, t);
        g.gain.linearRampToValueAtTime(0.11 * lvl, t + 0.012);
        g.gain.exponentialRampToValueAtTime(0.0008, t + 0.42);
        o.connect(flt);
        flt.connect(g);
        g.connect(sfxGain);
        g.connect(delayNode);
        o.start(t);
        o.stop(t + 0.45);
      });
      return;
    }

    if (kind === 'slowmode') {
      // Bajada dub/tape-stop psicodélica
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

    // Arpegios funk-cumbia brillantes diferenciados para vida / escudo / imán
    const seq = kind === 'vida'
      ? [523.25, 659.25, 783.99, 1046.50, 1318.51]
      : kind === 'escudo'
      ? [440.00, 587.33, 783.99, 987.77, 1174.66]
      : [392.00, 523.25, 659.25, 880.00, 1174.66];

    seq.forEach((fr, i) => {
      const t = now + i * 0.042;
      const o = ctx.createOscillator();
      const flt = ctx.createBiquadFilter();
      const g = ctx.createGain();
      o.type = kind === 'escudo' ? 'triangle' : 'sawtooth';
      o.frequency.setValueAtTime(kind === 'iman' ? fr * 0.88 : fr, t);
      o.frequency.exponentialRampToValueAtTime(fr * 1.02, t + 0.14);
      flt.type = 'lowpass';
      flt.frequency.setValueAtTime(3600, t);
      flt.frequency.exponentialRampToValueAtTime(1100, t + 0.3);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.13 * lvl, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0008, t + 0.34);
      o.connect(flt);
      flt.connect(g);
      g.connect(sfxGain);
      g.connect(delayNode);
      o.start(t);
      o.stop(t + 0.36);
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
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(freq, now);
    o.frequency.exponentialRampToValueAtTime(freq * 1.08, now + 0.04);
    f.type = 'lowpass';
    f.frequency.value = 2400;
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.11 * lvl, now + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0008, now + 0.07);
    o.connect(f);
    f.connect(g);
    g.connect(sfxGain);
    o.start(now);
    o.stop(now + 0.08);
  }

  function playLetterLock(isFinal) {
    const lvl = canPlay('letters');
    if (!lvl) return;
    const now = ctx.currentTime;
    const notes = isFinal ? [523.25, 659.25, 783.99, 1046.50, 1318.51] : [523.25, 783.99];
    notes.forEach((fr, i) => {
      const t = now + i * 0.05;
      const o = ctx.createOscillator();
      const f = ctx.createBiquadFilter();
      const g = ctx.createGain();
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(fr, t);
      f.type = 'lowpass';
      f.frequency.value = 2800;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.11 * lvl, t + 0.008);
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
    // Cadencia funk-cumbia descendente con remate juguetón
    [523.25, 493.88, 440.00, 392.00, 261.63].forEach((f, idx) => {
      const t = now + idx * 0.11;
      const o = ctx.createOscillator();
      const flt = ctx.createBiquadFilter();
      const g = ctx.createGain();
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(f, t);
      o.frequency.exponentialRampToValueAtTime(f * 0.93, t + 0.28);
      flt.type = 'lowpass';
      flt.frequency.setValueAtTime(2000, t);
      flt.frequency.exponentialRampToValueAtTime(600, t + 0.32);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.14 * lvl, t + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0008, t + (idx === 4 ? 0.52 : 0.26));
      o.connect(flt);
      flt.connect(g);
      g.connect(sfxGain);
      g.connect(delayNode);
      o.start(t);
      o.stop(t + 0.55);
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
