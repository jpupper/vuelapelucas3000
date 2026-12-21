import { createWorld } from './world.js';
import { Flight, Initials, LABELS, POWERS } from './flight.mjs';
import { GameBoard } from './storage.js';
import { createAudio } from './music.js';
import { config, createPanel, standard, restore } from './panel.js';

const $ = id => document.getElementById(id);
const root = '../vuela3000-2/img/';
const audio=createAudio(config.audio);
const online = new GameBoard('3d');
const practice = new GameBoard('3d-practica');
const scores = () => standard() ? online : practice;
let podio=scores();
let world, flight, mode = 'cargando', screenTime = 0, pending = 0;
let messageUntil = 0, initials, mood = '', lastHud = '', lastScore = -1;
let hold=null;
function cancelHold() {
  hold=null;
  $('exitHint').firstElementChild.style.transform='scaleX(0)';
}
function input(id,delta=1) {
  if (mode!=='ranking') press(delta);
  if ((mode==='nombre' || mode==='ranking') && !hold) hold={id,start:performance.now()};
}
function release(id) {
  if (hold?.id!==id) return;
  const elapsed=performance.now()-hold.start;
  cancelHold();
  if (elapsed>=1000) show('inicio');
  else if (mode==='ranking') press();
}
const animations = {
  inicio: ['anistart',3,5,'PNG'], gameover: ['anifinal',24,11],
  victoria: ['win',8,5,'PNG'], nombre: ['ranking/nombre',20,10], ranking: ['ranking/podio',20,10]
};
const loaded = {};
function animate() {
  if (!animations[mode]) return;
  const [path,count,fps,ext='png'] = animations[mode];
  if (!loaded[mode]) {
    loaded[mode] = Array.from({length:count}, (_,i)=>{
      const img = new Image();
      img.src = root + path + '/' + (i+1) + '.' + ext;
      return img;
    });
  }
  const frame = loaded[mode][Math.floor(screenTime*fps)%count];
  const image = mode === 'inicio' ? $('mark').firstElementChild : $(mode).querySelector('.anim');
  if (image.src !== frame.src && frame.naturalWidth) image.src = frame.src;
}
function show(page) {
  cancelHold();
  $('exitHint').hidden=page!=='nombre' && page!=='ranking';
  $(mode).hidden = true;
  mode = page;
  screenTime = 0;
  document.body.dataset.mode = mode;
  $(mode).hidden = false;
  $('pause').hidden = mode !== 'juego';
  if (document.activeElement instanceof HTMLButtonElement) document.activeElement.blur();
  animate();
}

const descriptions = ['INMUNE','+1 VIDA','LENTO','RANGO X' + config.game.magnetMult,'EXPLOTA'];
const labels = ['ESCUDO','VIDA','RELOJ','IMÁN','BOMBA'];
function icon(kind) {
  const image = new Image();
  image.src = root + 'mejoras/' + kind + '/1.png';
  image.alt = LABELS[kind];
  return image;
}
POWERS.forEach((kind,i)=>{
  const tile = document.createElement('div');
  const caption = document.createElement('span');
  caption.textContent = descriptions[i];
  tile.append(icon(kind),labels[i],caption);
  $('powers').append(tile);
});

