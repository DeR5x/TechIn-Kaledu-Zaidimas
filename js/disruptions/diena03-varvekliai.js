/*
 * GRINČO TRUKDIS #2 (gruodžio 3 d.) – VARVEKLIAI
 *
 * „Grinčas apkalė uolas aštriais varvekliais.“
 * Kai elfas priartėja (stovi greta, ir įstrižai), varveklis sudreba,
 * ant žemės atsiranda šešėlis, o po sekundės varveklis nukrenta.
 * Jei elfas tuo metu stovi po juo – bauda (pagal sunkumą, 10–20 min) ir grįžimas į zonos pradžią.
 * Nukritęs varveklis sudūžta; zoną pradėjus iš naujo, jie vėl kabo.
 */
G.disruptions.register({
  day: 3,
  id: 'varvekliai',
  name: 'Varvekliai',
  description: 'Priartėjus varveklis sudreba ir po sekundės nukrenta. Nestovėk po juo!',

  SHAKE_TIME: 1.0,   // kiek sekundžių dreba prieš nukrisdamas
  FALL_TIME: 0.18,   // kiek trunka kritimas
  PENALTY: 15,

  // Varveklių vietos kiekvienoje zonoje [x, y]
  spots: {
    dirbtuves: [[9, 7], [11, 7]],
    ezeras:    [[11, 2], [17, 8]],
    miskas:    [[10, 7], [18, 6]],
    tiltai:    [[10, 7], [2, 8]],
    ola:       [[5, 9], [13, 11], [18, 8]],
  },

  icicles: [],
  warned: false,

  levelStart(game, level) {
    this.icicles = (this.spots[level.id] || []).map(([x, y]) => ({ x, y, state: 'idle', t: 0 }));
  },

  near(p, ic) {
    return Math.abs(p.x - ic.x) <= 1 && Math.abs(p.y - ic.y) <= 1;
  },

  update(game, dt) {
    const p = game.player;
    for (const ic of this.icicles) {
      if (ic.state === 'idle' && this.near(p, ic)) {
        ic.state = 'shake';
        ic.t = 0;
        [2400, 2800, 2600].forEach((f, i) => G.audio.tone(f, 0.08, { type: 'triangle', vol: 0.06, delay: i * 0.07 }));
        if (!this.warned) {
          this.warned = true;
          game.api.toast('Varveklis dreba! Po sekundės jis nukris.', '#bfe9ff');
        }
      } else if (ic.state === 'shake') {
        ic.t += dt;
        if (ic.t >= this.SHAKE_TIME) { ic.state = 'fall'; ic.t = 0; }
      } else if (ic.state === 'fall') {
        ic.t += dt;
        if (ic.t >= this.FALL_TIME) {
          ic.state = 'gone';
          G.audio.noise(0.25, { filter: 'highpass', freq: 2500, vol: 0.3 });
          game.api.burst(ic.x, ic.y, '#d8f3ff', 14);
          if (this.hits(p, ic)) { this.hit(game); return; }
        }
      }
    }
  },

  // Ar elfas po varvekliu (tikrinama pagal tikrą, judančią padėtį)
  hits(p, ic) {
    if (p.safe > 0) return false;
    const px = p.fx + (p.x - p.fx) * p.t, py = p.fy + (p.y - p.fy) * p.t;
    return Math.abs(px - ic.x) < 0.55 && Math.abs(py - ic.y) < 0.55;
  },

  hit(game) {
    G.audio.tone(200, 0.4, { type: 'sawtooth', slideTo: 60, vol: 0.12 });
    game.api.shake(0.4);
    game.api.flash('190,230,255', 0.4);
    game.api.toast('Bumpt! Varveklis nukrito ant galvos. Grįžti į zonos pradžią.', '#bfe9ff');
    game.api.addPenalty(game.api.penalty ? game.api.penalty() : this.PENALTY);
    game.api.respawn(); // iš naujo pakabina ir varveklius
  },

  drawIcicle(ctx, cx, top, len) {
    ctx.fillStyle = '#e6f7ff';
    ctx.strokeStyle = '#7fb8d8';
    ctx.lineWidth = 1;
    const spikes = [[-7, 0.6], [0, 1], [7, 0.75]];
    for (const [ox, k] of spikes) {
      ctx.beginPath();
      ctx.moveTo(cx + ox - 4, top);
      ctx.lineTo(cx + ox + 4, top);
      ctx.lineTo(cx + ox, top + len * k);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.fillRect(cx - 1, top + 2, 1.5, len * 0.5);
  },

  drawWorld(game, ctx) {
    const T = game.TILE;
    for (const ic of this.icicles) {
      const cx = ic.x * T + T / 2, top = ic.y * T - 2;
      if (ic.state === 'gone') {
        // sudužusio varveklio šukelės
        ctx.fillStyle = 'rgba(220,245,255,0.85)';
        ctx.fillRect(cx - 8, ic.y * T + 22, 4, 2);
        ctx.fillRect(cx + 3, ic.y * T + 25, 5, 2);
        ctx.fillRect(cx - 2, ic.y * T + 18, 3, 2);
        continue;
      }
      if (ic.state === 'shake' || ic.state === 'fall') {
        // šešėlis ant žemės – įspėjimas, kur kris
        const k = ic.state === 'shake' ? ic.t / this.SHAKE_TIME : 1;
        ctx.fillStyle = `rgba(20,40,80,${0.15 + 0.3 * k})`;
        ctx.beginPath();
        ctx.ellipse(cx, ic.y * T + T - 7, 6 + 7 * k, 3 + 2 * k, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      let dx = 0, dy = 0;
      if (ic.state === 'shake') dx = Math.sin(game.time * 60) * (1 + 2 * ic.t);
      if (ic.state === 'fall') { const f = ic.t / this.FALL_TIME; dy = f * f * (T - 6); }
      this.drawIcicle(ctx, cx + dx, top + dy, 16);
    }
  },

  // ---------- 3D ----------
  scene3d(game, R) {
    const THREE = R.THREE;
    if (this._key !== R.gridKey || this._arr !== this.icicles) {
      this._key = R.gridKey;
      this._arr = this.icicles;
      this._objs = this.icicles.map((ic) => {
        const base = R.tile(ic.x, ic.y);
        // ledinė arka per visą langelį: du stulpai ir skersinis su sniegu,
        // nuo kurio ir kabo varvekliai (nebe kabo ore)
        const ledge = new THREE.Group();
        const iceBlue = R.mat(0x9cc7e0, { flat: true, rough: 0.35 });
        for (const sx of [-0.44, 0.44]) {
          const post = R.mesh(R.geo('icpost', () => R.jitter(new THREE.CylinderGeometry(0.07, 0.1, 2.0, 6, 3), 0.03, 4)), iceBlue);
          post.position.set(sx, 1.0, 0);
          ledge.add(post);
        }
        const beam = R.mesh(R.geo('icbeam', () => R.jitter(new THREE.BoxGeometry(1.05, 0.16, 0.24, 4, 1, 1), 0.03, 5)), iceBlue);
        beam.position.set(0, 1.98, 0);
        const cap = R.mesh(R.geo('iccap', () => R.jitter(new THREE.BoxGeometry(1.1, 0.1, 0.3, 5, 1, 1), 0.04, 6)), R.mat(0xf6f9ff, { flat: true }));
        cap.position.set(0, 2.1, 0);
        ledge.add(beam, cap);
        // arka pasukta skersai pagrindinės krypties (kad praeiti būtų po ja)
        const horiz = '#T'.includes(game.api.tileAt(ic.x, ic.y - 1)) || '#T'.includes(game.api.tileAt(ic.x, ic.y + 1));
        ledge.rotation.y = horiz ? Math.PI / 2 : 0;
        ledge.position.set(base.x, 0, base.z);
        const spikes = new THREE.Group();
        const iceM = R.mat(0xdff6ff, { rough: 0.05, metal: 0.1, transparent: true, opacity: 0.9 });
        [[-0.16, 0.5], [0.02, 0.75], [0.18, 0.6], [0.08, 0.42]].forEach(([ox, len], i) => {
          const c = R.mesh(R.geo('icicle' + i, () => new THREE.ConeGeometry(0.09, len, 6)), iceM);
          c.rotation.x = Math.PI;
          c.position.set(ox, -len / 2, (i % 2) * 0.08 - 0.04);
          spikes.add(c);
        });
        spikes.position.set(base.x, 1.9, base.z);
        const warn = R.decal(0x14305a, 0);
        warn.position.set(base.x, 0.015, base.z);
        const debris = new THREE.Group();
        for (let k = 0; k < 5; k++) {
          const d = R.mesh(R.geo('debris', () => new THREE.TetrahedronGeometry(0.07)), iceM);
          d.position.set(base.x + (k - 2) * 0.12, 0.04, base.z + ((k * 7) % 5 - 2) * 0.08);
          d.rotation.set(k, k * 2, 0);
          debris.add(d);
        }
        debris.visible = false;
        R.dyn.add(ledge, spikes, warn, debris);
        return { ic, spikes, warn, debris, bx: base.x };
      });
    }
    for (const o of this._objs) {
      const ic = o.ic;
      o.spikes.visible = ic.state !== 'gone';
      o.debris.visible = ic.state === 'gone';
      o.spikes.position.x = o.bx;
      o.spikes.position.y = 1.9;
      o.warn.material.opacity = 0;
      if (ic.state === 'shake') {
        const k = ic.t / this.SHAKE_TIME;
        o.spikes.position.x = o.bx + Math.sin(game.time * 60) * (0.02 + 0.05 * k);
        o.warn.material.opacity = 0.2 + 0.4 * k;
        o.warn.scale.setScalar(0.4 + 0.6 * k);
      } else if (ic.state === 'fall') {
        const f = ic.t / this.FALL_TIME;
        o.spikes.position.y = 1.9 - f * f * 1.85;
        o.warn.material.opacity = 0.6;
      }
    }
  },
});
