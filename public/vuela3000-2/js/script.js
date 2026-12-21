let avion;
let pelus;
let mejoras;
let puntos;
let puntomanager;
let pantalla;
let mflag;

let ltgameover;
let durgameover;
let lttutorial;
let durtutorial = 3000;
let vidas;

let highscore;
let tutorial;
let lastComboScore = 0;
let comboMessageTime = 0;
let showComboMessage = false;

let sh;
let pg;


let seqStart ;
let pixelFont;
let seqAnifinal;
let seqWin;
let seqRankingNombre;
let seqRankingPodio;

let imgsPelus =[];
let imgsPjs =[];
let debugmode = false;
let juegoPausado = false;
window.juegoPausado = false;

let particulasRojas = [];
let particulasColores = [];

let seqRati;
let imgNaveVuelapelu;
let imgNaveCustom = null;
let imgsMejoras = {};

// Tracking nativo de tecla U (independiente de keyIsDown de p5, 100% confiable)
window.vuelaKeyUHeld = false;
window.addEventListener('keydown', function(e) {
  if (e.code === 'KeyU' || e.key === 'u' || e.key === 'U' || e.keyCode === 85) {
    window.vuelaKeyUHeld = true;
  }
}, true);
window.addEventListener('keyup', function(e) {
  if (e.code === 'KeyU' || e.key === 'u' || e.key === 'U' || e.keyCode === 85) {
    window.vuelaKeyUHeld = false;
  }
}, true);
window.addEventListener('blur', function() {
  window.vuelaKeyUHeld = false;
});

window.vuelaSetCustomShipImage = function(dataUrl) {
  if (!dataUrl) {
    imgNaveCustom = null;
    return;
  }
  loadImage(dataUrl, function(loaded) {
    imgNaveCustom = loaded;
  });
};

function hexToRgbaString(hex, alpha) {
  let clean = String(hex || '#080418').replace('#', '');
  if (clean.length === 3) {
    clean = clean[0] + clean[0] + clean[1] + clean[1] + clean[2] + clean[2];
  }
  let num = parseInt(clean, 16);
  if (isNaN(num)) num = 0x080418;
  let r = (num >> 16) & 255;
  let g = (num >> 8) & 255;
  let b = num & 255;
  return 'rgba(' + r + ',' + g + ',' + b + ',' + alpha + ')';
}

function drawWithPixelShadow(drawFn) {
  let sh = (window.vuelaBgEngine && window.vuelaBgEngine.config && window.vuelaBgEngine.config.shadow)
    ? window.vuelaBgEngine.config.shadow
    : { enabled: true, offsetX: 6, offsetY: 8, blur: 0, opacity: 0.85, color: '#080418', doublePass: true };

  if (!sh.enabled) {
    drawFn();
    return;
  }

  let ctx = drawingContext;
  let alpha = typeof sh.opacity === 'number' ? sh.opacity : 0.85;
  let ox = typeof sh.offsetX === 'number' ? sh.offsetX : 6;
  let oy = typeof sh.offsetY === 'number' ? sh.offsetY : 8;
  let blur = typeof sh.blur === 'number' ? sh.blur : 0;

  if (sh.doublePass) {
    ctx.save();
    ctx.shadowColor = hexToRgbaString(sh.color, Math.min(1, alpha * 0.9));
    ctx.shadowBlur = 0;
    ctx.shadowOffsetX = -2;
    ctx.shadowOffsetY = -2;
    drawFn();
    ctx.restore();
  }

  ctx.save();
  ctx.shadowColor = hexToRgbaString(sh.color, alpha);
  ctx.shadowBlur = blur;
  ctx.shadowOffsetX = ox;
  ctx.shadowOffsetY = oy;
  drawFn();
  ctx.restore();
}

