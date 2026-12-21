class Highscore {
    constructor() {
        this.podio = new VuelaPodio('2');
        this.rankings = this.podio.entries;
        this.maxRankings = 10;
        this.currentName = ['A', 'A', 'A'];
        this.currentLetterIndex = 0;
        this.isEnteringName = false;
        this.lastLetterChangeTime = 0;
        this.letterCycleInterval = 2000;
        this.currentScore = 0;
        this.firstButtonPress = false;
        this.holdExitDuration = 1000;
        this.holdExitStart = 0;
        this.holdExitProgress = 0;
        this.restartTimer = null;
        this.rankingShownAt = 0;
        this.rankingMinWaitMs = 900;
        this.loadRankings();
    }

    canExitRanking() {
        return (millis() - this.rankingShownAt) >= this.rankingMinWaitMs;
    }

    cancelTimers() {
        if (this.restartTimer) {
            clearTimeout(this.restartTimer);
            this.restartTimer = null;
        }
        this.holdExitStart = 0;
        this.holdExitProgress = 0;
    }

    isKeyUHeld() {
        return !!window.vuelaKeyUHeld || (typeof keyIsDown === 'function' && keyIsDown(85));
    }

    update() {
        let now = performance.now();

        // Mantener apretada la U en la pantalla de RANKING (5 o 6) vuelve a la pantalla INICIAL
        if (this.isKeyUHeld()) {
            if (!this.holdExitStart) {
                this.holdExitStart = now;
            }
            let heldMs = now - this.holdExitStart;
            this.holdExitProgress = constrain(heldMs / this.holdExitDuration, 0, 1);

            // Pausa el contador de 3s mientras mantenes apretada la U para volver
            if (this.isEnteringName && this.firstButtonPress && heldMs > 120) {
                this.lastLetterChangeTime = millis();
            }

            if (heldMs >= this.holdExitDuration) {
                this.cancelTimers();
                this.isEnteringName = false;
                restart();
                return;
            }
        } else {
            this.holdExitStart = 0;
            this.holdExitProgress = 0;
        }

        if(!this.isEnteringName) return;

        if(this.firstButtonPress) {
            let currentTime = millis();
            if(currentTime - this.lastLetterChangeTime > this.letterCycleInterval) {
                this.advanceToNextPosition();
                this.lastLetterChangeTime = currentTime;
            }
        }
    }
    
    display() {
        push();
        textFont(pixelFont);
        textAlign(CENTER, CENTER);
        rectMode(CENTER);

        // Caja CUADRADA ocupando el 100% del alto de la pantalla (ancho = alto)
        let outerS = min(width, height);
        let ox = (width - outerS) * 0.5;
        let oy = (height - outerS) * 0.5;
        let t = millis() * 0.003;

        // 1) Fondo animado pixel-art oficial desde Drive (20 frames cada uno)
        let activeSeq = this.isEnteringName
            ? (typeof seqRankingNombre !== 'undefined' ? seqRankingNombre : null)
            : (typeof seqRankingPodio !== 'undefined' ? seqRankingPodio : null);

        if (activeSeq && activeSeq.imgs && activeSeq.imgs.length > 0) {
            activeSeq.speed = 0.2;
            activeSeq.update();
            let frameImg = activeSeq.getActiveImg();
            if (frameImg && frameImg.width > 0) {
                drawingContext.imageSmoothingEnabled = false;
                imageMode(CENTER);
                image(frameImg, width / 2, height / 2, outerS, outerS);
                imageMode(CORNER);
                drawingContext.imageSmoothingEnabled = true;
            }
        } else {
            fill(53, 53, 53);
            rect(width / 2, height / 2, outerS, outerS);
        }

        // 2A) PANTALLA DE PODIO / LISTA DE LOS 10 MEJORES (pantalla 6)
        if (!this.isEnteringName) {
            let maxToShow = min(this.rankings.length, this.maxRankings);

            if (maxToShow === 0) {
                textSize(outerS * 0.05);
                fill(0, 0, 0, 210);
                text("SIN PUNTAJES TODAVIA", width / 2 + 4, oy + outerS * 0.46 + 4);
                fill(255, 255, 255, 230);
                text("SIN PUNTAJES TODAVIA", width / 2, oy + outerS * 0.46);
            } else if (maxToShow <= 5) {
                // Hasta 5 puntajes: 1 columna gigante ultra legible
                let startY = oy + outerS * 0.295;
                let lineHeight = outerS * 0.078;
                let fontSize = outerS * 0.056;
                textSize(fontSize);

                for (let i = 0; i < maxToShow; i++) {
                    let rank = this.rankings[i];
                    let y = startY + i * lineHeight;
                    let label = (i + 1) + ". " + rank.name + "  " + rank.score;

                    let rankColor;
                    if (i === 0) rankColor = color(254, 235, 44);
                    else if (i === 1) rankColor = color(255, 161, 8);
                    else if (i === 2) rankColor = color(108, 254, 181);
                    else rankColor = color(255);

                    fill(0, 0, 0, 225);
                    text(label, width / 2 + 4, y + 4);
                    fill(rankColor);
                    text(label, width / 2, y);
                }
            } else {
                // 6 a 10 puntajes: 2 columnas grandes (1-5 izquierda, 6-10 derecha) legibles en TV CRT!
                let startY = oy + outerS * 0.288;
                let lineHeight = outerS * 0.076;
                let fontSize = outerS * 0.047;
                let leftColX = ox + outerS * 0.285;
                let rightColX = ox + outerS * 0.72;
                textSize(fontSize);

                for (let i = 0; i < maxToShow; i++) {
                    let rank = this.rankings[i];
                    let col = i < 5 ? 0 : 1;
                    let row = i < 5 ? i : (i - 5);
                    let x = col === 0 ? leftColX : rightColX;
                    let y = startY + row * lineHeight;
                    let label = (i + 1) + ". " + rank.name + " " + rank.score;

                    let rankColor;
                    if (i === 0) rankColor = color(254, 235, 44);
                    else if (i === 1) rankColor = color(255, 161, 8);
                    else if (i === 2) rankColor = color(108, 254, 181);
                    else rankColor = color(255);

                    fill(0, 0, 0, 230);
                    text(label, x + 3.5, y + 3.5);
                    fill(rankColor);
                    text(label, x, y);
                }
            }

            // Indicador inferior mas grande y legible en TV (sin tapar el podio)
            let hintY = oy + outerS * 0.955;
            textSize(outerS * 0.028);
            if (this.holdExitProgress > 0.02) {
                fill(0, 0, 0, 220);
                text("VOLVIENDO AL INICIO...", width / 2 + 3, hintY + 3);
                fill(254, 235, 44);
                text("VOLVIENDO AL INICIO...", width / 2, hintY);
            } else {
                let ready = this.canExitRanking();
                let alphaHint = ready ? map(sin(millis() * 0.005), -1, 1, 165, 255) : 100;
                fill(0, 0, 0, alphaHint * 0.85);
                text("PRESIONA PARA VOLVER", width / 2 + 3, hintY + 3);
                fill(254, 235, 44, alphaHint);
                text("PRESIONA PARA VOLVER", width / 2, hintY);
            }
        }

        // 2B) PANTALLA DE INGRESAR 3 LETRAS (pantalla 5)
        if (this.isEnteringName) {
            // Reemplaza el texto estatico "INGRESA TU NOMBRE" sobre el fondo gris #353535
            // por upheavtt.ttf con el mismo barrido vertical naranja/blanco de Game Over
            let titleY = oy + outerS * 0.5386;
            noStroke();
            fill(53, 53, 53);
            rect(width / 2, titleY, outerS * 0.92, outerS * 0.068);
            if (typeof drawBarridoText === 'function') {
                drawBarridoText("INGRESA TU NOMBRE", width / 2, titleY - outerS * 0.003, outerS * 0.066, color(255), color(240, 70, 16), 1.0);
            } else {
                textSize(outerS * 0.066);
                fill(255);
                text("INGRESA TU NOMBRE", width / 2, titleY);
            }

            // Coordenadas medidas al pixel sobre img/ranking/nombre/1.png (1024x1024):
            // Caja 0 (blanca): 0.3433 | Caja 1 (azul): 0.4995 | Caja 2 (amarilla): 0.6558 | Y: 0.6753
            let boxCentersX = [
                ox + outerS * 0.3433,
                ox + outerS * 0.4995,
                ox + outerS * 0.6558
            ];
            let boxY = oy + outerS * 0.6753;
            let innerW = outerS * 0.122;
            let innerH = outerS * 0.098;

            for (let i = 0; i < 3; i++) {
                let x = boxCentersX[i];
                let isCurrent = (i === this.currentLetterIndex);

                if (isCurrent) {
                    // Resalte sutil dentro del recuadro activo + flechita indicadora abajo
                    let pulse = 1 + sin(t * 7.5) * 0.07;
                    fill(254, 235, 44, 34);
                    rect(x, boxY, innerW, innerH);

                    // Flechita pixel apuntando al casillero activo
                    let arrowY = oy + outerS * 0.772 + sin(t * 7.5) * 3;
                    let aw = outerS * 0.016;
                    fill(254, 235, 44);
                    triangle(x, arrowY - aw * 0.7, x - aw, arrowY + aw * 0.6, x + aw, arrowY + aw * 0.6);

                    textSize(outerS * 0.084 * pulse);
                    fill(0, 0, 0, 210);
                    text(this.currentName[i], x + 3, boxY + 3);
                    fill(254, 235, 44);
                    text(this.currentName[i], x, boxY);
                } else {
                    textSize(outerS * 0.078);
                    fill(0, 0, 0, 190);
                    text(this.currentName[i], x + 3, boxY + 3);
                    fill(255);
                    text(this.currentName[i], x, boxY);
                }
            }

            // Contador 2s debajo de las cajas
            let timeLeft;
            if (!this.firstButtonPress) {
                timeLeft = 2;
            } else {
                timeLeft = max(1, ceil((this.letterCycleInterval - (millis() - this.lastLetterChangeTime)) / 1000));
            }
            textSize(outerS * 0.044);
            fill(0, 0, 0, 200);
            text(timeLeft + "S", width / 2 + 3, oy + outerS * 0.835 + 3);
            fill(255, 161, 8);
            text(timeLeft + "S", width / 2, oy + outerS * 0.835);

            // Indicador + barra de progreso al mantener U para volver al inicio
            let hintY = oy + outerS * 0.905;
            textSize(outerS * 0.022);
            if (this.holdExitProgress > 0.02) {
                fill(0, 0, 0, 200);
                text("VOLVIENDO AL INICIO...", width / 2 + 2, hintY + 2);
                fill(254, 235, 44);
                text("VOLVIENDO AL INICIO...", width / 2, hintY);
            } else {
                fill(0, 0, 0, 180);
                text("TOCA PARA CAMBIAR  /  ESPERA 2S PARA CONFIRMAR", width / 2 + 2, hintY + 2);
                fill(255, 255, 255, 220);
                text("TOCA PARA CAMBIAR  /  ESPERA 2S PARA CONFIRMAR", width / 2, hintY);
            }
        }

        if (this.holdExitProgress > 0.02) {
            let barW = outerS * 0.50;
            let barH = max(8, outerS * 0.018);
            let barY = oy + outerS * 0.945;
            fill(0, 0, 0, 190);
            rect(width / 2, barY, barW + 6, barH + 6);
            rectMode(CORNER);
            fill(254, 235, 44);
            rect(width / 2 - barW / 2, barY - barH / 2, barW * this.holdExitProgress, barH);
            rectMode(CENTER);
        }

        pop();
    }
    
    changeLetter() {
        let charCode = this.currentName[this.currentLetterIndex].charCodeAt(0);
        charCode++;
        if(charCode > 90) charCode = 65;
        this.currentName[this.currentLetterIndex] = String.fromCharCode(charCode);
        if (window.vuelaAudio) window.vuelaAudio.playLetterChange(charCode);
    }
    
    previousLetter() {
        let charCode = this.currentName[this.currentLetterIndex].charCodeAt(0);
        charCode--;
        if(charCode < 65) charCode = 90;
        this.currentName[this.currentLetterIndex] = String.fromCharCode(charCode);
        if (window.vuelaAudio) window.vuelaAudio.playLetterChange(charCode);
    }
    
    advanceToNextPosition() {
        if(!this.isEnteringName) return;
        
        this.currentLetterIndex++;
        this.lastLetterChangeTime = millis();
        
        if(this.currentLetterIndex >= 3) {
            if (window.vuelaAudio) window.vuelaAudio.playLetterLock(true);
            this.saveRanking();
            this.isEnteringName = false;
            this.cancelTimers();
            this.rankingShownAt = millis();
            pantalla = 6;
        } else {
            if (window.vuelaAudio) window.vuelaAudio.playLetterLock(false);
        }
    }
    
    confirmLetter() {
        if(!this.isEnteringName) return;
        
        if(!this.firstButtonPress) {
            this.firstButtonPress = true;
            this.lastLetterChangeTime = millis();
        }
        
        this.changeLetter();
        this.lastLetterChangeTime = millis();
    }
    
    previousLetterInput() {
        if(!this.isEnteringName) return;
        
        if(!this.firstButtonPress) {
            this.firstButtonPress = true;
            this.lastLetterChangeTime = millis();
        }
        
        this.previousLetter();
        this.lastLetterChangeTime = millis();
    }
    
    startNameEntry(score) {
        this.cancelTimers();
        this.loadRankings();
        this.currentScore = score;
        this.isEnteringName = true;
        this.currentLetterIndex = 0;
        this.currentName = ['A', 'A', 'A'];
        this.lastLetterChangeTime = millis();
        this.firstButtonPress = false;
    }

    openRankingView() {
        this.cancelTimers();
        this.isEnteringName = false;
        this.rankingShownAt = millis();
        this.loadRankings();
    }
    
    checkIfInTop10(score) {
        if (this.rankings.length < this.maxRankings) return true;
        let tenth = this.rankings[this.maxRankings - 1];
        return score > (tenth ? (Number(tenth.score) || 0) : 0);
    }
    
    saveRanking() {
        let name = this.currentName.join('');
        let score = Number(this.currentScore) || 0;

        const saved = this.podio.sync({name, score});
        this.rankings = this.podio.entries;
        saved.then(entries => { this.rankings = entries; });
    }

    loadRankings() {
        this.podio.sync().then(entries => { this.rankings = entries; });
    }
}
