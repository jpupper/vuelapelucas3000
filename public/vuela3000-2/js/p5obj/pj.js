class Pelus {
    constructor() {
      this.pls = [];
      this.lasttime = 0;
      this.duration = 400;
      this.baseDuration = 400;
    }
  
    display() {
      for (let i = this.pls.length - 1; i >= 0; i--) {
        this.pls[i].display();
      }
    }
  
    update() {
      this.updateDifficulty();
      let speedFactor = (typeof mejoras !== 'undefined' && mejoras) ? mejoras.getSlowFactor() : 1.0;
      
      for (let i = this.pls.length - 1; i >= 0; i--) {
        this.pls[i].update();
        if(this.pls[i].pos.x < 0){
          this.pls.splice(i,1);
        }
      }
      // Escala el intervalo de spawn por speedFactor para que en slowmode no se amontonen al terminar
      let effectiveDuration = this.duration / Math.max(0.1, speedFactor);
      if (millis() - this.lasttime > effectiveDuration) {
        this.lasttime = millis();
        this.addParticle(width + 100, random(height));
      }
    }
    
    updateDifficulty() {
      let score = puntomanager.puntos;
      
      let difficultyFactor = 1 + (score / 1000) * 0.5;
      difficultyFactor = constrain(difficultyFactor, 1, 3);
      
      this.duration = this.baseDuration / difficultyFactor;
      this.duration = constrain(this.duration, 150, this.baseDuration);
    }
    
    getSpeedMultiplier() {
      let score = puntomanager.puntos;
      let speedMult = 1 + (score / 1000) * 0.3;
      return constrain(speedMult, 1, 2.5);
    }
  
    addParticle(_x, _y) {
      this.pls.push(new Peluc(_x, _y));
    }
  
    collide(_a) {
      let magnetMult = (typeof mejoras !== 'undefined' && mejoras) ? mejoras.getMagnetMultiplier() : 1.0;
      let shieldOn = (typeof mejoras !== 'undefined' && mejoras && mejoras.isShieldActive());

      for (let i = this.pls.length - 1; i >= 0; i--) {
        let p = this.pls[i];
        if (p.modopeluca != 0) continue;

        let halfRange = (p.type == 0) ? (_a.w / 2) * magnetMult : (_a.w / 2);

        if (_a.pos.x - halfRange < p.pos.x &&
            _a.pos.x + halfRange > p.pos.x &&
            _a.pos.y - halfRange < p.pos.y &&
            _a.pos.y + halfRange > p.pos.y) {
          if (p.type == 0) {
            puntomanager.puntos += 100;
            p.modopeluca = 1;
            p.glitchActive = true;
            p.glitchStartTime = millis();
            crearParticulasColores(p.pos.x, p.pos.y - p.h/2, 20);
            if (window.vuelaAudio) window.vuelaAudio.playWigPop();
            if (magnetMult > 1.01 && typeof mejoras !== 'undefined' && mejoras) {
              mejoras.addMagnetLink(_a.pos.x, _a.pos.y, p.pos.x, p.pos.y - p.h * 0.3);
            }
          } else if (p.type == 1) {
            p.modopeluca = 1;
            p.glitchActive = true;
            p.glitchStartTime = millis();
            if (shieldOn) {
              mejoras.triggerShieldBlock(p.pos.x, p.pos.y);
              if (window.vuelaAudio) window.vuelaAudio.playShieldBlock();
            } else {
              vidas--;
              crearParticulasRojas(_a.pos.x, _a.pos.y, 15);
              if (window.vuelaAudio) window.vuelaAudio.playPoliceHit();
              if(vidas <= 0){
                Perder();
              }
            }
          }
          //this.pls.splice(i, 1);
        }
      }
    }
  }

  class Peluc {
    constructor(_x, _y) {
      this.pos = createVector(_x, _y);
      
      let baseSpeed = random(3, 5);
      let speedMult = pelus.getSpeedMultiplier();
      this.speed = createVector(-baseSpeed * speedMult, 0);
      
      this.accel = createVector(0, 0);
      this.w = 120;
      this.h = 100;
      
      let score = puntomanager.puntos;
      let policeChance = 0.2 + (score / 3000) * 0.3;
      policeChance = constrain(policeChance, 0.2, 0.5);
      this.type = random(1) > policeChance ? 0 : 1;
      this.c1 = this.type == 0 ? color(random(200), 255, random(200)) : color(random(255), 0, 0);
      this.seed = random(5000);


      let stvel = 0.5;
      this.pospeluc = createVector(_x,_y);
      this.velpeluc2 = createVector(random(5,10),-random(0,5));
      this.modopeluca = 0;

      this.pjindex = floor(random(imgsPjs.length));
      this.plindex = floor(random(imgsPelus.length));

      // Glitch animation properties
      this.glitchActive = false;
      this.glitchStartTime = 0;
      this.glitchDuration = 1000; // 1000ms glitch effect
      this.glitchOffsetX = 0;
      this.glitchOffsetY = 0;
      this.glitchScaleX = 1.0;
      this.glitchScaleY = 1.0;

     let imgsc = 0.2;
        if(this.type == 0){
            this.w = imgsPjs[this.pjindex].width*imgsc;
            this.h = imgsPjs[this.pjindex].height*imgsc;
        }else{
            this.w = seqRati.getW()*.2;
            this.h = seqRati.getH()*.2;
        }
        
        this.wpeluca = imgsPelus[this.plindex].width*imgsc;
        this.hpeluca = imgsPelus[this.plindex].height*imgsc;


        //Esto es para la oscilación en y
        this.freq = random(0.001,0.0001);
        this.radio = random(0,10);
        this.oscya = random(TWO_PI);
    }
  
    display() {
      fill(this.c1);
      this.dibujo2();
    }
  
    dibujo1() {
      let cnt = 40;
      let s = 40;
      for (let i = 0; i < cnt; i++) {
        let idx = i * 403;
        let x = this.pos.x + map(noise(this.seed + idx + millis() * 0.001), 0, 1, -s, s);
        let y = this.pos.y + map(noise(this.seed + idx + millis() * 0.001 + 329482), 0, 1, -s, s);
        let cf = lerpColor(this.c1, color(255), noise(this.seed + idx + millis() * 0.001 + 95382));
        fill(cf);
        ellipse(x, y, 10, 10);
      }
    }
    dibujo2(){
      

       // fill(255,255,0);
        //rect(this.pospeluc.x,this.pospeluc.y-this.h,this.w,this.h);
        
         //DIBUJAMOS EL PERSONAJE : 
         /*if(this.type == 0){
            fill(0,255,0);
          }else{
            fill(255,0,0);
          }
        rect(this.pos.x,this.pos.y,this.w,this.h);*/

      //  imgsPjs[this.type].display(this.pos.x,this.pos.y);

      
      fill(255,10);
      //RECTANGULO DE COLISION 
    //  rect(this.pos.x,this.pos.y,this.w,this.h);

      let scimg = 0.2;
      if(this.type == 0){
      imageMode(CENTER);
      /*  image(imgsPjs[this.pjindex],
            this.pos.x,
            this.pos.y,
            imgsPjs[this.pjindex].width*scimg,
            imgsPjs[this.pjindex].height*scimg);
        image(imgsPelus[this.plindex],
            this.pospeluc.x,
            this.pospeluc.y-imgsPjs[this.pjindex].height*scimg,
            imgsPelus[this.plindex].width*scimg,
            imgsPelus[this.plindex].height*scimg)
        imageMode(CORNER);*/

        // Apply glitch effect if active
        let drawX = this.pos.x + this.glitchOffsetX;
        let drawY = this.pos.y + this.glitchOffsetY;
        let drawW = this.w * this.glitchScaleX;
        let drawH = this.h * this.glitchScaleY;
        
        // Draw character with glitch effect
        if(this.glitchActive) {
          // Draw multiple offset copies for glitch effect with scale variation
          push();
          tint(255, 0, 0, 150);
          image(imgsPjs[this.pjindex], drawX - 5, drawY, drawW * 0.95, drawH * 1.05);
          tint(0, 255, 0, 150);
          image(imgsPjs[this.pjindex], drawX + 5, drawY, drawW * 1.05, drawH * 0.95);
          tint(0, 0, 255, 150);
          image(imgsPjs[this.pjindex], drawX, drawY - 5, drawW, drawH);
          pop();
        }
        
        // Draw character with pixel-art shadow
        if (typeof drawWithPixelShadow === 'function') {
          drawWithPixelShadow(() => {
            image(imgsPjs[this.pjindex], drawX, drawY, drawW, drawH);
            image(imgsPelus[this.plindex], this.pospeluc.x, this.pospeluc.y - this.h, this.wpeluca, this.hpeluca);
          });
        } else {
          image(imgsPjs[this.pjindex],
              drawX,
              drawY,
              drawW,
              drawH);
          image(imgsPelus[this.plindex],
              this.pospeluc.x,
              this.pospeluc.y - this.h,
              this.wpeluca,
              this.hpeluca);
        }
    }else{
        //DIBUJAMOS EL PERSONAJE : 
       /*  if(this.type == 0){
            fill(0,255,0);
          }else{
            fill(255,0,0);
          }
        rect(this.pos.x,this.pos.y,this.w,this.h);*/
        seqRati.update();
        imageMode(CENTER);
        
        // Apply glitch effect if active (for police)
        let drawX = this.pos.x + this.glitchOffsetX;
        let drawY = this.pos.y + this.glitchOffsetY;
        let drawW = this.w * this.glitchScaleX;
        let drawH = this.h * this.glitchScaleY;
        
        // Draw police with glitch effect
        if(this.glitchActive) {
          // Draw multiple offset copies for glitch effect with scale variation
          push();
          tint(255, 0, 0, 150);
          image(seqRati.getActiveImg(), drawX - 5, drawY, drawW * 0.95, drawH * 1.05);
          tint(0, 255, 0, 150);
          image(seqRati.getActiveImg(), drawX + 5, drawY, drawW * 1.05, drawH * 0.95);
          tint(0, 0, 255, 150);
          image(seqRati.getActiveImg(), drawX, drawY - 5, drawW, drawH);
          pop();
        }
        
        if (typeof drawWithPixelShadow === 'function') {
          drawWithPixelShadow(() => {
            image(seqRati.getActiveImg(), drawX, drawY, drawW, drawH);
          });
        } else {
          image(seqRati.getActiveImg(), drawX, drawY, drawW, drawH);
        }
        
    }
    imageMode(CORNER);
    
    // Modo DEBUG - dibujar cajas de colisión
    if (debugmode) {
        push();
        noFill();
        stroke(this.type == 0 ? color(0, 255, 0) : color(255, 0, 0));
        strokeWeight(2);
        rectMode(CENTER);
        rect(this.pos.x, this.pos.y, this.w, this.h);
        pop();
    }
    }

    update() {
      this.speed.add(this.accel);

      // En slowmode baja la velocidad tanto a policias como a personajitos
      let speedFactor = (typeof mejoras !== 'undefined' && mejoras) ? mejoras.getSlowFactor() : 1.0;
      this.pos.x += this.speed.x * speedFactor;
      this.pos.y += this.speed.y * speedFactor;

      let t = millis()*this.freq;
      let oscy = sin(t+this.oscya)*this.radio * speedFactor;
      this.pos.add(createVector(0,oscy));   
      
      if(this.modopeluca == 0){
        this.pospeluc.x = this.pos.x;
        this.pospeluc.y = this.pos.y;   
      }else if(this.modopeluca == 1){
        this.pospeluc.x+= this.velpeluc2.x;
        this.pospeluc.y+= this.velpeluc2.y;
      }
      
      // Update glitch animation
      if(this.glitchActive) {
        let elapsed = millis() - this.glitchStartTime;
        if(elapsed < this.glitchDuration) {
          // Generate random glitch offsets and scale variations
          this.glitchOffsetX = random(-15, 15);
          this.glitchOffsetY = random(-15, 15);
          this.glitchScaleX = random(0.85, 1.15);
          this.glitchScaleY = random(0.85, 1.15);
        } else {
          this.glitchActive = false;
          this.glitchOffsetX = 0;
          this.glitchOffsetY = 0;
          this.glitchScaleX = 1.0;
          this.glitchScaleY = 1.0;
        }
      }
    }
  }