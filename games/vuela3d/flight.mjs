export const TAU = Math.PI * 2;
export const RADIUS = 3.88;
export const FRAME_COUNTS = { escudo: 12, vida: 3, slowmode: 4, iman: 3, bomba: 3 };
export const POWERS = Object.keys(FRAME_COUNTS);
export const LABELS = { escudo: 'ESCUDO', vida: '+1 VIDA', slowmode: 'CÁMARA LENTA', iman: 'IMÁN', bomba: 'BOMBA' };
export const gap = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));

export class Flight {
  constructor(config, emit = () => {}, random = Math.random) {
    this.config = config;
    this.emit = emit;
    this.random = random;
    this.time = 0;
    this.distance = 0;
    this.angle = -Math.PI / 2;
    this.direction = 1;
    this.score = 0;
    this.lives = 3;
    this.items = [];
    this.until = { escudo: 0, slowmode: 0, iman: 0 };
    this.nextPower = config.powerupInterval;
    this.wave = 0;
    this.nextWave = .65;
    this.hitUntil = 0;
    this.velocity = 1.35;
    this.lastTurn = -1;
    // Los primeros segundos enseñan a seguir la órbita y después a esquivar.
    for (let i = 0; i < 4; i++) {
      const time = 1.45 + i * .86;
      this.spawn(i === 3 ? 'policia' : 'peluca', this.angle + time * this.velocity, -time * 13);
    }
  }

  turn() {
    if (!this.lives) return;
    this.direction *= -1;
    this.lastTurn = this.time;
    this.emit('giro');
  }

  get speed() { return Math.min(2.5, 1 + this.score * .0003); }
  active(kind) { return this.until[kind] > this.time; }

  spawn(kind, angle, z = -56) {
    const item = { kind, angle, z, face: Math.floor(this.random() * 10), wig: Math.floor(this.random() * 12) };
    this.items.push(item);
    return item;
  }

  points(amount) {
    const before = Math.floor(this.score / 3000);
    this.score += amount;
    const combos = Math.floor(this.score / 3000) - before;
    if (combos > 0) {
      this.lives = Math.min(this.config.maxLives, this.lives + combos);
      this.emit('combo', Math.floor(this.score / 3000) * 3000);
    }
  }

  collect(item) {
    const { kind } = item;
    item.done = true;
    if (kind === 'peluca') {
      this.points(100);
      this.emit('peluca', item);
    } else if (kind === 'policia') {
      if (this.active('escudo') || this.time < this.hitUntil) {
        this.emit('bloqueo', item);
      } else {
        this.lives--;
        this.hitUntil = this.time + .86;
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
    const slow = this.active('slowmode') ? this.config.slowFactor : 1;
    const travel = dt * slow * this.speed;
    this.distance += 13 * travel;
    this.velocity += (this.direction * (1.35 + .42 * (this.speed - 1)) - this.velocity) * (1 - Math.exp(-16 * dt));
    this.angle = (this.angle + this.velocity * dt) % TAU;
    this.nextWave -= dt * slow;
    if (this.nextWave <= 0) {
      const police = this.random() < Math.min(.5, .2 + this.score * .0001);
      // Intercalar obstáculos en la trayectoria de quien no cambie el sentido.
      const ahead = this.angle + this.velocity * 56 / (13 * this.speed);
      this.spawn(police ? 'policia' : 'peluca', police && ++this.wave % 3 === 0 ? ahead : this.random() * TAU);
      this.nextWave += Math.max(.255, .68 / (1 + this.score * .0005));
    }
    if (this.config.powerupsEnabled && this.time >= this.nextPower) {
      const pool = [...POWERS, ...POWERS.filter(k => k !== 'vida' || this.lives < this.config.maxLives)];
      this.spawn(pool[Math.floor(this.random() * pool.length)], this.random() * TAU);
      this.nextPower += this.config.powerupInterval;
    }
    for (const item of this.items) {
      const prev = item.z;
      item.z += travel * 13;
      if (item.done || prev > 0 || item.z < 0) continue;
      // Cruzar una sola vez el plano de la nave, también con pocos cuadros por segundo.
      const magnet = item.kind === 'peluca' && this.active('iman') ? this.config.magnetMult : 1;
      const tolerance = item.kind === 'policia' ? .30 : item.kind === 'peluca' ? .42 * magnet : .52;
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
