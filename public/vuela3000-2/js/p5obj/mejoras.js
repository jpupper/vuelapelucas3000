/* ============================================================================
   SISTEMA DE MEJORAS (POWER-UPS) — VuelaGame / Vuelapelucas 3000
   ----------------------------------------------------------------------------
   A) escudo   : Inmunidad contra policias (rebote visual con aura)
   B) vida     : Suma +1 vida hasta maxLives (parametrizable, default 5)
   C) slowmode : Ralentiza a los policias (slowFactor, default 0.35x)
   D) iman     : Agranda x3 el rango con el que vuelan las pelucas (magnetMult)
   ============================================================================ */

const MEJORA_DEFS = {
    escudo: {
        label: 'ESCUDO!',
        color: [44, 195, 255],
        accent: [254, 235, 44],
        timed: true
    },
    vida: {
        label: '+1 VIDA!',
        color: [255, 70, 95],
        accent: [245, 171, 208],
        timed: false
    },
    slowmode: {
        label: 'SLOWMODE!',
        color: [154, 83, 241],
        accent: [108, 254, 181],
        timed: true
    },
    iman: {
        label: 'IMAN x3!',
        color: [255, 196, 20],
        accent: [255, 7, 110],
        timed: true
    },
    bomba: {
        label: 'BOMBA!!',
        color: [255, 82, 20],
        accent: [254, 235, 44],
        timed: false
    }
};

const MEJORA_TYPES = ['escudo', 'vida', 'slowmode', 'iman', 'bomba'];

const MEJORA_ANIM_FPS = {
    escudo: 10,
    vida: 6.5,
    slowmode: 5.5,
    iman: 7,
    bomba: 8
};

function getMejoraFrame(type, phaseOffset) {
    if (typeof imgsMejoras === 'undefined' || !imgsMejoras) return null;
    let entry = imgsMejoras[type];
    if (!entry) return null;
    if (entry.imgs && entry.imgs.length > 0) {
        let fps = MEJORA_ANIM_FPS[type] || 7;
        let idx = Math.floor((millis() * 0.001 * fps + (phaseOffset || 0)) % entry.imgs.length);
        if (idx < 0) idx = 0;
        return entry.imgs[idx];
    }
    return entry;
}

class MejoraItem {
    constructor(type, x, y, size) {
        this.type = type;
        this.pos = createVector(x, y);
        this.baseY = y;
        this.size = size || 78;
        this.speedX = -random(3.2, 4.6);
        this.phase = random(TWO_PI);
        this.bobAmp = random(18, 34);
        this.bobFreq = random(0.0025, 0.004);
        this.collected = false;
    }

    update(speedMult) {
        this.pos.x += this.speedX * speedMult;
        this.pos.y = this.baseY + sin(millis() * this.bobFreq + this.phase) * this.bobAmp;
    }

    display() {
        let def = MEJORA_DEFS[this.type];
        let t = millis() * 0.004;
        let pulse = 1 + sin(t * 2.0 + this.phase) * 0.06;
        let s = this.size * pulse;
        let wobble = sin(t * 1.4 + this.phase) * 0.14;

        push();
        translate(this.pos.x, this.pos.y);
        rotate(wobble);

        let img = getMejoraFrame(this.type, this.phase);
        if (img && img.width > 0) {
            let aspect = img.width / img.height;
            let dw = aspect >= 1 ? s : s * aspect;
            let dh = aspect >= 1 ? s / aspect : s;
            let drawIcon = () => {
                drawingContext.imageSmoothingEnabled = false;
                imageMode(CENTER);
                image(img, 0, 0, dw, dh);
                imageMode(CORNER);
                drawingContext.imageSmoothingEnabled = true;
            };
            if (typeof drawWithPixelShadow === 'function') {
                drawWithPixelShadow(drawIcon);
            } else {
                drawIcon();
            }
        } else {
            fill(def.color[0], def.color[1], def.color[2]);
            noStroke();
            ellipse(0, 0, s * 0.7, s * 0.7);
        }
        pop();
    }
}