function preload(){
  pixelFont = loadFont("font/upheavtt.ttf");
  sh = loadShader("shaders/base.vert","shaders/randombackground.frag");
  seqStart = new pngSequence("img/anistart",3,0);
  seqAnifinal = new pngSequence("img/anifinal",24,0);
  seqRankingNombre = new pngSequence("img/ranking/nombre",20,0);
  seqRankingPodio = new pngSequence("img/ranking/podio",20,0);
  for(let i=0;i<10;i++){
    imgsPjs[i] = loadImage("img/personajes/"+i+".PNG");
  }
  for(let i=0;i<12;i++){
    imgsPelus[i] = loadImage("img/pelucas/"+i+".PNG");
  }
  seqRati = new pngSequence("img/rati",2,0);
  imgNaveVuelapelu = loadImage("img/vuelapelucas/nave-vuelapelu.png");
  imgsMejoras.escudo = new pngSequence("img/mejoras/escudo", 12, 0);
  imgsMejoras.vida = new pngSequence("img/mejoras/vida", 3, 0);
  imgsMejoras.slowmode = new pngSequence("img/mejoras/slowmode", 4, 0);
  imgsMejoras.iman = new pngSequence("img/mejoras/iman", 3, 0);
  imgsMejoras.bomba = new pngSequence("img/mejoras/bomba", 3, 0);
  if (window.vuelaBgEngine && window.vuelaBgEngine.config && window.vuelaBgEngine.config.ship && window.vuelaBgEngine.config.ship.customImagePath) {
    imgNaveCustom = loadImage(window.vuelaBgEngine.config.ship.customImagePath);
  }
  puntomanager = new Puntaje();
}

window.vuelaApplyCanvasResolution = function() {
  if (typeof resizeCanvas !== 'function') return;
  let sz = (window.vuelaBgEngine && window.vuelaBgEngine.getLogicalSize)
    ? window.vuelaBgEngine.getLogicalSize()
    : { w: windowWidth, h: windowHeight };
  resizeCanvas(sz.w, sz.h);
  if (typeof createGraphics === 'function' && !window.vuelaBgEngine?.isReady) {
    if (pg) pg.remove();
    pg = createGraphics(sz.w, sz.h, WEBGL);
    pg.translate(-sz.w / 2, -sz.h / 2);
  }
  if (puntomanager) puntomanager.x = sz.w / 2;
};

const PANTALLA_SLUGS = {
  0: 'inicio',
  1: 'juego',
  2: 'gameover',
  3: 'victoria',
  4: 'tutorial',
  5: 'nombre',
  6: 'ranking',
  7: 'fondo',
  8: 'idle'
};
let _lastSyncedPantalla = null;

function syncUrlWithPantalla(p) {
  if (p === _lastSyncedPantalla) return;
  _lastSyncedPantalla = p;
  let slug = PANTALLA_SLUGS[p];
  if (!slug || typeof window.history === 'undefined' || !window.history.replaceState) return;
  try {
    let url = new URL(window.location.href);
    if (url.searchParams.get('pantalla') !== slug) {
      url.searchParams.set('pantalla', slug);
      window.history.replaceState(null, '', url.pathname + '?' + url.searchParams.toString() + url.hash);
    }
  } catch (_) {}
}

function enterIdleMode() {
  juegoPausado = false;
  window.juegoPausado = false;
  if (highscore && highscore.cancelTimers) highscore.cancelTimers();
  if (window.vuelaBgEngine && window.vuelaBgEngine.setShipFxState) {
    window.vuelaBgEngine.setShipFxState(null);
  }
  pantalla = 8;
  syncUrlWithPantalla(pantalla);
}

