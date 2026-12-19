/*
 * GRINČO TRUKDIS #15 (gruodžio 16 d.) – UŽBURTOS EGLĖS
 *
 * „Grinčas užbūrė egles.“
 * Tarp paprastų eglių stovi užburtos – su švytinčiomis violetinėmis akimis.
 * Kol į jas žiūri, jos sustingsta. Bet vos nusisuki, jos girgždėdamos
 * slenka į tave (po langelį kas ~0,9 s, ne toliau kaip per 2 langelius nuo
 * savo vietos). Jei užburta eglė atsiduria greta ir tu į ją nežiūri
 * ilgiau nei akimirką – ji sugriebia šakomis: bauda ir grįžimas į zonos
 * pradžią. Ilgai žiūrima eglė susigėsta ir atsitraukia atgal į savo vietą,
 * todėl kelio ji niekada neužtvers visam laikui.
 *
 * Eglės juda tik sniegu ('.', 'd', 'g'), nelipa ant šukių, raktų, ženklų ir
 * šešėlių. Savo vietose jos užima langelį ('u'), o tools/check-levels.js
 * tikrina, kad zonos lieka įveikiamos ir su jomis.
 */
G.disruptions.register({
  day: 16,
  id: 'uzburtos-egles',
  name: 'Užburtos eglės',
  description: 'Užburtos eglės slenka į elfą, kai į jas nežiūri. Atsisuk – jos sustingsta!',

  solid: 'u',
  MOVE: 0.9,         // kas kiek sekundžių pasislenka
  LEASH: 2,          // kiek toliausiai nuo savo vietos
  RANGE: 5,          // iš kiek toli „jaučia“ elfą
  GRAB: 0.7,         // kiek laiko turi būti greta nematoma, kad sugriebtų
  SHY: 1.4,          // po kiek laiko žiūrima eglė ima trauktis
  HOMES: {
    dirbtuves: [[6, 2]],
    miskas:    [[8, 1], [10, 5], [6, 9]],
  },

  transformRows(rows, levelId) {
    const hs = this.HOMES[levelId];
    if (!hs) return rows;
    const g = rows.map(r => [...r]);
    for (const [x, y] of hs) g[y][x] = 'u';
    return g.map(r => r.join(''));
  },

  trees: [],
  grabT: 0, warned: false, rustle: 0,

  newGame() { this.warned = false; },

  levelStart(game, level) {
    this.grabT = 0;
    this.trees = (this.HOMES[level.id] || []).map(([x, y], i) => {
      const under = game.api.tileAt(x, y) === 'u' ? '.' : game.api.tileAt(x, y);
      game.api.setTile(x, y, 'u');
      return { x, y, hx: x, hy: y, under, fx: x, fy: y, k: 1, t: i * 0.3, seen: 0, seed: i * 2.1 };
    });
  },

  // ar elfas žiūri į eglę (pirmuoju asmeniu – ~60° kūgis prieš akis)
  seenBy(game, tr) {
    const p = game.player;
    const f = game.api.is3d() && p.face ? p.face : { dx: p.dx, dy: p.dy };
    const vx = tr.x - p.x, vy = tr.y - p.y, d = Math.hypot(vx, vy);
    if (d === 0 || d > 7) return false;
    return (vx * f.dx + vy * f.dy) / d > 0.45;
  },

  // langeliai, kur stovi kitų trukdžių daiktai – ten eglė neina
  occupied(game, x, y) {
    if (game.enemies.some(e => (e.x === x && e.y === y) || (e.fx === x && e.fy === y))) return true;
    if (this.trees.some(t => t.x === x && t.y === y)) return true;
    for (const d of G.disruptions.active()) {
      if (d === this) continue;
      for (const arr of [d.keys, d.runes, d.signs]) if (arr && arr.some(o => !o.got && o.x === x && o.y === y)) return true;
      const f = d.fake;
      if (f && ((f.x === x && f.y === y) || (f.nx === x && f.ny === y))) return true;
    }
    return false;
  },

  canEnter(game, tr, x, y) {
    const p = game.player;
    if (!'.dg'.includes(game.api.tileAt(x, y))) return false;
    if ((p.x === x && p.y === y) || (p.fx === x && p.fy === y)) return false;
    if (Math.abs(x - tr.hx) + Math.abs(y - tr.hy) > this.LEASH) return false;
    return !this.occupied(game, x, y);
  },

  moveTree(game, tr, x, y) {
    game.api.setTile(tr.x, tr.y, tr.under);
    tr.under = game.api.tileAt(x, y);
    tr.fx = tr.x; tr.fy = tr.y; tr.k = 0;
    tr.x = x; tr.y = y;
    game.api.setTile(x, y, 'u');
    const p = game.player;
    const near = Math.abs(p.x - x) + Math.abs(p.y - y);
    G.audio.tone(70 + Math.random() * 20, 0.35, { type: 'sawtooth', slideTo: 50, vol: near < 4 ? 0.06 : 0.025 });
    G.audio.noise(0.25, { filter: 'lowpass', freq: 400, vol: near < 4 ? 0.12 : 0.05 });
  },

  update(game, dt) {
    const p = game.player;
    let grabbing = false;
    for (const tr of this.trees) {
      if (tr.k < 1) tr.k = Math.min(1, tr.k + dt / 0.45);
      const seen = this.seenBy(game, tr);
      tr.seen = seen ? tr.seen + dt : 0;
      tr.t += dt;
      const dist = Math.abs(p.x - tr.x) + Math.abs(p.y - tr.y);
      // greta ir nematoma – griebia
      if (dist === 1 && !seen && p.safe <= 0) {
        grabbing = true;
        this.grabT += dt;
        if (this.grabT >= this.GRAB) { this.grab(game); return; }
      }
      if (tr.t < this.MOVE || tr.k < 1) continue;
      tr.t = 0;
      if (seen && tr.seen > this.SHY && (tr.x !== tr.hx || tr.y !== tr.hy)) {
        // susigėdusi traukiasi namo
        const opts = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([dx, dy]) => [tr.x + dx, tr.y + dy])
          .filter(([x, y]) => Math.abs(x - tr.hx) + Math.abs(y - tr.hy) < Math.abs(tr.x - tr.hx) + Math.abs(tr.y - tr.hy))
          .filter(([x, y]) => (x === tr.hx && y === tr.hy) || this.canEnter(game, tr, x, y));
        if (opts.length && !(p.x === opts[0][0] && p.y === opts[0][1])) this.moveTree(game, tr, opts[0][0], opts[0][1]);
      } else if (!seen && dist > 1 && dist <= this.RANGE) {
        const opts = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([dx, dy]) => [tr.x + dx, tr.y + dy])
          .filter(([x, y]) => Math.abs(p.x - x) + Math.abs(p.y - y) < dist && this.canEnter(game, tr, x, y));
        if (opts.length) {
          this.moveTree(game, tr, opts[0][0], opts[0][1]);
          if (!this.warned && dist <= 4) {
            this.warned = true;
            game.api.toast('Užburta eglė pajudėjo! Jos slenka, kai į jas nežiūri.', '#d9a8ff', 'ghost');
          }
        }
      }
    }
    if (!grabbing) this.grabT = Math.max(0, this.grabT - dt * 2);
    if (grabbing) {
      this.rustle -= dt;
      if (this.rustle <= 0) { this.rustle = 0.3; G.audio.noise(0.2, { filter: 'bandpass', freq: 700, vol: 0.1 }); }
    }
  },

  grab(game) {
    this.grabT = 0;
    G.audio.tone(90, 0.6, { type: 'sawtooth', slideTo: 40, vol: 0.14 });
    G.audio.noise(0.5, { filter: 'lowpass', freq: 600, vol: 0.3 });
    game.api.shake(0.45);
    game.api.flash('90,40,140', 0.45);
    game.api.toast('Užburta eglė sugriebė tave šakomis! Grįžti į zonos pradžią.', '#d9a8ff', 'ghost');
    if (game.level.clock) game.api.addPenalty(game.api.penalty ? game.api.penalty() : 15);
    game.api.respawn();
  },

  // ---------- Sąsaja ----------
  drawScreen(game, ctx) {
    if (game.state !== 'play' || this.grabT <= 0.05) return;
    const W = game.W, H = game.H, k = Math.min(1, this.grabT / this.GRAB);
    // šakos lenda iš ekrano kraštų
    ctx.strokeStyle = `rgba(40,25,15,${0.85 * k})`;
    ctx.lineCap = 'round';
    for (let i = 0; i < 6; i++) {
      const left = i % 2 === 0, y0 = H * (0.25 + (i >> 1) * 0.25);
      const len = 40 + k * 110;
      ctx.lineWidth = 7 - (i >> 1);
      ctx.beginPath();
      ctx.moveTo(left ? 0 : W, y0);
      const ex = left ? len : W - len, ey = y0 + Math.sin(game.time * 6 + i) * 8;
      ctx.quadraticCurveTo(left ? len * 0.5 : W - len * 0.5, y0 - 20, ex, ey);
      ctx.stroke();
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(ex, ey); ctx.lineTo(ex + (left ? 14 : -14), ey - 10); ctx.moveTo(ex, ey); ctx.lineTo(ex + (left ? 16 : -16), ey + 6); ctx.stroke();
    }
    const ui = game.ui, w = 214, x = W / 2 - w / 2, y = ui.slot(26);
    ui.panel(x, y, w, 26, { r: 13, accent: '#b07cff', border: 'rgba(176,124,255,0.6)' });
    ui.icon('ghost', x + 16, y + 13, 8);
    ctx.font = `bold 12px ${ui.font}`;
    ctx.fillStyle = '#efe3ff';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('Kažkas girgžda už nugaros...', x + 30, y + 13.5);
    ctx.textBaseline = 'alphabetic';
  },

  minimap(game, ctx, x0, y0, s) {
    const dark = !!game.level.dark;
    for (const tr of this.trees) {
      if (dark && !game.explored.has(tr.y * game.COLS + tr.x)) continue;
      ctx.fillStyle = '#2f6b3a';
      ctx.fillRect(x0 + tr.x * s, y0 + tr.y * s, s, s);
      ctx.fillStyle = '#d9a8ff';
      ctx.fillRect(x0 + tr.x * s + 1, y0 + tr.y * s + 2, 1.5, 1.5);
      ctx.fillRect(x0 + tr.x * s + s - 2.5, y0 + tr.y * s + 2, 1.5, 1.5);
    }
  },

  // ---------- 2D (atsarginis) ----------
  drawTile(game, ctx, x, y, t) {
    if (t !== 'u') return;
    const T = game.TILE, cx = x * T + T / 2, by = y * T + T - 3;
    ctx.fillStyle = '#4a2f1c';
    ctx.fillRect(cx - 3, by - 6, 6, 6);
    for (let i = 0; i < 3; i++) {
      const w = 26 - i * 6, top = by - 10 - i * 7;
      ctx.fillStyle = '#16452a';
      ctx.beginPath(); ctx.moveTo(cx - w / 2, top + 8); ctx.lineTo(cx, top - 6); ctx.lineTo(cx + w / 2, top + 8); ctx.fill();
    }
    ctx.fillStyle = '#e0b8ff';
    ctx.fillRect(cx - 5, by - 17, 3, 2);
    ctx.fillRect(cx + 2, by - 17, 3, 2);
  },

  // ---------- 3D ----------
  makeTree(R) {
    const THREE = R.THREE;
    const g = new THREE.Group();
    const body = new THREE.Group();
    g.add(body);
    // tikra eglė (tokia pati kaip miške, tik tamsesnė), o jei modelių nėra – iš kūgių
    const pine = R.models.asset && R.models.asset('pine2', { height: 2.0, maxWidth: 1.1, snow: 0, leafTint: 0x3f6e4c });
    if (pine) {
      for (const part of pine) {
        const m = new THREE.Mesh(part.g, part.m);
        m.position.set(...part.pos);
        m.scale.set(...part.scale);
        m.castShadow = m.receiveShadow = true;
        if (part.depth) m.customDepthMaterial = part.depth;
        body.add(m);
      }
    } else {
      const trunk = R.mesh(R.geo('utTrunk', () => new THREE.CylinderGeometry(0.1, 0.14, 0.45, 7)), R.mat(0x4a2f1c));
      trunk.position.y = 0.22;
      body.add(trunk);
      const green = R.mat(0x1b4f2e, { flat: true }), snow = R.mat(0xf2f6ff, { flat: true });
      [[0.62, 0.75, 0.62], [0.5, 0.65, 1.05], [0.36, 0.55, 1.42]].forEach(([r, h, y], i) => {
        const c = R.mesh(R.geo('utCone' + i, () => R.jitter(new THREE.ConeGeometry(r, h, 8), 0.04, 20 + i)), green);
        c.position.y = y;
        const s = R.mesh(R.geo('utSnow' + i, () => new THREE.ConeGeometry(r * 0.55, h * 0.35, 8)), snow);
        s.position.y = y + h * 0.33;
        body.add(c, s);
      });
    }
    // veidas: švytinčios akys ir kreiva burna
    const face = new THREE.Group();
    face.position.set(0, 0.95, pine ? 0.5 : 0.4);
    for (const side of [-1, 1]) {
      const eye = R.mesh(R.geo('utEye', () => new THREE.SphereGeometry(0.06, 8, 6)), R.mat(0xe0b8ff, { basic: true }), false);
      eye.scale.set(1.3, 0.7, 0.5);
      eye.position.set(side * 0.14, 0.12, 0);
      eye.rotation.z = side * 0.35;
      face.add(eye);
      const gl = R.glow(0xb07cff, 0.45, 0.7);
      gl.position.copy(eye.position);
      face.add(gl);
    }
    const mouth = R.mesh(R.geo('utMouth', () => new THREE.BoxGeometry(0.26, 0.05, 0.04)), R.mat(0x0d0a12), false);
    mouth.position.set(0, -0.08, 0.02);
    face.add(mouth);
    body.add(face);
    // šakos-rankos
    const arms = [];
    for (const side of [-1, 1]) {
      const pivot = new THREE.Group();
      pivot.position.set(side * 0.35, 0.7, 0.1);
      const arm = R.mesh(R.geo('utArm', () => new THREE.CylinderGeometry(0.025, 0.04, 0.55, 5)), R.mat(0x4a2f1c));
      arm.position.y = 0.25;
      const twig = R.mesh(R.geo('utTwig', () => new THREE.CylinderGeometry(0.015, 0.02, 0.2, 4)), R.mat(0x4a2f1c));
      twig.position.set(side * 0.06, 0.45, 0);
      twig.rotation.z = side * -0.8;
      pivot.add(arm, twig);
      pivot.rotation.z = side * -1.1;
      body.add(pivot);
      arms.push(pivot);
    }
    g.userData = { body, arms, face, mouth };
    return g;
  },

  scene3d(game, R) {
    if (this._key !== R.gridKey || this._arr !== this.trees) {
      this._key = R.gridKey;
      this._arr = this.trees;
      this._objs = this.trees.map((tr) => {
        const m = this.makeTree(R);
        m.scale.setScalar(R.models.asset ? 1 : 1.15);
        R.dyn.add(m);
        return { tr, m, yaw: 0 };
      });
    }
    const t = game.time;
    for (const o of this._objs) {
      const tr = o.tr, u = o.m.userData;
      const k = tr.k < 1 ? 1 - Math.pow(1 - tr.k, 2) : 1;
      const x = tr.fx + (tr.x - tr.fx) * k + 0.5, z = tr.fy + (tr.y - tr.fy) * k + 0.5;
      o.m.position.set(x, tr.k < 1 ? Math.sin(tr.k * Math.PI) * 0.12 : 0, z);
      // visada atsisukusi į elfą
      const want = Math.atan2(R.playerPos.x - x, R.playerPos.z - z);
      let d = want - o.yaw;
      while (d > Math.PI) d -= Math.PI * 2;
      while (d < -Math.PI) d += Math.PI * 2;
      o.yaw += d * 0.08;
      o.m.rotation.y = o.yaw;
      const moving = tr.k < 1;
      u.body.rotation.x = moving ? 0.18 : 0;
      const reach = this.grabT > 0 && Math.abs(game.player.x - tr.x) + Math.abs(game.player.y - tr.y) === 1 ? this.grabT / this.GRAB : 0;
      u.arms.forEach((a, i) => {
        const side = i ? 1 : -1;
        a.rotation.z = side * (-1.1 + reach * 0.9) + Math.sin(t * 3 + tr.seed + i) * 0.08;
        a.rotation.x = -reach * 0.9;
      });
      u.mouth.scale.y = 1 + reach * 3 + (moving ? 1 : 0);
    }
  },
});
