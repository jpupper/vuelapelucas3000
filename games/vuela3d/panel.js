import { tuning } from './flight.mjs';
import { groups, backgrounds } from './kali.js';
import base from '../../public/vuela3000-2/config.json';

const $=id=>document.getElementById(id);
const key='vuela.3d.panel.v1';
const defaults={
  game:{...base.game,...tuning},
  visual:{shader:'Falling Colors',brightness:1,rate:1,quality:75,flyers:1,wigTime:1.35},
  audio:base.audio
};
const profiles={
  Tranqui:{startLives:5,forward:10,progression:.6,police:.12,reach:.54,immunity:1.4,powerupInterval:6},
  Arcade:{},
  Difícil:{startLives:2,forward:17,progression:1.5,police:.32,reach:.36,interval:.55,powerupInterval:13}
};
const tabs={
  Vuelo:[
    'Órbita',
    ['turnSpeed','Velocidad de giro',.6,2.4,.05,' rad/s'],
    ['acceleration','Aceleración y frenado',2,12,.25,' rad/s²'],
    ['forward','Avance por el túnel',8,24,1,' m/s'],
    ['progression','Aumento con el puntaje',0,2,.1,'×'],
    'Personajes',
    ['interval','Tiempo entre apariciones',.35,1.5,.01,' s'],
    ['police','Proporción inicial de polis',0,.6,.01,'%'],
    ['reach','Alcance sobre pelucas',.2,.7,.01,' rad'],
    ['danger','Radio del golpe policial',.12,.5,.01,' rad'],
    'Vidas',
    ['startLives','Al empezar',1,8,1],
    ['maxLives','Máximo de vidas',1,8,1],
    ['immunity','Protección tras un golpe',.25,3,.01,' s'],
    ['combo','Puntos para ganar una vida',500,10000,500]
  ],
  Mejoras:[
    'Objetos en la pista',
    ['powerupsEnabled','Activar mejoras'],
    ['powerupInterval','Tiempo entre mejoras',3,30,1,' s'],
    ['powerupSize','Tamaño y alcance',45,135,5,' px'],
    'Efectos',
    ['powerupDuration','Duración de los efectos',2,25,1,' s'],
    ['slowFactor','Velocidad en cámara lenta',.1,.95,.05,'%'],
    ['magnetMult','Alcance del imán',1,8,.5,'×']
  ],
  Fondos:[
    'Escena',
    ['shader','Fondo del túnel',groups],
    ['brightness','Brillo del fondo',.15,1.5,.05,'%'],
    ['rate','Velocidad del fondo',0,2,.05,'×'],
    ['quality','Resolución de Kali',{'Píxeles':{'25':'Baja','75':'Media','180':'Alta','350':'Muy alta'}}],
    'Efectos',
    ['flyers','Opacidad de los flyers',0,1,.05,'%'],
    ['wigTime','Vuelo de la peluca',.7,2.5,.05,' s']
  ],
  Audio:[
    'Mezcla',['enabled','Activar sonido'],
    ['masterVolume','Volumen general',0,1,.01,'%'],
    ['musicVolume','Música',0,1,.01,'%'],
    ['sfxVolume','Efectos',0,1,.01,'%'],
    'Instrumentos',
    ...Object.keys(base.audio.tracks).map((k,i)=>['tracks.'+k,['Pad','Bajo','Chiptune','Campanas'][i],0,2,.01,'%']),
    'Sonidos del juego',
    ...Object.keys(base.audio.sfx).map((k,i)=>['sfx.'+k,['Despegue','Giro','Peluca','Golpe','Escudo','Mejora','Bomba','Letras','Final'][i],0,1,.01,'%'])
  ]
};
const area={Vuelo:'game',Mejoras:'game',Fondos:'visual',Audio:'audio'};
const path=(target,name)=>name.includes('.') ? [target[name.split('.')[0]],name.split('.')[1]] : [target,name];
function choices(data) {
  return Object.values(data).flatMap(values=>Array.isArray(values) ? values : Object.keys(values));
}
export const config=structuredClone(defaults);
try {
  const stored=JSON.parse(localStorage.getItem(key));
  if (stored) for (const [tab,fields] of Object.entries(tabs)) for (const field of fields) {
    if (typeof field==='string') continue;
    const [name,,min,max,step]=field;
    const [target,k]=path(config[area[tab]],name);
    const value=stored[name];
    if (typeof target[k]!==typeof value) continue;
    if (typeof min==='object' ? choices(min).includes(String(value)) :
      step ? Number.isFinite(value) && value>=min && value<=max && Math.abs((value-min)/step-Math.round((value-min)/step))<1e-6 :
      typeof value==='boolean') target[k]=value;
  }
} catch {}
config.game.startLives=Math.min(config.game.startLives,config.game.maxLives);
function persist() {
  const stored={};
  for (const [tab,fields] of Object.entries(tabs)) for (const field of fields) {
    if (typeof field==='string') continue;
    const [target,k]=path(config[area[tab]],field[0]);
    stored[field[0]]=target[k];
  }
  try { localStorage.setItem(key,JSON.stringify(stored)); return true; } catch { return false; }
}
function profile() {
  return Object.keys(profiles).find(name=>{
    const game={...defaults.game,...profiles[name]};
    return Object.keys(game).every(k=>game[k]===config.game[k]);
  });
}
export const standard=()=>profile()==='Arcade';
function el(tag,text,parent) {
  const node=document.createElement(tag);
  if (text!=null) node.textContent=text;
  parent.append(node);
  return node;
}
export function createPanel(refresh) {
  const dialog=$('controls'), fields=$('fields');
  let tab='Vuelo', before, volatile=false;
  const buttons={};
  function notice() {
    for (const button of fields.querySelectorAll('.profiles button')) {
      button.setAttribute('aria-pressed',button.textContent===profile());
    }
    $('notice').textContent=(standard() ? 'Arcade · Podio online.' : (profile()||'Personalizado')+' · Podio local.')+
      ' La dificultad se aplica en la próxima partida.';
  }
  function control(field) {
    const [name,title,min,max,step,unit='']=field;
    const [target,k]=path(config[area[tab]],name);
    const row=el('label',null,fields);
    row.htmlFor='opt-'+name;
    el('span',title,row);
    const select=typeof min==='object';
    const out=step ? el('output',null,row) : null;
    const input=el(select?'select':'input',null,row);
    input.id=row.htmlFor;
    if (select) {
      for (const [heading,items] of Object.entries(min)) {
        const group=el('optgroup',null,input);
        group.label=heading;
        if (Array.isArray(items)) for (const title of items) group.append(new Option(title,title));
        else for (const [id,title] of Object.entries(items)) group.append(new Option(title,id));
      }
      input.value=target[k];
    } else if (step) {
      Object.assign(input,{type:'range',min,max,step,value:target[k]});
    } else {
      input.type='checkbox';
      input.checked=target[k];
    }
    function display() {
      if (out) out.value=(unit==='%' ? Math.round(target[k]*100) : target[k].toLocaleString('es-AR'))+unit;
    }
    input.oninput=()=>{
      target[k]=step || name==='quality' ? Number(input.value) : select ? input.value : input.checked;
      if (config.game.startLives>config.game.maxLives) {
        const other=name==='startLives'?'maxLives':'startLives';
        config.game[other]=target[k];
        const sibling=$('opt-'+other);
        sibling.value=target[k];
        sibling.parentNode.querySelector('output').value=target[k];
      }
      display();
      refresh();
      notice();
    };
    display();
    if (name==='shader') {
      const switcher=el('div',null,fields);
      switcher.className='switcher';
      for (const [title,delta] of [['‹ ANTERIOR',-1],['SIGUIENTE ›',1]]) {
        el('button',title,switcher).onclick=()=>{
          input.selectedIndex=(input.selectedIndex+delta+backgrounds.length)%backgrounds.length;
          input.oninput();
        };
      }
    }
  }
  function draw() {
    fields.replaceChildren();
    dialog.dataset.tab=tab;
    document.body.classList.toggle('preview',tab==='Fondos');
    for (const [name,button] of Object.entries(buttons)) button.setAttribute('aria-pressed',tab===name);
    if (tab==='Vuelo') {
      const presets=el('div',null,fields);
      presets.className='profiles';
      for (const [name,values] of Object.entries(profiles)) {
        el('button',name,presets).onclick=()=>{
          Object.assign(config.game,defaults.game,values);
          refresh();
          draw();
        };
      }
    }
    for (const field of tabs[tab]) {
      if (typeof field==='string') el('h3',field,fields);
      else control(field);
    }
    fields.scrollTop=0;
    notice();
  }
  for (const name of Object.keys(tabs)) {
    const button=buttons[name]=el('button',name,$('tabs'));
    button.onclick=()=>{tab=name;draw();};
  }
  function close(save=false) {
    if (!save) for (const k of Object.keys(before)) Object.assign(config[k],before[k]);
    if (save && !persist() && !volatile) {
      volatile=true;
      $('save').textContent='APLICAR';
      $('notice').textContent='El navegador bloqueó el guardado. Los cambios duran hasta recargar.';
      return;
    }
    document.body.classList.remove('preview');
    dialog.close();
    $('settings').blur();
    refresh();
  }
  function open() {
    before=structuredClone(config);
    draw();
    dialog.showModal();
  }
  $('settings').onclick=open;
  $('closePanel').onclick=()=>close();
  dialog.oncancel=e=>{e.preventDefault(); close();};
  $('reset').onclick=()=>{
    const k=area[tab];
    Object.assign(config[k],structuredClone(defaults[k]));
    refresh();
    draw();
  };
  $('save').onclick=()=>close(true);
  refresh();
  return {
    get active(){ return dialog.open; },
    handle(e) {
      if (e.code==='KeyP' || (dialog.open && e.code==='KeyS')) {
        e.preventDefault();
        if (!e.repeat) dialog.open ? close(true) : open();
        return true;
      }
      return dialog.open;
    }
  };
}
