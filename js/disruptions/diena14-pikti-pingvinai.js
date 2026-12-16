/*
 * GRINČO TRUKDIS #13 (gruodžio 14 d.) – PIKTI PINGVINAI
 *
 * „Grinčas atgabeno piktų pingvinų.“
 * Ant ledo pingvinai čiuožia pilvu greitai pirmyn ir atgal savo juostomis,
 * o ant sniego krypuoja lėčiau. Juostos galuose jie trumpam sustoja ir
 * apsisuka – tada geriausia proga perbėgti. Atsitrenkęs į elfą, pingvinas
 * jį partrenkia: −3 min ir 1,5 s galvos svaigimas (aplink sukasi žvaigždutės,
 * judėti negalima). Po smūgio elfas trumpam apsaugotas.
 *
 * Pingvinai nekeičia žemėlapio ir nežudo, todėl zonų įveikiamumas nesikeičia.
 */
G.disruptions.register({
  day: 14,
  id: 'pikti-pingvinai',
  name: 'Pikti pingvinai',
  description: 'Ant ledo čiuožia pikti pingvinai: atsitrenkęs pingvinas partrenkia elfą (−3 min, svaigsta galva).',

  PENALTY: 3,
  DIZZY: 1.5,
  PAUSE: 0.7,
  // juostos: horizontali (y, x0–x1) arba vertikali (x, y0–y1); ice – čiuožia pilvu
  LANES: {
    dirbtuves: [{ y: 12, a: 2, b: 13, ice: false }],
    ezeras:    [{ y: 2, a: 3, b: 17, ice: true }, { y: 7, a: 6, b: 18, ice: true }, { x: 12, a: 3, b: 11, ice: true }],
    ola:       [{ y: 3, a: 4, b: 15, ice: true }],
  },

  pengs: [],
  dizzy: 0, warned: false,

  newGame() { this.warned = false; },

  levelStart(game, level) {
    this.dizzy = 0;
    this.pengs = (this.LANES[level.id] || []).map((l, i) => ({
      l, s: l.a + (l.b - l.a) * (0.3 + 0.4 * (i % 2)), dir: i % 2 ? -1 : 1, wait: 0, x: 0, y: 0, seed: i * 1.3,
    }));
    for (const q of this.pengs) this.pos(q);
  },

  pos(q) {
    if (q.l.y != null) { q.x = q.s; q.y = q.l.y; } else { q.x = q.l.x; q.y = q.s; }
  },

  update(game, dt) {
    const p = game.player;
    if (this.dizzy > 0) this.dizzy = Math.max(0, this.dizzy - dt);
    const px = p.fx + (p.x - p.fx) * p.t, py = p.fy + (p.y - p.fy) * p.t;
    for (const q of this.pengs) {
      if (q.wait > 0) { q.wait -= dt; if (q.wait <= 0) q.dir = -q.dir; }
      else {
        q.s += q.dir * (q.l.ice ? 3.2 : 1.4) * dt;
        if (q.s >= q.l.b || q.s <= q.l.a) { q.s = Math.max(q.l.a, Math.min(q.l.b, q.s)); q.wait = this.PAUSE; }
      }
      this.pos(q);
      if (p.safe <= 0 && Math.abs(q.x - px) < 0.6 && Math.abs(q.y - py) < 0.6) this.hit(game, q);
    }
  },

  hit(game, q) {
    this.dizzy = this.DIZZY;
    game.player.safe = this.DIZZY + 0.6;
    game.api.shake(0.35);
    game.api.burst(game.player.x, game.player.y, '#ffd24a', 12);
    G.audio.tone(700, 0.12, { type: 'square', vol: 0.08 });
    G.audio.tone(520, 0.12, { type: 'square', vol: 0.08, delay: 0.09 });
    G.audio.tone(160, 0.3, { type: 'triangle', slideTo: 80, vol: 0.12 });
    if (game.level.clock) game.api.addPenalty(this.PENALTY, 'Pingvinas partrenkė');
    if (!this.warned || !game.level.clock) {
      game.api.toast('Piktas pingvinas tave partrenkė! Lauk, kol jis apsisuks juostos gale.', '#cfe9ff', 'alert');
      this.warned = true;
    }
  },

  modifyInput(game, mv) {
    if (this.dizzy > 0) mv.block = true;
  },

  // ---------- Sąsaja ----------
  drawScreen(game, ctx) {
    if (game.state !== 'play' || this.dizzy <= 0) return;
    const W = game.W, H = game.H, a = Math.min(1, this.dizzy / 0.4);
    // žvaigždutės sukasi ratu ekrano viršuje
    for (let i = 0; i < 5; i++) {
      const an = game.time * 5 + i * Math.PI * 2 / 5;
      const x = W / 2 + Math.cos(an) * 90, y = H * 0.36 + Math.sin(an) * 22;
      ctx.save();
      ctx.globalAlpha = a * (0.55 + 0.45 * Math.sin(an));
      ctx.translate(x, y); ctx.rotate(game.time * 6 + i);
      ctx.fillStyle = '#ffe066';
      ctx.beginPath();
      for (let k = 0; k < 10; k++) { const r = k % 2 ? 4 : 10, b = k * Math.PI / 5; ctx.lineTo(Math.cos(b) * r, Math.sin(b) * r); }
      ctx.closePath(); ctx.fill();
      ctx.restore();
    }
  },

  minimap(game, ctx, x0, y0, s) {
    for (const q of this.pengs) {
      ctx.fillStyle = '#111';
      ctx.beginPath(); ctx.arc(x0 + (q.x + 0.5) * s, y0 + (q.y + 0.5) * s, s * 0.55, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.beginPath(); ctx.arc(x0 + (q.x + 0.5) * s, y0 + (q.y + 0.6) * s, s * 0.28, 0, Math.PI * 2); ctx.fill();
    }
  },

  // ---------- 2D (atsarginis) ----------
  drawWorld(game, ctx) {
    const T = game.TILE;
    for (const q of this.pengs) {
      const cx = (q.x + 0.5) * T, cy = (q.y + 0.5) * T;
      ctx.fillStyle = '#16181f';
      ctx.beginPath(); ctx.ellipse(cx, cy, 8, 11, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#f4f6fb';
      ctx.beginPath(); ctx.ellipse(cx, cy + 2, 5, 8, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ff9a1a';
      ctx.beginPath(); ctx.moveTo(cx - 3, cy - 6); ctx.lineTo(cx + 3, cy - 6); ctx.lineTo(cx, cy - 1); ctx.fill();
      ctx.strokeStyle = '#c0392b'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(cx - 5, cy - 11); ctx.lineTo(cx - 1, cy - 9); ctx.moveTo(cx + 5, cy - 11); ctx.lineTo(cx + 1, cy - 9); ctx.stroke();
    }
    if (this.dizzy > 0) {
      const p = game.player;
      for (let i = 0; i < 4; i++) {
        const an = game.time * 6 + i * Math.PI / 2;
        ctx.fillStyle = '#ffe066';
        ctx.fillRect((p.x + 0.5) * T + Math.cos(an) * 12 - 2, p.y * T - 2 + Math.sin(an) * 4, 4, 4);
      }
    }
  },

  // ---------- 3D ----------
  makePenguin(R) {
    const THREE = R.THREE;
    const root = new THREE.Group();
    const body = new THREE.Group();
    root.add(body);
    const black = R.mat(0x16181f, { rough: 0.5 }), white = R.mat(0xf4f6fb, { rough: 0.6 }), orange = R.mat(0xff9a1a, { rough: 0.5 });
    const torso = R.mesh(R.geo('pgTorso', () => new THREE.SphereGeometry(0.22, 16, 12)), black);
    torso.scale.set(1, 1.35, 0.95);
    torso.position.y = 0.32;
    const belly = R.mesh(R.geo('pgBelly', () => new THREE.SphereGeometry(0.18, 14, 10)), white);
    belly.scale.set(0.95, 1.25, 0.7);
    belly.position.set(0, 0.29, 0.1);
    const head = R.mesh(R.geo('pgHead', () => new THREE.SphereGeometry(0.15, 14, 10)), black);
    head.position.y = 0.66;
    const face = R.mesh(R.geo('pgFace', () => new THREE.SphereGeometry(0.11, 12, 8)), white);
    face.scale.set(1.1, 0.9, 0.6);
    face.position.set(0, 0.65, 0.08);
    const beak = R.mesh(R.geo('pgBeak', () => new THREE.ConeGeometry(0.04, 0.13, 8)), orange);
    beak.rotation.x = Math.PI / 2;
    beak.position.set(0, 0.63, 0.18);
    body.add(torso, belly, head, face, beak);
    for (const side of [-1, 1]) {
      const eye = R.mesh(R.geo('pgEye', () => new THREE.SphereGeometry(0.022, 8, 6)), R.mat(0x111111), false);
      eye.position.set(side * 0.05, 0.69, 0.14);
      // piktas antakis
      const brow = R.mesh(R.geo('pgBrow', () => new THREE.BoxGeometry(0.07, 0.015, 0.02)), R.mat(0xc0392b), false);
      brow.position.set(side * 0.05, 0.73, 0.145);
      brow.rotation.z = side * -0.5;
      const wing = R.mesh(R.geo('pgWing', () => new THREE.SphereGeometry(0.1, 10, 8)), black);
      wing.scale.set(0.25, 1, 0.6);
      wing.position.set(side * 0.22, 0.34, 0);
      wing.rotation.z = side * 0.25;
      const foot = R.mesh(R.geo('pgFoot', () => new THREE.BoxGeometry(0.08, 0.025, 0.12)), orange);
      foot.position.set(side * 0.08, 0.015, 0.06);
      body.add(eye, brow, wing, foot);
      (root.userData.wings = root.userData.wings || []).push(wing);
    }
    root.userData.body = body;
    return root;
  },

  scene3d(game, R) {
    const THREE = R.THREE;
    if (this._key !== R.gridKey || this._arr !== this.pengs) {
      this._key = R.gridKey;
      this._arr = this.pengs;
      this._objs = this.pengs.map((q) => {
        const m = this.makePenguin(R);
        m.scale.setScalar(1.25);
        // ledo dulkės už čiuožiančio pingvino
        const spray = R.glow(0xe8f6ff, 0.6, 0);
        R.dyn.add(m, spray);
        return { q, m, spray };
      });
      this._stars = [];
      for (let i = 0; i < 5; i++) {
        const s = R.mesh(R.geo('dizzyStar', () => new THREE.ExtrudeGeometry(R.starShape(0.06, 0.025), { depth: 0.015, bevelEnabled: false })),
          R.mat(0xffe066, { emissive: 0xffc000, ei: 0.8 }), false);
        s.visible = false;
        R.dyn.add(s);
        this._stars.push(s);
      }
    }
    const t = game.time;
    for (const o of this._objs) {
      const q = o.q, b = o.m.userData.body;
      o.m.position.set(q.x + 0.5, 0, q.y + 0.5);
      const dx = q.l.y != null ? q.dir : 0, dz = q.l.y != null ? 0 : q.dir;
      o.m.rotation.y = Math.atan2(dx, dz);
      const sliding = q.l.ice && q.wait <= 0;
      // ant ledo – guli ant pilvo, ant sniego – krypuoja
      const lie = sliding ? Math.PI / 2 - 0.15 : 0;
      b.rotation.x += (lie - b.rotation.x) * 0.25;
      b.position.y = sliding ? 0.2 : Math.abs(Math.sin(t * 9 + q.seed)) * 0.03;
      b.rotation.z = sliding ? 0 : Math.sin(t * 9 + q.seed) * 0.12;
      o.m.userData.wings.forEach((w, i) => { w.rotation.z = (i ? -1 : 1) * (sliding ? 1.2 : 0.25 + Math.abs(Math.sin(t * 9)) * 0.3); });
      o.spray.visible = sliding;
      o.spray.position.set(q.x + 0.5 - dx * 0.45, 0.08, q.y + 0.5 - dz * 0.45);
      o.spray.material.opacity = 0.5 + 0.2 * Math.sin(t * 20);
    }
    const dz = this.dizzy > 0;
    this._stars.forEach((s, i) => {
      s.visible = dz;
      if (!dz) return;
      const an = t * 4 + i * Math.PI * 2 / 5;
      // aplink galvą, prieš akis
      const f = game.player.face || { dx: 0, dy: 1 };
      const cx = R.playerPos.x + f.dx * 0.3, cz = R.playerPos.z + f.dy * 0.3;
      s.position.set(cx + Math.cos(an) * 0.2 * Math.abs(f.dy), 1.1 + Math.sin(an) * 0.04, cz + Math.cos(an) * 0.2 * Math.abs(f.dx));
      s.rotation.set(0, t * 3, 0);
    });
  },
});
