(() => {
  'use strict';

  const LAUNCH_HOLD_MS = 2000; // Mantener 2 segundos en CONSOLE para iniciar el juego elegido
  const EXIT_HOLD_MS = 5000;   // Mantener 5 segundos dentro de cualquier juego para volver a CONSOLE
  const EXIT_HINT_DELAY_MS = 550; // Muestra la barra solo si realmente lo están manteniendo

  const sameOriginHost = location.hostname === 'fullscreencode.com' || location.hostname === 'www.fullscreencode.com';
  const GAMES = [
    {
      id: 'vuela1',
      num: '01',
      title: 'VUELA GAME 1',
      tag: 'CLÁSICO ORIGINAL',
      desc: 'El primero de la saga. Levantá vuelo, esquivá y sobreviví en la galaxia peluquera.',
      img: '../img/juegos/vuela3000game.jpg',
      url: sameOriginHost ? '/jpupper/nftsapps/vuela3000game/' : 'https://fullscreencode.com/jpupper/nftsapps/vuela3000game/',
      bridgeKeyU: true
    },
    {
      id: 'vuela2',
      num: '02',
      title: 'VUELA GAME 2',
      tag: 'ARCADE 2D + MEJORAS',
      desc: 'Tocá para subir. Volá pelucas, agarrá las cinco mejoras y esquivá a la policía.',
      img: '../img/juegos/vuela3000-2.jpg',
      url: '../vuela3000-2/',
      bridgeKeyU: false
    },
    {
      id: 'vuela3d',
      num: '03',
      title: 'VUELA GAME 3D',
      tag: 'TÚNEL 3D · KALI',
      desc: 'Un toque invierte el giro. Fondos de Kali, escudo explosivo y pelucas ×2.',
      img: '../img/juegos/vuela3000-3d.jpg',
      url: '../vuela3000-3d/',
      bridgeKeyU: false
    }
  ];

  const $ = id => document.getElementById(id);
  const menuEl = $('menu');
  const deckEl = $('deck');
  const selectedLabel = $('selectedLabel');
  const holdStatus = $('holdStatus');
  const launchFill = $('launchFill');
  const stageWrap = $('stageWrap');
  const stage = $('stage');
  const exitOverlay = $('exitOverlay');
  const exitText = $('exitText');
  const exitFill = $('exitFill');
  const fallbackExit = $('fallbackExit');
  const soundBtn = $('soundBtn');
  const fullBtn = $('fullBtn');

  let mode = 'menu'; // 'menu' | 'game'
  let selected = 0;
  let muted = false;
  let activeGame = null;
  let detachIframeListeners = null;

  // Estado del botón único (U / Espacio / B / AvPág / puntero)
  let menuHold = null;      // { id, start, pointer }
  let gameHold = null;      // { id, start }
  let requireRelease = false;
  let lastChargeTick = -1;

  // ==========================================================================
  // AUDIO DE CONSOLA (blips arcade livianos)
  // ==========================================================================
  let audioCtx = null;
  function ensureAudio() {
    if (muted) return null;
    if (!audioCtx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) audioCtx = new AC();
    }
    if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
    return audioCtx;
  }

  function beep(freq, dur = 0.08, type = 'square', vol = 0.09, endFreq = null, delay = 0) {
    const ctx = ensureAudio();
    if (!ctx) return;
    const t = ctx.currentTime + delay;
    const o = ctx.createOscillator();
    const f = ctx.createBiquadFilter();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (endFreq) o.frequency.exponentialRampToValueAtTime(endFreq, t + dur);
    f.type = 'lowpass';
    f.frequency.value = 2600;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.007);
    g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
    o.connect(f);
    f.connect(g);
    g.connect(ctx.destination);
    o.start(t);
    o.stop(t + dur + 0.02);
  }

  function sfxSelect() { beep(523.25, 0.07, 'square', 0.09, 659.25); }
  function sfxCharge(step) { beep(330 + step * 55, 0.06, 'triangle', 0.07); }
  function sfxLaunch() {
    [523.25, 659.25, 783.99, 1046.5].forEach((fr, i) => beep(fr, 0.16, 'square', 0.1, null, i * 0.055));
  }
  function sfxReturn() {
    [783.99, 659.25, 523.25, 392.0].forEach((fr, i) => beep(fr, 0.14, 'triangle', 0.1, null, i * 0.05));
  }

  // ==========================================================================
  // CONSTRUCCIÓN DE TARJETAS
  // ==========================================================================
  const cards = GAMES.map((game, idx) => {
    const el = document.createElement('article');
    el.className = 'card';
    el.setAttribute('role', 'option');
    el.tabIndex = -1;
    el.innerHTML = `
      <span class="card-num">${game.num}</span>
      <span class="card-badge">SELECCIONADO</span>
      <div class="thumb"><img src="${game.img}" alt="${game.title}"></div>
      <div class="card-body">
        <span class="card-tag">${game.tag}</span>
        <h2>${game.title}</h2>
        <p>${game.desc}</p>
        <div class="card-cta">
          <span>MANTENÉ 2s PARA JUGAR</span>
          <span>▶</span>
        </div>
      </div>
    `;
    el.addEventListener('pointerdown', e => {
      if (e.button) return;
      e.preventDefault();
      e.stopPropagation();
      if (selected !== idx) {
        selectGame(idx);
        startMenuHold('card-' + e.pointerId, true, false);
      } else {
        startMenuHold('card-' + e.pointerId, true, true);
      }
    });
    deckEl.appendChild(el);
    return el;
  });

  function updateSelectionUI() {
    const g = GAMES[selected];
    cards.forEach((c, i) => {
      c.classList.toggle('selected', i === selected);
      c.classList.toggle('charging', Boolean(menuHold) && i === selected);
      c.setAttribute('aria-selected', String(i === selected));
    });
    selectedLabel.textContent = `${g.num} · ${g.title}`;
    if (!menuHold) {
      holdStatus.textContent = 'TOQUE CORTO: CAMBIAR · MANTENÉ 2s: JUGAR';
      launchFill.style.transform = 'scaleX(0)';
    }
  }

  function selectGame(idx, silent = false) {
    selected = (idx + GAMES.length) % GAMES.length;
    if (!silent) sfxSelect();
    updateSelectionUI();
  }

  // ==========================================================================
  // DETECCIÓN DEL BOTÓN ARCADE
  // ==========================================================================
  function isArcadeButton(e) {
    return e.code === 'KeyU' || e.key === 'u' || e.key === 'U' || e.keyCode === 85 ||
      e.code === 'Space' || e.code === 'KeyB' || e.code === 'PageDown';
  }

  function isPrimaryKeyU(e) {
    return e.code === 'KeyU' || e.key === 'u' || e.key === 'U' || e.keyCode === 85;
  }

  // ==========================================================================
  // FLUJO EN PANTALLA CONSOLE (TOQUE CAMBIA · MANTENER 2s INICIA)
  // ==========================================================================
  function startMenuHold(id, isPointer = false, advanceOnTap = true, fresh = true) {
    if (mode !== 'menu' || menuHold) return;
    if (requireRelease) {
      if (!fresh) return;
      requireRelease = false;
    }
    menuHold = { id, start: performance.now(), isPointer, advanceOnTap };
    lastChargeTick = -1;
    updateSelectionUI();
  }

  function endMenuHold(id) {
    if (requireRelease) {
      requireRelease = false;
      return;
    }
    if (!menuHold || (id !== null && menuHold.id !== id)) return;
    const elapsed = performance.now() - menuHold.start;
    const shouldAdvance = menuHold.advanceOnTap;
    menuHold = null;
    if (elapsed < LAUNCH_HOLD_MS && mode === 'menu') {
      if (shouldAdvance) selectGame(selected + 1);
      else updateSelectionUI();
    } else {
      updateSelectionUI();
    }
  }

  function cancelMenuHold() {
    menuHold = null;
    updateSelectionUI();
  }

  // ==========================================================================
  // FLUJO DENTRO DE CUALQUIER JUEGO (MANTENER U 5s VUELVE A CONSOLE)
  // ==========================================================================
  function startGameHold(id, fresh = true) {
    if (mode !== 'game') return;
    if (requireRelease) {
      if (!fresh) return;
      requireRelease = false;
    }
    if (!gameHold) gameHold = { id, start: performance.now() };
  }

  function endGameHold(id) {
    if (requireRelease) {
      requireRelease = false;
      return;
    }
    if (!gameHold || (id !== null && gameHold.id !== id)) return;
    gameHold = null;
    exitOverlay.hidden = true;
    exitFill.style.transform = 'scaleX(0)';
  }

  function cancelGameHold() {
    gameHold = null;
    exitOverlay.hidden = true;
    exitFill.style.transform = 'scaleX(0)';
  }

  function attachGameListeners() {
    if (detachIframeListeners) {
      detachIframeListeners();
      detachIframeListeners = null;
    }
    try {
      const win = stage.contentWindow;
      const doc = stage.contentDocument;
      if (!win || !doc) throw new Error('cross-origin');

      const onKeyDown = e => {
        if (e.ctrlKey || e.altKey || e.metaKey) return;
        // Puente para VUELA GAME 1: originalmente solo escuchaba Space/B/PageDown/ArrowUp
        if (activeGame?.bridgeKeyU && isPrimaryKeyU(e) && !e.repeat) {
          if (typeof win.handleButtonPress === 'function') {
            win.handleButtonPress();
          }
        }
        if (isArcadeButton(e)) {
          startGameHold('key:' + (e.code || e.keyCode), !e.repeat);
        }
      };
      const onKeyUp = e => {
        if (isArcadeButton(e)) {
          endGameHold('key:' + (e.code || e.keyCode));
        }
      };
      const onPointerDown = e => {
        if (e.button || !e.isPrimary) return;
        if (e.target && e.target.closest && e.target.closest('button,a,input,select,dialog')) return;
        startGameHold('ptr:' + e.pointerId);
      };
      const onPointerUp = e => endGameHold('ptr:' + e.pointerId);
      const onBlur = () => cancelGameHold();

      win.addEventListener('keydown', onKeyDown, true);
      win.addEventListener('keyup', onKeyUp, true);
      win.addEventListener('pointerdown', onPointerDown, true);
      win.addEventListener('pointerup', onPointerUp, true);
      win.addEventListener('pointercancel', onBlur, true);
      win.addEventListener('blur', onBlur);

      fallbackExit.hidden = true;
      detachIframeListeners = () => {
        try {
          win.removeEventListener('keydown', onKeyDown, true);
          win.removeEventListener('keyup', onKeyUp, true);
          win.removeEventListener('pointerdown', onPointerDown, true);
          win.removeEventListener('pointerup', onPointerUp, true);
          win.removeEventListener('pointercancel', onBlur, true);
          win.removeEventListener('blur', onBlur);
        } catch {}
      };
    } catch {
      // Cross-origin (ej. abriendo Vuela 1 desde el espejo del VPS o localhost)
      fallbackExit.hidden = false;
    }
  }

  function launchGame(game) {
    sfxLaunch();
    mode = 'game';
    activeGame = game;
    menuHold = null;
    gameHold = null;
    requireRelease = true; // Ignorar el botón si sigue apretado al entrar
    document.body.dataset.state = 'game';
    menuEl.hidden = true;
    stageWrap.hidden = false;
    exitOverlay.hidden = true;
    exitFill.style.transform = 'scaleX(0)';
    fallbackExit.hidden = true;

    stage.onload = () => {
      if (mode !== 'game') return;
      attachGameListeners();
      try { stage.contentWindow.focus(); } catch {}
      setTimeout(() => {
        if (mode === 'game') {
          try { stage.contentWindow.focus(); } catch {}
        }
      }, 180);
    };
    stage.src = game.url;
  }

  function returnToConsole() {
    sfxReturn();
    if (detachIframeListeners) {
      detachIframeListeners();
      detachIframeListeners = null;
    }
    mode = 'menu';
    activeGame = null;
    gameHold = null;
    menuHold = null;
    requireRelease = true; // Exigir soltar el botón tras los 5s antes de navegar/lanzar
    document.body.dataset.state = 'menu';
    exitOverlay.hidden = true;
    exitFill.style.transform = 'scaleX(0)';
    fallbackExit.hidden = true;
    stage.onload = null;
    stage.src = 'about:blank';
    stageWrap.hidden = true;
    menuEl.hidden = false;
    updateSelectionUI();
    window.focus();
  }

  // ==========================================================================
  // EVENTOS GLOBALES EN LA VENTANA DE LA CONSOLA
  // ==========================================================================
  window.addEventListener('keydown', e => {
    if (e.ctrlKey || e.altKey || e.metaKey) return;

    if (mode === 'menu') {
      if (e.code === 'ArrowRight') { e.preventDefault(); if (!e.repeat) selectGame(selected + 1); return; }
      if (e.code === 'ArrowLeft' || e.code === 'PageUp') { e.preventDefault(); if (!e.repeat) selectGame(selected - 1); return; }
      if (e.code === 'KeyF' && !e.repeat) { toggleFullscreen(); return; }
      if (isArcadeButton(e) || e.code === 'Enter') {
        e.preventDefault();
        if (!e.repeat) startMenuHold('key:' + (e.code || e.keyCode), false, true, true);
      }
      return;
    }

    // Si el foco quedó en el padre durante el juego, igualmente escuchamos el hold de 5s
    if (mode === 'game' && isArcadeButton(e)) {
      startGameHold('key:' + (e.code || e.keyCode), !e.repeat);
    }
  }, true);

  window.addEventListener('keyup', e => {
    if (mode === 'menu') {
      if (isArcadeButton(e) || e.code === 'Enter') {
        e.preventDefault();
        endMenuHold('key:' + (e.code || e.keyCode));
      }
    } else if (mode === 'game') {
      if (isArcadeButton(e)) {
        endGameHold('key:' + (e.code || e.keyCode));
      }
    }
  }, true);

  document.addEventListener('pointerdown', e => {
    if (mode !== 'menu' || e.button || !e.isPrimary) return;
    if (e.target.closest('button,a,.card')) return;
    e.preventDefault();
    startMenuHold('bg-' + e.pointerId, true, true);
  });

  window.addEventListener('pointerup', e => {
    if (mode === 'menu') {
      endMenuHold('card-' + e.pointerId);
      endMenuHold('bg-' + e.pointerId);
    } else if (mode === 'game') {
      endGameHold('ptr:' + e.pointerId);
    }
  });

  window.addEventListener('pointercancel', () => {
    requireRelease = false;
    cancelMenuHold();
    cancelGameHold();
  });

  window.addEventListener('blur', () => {
    // No cancelar gameHold si el blur fue por enfocar el iframe mismo
    if (mode === 'menu') {
      requireRelease = false;
      cancelMenuHold();
    }
  });

  fallbackExit.addEventListener('click', returnToConsole);

  soundBtn.addEventListener('click', e => {
    e.stopPropagation();
    muted = !muted;
    soundBtn.setAttribute('aria-pressed', String(muted));
    soundBtn.blur();
  });

  function toggleFullscreen() {
    if (!document.fullscreenEnabled) return;
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    else document.documentElement.requestFullscreen().catch(() => {});
  }
  fullBtn.hidden = !document.fullscreenEnabled;
  fullBtn.addEventListener('click', e => {
    e.stopPropagation();
    toggleFullscreen();
    fullBtn.blur();
  });

  // ==========================================================================
  // FONDO ANIMADO RETRO ARCADE + BUCLE DE TEMPORIZADORES (2s / 5s)
  // ==========================================================================
  const canvas = $('bg');
  const ctx2d = canvas.getContext('2d');
  const stars = Array.from({ length: 110 }, () => ({
    x: (Math.random() - 0.5) * 2,
    y: (Math.random() - 0.5) * 2,
    z: Math.random(),
    c: ['#ffe738', '#ff0751', '#6fffd8', '#25d0ff', '#fff4de'][Math.floor(Math.random() * 5)]
  }));

  function resizeBg() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.floor(innerWidth * dpr);
    canvas.height = Math.floor(innerHeight * dpr);
  }
  resizeBg();
  window.addEventListener('resize', resizeBg);

  let prevTs = performance.now();
  function tick(now) {
    const dt = Math.min(0.1, (now - prevTs) / 1000);
    prevTs = now;

    if (mode === 'menu') {
      // Fondo estelar arcade solo cuando estamos en el menú (0 CPU en juego)
      const w = canvas.width, h = canvas.height;
      const g = ctx2d.createRadialGradient(w * 0.5, h * 0.45, 20, w * 0.5, h * 0.5, Math.max(w, h) * 0.72);
      g.addColorStop(0, '#2a115c');
      g.addColorStop(0.55, '#130730');
      g.addColorStop(1, '#080316');
      ctx2d.fillStyle = g;
      ctx2d.fillRect(0, 0, w, h);

      const cx = w * 0.5, cy = h * 0.5;
      const speed = menuHold ? 0.95 : 0.28;
      for (const s of stars) {
        s.z -= dt * speed;
        if (s.z <= 0.02) {
          s.x = (Math.random() - 0.5) * 2;
          s.y = (Math.random() - 0.5) * 2;
          s.z = 1;
        }
        const px = cx + (s.x / s.z) * w * 0.42;
        const py = cy + (s.y / s.z) * h * 0.42;
        const size = Math.max(1.5, (1 - s.z) * 5.2);
        ctx2d.fillStyle = s.c;
        ctx2d.globalAlpha = Math.min(1, (1 - s.z) * 1.15);
        ctx2d.fillRect(px, py, size, size);
      }
      ctx2d.globalAlpha = 1;

      if (menuHold) {
        const elapsed = now - menuHold.start;
        const progress = Math.min(1, elapsed / LAUNCH_HOLD_MS);
        launchFill.style.transform = `scaleX(${progress})`;
        const left = Math.max(0, (LAUNCH_HOLD_MS - elapsed) / 1000).toFixed(1);
        holdStatus.textContent = `INICIANDO ${GAMES[selected].title}… ${left}s`;
        const step = Math.floor(progress * 6);
        if (step !== lastChargeTick && step < 6) {
          lastChargeTick = step;
          sfxCharge(step);
        }
        if (elapsed >= LAUNCH_HOLD_MS) {
          launchGame(GAMES[selected]);
        }
      }
    } else if (mode === 'game' && gameHold) {
      const elapsed = now - gameHold.start;
      if (elapsed >= EXIT_HINT_DELAY_MS) {
        exitOverlay.hidden = false;
        const progress = Math.min(1, elapsed / EXIT_HOLD_MS);
        exitFill.style.transform = `scaleX(${progress})`;
        const left = Math.max(0, (EXIT_HOLD_MS - elapsed) / 1000).toFixed(1);
        exitText.textContent = `VOLVIENDO A CONSOLE… ${left}s`;
      }
      if (elapsed >= EXIT_HOLD_MS) {
        returnToConsole();
      }
    }

    requestAnimationFrame(tick);
  }

  updateSelectionUI();
  requestAnimationFrame(tick);
})();