class MejorasManager {
    constructor() {
        this.items = [];
        this.activeUntil = {
            escudo: 0,
            slowmode: 0,
            iman: 0
        };
        this.activeDuration = {
            escudo: 8000,
            slowmode: 8000,
            iman: 8000
        };
        this.lastSpawnTime = 0;
        this.lastUpdateMs = 0;
        this.shieldFlashUntil = 0;
        this.vidaBurstUntil = 0;
        this.vidaBurstDuration = 2200;
        this.bombBurstUntil = 0;
        this.bombBurstDuration = 1450;
        this.bombOriginX = 0.25;
        this.bombOriginY = 0.5;
        this.callouts = [];
        this.magnetLinks = [];
    }

    getConfig() {
        if (window.vuelaBgEngine && window.vuelaBgEngine.config && window.vuelaBgEngine.config.game) {
            return window.vuelaBgEngine.config.game;
        }
        return {
            maxLives: 5,
            powerupsEnabled: true,
            powerupInterval: 9,
            powerupDuration: 8,
            slowFactor: 0.35,
            magnetMult: 3.0,
            powerupSize: 78
        };
    }

    reset() {
        this.items = [];
        this.activeUntil.escudo = 0;
        this.activeUntil.slowmode = 0;
        this.activeUntil.iman = 0;
        this.lastSpawnTime = millis();
        this.lastUpdateMs = millis();
        this.shieldFlashUntil = 0;
        this.vidaBurstUntil = 0;
        this.bombBurstUntil = 0;
        this.callouts = [];
        this.magnetLinks = [];
        if (window.vuelaBgEngine && window.vuelaBgEngine.setShipFxState) {
            window.vuelaBgEngine.setShipFxState(null);
        }
    }

    // Mantiene los timers congelados mientras el juego esta en PAUSA (I)
    pauseTick() {
        let now = millis();
        if (this.lastUpdateMs > 0) {
            let dt = now - this.lastUpdateMs;
            if (dt > 0 && dt < 500) {
                if (this.activeUntil.escudo > now - dt) this.activeUntil.escudo += dt;
                if (this.activeUntil.slowmode > now - dt) this.activeUntil.slowmode += dt;
                if (this.activeUntil.iman > now - dt) this.activeUntil.iman += dt;
                if (this.vidaBurstUntil > now - dt) this.vidaBurstUntil += dt;
                if (this.bombBurstUntil > now - dt) this.bombBurstUntil += dt;
                this.lastSpawnTime += dt;
            }
        }
        this.lastUpdateMs = now;
    }

    isShieldActive() {
        return millis() < this.activeUntil.escudo;
    }

    isSlowmodeActive() {
        return millis() < this.activeUntil.slowmode;
    }

    isMagnetActive() {
        return millis() < this.activeUntil.iman;
    }

    getSlowFactor() {
        let cfg = this.getConfig();
        return this.isSlowmodeActive() ? constrain(cfg.slowFactor || 0.35, 0.08, 0.9) : 1.0;
    }

    getMagnetMultiplier() {
        let cfg = this.getConfig();
        return this.isMagnetActive() ? Math.max(1.0, cfg.magnetMult || 3.0) : 1.0;
    }

    triggerShieldBlock(x, y) {
        this.shieldFlashUntil = millis() + 360;
        for (let i = 0; i < 16; i++) {
            let c = i % 2 === 0 ? color(44, 215, 255) : color(254, 235, 44);
            particulasColores.push(new Particula(x, y, c, false));
        }
    }

    addMagnetLink(x1, y1, x2, y2) {
        this.magnetLinks.push({ x1, y1, x2, y2, until: millis() + 260 });
    }

    spawnRandom() {
        let cfg = this.getConfig();
        let maxLives = Math.max(1, Math.round(cfg.maxLives || 5));

        // Si ya tiene vidas al maximo, reduce la probabilidad de que salga Vida (pero puede salir)
        let pool = ['escudo', 'slowmode', 'iman', 'bomba', 'escudo', 'slowmode', 'iman', 'bomba'];
        if (vidas < maxLives) {
            pool.push('vida', 'vida');
        } else {
            pool.push('vida');
        }
        let type = random(pool);
        let marginY = Math.min(130, height * 0.16);
        let y = random(marginY, Math.max(marginY + 40, height - marginY));
        this.items.push(new MejoraItem(type, width + 90, y, cfg.powerupSize || 78));
    }

