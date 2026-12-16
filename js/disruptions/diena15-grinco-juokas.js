/*
 * GRINČO TRUKDIS #14 (gruodžio 15 d.) – GRINČO JUOKAS
 *
 * „Grinčas juokiasi iš tų, kurie skuba.“
 * Kas 22–32 s danguje (ir oloje – po skliautu) iškyla didelis žalias Grinčo
 * veidas ir ima kvatoti. Prieš tai 1,6 s girdėti kylantis kikenimas ir
 * ekrane rodoma „Ššš… sustok!“. Kol Grinčas juokiasi (3,5 s), negalima
 * žengti nė žingsnio: kas pajuda, tą jis pamato – −3 min (dirbtuvėse – be
 * baudos, tik pasimokyti). Pasisukti vietoje galima, o jei juokas užklupo
 * slystant ledu – slydimas nesiskaito.
 * Žingsniai, kuriuos elfas padaro ne savo valia (vėjas, sniego gniūžtė),
 * irgi nesiskaito.
 *
 * Juokas žemėlapio nekeičia, todėl zonų įveikiamumas nesikeičia.
 */
G.disruptions.register({
  day: 15,
  id: 'grinco-juokas',
  name: 'Grinčo juokas',
  description: 'Kai danguje kvatoja Grinčas, nejudėk! Žengęs bent žingsnį, prarasi 3 min.',

  FIRST: 14, MIN_GAP: 22, MAX_GAP: 32,
  WARN: 1.6, LAUGH: 3.5,
  PENALTY: 3,

  phase: 'idle', t: 0, timer: 0, caughtNow: false, shown: 0, warned: false,

  newGame() { this.warned = false; },

  levelStart() {
    this.phase = 'idle';
    this.timer = this.FIRST;
    this.caughtNow = false;
  },

  update(game, dt) {
    const want = this.phase === 'laugh' ? 1 : this.phase === 'warn' ? 0.35 : 0;
    this.shown += (want - this.shown) * Math.min(1, dt * 4);
    if (this.phase === 'idle') {
      this.timer -= dt;
      if (this.timer <= 0) {
        this.phase = 'warn';
        this.t = 0;
        // kylantis kikenimas
        [300, 340, 380, 430, 480].forEach((f, i) => G.audio.tone(f, 0.1, { type: 'square', vol: 0.03, delay: i * 0.28 }));
        if (!this.warned) {
          this.warned = true;
          game.api.toast('Grinčas tuoj nusijuoks! Kol jis juokiasi – nejudėk.', '#9dff8a', 'alert');
        }
      }
      return;
    }
    this.t += dt;
    if (this.phase === 'warn' && this.t >= this.WARN) {
      this.phase = 'laugh';
      this.t = 0;
      this.caughtNow = false;
      this.laughSound(0.07);
      game.api.shake(0.2);
    } else if (this.phase === 'laugh' && this.t >= this.LAUGH) {
      this.phase = 'idle';
      this.timer = this.MIN_GAP + Math.random() * (this.MAX_GAP - this.MIN_GAP);
    }
  },

  // „cha-cha-cha“: kiekvienas „cha“ – trumpas pjūklinis tonas su įkvėpimo šnypštimu
  laughSound(vol) {
    for (let i = 0; i < 9; i++) {
      const f = 420 - i * 18 + (i % 2) * 40;
      G.audio.tone(f, 0.17, { type: 'sawtooth', slideTo: f * 0.7, vol, delay: i * 0.24 });
      G.audio.tone(f * 1.5, 0.12, { type: 'square', slideTo: f, vol: vol * 0.35, delay: i * 0.24 });
    }
    G.audio.noise(2.2, { filter: 'bandpass', freq: 1200, vol: 0.05 });
  },

  // žengei, kol juokiasi – pastebėjo
  stepTime(game, step) {
    if (this.phase !== 'laugh' || step.slide || step.forced || this.caughtNow) return;
    this.caughtNow = true;
    game.api.flash('120,220,90', 0.35);
    game.api.shake(0.3);
    this.laughSound(0.11);
    if (game.level.clock) game.api.addPenalty(this.PENALTY, 'Grinčas pamatė, kaip judi');
    else game.api.toast('Grinčas pamatė, kaip judi! (Čia dar be baudos.)', '#9dff8a', 'alert');
  },

  // ---------- Sąsaja ----------
  drawFace(ctx, cx, cy, r, t, alpha, caught) {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(cx, cy);
    ctx.rotate(Math.sin(t * 14) * 0.06);
    const bob = Math.abs(Math.sin(t * 12)) * r * 0.05;
    ctx.translate(0, -bob);
    // galva su kailio kuokštais
    const g = ctx.createRadialGradient(-r * 0.3, -r * 0.3, r * 0.1, 0, 0, r);
    g.addColorStop(0, '#7fd35a'); g.addColorStop(1, '#2f6b22');
    ctx.fillStyle = g;
    ctx.beginPath();
    for (let i = 0; i <= 24; i++) {
      const a = i / 24 * Math.PI * 2, rr = r * (i % 2 ? 0.94 : 1.04);
      ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr * 0.92);
    }
    ctx.closePath(); ctx.fill();
    // antakiai ir akys
    ctx.strokeStyle = '#1d3a14'; ctx.lineWidth = r * 0.07; ctx.lineCap = 'round';
    for (const s of [-1, 1]) {
      ctx.beginPath(); ctx.moveTo(s * r * 0.55, -r * 0.42); ctx.lineTo(s * r * 0.15, -r * 0.25); ctx.stroke();
      ctx.fillStyle = caught ? '#ff5a3a' : '#ffe14a';
      ctx.beginPath(); ctx.ellipse(s * r * 0.33, -r * 0.12, r * 0.15, r * 0.09, s * -0.3, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#1a1a10';
      ctx.beginPath(); ctx.arc(s * r * 0.3, -r * 0.12, r * 0.05, 0, Math.PI * 2); ctx.fill();
    }
    // plati šypsena su dantimis
    ctx.fillStyle = '#1a2e12';
    ctx.beginPath();
    ctx.moveTo(-r * 0.62, r * 0.12);
    ctx.quadraticCurveTo(0, r * (0.62 + 0.08 * Math.sin(t * 24)), r * 0.62, r * 0.12);
    ctx.quadraticCurveTo(0, r * 0.3, -r * 0.62, r * 0.12);
    ctx.fill();
    ctx.fillStyle = '#f6f3d8';
    for (let i = -3; i <= 3; i++) {
      const x = i * r * 0.15;
      ctx.beginPath(); ctx.moveTo(x - r * 0.06, r * 0.22); ctx.lineTo(x + r * 0.06, r * 0.22); ctx.lineTo(x, r * 0.32); ctx.fill();
    }
    ctx.restore();
  },

  drawScreen(game, ctx) {
    if (game.state !== 'play') return;
    const W = game.W, H = game.H;
    if (this.phase === 'laugh') {
      const pulse = 0.5 + 0.5 * Math.sin(game.time * 12);
      const g = ctx.createRadialGradient(W / 2, H / 2, H * 0.3, W / 2, H / 2, H * 0.85);
      g.addColorStop(0, 'rgba(90,200,60,0)');
      g.addColorStop(1, `rgba(90,200,60,${(this.caughtNow ? 0.55 : 0.3) * (0.6 + 0.4 * pulse)})`);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);
    }
    // 2D režime veidas piešiamas ekrane (3D – danguje)
    if (!game.api.is3d() && this.shown > 0.02) this.drawFace(ctx, W / 2, 140, 46, game.time, this.shown, this.caughtNow);
    if (this.phase === 'idle') return;
    const ui = game.ui, w = 250, x = W / 2 - w / 2, y = ui.slot(30);
    const laugh = this.phase === 'laugh';
    ui.panel(x, y, w, 30, { r: 15, accent: laugh ? '#6fdc5a' : '#f2c94c', border: laugh ? 'rgba(111,220,90,0.6)' : 'rgba(242,201,76,0.5)' });
    ui.icon('alert', x + 18, y + 15, 9);
    ctx.font = `bold 12px ${ui.font}`;
    ctx.fillStyle = laugh ? '#e3ffd8' : '#fff3cf';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(laugh ? (this.caughtNow ? 'Pamatė! Grinčas kvatoja...' : 'Grinčas juokiasi – NEJUDĖK!') : 'Ššš... Grinčas tuoj nusijuoks', x + 34, y + 12);
    const k = laugh ? 1 - this.t / this.LAUGH : this.t / this.WARN;
    ui.rr(x + 34, y + 21, w - 46, 4, 2);
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    ctx.fill();
    ui.rr(x + 34, y + 21, (w - 46) * Math.max(0, Math.min(1, k)), 4, 2);
    ctx.fillStyle = laugh ? '#6fdc5a' : '#f2c94c';
    ctx.fill();
    ctx.textBaseline = 'alphabetic';
  },

  // ---------- 3D: veidas danguje prieš akis ----------
  scene3d(game, R) {
    const THREE = R.THREE;
    if (!this._sprite) {
      const c = document.createElement('canvas');
      c.width = c.height = 256;
      this._canvas = c;
      this._tex = new THREE.CanvasTexture(c);
      this._sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: this._tex, transparent: true, depthTest: false, depthWrite: false, fog: false }));
      this._sprite.renderOrder = 999;
      this._glow = R.glow(0x7dff5a, 7, 0);
      this._glow.material.fog = false;
      this._glow.material.depthTest = false;
      this._glow.renderOrder = 998;
    }
    if (this._key !== R.gridKey) {
      this._key = R.gridKey;
      R.dyn.add(this._sprite, this._glow);    // R.dyn išvaloma – pridedame iš naujo
    }
    const vis = this.shown > 0.02;
    this._sprite.visible = this._glow.visible = vis;
    if (!vis) return;
    // perpiešiame tekstūrą (animuota šypsena) – tik kai matyti
    const x = this._canvas.getContext('2d');
    x.clearRect(0, 0, 256, 256);
    this.drawFace(x, 128, 128, 104, game.time, 1, this.caughtNow);
    this._tex.needsUpdate = true;
    const cam = R.camera, dir = R._jDir || (R._jDir = new THREE.Vector3());
    cam.getWorldDirection(dir);
    dir.y = 0; dir.normalize();
    const lift = 1 - this.shown;
    // žemiau sąsajos juostų, bet virš horizonto
    this._sprite.position.set(cam.position.x + dir.x * 6, cam.position.y + 0.75 - lift * 1.2, cam.position.z + dir.z * 6);
    this._sprite.scale.setScalar(2.5);
    this._sprite.material.opacity = this.shown;
    this._glow.position.copy(this._sprite.position);
    this._glow.material.opacity = 0.35 * this.shown;
  },
});
