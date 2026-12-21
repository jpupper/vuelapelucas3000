// Esquema común al panel y a la API. Mongo almacena los grupos anidados.
const base=require('../../public/vuela3000-2/config.json');
const groups = {
  'Vuela': ['Túnel original'],
  'Kali · Túneles': ['Falling Colors','Pointless Structures','Inversion Machine','Tech Twister','Heliks'],
  'Kali · Recorridos': ['Fractal Land','The Infinite Road to Fractal Madness','Neon Dance',
    'Once and Future Cities','Urban Agony','Nickel Camera','Keep It Rollin','Last Trip'],
  'Kali · Vórtices': ['Spiral Riders','Trypta','Dreams of Synthetic Elves','Light and Matter']
};
const backgrounds = Object.values(groups).flat();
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
    ['gallery','Galería automática'],
    ['intervalArt','Cambiar cada',5,120,5,' s'],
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
    'Tema y ecualizador',
    ...Object.keys(base.audio.tracks).map((k,i)=>['tracks.'+k,['Medios / Cuerpo','Graves / Bajo','Tema VP3000 (chiptune)','Brillo / Agudos'][i],0,2,.01,'%']),
    'Sonidos del juego',
    ...Object.keys(base.audio.sfx).map((k,i)=>['sfx.'+k,['Despegue','Giro','Peluca','Golpe','Escudo','Mejora','Bomba','Letras','Final'][i],0,1,.01,'%'])
  ]
};
const area={Vuelo:'game',Mejoras:'game',Fondos:'visual',Audio:'audio'};
const path=(target,name)=>name.includes('.') ? [target[name.split('.')[0]],name.split('.')[1]] : [target,name];
function choices(data) {
  return Object.values(data).flatMap(values=>Array.isArray(values) ? values : Object.keys(values));
}

function decode(stored) {
  if (!stored || typeof stored!=='object' || Array.isArray(stored)) return null;
  const result={game:{},visual:{},audio:{tracks:{},sfx:{}}};
  for (const [tab,fields] of Object.entries(tabs)) for (const field of fields) {
    if (typeof field==='string') continue;
    const [name,,min,max,step]=field;
    const [target,k]=path(result[area[tab]],name);
    const value=stored[name];
    if (value===undefined) continue;
    const valid=typeof min==='object' ? (typeof value===(name==='quality'?'number':'string') && choices(min).includes(String(value))) :
      step ? Number.isFinite(value) && value>=min && value<=max && Math.abs((value-min)/step-Math.round((value-min)/step))<1e-6 :
      typeof value==='boolean';
    if (!valid) return null;
    target[k]=value;
  }
  const {favorites}=stored;
  if (favorites!==undefined) {
    if (!Array.isArray(favorites) || !favorites.length || favorites.length>=backgrounds.length ||
        new Set(favorites).size!==favorites.length || favorites.some(name=>backgrounds.indexOf(name)<1)) return null;
    result.visual.favorites=favorites.slice();
  }
  if (result.game.startLives>result.game.maxLives) return null;
  return result;
}

function encode(config) {
  const stored={favorites:config.visual.favorites};
  for (const [tab,fields] of Object.entries(tabs)) for (const field of fields) {
    if (typeof field==='string') continue;
    const [target,k]=path(config[area[tab]],field[0]);
    stored[field[0]]=target[k];
  }
  return stored;
}
module.exports={backgrounds,tabs,area,path,decode,encode};
