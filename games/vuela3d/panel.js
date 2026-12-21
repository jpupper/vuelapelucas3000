import { tuning } from './flight.mjs';
import { tabs, area, backgrounds, path, decode, encode } from './settings.cjs';
import { saveSettings, loadSettings } from './storage.js';
import base from '../../public/vuela3000-2/config.json';

const $=id=>document.getElementById(id);
const key='vuela.3d.panel.v1';
const defaults={
  game:{...base.game,...tuning},
  visual:{gallery:false,intervalArt:25,favorites:backgrounds.slice(1),shader:'Falling Colors',brightness:1,rate:1,quality:75,flyers:1,wigTime:1.35},
  audio:{...base.audio,musicVolume:.62,tracks:{pad:.9,bass:1,chiptune:.88,bells:.95},sfx:{...base.audio.sfx}}
};
const profiles={
  Tranqui:{startLives:5,forward:10,progression:.6,police:.12,reach:.54,immunity:1.4,powerupInterval:6},
  Arcade:{},
  Difícil:{startLives:2,forward:17,progression:1.5,police:.32,reach:.36,interval:.55,powerupInterval:13}
};
export const config=structuredClone(defaults);
function apply(stored) {
  const data=decode(stored);
  if (!data) return;
  for (const [key,group] of Object.entries(data)) {
    for (const [k,v] of Object.entries(group)) {
      if (k==='tracks' || k==='sfx') Object.assign(config[key][k],v);
      else config[key][k]=v;
    }
  }
  config.game.startLives=Math.min(config.game.startLives,config.game.maxLives);
}
try { apply(JSON.parse(localStorage.getItem(key))); } catch {}
export async function restore() {
  const data=await loadSettings();
  if (data) {
    apply(data);
    try {localStorage.setItem(key,JSON.stringify(data));} catch {}
  }
}
function persist() {
  const stored=encode(config);
  let cached=false;
  try { localStorage.setItem(key,JSON.stringify(stored)); cached=true; } catch {}
  saveSettings(stored,cached);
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
  let tab='Vuelo', before;
  const buttons={};
  function notice() {
    for (const button of fields.querySelectorAll('.profiles button')) {
      button.setAttribute('aria-pressed',button.textContent===profile());
    }
    $('notice').textContent=(standard() ? 'Arcade · Podio online.' : (profile()||'Personalizado')+' · Podio de práctica.')+
      ' La dificultad se aplica en la próxima partida.';
  }
  function control(field) {
    const [name,title,min,max,step,unit='']=field;
    const [target,k]=path(config[area[tab]],name);
    const row=el('label',null,fields);
    row.htmlFor='opt-'+name;
    if(name==='intervalArt') row.className='intervalArt';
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
      if (name==='shader') {
        config.visual.gallery=false;
        $('opt-gallery').checked=false;
      }
      if (name==='gallery'||name==='shader') $('playlist').hidden=!config.visual.gallery;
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
  function playlist() {
    const visual=config.visual, list=el('div',null,fields);
    list.id='playlist';
    list.hidden=!visual.gallery;
    const bar=el('div',null,list);
    bar.className='switcher';
    const count=el('span',null,bar);
    const grid=el('div',null,list);
    grid.className='favorites';
    const checks=[];
    function update(names) {
      visual.favorites=names;
      count.textContent=names.length+' / '+(backgrounds.length-1)+' fondos';
      for (const input of checks) {
        input.checked=names.includes(input.value);
        input.disabled=input.checked && names.length===1;
      }
    }
    el('button','Todos',bar).onclick=()=>update(backgrounds.slice(1));
    el('button','Solo uno',bar).onclick=()=>update([visual.favorites.includes(visual.shader)?visual.shader:visual.favorites[0]]);
    for (const name of backgrounds.slice(1)) {
      const label=el('label',null,grid);
      const input=el('input',null,label);
      input.type='checkbox';input.value=name;
      el('span',name,label);
      checks.push(input);
      input.onchange=()=>update(checks.filter(i=>i.checked).map(i=>i.value));
    }
    update(visual.favorites);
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
      else {
        control(field);
        if (field[0]==='intervalArt') playlist();
      }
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
    if (save) persist();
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