    activate(type, shipPos) {
        let cfg = this.getConfig();
        let durMs = Math.max(1500, (cfg.powerupDuration || 8) * 1000);
        let maxLives = Math.max(1, Math.round(cfg.maxLives || 5));
        let now = millis();
        let def = MEJORA_DEFS[type];
        let textMsg = def.label;
        if (window.vuelaAudio) window.vuelaAudio.playPowerup(type);

        if (type === 'bomba') {
            this.bombBurstUntil = now + this.bombBurstDuration;
            this.bombOriginX = shipPos.x / Math.max(1, width);
            this.bombOriginY = 1.0 - (shipPos.y / Math.max(1, height));

            let pelucasVoladas = 0;
            let policiasDestruidos = 0;

            if (typeof pelus !== 'undefined' && pelus && Array.isArray(pelus.pls)) {
                for (let i = pelus.pls.length - 1; i >= 0; i--) {
                    let p = pelus.pls[i];
                    if (p.type == 0) {
                        if (p.modopeluca == 0) {
                            puntomanager.puntos += 100;
                            p.modopeluca = 1;
                            p.velpeluc2.mult(1.65);
                            p.glitchActive = true;
                            p.glitchStartTime = now;
                            crearParticulasColores(p.pos.x, p.pos.y - p.h / 2, 22);
                            pelucasVoladas++;
                        }
                    } else if (p.type == 1) {
                        crearParticulasRojas(p.pos.x, p.pos.y, 24);
                        for (let k = 0; k < 10; k++) {
                            let c = k % 2 === 0 ? color(254, 235, 44) : color(255, 110, 15);
                            particulasColores.push(new Particula(p.pos.x, p.pos.y, c, false));
                        }
                        pelus.pls.splice(i, 1);
                        policiasDestruidos++;
                    }
                }
            }

            for (let i = 0; i < 32; i++) {
                let c = i % 3 === 0 ? color(254, 235, 44) : (i % 3 === 1 ? color(255, 90, 15) : color(255, 35, 25));
                particulasColores.push(new Particula(shipPos.x, shipPos.y, c, false));
            }

            textMsg = (pelucasVoladas > 0 || policiasDestruidos > 0)
                ? 'BOMBA!! +' + (pelucasVoladas * 100)
                : 'BOMBA!!';
        } else if (type === 'vida') {
            if (vidas < maxLives) {
                vidas = min(vidas + 1, maxLives);
            } else {
                puntomanager.puntos += 300;
                textMsg = 'VIDA MAX +300!';
            }
            this.vidaBurstUntil = now + this.vidaBurstDuration;
            for (let i = 0; i < 24; i++) {
                let c = i % 3 === 0 ? color(255, 230, 50) : (i % 3 === 1 ? color(255, 110, 15) : color(255, 40, 30));
                particulasColores.push(new Particula(shipPos.x, shipPos.y, c, false));
            }
        } else {
            this.activeUntil[type] = now + durMs;
            this.activeDuration[type] = durMs;
            if (type === 'iman') {
                let m = (cfg.magnetMult || 3.0);
                textMsg = 'IMAN x' + (Number.isInteger(m) ? m : m.toFixed(1)) + '!';
            }
            for (let i = 0; i < 22; i++) {
                let c = i % 2 === 0
                    ? color(def.color[0], def.color[1], def.color[2])
                    : color(def.accent[0], def.accent[1], def.accent[2]);
                particulasColores.push(new Particula(shipPos.x, shipPos.y, c, false));
            }
        }

        this.callouts.push({
            text: textMsg,
            x: shipPos.x,
            y: shipPos.y - 50,
            color: def.accent,
            strokeCol: def.color,
            startTime: now,
            duration: 1450
        });
    }

