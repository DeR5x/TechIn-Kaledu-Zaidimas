/*
 * GRINČO TRUKDIS #17 (gruodžio 18 d.) – LAVINA (žaisliukų lavina)
 *
 * „Kartu su sniegu nuo kalno rieda dideli eglutės žaisliukai. Žaisliukai atšoka
 * nuo kliūčių į šalis, o pataikęs į veikėją žaisliukas sudūžta ir atima vieną gyvybę.“
 *
 * Kalnas – žemėlapio viršus: kas 3,5–5,5 s (dirbtuvėse rečiau) virš elfo, keliais
 * langeliais aukščiau, iš sniego išrieda didelis stiklinis žaisliukas ir rieda
 * žemyn. Atsitrenkęs į sieną, eglę ar akmenį, jis atšoka į šoną, o įriedėjęs į
 * vandenį – nuskęsta. Prieš pasirodant žaisliukui girdėti dundesys.
 *
 * Elfas turi 3 gyvybes (širdelės viršuje). Pataikęs žaisliukas sudūžta ir atima
 * vieną. Netekus visų – bauda ir grįžimas į zonos pradžią (gyvybės vėl 3).
 *
 * Žaisliukai nekeičia žemėlapio, todėl zonų įveikiamumas nesikeičia.
 */
G.disruptions.register({
  day: 18,
  id: 'lavina',
  name: 'Lavina',
  description: 'Nuo kalno (žemėlapio viršaus) rieda dideli žaisliukai ir atšoka nuo kliūčių. Pataikęs atima gyvybę (iš 3).',

  LIVES: 3,
  MAXN: 4,
  R: 0.32,            // žaisliuko spindulys (langeliais)
  GRAV: 3.2, VMAX: 3.0, SIDE: 2.3,
  COLORS: [0xd62828, 0x2f9dff, 0xf2c94c, 0xc77dff, 0x2eb85c, 0xff7a1a],
  CSS: ['#d62828', '#2f9dff', '#f2c94c', '#c77dff', '#2eb85c', '#ff7a1a'],

  balls: [], lives: 3, next: 5, hurt: 0, warned: false, seq: 0, lost: 0,

  newGame() { this.warned = false; },

  levelStart(game) {
    this.balls = [];
    this.lives = this.LIVES;
    this.next = 5;
    this.hurt = 0;
  },

  // kliūtis žaisliukui: siena, eglė, vartai, altorius, Senelis, trukdžių langeliai
  solidAt(game, x, y) {
    if (x < 0 || y < 0 || x >= game.COLS || y >= game.ROWS) return true;
    const t = game.api.tileAt(x, y);
    return game.api.isBlocked(t) || t === 'E' || t === 'A' || t === 'S';
  },

  spawn(game) {
    const p = game.player, api = game.api;
    for (let tries = 0; tries < 12; tries++) {
      const x = p.x + Math.round((Math.random() - 0.5) * 10);
      if (x < 1 || x >= game.COLS - 1) continue;
      // aukščiausias laisvas langelis tame stulpelyje, bent 3 eilutėmis virš elfo
      for (let y = 1; y <= p.y - 3; y++) {
        const t = api.tileAt(x, y);
        if (this.solidAt(game, x, y) || api.isWater(t)) continue;
        const col = this.seq++ % this.COLORS.length;
        this.balls.push({ x, y, vx: (Math.random() - 0.5) * 0.8, vy: 0.4, rot: 0, age: 0, still: 0, col, id: this.seq });
        G.audio.tone(55, 0.6, { type: 'sawtooth', slideTo: 40, vol: 0.05 });
        G.audio.tone(80, 0.5, { type: 'triangle', vol: 0.08, delay: 0.05 });
        if (!this.warned) {
          game.api.toast('Lavina! Nuo kalno rieda dideli žaisliukai – saugokis, jie atšoka nuo kliūčių.', '#ff9a4a', 'alert');
          this.warned = true;
        }
        return;
      }
    }
  },

  update(game, dt) {
    const p = game.player, api = game.api;
    if (this.hurt > 0) this.hurt = Math.max(0, this.hurt - dt);
    this.next -= dt;
    if (this.next <= 0) {
      const hub = game.level.theme === 'hub';
      this.next = hub ? 6 + Math.random() * 2 : 3.5 + Math.random() * 2;
      if (this.balls.length < this.MAXN) this.spawn(game);
    }
    const px = p.fx + (p.x - p.fx) * p.t, py = p.fy + (p.y - p.fy) * p.t;
    const r = this.R;
    for (const b of this.balls) {
      b.age += dt;
      // keli mažesni žingsniai, kad nepralėktų pro sieną
      const n = 3, h = dt / n;
      for (let k = 0; k < n && !b.dead; k++) {
        b.vy = Math.min(this.VMAX, b.vy + this.GRAV * h);
        const onIce = api.tileAt(Math.round(b.x), Math.round(b.y)) === 'i';
        if (!onIce) b.vx *= Math.pow(0.55, h);
        // žemyn
        const ny = b.y + b.vy * h;
        if (this.solidAt(game, Math.round(b.x), Math.round(ny + r))) {
          // atsitrenkė į kliūtį – atšoka į šoną (ten, kur laisviau)
          const cx = Math.round(b.x), cy = Math.round(b.y);
          const lFree = !this.solidAt(game, cx - 1, cy), rFree = !this.solidAt(game, cx + 1, cy);
          let side = b.vx > 0.3 ? 1 : b.vx < -0.3 ? -1 : (Math.random() < 0.5 ? -1 : 1);
          if (side > 0 && !rFree && lFree) side = -1;
          if (side < 0 && !lFree && rFree) side = 1;
          if (Math.abs(b.vy) > 0.6) G.audio.tone(1200 + b.col * 120, 0.06, { type: 'sine', vol: 0.05 });
          b.vx = side * this.SIDE;
          b.vy = -Math.min(1.2, b.vy * 0.3);
        } else b.y = ny;
        // į šonus
        const nx = b.x + b.vx * h;
        if (this.solidAt(game, Math.round(nx + Math.sign(b.vx) * r), Math.round(b.y))) b.vx = -b.vx * 0.6;
        else b.x = nx;
        b.rot += (Math.abs(b.vy) + Math.abs(b.vx)) * h / r;
      }
      // įriedėjo į vandenį – nuskęsta
      const t = api.tileAt(Math.round(b.x), Math.round(b.y));
      if (api.isWater(t)) {
        b.dead = true;
        api.burst(Math.round(b.x), Math.round(b.y), '#8fd3ff', 10);
        G.audio.tone(300, 0.2, { type: 'sine', slideTo: 120, vol: 0.06 });
        continue;
      }
      // užstrigo arba rieda per ilgai – sudūžta pats
      b.still = Math.abs(b.vx) + Math.abs(b.vy) < 0.4 ? b.still + dt : 0;
      if (b.still > 1.5 || b.age > 14) { this.shatter(game, b, false); continue; }
      if (p.safe <= 0 && Math.hypot(b.x - px, b.y - py) < 0.62) this.hit(game, b);
    }
    this.balls = this.balls.filter(b => !b.dead);
  },

  shatter(game, b, loud) {
    b.dead = true;
    game.api.burst(Math.round(b.x), Math.round(b.y), this.CSS[b.col], loud ? 24 : 12);
    for (let i = 0; i < (loud ? 4 : 2); i++) G.audio.tone(2200 + Math.random() * 1600, 0.08, { type: 'square', vol: loud ? 0.05 : 0.025, delay: i * 0.04 });
  },

  hit(game, b) {
    const api = game.api;
    this.shatter(game, b, true);
    this.lives--;
    this.hurt = 0.6;
    api.shake(0.35);
    api.flash('255,120,120', 0.25);
    if (this.lives <= 0) {
      G.audio.tone(200, 0.5, { type: 'triangle', slideTo: 60, vol: 0.14 });
      api.toast('Žaisliukai atėmė visas gyvybes!', '#ff8a8a', 'alert');
      api.addPenalty(api.penalty(), 'Lavina');
      api.respawn();
      return;
    }
    game.player.safe = 1.0;
    api.toast(`Žaisliukas sudužo į tave! Liko gyvybių: ${this.lives}`, '#ff8a8a');
  },

  // ---------- Sąsaja ----------
  drawScreen(game, ctx) {
    if (game.state !== 'play') return;
    const ui = game.ui, w = 96, x = game.W / 2 - w / 2, y = ui.slot(24);
    ui.panel(x, y, w, 24, { r: 12, shadow: 8, border: this.lives <= 1 ? 'rgba(255,107,107,0.7)' : 'rgba(255,255,255,0.18)' });
    for (let i = 0; i < this.LIVES; i++) {
      const cx = x + 26 + i * 22, cy = y + 12;
      const lost = i >= this.lives;
      const pulse = !lost && this.lives === 1 ? 1 + 0.12 * Math.sin(game.time * 8) : 1;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(pulse, pulse);
      ctx.fillStyle = lost ? 'rgba(255,255,255,0.18)' : '#ff4d5e';
      ctx.beginPath();
      ctx.moveTo(0, 6);
      ctx.bezierCurveTo(-9, -1, -6, -9, 0, -4);
      ctx.bezierCurveTo(6, -9, 9, -1, 0, 6);
      ctx.fill();
      ctx.restore();
    }
    if (this.hurt > 0) {
      ctx.fillStyle = `rgba(255,60,60,${0.25 * this.hurt / 0.6})`;
      ctx.fillRect(0, 0, game.W, game.H);
    }
  },

  minimap(game, ctx, x0, y0, s) {
    for (const b of this.balls) {
      ctx.fillStyle = this.CSS[b.col];
      ctx.beginPath(); ctx.arc(x0 + (b.x + 0.5) * s, y0 + (b.y + 0.5) * s, s * 0.5, 0, Math.PI * 2); ctx.fill();
    }
  },

  // ---------- 2D (atsarginis) ----------
  drawWorld(game, ctx) {
    const T = game.TILE;
    for (const b of this.balls) {
      const cx = (b.x + 0.5) * T, cy = (b.y + 0.5) * T, r = this.R * T;
      ctx.fillStyle = 'rgba(0,0,0,0.2)';
      ctx.beginPath(); ctx.ellipse(cx + 2, cy + r * 0.8, r, r * 0.35, 0, 0, Math.PI * 2); ctx.fill();
      const g = ctx.createRadialGradient(cx - r * 0.35, cy - r * 0.35, 1, cx, cy, r);
      g.addColorStop(0, '#fff');
      g.addColorStop(0.25, this.CSS[b.col]);
      g.addColorStop(1, '#222');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.6)'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(cx, cy, r * 0.7, b.rot, b.rot + 1.2); ctx.stroke();
      ctx.fillStyle = '#f2c94c';
      ctx.fillRect(cx - 2, cy - r - 3, 4, 4);
    }
  },

  // ---------- 3D ----------
  makeBall(R, color) {
    const THREE = R.THREE, g = new THREE.Group(), spin = new THREE.Group();
    const glass = R.mesh(R.geo('lvBall', () => new THREE.SphereGeometry(this.R, 22, 16)),
      R.mat(color, { rough: 0.15, metal: 0.5, emissive: color, ei: 0.25 }));
    const band = R.mesh(R.geo('lvBand', () => new THREE.TorusGeometry(this.R * 1.0, 0.025, 6, 24)),
      R.mat(0xffffff, { rough: 0.3, metal: 0.4 }), false);
    const band2 = band.clone();
    band2.rotation.y = Math.PI / 2;
    const cap = R.mesh(R.geo('lvCap', () => new THREE.CylinderGeometry(0.06, 0.07, 0.08, 10)), R.mat(0xf2c94c, { rough: 0.3, metal: 0.7 }));
    cap.position.y = this.R + 0.02;
    const loop = R.mesh(R.geo('lvLoop', () => new THREE.TorusGeometry(0.035, 0.012, 6, 10)), R.mat(0xf2c94c, { rough: 0.3, metal: 0.7 }), false);
    loop.position.y = this.R + 0.09;
    spin.add(glass, band, band2, cap, loop);
    const shine = R.glow(0xffffff, 0.18, 0.7);
    shine.position.set(-0.1, this.R + 0.1, 0.12);
    const aura = R.glow(color, 0.9, 0.35);
    aura.position.y = this.R;
    spin.position.y = this.R;
    g.add(spin, aura);
    g.userData = { spin, shine, aura };
    g.add(shine);
    return g;
  },

  scene3d(game, R) {
    if (this._key !== R.gridKey) {
      this._key = R.gridKey;
      this._objs = new Map();
    }
    const seen = new Set();
    for (const b of this.balls) {
      seen.add(b.id);
      let o = this._objs.get(b.id);
      if (!o) {
        const m = this.makeBall(R, this.COLORS[b.col]);
        const trail = [0, 1, 2].map(() => R.glow(0xffffff, 0.35, 0.5));
        R.dyn.add(m, ...trail);
        o = { m, trail };
        this._objs.set(b.id, o);
      }
      const x = b.x + 0.5, z = b.y + 0.5;
      // atšokus – trumpai pašoka
      const hop = b.vy < 0 ? -b.vy * 0.15 : 0;
      o.m.position.set(x, hop, z);
      const sp = o.m.userData.spin;
      const sp2 = Math.hypot(b.vx, b.vy) || 1;
      sp.rotation.set(b.rot * (b.vy / sp2), 0, -b.rot * (b.vx / sp2));
      // sniego dulkės iš paskos
      o.trail.forEach((s, i) => {
        const k = (game.time * 3 + i / 3) % 1;
        s.position.set(x - b.vx * 0.12 * (i + 1) + Math.sin(i * 3 + game.time) * 0.05, 0.06 + k * 0.15, z - b.vy * 0.12 * (i + 1));
        s.material.opacity = 0.45 * (1 - k) * Math.min(1, sp2 / 1.5);
      });
    }
    for (const [id, o] of this._objs) {
      if (seen.has(id)) continue;
      R.dyn.remove(o.m, ...o.trail);
      this._objs.delete(id);
    }
  },
});