function applyInitialScreenFromUrl() {
  let raw = '';
  try {
    let params = new URLSearchParams(window.location.search);
    raw = (params.get('pantalla') || params.get('screen') || params.get('p') || '').trim().toLowerCase();
  } catch (_) {}
  if (!raw && window.location.hash) {
    raw = window.location.hash.replace('#', '').trim().toLowerCase();
  }

  if (raw === 'idle' || raw === '8') {
    enterIdleMode();
    return;
  }
  if (raw === 'fondo' || raw === '4') {
    pantalla = 7;
    syncUrlWithPantalla(pantalla);
    return;
  }
  if (raw === 'juego' || raw === 'game' || raw === 'play' || raw === '2') {
    iniciarJuegoDirecto();
    syncUrlWithPantalla(pantalla);
    return;
  }
  if (raw === 'gameover' || raw === '3') {
    pantalla = 2;
    ltgameover = millis();
    if (highscore && highscore.loadRankings) highscore.loadRankings();
    syncUrlWithPantalla(pantalla);
    return;
  }
  if (raw === 'victoria' || raw === 'win') {
    pantalla = 3;
    syncUrlWithPantalla(pantalla);
    return;
  }
  if (raw === 'tutorial' || raw === '5') {
    pantalla = 4;
    tutorial.start();
    syncUrlWithPantalla(pantalla);
    return;
  }
  if (raw === 'nombre' || raw === 'name' || raw === '6') {
    pantalla = 5;
    highscore.startNameEntry(puntomanager ? puntomanager.puntos : 0);
    syncUrlWithPantalla(pantalla);
    return;
  }
  if (raw === 'ranking' || raw === 'podio' || raw === '7') {
    pantalla = 6;
    highscore.openRankingView();
    syncUrlWithPantalla(pantalla);
    return;
  }

  // Default: pantalla de inicio (0)
  pantalla = 0;
  syncUrlWithPantalla(pantalla);
}

function setup() {
  pixelDensity(1);
  let sz = (window.vuelaBgEngine && window.vuelaBgEngine.getLogicalSize)
    ? window.vuelaBgEngine.getLogicalSize()
    : { w: windowWidth, h: windowHeight };
  createCanvas(sz.w, sz.h);
  avion = new Avion();
  pelus = new Pelus();
  mejoras = new MejorasManager();
  puntomanager.x = width / 2;
  pantalla = 0;
  mflag = true;
  durgameover = 3000;
  vidas = 3;
  
  highscore = new Highscore();
  tutorial = new Tutorial();

  rectMode(CENTER);
  noStroke();
  textFont(pixelFont);
  textSize(40);
  textAlign(CENTER);
  document.getElementById("loading").style.display = "none"
  
  restart();
  applyInitialScreenFromUrl();
}

