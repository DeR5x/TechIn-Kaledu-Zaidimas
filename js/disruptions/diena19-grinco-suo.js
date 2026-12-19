/*
 * GRINČO TRUKDIS #18 (gruodžio 19 d.) – GRINČO ŠUO
 *
 * „Šuo eina veikėjo pėdsakais. Kuo ilgiau veikėjas stovi vietoje, tuo arčiau
 * prieina šuo, todėl reikia nuolat judėti. Priėjęs šuo pagriebia veikėjo batą ir
 * nubėga. Be bato veikėjas eina lėčiau, kol jo neatgauna.“
 *
 * Šuo su žaliu Grinčo antkakliu seka elfo pėdsakais (tiksliai tais langeliais,
 * kuriais elfas ėjo), maždaug 5 langeliais iš paskos. Kol elfas juda – atstumas
 * išlieka, o stovint ilgiau nei 1,2 s šuo artėja. Kai liko 2 langeliai, jis urzgia.
 * Priėjęs pagriebia batą ir nubėga į netolimą vietą, kurią elfas tikrai gali
 * pasiekti (patikrinama tomis pačiomis ledo taisyklėmis, aplenkiant tiltus ir plono
 * ledo laukus). Ten numeta batą ir sėdi šalia vizgindamas uodegą. Be bato kiekvienas
 * žingsnis 1,6 karto lėtesnis. Užlipęs ant bato elfas jį atgauna, o šuo vėl
 * pradeda sekti iš toli.
 *
 * Žemėlapis nekeičiamas, todėl zonų įveikiamumas nesikeičia.
 */