    update(ship) {
        let now = millis();
        this.lastUpdateMs = now;
        let cfg = this.getConfig();

        if (!this.lastSpawnTime) this.lastSpawnTime = now;

        let intervalMs = Math.max(2000, (cfg.powerupInterval || 9) * 1000);
        if (cfg.powerupsEnabled !== false && now - this.lastSpawnTime >= intervalMs) {
            this.lastSpawnTime = now;
            this.spawnRandom();
        }

        let speedMult = pelus ? pelus.getSpeedMultiplier() : 1.0;

        for (let i = this.items.length - 1; i >= 0; i--) {
            let it = this.items[i];
            it.update(speedMult);

            if (ship) {
                let dx = ship.pos.x - it.pos.x;
                let dy = ship.pos.y - it.pos.y;
                let pickR = (ship.w * 0.65) + (it.size * 0.45);
                if (dx * dx + dy * dy <= pickR * pickR) {
                    this.activate(it.type, ship.pos);
                    this.items.splice(i, 1);
                    continue;
                }
            }

            if (it.pos.x < -120) {
                this.items.splice(i, 1);
            }
        }

        for (let i = this.callouts.length - 1; i >= 0; i--) {
            this.callouts[i].y -= 1.1;
            if (now - this.callouts[i].startTime > this.callouts[i].duration) {
                this.callouts.splice(i, 1);
            }
        }

        for (let i = this.magnetLinks.length - 1; i >= 0; i--) {
            if (now > this.magnetLinks[i].until) {
                this.magnetLinks.splice(i, 1);
            }
        }
    }

    displayItems() {
        for (let i = 0; i < this.items.length; i++) {
            this.items[i].display();
        }
    }

    // Sincroniza el estado en tiempo real con el shader GLSL ship_fx.frag (WebGL overlay)
    syncShaderFx(ship) {
        if (!window.vuelaBgEngine || !window.vuelaBgEngine.setShipFxState) return;
        if (!ship) {
            window.vuelaBgEngine.setShipFxState(null);
            return;
        }

        let now = millis();
        let w = Math.max(1, width);
        let h = Math.max(1, height);

        let calcStrength = until => {
            let rem = until - now;
            if (rem <= 0) return 0;
            if (rem < 2000) {
                return 0.45 + 0.55 * (sin(now * 0.024) * 0.5 + 0.5);
            }
            return 1.0;
        };

        let shield = calcStrength(this.activeUntil.escudo);
        let slowmo = calcStrength(this.activeUntil.slowmode);
        let magnet = calcStrength(this.activeUntil.iman);

        let shieldFlash = now < this.shieldFlashUntil ? constrain((this.shieldFlashUntil - now) / 360, 0, 1) : 0;
        let vidaBurst = 0;
        if (now < this.vidaBurstUntil) {
            let frac = constrain((this.vidaBurstUntil - now) / this.vidaBurstDuration, 0, 1);
            // Subida instantanea y caida suave tipo llamarada
            vidaBurst = Math.pow(frac, 0.72);
        }

        let bombBurst = 0;
        if (now < this.bombBurstUntil) {
            let frac = constrain((this.bombBurstUntil - now) / this.bombBurstDuration, 0, 1);
            bombBurst = Math.pow(frac, 0.82);
        }

        let typeMap = { escudo: 1, vida: 2, slowmode: 3, iman: 4, bomba: 5 };
        let itemsArr = [];
        for (let i = 0; i < Math.min(6, this.items.length); i++) {
            let it = this.items[i];
            itemsArr.push([
                it.pos.x / w,
                1.0 - (it.pos.y / h),
                (it.size * 0.56) / h,
                typeMap[it.type] || 1
            ]);
        }

        let shipCfg = (typeof ship.getShipConfig === 'function') ? ship.getShipConfig() : { scale: 1 };
        let sc = shipCfg.scale || 1.0;

        window.vuelaBgEngine.setShipFxState({
            shipX: ship.pos.x / w,
            shipY: 1.0 - (ship.pos.y / h),
            shipRadius: (ship.w * 0.68 * sc) / h,
            shield,
            shieldFlash,
            slowmo,
            magnet,
            magnetRadius: (ship.w * 0.5 * this.getMagnetMultiplier()) / h,
            vidaBurst,
            bombBurst,
            bombX: this.bombOriginX,
            bombY: this.bombOriginY,
            items: itemsArr
        });
    }