function  drawShader(){
  if (!pg) {
    pg = createGraphics(width, height, WEBGL);
    pg.translate(-width/2,-height/2);
  }
  sh.setUniform("resolution", [windowWidth, windowHeight]) 
  sh.setUniform("time", millis()*.001) 
  sh.setUniform("mouse", [mouseX / windowWidth, mouseY / windowHeight])
  sh.setUniform("modo",0);
  pg.background(0);
  pg.shader(sh);
  pg.rect(0,0,windowWidth,windowHeight);

  image(pg,0,0,windowWidth,windowHeight);

 // background(255,0,0);
}
function debug(){
  textAlign(CORNER)
  textSize(20 )
  fill(255)
  if(debugmode){
    text("FRAMERATE: "+frameRate().toFixed(2),100,300);
  }
}
function restart() {
  pantalla = 0;
  avion = new Avion();
  puntos = 0;
  pelus = new Pelus();
  durgameover = 3000;
  ltgameover = millis();
  puntomanager.puntos = 0;
  vidas = 3;
  lastComboScore = 0;
  showComboMessage = false;
  particulasRojas = [];
  particulasColores = [];
  juegoPausado = false;
  window.juegoPausado = false;
  if (window._vuelaShipCloth) window._vuelaShipCloth.resetPhysics();
  if (highscore && highscore.cancelTimers) highscore.cancelTimers();
  if (mejoras) mejoras.reset();
}
function iniciarJuegoDirecto() {
  avion = new Avion();
  puntos = 0;
  pelus = new Pelus();
  puntomanager.puntos = 0;
  vidas = 3;
  lastComboScore = 0;
  showComboMessage = false;
  particulasRojas = [];
  particulasColores = [];
  juegoPausado = false;
  window.juegoPausado = false;
  if (window._vuelaShipCloth) window._vuelaShipCloth.resetPhysics();
  if (highscore && highscore.cancelTimers) highscore.cancelTimers();
  if (mejoras) mejoras.reset();
  pantalla = 1;
  if (window.vuelaAudio) window.vuelaAudio.playGameStart();
}
function Perder(){
  pantalla = 2;
  ltgameover = millis();
  if (highscore && highscore.loadRankings) highscore.loadRankings();
  if (window.vuelaAudio) window.vuelaAudio.playGameOver();
}
function Ganar(){
  pantalla = 3;
  ltgameover = millis();
}
function draw() {
  syncUrlWithPantalla(pantalla);
  if (pantalla != 1 && window.vuelaBgEngine && window.vuelaBgEngine.setShipFxState) {
    window.vuelaBgEngine.setShipFxState(null);
  }
  if (window.vuelaAudio) {
    let slowActive = (pantalla == 1 && typeof mejoras !== 'undefined' && mejoras && mejoras.isSlowmodeActive());
    window.vuelaAudio.setAmbientMood(slowActive, juegoPausado || pantalla != 1);
  }
  if (pantalla == 0) {
    dibujarStart();
  }
  if (pantalla == 1) {
    dibujarJuego();
  }
  if (pantalla == 2) {
    dibujarGameOver();
  }
  if (pantalla == 3) {
    dibujarVictoria();
  }
  if (pantalla == 4) {
    dibujarFondo();
    tutorial.update();
    tutorial.display();
  }
  if (pantalla == 5) {
    dibujarFondo();
    highscore.update();
    highscore.display();
  }
  if (pantalla == 6) {
    dibujarFondo();
    highscore.update();
    highscore.display();
  }
  if (pantalla == 7 || pantalla == 8) {
    dibujarFondo();
  }
  /*background(0);
  fill(255,0,0);
  ellipse(mouseX,mouseY,80,80);*/
  if(!mouseIsPressed){
    mflag = true;
  }
 /* if(debugmode){
    debug();
  }*/
  debug();
}

function keyPressed(e){
  if (window.vuelaPanelShouldIgnoreKey && window.vuelaPanelShouldIgnoreKey(e)) {
    return;
  }
  if(key == "d"){
    debugmode = !debugmode;
  }

  // Tecla I: pausa/reanuda la logica del juego manteniendo vivos los shaders y la visual
  if((key === 'i' || key === 'I') && !(e && e.repeat)){
    if (pantalla == 1) {
      juegoPausado = !juegoPausado;
      window.juegoPausado = juegoPausado;
      if (!juegoPausado) {
        if (pelus) pelus.lasttime = millis();
        if (avion) avion.mflag = false;
      }
    }
    return;
  }
  
  if(key == '1') { restart(); return; }
  if(key == '2') { iniciarJuegoDirecto(); return; }
  if(key == '3') { Perder(); return; }
  if(key == '4') { pantalla = 7; return; }
  if(key == '5') { pantalla = 4; tutorial.start(); return; }
  if(key == '6') { pantalla = 5; highscore.startNameEntry(puntomanager ? puntomanager.puntos : 0); return; }
  if(key == '7') { pantalla = 6; highscore.openRankingView(); return; }
  if(key == '8') { enterIdleMode(); return; }

  // Evitar que el auto-repeat del SO dispare clicks/letras repetidas en pantallas de menu o ranking
  if (pantalla != 1 && e && e.repeat) {
    return;
  }
  
  let isKeyU = (key === 'u' || key === 'U' || keyCode === 85);
  if(keyCode === 34 || key === ' ' || key === 'b' || key === 'B' || isKeyU){
    handleButtonPress();
  }
  
  if(keyCode === 33){
    handlePreviousButton();
  }
}

