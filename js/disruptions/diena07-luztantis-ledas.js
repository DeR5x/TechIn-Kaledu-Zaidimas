/*
 * GRINČO TRUKDIS #6 (gruodžio 7 d.) – LŪŽTANTIS LEDAS
 *
 * „Grinčas palieka pėdsakus ant ledo.“
 * Kai kuriose zonose sniegą ir ledą pakeitė plonas, įtrūkinėjęs ledas ('l').
 * Per jį saugu eiti tik žaliais Grinčo pėdsakais ('k') – Grinčas sunkus, tad
 * kur jis praėjo, ten ledas tikrai atlaiko. Užlipus ant plono ledo be pėdsakų,
 * ledas su traškesiu lūžta ir elfas įkrenta į vandenį (kaip ir properšoje).
 * Ant ežero pėdsakai dar ir sustabdo slydimą, o įslydus į ploną ledą – lūžta.
 *
 * Laukai aprašyti FIELDS: stačiakampis (x0, y0, x1, y1) virsta plonu ledu,
 * o path – pėdsakų takas per jį. Keičiami tik vaikštomi langeliai ('.', 'd',
 * 'g', 'i'), todėl šukės, vartai, medžiai ir sienos lieka savo vietose.
 * tools/check-levels.js pritaiko tuos pačius laukus (transformRows) ir patikrina,
 * kad visas zonas vis dar įmanoma įveikti ir surinkti visas rakto dalis.
 */
