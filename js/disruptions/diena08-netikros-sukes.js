/*
 * GRINČO TRUKDIS #7 (gruodžio 8 d.) – NETIKROS ŠUKĖS
 *
 * „Grinčas sumaišė šukes.“
 * Kiekvienoje zonoje tarp tikrų šukių padėta po vieną netikrą. Ji atrodo
 * beveik taip pat (ir minižemėlapyje mirksi kaip tikra), bet akylas elfas
 * pastebės: ji sukasi į kitą pusę, o viduje retkarčiais blyksteli žalia
 * Grinčo šviesa. Paimta netikra šukė su dūmais pavirsta anglimi (−5 min,
 * dirbtuvėse – be baudos), o šalia pasirodo Grinčo raštelis su užuomina apie
 * tai, kas nutiko prieš 50 metų. Raštelius verta perskaityti – iš jų
 * susidėlioja visa istorija.
 *
 * Netikros šukės ir rašteliai – objektai, ne žemėlapio langeliai, todėl
 * zonų įveikiamumas nesikeičia. Visos vietos pasiekiamos (tikrinta
 * tools/check-levels.js paieška).
 */
G.disruptions.register({
  day: 8,
  id: 'netikros-sukes',
  name: 'Netikros šukės',
  description: 'Grinčas sumaišė šukes: paimta netikra šukė pavirsta anglimi, o šalia pasirodo raštelis su užuomina apie tai, kas nutiko prieš 50 metų.',

  PENALTY: 5,
  // [netikra šukė x, y, raštelis x, y]
  spots: {
    dirbtuves: [6, 4, 6, 3],
    ezeras:    [18, 2, 18, 1],
    miskas:    [18, 3, 18, 4],
    tiltai:    [18, 2, 18, 1],
    ola:       [6, 9, 7, 9],
  },
  NOTES: [
    'Dirbtuvių žemėlapis, 1976 m. Vienas kalnas šiaurėje storai išbrauktas raudonu pieštuku. Paraštėje – Kalėdų Senelio ranka: „PER TOLI.“',
    'Tą žiemą ežeras užšalo anksti. Rogės praskrido tiesiai virš jo... ir nė karto nepasuko į šiaurę, ten, kur languose degė žiburys.',
    'Eglės prisimena varpelius. 1976-ųjų Kūčių naktį jie skambėjo už pat kalno – ir nutilo. Kažkas tą naktį laukė iki paryčių.',
    'Elfų sąsiuvinis: „Žvaigždė pasukta 12 laipsnių. Šviesa daugiau nekris ant Ledinio kalno. Sutaupyta – 1 valanda.“',
    'Paklausk Senelio apie apatinį dirbtuvių stalčių. Ten jau penkiasdešimt metų guli laiškas, kurio niekas neatplėšė.',
  ],
  ORDER: ['dirbtuves', 'ezeras', 'miskas', 'tiltai', 'ola'],

  levelId: null,
  fake: null,        // { x, y, taken, nx, ny, read, t }
  notesRead: 0,
  smoke: 0,
  puffs: [],
  objs: null,

  newGame() { this.levelId = null; this.fake = null; this.notesRead = 0; this.smoke = 0; },

  levelStart(game, level) {
    if (level.id === this.levelId) return;      // prisikėlus anglis ir raštelis lieka
    this.levelId = level.id;
    this.objs = null;
    const s = this.spots[level.id];
    this.fake = s ? { x: s[0], y: s[1], nx: s[2], ny: s[3], taken: false, read: false, t: 0, note: this.ORDER.indexOf(level.id) } : null;
  },

  onTile(p, x, y) { return p.x === x && p.y === y && (!p.moving || p.t > 0.55); },

  update(game, dt) {
    if (this.smoke > 0) {
      this.smoke = Math.max(0, this.smoke - dt);
      for (const pf of this.puffs) { pf.x += pf.vx * dt; pf.y += pf.vy * dt; pf.r += 30 * dt; }
    }
    const f = this.fake;
    if (!f || !game.isPlaying()) return;
    const p = game.player;
    if (f.taken) f.t += dt;
    if (!f.taken && this.onTile(p, f.x, f.y)) {
      f.taken = true;
      f.t = 0;
      this.coal(game, f);
    } else if (f.taken && !f.read && f.t > 0.6 && this.onTile(p, f.nx, f.ny)) {
      f.read = true;
      this.notesRead++;
      G.audio.sfx.talk && G.audio.sfx.talk();
      G.audio.tone(660, 0.12, { type: 'triangle', vol: 0.08 });
      G.audio.tone(880, 0.16, { type: 'triangle', vol: 0.07, delay: 0.1 });
      game.api.showDialog([{ who: `Grinčo raštelis · ${this.notesRead}/${this.NOTES.length}`, text: this.NOTES[f.note] || '...' }], () => {
        game.api.toast(this.notesRead >= this.NOTES.length ? 'Visi Grinčo rašteliai perskaityti!' : `Rasta raštelių: ${this.notesRead}/${this.NOTES.length}`, '#ffe6a8', 'star');
      });
    }
  },

  coal(game, f) {
    const timed = game.level && game.level.clock;
    G.audio.noise(0.5, { freq: 300, vol: 0.35 });
    G.audio.tone(520, 0.5, { type: 'sawtooth', slideTo: 70, vol: 0.12 });
    game.api.shake(0.25);
    game.api.burst(f.x, f.y, '#2a2a2e', 26);
    game.api.toast('Netikra šukė! Ji pavirto anglimi. Šalia – Grinčo raštelis.', '#c9c9d4', 'alert');
    if (timed) game.api.addPenalty(this.PENALTY, 'Netikra šukė');
    this.smoke = 1.4;
    this.puffs = [];
    for (let i = 0; i < 14; i++) {
      this.puffs.push({ x: game.W * (0.25 + Math.random() * 0.5), y: game.H * (0.35 + Math.random() * 0.4), r: 40 + Math.random() * 60, vx: (Math.random() - 0.5) * 60, vy: -20 - Math.random() * 30 });
    }
  },

  drawScreen(game, ctx) {
    if (this.smoke <= 0 || game.state !== 'play') return;
    const a = Math.min(1, (1.4 - this.smoke) / 0.15, this.smoke / 0.8);
    ctx.fillStyle = `rgba(8,8,10,${0.45 * a})`;
    ctx.fillRect(0, 0, game.W, game.H);
    for (const pf of this.puffs) {
      const g = ctx.createRadialGradient(pf.x, pf.y, 0, pf.x, pf.y, pf.r);
      g.addColorStop(0, `rgba(30,30,34,${0.6 * a})`);
      g.addColorStop(1, 'rgba(20,20,24,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(pf.x, pf.y, pf.r, 0, Math.PI * 2); ctx.fill();
    }
  },

  // minižemėlapyje netikra šukė mirksi lygiai kaip tikra – apgaulė!
  minimap(game, ctx, x0, y0, s) {
    const f = this.fake;
    if (!f) return;
    const dark = !!game.level.dark;
    if (!f.taken) {
      if (dark && !game.explored.has(f.y * game.COLS + f.x)) return;
      ctx.fillStyle = Math.floor(game.time * 3) % 2 === 0 ? '#ffd24a' : '#dfe7f2';
      ctx.fillRect(x0 + f.x * s - (Math.floor(game.time * 3) % 2 === 0 ? 1 : 0), y0 + f.y * s - (Math.floor(game.time * 3) % 2 === 0 ? 1 : 0), s + (Math.floor(game.time * 3) % 2 === 0 ? 2 : 0), s + (Math.floor(game.time * 3) % 2 === 0 ? 2 : 0));
    } else {
      ctx.fillStyle = '#26262b';
      ctx.fillRect(x0 + f.x * s + 1, y0 + f.y * s + 1, s - 2, s - 2);
      if (!f.read) {
        ctx.fillStyle = Math.floor(game.time * 4) % 2 ? '#fff6d8' : '#c8b88a';
        ctx.fillRect(x0 + f.nx * s + 1, y0 + f.ny * s + 1, s - 2, s - 2);
      }
    }
  },

  // ---------- 2D (atsarginis) ----------
  drawWorld(game, ctx) {
    const f = this.fake;
    if (!f) return;
    const T = game.TILE;
    if (!f.taken) {
      const cx = f.x * T + 16, cy = f.y * T + 16 + Math.sin(game.time * 3) * 2;
      ctx.fillStyle = Math.sin(game.time * 2) > 0.92 ? '#7dff5a' : '#ffd84a';
      ctx.beginPath(); ctx.moveTo(cx, cy - 10); ctx.lineTo(cx + 7, cy); ctx.lineTo(cx, cy + 10); ctx.lineTo(cx - 7, cy); ctx.closePath(); ctx.fill();
      return;
    }
    ctx.fillStyle = '#1c1c20';
    ctx.beginPath(); ctx.ellipse(f.x * T + 16, f.y * T + 20, 8, 6, 0, 0, Math.PI * 2); ctx.fill();
    if (!f.read) {
      ctx.fillStyle = '#f3e6c0';
      ctx.fillRect(f.nx * T + 8, f.ny * T + 10 + Math.sin(game.time * 3) * 2, 16, 11);
      ctx.fillStyle = '#c0392b';
      ctx.beginPath(); ctx.arc(f.nx * T + 16, f.ny * T + 16 + Math.sin(game.time * 3) * 2, 3, 0, Math.PI * 2); ctx.fill();
    }
  },

  // ---------- 3D ----------
  build3d(game, R) {
    const THREE = R.THREE, f = this.fake;
    const o = { key: R.gridKey };
    // netikra šukė: tikros šukės modelis, bet sukasi atgal ir viduje blyksi žalia
    const sh = R.models.shard();
    sh.position.copy(R.tile(f.x, f.y));
    const cl = sh.children.find(c => c.type === 'Group');
    const orig = sh.userData.anim;
    const green = R.glow(0x5dff3a, 0.9, 0);
    green.position.y = 0.6;
    sh.add(green);
    sh.userData.anim = (t) => {
      orig(t);
      if (cl) cl.rotation.y = -(t * 1.6);
      const blink = Math.max(0, Math.sin(t * 1.3) - 0.93) / 0.07;
      green.material.opacity = 0.9 * blink;
      green.position.y = cl ? cl.position.y : 0.6;
    };
    R.dyn.add(sh);
    o.shard = sh;
    // anglis
    const coal = new THREE.Group();
    coal.position.copy(R.tile(f.x, f.y));
    const cm = R.mat(0x1b1b1f, { rough: 0.6, metal: 0.2, flat: true });
    [[0, 0.13, 0, 0.16], [0.13, 0.08, 0.07, 0.1], [-0.11, 0.07, -0.06, 0.09]].forEach(([x, y, z, r], i) => {
      const m = R.mesh(R.geo('fakeCoal' + i, () => new THREE.DodecahedronGeometry(r, 0)), cm);
      m.position.set(x, y, z); m.rotation.set(i, i * 2, i * 0.5);
      coal.add(m);
    });
    const ember = R.glow(0xff5a1a, 0.5, 0.5);
    ember.position.y = 0.12;
    coal.add(ember);
    const smoke = [];
    for (let i = 0; i < 4; i++) {
      const s = R.glow(0x555560, 0.4, 0);
      s.material.blending = THREE.NormalBlending;
      coal.add(s); smoke.push(s);
    }
    coal.userData.anim = (t) => {
      ember.material.opacity = 0.35 + 0.25 * Math.sin(t * 6);
      smoke.forEach((s, i) => {
        const k = ((t * 0.4 + i / 4) % 1);
        s.position.set(Math.sin(t + i * 2) * 0.12, 0.2 + k * 1.2, Math.cos(t * 0.7 + i) * 0.12);
        s.scale.setScalar(0.3 + k * 0.6);
        s.material.opacity = 0.35 * (1 - k);
      });
    };
    coal.visible = false;
    R.dyn.add(coal);
    o.coal = coal;
    // raštelis: susuktas pergamentas su raudonu Grinčo antspaudu
    const note = new THREE.Group();
    note.position.copy(R.tile(f.nx, f.ny));
    const roll = new THREE.Group();
    const paper = R.mesh(R.geo('noteRoll', () => new THREE.CylinderGeometry(0.07, 0.07, 0.42, 12)), R.mat(0xf1e3bd, { rough: 0.9 }));
    paper.rotation.z = Math.PI / 2;
    roll.add(paper);
    const sheet = R.mesh(R.geo('noteSheet', () => new THREE.BoxGeometry(0.36, 0.005, 0.22)), R.mat(0xf6ecd0, { rough: 0.9 }));
    sheet.position.set(0, -0.06, 0.12);
    sheet.rotation.x = 0.35;
    roll.add(sheet);
    const seal = R.mesh(R.geo('noteSeal', () => new THREE.CylinderGeometry(0.05, 0.05, 0.02, 14)), R.mat(0x3d9b2f, { rough: 0.4, emissive: 0x123d0c, ei: 0.6 }));
    seal.rotation.x = Math.PI / 2;
    seal.position.set(0, 0, 0.075);
    roll.add(seal);
    const ribbon = R.mesh(R.geo('noteRibbon', () => new THREE.TorusGeometry(0.075, 0.012, 6, 16)), R.mat(0xc0392b, { rough: 0.5 }));
    ribbon.rotation.y = Math.PI / 2;
    roll.add(ribbon);
    note.add(roll);
    const halo = R.glow(0xfff2c0, 1.1, 0.5);
    halo.position.y = 0.45;
    note.add(halo);
    const q = R.textSprite('!', '#ffe6a8', 0.4);
    q.position.y = 1.0;
    note.add(q);
    note.userData.anim = (t) => {
      roll.position.y = 0.45 + Math.sin(t * 2.4) * 0.07;
      roll.rotation.y = t * 0.9;
      halo.material.opacity = 0.35 + 0.15 * Math.sin(t * 3);
      q.position.y = 0.95 + Math.sin(t * 3) * 0.05;
    };
    note.visible = false;
    R.dyn.add(note);
    o.note = note;
    return o;
  },

  scene3d(game, R) {
    const f = this.fake;
    if (!f || !R.dyn) return;
    if (!this.objs || this.objs.key !== R.gridKey) this.objs = this.build3d(game, R);
    const o = this.objs, t = game.time;
    o.shard.visible = !f.taken;
    o.coal.visible = f.taken;
    o.note.visible = f.taken && !f.read && f.t > 0.15;
    if (!f.taken) o.shard.userData.anim(t);
    else {
      // šukė „užgęsta“: anglis iškrenta su šuoliuku
      const k = Math.min(1, f.t / 0.35);
      o.coal.position.y = (1 - k) * 0.6 + Math.abs(Math.sin(k * Math.PI)) * 0.15;
      o.coal.userData.anim(t);
      if (o.note.visible) {
        const k2 = Math.min(1, (f.t - 0.15) / 0.4);
        o.note.scale.setScalar(0.2 + 0.8 * k2);
        o.note.userData.anim(t);
      }
    }
  },
});