function handleButtonPress() {
  if(pantalla == 1){
    if (!juegoPausado) avion.jump();
  } else if(pantalla == 0){
    pantalla = 4;
    tutorial.start();
    if (window.vuelaAudio) window.vuelaAudio.playGameStart();
  } else if(pantalla == 2){
    if(highscore.checkIfInTop10(puntomanager.puntos)) {
      pantalla = 5;
      highscore.startNameEntry(puntomanager.puntos);
    } else {
      pantalla = 6;
      highscore.openRankingView();
    }
  } else if(pantalla == 3){
    restart();
  } else if(pantalla == 5){
    if (highscore.isEnteringName) {
      highscore.confirmLetter();
    }
  } else if(pantalla == 6){
    if (highscore.canExitRanking()) {
      restart();
    }
  }
}


function handlePreviousButton() {
  if(pantalla == 1){
    if (!juegoPausado) avion.jump();
  } else if(pantalla == 0){
    pantalla = 4;
    tutorial.start();
    if (window.vuelaAudio) window.vuelaAudio.playGameStart();
  } else if(pantalla == 2){
    if(highscore.checkIfInTop10(puntomanager.puntos)) {
      pantalla = 5;
      highscore.startNameEntry(puntomanager.puntos);
    } else {
      pantalla = 6;
      highscore.openRankingView();
    }
  } else if(pantalla == 3){
    restart();
  } else if(pantalla == 5){
    if (highscore.isEnteringName) {
      highscore.previousLetterInput();
    }
  } else if(pantalla == 6){
    if (highscore.canExitRanking()) {
      restart();
    }
  }
}

function mousePressed(e) {
  if (window.vuelaPanelContainsEvent && window.vuelaPanelContainsEvent(e)) {
    return;
  }
  handleButtonPress();
}

function touchPressed(e){
  if (window.vuelaPanelContainsEvent && window.vuelaPanelContainsEvent(e)) {
    return;
  }
  handleButtonPress();
}

function dibujarFondo() {
  if (window.vuelaBgEngine && window.vuelaBgEngine.isReady) {
    clear();
    let diffMult = (pantalla == 1 && pelus) ? pelus.getSpeedMultiplier() : 1.0;
    window.vuelaBgEngine.setGameDifficulty(diffMult);
  } else {
    drawShader();
  }
}

function dibujarMenuInicio() {

}
function drawBarridoText(txt, cx, cy, sz, baseCol, sweepCol, speed) {
  let ctx = drawingContext;
  let spd = speed || 0.95;
  push();
  textFont(pixelFont);
  textAlign(CENTER, CENTER);
  textSize(sz);

  let textH = sz * 0.78;
  let topY = cy - textH * 0.52;

  noStroke();
  fill(baseCol);
  text(txt, cx, cy);

  let phase = (millis() * 0.001 * spd) % 2.0;
  let steps = 8;
  let clipTop, clipH;
  if (phase < 1.0) {
    let q = Math.floor(phase * steps) / steps;
    clipTop = topY;
    clipH = textH * q;
  } else {
    let q = Math.floor((phase - 1.0) * steps) / steps;
    clipTop = topY + textH * q;
    clipH = textH * (1.0 - q);
  }

  if (clipH > 0.5) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, clipTop, width, clipH);
    ctx.clip();
    fill(sweepCol);
    text(txt, cx, cy);
    ctx.restore();
  }
  pop();
}