G.disruptions.register({
  day: 7,
  id: 'luztantis-ledas',
  name: 'Lūžtantis ledas',
  description: 'Grinčas palieka pėdsakus ant ledo: saugu eiti tik žaliais Grinčo pėdsakais, kitur ledas lūžta.',

  FIELDS: {
    // dirbtuvių kiemas perskirtas užšalusiu grioviu – į rytinę pusę vedantis takas vingiuoja
    dirbtuves: [{ rect: [15, 1, 16, 12], path: [[15, 7], [15, 8], [16, 8]] }],
    // ežero kampas prie vartų: pėdsakai ir sustabdo slydimą
    ezeras: [{ rect: [15, 9, 18, 12], path: [[15, 11], [16, 11], [16, 12]] }],
    // miško kišenė su šuke – užšalęs upelis
    miskas: [{ rect: [10, 11, 16, 12], path: [[10, 11], [11, 11], [12, 11], [12, 12], [13, 12], [14, 12], [14, 11], [15, 11]] }],
    // vidurinė tiltų sala – ledas lūžta visur, išskyrus vingiuotą pėdsakų taką
    tiltai: [{ rect: [9, 6, 11, 8], path: [[9, 8], [10, 8], [10, 7], [10, 6], [11, 7], [11, 8]] }],
  },
  CHANGEABLE: '.dgi',

  // Gryna funkcija (be žaidimo): pritaiko laukus žemėlapio eilutėms. Naudoja ir lygių patikra.
  transformRows(rows, levelId) {
    const fields = this.FIELDS[levelId];
    if (!fields) return rows;
    const g = rows.map(r => [...r]);
    for (const f of fields) {
      const [x0, y0, x1, y1] = f.rect;
      const onPath = new Set(f.path.map(([x, y]) => x + ',' + y));
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
        if (!this.CHANGEABLE.includes(g[y][x])) continue;
        g[y][x] = onPath.has(x + ',' + y) ? 'k' : 'l';
      }
    }
    return g.map(r => r.join(''));
  },

  warnedLevels: null,
  breaking: null,     // { x, y, t } – lūžtantis ledas po elfu
  crackTex: null,

  newGame() { this.warnedLevels = new Set(); this.breaking = null; this.breaks = 0; },

  levelStart(game, level) {
    this.breaking = null;
    if (!this.FIELDS[level.id]) return;
    const p = game.player;
    for (const f of this.FIELDS[level.id]) {
      const [x0, y0, x1, y1] = f.rect;
      const onPath = new Set(f.path.map(([x, y]) => x + ',' + y));
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
        if (p.x === x && p.y === y) continue;
        if (!this.CHANGEABLE.includes(game.api.tileAt(x, y))) continue;
        game.api.setTile(x, y, onPath.has(x + ',' + y) ? 'k' : 'l');
      }
    }
    if (!this.warnedLevels) this.warnedLevels = new Set();
    if (!this.warnedLevels.has(level.id)) {
      this.warnedLevels.add(level.id);
      game.api.toast('Plonas ledas! Eik tik žaliais Grinčo pėdsakais.', '#9dff8a', 'alert');
    }
  },

  stepTime(game, step) {
    if (step.to === 'k') {
      if (!step.slide) G.audio.sfx.iceStep();
      return;
    }
    if (step.to !== 'l') return;
    // Ledas lūžta: langelis tampa vandeniu, todėl atėjus į jį elfas įkrenta (game.js arrive()).
    game.api.setTile(step.toX, step.toY, 'x');
    step.mul *= 1.9;                         // sulėtintas kritimas – spėji pamatyti, kaip lūžta
    this.breaking = { x: step.toX, y: step.toY, t: 0 };
    G.audio.sfx.crack();
    setTimeout(() => G.audio.sfx.crack(), 120);
    G.audio.noise(0.35, { filter: 'bandpass', freq: 900, vol: 0.3 });
    game.api.shake(0.25);
    game.api.burst(step.toX, step.toY, '#d8f2ff', 16);
    if ((this.breaks = (this.breaks || 0) + 1) <= 2) game.api.toast('Ledas lūžta! Saugu tik ant žalių pėdsakų.', '#8fd3ff', 'water');
  },

  update(game, dt) {
    if (this.breaking) this.breaking.t += dt;
  },

  onFall() { this.breaking = null; },

  // ---------- 2D (atsarginis) ----------
  drawTile(game, ctx, x, y, t) {
    if (t !== 'l' && t !== 'k') return;
    const T = game.TILE, px = x * T, py = y * T;
    ctx.fillStyle = t === 'l' ? '#6fa6cc' : '#9fd0ea';
    ctx.fillRect(px, py, T, T);
    ctx.strokeStyle = 'rgba(255,255,255,0.75)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(px + 4 + (x * 7) % 9, py + 3); ctx.lineTo(px + 15, py + 15); ctx.lineTo(px + T - 4, py + 10 + (y * 5) % 12);
    ctx.moveTo(px + 15, py + 15); ctx.lineTo(px + 9 + (y * 3) % 10, py + T - 3);
    ctx.stroke();
    if (t === 'k') {
      const a = 0.65 + 0.35 * Math.sin(game.time * 4 + x + y);
      ctx.fillStyle = `rgba(80,220,70,${a})`;
      ctx.beginPath();
      ctx.ellipse(px + 11, py + 19, 4, 6, -0.2, 0, Math.PI * 2);
      ctx.ellipse(px + 21, py + 12, 4, 6, 0.2, 0, Math.PI * 2);
      ctx.fill();
    }
  },

  minimap(game, ctx, x0, y0, s) {
    const dark = !!game.level.dark;
    for (let y = 0; y < game.ROWS; y++) for (let x = 0; x < game.COLS; x++) {
      const t = game.grid[y][x];
      if (t !== 'l' && t !== 'k') continue;
      if (dark && !game.explored.has(y * game.COLS + x)) continue;
      ctx.fillStyle = t === 'l' ? '#4f86b0' : '#5ee04a';
      ctx.fillRect(x0 + x * s, y0 + y * s, s, s);
    }
  },

  // ---------- 3D ----------
  cracks(R) {
    if (this.crackTex) return this.crackTex;
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const g = c.getContext('2d');
    g.strokeStyle = 'rgba(255,255,255,0.95)';
    g.lineCap = 'round';
    let seed = 7;
    const rnd = () => (seed = (seed * 9301 + 49297) % 233280) / 233280;
    const branch = (x, y, a, len, w) => {
      if (len < 6 || w < 0.4) return;
      const nx = x + Math.cos(a) * len, ny = y + Math.sin(a) * len;
      g.lineWidth = w;
      g.beginPath(); g.moveTo(x, y); g.lineTo(nx, ny); g.stroke();
      branch(nx, ny, a + (rnd() - 0.5) * 0.9, len * 0.75, w * 0.8);
      if (rnd() < 0.55) branch(nx, ny, a + (rnd() < 0.5 ? 1 : -1) * (0.6 + rnd() * 0.6), len * 0.55, w * 0.6);
    };
    for (let i = 0; i < 6; i++) branch(64, 64, i * 1.05 + rnd() * 0.4, 22 + rnd() * 10, 2.4);
    g.lineWidth = 1;
    g.beginPath(); g.arc(64, 64, 18, 0, Math.PI * 2); g.stroke();
    const tex = new R.THREE.CanvasTexture(c);
    this.crackTex = tex;
    return tex;
  },

  tile3d(game, R, x, y, t) {
    if (t !== 'l' && t !== 'k') return null;
    const THREE = R.THREE;
    const grp = new THREE.Group();
    const thin = t === 'l';
    // ledo plokštė virš sniego – plona ir tamsi (matosi vanduo), pėdsakų – storesnė ir šviesesnė
    const plate = R.mesh(R.geo('thinIce', () => new THREE.BoxGeometry(1, 0.05, 1)),
      R.mat(thin ? 0x3f7fae : 0x9fd3ef, { rough: 0.05, metal: 0.35, emissive: thin ? 0x0b2a48 : 0x1a3a50, ei: 0.6 }), false);
    plate.receiveShadow = true;
    plate.position.y = 0.012;
    grp.add(plate);
    // įtrūkimai
    if (!this.crackMat) {
      this.crackMat = new THREE.MeshBasicMaterial({ map: this.cracks(R), transparent: true, opacity: 0.85, depthWrite: false });
      this.crackMatFaint = new THREE.MeshBasicMaterial({ map: this.cracks(R), transparent: true, opacity: 0.3, depthWrite: false });
    }
    const crack = new THREE.Mesh(R.geo('thinCrack', () => new THREE.PlaneGeometry(0.98, 0.98)), thin ? this.crackMat : this.crackMatFaint);
    crack.rotation.x = -Math.PI / 2;
    crack.rotation.z = ((x * 5 + y * 3) % 4) * Math.PI / 2;
    crack.position.y = 0.04;
    grp.add(crack);
    if (thin) {
      // burbulai po ledu
      for (let i = 0; i < 3; i++) {
        const b = R.mesh(R.geo('iceBubble', () => new THREE.SphereGeometry(0.035, 8, 6)), R.mat(0xe8f8ff, { basic: true, transparent: true, opacity: 0.6 }), false);
        b.position.set(((x * 13 + i * 7) % 9) / 10 - 0.4, 0.02, ((y * 11 + i * 5) % 9) / 10 - 0.4);
        grp.add(b);
      }
      return grp;
    }
    // žali Grinčo pėdsakai ir švytėjimas
    const fp = R.models.footprints();
    fp.position.y = 0.035;
    fp.rotation.y = ((x * 7 + y * 3) % 4) * 0.4;
    grp.add(fp);
    const gl = R.glow(0x6dff4a, 0.9, 0.35);
    gl.position.y = 0.12;
    grp.add(gl);
    grp.userData.anim = (time) => { gl.material.opacity = 0.22 + 0.16 * Math.sin(time * 3.5); };
    return grp;
  },

  scene3d(game, R) {
    const b = this.breaking;
    if (!b) return;
    const THREE = R.THREE;
    if (!b.obj || b.key !== R.gridKey) {
      b.key = R.gridKey;
      const grp = new THREE.Group();
      grp.position.copy(R.tile(b.x, b.y));
      // tamsi properša
      const hole = new THREE.Mesh(R.geo('thinHole', () => new THREE.CircleGeometry(0.48, 20)), R.mat(0x0a2440, { basic: true }));
      hole.rotation.x = -Math.PI / 2;
      hole.position.y = 0.02;
      grp.add(hole);
      // ledo lytys, kurios virsta ir skęsta
      b.shards = [];
      for (let i = 0; i < 7; i++) {
        const a = i / 7 * Math.PI * 2;
        const s = R.mesh(R.geo('thinShard', () => new THREE.CylinderGeometry(0.2, 0.2, 0.05, 3)), R.mat(0x9fd3ef, { rough: 0.05, metal: 0.3 }), false);
        s.position.set(Math.cos(a) * 0.28, 0.03, Math.sin(a) * 0.28);
        s.rotation.y = a;
        s.userData = { a, spin: (i % 2 ? 1 : -1) * (2 + i * 0.3) };
        grp.add(s);
        b.shards.push(s);
      }
      R.dyn.add(grp);
      b.obj = grp;
    }
    const k = Math.min(1, b.t / 0.4);
    for (const s of b.shards) {
      s.rotation.z = s.userData.spin * k * 0.5;
      s.position.y = 0.03 - k * 0.35;
      s.position.x = Math.cos(s.userData.a) * (0.28 + k * 0.12);
      s.position.z = Math.sin(s.userData.a) * (0.28 + k * 0.12);
    }
    // elfas (ir kamera) grimzta
    const p = game.player;
    if (p.moving && p.x === b.x && p.y === b.y) R.elfSink = Math.max(R.elfSink, Math.max(0, p.t - 0.35) * 0.55);
  },
});