G.disruptions.register({
  day: 19,
  id: 'grinco-suo',
  name: 'Grinčo šuo',
  description: 'Šuo seka elfo pėdsakais ir prieina, kai stovi vietoje. Priėjęs nuneša batą – be jo eini lėčiau, kol neatgauni.',

  GAP: 5,          // kiek langelių iš paskos seka šuo
  WAIT: 1.2,       // po kiek sekundžių stovėjimo šuo pradeda artėti
  CLOSE: 0.45,     // kiek langelių per sekundę jis priartėja
  SLOW: 1.6,       // be bato žingsnis lėtesnis
  RUN: 5,          // bėgimo greitis su batu (langeliai / s)
  WALK_ON: '.gd',  // kur šuo gali numesti batą

  trail: [], gap: 5, active: false, still: 0, state: 'follow',
  boot: null, path: null, runS: 0, dog: { x: 0, y: 0, dx: 0, dy: 1 },
  warned: false, growl: 0, wait0: 0,

  newGame() { this.warned = false; },

  levelStart(game) {
    const p = game.player;
    this.trail = [{ x: p.x, y: p.y }];
    this.gap = this.GAP;
    this.active = false;
    this.still = 0;
    this.state = 'follow';
    this.boot = null;
    this.path = null;
    this.growl = 0;
    this.wait0 = 3;
    Object.assign(this.dog, { x: p.x, y: p.y, dx: 0, dy: 1 });
  },

  noBoot() { return this.state !== 'follow'; },

  update(game, dt) {
    const p = game.player;
    // pėdsakai: kiekvienas naujas langelis
    const last = this.trail[this.trail.length - 1];
    if (last.x !== p.x || last.y !== p.y) {
      this.trail.push({ x: p.x, y: p.y });
      if (this.trail.length > 40) this.trail.shift();
    }
    if (this.wait0 > 0) this.wait0 -= dt;
    this.still = p.moving ? 0 : this.still + dt;
    if (this.growl > 0) this.growl -= dt;

    if (this.state === 'follow') {
      if (!this.active) {
        // šuo pasirodo, kai elfas jau nuėjo keletą žingsnių
        if (this.wait0 <= 0 && this.trail.length >= 4) {
          this.active = true;
          this.gap = Math.min(this.GAP, this.trail.length - 1);
          this.bark(1);
          if (!this.warned) {
            game.api.toast('Grinčo šuo seka tavo pėdsakais! Nestovėk vietoje – jis nori tavo bato.', '#ff9a4a', 'alert');
            this.warned = true;
          }
        }
        return;
      }
      if (this.still > this.WAIT) this.gap -= this.CLOSE * dt;
      else if (p.moving) this.gap = Math.min(this.GAP, this.gap + 0.8 * dt);
      this.gap = Math.min(this.gap, this.trail.length - 1);
      if (this.gap < 2 && this.growl <= 0) {
        this.growl = 1.4;
        G.audio.tone(90, 0.5, { type: 'sawtooth', slideTo: 70, vol: 0.05 });
      }
      this.placeOnTrail();
      if (this.gap <= 0.35) this.steal(game);
    } else if (this.state === 'run') {
      this.runS += Math.max(this.RUN, this.path.length / 3) * dt;   // ilgą kelią (slydimai) nubėga per ~3 s
      const path = this.path, i = Math.min(path.length - 1, Math.floor(this.runS)), f = Math.min(1, this.runS - i);
      const a = path[i], b = path[Math.min(path.length - 1, i + 1)];
      this.dog.x = a.x + (b.x - a.x) * f;
      this.dog.y = a.y + (b.y - a.y) * f;
      if (b.x !== a.x || b.y !== a.y) { this.dog.dx = Math.sign(b.x - a.x); this.dog.dy = Math.sign(b.y - a.y); }
      if (this.runS >= path.length - 1) {
        const end = path[path.length - 1];
        this.boot = { x: end.x, y: end.y, wait: this.boot && this.boot.wait };
        this.state = 'sit';
        this.bark(2);
      }
    } else if (this.state === 'sit') {
      // šuo sėdi šalia bato, žiūri į elfą
      const b = this.boot;
      this.dog.x = b.x + 0.3; this.dog.y = b.y - 0.1;
      const ddx = p.x - b.x, ddy = p.y - b.y;
      if (Math.abs(ddx) > Math.abs(ddy)) { this.dog.dx = Math.sign(ddx); this.dog.dy = 0; } else { this.dog.dx = 0; this.dog.dy = Math.sign(ddy) || 1; }
      if (b.wait && (p.x !== b.x || p.y !== b.y)) b.wait = false;
      if (b.wait > 0) b.wait = Math.max(0, b.wait - dt) || false;
      if (!b.wait && !p.moving && p.x === b.x && p.y === b.y) this.getBoot(game);
    }
  },

  placeOnTrail() {
    const tr = this.trail, idx = Math.max(0, tr.length - 1 - this.gap);
    const i = Math.floor(idx), f = idx - i;
    const a = tr[i], b = tr[Math.min(tr.length - 1, i + 1)];
    this.dog.x = a.x + (b.x - a.x) * f;
    this.dog.y = a.y + (b.y - a.y) * f;
    if (b.x !== a.x || b.y !== a.y) { this.dog.dx = Math.sign(b.x - a.x); this.dog.dy = Math.sign(b.y - a.y); }
  },

  bark(n) {
    for (let i = 0; i < n; i++) {
      G.audio.tone(520, 0.08, { type: 'square', slideTo: 300, vol: 0.07, delay: i * 0.2 });
      G.audio.tone(380, 0.1, { type: 'square', slideTo: 220, vol: 0.05, delay: i * 0.2 + 0.07 });
    }
  },

  steal(game) {
    const p = game.player, api = game.api;
    const path = this.findSpot(game);
    api.shake(0.25);
    this.bark(3);
    G.audio.tone(700, 0.15, { type: 'triangle', slideTo: 1200, vol: 0.06 });
    if (path) {
      this.path = path;
      this.runS = 0;
      this.state = 'run';
      this.boot = null;
    } else {
      // niekur nenubėgs (pvz. ant tilto) – numeta batą čia pat; atgauni po 2 s arba nulipęs ir užlipęs
      this.state = 'sit';
      this.boot = { x: p.x, y: p.y, wait: 2 };
    }
    api.toast('Šuo pagriebė tavo batą ir nubėgo! Be jo eini lėčiau – susirask jį.', '#ff8a8a', 'alert');
  },

  getBoot(game) {
    this.state = 'follow';
    this.boot = null;
    this.trail = [{ x: game.player.x, y: game.player.y }];
    this.active = false;
    this.wait0 = 2;
    [660, 880, 1100].forEach((f, i) => G.audio.tone(f, 0.15, { type: 'triangle', vol: 0.1, delay: i * 0.07 }));
    game.api.burst(game.player.x, game.player.y, '#ffd27a', 14);
    game.api.toast('Batas atgautas! Šuo vėl uodžia tavo pėdsakus…', '#a8ffb0');
  },

  // Vieta batui: 5–9 žingsniai nuo elfo, kurią tikrai įmanoma pasiekti pagal
  // žaidimo taisykles (ledas slidus; tiltai, plonas ledas, šukės ir vartai aplenkiami).
  findSpot(game) {
    const api = game.api, p = game.player, COLS = game.COLS;
    const bad = (t) => api.isBlocked(t) || api.isWater(t) || 'blkE*A'.includes(t);
    const key = (x, y) => y * COLS + x;
    const prev = new Map([[key(p.x, p.y), null]]);
    const dist = new Map([[key(p.x, p.y), 0]]);
    const q = [[p.x, p.y]];
    const cands = [];
    while (q.length) {
      const [x, y] = q.shift();
      const d = dist.get(key(x, y));
      // tinka ir ledas, kur elfas sustoja (BFS viršūnės – tik sustojimo vietos)
      if (d >= 4) cands.push([x, y, d + (this.WALK_ON.includes(api.tileAt(x, y)) ? 1 : 0)]);
      if (d >= 9) continue;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        let nx = x + dx, ny = y + dy;
        if (bad(api.tileAt(nx, ny))) continue;
        let ok = true;
        // ledas: slysta, kol atsitrenkia arba užlipa ant sniego
        while (api.tileAt(nx, ny) === 'i') {
          const tn = api.tileAt(nx + dx, ny + dy);
          if (api.isBlocked(tn) || tn === 'E' || tn === 'A') break;
          if (bad(tn)) { ok = false; break; }
          nx += dx; ny += dy;
        }
        if (!ok || prev.has(key(nx, ny))) continue;
        prev.set(key(nx, ny), [x, y]);
        dist.set(key(nx, ny), d + 1);
        q.push([nx, ny]);
      }
    }
    if (!cands.length) return null;
    const far = cands.filter(c => c[2] >= 7 && c[2] <= 10);
    const pick = (far.length ? far : cands)[Math.floor(Math.random() * (far.length ? far.length : cands.length))];
    // kelias šuniui (per langelius, slydimus išskleidžiant į tiesias atkarpas)
    const nodes = [];
    for (let c = [pick[0], pick[1]]; c; c = prev.get(key(c[0], c[1]))) nodes.unshift(c);
    const path = [{ x: nodes[0][0], y: nodes[0][1] }];
    for (let i = 1; i < nodes.length; i++) {
      let [x, y] = nodes[i - 1];
      const [tx, ty] = nodes[i];
      while (x !== tx || y !== ty) { x += Math.sign(tx - x); y += Math.sign(ty - y); path.push({ x, y }); }
    }
    return path;
  },

  stepTime(game, step) {
    if (this.noBoot() && !step.slide && !step.forced) step.mul *= this.SLOW;
  },

  // ---------- Sąsaja ----------
  drawScreen(game, ctx) {
    if (game.state !== 'play') return;
    const close = this.state === 'follow' && this.active && this.gap < 3.2;
    if (!close && !this.noBoot()) return;
    const ui = game.ui, w = 190, x = game.W / 2 - w / 2, y = ui.slot(24);
    ui.panel(x, y, w, 24, { r: 12, shadow: 8, border: 'rgba(255,154,74,0.6)' });
    ctx.font = `bold 11px ${ui.font}`;
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'center';
    if (this.noBoot()) {
      ctx.fillStyle = '#ffb36b';
      ctx.fillText('Šuo nunešė batą – eini lėčiau', x + w / 2, y + 12.5);
    } else {
      const blink = this.gap < 1.5 && Math.floor(game.time * 6) % 2;
      ctx.fillStyle = blink ? '#ffffff' : '#ff8a8a';
      ctx.fillText(this.gap < 1.5 ? 'Šuo jau čia – JUDĖK!' : 'Šuo artėja – nestovėk!', x + w / 2, y + 12.5);
    }
    ctx.textBaseline = 'alphabetic';
  },

  minimap(game, ctx, x0, y0, s) {
    if (this.active || this.state !== 'follow') {
      ctx.fillStyle = '#c98a4b';
      ctx.beginPath(); ctx.arc(x0 + (this.dog.x + 0.5) * s, y0 + (this.dog.y + 0.5) * s, s * 0.5, 0, Math.PI * 2); ctx.fill();
    }
    if (this.boot && this.state === 'sit') {
      ctx.fillStyle = Math.floor(game.time * 3) % 2 ? '#ff4d4d' : '#ffffff';
      ctx.fillRect(x0 + this.boot.x * s + s * 0.15, y0 + this.boot.y * s + s * 0.15, s * 0.7, s * 0.7);
    }
  },

  // ---------- 2D (atsarginis) ----------
  drawBoot2d(ctx, cx, cy) {
    ctx.fillStyle = '#c62f2f';
    ctx.fillRect(cx - 5, cy - 6, 5, 8);
    ctx.beginPath(); ctx.moveTo(cx - 5, cy + 2); ctx.lineTo(cx + 6, cy + 2); ctx.quadraticCurveTo(cx + 9, cy - 3, cx + 6, cy - 4); ctx.lineTo(cx, cy - 1); ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.fillRect(cx - 6, cy - 7, 7, 2);
  },

  drawWorld(game, ctx) {
    const T = game.TILE;
    if (this.boot && this.state === 'sit') this.drawBoot2d(ctx, (this.boot.x + 0.5) * T, (this.boot.y + 0.55) * T);
    if (!this.active && this.state === 'follow') return;
    const cx = (this.dog.x + 0.5) * T, cy = (this.dog.y + 0.5) * T;
    ctx.fillStyle = '#c98a4b';
    ctx.beginPath(); ctx.ellipse(cx, cy, 9, 6, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(cx + this.dog.dx * 8, cy + this.dog.dy * 8 - 3, 5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#7a4a22';
    ctx.beginPath(); ctx.ellipse(cx + this.dog.dx * 8 - 4, cy + this.dog.dy * 8 - 5, 2, 4, 0.4, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(cx + this.dog.dx * 8 + 4, cy + this.dog.dy * 8 - 5, 2, 4, -0.4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#5ee36a';
    ctx.fillRect(cx + this.dog.dx * 5 - 3, cy + this.dog.dy * 5 - 2, 6, 2);
    if (this.state === 'run') this.drawBoot2d(ctx, cx + this.dog.dx * 12, cy + this.dog.dy * 12);
  },

  // ---------- 3D ----------
  makeDog(R) {
    const THREE = R.THREE, root = new THREE.Group(), body = new THREE.Group();
    root.add(body);
    const fur = R.mat(0xd9a066, { rough: 0.9 }), dark = R.mat(0x7a4a22, { rough: 0.9 }), cream = R.mat(0xf4e2c4, { rough: 0.9 });
    const torso = R.mesh(R.geo('dgTorso', () => new THREE.SphereGeometry(0.16, 14, 10)), fur);
    torso.scale.set(0.9, 0.85, 1.5);
    torso.position.y = 0.3;
    const spot = R.mesh(R.geo('dgSpot', () => new THREE.SphereGeometry(0.09, 10, 8)), dark);
    spot.scale.set(1, 0.6, 1.2);
    spot.position.set(0.06, 0.4, -0.05);
    const head = R.mesh(R.geo('dgHead', () => new THREE.SphereGeometry(0.13, 14, 10)), fur);
    head.position.set(0, 0.46, 0.24);
    const snout = R.mesh(R.geo('dgSnout', () => new THREE.SphereGeometry(0.07, 10, 8)), cream);
    snout.scale.set(1, 0.8, 1.2);
    snout.position.set(0, 0.42, 0.35);
    const nose = R.mesh(R.geo('dgNose', () => new THREE.SphereGeometry(0.025, 8, 6)), R.mat(0x111111, { rough: 0.3 }), false);
    nose.position.set(0, 0.45, 0.42);
    const collar = R.mesh(R.geo('dgCollar', () => new THREE.TorusGeometry(0.1, 0.022, 6, 14)), R.mat(0x3fbf4a, { emissive: 0x1f8f2a, ei: 0.6 }), false);
    collar.position.set(0, 0.38, 0.17);
    collar.rotation.x = Math.PI / 2.6;
    body.add(torso, spot, head, snout, nose, collar);
    const ears = [], legs = [];
    for (const side of [-1, 1]) {
      const eye = R.mesh(R.geo('dgEye', () => new THREE.SphereGeometry(0.02, 8, 6)), R.mat(0x111111), false);
      eye.position.set(side * 0.055, 0.5, 0.34);
      const ear = R.mesh(R.geo('dgEar', () => new THREE.SphereGeometry(0.07, 10, 8)), dark);
      ear.scale.set(0.45, 1.1, 0.8);
      ear.position.set(side * 0.12, 0.47, 0.22);
      ear.rotation.z = side * 0.3;
      body.add(eye, ear);
      ears.push(ear);
      for (const fz of [-1, 1]) {
        const leg = R.mesh(R.geo('dgLeg', () => new THREE.CylinderGeometry(0.035, 0.03, 0.2, 8)), fur);
        leg.position.set(side * 0.08, 0.1, fz * 0.13);
        body.add(leg);
        legs.push(leg);
      }
    }
    const tail = R.mesh(R.geo('dgTail', () => new THREE.CylinderGeometry(0.02, 0.03, 0.18, 8)), fur);
    tail.position.set(0, 0.4, -0.25);
    tail.rotation.x = -0.7;
    body.add(tail);
    // batas dantyse
    const boot = this.makeBoot(R);
    boot.position.set(0.0, 0.38, 0.44);
    boot.rotation.y = Math.PI / 2;
    boot.scale.setScalar(0.8);
    body.add(boot);
    root.userData = { body, ears, legs, tail, boot };
    root.scale.setScalar(1.2);
    return root;
  },

  makeBoot(R) {
    const THREE = R.THREE, g = new THREE.Group();
    const red = R.mat(0xc62f2f, { rough: 0.7 }), white = R.mat(0xffffff, { rough: 0.8 });
    const shaft = R.mesh(R.geo('btShaft', () => new THREE.CylinderGeometry(0.05, 0.055, 0.14, 10)), red);
    shaft.position.y = 0.1;
    const foot = R.mesh(R.geo('btFoot', () => new THREE.BoxGeometry(0.16, 0.06, 0.1)), red);
    foot.position.set(0.04, 0.03, 0);
    const tip = R.mesh(R.geo('btTip', () => new THREE.ConeGeometry(0.035, 0.12, 8)), red);
    tip.position.set(0.15, 0.06, 0);
    tip.rotation.z = -0.6;
    const pom = R.mesh(R.geo('btPom', () => new THREE.SphereGeometry(0.025, 8, 6)), R.mat(0xf2c94c, { rough: 0.4, metal: 0.5 }), false);
    pom.position.set(0.19, 0.11, 0);
    const cuff = R.mesh(R.geo('btCuff', () => new THREE.TorusGeometry(0.055, 0.018, 6, 12)), white);
    cuff.rotation.x = Math.PI / 2;
    cuff.position.y = 0.17;
    g.add(shaft, foot, tip, pom, cuff);
    return g;
  },

  scene3d(game, R) {
    if (this._key !== R.gridKey) {
      this._key = R.gridKey;
      this._dog = this.makeDog(R);
      this._boot = this.makeBoot(R);
      this._boot.scale.setScalar(1.6);
      this._bootGlow = R.glow(0xffd27a, 0.7, 0.4);
      R.dyn.add(this._dog, this._boot, this._bootGlow);
    }
    const t = game.time, d = this._dog, u = d.userData;
    const show = this.active || this.state !== 'follow';
    d.visible = show;
    if (show) {
      d.position.set(this.dog.x + 0.5, 0, this.dog.y + 0.5);
      const target = Math.atan2(this.dog.dx, this.dog.dy);
      let diff = target - d.rotation.y;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      d.rotation.y += diff * 0.2;
      const p = game.player;
      const walking = this.state === 'run' || (this.state === 'follow' && (p.moving || this.still > this.WAIT));
      const speed = this.state === 'run' ? 22 : 12;
      u.legs.forEach((l, i) => { l.rotation.x = walking ? Math.sin(t * speed + (i % 2 ? 0 : Math.PI)) * 0.6 : 0; });
      u.body.position.y = walking ? Math.abs(Math.sin(t * speed)) * 0.03 : 0;
      // sėdi – užpakalis žemiau, uodega vizgina
      u.body.rotation.x = this.state === 'sit' ? -0.35 : 0;
      u.tail.rotation.z = Math.sin(t * (this.state === 'sit' ? 18 : 8)) * 0.6;
      u.ears.forEach((e, i) => { e.rotation.x = this.state === 'run' ? -0.8 : Math.sin(t * 3 + i) * 0.1; });
      u.boot.visible = this.state === 'run';
      // arti – žiūri į elfą ir urzgia (galva žemiau)
      u.body.rotation.z = this.growl > 0.8 ? Math.sin(t * 30) * 0.03 : 0;
    }
    const b = this.boot, showBoot = !!b && this.state === 'sit';
    this._boot.visible = this._bootGlow.visible = showBoot;
    if (showBoot) {
      this._boot.position.set(b.x + 0.35, 0, b.y + 0.6);
      this._boot.rotation.set(0, t * 0.8, 0.0);
      this._bootGlow.position.set(b.x + 0.4, 0.2, b.y + 0.6);
      this._bootGlow.material.opacity = 0.3 + 0.15 * Math.sin(t * 4);
    }
  },
});