function dibujarStart(){
  dibujarFondo();
  seqStart.update();
  seqStart.speed = 0.1;
  let size = min(width, height);
  let ox = (width - size) * 0.5;
  let oy = (height - size) * 0.5;

  push();
  drawingContext.imageSmoothingEnabled = false;
  imageMode(CENTER);
  image(seqStart.getActiveImg(), width/2, height/2, size, size);
  imageMode(CORNER);
  drawingContext.imageSmoothingEnabled = true;

  // Cubre limpiamente el viejo START dentro del recuadro crema (sin tocar los bordes animados)
  let boxCX = ox + size * 0.4918;
  let boxCY = oy + size * 0.7574;
  let boxW = size * 0.326;
  let boxH = size * 0.107;
  rectMode(CENTER);
  noStroke();
  fill(255, 240, 231);
  rect(boxCX, boxCY, boxW, boxH);

  // Nuevo START con upheavtt.ttf y barrido vertical estilo Game Over
  drawBarridoText("START", boxCX, boxCY - size * 0.004, size * 0.095, color(15, 12, 22), color(240, 70, 16), 1.0);
  pop();

  if(mouseIsPressed && mflag && !window.vuelaPanelPointerActive){
    pantalla = 1;
    mflag = false;
    if (window.vuelaAudio) window.vuelaAudio.playGameStart();
  }
}
function dibujarJuego() {
  dibujarFondo();
  
  if (!juegoPausado) {
    puntomanager.update();
    avion.update();
    pelus.update();
    pelus.collide(avion);
    if (mejoras) mejoras.update(avion);
    actualizarParticulas();
  } else {
    if (mejoras) mejoras.pauseTick();
  }
  
  if (mejoras) {
    mejoras.syncShaderFx(avion);
    mejoras.displayItems();
  }
  pelus.display();
  avion.display();
  if (mejoras) mejoras.displayShipEffects(avion);
  dibujarParticulas();
  puntomanager.display2();
  dibujarVidas();
  if (mejoras) mejoras.displayHudIcons();

  if (juegoPausado) {
    push();
    textFont(pixelFont);
    textAlign(LEFT, BOTTOM);
    textSize(18);
    let alphaPulse = map(sin(millis() * 0.005), -1, 1, 150, 255);
    fill(0, 0, 0, 150);
    rectMode(CORNER);
    rect(20, height - 48, 172, 32, 6);
    fill(254, 235, 44, alphaPulse);
    text("PAUSA [I]", 32, height - 24);
    pop();
  }
  
  // CAMBIAR AQUI EL VALOR 3000 PARA MODIFICAR CADA CUANTOS PUNTOS SALE EL COMBO
  let maxLivesCfg = (window.vuelaBgEngine && window.vuelaBgEngine.config && window.vuelaBgEngine.config.game)
    ? Math.max(1, Math.round(window.vuelaBgEngine.config.game.maxLives || 5))
    : 5;
  let currentCombo = floor(puntomanager.puntos / 3000);
  if(currentCombo > lastComboScore && puntomanager.puntos >= 3000) {
    lastComboScore = currentCombo;
    vidas = min(vidas + 1, maxLivesCfg);
    showComboMessage = true;
    comboMessageTime = millis();
  }
  
  if(showComboMessage && millis() - comboMessageTime < 2000) {
    push();
    textFont(pixelFont);
    textAlign(CENTER, CENTER);
    let t = millis() * 0.003;
    let pulse = 1 + sin(t * 8) * 0.1;
    let comboText = "COMBO " + (lastComboScore * 3000);

    textSize(68 * pulse);
    fill(0, 0, 0, 210);
    text(comboText, width/2 + 5, height/2 - 95);
    fill(254, 235, 44);
    text(comboText, width/2, height/2 - 100);
    
    textSize(38);
    fill(0, 0, 0, 200);
    text("+1 VIDA", width/2 + 3, height/2 - 27);
    fill(255);
    text("+1 VIDA", width/2, height/2 - 30);
    pop();
  } else if(millis() - comboMessageTime >= 2000) {
    showComboMessage = false;
  }
}

function mostrarMensajeGanador() {
}

