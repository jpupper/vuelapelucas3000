import { makeFlag } from './flag.js';
import { impacts } from './impact.js';
import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { TAU, RADIUS, FRAME_COUNTS, gap } from './flight.mjs';
import fondo from '../../public/vuela3000-2/shaders/vuelapelucas-fondo.frag';
import { kaliLayer } from './kali.js';
import tunnel from './tunnel.frag';

const originalPalette = fondo.slice(fondo.indexOf('vec3 pamiColor'), fondo.indexOf('void main'));
const { PI, sin, cos } = Math;
const paint = [0xff1254, 0xffd52b, 0x10e769, 0x26c9ff, 0xff77b0, 0xff651c];
const plane = new T.PlaneGeometry(1, 1);
const flat = color => new T.MeshBasicMaterial({color});
const orbit = (p, a, radius, z) => p.set(cos(a) * radius, sin(a) * radius, z);
const group = parent => {
  const g = new T.Group();
  parent.add(g);
  return g;
};
function mesh(parent, geometry, material) {
  const m = new T.Mesh(geometry, material);
  parent.add(m);
  return m;
}

export async function createWorld(canvas, visual) {
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance' });
  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(60, 1, .12, 140);
  camera.position.z = 12;
  scene.fog = new T.Fog(0x3c2585, 24, 82);
  const uniforms = {
    viewport: {value: new T.Vector2()}, roll:{value:0}, distanceTraveled:{value:0},
    previous:{value:null}, blend:{value:1}, kali:{value:null}, useKali:{value:false}, brightness:{value:1},
    clock:{value:0}, slow:{value:0}, menu:{value:1}, shock:{value:0}
  };
  const drawKali=kaliLayer(renderer,camera,visual,uniforms);
  const backdrop = mesh(scene, new T.PlaneGeometry(2,2), new T.ShaderMaterial({
    uniforms, depthWrite: false, depthTest: false,
    vertexShader: 'void main(){ gl_Position=vec4(position.xy,1.,1.); }',
    fragmentShader: originalPalette + tunnel
  }));
  backdrop.frustumCulled = false;
  backdrop.renderOrder = -100;
  const loader = new GLTFLoader();
  const [ship, pieces, atlas] = await Promise.all([
    loader.loadAsync('../models/NaveVP.glb'),
    loader.loadAsync('../models/VuelaSculta.glb'),
    new T.TextureLoader().loadAsync('flyers.webp')
  ]);
  const hemisphere = new T.HemisphereLight(0xfff8fe, 0x9483fe, 1.87);
  scene.add(hemisphere);
  const key = new T.DirectionalLight(0xfff9e9, 2.05);
  key.position.set(-3,6,5);
  const rim = new T.DirectionalLight(0x8afaff, 2.35);
  rim.position.set(1,2,-4);
  scene.add(key, rim);

  const parts = {};
  pieces.scene.traverse(p => {
    if (!p.isMesh) return;
    p.material.emissiveMap = p.material.map;
    p.material.emissive.setScalar(.28);
    parts[p.name] = p;
  });
  const shipMount = group(scene);
  const model = ship.scene;
  shipMount.add(model);
  const mixer = new T.AnimationMixer(model);
  for (const clip of ship.animations) mixer.clipAction(clip).play();

  model.traverse(o => {

    if (!o.isMesh) return;
    o.frustumCulled = false;
    if (o.name === 'Bandera') {
      o.material = new T.MeshBasicMaterial({map: o.material.map, side: T.DoubleSide});
    } else {
      o.material = new T.MeshStandardMaterial({color:o.material.color, side:T.DoubleSide,
        emissive:o.material.color, emissiveIntensity:.16, roughness:.54});
    }
  });
  const waveFlag=makeFlag(model);
  const track = group(scene);
  const effects = group(track);
  const rings = group(track);
  const guide = new T.LineDashedMaterial({color: 0xfff7df, dashSize: .1, gapSize: .19, transparent:true, opacity:.82});
  const circle = new T.BufferGeometry().setFromPoints(Array.from({length:193}, (_, i) => orbit(new T.Vector3(), i * TAU/192, RADIUS, 0)));
  rings.add(new T.Line(circle,guide).computeLineDistances());
  const trail = new T.InstancedMesh(new T.BoxGeometry(), flat(0xffffff), 25);
  trail.frustumCulled = false;
  track.add(trail);
  const path = [];
  const glint = mesh(track,new T.RingGeometry(.74,.8,40),new T.MeshBasicMaterial({color:0xfff3dd,transparent:true,opacity:.8}));
  const warning = new T.RingGeometry(1.38,1.48,8);
  const red = flat(0xff1449), blue = flat(0x358aff);
  const aura = mesh(track, new T.SphereGeometry(1.42,24,16), new T.ShaderMaterial({
    transparent:true, depthWrite:false, blending:T.AdditiveBlending,
    uniforms:{ glow: {value:new T.Color()} },
    vertexShader: 'varying float edge;void main(){edge=1.-abs((normalMatrix*normal).z);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:'uniform vec3 glow; varying float edge;void main(){gl_FragColor=vec4(glow,.06+pow(edge,2.0));}'
  }));
  const burst = mesh(effects, new T.RingGeometry(.94,1,64), new T.MeshBasicMaterial({color:0xffcc45,transparent:true,depthWrite:false}));
  let blastTime = -10;

  // Three.js comparte estas geometrías entre todos los fotogramas y los personajes.
  const markerGeo = new T.RingGeometry(.80,1,24);
  const markers = [0xff2851,0x49ffbf,0xffeb31].map(c=>flat(c));
  const frames = {};
  for (const [k,n] of Object.entries({...FRAME_COUNTS,policia:2})) {
    frames[k] = Array.from({length:n}, (_,i)=>parts[k+(i+1)]);
  }
  function character(parent, item) {
    const root = group(parent);
    const body = group(root);
    const isWig = item.kind === 'peluca';
    if (isWig) {
      const head = parts['cara'+item.face].clone();
      head.position.y = -7;
      const wig = parts['peluca'+item.wig].clone();
      wig.position.y = 11;
      body.add(head,wig);
    } else body.add(frames[item.kind][0].clone());
    body.scale.setScalar(isWig ? .076 : .078);
    const marker = mesh(root, markerGeo, markers[isWig ? 1 : item.kind === 'policia' ? 0 : 2]);
    marker.visible = false;
    const beacon = isWig ? null : mesh(root,warning,red);
    if (beacon) beacon.visible=false;
    return {root,body,marker,beacon};
  }
  const cast = [
    character(scene,{kind:'peluca',face:0,wig:0}),
    character(scene,{kind:'peluca',face:7,wig:8}),
    character(scene,{kind:'policia'})
  ];
  const actors = new Map();
  function drawActors(f, clock) {
    const live = new Set(f.items);
    for (const [item, actor] of actors) {
      if (live.has(item)) continue;
      track.remove(actor.root);
      actors.delete(item);
    }
    for (const item of f.items) {
      if (!actors.has(item)) actors.set(item, character(track,item));
      const {root,body,marker,beacon} = actors.get(item);
      const a = item.angle, z = item.z;
      const magnet = item.kind === 'peluca' && f.active('iman') && gap(a, f.angle) < f.config.reach*f.config.magnetMult;
      let angle = a;
      if (magnet) angle += Math.atan2(sin(f.angle-a),cos(f.angle-a)) * T.MathUtils.smoothstep(z,-13,0);
      orbit(root.position, angle, RADIUS, z);
      body.rotation.set(.08 * cos(clock*2+a), .28 * sin(clock*2.5+a)-.23*cos(a), .12*sin(clock*3+a)-track.rotation.z);
      const seq = frames[item.kind];
      if (seq) body.children[0].geometry=seq[Math.floor(clock*7)%seq.length].geometry;
      const approaching = z < 0;
      const near = T.MathUtils.smoothstep(z,-15,0);
      marker.visible = approaching && z > -21;
      marker.position.set(0,0,-z-.08);
      marker.scale.setScalar(.10 + near*.18);
      if (item.kind==='peluca') body.children[1].position.y = 11+.6*sin(4*clock+a);
      const power = item.kind !== 'policia' && item.kind !== 'peluca';
      // Al salir del centro se ven un poco agrandados, sin tapar los más cercanos.
      const factor = 1 + .94 * T.MathUtils.smoothstep(-z,0,52);
      if (beacon) {
        beacon.visible = z < 0;
        beacon.scale.setScalar(factor*(power ? 1.13*f.config.powerupSize/90 : 1));
        beacon.rotation.z=clock*(power ? 1 : -.65);
        beacon.material=power ? markers[2] : sin(clock*10)>0 ? red : blue;
      }
      body.scale.setScalar((power ? f.config.powerupSize/1000 : .074)*factor*(power ? 1+.12*sin(clock*6) : 1));
    }
  }

  // Una textura compartida por todos los paneles, con UV por flyer.
  const {cols,aspects,padding} = __FLYER_ATLAS__;
  atlas.colorSpace = T.SRGBColorSpace;
  atlas.anisotropy = Math.min(4,renderer.capabilities.getMaxAnisotropy());
  const art = aspects.map((aspect, i)=>{
    const geometry = plane.clone();
    const uv = geometry.getAttribute('uv');
    for (let j=0;j<uv.count;j++) {
      const x = (i%cols + padding + uv.getX(j)*(1-2*padding))/cols;
      const y = (cols-1-Math.floor(i/cols) + padding + uv.getY(j)*(1-2*padding))/cols;
      uv.setXY(j,x,y);
    }
    return {geometry,aspect};
  });
  const panels = Array.from({length:18}, (_,i)=>{
    const pivot = group(scene);
    const border = mesh(pivot,plane,new T.MeshBasicMaterial({transparent:true,color:paint[i%6],depthWrite:false}));
    const poster = mesh(pivot,plane,new T.MeshBasicMaterial({map:atlas,transparent:true,depthWrite:false}));
    poster.position.z=.03;
    poster.renderOrder=2;
    pivot.visible=false;
    return {pivot,poster,border};
  });
  function drawPosters(scroll,roll,menu) {
    if (!art.length) return;
    panels.forEach(({pivot,poster,border},i)=>{
      const s = scroll - Math.floor(i/6)*13;
      const cycle = Math.floor((s+29)/39);
      const z = s - cycle*39;
      const a = i%6 * TAU/6 + Math.floor(i/6)*.47 + roll + .25*sin(z*.065+scroll*.06);
      const alpha = visual.flyers * T.MathUtils.smoothstep(z,-27,-8) * (1-T.MathUtils.smoothstep(z,5,10));
      pivot.visible = alpha>.01;
      if (!pivot.visible) return;
      const pictureIndex = T.MathUtils.euclideanModulo(i+cycle*panels.length,art.length);
      const pic = art[pictureIndex];
      if (poster.geometry!==pic.geometry) {
        poster.geometry = pic.geometry;
        const h = Math.min(6, 4.5/pic.aspect);
        poster.scale.set(h*pic.aspect,h,1);
        border.scale.set(h*pic.aspect+.24,h+.24,1);
      }
      orbit(pivot.position,a,12.2,z);
      pivot.rotation.set(.54*sin(a),-.67*cos(a),-.32*cos(a*3)+.08*sin(scroll*.3+i));
      border.material.opacity=alpha*.59;
      poster.material.opacity=alpha*.86;
      poster.material.color.setScalar(menu ? .32 : .38);
    });
  }

  // Estrellas y confeti usan una sola llamada de dibujo por conjunto.
  const box = new T.BoxGeometry();
  const instance = new T.Object3D();
  const white = new T.Color(0xfffbdd);
  const stars = new T.InstancedMesh(box, flat(0xffffff), 300);
  scene.add(stars);
  stars.frustumCulled = false;
  const starData = Array.from({length:300},(_,i)=>{
    stars.setColorAt(i,i%3 ? white : new T.Color(paint[i%paint.length]));
    return [Math.random()*TAU, 5+Math.random()*12, Math.random()*76, .02+Math.random()*.05];
  });
  const sparks = new T.InstancedMesh(box,flat(0xffffff),600);
  sparks.frustumCulled=false;
  effects.add(sparks);
  const bits = [], flying = [], missiles=[];
  const fx=impacts(effects);
  const launchPoint=new T.Vector3();
  const targetPoint=police=>orbit(new T.Vector3(),police.angle,RADIUS,police.z);
  function launchWig(body,strike) {
    const target=character(effects,strike.police);
    const end=targetPoint(strike.police);
    target.root.position.copy(end);
    const wig=body.children[1];
    body.parent.updateMatrixWorld(true);
    effects.attach(wig);
    const start=wig.position.clone();
    const mid=start.clone().lerp(end,.5);
    mid.y+=2.6;
    mid.x+=start.x>0 ? -1.1 : 1.1;
    missiles.push({wig,target,strike,curve:new T.QuadraticBezierCurve3(start,mid,end)});
  }
  function drawMissiles(f,dt) {
    for (let i=missiles.length-1;i>=0;i--) {
      const {wig,target,strike,curve}=missiles[i];
      const t=(f.time-strike.start)/strike.duration;
      if (t>=1) {
        effects.remove(wig,target.root);
        missiles.splice(i,1);
        continue;
      }
      target.body.rotation.z=-track.rotation.z+.23*sin(t*24);
      target.body.scale.setScalar(.082+.014*t);
      target.beacon.visible=true;
      target.beacon.material=t% .3<.15 ? red : blue;
      target.beacon.rotation.z=t*6;
      curve.getPoint(t,wig.position);
      wig.rotation.set(t*3,t*4,t*10);
      wig.scale.setScalar(.08+.05*sin(PI*t));
      if(dt) for (let j=0;j<5;j++) {
        curve.getPoint(Math.max(0,t-j*.026),launchPoint);
        bits.push({pos:launchPoint.clone(),vel:new T.Vector3(),life:.27,color:new T.Color(j%2?0xffcc00:0xffffff)});
      }
    }
  }
  function particles(pos, n, red=false) {
    for(let i=0;i<n;i++) {
      const v = new T.Vector3(Math.random()-.5,Math.random()-.5,.25*Math.random());
      bits.push({pos:pos.clone(), vel:v.multiplyScalar(15), life:.3+Math.random()*.44,
        color:new T.Color(red ? 0xff144a : paint[i%6])});
    }
  }
  function feedback(event, item, f) {
    const position = orbit(new T.Vector3(),f.angle,RADIUS,.4);
    if (event==='giro') particles(position,9);
    if (event==='mejora' && item.kind==='bomba') blastTime = f.time;
    if (!item?.kind) return;
    const blast=event==='explosion' || event==='rebote';
    const start=blast ? targetPoint(item) : position;
    const big=event==='escudazo'||event==='rebote'||event==='mejora';
    if (event!=='bloqueo') fx.flash(start,item.kind,blast || event==='escudazo' ? 1.32 : 1.08);
    particles(start,big ? 84 : blast ? 20 : 38,event==='golpe');
    if (big) {
      for (let i=0;i<36;i++) {
        const vel=orbit(new T.Vector3(),TAU*i/36,7.5+Math.random()*6.5,Math.random()*3.2);
        bits.push({pos:start.clone(),vel,life:.58,color:new T.Color(i%2 ? 0xfff8be : 0x5dffff)});
      }
    } else if (event==='peluca') {
      for (let i=0;i<14;i++) {
        const vel=orbit(new T.Vector3(),TAU*i/14,5.5+Math.random()*3.5,Math.random()*2);
        bits.push({pos:start.clone(),vel,life:.42,color:new T.Color(i%2 ? 0xffe640 : 0xff4ea3)});
      }
    }
    if (item.kind==='peluca') {
      const {body} = character(effects,item);
      const root = body.parent;
      root.position.copy(start);
      if (item.strike) launchWig(body,item.strike);
      const spin=Math.abs(start.x)>2 ? -Math.sign(start.x) : (Math.random()>.5 ? 1 : -1);
      flying.push({body,root,age:0,spin,lift:1-.24*Math.max(0,start.y/RADIUS)});
    }
  }
  function drawFx(f,dt) {
    fx.step(dt);
    drawMissiles(f,dt);
    if (dt>0) {
      path.unshift({a:f.angle, t:f.time});
      while (path.length>25 || f.time-path.at(-1).t>.39) path.pop();
    }
    trail.count=path.length;
    path.forEach(({a,t},i)=>{
      orbit(instance.position,a,RADIUS,-.48);
      instance.rotation.set(.1,.1,a);
      instance.scale.setScalar(.145*(1-(f.time-t)/.40));
      instance.updateMatrix();
      trail.setMatrixAt(i,instance.matrix);
      trail.setColorAt(i,new T.Color(i%3===0 ? 0xffc225 : 0x87faff));
    });
    trail.instanceMatrix.needsUpdate=true;
    if (trail.instanceColor) trail.instanceColor.needsUpdate=true;
    orbit(glint.position,f.angle,RADIUS,-.15);
    glint.scale.setScalar(1+.06*sin(clock*7));
    for (let i=flying.length-1;i>=0;i--) {
      const obj=flying[i];
      const t=(obj.age+=dt)/visual.wigTime;
      obj.root.position.z-=dt*1.8;
      obj.body.rotation.z=-track.rotation.z;
      const [head,wig]=obj.body.children;
      if (wig) {
        wig.position.y=11+(112*t-85*t*t)*obj.lift;
        wig.position.x=54*obj.spin*t;
        wig.rotation.z=6*t*obj.spin;
      }
      head.rotation.y=8*t;
      head.position.y=-7-59*t*t;
      obj.body.scale.setScalar(.074*(1-T.MathUtils.smoothstep(t,.61,1)));
      if (t>=1) {effects.remove(obj.root);flying.splice(i,1);}
    }
    if (bits.length>600) bits.splice(0,bits.length-600);
    let n=0;
    for(let i=bits.length-1;i>=0;i--) {
      const b=bits[i];
      b.life-=dt;
      if (b.life<=0) {bits.splice(i,1);continue;}
      b.vel.y-=8*dt;
      b.pos.addScaledVector(b.vel,dt);
      instance.position.copy(b.pos);
      instance.rotation.set(b.life*7,0,b.life*9);
      instance.scale.setScalar(b.life*.3);
      instance.updateMatrix();
      sparks.setMatrixAt(n,instance.matrix);
      sparks.setColorAt(n++,b.color);
    }
    sparks.count=n;
    sparks.instanceMatrix.needsUpdate = true;
    if(sparks.instanceColor) sparks.instanceColor.needsUpdate=true;
    const pulse=f.time-blastTime;
    burst.visible=pulse>=0 && pulse<.84;
    burst.scale.setScalar(pulse*20);
    burst.material.opacity=1-pulse/.84;
    const shield = f.active('escudo');
    aura.visible=shield || f.active('iman');
    orbit(aura.position,f.angle,RADIUS,0);
    aura.material.uniforms.glow.value.set(shield ? 0x28eaff : 0xffc22b);
  }

  let aspect, width, height, ratio=1, scroll=0, clock=0, lastFlight, prevDistance=0;
  function resize() {
    aspect=innerWidth/innerHeight;
    width=14*Math.max(1,aspect);
    height=14*Math.max(1,1/aspect);
    camera.aspect=aspect;
    camera.fov=2*Math.atan(height/24)*180/PI;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(Math.min(1.75,devicePixelRatio,Math.sqrt(2020000/(innerWidth*innerHeight)))*ratio);
    renderer.setSize(innerWidth,innerHeight,false);
    renderer.getDrawingBufferSize(uniforms.viewport.value);
  }
  resize();
  addEventListener('resize',resize);
  let samples=0, elapsed=0, artDistance=0, artClock=0;
  function render(f, mode, dt, preview=0) {
    const previewing = mode==='preview';
    const home = mode === 'inicio' || mode === 'cargando';
    const playing = mode === 'juego' || mode === 'pausa';
    if (f!==lastFlight) {
      lastFlight=f;
      prevDistance=0;
      blastTime=-10;
      for(const o of flying) effects.remove(o.root);
      for (const m of missiles) effects.remove(m.wig,m.target.root);
      fx.clear();
      path.length=bits.length=flying.length=missiles.length=0;
    }
    clock+=dt;
    const advance=playing ? f.distance-prevDistance : previewing ? preview*7 : dt*3.1;
    scroll+=advance;
    artDistance+=advance*visual.rate;
    artClock+=(dt+preview)*visual.rate;
    prevDistance=f.distance;
    mixer.update(dt);
    waveFlag(dt,playing ? f.velocity : .4*sin(clock*2),playing ? f.speed : .8);
    const roll = .27*sin(clock*.73)+.11*sin(clock*.39);
    track.rotation.z=roll*.54;
    uniforms.clock.value=artClock;
    uniforms.menu.value=home ? 1 : 0;
    uniforms.distanceTraveled.value=artDistance;
    uniforms.roll.value=roll;
    uniforms.slow.value=playing && f.active('slowmode') ? 1 : 0;
    uniforms.shock.value=playing ? Math.max(0,(f.hitUntil-f.time-.47)*2.6) : 0;
    drawPosters(scroll,roll,home);
    for (const [i,[a,r,z,s]] of starData.entries()) {
      orbit(instance.position,a+roll*.65,r,(z+scroll)%76-68);
      instance.rotation.set(0,0,0);
      instance.scale.set(s,s,s*(playing ? 16 : 4));
      instance.updateMatrix();
      stars.setMatrixAt(i,instance.matrix);
    }
    stars.instanceMatrix.needsUpdate=true;
    track.visible=playing;
    shipMount.visible=home||playing;
    cast.forEach(({root},i)=>{root.visible=home && (i<2 || aspect>1.45);});
    if (home) {
      const compact = aspect < .9;
      const span = Math.min(width*.312,8.9);
      cast.forEach(({root,body},i)=>{
        const k = i===1 ? 1 : -1;
        const x = compact ? k*5.3 : (i===2 ? .76*span : k*span);
        const y = i===2 ? -4.52 : (compact ? -height*.175 : 2.03+k*.62);
        root.position.set(x,y+sin(clock*1.5+i*4)*.29,0);
        root.scale.setScalar(compact ? .74 : (i===2 ? .91 : Math.min(1.11,aspect*.78)));
        body.rotation.set(.1,-k*.45+.22*sin(clock*1.3+i),k*-.21+sin(clock*1.7)*.09);
        if (i===2) body.children[0].geometry=frames.policia[Math.floor(clock*5)%2].geometry;
      });
      shipMount.position.set(-1, -height*.062 + .17*sin(clock*1.84),0);
      shipMount.rotation.set(.0,1.21,.16+.035*sin(clock*1.21),'ZXY');
      shipMount.scale.setScalar(Math.min(.47,width*.88/31));
      model.position.set(0,-2.35,4.5);
    } else if (playing) {
      drawActors(f,clock);
      drawFx(f,dt);
      const a=f.angle+track.rotation.z;
      const bank= Math.atan(.43*f.velocity);
      orbit(shipMount.position,a,RADIUS,0);
      shipMount.rotation.set(.34, PI-bank,a+PI/2+bank*.35,'ZXY');
      shipMount.scale.setScalar(.194);
      model.position.set(0,-2.3,-1);
      if (f.time - f.lastTurn < .2) shipMount.scale.multiplyScalar(1+.1*sin((f.time-f.lastTurn)*15));
    }
    const pace=playing ? f.speed*(f.active('slowmode') ? f.config.slowFactor : 1) : .65;
    uniforms.brightness.value=visual.brightness;
    drawKali(dt+preview, innerWidth, innerHeight, pace, ratio);
    renderer.render(scene,camera);
    if (dt>0) {
      samples++; elapsed+=dt;
      if (samples>=75) {
        if (elapsed/samples>.033 && ratio>.68) {ratio*=.8;resize();}
        samples=elapsed=0;
      }
    }
  }
  return {render,feedback};
}
