/* ============================================================================
   TUTORIAL CUADRADO ARCADE — VuelaGame / Vuelapelucas 3000
   - Caja cuadrada (marco x marco) con bordes 100% cuadrados (sin redondeo),
     en linea con las pantallas de RANKING y GAME OVER.
   - Tipografia Upheaval (upheavtt.ttf), texto solido limpio sin parpadeo alternado.
   - Seccion de MEJORAS con los 5 PNGs (Escudo, Vida, Slowmo, Iman, Bomba).
   - Vista previa de la nave perfectamente encuadrada y clipeada dentro del marco.
   ============================================================================ */

class Tutorial {
    constructor() {
        this.startTime = 0;
        this.duration = 4500;
        this.isActive = false;
        this.previewAvion = null;
    }

    start() {
        this.startTime = millis();
        this.isActive = true;
    }

    update() {
        if (!this.isActive) return;

        let elapsedTime = millis() - this.startTime;
        if (elapsedTime > this.duration) {
            this.isActive = false;
            pantalla = 1;
        }
    }

    drawTextShadow(strTxt, x, y, sz, mainCol, alignH, alignV) {
        textSize(sz);
        textAlign(alignH || CENTER, alignV || CENTER);
        let off = max(2, round(sz * 0.08));
        fill(0, 0, 0, 215);
        text(strTxt, x + off, y + off);
        fill(mainCol);
        text(strTxt, x, y);
    }

    drawCardBg(x, y, w, h, accentCol) {
        rectMode(CORNER);
        noStroke();
        fill(12, 10, 24, 220);
        rect(x, y, w, h);

        // Franja superior recta de color de acento (bordes cuadrados)
        fill(accentCol);
        rect(x, y, w, 5);

        noFill();
        stroke(255, 255, 255, 48);
        strokeWeight(2);
        rect(x, y, w, h);
        noStroke();
    }

    drawShipInsideSlot(slotX, slotY, slotW, slotH, t) {
        let ctx = drawingContext;
        let shipCfg = (window.vuelaBgEngine && window.vuelaBgEngine.config && window.vuelaBgEngine.config.ship)
            ? window.vuelaBgEngine.config.ship
            : { mode: 'classic', scale: 1.0, flipX: false, showFire: true };

        let cx = slotX + slotW * 0.5;
        let cy = slotY + slotH * 0.5 + sin(t * 4.5) * min(4, slotH * 0.06);

        ctx.save();
        ctx.beginPath();
        ctx.rect(slotX + 3, slotY + 3, slotW - 6, slotH - 6);
        ctx.clip();

        if (
            shipCfg.mode === 'vuelapelucas' &&
            typeof imgNaveVuelapelu !== 'undefined' &&
            imgNaveVuelapelu &&
            imgNaveVuelapelu.width > 0
        ) {
            let aspect = imgNaveVuelapelu.width / imgNaveVuelapelu.height;
            let maxW = slotW * 0.88;
            let maxH = slotH * 0.56;
            let drawH = min(maxH, maxW / aspect);
            let drawW = drawH * aspect;

            if (!window._vuelaTutorialCloth && typeof window.VuelaShipCloth === 'function') {
                window._vuelaTutorialCloth = new window.VuelaShipCloth(26);
            }
            let cloth = window._vuelaTutorialCloth;
            let previewCfg = Object.assign({}, shipCfg, {
                flagAmp: min(0.85, shipCfg.flagAmp !== undefined ? shipCfg.flagAmp : 0.85)
            });
            let comp = cloth ? cloth.render(imgNaveVuelapelu, drawH, 0, 0, sin(t * 3.0) * 0.05, previewCfg) : null;

            push();
            let pivotShift = drawW * 0.24 * (shipCfg.flipX ? -1 : 1);
            translate(cx + pivotShift, cy);
            if (shipCfg.flipX) scale(-1, 1);

            if (comp && comp.canvas) {
                drawingContext.drawImage(comp.canvas, -comp.pivotX, -comp.pivotY);
            } else {
                imageMode(CENTER);
                image(imgNaveVuelapelu, -drawW * 0.24, 0, drawW, drawH);
                imageMode(CORNER);
            }
            pop();
        } else if (
            shipCfg.mode === 'custom' &&
            typeof imgNaveCustom !== 'undefined' &&
            imgNaveCustom &&
            imgNaveCustom.width > 0
        ) {
            let maxW = slotW * 0.72;
            let maxH = slotH * 0.72;
            let ratio = min(maxW / imgNaveCustom.width, maxH / imgNaveCustom.height);
            let dw = imgNaveCustom.width * ratio;
            let dh = imgNaveCustom.height * ratio;
            push();
            translate(cx, cy);
            if (shipCfg.flipX) scale(-1, 1);
            imageMode(CENTER);
            image(imgNaveCustom, 0, 0, dw, dh);
            imageMode(CORNER);
            pop();
        } else {
            if (!this.previewAvion && typeof Avion === 'function') {
                this.previewAvion = new Avion();
                this.previewAvion.seed = 9999;
            }
            let fitScale = min((slotW * 0.44) / 140, (slotH * 0.56) / 95);
            push();
            translate(cx, cy);
            scale(fitScale);
            if (shipCfg.flipX) scale(-1, 1);

            rectMode(CENTER);
            noStroke();
            for (let i = 0; i < 3; i++) {
                let fx = -66 - i * 16 + sin(t * 9 + i) * 4;
                let fy = sin(t * 7 + i * 2) * 5;
                let fs = 12 - i * 2.5;
                fill(i === 0 ? color(254, 235, 44) : (i === 1 ? color(255, 140, 20) : color(239, 71, 32)));
                rect(fx, fy, fs, fs);
            }

            if (this.previewAvion) {
                let savedScale = shipCfg.scale;
                let savedFlip = shipCfg.flipX;
                shipCfg.scale = 1.0;
                shipCfg.flipX = false;
                this.previewAvion.display2(0, 0);
                shipCfg.scale = savedScale;
                shipCfg.flipX = savedFlip;
            }
            pop();
        }

        ctx.restore();
    }