function dibujarGameOver() {
  dibujarFondo();
  
  seqAnifinal.speed = 0.2;
  seqAnifinal.update();
  
  let size = min(width, height);
  push();
  drawingContext.imageSmoothingEnabled = false;
  imageMode(CENTER);
  image(seqAnifinal.getActiveImg(), width/2, height/2, size, size);
  imageMode(CORNER);
  drawingContext.imageSmoothingEnabled = true;
  pop();
}

function dibujarVictoria() {
  if (!seqWin) seqWin = new pngSequence("img/win",8,0);
  dibujarFondo();
  
  seqWin.update();
  seqWin.speed = 0.1;
  
  imageMode(CENTER);
  let size;
  if(windowWidth > windowHeight){
    size = windowHeight / 2;
  }else{
    size = windowWidth / 2;
  }
  
  image(seqWin.getActiveImg(), width/2, height/2, size, size);
  imageMode(CORNER);
}

function windowResized(){
  if (typeof window.vuelaApplyCanvasResolution === 'function') {
    window.vuelaApplyCanvasResolution();
  } else {
    resizeCanvas(windowWidth, windowHeight);
    pg = createGraphics(windowWidth, windowHeight, WEBGL);
    pg.translate(-windowWidth/2, -windowHeight/2);
    if (puntomanager) puntomanager.x = windowWidth / 2;
  }
}

function resize(){
  createCanvas(windowWidth, windowHeight);
  pg = createGraphics(windowWidth ,windowHeight,WEBGL);
  pg.translate(-windowWidth/2,-windowHeight/2)
}

function getPamiColor(valor) {
  // Paleta de colores
  var colores = [
    color(254,235,44),    // verde
    color(255,161,8),   // naranja
    color(255,7,78),
    color(239,72,30),           // negro
    color(255,0,0)      // rojo
  ];

  // Asegurarse de que el valor esté en el rango [0, 1]
  valor = constrain(valor, 0, 1);
  
  // Si el valor es exactamente 1, devolver el último color directamente
  if (valor === 1) return colores[colores.length - 1];

  // Determinar los índices de los colores base
  var index1 = floor(valor * (colores.length - 1));
  var index2 = index1 + 1;

  // Calcular el factor de interpolación entre los dos colores base
  var factor = (valor * (colores.length - 1)) - index1;

  // Obtener los colores base
  var color1 = colores[index1];
  var color2 = colores[index2];

  // Interpolar entre los colores base
  return lerpColor(color1, color2, factor);
}


function getPamiColor2(valor) {
  // Paleta de colores
  var colores =[color(44,171,254),color(130,117,154),color(255,118,166)]

  // Asegurarse de que el valor esté en el rango [0, 1]
  valor = constrain(valor, 0, 1);

  // Determinar los índices de los colores base
  var index1 = floor(valor * (colores.length - 1));
  var index2 = min(index1 + 1, colores.length - 1);

  // Calcular el factor de interpolación entre los dos colores base
  var factor = valor * (colores.length - 1) - index1;

  // Obtener los colores base
  var color1 = colores[index1];
  var color2 = colores[index2];

  // Interpolar entre los colores base
  var colorInterpolado = lerpColor(color1, color2, factor);

  return colorInterpolado;
}

function getPamiColor3(valor) {
  // Paleta de colores
  var colores = [
    color(254,235,44),    // verde
    color(255,161,8),   // naranja
    color(255,7,78),
    color(239,72,30),           // negro
    color(255,0,0),
    color(44,171,254),
    color(130,117,154),
    color(255,118,166)      // rojo
  ];

  // Asegurarse de que el valor esté en el rango [0, 1]
  valor = constrain(valor, 0, 1);

  // Determinar los índices de los colores base
  var index1 = floor(valor * (colores.length - 1));
  var index2 = min(index1 + 1, colores.length - 1);

  // Calcular el factor de interpolación entre los dos colores base
  var factor = valor * (colores.length - 1) - index1;

  // Obtener los colores base
  var color1 = colores[index1];
  var color2 = colores[index2];

  // Interpolar entre los colores base
  var colorInterpolado = lerpColor(color1, color2, factor);

  return colorInterpolado;
}


