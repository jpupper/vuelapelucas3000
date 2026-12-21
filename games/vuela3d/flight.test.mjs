import {test} from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { NodeIO } from '@gltf-transform/core';
import { Flight, Initials, TAU, gap, tuning } from './flight.mjs';
import { galleryPlayer } from './gallery.mjs';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { backgrounds, decode, encode } = require('./settings.cjs');

const config = JSON.parse(readFileSync('public/vuela3000-2/config.json')).game;
function flight() {
  const f = new Flight(config, undefined, () => .85);
  f.items=[];
  f.nextWave=999;
  return f;
}
function run(f, seconds) {
  for(let i=0;i<seconds*120;i++) f.step(1/120);
}
test('el primer giro lleva a pelucas y el botón invierte la marcha',()=>{
  const f=new Flight(config);
  run(f,2.4);
  assert.equal(f.score,200);
  const speed=f.velocity;
  f.turn();
  assert.equal(f.velocity,speed);
  run(f,.2);
  assert.ok(f.velocity>0 && f.velocity<speed);
  run(f,.2);
  assert.ok(f.velocity<0);
  f.turn();
  run(f,.25);
  assert.ok(f.velocity>0);
  assert.ok(gap(.1,TAU-.1)<.201);
});

test('sólo cuenta el cruce del plano y una peluca vale 100',()=>{
  const f=flight();
  f.spawn('peluca',f.angle,-.05);
  f.spawn('policia',f.angle+Math.PI,-.05);
  run(f,.5);
  assert.equal(f.score,100);
  assert.equal(f.lives,3);
});

test('el escudo vence y la policía puede terminar la partida',()=>{
  const f=flight();
  f.collect({kind:'escudo'});
  f.collect({kind:'policia'});
  assert.equal(f.lives,3);
  run(f,8.1);
  for (let i=0;i<3;i++) {
    f.spawn('policia',f.angle,-.02);
    run(f,1);
  }
  assert.equal(f.lives,0);
  const time=f.time;
  run(f,3);
  assert.equal(f.time,time);
});

test('imán y cámara lenta son temporales y no atraen policías',()=>{
  const f=flight();
  f.collect({kind:'iman'});
  f.collect({kind:'slowmode'});
  f.spawn('peluca',f.angle+1,-.01);
  f.spawn('policia',f.angle-1,-.01);
  run(f,1/120);
  assert.equal(f.score,100);
  assert.equal(f.lives,3);
  assert.ok(Math.abs(f.distance-13*.35/120)<1e-6);
  run(f,8);
  assert.ok(!f.active('iman') && !f.active('slowmode'));
});

test('la bomba limpia la pista, respeta las mejoras y suma combo',()=>{
  const f=flight();
  f.score=2800;
  for (const kind of ['peluca','peluca','policia','vida']) f.spawn(kind,0);
  f.collect({kind:'bomba'});
  run(f,.1);
  assert.equal(f.score,3000);
  assert.equal(f.lives,4);
  assert.deepEqual(f.items.map(i=>i.kind),['vida']);
  f.collect({kind:'vida'});
  f.collect({kind:'vida'});
  assert.equal(f.lives,5);
  assert.equal(f.score,3300);
});

test('con un botón se eligen tres letras por tiempo de espera',()=>{
  const input=new Initials();
  input.change(-1);
  assert.equal(input.tick(1.99),false);
  input.change();
  input.change();
  input.tick(2);
  input.tick(2);
  input.change(-1);
  input.tick(2);
  assert.equal(input.letters.join(''),'BAZ');
  assert.equal(input.index,3);
});

test('el GLB conserva los 49 modelos, el volumen y la paleta', async()=>{
  const doc=await new NodeIO().read('public/models/VuelaSculta.glb');
  assert.equal(doc.getRoot().listNodes().length,49);
  assert.equal(doc.getRoot().listTextures().length,1);
  for (const m of doc.getRoot().listMeshes()) {
    const p=m.listPrimitives()[0];
    const a=p.getAttribute('POSITION');
    const max=a.getMax([]), min=a.getMin([]);
    assert.ok(max[0]-min[0]>=15 && max[1]-min[1]>=14 && max[2]-min[2]>=6,m.getName());
    assert.equal(a.getCount(),p.getAttribute('TEXCOORD_0').getCount());
  }
});

test('dos pulsaciones antes de frenar mantienen el impulso y respetan el tope',()=>{
  const f=flight();
  const top=f.velocity;
  f.turn();
  run(f,.1);
  assert.ok(Math.abs(f.velocity-(top-.45))<1e-8);
  f.turn();
  run(f,.5);
  assert.equal(f.velocity,top);
  f.turn();
  run(f,1);
  assert.equal(f.velocity,-top);
});