    display() {
        if (!this.isActive) return;

        let t = millis() * 0.001;
        let elapsedTime = millis() - this.startTime;
        let remainingTime = max(1, ceil((this.duration - elapsedTime) / 1000));
        let progress = constrain(1 - elapsedTime / this.duration, 0, 1);

        // Caja CUADRADA ocupando el 100% del alto de la pantalla (ancho = alto, igual que Start y Game Over)
        let outerS = min(width, height);
        let ox = (width - outerS) * 0.5;
        let oy = (height - outerS) * 0.5;
        let borderB = 10;
        let borderW = 8;
        let inset = borderB + borderW;

        let marco = outerS - inset * 2;
        let panelW = marco;
        let panelH = marco;
        let px = ox + inset;
        let py = oy + inset;
        let pad = marco * 0.032;
        let innerW = panelW - pad * 2;

        push();
        textFont(pixelFont);
        rectMode(CORNER);

        // Marco principal 100% CUADRADO ocupando exactamente outerS x outerS (alto completo)
        noStroke();
        fill(0, 0, 0, 240);
        rect(ox, oy, outerS, outerS);
        fill(255, 255, 255, 245);
        rect(ox + borderB, oy + borderB, outerS - borderB * 2, outerS - borderB * 2);
        fill(24, 18, 46, 244);
        rect(px, py, panelW, panelH);

        // Barra superior recta de tiempo restante
        fill(45, 36, 78);
        rect(px + pad, py + pad * 0.45, innerW, 7);
        fill(254, 235, 44);
        rect(px + pad, py + pad * 0.45, innerW * progress, 7);

        // --- HEADER ---
        let headerY = py + pad * 0.85;
        let headerH = panelH * 0.11;
        this.drawTextShadow(
            "COMO JUGAR",
            px + pad,
            headerY + headerH * 0.52,
            marco * 0.056,
            color(254, 235, 44),
            LEFT,
            CENTER
        );

        // Contador cuadrado a la derecha
        let badgeS = headerH * 0.86;
        let badgeX = px + panelW - pad - badgeS;
        let badgeY = headerY + (headerH - badgeS) * 0.5;
        fill(10, 8, 22, 235);
        stroke(255, 161, 8);
        strokeWeight(3);
        rect(badgeX, badgeY, badgeS, badgeS);
        noStroke();
        this.drawTextShadow(
            str(remainingTime),
            badgeX + badgeS * 0.5,
            badgeY + badgeS * 0.52,
            badgeS * 0.72,
            color(255, 214, 44),
            CENTER,
            CENTER
        );

        // --- FILA 1: OBJETIVOS (2 tarjetas cuadradas lado a lado) ---
        let row1Y = headerY + headerH + pad * 0.45;
        let row1H = panelH * 0.255;
        let colGap = pad * 0.65;
        let halfW = (innerW - colGap) * 0.5;

        // Tarjeta 1A: Vola Pelucas
        this.drawCardBg(px + pad, row1Y, halfW, row1H, color(4, 186, 101));
        let txtL1 = px + pad + halfW * 0.06;
        this.drawTextShadow("VOLA", txtL1, row1Y + row1H * 0.30, halfW * 0.118, color(108, 254, 181), LEFT, CENTER);
        this.drawTextShadow("PELUCAS", txtL1, row1Y + row1H * 0.53, halfW * 0.118, color(254, 235, 44), LEFT, CENTER);
        this.drawTextShadow("+100 PTS", txtL1, row1Y + row1H * 0.77, halfW * 0.082, color(255), LEFT, CENTER);

        if (imgsPjs && imgsPjs.length > 0 && imgsPelus && imgsPelus.length > 0) {
            let iconX = px + pad + halfW * 0.79;
            let iconY = row1Y + row1H * 0.64 + sin(t * 4) * 3;
            let maxH = row1H * 0.44;
            let sc = min(maxH / imgsPjs[0].height, (halfW * 0.30) / imgsPjs[0].width);
            let cw = imgsPjs[0].width * sc;
            let ch = imgsPjs[0].height * sc;

            imageMode(CENTER);
            image(imgsPjs[0], iconX, iconY, cw, ch);

            let pw = imgsPelus[0].width * sc;
            let ph = imgsPelus[0].height * sc;
            let lift = (t * 42) % (row1H * 0.30);
            let pAlpha = map(lift, 0, row1H * 0.30, 255, 30);
            push();
            tint(255, pAlpha);
            image(imgsPelus[0], iconX, iconY - ch * 0.55 - lift, pw, ph);
            pop();
            imageMode(CORNER);
        }

        // Tarjeta 1B: Esquiva Policia
        let card2X = px + pad + halfW + colGap;
        this.drawCardBg(card2X, row1Y, halfW, row1H, color(239, 71, 32));
        let txtL2 = card2X + halfW * 0.06;
        this.drawTextShadow("ESQUIVA", txtL2, row1Y + row1H * 0.30, halfW * 0.118, color(255, 95, 105), LEFT, CENTER);
        this.drawTextShadow("POLICIA", txtL2, row1Y + row1H * 0.53, halfW * 0.118, color(255), LEFT, CENTER);
        this.drawTextShadow("-1 VIDA", txtL2, row1Y + row1H * 0.77, halfW * 0.082, color(255, 161, 8), LEFT, CENTER);

        if (seqRati) {
            seqRati.update();
            let ratiImg = seqRati.getActiveImg();
            let iconX = card2X + halfW * 0.80;
            let iconY = row1Y + row1H * 0.55 + sin(t * 5) * 3.5;
            let maxH = row1H * 0.56;
            let sc = min(maxH / seqRati.getH(), (halfW * 0.30) / seqRati.getW());
            imageMode(CENTER);
            image(ratiImg, iconX, iconY, seqRati.getW() * sc, seqRati.getH() * sc);
            imageMode(CORNER);
        }

        // --- FILA 2: MEJORAS (5 mini-tarjetas cuadradas) ---
        let row2Y = row1Y + row1H + pad * 0.55;
        let row2H = panelH * 0.32;
        this.drawCardBg(px + pad, row2Y, innerW, row2H, color(154, 83, 241));

        this.drawTextShadow(
            "AGARRA LAS MEJORAS",
            px + panelW * 0.5,
            row2Y + row2H * 0.15,
            marco * 0.034,
            color(254, 235, 44),
            CENTER,
            CENTER
        );

        let powerups = [
            { key: 'escudo',   title: 'ESCUDO', desc: 'INMUNE',  col: color(44, 195, 255) },
            { key: 'vida',     title: 'VIDA',   desc: '+1 VIDA', col: color(255, 90, 115) },
            { key: 'slowmode', title: 'SLOWMO', desc: 'LENTO',   col: color(108, 254, 181) },
            { key: 'iman',     title: 'IMAN',   desc: 'RANGO X' + mejoras.getConfig().magnetMult, col: color(254, 235, 44) },
            { key: 'bomba',    title: 'BOMBA',  desc: 'EXPLOTA', col: color(255, 130, 35) }
        ];

        let mGap = pad * 0.38;
        let mPadX = pad * 0.55;
        let itemW = (innerW - mPadX * 2 - mGap * (powerups.length - 1)) / powerups.length;
        let itemTop = row2Y + row2H * 0.27;
        let itemH = row2H * 0.66;

        for (let i = 0; i < powerups.length; i++) {
            let p = powerups[i];
            let ix = px + pad + mPadX + i * (itemW + mGap);

            fill(24, 20, 44, 225);
            stroke(red(p.col), green(p.col), blue(p.col), 180);
            strokeWeight(2);
            rect(ix, itemTop, itemW, itemH);
            noStroke();

            let iconSize = min(itemW * 0.64, itemH * 0.46);
            let icX = ix + itemW * 0.5;
            let icY = itemTop + itemH * 0.33 + sin(t * 3.8 + i * 1.1) * 2.2;
            let img = (typeof getMejoraFrame === 'function') ? getMejoraFrame(p.key, i * 0.5) : null;
            if (img && img.width > 0) {
                let ratio = min(iconSize / img.width, iconSize / img.height);
                drawingContext.imageSmoothingEnabled = false;
                imageMode(CENTER);
                image(img, icX, icY, img.width * ratio, img.height * ratio);
                imageMode(CORNER);
                drawingContext.imageSmoothingEnabled = true;
            } else {
                fill(p.col);
                ellipse(icX, icY, iconSize * 0.7, iconSize * 0.7);
            }

            this.drawTextShadow(
                p.title,
                ix + itemW * 0.5,
                itemTop + itemH * 0.70,
                min(itemH * 0.16, itemW * 0.19),
                p.col,
                CENTER,
                CENTER
            );
            this.drawTextShadow(
                p.desc,
                ix + itemW * 0.5,
                itemTop + itemH * 0.88,
                min(itemH * 0.115, itemW * 0.145),
                color(235, 235, 245),
                CENTER,
                CENTER
            );
        }

        // --- FILA 3: NAVE ENCUADRADA + CONTROLES (bordes cuadrados) ---
        let row3Y = row2Y + row2H + pad * 0.55;
        let row3H = (py + panelH - pad * 0.75) - row3Y;
        this.drawCardBg(px + pad, row3Y, innerW, row3H, color(254, 235, 44));

        let shipSlotW = innerW * 0.55;
        let shipSlotH = row3H - 14;
        let shipSlotX = px + pad + 8;
        let shipSlotY = row3Y + 9;

        fill(18, 14, 36, 225);
        stroke(255, 255, 255, 35);
        strokeWeight(1);
        rect(shipSlotX, shipSlotY, shipSlotW, shipSlotH);
        noStroke();
        this.drawShipInsideSlot(shipSlotX, shipSlotY, shipSlotW, shipSlotH, t);

        let ctrlW = innerW - shipSlotW - 12;
        let ctrlCenterX = px + pad + shipSlotW + 8 + ctrlW * 0.5;
        this.drawTextShadow(
            "APRETA",
            ctrlCenterX,
            row3Y + row3H * 0.28,
            min(row3H * 0.23, ctrlW * 0.145),
            color(254, 235, 44),
            CENTER,
            CENTER
        );
        this.drawTextShadow(
            "PARA VOLAR",
            ctrlCenterX,
            row3Y + row3H * 0.53,
            min(row3H * 0.22, ctrlW * 0.135),
            color(254, 235, 44),
            CENTER,
            CENTER
        );
        this.drawTextShadow(
            "U - ESPACIO - CLICK",
            ctrlCenterX,
            row3Y + row3H * 0.79,
            min(row3H * 0.13, ctrlW * 0.082),
            color(255),
            CENTER,
            CENTER
        );

        pop();
    }
}
