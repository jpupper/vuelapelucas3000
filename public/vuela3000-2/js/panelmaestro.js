/* ============================================================================
   PANEL MAESTRO UI — Control en vivo de Shader Fondo, Matrix Pasalogos y Nave
   ============================================================================ */

(function () {
    'use strict';

    const PASALOGOS_PRESETS = {
        escenario: {
            label: 'Escenario Parallax',
            values: {
                enabled: true,
                opacity: 0.88,
                baseSpeed: 0.18,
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
                colormix: 0.10,
                blendmode: 0,
                tileCycle: 0.0
            }
        },
        lluvia: {
            label: 'Lluvia de Flyers',
            values: {
                enabled: true,
                opacity: 0.92,
                baseSpeed: 0.36,
                difficultyFactor: 1.4,
                cnt: 0.62,
                zoom: 0.42,
                zoom_index: 0.72,
                fractalize: 0.30,
                fractalize_index: 0.45,
                parallax: 0.92,
                spacing: 0.28,
                density: 0.74,
                jitter: 0.75,
                freq: 0.0,
                fase: 0.5,
                speedrot: 0.5,
                speedy: 0.56,
                layerFade: 0.52,
                colormix: 0.08,
                blendmode: 0,
                tileCycle: 0.15
            }
        },
        matrix: {
            label: 'Matrix Caleidoscopio',
            values: {
                enabled: true,
                opacity: 0.86,
                baseSpeed: 0.24,
                difficultyFactor: 1.2,
                cnt: 0.55,
                zoom: 0.46,
                zoom_index: 0.65,
                fractalize: 0.55,
                fractalize_index: 0.60,
                parallax: 0.65,
                spacing: 0.18,
                density: 0.85,
                jitter: 0.25,
                freq: 0.35,
                fase: 0.5,
                speedrot: 0.62,
                speedy: 0.5,
                layerFade: 0.25,
                colormix: 0.42,
                blendmode: 4,
                tileCycle: 0.25
            }
        },
        sutil: {
            label: 'Fondo Sutil',
            values: {
                enabled: true,
                opacity: 0.42,
                baseSpeed: 0.12,
                difficultyFactor: 0.8,
                cnt: 0.28,
                zoom: 0.22,
                zoom_index: 0.45,
                fractalize: 0.10,
                fractalize_index: 0.20,
                parallax: 0.65,
                spacing: 0.46,
                density: 0.48,
                jitter: 0.65,
                freq: 0.0,
                fase: 0.5,
                speedrot: 0.5,
                speedy: 0.5,
                layerFade: 0.65,
                colormix: 0.28,
                blendmode: 1,
                tileCycle: 0.0
            }
        }
    };

    const BLEND_MODES = [
        [0, 'Normal (Alpha)'],
        [1, 'Screen (Luminoso)'],
        [2, 'Add (Aditivo)'],
        [3, 'Lighten (Aclarar)'],
        [4, 'Matrix Mix (JPupper)'],
        [5, 'Overlay (Superponer)']
    ];

    const SOURCE_OPTIONS = [
        ['flyers', 'Solo Flyers (34)'],
        ['galeria', 'Fotos de Galeria (46)'],
        ['panchodraw', 'Dibujos PanchoDraw (14)'],
        ['flyers+galeria', 'Flyers + Galeria (80)'],
        ['all', 'Todo Vuelapelucas (94)']
    ];

    const FONDO_UNIFORMS = [
        { key: 'flyerDisplace', label: 'FLYER DISPLACE (flyerDisplace)', min: 0, max: 1.5, step: 0.01 },
        { key: 'speed', label: 'Velocidad (speed)', min: 0, max: 2, step: 0.01 },
        { key: 'scale', label: 'Escala / Zoom (scale)', min: 0, max: 1.5, step: 0.01 },
        { key: 'colorCycle', label: 'Ciclo Paleta (colorCycle)', min: 0, max: 2, step: 0.01 },
        { key: 'contrast', label: 'Contraste (contrast)', min: 0, max: 1.5, step: 0.01 },
        { key: 'brightness', label: 'Brillo Shader (brightness)', min: 0, max: 1.5, step: 0.01 }
    ];

    const VIDEOSINT_P1 = [
        { key: 'v1', label: 'v1', min: 0, max: 1, step: 0.005 },
        { key: 'v1_amp', label: 'v1_amp', min: 0, max: 1, step: 0.005 },
        { key: 'v2', label: 'v2', min: 0, max: 1, step: 0.005 },
        { key: 'v2_amp', label: 'v2_amp', min: 0, max: 1, step: 0.005 },
        { key: 'v3', label: 'v3', min: 0, max: 1, step: 0.005 },
        { key: 'v3_amp', label: 'v3_amp', min: 0, max: 1, step: 0.005 },
        { key: 'v4', label: 'v4', min: 0, max: 1, step: 0.005 },
        { key: 'v4_amp', label: 'v4_amp', min: 0, max: 1, step: 0.005 },
        { key: 'faser', label: 'faser', min: 0, max: 1, step: 0.005 },
        { key: 'faseg', label: 'faseg', min: 0, max: 1, step: 0.005 },
        { key: 'faseb', label: 'faseb', min: 0, max: 1, step: 0.005 },
        { key: 'speed', label: 'speed', min: 0, max: 1, step: 0.005 },
        { key: 'e_force', label: 'e_force', min: 0, max: 1, step: 0.005 }
    ];

    const VIDEOSINT_P2 = [
        { key: 'effect_mix', label: 'effect_mix', min: 0, max: 1, step: 0.005 },
        { key: 'effect_exp', label: 'effect_exp', min: 0, max: 1, step: 0.005 },
        { key: 'color_mix', label: 'color_mix', min: 0, max: 1, step: 0.005 },
        { key: 'sample_size', label: 'sample_size', min: 0, max: 1, step: 0.005 },
        { key: 'brightness', label: 'brightness', min: 0, max: 1.5, step: 0.005 }
    ];

    const MATRIX_MOVE_SLIDERS = [
        { key: 'baseSpeed', label: 'Velocidad Base', min: 0, max: 1.5, step: 0.01 },
        { key: 'difficultyFactor', label: 'Aceleracion x Dificultad', min: 0, max: 3, step: 0.05 },
        { key: 'parallax', label: 'Efecto Parallax Capas', min: 0, max: 1, step: 0.01 },
        { key: 'speedy', label: 'Deriva Vertical (speedy)', min: 0, max: 1, step: 0.01 }
    ];

    const MATRIX_FRACT_SLIDERS = [
        { key: 'cnt', label: 'Capas / Iteraciones (cnt)', min: 0, max: 1, step: 0.01 },
        { key: 'zoom', label: 'Tamano / Zoom (zoom)', min: 0, max: 1, step: 0.01 },
        { key: 'zoom_index', label: 'Escala x Capa (zoom_index)', min: 0, max: 1, step: 0.01 },
        { key: 'fractalize', label: 'Subdivision Fract (fractalize)', min: 0, max: 1, step: 0.01 },
        { key: 'fractalize_index', label: 'Fract x Capa (fractalize_index)', min: 0, max: 1, step: 0.01 },
        { key: 'spacing', label: 'Espaciado Flyers (spacing)', min: 0, max: 1, step: 0.01 },
        { key: 'density', label: 'Densidad Escenario (density)', min: 0.05, max: 1, step: 0.01 },
        { key: 'jitter', label: 'Variacion Organica (jitter)', min: 0, max: 1, step: 0.01 },
        { key: 'freq', label: 'Rotacion x Capa (freq)', min: 0, max: 1, step: 0.01 },
        { key: 'fase', label: 'Angulo Base (fase)', min: 0, max: 1, step: 0.01 },
        { key: 'speedrot', label: 'Vel. Rotacion (speedrot)', min: 0, max: 1, step: 0.01 },
        { key: 'tileCycle', label: 'Cambio de Flyers (tileCycle)', min: 0, max: 2, step: 0.02 }
    ];

    const MATRIX_MIX_SLIDERS = [
        { key: 'opacity', label: 'Transparencia / Fundido', min: 0, max: 1, step: 0.01 },
        { key: 'edgeFade', label: 'Fundido de Bordes (Feather)', min: 0, max: 1, step: 0.01 },
        { key: 'depthBlur', label: 'Blur x Capa (desde 2da capa)', min: 0, max: 1, step: 0.01 },
        { key: 'layerFade', label: 'Fade Capas Lejanas', min: 0, max: 1, step: 0.01 },
        { key: 'colormix', label: 'Mezcla Color Fondo (colormix)', min: 0, max: 1, step: 0.01 }
    ];

    function initPanelMaestro() {
        const engine = window.vuelaBgEngine;
        if (!engine) return;

        let isOpen = false;
        let activeTab = 'shader';
        let latestStatus = engine.statusText || 'Cargando...';

        const root = document.createElement('div');
        root.id = 'panel-maestro-root';
        document.body.appendChild(root);

        // Proteccion contra eventos del juego mientras se interactua con el panel
        window.vuelaPanelPointerActive = false;
        root.addEventListener('pointerdown', e => {
            window.vuelaPanelPointerActive = true;
            e.stopPropagation();
        });
        root.addEventListener('mousedown', e => {
            window.vuelaPanelPointerActive = true;
            e.stopPropagation();
        });
        root.addEventListener('touchstart', e => {
            window.vuelaPanelPointerActive = true;
            e.stopPropagation();
        }, { passive: true });
        window.addEventListener('pointerup', () => { window.vuelaPanelPointerActive = false; });
        window.addEventListener('mouseup', () => { window.vuelaPanelPointerActive = false; });
        window.addEventListener('touchend', () => { window.vuelaPanelPointerActive = false; });

        window.vuelaPanelContainsEvent = function (evt) {
            if (window.vuelaPanelPointerActive) return true;
            if (!evt || !evt.target) return false;
            return root.contains(evt.target);
        };

        window.vuelaPanelShouldIgnoreKey = function (evt) {
            const ae = document.activeElement;
            if (ae && root.contains(ae) && /^(INPUT|SELECT|TEXTAREA)$/.test(ae.tagName)) {
                return true;
            }
            if (evt && (evt.key === 'p' || evt.key === 'P' || evt.key === 's' || evt.key === 'S')) {
                return true;
            }
            return false;
        };

        // Toast visual para guardado con tecla S
        const toast = document.createElement('div');
        toast.id = 'pm-save-toast';
        document.body.appendChild(toast);
        let toastTimer = null;

        function showToast(msg) {
            toast.textContent = msg;
            toast.classList.add('is-visible');
            if (toastTimer) clearTimeout(toastTimer);
            toastTimer = setTimeout(() => {
                toast.classList.remove('is-visible');
            }, 1900);
        }

        async function triggerSave() {
            const ok = await engine.saveConfig();
            showToast(ok ? '✓ GUARDADO EN ESTE EQUIPO' : '⚠ NO HAY ESPACIO PARA GUARDAR');
            updateSaveIndicator();
        }

        // Sin boton flotante por defecto: el panel se abre/cierra con la tecla P
        const drawer = document.createElement('div');
        drawer.className = 'pm-drawer pm-hidden';
        root.appendChild(drawer);

        // Header
        const header = document.createElement('div');
        header.className = 'pm-header';
        header.innerHTML =
            '<div><h3 class="pm-title">PANEL MAESTRO [P]</h3>' +
            '<div class="pm-subtitle">Vuelapelucas 3000 · Shader + Matrix + Nave + FX</div></div>';
        const closeBtn = document.createElement('button');
        closeBtn.type = 'button';
        closeBtn.className = 'pm-close-btn';
        closeBtn.textContent = '×';
        closeBtn.addEventListener('click', () => {
            isOpen = false;
            drawer.classList.add('pm-hidden');
        });
        header.appendChild(closeBtn);
        drawer.appendChild(header);

        // Tabs
        const tabsBar = document.createElement('div');
        tabsBar.className = 'pm-tabs';
        const tabDefs = [
            ['shader', 'SHADER'],
            ['galeria', 'GALERIA'],
            ['nave', 'NAVE'],
            ['juego', 'JUEGO'],
            ['sonido', 'SONIDO']
        ];
        const tabBtns = {};
        tabDefs.forEach(([id, label]) => {
            const b = document.createElement('button');
            b.type = 'button';
            b.className = 'pm-tab' + (activeTab === id ? ' is-active' : '');
            b.textContent = label;
            b.addEventListener('click', () => {
                activeTab = id;
                Object.keys(tabBtns).forEach(k => tabBtns[k].classList.toggle('is-active', k === id));
                renderBody();
            });
            tabBtns[id] = b;
            tabsBar.appendChild(b);
        });
        drawer.appendChild(tabsBar);

        const body = document.createElement('div');
        body.className = 'pm-body';
        drawer.appendChild(body);

        // Footer
        const footer = document.createElement('div');
        footer.className = 'pm-footer';
        const footerNote = document.createElement('span');
        footerNote.textContent = 'P: panel · S: guardar';

        const footerActions = document.createElement('div');
        footerActions.className = 'pm-footer-actions';

        const saveBtn = document.createElement('button');
        saveBtn.type = 'button';
        saveBtn.className = 'pm-save-btn';
        saveBtn.textContent = 'Guardar [S]';
        saveBtn.addEventListener('click', () => triggerSave());

        const resetBtn = document.createElement('button');
        resetBtn.type = 'button';
        resetBtn.className = 'pm-reset-btn';
        resetBtn.textContent = 'Reset';
        resetBtn.addEventListener('click', async () => {
            await engine.resetConfig();
            showToast('↺ AJUSTES RESTAURADOS');
            renderBody();
            updateSaveIndicator();
        });

        footerActions.appendChild(saveBtn);
        footerActions.appendChild(resetBtn);
        footer.appendChild(footerNote);
        footer.appendChild(footerActions);
        drawer.appendChild(footer);

        function updateSaveIndicator() {
            const dirty = !!engine.hasUnsavedChanges;
            saveBtn.classList.toggle('is-dirty', dirty);
            saveBtn.textContent = dirty ? 'Guardar* [S]' : 'Guardar [S]';
            footerNote.textContent = dirty ? 'Cambios sin guardar (S)' : 'P: panel · S: guardar';
        }

        engine.onSaveState(() => updateSaveIndicator());

        // Status updates
        let statusEl = null;
        engine.onStatus(msg => {
            latestStatus = msg;
            if (statusEl) statusEl.textContent = msg;
        });

        // Hotkey P abre/cierra panel · Hotkey S guarda configuracion
        window.addEventListener('keydown', e => {
            const ae = document.activeElement;
            if (ae && /^(INPUT|TEXTAREA)$/.test(ae.tagName) && ae.type !== 'range' && ae.type !== 'checkbox' && ae.type !== 'color') return;
            if (e.key === 'p' || e.key === 'P') {
                e.preventDefault();
                isOpen = !isOpen;
                drawer.classList.toggle('pm-hidden', !isOpen);
                if (isOpen) renderBody();
                updateSaveIndicator();
            } else if ((e.key === 's' || e.key === 'S') && !e.ctrlKey && !e.metaKey && !e.altKey) {
                e.preventDefault();
                triggerSave();
            }
        });

        // Helpers de UI
        function makeSection(title) {
            const sec = document.createElement('div');
            sec.className = 'pm-section';
            if (title) {
                const h = document.createElement('h4');
                h.className = 'pm-section-title';
                h.textContent = title;
                sec.appendChild(h);
            }
            return sec;
        }

        function makeSlider(label, val, min, max, step, onChange, formatFn) {
            const row = document.createElement('div');
            row.className = 'pm-row';
            const top = document.createElement('div');
            top.className = 'pm-label-line';
            const lbl = document.createElement('span');
            lbl.textContent = label;
            const out = document.createElement('span');
            out.className = 'pm-val';
            out.textContent = formatFn ? formatFn(val) : Number(val).toFixed(2);
            top.appendChild(lbl);
            top.appendChild(out);

            const inp = document.createElement('input');
            inp.type = 'range';
            inp.className = 'pm-range';
            inp.min = String(min);
            inp.max = String(max);
            inp.step = String(step);
            inp.value = String(val);
            inp.addEventListener('input', () => {
                const nv = parseFloat(inp.value);
                out.textContent = formatFn ? formatFn(nv) : nv.toFixed(2);
                onChange(nv);
                engine.markDirty();
            });

            row.appendChild(top);
            row.appendChild(inp);
            return row;
        }

        function makeSelect(label, options, currentVal, onChange) {
            const row = document.createElement('div');
            row.className = 'pm-row';
            const top = document.createElement('div');
            top.className = 'pm-label-line';
            const lbl = document.createElement('span');
            lbl.textContent = label;
            top.appendChild(lbl);

            const sel = document.createElement('select');
            sel.className = 'pm-select';
            options.forEach(([v, text]) => {
                const opt = document.createElement('option');
                opt.value = String(v);
                opt.textContent = text;
                if (String(v) === String(currentVal)) opt.selected = true;
                sel.appendChild(opt);
            });
            sel.addEventListener('change', () => {
                onChange(sel.value);
                engine.markDirty();
            });

            row.appendChild(top);
            row.appendChild(sel);
            return row;
        }

        function makeCheckbox(label, checked, onChange) {
            const lbl = document.createElement('label');
            lbl.className = 'pm-check-row';
            const txt = document.createElement('span');
            txt.textContent = label;
            const inp = document.createElement('input');
            inp.type = 'checkbox';
            inp.checked = !!checked;
            inp.addEventListener('change', () => {
                onChange(inp.checked);
                engine.markDirty();
            });
            lbl.appendChild(txt);
            lbl.appendChild(inp);
            return lbl;
        }

        function renderShaderTab() {
            const cfg = engine.config;

            const sMain = makeSection('Capa Final · Shader de Fondo');
            sMain.appendChild(
                makeSelect(
                    'Shader activo',
                    [
                        ['vuelapelucas-fondo', 'Vuelapelucas Fondo (Web Actual)'],
                        ['videosintedge', 'Videosintedge (NodeEditor 0857)'],
                        ['original', 'Original VuelaGame']
                    ],
                    cfg.shaderMode,
                    v => {
                        cfg.shaderMode = v;
                        renderBody();
                    }
                )
            );

            sMain.appendChild(
                makeSlider(
                    'Brillo del Shader (Maestro)',
                    cfg.masterBrightness,
                    0,
                    2,
                    0.01,
                    v => { cfg.masterBrightness = v; },
                    v => Math.round(v * 100) + '%'
                )
            );
            body.appendChild(sMain);

            if (cfg.shaderMode === 'vuelapelucas-fondo') {
                const sUni = makeSection('Uniforms · vuelapelucas-fondo');
                FONDO_UNIFORMS.forEach(u => {
                    const curVal = cfg.vuelapelucasFondo[u.key] !== undefined ? cfg.vuelapelucasFondo[u.key] : 0;
                    const fmt = u.key === 'flyerDisplace'
                        ? v => Math.round(v * 100) + '%'
                        : (u.key === 'speed' ? v => (v <= 0.001 ? '0.00 (Quieto)' : v.toFixed(2)) : undefined);
                    sUni.appendChild(
                        makeSlider(u.label, curVal, u.min, u.max, u.step, v => {
                            cfg.vuelapelucasFondo[u.key] = v;
                        }, fmt)
                    );
                });
                body.appendChild(sUni);
            } else if (cfg.shaderMode === 'videosintedge') {
                const sP1 = makeSection('Uniforms Pass 1 · videosinte');
                VIDEOSINT_P1.forEach(u => {
                    sP1.appendChild(
                        makeSlider(u.label, cfg.videosintedge[u.key], u.min, u.max, u.step, v => {
                            cfg.videosintedge[u.key] = v;
                        })
                    );
                });
                body.appendChild(sP1);

                const sP2 = makeSection('Uniforms Pass 2 · ima_edges');
                VIDEOSINT_P2.forEach(u => {
                    sP2.appendChild(
                        makeSlider(u.label, cfg.videosintedge[u.key], u.min, u.max, u.step, v => {
                            cfg.videosintedge[u.key] = v;
                        })
                    );
                });
                body.appendChild(sP2);
            }
        }

        function renderGaleriaTab() {
            const pg = engine.config.pasalogos;

            statusEl = document.createElement('div');
            statusEl.className = 'pm-status-badge';
            statusEl.textContent = latestStatus;
            body.appendChild(statusEl);

            const sSrc = makeSection('Capa Galeria · Matrix Iterations Pasalogos');
            sSrc.appendChild(
                makeCheckbox('Activar Galeria Parallax', pg.enabled, checked => {
                    pg.enabled = checked;
                })
            );
            sSrc.appendChild(
                makeSelect('Coleccion de Imagenes', SOURCE_OPTIONS, pg.source, v => {
                    pg.source = v;
                    engine.rebuildAtlasForSource(v);
                })
            );

            // Direccion
            const dirRow = document.createElement('div');
            dirRow.className = 'pm-row';
            const dirLabel = document.createElement('div');
            dirLabel.className = 'pm-label-line';
            dirLabel.innerHTML = '<span>Direccion del Flujo</span>';
            const dirGroup = document.createElement('div');
            dirGroup.className = 'pm-dir-group';

            const btnLR = document.createElement('button');
            btnLR.type = 'button';
            btnLR.className = 'pm-btn' + (pg.direction >= 0 ? ' is-active' : '');
            btnLR.textContent = 'Izq → Der';
            btnLR.addEventListener('click', () => {
                pg.direction = 1;
                engine.markDirty();
                renderBody();
            });

            const btnRL = document.createElement('button');
            btnRL.type = 'button';
            btnRL.className = 'pm-btn' + (pg.direction < 0 ? ' is-active' : '');
            btnRL.textContent = 'Der → Izq';
            btnRL.addEventListener('click', () => {
                pg.direction = -1;
                engine.markDirty();
                renderBody();
            });

            dirGroup.appendChild(btnLR);
            dirGroup.appendChild(btnRL);
            dirRow.appendChild(dirLabel);
            dirRow.appendChild(dirGroup);
            sSrc.appendChild(dirRow);
            body.appendChild(sSrc);

            // Mezcla, Fundido y Blur x Capa (acceso rapido arriba)
            const sMix = makeSection('Fundido, Transparencia y Blur x Capa');
            sMix.appendChild(
                makeSelect('Modo de Fusion (blendmode)', BLEND_MODES, pg.blendmode, v => {
                    pg.blendmode = parseInt(v, 10) || 0;
                })
            );
            MATRIX_MIX_SLIDERS.forEach(s => {
                const cur = pg[s.key] !== undefined ? pg[s.key] : 0;
                const fmt =
                    s.key === 'opacity' || s.key === 'depthBlur' || s.key === 'edgeFade'
                        ? v => Math.round(v * 100) + '%'
                        : undefined;
                sMix.appendChild(
                    makeSlider(s.label, cur, s.min, s.max, s.step, v => {
                        pg[s.key] = v;
                    }, fmt)
                );
            });
            body.appendChild(sMix);

            // Presets
            const sPre = makeSection('Presets Rapidos');
            const preGrid = document.createElement('div');
            preGrid.className = 'pm-presets';
            Object.keys(PASALOGOS_PRESETS).forEach(pk => {
                const p = PASALOGOS_PRESETS[pk];
                const b = document.createElement('button');
                b.type = 'button';
                b.className = 'pm-btn';
                b.textContent = p.label;
                b.addEventListener('click', () => {
                    Object.assign(pg, p.values);
                    engine.markDirty();
                    renderBody();
                });
                preGrid.appendChild(b);
            });
            sPre.appendChild(preGrid);
            body.appendChild(sPre);

            // Movimiento y dificultad
            const sMove = makeSection('Movimiento y Dificultad');
            MATRIX_MOVE_SLIDERS.forEach(s => {
                sMove.appendChild(
                    makeSlider(s.label, pg[s.key], s.min, s.max, s.step, v => {
                        pg[s.key] = v;
                    })
                );
            });
            body.appendChild(sMove);

            // Subdivision fract / Matrix Iterations
            const sMat = makeSection('Matrix Iterations · Subdivision fract()');
            MATRIX_FRACT_SLIDERS.forEach(s => {
                const fmt =
                    s.key === 'cnt'
                        ? v => Math.round(1 + v * 9) + ' capas'
                        : undefined;
                sMat.appendChild(
                    makeSlider(s.label, pg[s.key], s.min, s.max, s.step, v => {
                        pg[s.key] = v;
                    }, fmt)
                );
            });
            body.appendChild(sMat);
        }

        function renderNaveTab() {
            const ship = engine.config.ship;

            const sPick = makeSection('Elegir Nave');
            const cards = document.createElement('div');
            cards.className = 'pm-ship-cards';

            // 1. Clasica
            const cClassic = document.createElement('button');
            cClassic.type = 'button';
            cClassic.className = 'pm-ship-card' + (ship.mode === 'classic' ? ' is-active' : '');
            cClassic.innerHTML =
                '<div class="pm-ship-thumb" style="font-size:20px">✈</div>' +
                '<div class="pm-ship-info"><strong>LA QUE ESTA AHORA</strong><span>Nave procedural clasica en p5.js</span></div>';
            cClassic.addEventListener('click', () => {
                ship.mode = 'classic';
                engine.markDirty();
                engine.notifyShipChange();
                renderBody();
            });
            cards.appendChild(cClassic);

            // 2. Nueva Vuelapelucas PNG
            const cNueva = document.createElement('button');
            cNueva.type = 'button';
            cNueva.className = 'pm-ship-card' + (ship.mode === 'vuelapelucas' ? ' is-active' : '');
            cNueva.innerHTML =
                '<div class="pm-ship-thumb"><img src="img/vuelapelucas/nave-vuelapelu.png" alt="Nave Vuelapelucas"></div>' +
                '<div class="pm-ship-info"><strong>LA NUEVA (Vuelapelucas 3000)</strong><span>PNG oficial de vuelapelucas3000.com.ar</span></div>';
            cNueva.addEventListener('click', () => {
                ship.mode = 'vuelapelucas';
                engine.markDirty();
                engine.notifyShipChange();
                renderBody();
            });
            cards.appendChild(cNueva);

            // 3. Personalizada
            const cCustom = document.createElement('button');
            cCustom.type = 'button';
            cCustom.className = 'pm-ship-card' + (ship.mode === 'custom' ? ' is-active' : '');
            const hasCustom = !!ship.customImagePath;
            const thumbHtml = hasCustom
                ? '<img src="' + ship.customImagePath + '" alt="Nave personalizada">'
                : '<span style="font-size:18px;opacity:.6">+</span>';
            cCustom.innerHTML =
                '<div class="pm-ship-thumb">' + thumbHtml + '</div>' +
                '<div class="pm-ship-info"><strong>OTRO PNG PERSONALIZADO</strong><span>' +
                (hasCustom ? 'Disponible en este equipo' : 'Subi tu propio PNG abajo') +
                '</span></div>';
            cCustom.addEventListener('click', () => {
                if (ship.customImagePath) {
                    ship.mode = 'custom';
                    engine.markDirty();
                    engine.notifyShipChange();
                    renderBody();
                } else {
                    fileInput.click();
                }
            });
            cards.appendChild(cCustom);
            sPick.appendChild(cards);

            // Input subir PNG
            const uploadLabel = document.createElement('label');
            uploadLabel.className = 'pm-upload-label';
            uploadLabel.textContent = 'SUBIR OTRO PNG PARA LA NAVE';
            const fileInput = document.createElement('input');
            fileInput.type = 'file';
            fileInput.accept = 'image/png,image/webp,image/gif,image/jpeg';
            fileInput.className = 'pm-upload-input';
            fileInput.addEventListener('change', () => {
                const file = fileInput.files && fileInput.files[0];
                if (!file) return;
                const reader = new FileReader();
                reader.onload = async ev => {
                    const dataUrl = ev.target.result;
                    const savedPath = await engine.uploadCustomShip(dataUrl);
                    const loadUrl = savedPath || dataUrl;
                    if (typeof window.vuelaSetCustomShipImage === 'function') {
                        window.vuelaSetCustomShipImage(loadUrl);
                    }
                    ship.mode = 'custom';
                    engine.markDirty();
                    engine.notifyShipChange();
                    renderBody();
                    if (savedPath) {
                        showToast('✓ IMAGEN LISTA · APRETA S PARA GUARDAR');
                    }
                };
                reader.readAsDataURL(file);
            });
            uploadLabel.appendChild(fileInput);
            sPick.appendChild(uploadLabel);
            body.appendChild(sPick);

            // Ajustes de la nave
            const sAdj = makeSection('Ajustes de Nave');
            sAdj.appendChild(
                makeSlider(
                    'Offset X de Nave (Izq <-> Der)',
                    ship.offsetX !== undefined ? ship.offsetX : 0.25,
                    0.05,
                    0.90,
                    0.01,
                    v => { ship.offsetX = v; },
                    v => Math.round(v * 100) + '%'
                )
            );
            sAdj.appendChild(
                makeSlider(
                    'Tamano de Nave',
                    ship.scale,
                    0.4,
                    2.5,
                    0.05,
                    v => { ship.scale = v; },
                    v => Math.round(v * 100) + '%'
                )
            );
            sAdj.appendChild(
                makeCheckbox('Espejar Horizontal (Flip X)', ship.flipX, checked => {
                    ship.flipX = checked;
                })
            );
            sAdj.appendChild(
                makeCheckbox('Fuego del Motor', ship.showFire !== false, checked => {
                    ship.showFire = checked;
                })
            );
            body.appendChild(sAdj);

            // Fisica de bandera / sabana para la cola VUELAPELUCAS 3000
            if (ship.mode === 'vuelapelucas') {
                const sFlag = makeSection('Cola Bandera · Vuelapelucas 3000');
                sFlag.appendChild(
                    makeSlider('Amplitud de Onda', ship.flagAmp !== undefined ? ship.flagAmp : 1.0, 0, 2.5, 0.05, v => {
                        ship.flagAmp = v;
                    })
                );
                sFlag.appendChild(
                    makeSlider('Velocidad del Viento', ship.flagSpeed !== undefined ? ship.flagSpeed : 1.0, 0.1, 3.0, 0.05, v => {
                        ship.flagSpeed = v;
                    })
                );
                sFlag.appendChild(
                    makeSlider('Inercia / Latigazo al Volar', ship.flagInertia !== undefined ? ship.flagInertia : 1.0, 0, 2.5, 0.05, v => {
                        ship.flagInertia = v;
                    })
                );
                sFlag.appendChild(
                    makeSlider('Pliegues / Brillo de Tela', ship.flagShading !== undefined ? ship.flagShading : 0.35, 0, 1.0, 0.02, v => {
                        ship.flagShading = v;
                    })
                );
                body.appendChild(sFlag);
            }

            // Sombra Pixel-Art para personajes, policias y nave
            const sh = engine.config.shadow;
            const sSh = makeSection('Sombra Pixel-Art (Naves y Policias)');
            sSh.appendChild(
                makeCheckbox('Activar Sombra Pixel-Art', sh.enabled !== false, checked => {
                    sh.enabled = checked;
                })
            );
            sSh.appendChild(
                makeCheckbox('Doble Borde Duro (16-bit)', sh.doublePass !== false, checked => {
                    sh.doublePass = checked;
                })
            );
            sSh.appendChild(
                makeSlider('Desplazamiento X', sh.offsetX, -20, 20, 1, v => { sh.offsetX = v; }, v => Math.round(v) + 'px')
            );
            sSh.appendChild(
                makeSlider('Desplazamiento Y', sh.offsetY, -20, 20, 1, v => { sh.offsetY = v; }, v => Math.round(v) + 'px')
            );
            sSh.appendChild(
                makeSlider('Blur (0 = Pixel puro)', sh.blur, 0, 16, 1, v => { sh.blur = v; }, v => Math.round(v) + 'px')
            );
            sSh.appendChild(
                makeSlider('Opacidad Sombra', sh.opacity, 0, 1, 0.02, v => { sh.opacity = v; }, v => Math.round(v * 100) + '%')
            );

            const colRow = document.createElement('label');
            colRow.className = 'pm-color-row';
            const colLbl = document.createElement('span');
            colLbl.textContent = 'Color de Sombra';
            const colInp = document.createElement('input');
            colInp.type = 'color';
            colInp.className = 'pm-color-input';
            colInp.value = sh.color || '#080418';
            colInp.addEventListener('input', () => {
                sh.color = colInp.value;
                engine.markDirty();
            });
            colRow.appendChild(colLbl);
            colRow.appendChild(colInp);
            sSh.appendChild(colRow);

            body.appendChild(sSh);
        }

        function renderJuegoTab() {
            const game = engine.config.game || (engine.config.game = {
                maxLives: 5,
                powerupsEnabled: true,
                powerupInterval: 9,
                powerupDuration: 8,
                slowFactor: 0.35,
                magnetMult: 3.0,
                powerupSize: 78
            });

            const sVidas = makeSection('Pantalla TV y Reglas');
            sVidas.appendChild(
                makeCheckbox('Adaptar a TV 4:3 (adapttv)', !!game.adapttv, checked => {
                    game.adapttv = checked;
                    engine.applyDisplayMode();
                })
            );
            sVidas.appendChild(
                makeSlider(
                    'Proporcion TV (4:3 = 1.33)',
                    game.tvAspect !== undefined ? game.tvAspect : 1.333,
                    1.0,
                    1.78,
                    0.01,
                    v => {
                        game.tvAspect = v;
                        if (game.adapttv) engine.applyDisplayMode();
                    },
                    v => v.toFixed(2) + ':1'
                )
            );
            sVidas.appendChild(
                makeSlider(
                    'Vidas Maximas',
                    game.maxLives !== undefined ? game.maxLives : 5,
                    1,
                    10,
                    1,
                    v => { game.maxLives = Math.round(v); },
                    v => String(Math.round(v))
                )
            );
            body.appendChild(sVidas);

            const sPow = makeSection('Mejoras Voladoras (Power-Ups)');
            sPow.appendChild(
                makeCheckbox('Activar Mejoras', game.powerupsEnabled !== false, checked => {
                    game.powerupsEnabled = checked;
                })
            );
            sPow.appendChild(
                makeSlider(
                    'Frecuencia de Aparicion',
                    game.powerupInterval !== undefined ? game.powerupInterval : 9,
                    2,
                    30,
                    1,
                    v => { game.powerupInterval = v; },
                    v => Math.round(v) + 's'
                )
            );
            sPow.appendChild(
                makeSlider(
                    'Duracion (Escudo/Slow/Iman)',
                    game.powerupDuration !== undefined ? game.powerupDuration : 8,
                    2,
                    25,
                    1,
                    v => { game.powerupDuration = v; },
                    v => Math.round(v) + 's'
                )
            );
            sPow.appendChild(
                makeSlider(
                    'Velocidad en Slowmode (PJs y Policias)',
                    game.slowFactor !== undefined ? game.slowFactor : 0.35,
                    0.10,
                    0.80,
                    0.05,
                    v => { game.slowFactor = v; },
                    v => Math.round(v * 100) + '%'
                )
            );
            sPow.appendChild(
                makeSlider(
                    'Multiplicador Rango Iman',
                    game.magnetMult !== undefined ? game.magnetMult : 3.0,
                    1.5,
                    5.0,
                    0.25,
                    v => { game.magnetMult = v; },
                    v => v.toFixed(1) + 'x'
                )
            );
            sPow.appendChild(
                makeSlider(
                    'Tamano Iconos Voladores',
                    game.powerupSize !== undefined ? game.powerupSize : 78,
                    44,
                    130,
                    2,
                    v => { game.powerupSize = v; },
                    v => Math.round(v) + 'px'
                )
            );
            body.appendChild(sPow);

            // Botones rapidos para probar cada mejora al instante
            const sTest = makeSection('Probar Mejora Ahora');
            const grid = document.createElement('div');
            grid.className = 'pm-presets';
            [
                ['escudo', 'Activar Escudo'],
                ['vida', 'Dar +1 Vida'],
                ['slowmode', 'Activar Slowmode'],
                ['iman', 'Activar Iman'],
                ['bomba', 'Detonar Bomba']
            ].forEach(([type, label]) => {
                const b = document.createElement('button');
                b.type = 'button';
                b.className = 'pm-btn';
                b.textContent = label;
                b.addEventListener('click', () => {
                    if (typeof mejoras !== 'undefined' && mejoras && typeof avion !== 'undefined' && avion) {
                        mejoras.activate(type, avion.pos);
                        showToast('★ ' + label.toUpperCase());
                    }
                });
                grid.appendChild(b);
            });
            sTest.appendChild(grid);
            body.appendChild(sTest);
        }

        function makeSfxSlider(label, val, onChange, onPreview) {
            const row = document.createElement('div');
            row.className = 'pm-row';
            const top = document.createElement('div');
            top.className = 'pm-label-line';
            const lbl = document.createElement('span');
            lbl.textContent = label;

            const right = document.createElement('span');
            right.className = 'pm-sfx-right';

            const playBtn = document.createElement('button');
            playBtn.type = 'button';
            playBtn.className = 'pm-play-mini';
            playBtn.title = 'Probar sonido';
            playBtn.textContent = '▶';
            playBtn.addEventListener('click', e => {
                e.stopPropagation();
                onPreview();
            });

            const out = document.createElement('span');
            out.className = 'pm-val';
            out.textContent = Math.round(val * 100) + '%';

            right.appendChild(playBtn);
            right.appendChild(out);
            top.appendChild(lbl);
            top.appendChild(right);

            const inp = document.createElement('input');
            inp.type = 'range';
            inp.className = 'pm-range';
            inp.min = '0';
            inp.max = '1.5';
            inp.step = '0.02';
            inp.value = String(val);
            inp.addEventListener('input', () => {
                const nv = parseFloat(inp.value);
                out.textContent = Math.round(nv * 100) + '%';
                onChange(nv);
                engine.markDirty();
            });

            row.appendChild(top);
            row.appendChild(inp);
            return row;
        }

        function renderSonidoTab() {
            const audio = engine.config.audio || (engine.config.audio = {});
            const tracks = audio.tracks || (audio.tracks = {
                pad: 0.70, bass: 0.65, chiptune: 0.62, bells: 0.55
            });
            const sfx = audio.sfx || (audio.sfx = {
                gameStart: 0.90, jump: 0.75, wigPop: 0.90, policeHit: 0.95,
                shieldBlock: 0.85, powerup: 0.90, bomba: 0.95, letters: 0.85, gameOver: 0.90
            });
            const applyVol = () => { if (window.vuelaAudio) window.vuelaAudio.applyVolumes(); };

            // --- MASTER ---
            const sMaster = makeSection('Mezclador General');
            sMaster.appendChild(
                makeCheckbox('Activar Audio (Sonido + Musica)', audio.enabled !== false, checked => {
                    audio.enabled = checked;
                    applyVol();
                })
            );
            sMaster.appendChild(
                makeSlider('Volumen Master', audio.masterVolume ?? 0.78, 0, 1, 0.02, v => {
                    audio.masterVolume = v;
                    applyVol();
                }, v => Math.round(v * 100) + '%')
            );
            sMaster.appendChild(
                makeSlider('Bus Musica (General)', audio.musicVolume ?? 0.45, 0, 1.5, 0.02, v => {
                    audio.musicVolume = v;
                    applyVol();
                }, v => Math.round(v * 100) + '%')
            );
            sMaster.appendChild(
                makeSlider('Bus Efectos SFX (General)', audio.sfxVolume ?? 0.82, 0, 1.5, 0.02, v => {
                    audio.sfxVolume = v;
                    applyVol();
                }, v => Math.round(v * 100) + '%')
            );
            body.appendChild(sMaster);

            // --- PISTAS DE MUSICA ---
            const sTracks = makeSection('Pistas de Musica (Stems)');
            const trackDefs = [
                ['pad', 'Pista: Pads Ambiente Chill'],
                ['bass', 'Pista: Bajo Chill'],
                ['chiptune', 'Pista: Melodia Chiptune Alegre'],
                ['bells', 'Pista: Campanitas / Eco']
            ];
            trackDefs.forEach(([k, label]) => {
                sTracks.appendChild(
                    makeSlider(label, tracks[k] ?? 0.65, 0, 1.5, 0.02, v => {
                        tracks[k] = v;
                        applyVol();
                    }, v => Math.round(v * 100) + '%')
                );
            });
            body.appendChild(sTracks);

            // --- CADA SONIDO INDIVIDUAL (CON BOTON PLAY) ---
            const sSfx = makeSection('Volumen por Sonido (SFX)');
            const sfxDefs = [
                ['gameStart', 'Arrancar Juego', () => window.vuelaAudio && window.vuelaAudio.playGameStart()],
                ['jump', 'Subir Nave', () => window.vuelaAudio && window.vuelaAudio.playJump()],
                ['wigPop', 'Volar Peluca', () => window.vuelaAudio && window.vuelaAudio.playWigPop()],
                ['policeHit', 'Choque Policia', () => window.vuelaAudio && window.vuelaAudio.playPoliceHit()],
                ['shieldBlock', 'Rebote Escudo', () => window.vuelaAudio && window.vuelaAudio.playShieldBlock()],
                ['powerup', 'Agarrar Power-Up', () => window.vuelaAudio && window.vuelaAudio.playPowerup('escudo')],
                ['bomba', 'Explosion Bomba', () => window.vuelaAudio && window.vuelaAudio.playPowerup('bomba')],
                ['letters', 'Elegir Letras / Ranking', () => window.vuelaAudio && window.vuelaAudio.playLetterChange(72)],
                ['gameOver', 'Game Over', () => window.vuelaAudio && window.vuelaAudio.playGameOver()]
            ];
            sfxDefs.forEach(([k, label, previewFn]) => {
                sSfx.appendChild(
                    makeSfxSlider(label, sfx[k] ?? 0.85, v => {
                        sfx[k] = v;
                    }, previewFn)
                );
            });
            body.appendChild(sSfx);
        }

        function renderBody() {
            statusEl = null;
            body.innerHTML = '';
            if (activeTab === 'shader') renderShaderTab();
            else if (activeTab === 'galeria') renderGaleriaTab();
            else if (activeTab === 'nave') renderNaveTab();
            else if (activeTab === 'juego') renderJuegoTab();
            else renderSonidoTab();
        }
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initPanelMaestro);
    } else {
        initPanelMaestro();
    }
})();
