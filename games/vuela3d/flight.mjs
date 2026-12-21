export const TAU = Math.PI * 2;
export const RADIUS = 3.88;
export const FRAME_COUNTS = { escudo: 12, vida: 3, slowmode: 4, iman: 3, bomba: 3 };
export const POWERS = Object.keys(FRAME_COUNTS);
export const LABELS = { escudo: 'ESCUDO', vida: '+1 VIDA', slowmode: 'CÁMARA LENTA', iman: 'IMÁN', bomba: 'BOMBA' };
export const gap = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));

export const tuning = {
  startLives:3, turnSpeed:1.35, acceleration:4.5, forward:13, progression:1,
  police:.2, interval:.68, reach:.42, danger:.3, immunity:.86, combo:3000
};

export class Flight {
  constructor(config, emit = () => {}, random = Math.random) {
    this.config = { ...tuning, ...config };
    this.emit = emit;
    this.random = random;
    this.time = 0;
    this.distance = 0;
    this.angle = -Math.PI / 2;
    this.direction = 1;
    this.score = 0;
    this.lives = Math.min(this.config.startLives, this.config.maxLives);
    this.items = [];
    this.strikes = [];
    this.until = { escudo: 0, slowmode: 0, iman: 0 };
    this.nextPower = config.powerupInterval;
    this.wave = 0;
    this.nextWave = .65;
    this.hitUntil = 0;
    this.velocity = this.config.turnSpeed;
    this.lastTurn = -1;
    // Los primeros segundos enseñan a seguir la órbita y después a esquivar.
    for (let i = 0; i < 4; i++) {
      const time = 1.45 + i * .86;
      this.spawn(i === 3 && this.config.police > 0 ? 'policia' : 'peluca', this.angle + time * this.velocity, -time * this.config.forward);
    }
  }

  turn() {
    if (!this.lives) return;
    this.direction *= -1;
    this.lastTurn = this.time;
    this.emit('giro');
  }

  get speed() { return Math.min(2.5, 1 + this.score * .0003 * this.config.progression); }
  active(kind) { return this.until[kind] > this.time; }

  spawn(kind, angle, z = -56) {
    const item = { kind, angle, z, face: Math.floor(this.random() * 10), wig: Math.floor(this.random() * 12) };
    this.items.push(item);
    return item;
  }

  points(amount) {
    const before = Math.floor(this.score / this.config.combo);
    this.score += amount;
    const combos = Math.floor(this.score / this.config.combo) - before;
    if (combos > 0) {
      this.lives = Math.min(this.config.maxLives, this.lives + combos);
      this.emit('combo', Math.floor(this.score / this.config.combo) * this.config.combo);
    }
  }

  // En la órbita importa tanto la distancia entre carriles como la profundidad.
  nearestPolice(item) {
    let best=Infinity, target=null;
    for (const other of this.items) {
      if (other.kind!=='policia' || other.done || other.z>Math.max(0,item.z) || other.z < -13) continue;
      const d=(gap(item.angle,other.angle)/1.24)**2+(other.z/13)**2;
      if (d<=1 && d<best) { target=other; best=d; }
    }
    return target;
  }

  collect(item) {
    if (item.done) return;
    const { kind } = item;
    item.done = true;
    if (kind === 'peluca') {
      const police=this.nearestPolice(item);
      if (police) {
        // Reservar al policía evita otro choque, una segunda peluca o una bomba.
        police.done=true;
        item.strike={police, start:this.time, duration:.38};
        this.strikes.push(item.strike);
      }
      this.points(police ? 200 : 100);
      this.emit('peluca', item);
    } else if (kind === 'policia') {
      if (this.active('escudo')) {
        this.points(200);
        this.emit('escudazo',item);
      } else if (this.time < this.hitUntil) {
        this.emit('bloqueo', item);
      } else {
        this.lives--;
        this.hitUntil = this.time + this.config.immunity;
        this.emit('golpe', item);
      }
    } else {
      let extra = 0;
      if (kind === 'bomba') {
        for (const other of this.items) {
          if (other.done || other.z > 0 || !['policia', 'peluca'].includes(other.kind)) continue;
          other.done = true;
          if (other.kind === 'peluca') extra += 100;
          this.emit('explosion', other);
        }
      } else if (kind === 'vida') {
        if (this.lives < this.config.maxLives) this.lives++;
        else extra = 300;
      } else {
        this.until[kind] = this.time + this.config.powerupDuration;
      }
      this.points(extra);
      this.emit('mejora', item, extra);
    }
  }

