/* Compartido por Vuela 3000 2 y Vuela 3000 3D. */
window.VuelaPodio = class {
  constructor(edition) {
    const local = ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname);
    const api = local ? location.origin : 'https://vps-4455523-x.dattaweb.com';
    this.url = api + '/vuelapelucas3000_2/api/juegos/' + edition + '/ranking';
    this.key = 'vuela.podio.' + edition;
    this.entries = [];
    this.offline = false;
    this.version = 0;
    try {
      const cached = JSON.parse(localStorage.getItem(this.key));
      if (Array.isArray(cached)) this.entries = cached;
    } catch {}
  }

  qualifies(score) {
    return this.entries.length < 10 || this.entries[9].score < score;
  }

  async sync(entry) {
    const id = ++this.version;
    if (entry) {
      this.entries = [...this.entries, entry].sort((a, b) => b.score - a.score).slice(0, 10);
    }
    const ctrl = new AbortController();
    const timeout = setTimeout(() => ctrl.abort(), 6000);
    try {
      const res = await fetch(this.url, {
        cache: 'no-store', signal: ctrl.signal,
        ...(entry ? { method: 'POST', keepalive: true, headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(entry) } : {})
      });
      if (!res.ok) throw new Error('Podio ' + res.status);
      const { rankings } = await res.json();
      if (!Array.isArray(rankings)) throw new Error('Podio inválido');
      if (id === this.version) {
        this.entries = rankings;
        this.offline = false;
      }
    } catch {
      if (id === this.version) this.offline = true;
    } finally {
      clearTimeout(timeout);
      try { localStorage.setItem(this.key, JSON.stringify(this.entries)); } catch {}
    }
    return this.entries;
  }
};