test('se respetan las vidas, velocidad y frecuencias del panel',()=>{
  const f=new Flight({...config, startLives:2, forward:9, progression:0, police:0,
    powerupsEnabled:false, turnSpeed:1, acceleration:2},undefined,()=>0);
  f.turn();
  run(f,.5);
  assert.ok(Math.abs(f.velocity)<1e-8);
  run(f,15.5);
  assert.equal(f.lives,2);
  assert.ok(Math.abs(f.distance-144)<1e-6);
  assert.ok(f.items.every(i=>i.kind==='peluca'));
});

test('cada partida conserva la dificultad con la que arrancó',()=>{
  const settings={...config, combo:500, startLives:2, maxLives:4, reach:.6, danger:.1};
  const f=new Flight(settings);
  settings.combo=5000;
  settings.reach=.1;
  f.items=[];
  f.spawn('peluca',f.angle+.55,-.05);
  f.spawn('policia',f.angle-.9,-.05);
  run(f,1/120);
  assert.equal(f.score,100);
  assert.equal(f.lives,2);
  f.points(400);
  assert.equal(f.lives,3);
});

test('escudo destruye cada policía una sola vez y la inmunidad de golpe no suma',()=>{
  const f=flight();
  f.collect({kind:'policia'});
  f.collect({kind:'policia'});
  assert.equal(f.score,0);
  f.collect({kind:'escudo'});
  const cop={kind:'policia'};
  f.collect(cop); f.collect(cop);
  f.collect({kind:'policia'});
  assert.equal(f.score,400);
  assert.equal(f.lives,2);
});

test('una peluca alcanza al policía más cercano, incluso al cruzar el cero angular',()=>{
  const f=flight(), events=[];
  f.emit=(event)=>events.push(event);
  const cop=f.spawn('policia',TAU-.1,-4);
  const other=f.spawn('policia',.1,-10);
  const wig=f.spawn('peluca',.1,0);
  f.collect(wig);
  assert.equal(wig.strike.police,cop);
  assert.ok(!other.done);
  assert.equal(f.score,200);
  run(f,.4);
  assert.deepEqual(events,['peluca','rebote']);
  assert.equal(f.lives,3);
  assert.equal(f.score,200);
});

test('un choque simultáneo permite el rebote y un policía lejos no da bonus',()=>{
  const f=flight();
  f.spawn('policia',f.angle,-.05);
  f.spawn('peluca',f.angle,-.05);
  run(f,1/120);
  assert.equal(f.lives,3);
  assert.equal(f.score,200);
  f.spawn('policia',f.angle,-18);
  f.spawn('policia',f.angle+Math.PI,-1);
  f.collect(f.spawn('peluca',f.angle,0));
  assert.equal(f.score,300);
});

test('el avance configurado mueve tanto los personajes como el túnel',()=>{
  const f=flight();
  f.config.forward=20;
  const cop=f.spawn('policia',0,-30);
  run(f,1);
  assert.ok(Math.abs(cop.z+10)<1e-6);
});

test('galería automática rota solo por los shaders elegidos y respeta el intervalo',()=>{
  const play=galleryPlayer();
  const visual={gallery:false,shader:'Falling Colors',intervalArt:10,favorites:['Neon Dance','Heliks','Trypta']};
  assert.equal(play(visual,15),'Falling Colors');
  visual.gallery=true;
  assert.equal(play(visual,0),'Neon Dance');
  assert.equal(play(visual,9.5),'Neon Dance');
  assert.equal(play(visual,1),'Heliks');
  assert.equal(play(visual,10),'Trypta');
  assert.equal(play(visual,10),'Neon Dance');
  visual.favorites=['Heliks'];
  assert.equal(play(visual,25),'Heliks');
});

test('settings encode/decode valida los ajustes completos y rechaza favoritos inválidos',()=>{
  const base=JSON.parse(readFileSync('public/vuela3000-2/config.json'));
  const sample={
    game:{...base.game,...tuning},
    visual:{gallery:true,intervalArt:15,favorites:['Neon Dance','Heliks'],shader:'Falling Colors',brightness:1,rate:1,quality:75,flyers:1,wigTime:1.35},
    audio:{...base.audio,musicVolume:.62,tracks:{pad:.9,bass:1,chiptune:.88,bells:.95},sfx:{...base.audio.sfx}}
  };
  const encoded=encode(sample);
  assert.ok(!Object.values(encoded).includes(undefined));
  const decoded=decode(encoded);
  assert.deepEqual(encode(decoded),encoded);
  assert.equal(decode({...encoded,favorites:[]}),null);
  assert.equal(decode({...encoded,favorites:['Túnel original']}),null);
  assert.equal(decode({...encoded,favorites:['Inexistente']}),null);
  assert.equal(decode({...encoded,startLives:6,maxLives:4}),null);
  assert.ok(backgrounds.length===18);
});
