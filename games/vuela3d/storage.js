const api=new window.VuelaPodio('3d').url.replace(/ranking$/,'config');
const pendingKey='vuela.3d.pending';
function read(key) {
  try {return localStorage.getItem(key);} catch {return null;}
}
function write(key,value) {
  try {
    if (value===null) localStorage.removeItem(key);
    else localStorage.setItem(key,value);
    return true;
  } catch {return false;}
}
function makeId() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => {
    const r = Math.random() * 16 | 0;
    return (c === 'x' ? r : (r & 3 | 8)).toString(16);
  });
}
let timer, queue=Promise.resolve();
function notice(text) {
  const label=document.getElementById('syncState');
  if (!label) return;
  label.textContent=text;
  clearTimeout(timer);
  timer=setTimeout(()=>label.textContent='',3600);
}
async function postSettings(settings) {
  const ctrl=new AbortController();
  const timeout=setTimeout(()=>ctrl.abort(),6500);
  try {
    const res=await fetch(api,{method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify({settings}),signal:ctrl.signal,keepalive:true,cache:'no-store'});
    if (!res.ok) throw Error('Configuración '+res.status);
    return await res.json();
  } finally {clearTimeout(timeout);}
}
async function fetchGlobalSettings() {
  const ctrl=new AbortController();
  const timeout=setTimeout(()=>ctrl.abort(),4500);
  try {
    const res=await fetch(api,{method:'GET',signal:ctrl.signal,cache:'no-store'});
    if (!res.ok) throw Error('Configuración '+res.status);
    return await res.json();
  } finally {clearTimeout(timeout);}
}
export function saveSettings(settings,cached) {
  const data=JSON.stringify(settings);
  write(pendingKey,data);
  notice('Guardando ajustes globales…');
  queue=queue.then(async()=>{
    try {
      const result=await postSettings(settings);
      if (!result.saved) throw Error();
      if (read(pendingKey)===data) write(pendingKey,null);
      notice('Ajustes guardados para todos en el servidor');
    } catch {
      notice(cached ? 'Copia local guardada · Sincronización pendiente' : 'No se pudo guardar. Volvé a intentarlo.');
    }
  });
  return queue;
}
function retry() {
  const raw=read(pendingKey);
  if (raw) {
    try {return saveSettings(JSON.parse(raw),true);} catch {write(pendingKey,null);}
  }
}
export async function loadSettings() {
  const pending=retry();
  if (pending) await pending;
  try {return (await fetchGlobalSettings()).settings;} catch {return null;}
}
addEventListener('online',retry);

// Reintentar con el mismo identificador permite recuperar una respuesta perdida.
export class GameBoard extends window.VuelaPodio {
  constructor(edition) {
    super(edition);
    this.writes=Promise.resolve();
    this.pending=this.key+'.pending';
    this.outbox=[];
    try {
      const items=JSON.parse(read(this.pending));
      if (Array.isArray(items)) this.outbox=items;
    } catch {}
    addEventListener('online',()=>this.sync());
  }
  sync(entry) {
    if (entry) {
      this.outbox.push({...entry,submission:makeId()});
      write(this.pending,JSON.stringify(this.outbox));
    }
    this.writes=this.writes.then(async()=>{
      if (!this.outbox.length) return super.sync();
      while (this.outbox.length) {
        const next=this.outbox[0];
        this.entries=this.entries.filter(s=>s.submission!==next.submission);
        await super.sync(next);
        if (this.offline) break;
        this.outbox.shift();
        write(this.pending,JSON.stringify(this.outbox));
      }
      return this.entries;
    });
    return this.writes;
  }
}
