import {test} from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { NodeIO } from '@gltf-transform/core';
import { Flight, Initials, TAU, gap } from './flight.mjs';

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
  f.spawn('policia',f.angle+1,-.01);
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
  f.spawn('policia',f.angle+.22,-.05);
  run(f,1/120);
  assert.equal(f.score,100);
  assert.equal(f.lives,2);
  f.points(400);
  assert.equal(f.lives,3);
});