  step(dt) {
    if (!this.lives) return;
    this.time += dt;
    while (this.strikes.length && this.time >= this.strikes[0].start + this.strikes[0].duration) {
      this.emit('rebote',this.strikes.shift().police);
    }
    const slow = this.active('slowmode') ? this.config.slowFactor : 1;
    const travel = dt * slow * this.speed;
    const c = this.config;
    this.distance += c.forward * travel;
    // El botón sólo invierte el empuje. La velocidad cruza cero al frenar.
    const limit = c.turnSpeed * (1 + .31 * (this.speed - 1));
    const before = this.velocity;
    const impulse = this.direction * c.acceleration * dt;
    this.velocity = Math.max(-limit, Math.min(limit, before + impulse));
    this.angle = (this.angle + (before + this.velocity) * .5 * dt) % TAU;
    const difficulty = this.score * c.progression;
    this.nextWave -= dt * slow;
    if (this.nextWave <= 0) {
      const police = this.random() < Math.min(.8, c.police * Math.min(2.5, 1 + difficulty * .0005));
      // Intercalar obstáculos en la trayectoria de quien no cambie el sentido.
      const ahead = this.angle + this.velocity * 56 / (c.forward * this.speed);
      this.spawn(police ? 'policia' : 'peluca', police && ++this.wave % 3 === 0 ? ahead : this.random() * TAU);
      this.nextWave += Math.max(.2, c.interval / Math.min(2.667, 1 + difficulty * .0005));
    }
    if (this.config.powerupsEnabled && this.time >= this.nextPower) {
      const pool = [...POWERS, ...POWERS.filter(k => k !== 'vida' || this.lives < this.config.maxLives)];
      this.spawn(pool[Math.floor(this.random() * pool.length)], this.random() * TAU);
      this.nextPower += this.config.powerupInterval;
    }
    const advance=travel*c.forward;
    for (const item of this.items) item.z+=advance;
    // Resolver primero las capturas simultáneas para que una peluca pueda salvar la nave.
    const crossing=this.items.filter(item=>item.z>=0 && item.z-advance<=0);
    crossing.sort((a,b)=>Number(a.kind==='policia')-Number(b.kind==='policia'));
    for (const item of crossing) {
      if (item.done) continue;
      // Cruzar una sola vez el plano de la nave, también con pocos cuadros por segundo.
      const magnet = item.kind === 'peluca' && this.active('iman') ? this.config.magnetMult : 1;
      const tolerance = item.kind === 'policia' ? c.danger : item.kind === 'peluca' ? c.reach * magnet : .52 * c.powerupSize / 90;
      if (gap(item.angle, this.angle) <= tolerance) this.collect(item);
      if (!this.lives) break;
    }
    this.items = this.items.filter(item => !item.done && item.z < 10);
  }
}

// Como en la máquina de un botón, dos segundos sin tocar fijan la letra.
export class Initials {
  letters = ['A', 'A', 'A'];
  index = 0;
  remaining = 2;
  change(delta = 1) {
    const code = this.letters[this.index].charCodeAt(0) - 65;
    this.letters[this.index] = String.fromCharCode(65 + (code + delta + 26) % 26);
    this.remaining = 2;
  }
  tick(dt) {
    this.remaining -= dt;
    if (this.remaining > 0) return false;
    this.remaining = 2;
    this.index++;
    return true;
  }
}