function dibujarVidas() {
    let p = min(8, (width / 2 - 155) / 55);
    let heartSize = p * 9;
    let gap = 12;
    let startX = 62;
    let startY = 92;

    // Mapa 9x9: 'W' = reborde blanco, 'R' = relleno rojo
    const heartMap = [
        '.WW...WW.',
        'WRRW.WRRW',
        'WRRRWRRRW',
        'WRRRRRRRW',
        'WRRRRRRRW',
        '.WRRRRRW.',
        '..WRRRW..',
        '...WRW...',
        '....W....'
    ];

    push();
    rectMode(CORNER);
    noStroke();

    for (let i = 0; i < vidas; i++) {
        let cx = startX + i * (heartSize + gap);
        let cy = startY;
        let ox = cx - heartSize * 0.5;
        let oy = cy - heartSize * 0.5;

        // Sombra pixel-art sutil para que el reborde blanco destaque sobre cualquier fondo
        fill(0, 0, 0, 150);
        for (let r = 0; r < 9; r++) {
            let row = heartMap[r];
            for (let c = 0; c < 9; c++) {
                if (row[c] !== '.') {
                    rect(ox + c * p + 4, oy + r * p + 4, p + 0.5, p + 0.5);
                }
            }
        }

        // Reborde blanco + corazon rojo
        for (let r = 0; r < 9; r++) {
            let row = heartMap[r];
            for (let c = 0; c < 9; c++) {
                let ch = row[c];
                if (ch === 'W') {
                    fill(255, 255, 255);
                    rect(ox + c * p, oy + r * p, p + 0.5, p + 0.5);
                } else if (ch === 'R') {
                    fill(255, 0, 0);
                    rect(ox + c * p, oy + r * p, p + 0.5, p + 0.5);
                }
            }
        }
    }
    pop();
}

// Sistema de partículas
class Particula {
    constructor(_x, _y, _color, _isRed = false) {
        this.pos = createVector(_x, _y);
        this.vel = createVector(random(-8, 8), random(-8, 8));
        this.life = 255;
        this.lifespeed = random(1.5, 2.5); // Reducido para más vida
        this.size = random(15, 25); // Aumentado el tamaño
        this.color = _color;
        this.isRed = _isRed;
    }
    
    update() {
        this.pos.add(this.vel);
        this.life -= this.lifespeed;
        this.size = map(this.life, 255, 0, this.isRed ? 25 : 22, 0); // Tamaño máximo aumentado
    }
    
    display() {
        push();
        noStroke();
        fill(red(this.color), green(this.color), blue(this.color), this.life);
        rectMode(CENTER);
        rect(this.pos.x, this.pos.y, this.size, this.size);
        pop();
    }
    
    isDead() {
        return this.life <= 0;
    }
}

function crearParticulasRojas(_x, _y, cantidad = 15) {
    for (let i = 0; i < cantidad; i++) {
        let c = color(255, random(0, 50), 0);
        particulasRojas.push(new Particula(_x, _y, c, true));
    }
}

function crearParticulasColores(_x, _y, cantidad = 20) {
    for (let i = 0; i < cantidad; i++) {
        let c = getPamiColor3(random(1));
        particulasColores.push(new Particula(_x, _y, c, false));
    }
}

function actualizarParticulas() {
    for (let i = particulasRojas.length - 1; i >= 0; i--) {
        particulasRojas[i].update();
        if (particulasRojas[i].isDead()) {
            particulasRojas.splice(i, 1);
        }
    }
    
    for (let i = particulasColores.length - 1; i >= 0; i--) {
        particulasColores[i].update();
        if (particulasColores[i].isDead()) {
            particulasColores.splice(i, 1);
        }
    }
}

function dibujarParticulas() {
    for (let p of particulasRojas) {
        p.display();
    }
    for (let p of particulasColores) {
        p.display();
    }
}

