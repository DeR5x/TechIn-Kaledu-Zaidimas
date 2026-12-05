/*
 * GRINČO TRUKDIS #3 (gruodžio 4 d.) – ANGLIŲ LIETUS
 *
 * „Grinčas mėto anglis, kurios kelia juodus dūmus.“
 * Kas 10–15 s netoli elfo nukrenta anglis. Prieš tai ant žemės matyti
 * šešėlis, o iš viršaus krenta žėruojanti anglis. Ji sudūžta, ir
 * ~3 sekundes ekraną užkloja juodi dūmai (laikrodis ir šukių skaičius
 * lieka matomi). Šešėliai ir varvekliai tuo metu veikia toliau!
 */
G.disruptions.register({
  day: 4,
  id: 'angliu-lietus',
  name: 'Anglių lietus',
  description: 'Grinčas mėto anglis: anglis sudūžta ir kelias sekundes ekranas aptemsta.',

  FALL_TIME: 1.0,      // kiek laiko anglis krenta (matomas šešėlis)
  SMOKE_TIME: 3.0,     // kiek laiko ekranas tamsus
  MIN_GAP: 10, MAX_GAP: 15,
  FIRST_DELAY: 6,

  timer: 0, coal: null, smoke: 0, lumps: [], puffs: [], warned: false,

  levelStart(game) {
    this.timer = this.FIRST_DELAY;
    this.coal = null;
    this.smoke = 0;
    this.lumps = [];
  },

  pickTarget(game) {
    const p = game.player;
    for (let i = 0; i < 30; i++) {
      const x = p.x + Math.round((Math.random() * 2 - 1) * 3);
      const y = p.y + Math.round((Math.random() * 2 - 1) * 3);
      const t = game.api.tileAt(x, y);
      if (y > 0 && t !== '#' && t !== 'T' && t !== 'S') return { x, y };
    }
    return { x: p.x, y: p.y };
  },

  update(game, dt) {
    if (this.smoke > 0) {
      this.smoke = Math.max(0, this.smoke - dt);
      for (const pf of this.puffs) { pf.x += pf.vx * dt; pf.y += pf.vy * dt; pf.r += 6 * dt; }
    }
    if (this.coal) {
      this.coal.t += dt;
      if (this.coal.t >= this.FALL_TIME) this.land(game);
      return;
    }
    this.timer -= dt;
    if (this.timer <= 0) {
      this.timer = this.MIN_GAP + Math.random() * (this.MAX_GAP - this.MIN_GAP);
      const tg = this.pickTarget(game);
      this.coal = { x: tg.x, y: tg.y, t: 0, rot: Math.random() * 6 };
      G.audio.tone(900, this.FALL_TIME, { type: 'sine', slideTo: 180, vol: 0.06 });
    }
  },

  land(game) {
    const c = this.coal;
    this.coal = null;
    this.lumps.push({ x: c.x, y: c.y, seed: Math.random() * 10 });
    game.api.burst(c.x, c.y, '#1a1a1a', 22);
    game.api.burst(c.x, c.y, '#ff8a2a', 8);
    game.api.shake(0.25);
    G.audio.noise(0.5, { freq: 300, vol: 0.4 });
    G.audio.tone(110, 0.4, { type: 'triangle', slideTo: 50, vol: 0.15 });
    this.smoke = this.SMOKE_TIME;
    // dūmų kamuoliai visame ekrane
    this.puffs = [];
    for (let i = 0; i < 14; i++) {
      this.puffs.push({
        x: Math.random() * game.W, y: Math.random() * game.H,
        r: 60 + Math.random() * 80, vx: (Math.random() - 0.5) * 30, vy: -10 - Math.random() * 15,
      });
    }
    if (!this.warned) {
      this.warned = true;
      game.api.toast('Grinčo anglis! Juodi dūmai trumpam užtemdė viską.', '#ffb27a');
    }
  },

  drawCoal(ctx, cx, cy, s, rot, time) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(rot);
    ctx.fillStyle = '#1c1c1f';
    ctx.beginPath();
    ctx.moveTo(-7 * s, -3 * s); ctx.lineTo(-2 * s, -7 * s); ctx.lineTo(6 * s, -5 * s);
    ctx.lineTo(8 * s, 2 * s); ctx.lineTo(2 * s, 7 * s); ctx.lineTo(-6 * s, 5 * s);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = `rgba(255,${120 + Math.sin(time * 12) * 40},40,0.9)`;
    ctx.fillRect(-2 * s, -1 * s, 3 * s, 2 * s);
    ctx.fillRect(3 * s, 2 * s, 2 * s, 1.5 * s);
    ctx.restore();
  },

  drawWorld(game, ctx) {
    const T = game.TILE;
    // nukritusios anglys ant žemės
    for (const l of this.lumps) {
      this.drawCoal(ctx, l.x * T + T / 2, l.y * T + T / 2 + 4, 0.8, l.seed, game.time * 0.2);
      ctx.fillStyle = 'rgba(20,20,20,0.25)';
      ctx.beginPath(); ctx.ellipse(l.x * T + T / 2, l.y * T + T / 2 + 8, 12, 5, 0, 0, Math.PI * 2); ctx.fill();
    }
    // krentanti anglis ir jos šešėlis
    if (this.coal) {
      const c = this.coal, k = c.t / this.FALL_TIME;
      const gx = c.x * T + T / 2, gy = c.y * T + T / 2;
      ctx.fillStyle = `rgba(0,0,0,${0.15 + 0.35 * k})`;
      ctx.beginPath(); ctx.ellipse(gx, gy + 8, 4 + 10 * k, 2 + 4 * k, 0, 0, Math.PI * 2); ctx.fill();
      const y = gy - (1 - k * k) * 260;
      ctx.fillStyle = 'rgba(255,140,40,0.25)';
      ctx.beginPath(); ctx.arc(gx, y, 12, 0, Math.PI * 2); ctx.fill();
      this.drawCoal(ctx, gx, y, 1.3, c.rot + c.t * 8, game.time);
    }
  },

  // Juodi dūmai – ekrano efektas, veikia ir 2D, ir 3D režimu
  drawScreen(game, ctx) {
    if (this.smoke <= 0 || game.state !== 'play') return;
    const passed = this.SMOKE_TIME - this.smoke;
    const a = Math.min(1, passed / 0.25, this.smoke / 0.7);
    ctx.fillStyle = `rgba(6,6,8,${0.97 * a})`;
    ctx.fillRect(0, 0, game.W, game.H);
    for (const pf of this.puffs) {
      const g = ctx.createRadialGradient(pf.x, pf.y, 0, pf.x, pf.y, pf.r);
      g.addColorStop(0, `rgba(28,28,32,${0.5 * a})`);
      g.addColorStop(1, 'rgba(20,20,24,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(pf.x, pf.y, pf.r, 0, Math.PI * 2); ctx.fill();
    }
  },

  // ---------- 3D ----------
  makeCoal3d(R, s) {
    const THREE = R.THREE;
    const g = new THREE.Group();
    const c = R.mesh(R.geo('coal', () => new THREE.DodecahedronGeometry(0.18, 0)), R.mat(0x1c1c1f, { flat: true, rough: 0.9 }));
    const ember = R.mesh(R.geo('ember', () => new THREE.DodecahedronGeometry(0.12, 0)),
      R.mat(0xff7a1a, { emissive: 0xff5a00, ei: 1.2, flat: true }), false);
    ember.position.set(0.07, 0.05, 0.07);
    g.add(c, ember);
    g.scale.setScalar(s);
    return g;
  },

  scene3d(game, R) {
    if (this._key !== R.gridKey) {
      this._key = R.gridKey;
      this._coal = this.makeCoal3d(R, 1.5);
      this._coalGlow = R.glow(0xff8a2a, 1.6, 0.8);
      this._shadow = R.decal(0x000000, 0);
      this._lumps = [];
      R.dyn.add(this._coal, this._coalGlow, this._shadow);
    }
    while (this._lumps.length < this.lumps.length) {
      const l = this.lumps[this._lumps.length];
      const m = this.makeCoal3d(R, 0.9);
      const pos = R.tile(l.x, l.y, 0.12);
      m.position.copy(pos);
      m.rotation.set(l.seed, l.seed * 2, 0);
      const soot = R.decal(0x15151a, 0.35);
      soot.position.set(pos.x, 0.013, pos.z);
      soot.scale.setScalar(0.9);
      R.dyn.add(m, soot);
      this._lumps.push(m);
    }
    const c = this.coal;
    this._coal.visible = this._coalGlow.visible = !!c;
    this._shadow.material.opacity = 0;
    if (c) {
      const k = c.t / this.FALL_TIME;
      const pos = R.tile(c.x, c.y);
      const h = 0.15 + (1 - k * k) * 9;
      this._coal.position.set(pos.x, h, pos.z);
      this._coal.rotation.set(c.t * 7, c.t * 5 + c.rot, 0);
      this._coalGlow.position.set(pos.x, h, pos.z);
      this._shadow.position.set(pos.x, 0.014, pos.z);
      this._shadow.scale.setScalar(0.3 + 0.7 * k);
      this._shadow.material.opacity = 0.2 + 0.4 * k;
    }
  },
});