function callout(text, duration) {
  $('callout').textContent = text;
  messageUntil = flight.time + duration;
  $('callout').animate([{scale:'1.35',rotate:'-5deg'},{scale:'1',rotate:'0deg'}],{duration:250,easing:'ease-out'});
}
function feedback(event, item, extra) {
  world.feedback(event, item, flight);
  switch (event) {
    case 'peluca':
      audio.playWigPop();
      if (!item.strike && flight.time >= messageUntil) callout('+100',.65);
      break;
    case 'combo': audio.playCombo(); callout('COMBO ' + item + (flight.lives < flight.config.maxLives ? '  +1 VIDA' : ''),1.4); break;
    case 'giro': audio.playJump(); break;
    case 'escudazo': case 'rebote':
      audio.playBlast();
      callout(event==='rebote' ? '¡PELUCA X2! +200' : '¡ESCUDO! +200',1.05);
      break;
    case 'bloqueo': audio.playShieldBlock(); callout('¡BLOQUEO!',.67); break;
    case 'golpe': audio.playPoliceHit(); callout('−1 VIDA',.72); break;
    case 'mejora':
      audio.playPowerup(item.kind);
      callout((item.kind==='vida' && extra ? 'VIDA MÁX.' : LABELS[item.kind]) +
        (extra ? ' +' + extra : item.kind==='iman' ? ' X' + flight.config.magnetMult : ''),1.1);
      break;
  }
}
function hud() {
  if (lastScore !== flight.score) {
    $('counter').textContent = String(flight.score).padStart(4,'0');
    lastScore = flight.score;
  }
  if (flight.time > messageUntil) $('callout').textContent = '';
  $('direction').textContent = flight.time<4 && flight.lastTurn<0 ? 'TOCÁ PARA CAMBIAR EL GIRO' : '';
  const buffs=Object.keys(flight.until).filter(k=>flight.active(k));
  const times=buffs.map(k=>Math.ceil(flight.until[k]-flight.time));
  const stamp=[flight.lives,...buffs,...times].join(',');
  if (stamp===lastHud) return;
  lastHud=stamp;
  $('lives').replaceChildren(...Array.from({length:flight.lives},()=>document.createElement('i')));
  $('buffs').replaceChildren(...buffs.map((k,i)=>{
    const tile=document.createElement('div');
    const timer=document.createElement('small');
    timer.textContent=times[i]+'S';
    tile.append(icon(k),timer);
    return tile;
  }));
}
function launch() {
  podio=scores();
  flight = new Flight(config.game,feedback);
  pending = messageUntil = 0;
  $('callout').textContent='';
  hud();
  show('juego');
  audio.playGameStart();
}
function finish() {
  $('total').textContent = flight.score + ' PTS';
  const won = flight.score >= 10000;
  show(won ? 'victoria' : 'gameover');
  if (won) audio.playRankingVictory();
  else audio.playGameOver();
  podio.sync();
}
function listScores() {
  const rows = $('rows');
  rows.classList.toggle('dense',podio.entries.some(e=>e.score>=100000));
  rows.replaceChildren(...podio.entries.map(({name,score},i)=>{
    const line=document.createElement('div');
    line.textContent=(i+1)+'. '+name+'  '+score;
    return line;
  }));
  $('status').textContent = podio.offline ? 'SIN CONEXIÓN · PODIO LOCAL' : podio===practice ? 'PODIO DE PRÁCTICA' :
    podio.entries.length ? '' : 'TODAVÍA NO HAY PUNTAJES';
}
function ranking(entry) {
  show('ranking');
  if (entry) audio.playRankingVictory();
  podio.sync(entry).then(listScores);
  listScores();
  $('status').textContent = entry ? 'GUARDANDO...' : 'CARGANDO...';
}
function drawLetters() {
  [...$('letters').children].forEach((el,i)=>{
    el.textContent=initials.letters[i];
    el.classList.toggle('current',i===initials.index);
  });
  $('timer').firstElementChild.style.transform = 'scaleX('+initials.remaining/2+')';
}
function press(delta = 1) {
  switch(mode) {
    case 'inicio': show('tutorial'); audio.playJump(); break;
    case 'tutorial': if (screenTime>.18) launch(); break;
    case 'juego': flight.turn(); break;
    case 'pausa': show('juego'); break;
    case 'victoria': if(screenTime>.4) show('gameover'); break;
    case 'gameover':
      if (screenTime < .38) break;
      if (podio.qualifies(flight.score)) {
        initials = new Initials();
        show('nombre');
        audio.playRankingVictory();
        drawLetters();
      } else ranking();
      break;
    case 'nombre':
      initials.change(delta);
      audio.playLetterChange(initials.letters[initials.index].charCodeAt(0));
      drawLetters();
      break;
    case 'ranking': if (screenTime>.6) show('inicio'); break;
  }
}
function pause() {
  if (mode==='juego') show('pausa');
  else if (mode==='pausa') show('juego');
}
$('pause').onclick = pause;
$('play').onclick = $('launch').onclick = $('resume').onclick = () => press();
$('again').onclick = $('abandon').onclick = () => show('inicio');
$('scores').onclick = () => {podio=scores(); ranking();};
function refresh() {
  $('powers').children[3].querySelector('span').textContent='RANGO X'+config.game.magnetMult;
  $('powers').hidden=!config.game.powerupsEnabled;
  $('sound').setAttribute('aria-pressed', String(!config.audio.enabled));
  $('sound').setAttribute('aria-label', config.audio.enabled ? 'Silenciar' : 'Activar sonido');
  audio.applyVolumes();
}
const panel=createPanel(refresh);
$('sound').onclick=()=>{
  config.audio.enabled=!config.audio.enabled;
  refresh();
};
$('full').hidden=!document.fullscreenEnabled;
$('full').onclick = async () => {
  if (document.fullscreenElement) await document.exitFullscreen();
  else await document.documentElement.requestFullscreen();
};
document.addEventListener('fullscreenchange',()=>{
  $('full').setAttribute('aria-label', document.fullscreenElement ? 'Salir de pantalla completa' : 'Pantalla completa');
});
document.addEventListener('pointerdown',e=>{
  if (panel.active || e.button || !e.isPrimary || e.target.closest('button,a')) return;
  e.preventDefault();
  input(e.pointerId);
});
addEventListener('pointerup',e=>release(e.pointerId));
addEventListener('pointercancel',cancelHold);
document.addEventListener('keydown',e=>{
  if (e.ctrlKey || e.altKey || e.metaKey) return;
  if (mode==='cargando') return;
  if (panel.handle(e)) {cancelHold();return;}
  if ((e.code==='Enter' || e.code==='Space') && e.target.closest('button:focus-visible,a:focus-visible')) return;
  const action = ['Space','Enter','KeyB','KeyU','PageDown','PageUp'].includes(e.code);
  if (!action && !['KeyI','Escape'].includes(e.code)) return;
  e.preventDefault();
  if (e.repeat) return;
  if (action) input(e.code,e.code==='PageUp' ? -1 : 1);
  else pause();
});
addEventListener('keyup',e=>release(e.code));
addEventListener('blur',cancelHold);
document.addEventListener('visibilitychange',()=>{
  if (document.hidden && mode==='juego') pause();
  if (audio.ctx && audio.unlocked) {
    if (document.hidden) audio.ctx.suspend();
    else audio.ctx.resume();
  }
});
let last = 0;
function frame(now) {
  const dt = last ? Math.min(.12,(now-last)/1000) : 0;
  last = now;
  if (panel.active) {
    world.render(flight,document.body.classList.contains('preview') ? 'preview' : mode,0,dt);
    requestAnimationFrame(frame);
    return;
  }
  screenTime += dt;
  if (hold) {
    const progress=(performance.now()-hold.start)/1000;
    $('exitHint').firstElementChild.style.transform='scaleX('+Math.min(1,progress)+')';
    if (progress>=1) show('inicio');
  }
  if (mode==='juego') {
    pending+=dt;
    while (pending>=1/120 && flight.lives>0) {
      flight.step(1/120);
      pending-=1/120;
    }
    hud();
    if (flight.lives<=0) finish();
  } else if (mode==='nombre') {
    if (!hold && initials.tick(dt)) {
      const end=initials.index===3;
      if (end) ranking({name:initials.letters.join(''),score:flight.score});
      else audio.playLetterLock(false);
    }
    if (mode==='nombre') drawLetters();
  }
  const slow = flight.active('slowmode');
  audio.setSpeed(flight.speed);
  const current = mode+slow+audio.unlocked;
  if (mood!==current) {
    mood=current;
    audio.setAmbientMood(mode==='juego' && slow, mode!=='juego');
  }
  animate();
  world.render(flight,mode,mode==='pausa' ? 0 : dt);
  requestAnimationFrame(frame);
}

function fail(error) {
  console.error(error);
  $('reason').textContent = 'Revisá tu conexión y si el navegador tiene WebGL 2 disponible.';
  show('error');
}
$('space').addEventListener('webglcontextlost',()=>fail('Se perdió el contexto 3D'));
$('settings').disabled=true;
Promise.all([createWorld($('space'),config.visual),restore()]).then(([result])=>{
  refresh();
  podio=scores();
  online.sync();
  practice.sync();
  $('settings').disabled=false;
  world=result;
  flight=new Flight(config.game);
  show('inicio');
  requestAnimationFrame(frame);
}).catch(fail);