    // Solo rayitos magneticos al volar pelucas + texto flotante (las auras las hace ship_fx.frag!)
    displayShipEffects(ship) {
        if (!ship) return;
        let now = millis();

        push();
        if (this.isMagnetActive() && this.magnetLinks.length > 0) {
            for (let l of this.magnetLinks) {
                let frac = constrain((l.until - now) / 260, 0, 1);
                stroke(254, 235, 44, 240 * frac);
                strokeWeight(3);
                let midX = (l.x1 + l.x2) * 0.5 + random(-14, 14);
                let midY = (l.y1 + l.y2) * 0.5 + random(-14, 14);
                line(l.x1, l.y1, midX, midY);
                line(midX, midY, l.x2, l.y2);
            }
            noStroke();
        }

        for (let c of this.callouts) {
            let frac = 1 - (now - c.startTime) / c.duration;
            push();
            textFont(pixelFont);
            textAlign(CENTER, CENTER);
            textSize(24);
            fill(0, 0, 0, 200 * frac);
            text(c.text, c.x + 3, c.y + 3);
            fill(c.color[0], c.color[1], c.color[2], 255 * frac);
            text(c.text, c.x, c.y);
            pop();
        }
        pop();
    }

    // Iconitos de estados activos justo debajo de los corazones
    displayHudIcons() {
        let now = millis();
        let activeList = [];
        ['escudo', 'slowmode', 'iman'].forEach(type => {
            if (now < this.activeUntil[type]) {
                let rem = this.activeUntil[type] - now;
                let total = Math.max(1, this.activeDuration[type] || 8000);
                activeList.push({
                    type,
                    rem,
                    frac: constrain(rem / total, 0, 1)
                });
            }
        });

        if (!activeList.length) return;

        let startX = 48;
        let startY = 166; // justo debajo de los corazones grandes (corazones ocupan y=56..128)
        let boxSize = 44;
        let gap = 14;

        push();
        for (let i = 0; i < activeList.length; i++) {
            let item = activeList[i];
            let def = MEJORA_DEFS[item.type];
            let cx = startX + i * (boxSize + gap);
            let cy = startY;
            let blink = item.rem < 2000 ? (sin(now * 0.028) > 0 ? 1.0 : 0.35) : 1.0;

            // Marco pixel-art oscuro con borde del color de la mejora
            rectMode(CENTER);
            stroke(def.color[0], def.color[1], def.color[2], 240 * blink);
            strokeWeight(3);
            fill(10, 8, 22, 205 * blink);
            rect(cx, cy, boxSize, boxSize, 6);

            // Icono PNG animado de la mejora (pixel-art nitido)
            noStroke();
            let img = getMejoraFrame(item.type, i * 0.7);
            if (img && img.width > 0) {
                let maxIc = boxSize - 10;
                let ratio = Math.min(maxIc / img.width, maxIc / img.height);
                push();
                drawingContext.imageSmoothingEnabled = false;
                tint(255, 255 * blink);
                imageMode(CENTER);
                image(img, cx, cy, img.width * ratio, img.height * ratio);
                imageMode(CORNER);
                drawingContext.imageSmoothingEnabled = true;
                pop();
            } else {
                fill(def.accent[0], def.accent[1], def.accent[2], 230 * blink);
                ellipse(cx, cy, 20, 20);
            }

            // Barra de duracion restante justo debajo del iconito
            let barW = boxSize;
            let barH = 6;
            let barY = cy + boxSize * 0.5 + 8;
            fill(0, 0, 0, 190);
            rect(cx, barY, barW + 2, barH + 2);
            rectMode(CORNER);
            fill(def.accent[0], def.accent[1], def.accent[2], 245 * blink);
            rect(cx - barW * 0.5, barY - barH * 0.5, barW * item.frac, barH);
            rectMode(CENTER);
        }
        pop();
    }
}
