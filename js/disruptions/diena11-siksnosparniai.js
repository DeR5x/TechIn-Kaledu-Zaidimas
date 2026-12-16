/*
 * GRINČO TRUKDIS #10 (gruodžio 11 d.) – ŠIKŠNOSPARNIAI
 *
 * „Grinčas atsivedė šikšnosparnių.“
 * Tamsiose zonose (miške ir oloje) ant šakų ir uolų kabo miegantys
 * šikšnosparniai. Žibinto šviesoje matyti jų violetinis švytėjimas ir
 * girdėti tylus šnypštimas. Priėjus visai arti (greta, ir įstrižai), jie
 * pabunda, spygaudami apspinta elfą ir 5 sekundes „uždengia“ žibintą:
 * matyti tik kelis žingsnius aplink. Šešėliai tuo metu juda toliau!
 * Paskui pulkas nuskrenda ir į savo vietą sugrįžta tik po 25 s.
 *
 * Šikšnosparniai nekeičia žemėlapio ir nežeidžia, todėl zonų įveikiamumas
 * nesikeičia. Šviesą jie mažina per game.lightMul (2D tamsa, 3D žibintas ir rūkas).
 */
G.disruptions.register({
  day: 11,
  id: 'siksnosparniai',
  name: 'Šikšnosparniai',
  description: 'Tamsiose zonose miega šikšnosparniai: priėjus arti, jie apspinta elfą ir uždengia žibintą.',

  SWARM: 5,          // kiek sekundžių šikšnosparniai sukasi aplink elfą
  AWAY: 25,          // po kiek laiko grįžta į savo vietą
  DIM: 0.34,         // kiek lieka žibinto šviesos
  ROOSTS: {
    miskas: [[7, 3], [14, 5], [4, 9]],
    ola:    [[3, 5], [11, 11], [18, 3]],
  },

  roosts: [],
  swarm: 0, dim: 0, warned: false, cx: 0, cy: 0,

  newGame() { this.warned = false; },

  levelStart(game, level) {
    this.swarm = 0;
    this.dim = 0;
    this.roosts = (this.ROOSTS[level.id] || []).map(([x, y], i) => ({ x, y, state: 'sleep', t: 0, seed: i * 1.7 }));
  },

  update(game, dt) {
    const p = game.player;
    for (const r of this.roosts) {
      if (r.state === 'away') {
        r.t -= dt;
        if (r.t <= 0) r.state = 'sleep';
      } else if (r.state === 'sleep' && Math.abs(p.x - r.x) <= 1 && Math.abs(p.y - r.y) <= 1) {
        r.state = 'away';
        r.t = this.AWAY;
        this.wake(game, r);
      }
    }
    if (this.swarm > 0) this.swarm = Math.max(0, this.swarm - dt);
    // šviesa sklandžiai užgęsta ir vėl įsižiebia
    const want = this.swarm > 0 ? 1 : 0;
    this.dim += (want - this.dim) * Math.min(1, dt * (want ? 6 : 1.5));
    if (this.dim > 0.001) game.lightMul *= 1 - (1 - this.DIM) * this.dim;
  },

  wake(game, r) {
    this.swarm = this.SWARM;
    this.cx = r.x; this.cy = r.y;
    // spygimas: keli aukšti čirpimai
    for (let i = 0; i < 7; i++) G.audio.tone(3200 + Math.random() * 1800, 0.05, { type: 'square', vol: 0.03, delay: i * 0.07 });
    G.audio.noise(0.6, { filter: 'highpass', freq: 3000, vol: 0.12 });
    game.api.shake(0.15);
    game.api.toast(this.warned ? 'Šikšnosparniai! Žibintas vėl uždengtas.' : 'Pažadinai šikšnosparnius! Jie uždengė žibintą – kelias sekundes beveik nieko nematyti.', '#d9a8ff', 'ghost');
    this.warned = true;
  },

  // ---------- Sąsaja ----------
  drawScreen(game, ctx) {
    if (game.state !== 'play' || this.swarm <= 0) return;
    const W = game.W, H = game.H, a = Math.min(1, this.swarm / 0.6, (this.SWARM - this.swarm) / 0.2);
    // šikšnosparnių siluetai, šmėkščiojantys pro akis
    for (let i = 0; i < 6; i++) {
      const ph = game.time * (0.9 + i * 0.13) + i * 1.9;
      const x = W / 2 + Math.cos(ph) * W * (0.32 + 0.1 * (i % 3));
      const y = H * 0.42 + Math.sin(ph * 1.3) * H * 0.25;
      this.drawBat(ctx, x, y, 14 + (i % 3) * 6, game.time * 18 + i, `rgba(12,8,20,${0.85 * a})`);
    }
    const ui = game.ui, w = 230, x = W / 2 - w / 2, y = ui.slot(30);
    ui.panel(x, y, w, 30, { r: 15, accent: '#b07cff', border: 'rgba(176,124,255,0.45)' });
    ui.icon('ghost', x + 18, y + 15, 9);
    ctx.font = `bold 12px ${ui.font}`;
    ctx.fillStyle = '#efe3ff';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('Šikšnosparniai uždengė žibintą', x + 34, y + 12);
    ui.rr(x + 34, y + 21, w - 46, 4, 2);
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    ctx.fill();
    ui.rr(x + 34, y + 21, (w - 46) * this.swarm / this.SWARM, 4, 2);
    ctx.fillStyle = '#b07cff';
    ctx.fill();
    ctx.textBaseline = 'alphabetic';
  },

  drawBat(ctx, x, y, s, flap, color) {
    const f = Math.sin(flap) * 0.6;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x - s * 0.5, y - s * (0.6 + f), x - s, y - s * f * 0.4);
    ctx.lineTo(x - s * 0.75, y + s * 0.1);
    ctx.lineTo(x - s * 0.5, y - s * 0.05);
    ctx.lineTo(x - s * 0.25, y + s * 0.2);
    ctx.lineTo(x, y + s * 0.15);
    ctx.lineTo(x + s * 0.25, y + s * 0.2);
    ctx.lineTo(x + s * 0.5, y - s * 0.05);
    ctx.lineTo(x + s * 0.75, y + s * 0.1);
    ctx.lineTo(x + s, y - s * f * 0.4);
    ctx.quadraticCurveTo(x + s * 0.5, y - s * (0.6 + f), x, y);
    ctx.fill();
    ctx.beginPath(); ctx.arc(x, y - s * 0.05, s * 0.18, 0, Math.PI * 2); ctx.fill();
  },

  // ---------- 2D (atsarginis) ----------
  drawWorld(game, ctx) {
    const T = game.TILE;
    for (const r of this.roosts) {
      if (r.state !== 'sleep') continue;
      const cx = r.x * T + T / 2, cy = r.y * T + 8 + Math.sin(game.time * 1.5 + r.seed) * 1;
      ctx.fillStyle = 'rgba(150,90,220,0.35)';
      ctx.beginPath(); ctx.arc(cx, cy + 4, 9, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#1a1424';
      for (const ox of [-5, 0, 5]) { ctx.beginPath(); ctx.ellipse(cx + ox, cy + 4, 2.5, 4.5, 0, 0, Math.PI * 2); ctx.fill(); }
    }
    if (this.swarm > 0) {
      const p = game.player;
      const px = (p.fx + (p.x - p.fx) * p.t) * T + T / 2, py = (p.fy + (p.y - p.fy) * p.t) * T + T / 2;
      for (let i = 0; i < 7; i++) {
        const a = game.time * 4 + i * 0.9;
        this.drawBat(ctx, px + Math.cos(a) * (14 + i * 2), py + Math.sin(a * 1.2) * 12, 6, game.time * 20 + i, '#120c1c');
      }
    }
  },

  // ---------- 3D ----------
  makeBat(R) {
    const THREE = R.THREE;
    const g = new THREE.Group();
    const dark = R.mat(0x221a2e, { rough: 0.9 });
    const body = R.mesh(R.geo('batBody', () => new THREE.SphereGeometry(0.06, 10, 8)), dark, false);
    body.scale.set(1, 1.3, 1);
    const head = R.mesh(R.geo('batHead', () => new THREE.SphereGeometry(0.045, 10, 8)), dark, false);
    head.position.y = 0.09;
    g.add(body, head);
    for (const side of [-1, 1]) {
      const ear = R.mesh(R.geo('batEar', () => new THREE.ConeGeometry(0.018, 0.05, 5)), dark, false);
      ear.position.set(side * 0.022, 0.14, 0);
      const eye = R.mesh(R.geo('batEye', () => new THREE.SphereGeometry(0.009, 6, 4)), R.mat(0xff4060, { basic: true }), false);
      eye.position.set(side * 0.017, 0.1, 0.038);
      g.add(ear, eye);
    }
    const wingShape = new THREE.Shape();
    wingShape.moveTo(0, 0.04); wingShape.lineTo(0.12, 0.08); wingShape.lineTo(0.2, 0.02);
    wingShape.lineTo(0.15, -0.02); wingShape.lineTo(0.1, 0.0); wingShape.lineTo(0.06, -0.04); wingShape.lineTo(0, -0.04);
    const wingG = R.geo('batWing', () => new THREE.ShapeGeometry(wingShape));
    const wingM = R.mat(0x2e2240, { double: true, rough: 0.9 });
    const wings = [];
    for (const side of [-1, 1]) {
      const pivot = new THREE.Group();
      const w = R.mesh(wingG, wingM, false);
      w.scale.x = side;
      pivot.add(w);
      pivot.position.x = side * 0.035;
      g.add(pivot);
      wings.push(pivot);
    }
    g.userData.wings = wings;
    return g;
  },

  scene3d(game, R) {
    const THREE = R.THREE;
    if (this._key !== R.gridKey || this._arr !== this.roosts) {
      this._key = R.gridKey;
      this._arr = this.roosts;
      // miegantys pulkeliai: šaka (miške) arba uolos atbraila (oloje) ir 3 šikšnosparniai žemyn galva
      this._roosts = this.roosts.map((r) => {
        const g = new THREE.Group();
        const cave = game.level.theme === 'cave';
        const perch = cave
          ? R.mesh(R.geo('batRock', () => R.jitter(new THREE.DodecahedronGeometry(0.26, 0), 0.06, 3)), R.mat(0x2a2f48, { flat: true }))
          : R.mesh(R.geo('batBranch', () => new THREE.CylinderGeometry(0.035, 0.05, 1.05, 6)), R.mat(0x4a3322));
        // šaka – skersai tako (tarp dviejų eglių), kad elfas praeitų po ja
        const solid = (t) => t === '#' || t === 'T';
        const alongX = !solid(game.api.tileAt(r.x - 1, r.y)) || !solid(game.api.tileAt(r.x + 1, r.y));
        if (!cave) { perch.rotation.z = Math.PI / 2 + 0.08; if (alongX) g.rotation.y = Math.PI / 2; }
        perch.position.y = cave ? 1.95 : 1.62;
        g.add(perch);
        const bats = [];
        for (let i = 0; i < 3; i++) {
          const b = this.makeBat(R);
          b.rotation.z = Math.PI;               // žemyn galva
          b.userData.wings.forEach((w, k) => { w.rotation.y = (k ? -1 : 1) * 1.35; });   // sparnai suglausti
          b.position.set((i - 1) * 0.2, perch.position.y - 0.17, 0);
          g.add(b); bats.push(b);
        }
        const glow = R.glow(0x9b5cff, 1.1, 0.35);
        glow.position.y = perch.position.y - 0.2;
        g.add(glow);
        g.position.copy(R.tile(r.x, r.y));
        R.dyn.add(g);
        return { r, g, bats, glow };
      });
      // skraidantis pulkas aplink elfą
      this._swarm = [];
      for (let i = 0; i < 9; i++) {
        const b = this.makeBat(R);
        b.scale.setScalar(1.3);
        b.visible = false;
        R.dyn.add(b);
        this._swarm.push(b);
      }
    }
    const t = game.time;
    for (const o of this._roosts) {
      o.g.visible = o.r.state === 'sleep';
      o.bats.forEach((b, i) => { b.rotation.y = Math.sin(t * 0.7 + i + o.r.seed) * 0.4; });
      o.glow.material.opacity = 0.25 + 0.12 * Math.sin(t * 2 + o.r.seed);
    }
    const on = this.swarm > 0;
    const k = on ? Math.min(1, (this.SWARM - this.swarm) / 0.5) : 0;
    this._swarm.forEach((b, i) => {
      b.visible = on;
      if (!on) return;
      // iš lizdo išskrenda ir sukasi aplink elfo galvą
      const from = R.tile(this.cx, this.cy, 1.6);
      const ang = t * (2.4 + (i % 3) * 0.5) + i * 0.7;
      const rad = 0.6 + (i % 4) * 0.22;
      const tx = R.playerPos.x + Math.cos(ang) * rad, tz = R.playerPos.z + Math.sin(ang) * rad;
      const ty = 0.75 + Math.sin(t * 3 + i) * 0.25;
      b.position.set(from.x + (tx - from.x) * k, from.y + (ty - from.y) * k, from.z + (tz - from.z) * k);
      b.rotation.set(0, -ang, Math.sin(t * 5 + i) * 0.3);
      const f = Math.sin(t * 24 + i * 2) * 0.9;
      b.userData.wings[0].rotation.y = f;
      b.userData.wings[1].rotation.y = -f;
    });
  },
});
