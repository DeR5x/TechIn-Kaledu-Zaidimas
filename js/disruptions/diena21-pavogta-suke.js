/*
 * GRINČO TRUKDIS #20 (gruodžio 21 d.) – PAVOGTA ŠUKĖ
 *
 * „Veikėjui radus šukę, ją pagriebia paslaptingas šešėlis ir pabėga. Užduotis:
 * veikėjas turi vytis šešėlį, o pasivijęs pamato, kad tai ne Grinčas, o elfas,
 * kuris šnabžda: „Kalėdų Senelis liepė jos neatiduoti.““
 *
 * Kiekvienoje zonoje pirmą rastą šukę (kai užsidaro atsiminimas) pagriebia
 * gobtuvu apsigaubęs šešėlis ir bėga tolyn nuo elfo. Jis bėga tik tais langeliais,
 * kuriuos elfas tikrai gali pasiekti, šiek tiek lėčiau už elfą, o po kelių
 * sekundžių pavargsta ir sustoja – todėl pavyti visada įmanoma. Kol šukė pas
 * šešėlį, zonos vartai (ir altorius) lieka užrakinti. Pasivijus (šalia arba ant
 * to paties langelio) gobtuvas nukrenta – tai elfas! Po pokalbio jis atiduoda šukę.
 *
 * Žemėlapis nekeičiamas, todėl zonų įveikiamumas nesikeičia.
 */
G.disruptions.register({
  day: 21,
  id: 'pavogta-suke',
  name: 'Pavogta šukė',
  description: 'Pirmą zonos šukę pagriebia paslaptingas šešėlis ir pabėga. Pavyk jį – po gobtuvu slepiasi elfas.',

  STEP: 0.17,        // šešėlio žingsnis (s), elfo – 0,13 s
  TIRED: 9,          // po kiek sekundžių ima lėtėti
  STOP: 15,          // po kiek sekundžių visai sustoja
  GRACE: 0.8,        // pirmos akimirkos – dar nepagaunamas
  WALK_ON: '.gd',

  done: {}, state: 'idle', levelId: null, th: null, chaseT: 0, revealT: 0, cells: null,

  newGame() { this.done = {}; this.reset(); },
  reset() { this.state = 'idle'; this.th = null; this.cells = null; this.chaseT = 0; },

  levelStart(game, level) {
    if (this.levelId !== level.id) { this.levelId = level.id; this.reset(); return; }
    // prisikėlus (įkritus ir pan.) šešėlis lieka ten, kur buvo, ir laukia
    if (this.state === 'chase') {
      this.cells = this.reach(game);
      this.grace = 1.2;
      const th = this.th;
      th.fx = th.x; th.fy = th.y; th.t = 1;
    } else if (this.state === 'pending') {
      this.state = 'idle';
    }
  },

  onShard(game) {
    const lvl = game.level;
    if (!lvl || lvl.theme === 'hub' || this.done[lvl.id] || this.state !== 'idle') return;
    this.state = 'pending';     // pavogs, kai užsidarys atsiminimo langas
  },

  lockReason() {
    if (this.state === 'chase' || this.state === 'pending') return 'Šešėlis pavogė šukę – pavyk jį!';
    if (this.state === 'caught') return 'Pasikalbėk su elfu, kuris pagriebė šukę.';
    return null;
  },

  // Langeliai, kuriuose elfas gali sustoti (BFS su ledo taisyklėmis), tik sniegas
  reach(game) {
    const api = game.api, p = game.player, COLS = game.COLS;
    const bad = (t) => api.isBlocked(t) || api.isWater(t) || 'blkE*A'.includes(t);
    const key = (x, y) => y * COLS + x;
    const seen = new Set([key(p.x, p.y)]);
    const q = [[p.x, p.y]];
    const cells = new Set();
    while (q.length) {
      const [x, y] = q.shift();
      if (this.WALK_ON.includes(api.tileAt(x, y))) cells.add(key(x, y));
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        let nx = x + dx, ny = y + dy;
        if (bad(api.tileAt(nx, ny))) continue;
        let ok = true;
        while (api.tileAt(nx, ny) === 'i') {
          const tn = api.tileAt(nx + dx, ny + dy);
          if (api.isBlocked(tn) || tn === 'E' || tn === 'A') break;
          if (bad(tn)) { ok = false; break; }
          nx += dx; ny += dy;
        }
        if (!ok || seen.has(key(nx, ny))) continue;
        seen.add(key(nx, ny));
        q.push([nx, ny]);
      }
    }
    return cells;
  },

  steal(game) {
    const p = game.player, COLS = game.COLS;
    this.cells = this.reach(game);
    const ok = (x, y) => this.cells.has(y * COLS + x);
    // šoka 3–4 langelius tolyn (ten, iš kur dar yra kur bėgti toliau)
    const key = (x, y) => y * COLS + x;
    const dist = new Map([[key(p.x, p.y), 0]]);
    const q = [[p.x, p.y]];
    while (q.length) {
      const [x, y] = q.shift(), d = dist.get(key(x, y));
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const k = key(x + dx, y + dy);
        if (!dist.has(k) && ok(x + dx, y + dy)) { dist.set(k, d + 1); q.push([x + dx, y + dy]); }
      }
    }
    const open = (x, y) => [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => (dist.get(key(x + dx, y + dy)) || 0) > dist.get(key(x, y)));
    const all = [...dist.entries()].filter(([, d]) => d > 0).map(([k, d]) => [k % COLS, Math.floor(k / COLS), d]);
    let pool = all.filter(c => c[2] >= 3 && c[2] <= 4 && open(c[0], c[1]));
    if (!pool.length) pool = all.filter(c => c[2] >= 2 && open(c[0], c[1]));
    if (!pool.length) pool = all;
    if (!pool.length) {
      // aplink nėra sniego (pvz. ant tilto) – artimiausias pasiekiamas langelis
      let best = null, bd = 1e9;
      this.cells.forEach((k) => { const x = k % COLS, y = Math.floor(k / COLS), d = Math.abs(x - p.x) + Math.abs(y - p.y); if (d > 0 && d < bd) { bd = d; best = [x, y]; } });
      if (best) pool = [best];
    }
    const s = pool.length ? pool[Math.floor(Math.random() * pool.length)] : null;
    if (!s) { this.state = 'idle'; return; }   // niekur nėra kur bėgti – šukė lieka elfui
    this.th = { x: s[0], y: s[1], fx: p.x, fy: p.y, t: 0, dur: 0.3, dx: s[0] - p.x, dy: s[1] - p.y, prev: null };
    this.state = 'chase';
    this.chaseT = 0;
    this.grace = this.GRACE;
    this.done[game.level.id] = true;
    const api = game.api;
    api.shake(0.3);
    api.flash('60,20,90', 0.4);
    G.audio.tone(320, 0.3, { type: 'sawtooth', slideTo: 90, vol: 0.08 });
    G.audio.tone(900, 0.12, { type: 'triangle', slideTo: 1500, vol: 0.06, delay: 0.1 });
    api.toast('Paslaptingas šešėlis pagriebė šukę ir pabėgo! Vykis jį!', '#d9a8ff', 'alert');
  },

  update(game, dt) {
    if (this.state === 'pending' && !game.dialog) { this.steal(game); return; }
    if (this.state !== 'chase') return;
    const th = this.th, p = game.player, COLS = game.COLS;
    this.chaseT += dt;
    if (this.grace > 0) this.grace -= dt;
    if (th.t < 1) th.t = Math.min(1, th.t + dt / th.dur);
    // pagautas?
    const px = p.fx + (p.x - p.fx) * p.t, py = p.fy + (p.y - p.fy) * p.t;
    const tx = th.fx + (th.x - th.fx) * th.t, ty = th.fy + (th.y - th.fy) * th.t;
    if (this.grace <= 0 && Math.abs(px - tx) + Math.abs(py - ty) <= 1.05) { this.catch(game); return; }
    if (th.t < 1 || this.chaseT > this.STOP) return;
    // kitas žingsnis: kuo toliau nuo elfo (atstumas – BFS per bėgimo langelius)
    const key = (x, y) => y * COLS + x;
    const dist = new Map([[key(p.x, p.y), 0]]);
    const q = [[p.x, p.y]];
    while (q.length) {
      const [x, y] = q.shift(), d = dist.get(key(x, y));
      if (d > 30) break;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx, ny = y + dy, k = key(nx, ny);
        if (!dist.has(k) && this.cells.has(k)) { dist.set(k, d + 1); q.push([nx, ny]); }
      }
    }
    const here = dist.has(key(th.x, th.y)) ? dist.get(key(th.x, th.y)) : 99;
    let best = null, bs = -1e9;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = th.x + dx, ny = th.y + dy, k = key(nx, ny);
      if (!this.cells.has(k) || (nx === p.x && ny === p.y)) continue;
      const d = dist.has(k) ? dist.get(k) : 99;
      let sc = d * 10 + Math.random() * 3;
      if (th.prev && th.prev[0] === nx && th.prev[1] === ny) sc -= 6;    // nesiblaško pirmyn-atgal
      if (dx === th.dx && dy === th.dy) sc += 2;
      if (sc > bs) { bs = sc; best = [nx, ny, d]; }
    }
    if (!best || best[2] < here) return;      // įvarytas į kampą – stovi ir dreba
    const slow = this.chaseT > this.TIRED ? 1 + (this.chaseT - this.TIRED) * 0.25 : 1;
    th.prev = [th.x, th.y];
    th.fx = th.x; th.fy = th.y;
    th.dx = best[0] - th.x; th.dy = best[1] - th.y;
    th.x = best[0]; th.y = best[1];
    th.t = 0;
    th.dur = this.STEP * slow;
    if (Math.random() < 0.25) G.audio.tone(200 + Math.random() * 80, 0.05, { type: 'triangle', vol: 0.02 });
  },

  catch(game) {
    const api = game.api, th = this.th;
    th.fx = th.x; th.fy = th.y; th.t = 1;
    this.state = 'caught';
    this.revealT = game.time;
    api.burst(th.x, th.y, '#b48cff', 18);
    G.audio.tone(500, 0.2, { type: 'triangle', slideTo: 260, vol: 0.08 });
    api.showDialog([
      { who: 'Elfas', text: 'Pagavau! Na, Grinčai, nusiimk tą gobtuvą… Ką?! Tu – ne Grinčas!' },
      { who: 'Paslaptingas elfas', text: '(šnabžda) Ššš… Kalėdų Senelis liepė jos neatiduoti.' },
      { who: 'Elfas', text: 'Senelis? Bet juk jis pats mane išsiuntė šukių ieškoti!' },
      { who: 'Paslaptingas elfas', text: '…Gerai, imk. Bet būk atsargus – ne viskas šiąnakt yra taip, kaip atrodo.' },
    ], () => {
      this.state = 'gone';
      this.goneT = game.time;
      G.audio.tone(880, 0.15, { type: 'triangle', vol: 0.08 });
      G.audio.tone(1320, 0.2, { type: 'triangle', vol: 0.07, delay: 0.1 });
      api.burst(game.player.x, game.player.y, '#ffe27a', 20);
      api.toast(api.exitOpen() ? 'Šukė vėl tavo! Vartai atsidarė.' : 'Šukė vėl tavo!', '#a8ffb0');
    });
  },

  // ---------- HUD ----------
  drawScreen(game, ctx) {
    if (game.state !== 'play' || this.state !== 'chase') return;
    const ui = game.ui, w = 200, x = game.W / 2 - w / 2, y = ui.slot(24);
    ui.panel(x, y, w, 24, { r: 12, shadow: 8, border: 'rgba(180,120,255,0.7)' });
    ctx.font = `bold 11px ${ui.font}`;
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'center';
    const tired = this.chaseT > this.TIRED;
    ctx.fillStyle = Math.floor(game.time * 3) % 2 ? '#ffffff' : '#d9a8ff';
    ctx.fillText(tired ? 'Šešėlis pavargo – pagauk jį!' : 'Vykis šešėlį su šuke!', x + w / 2, y + 12.5);
    ctx.textBaseline = 'alphabetic';
  },

  minimap(game, ctx, x0, y0, s) {
    if (this.state !== 'chase') return;
    const th = this.th;
    ctx.fillStyle = Math.floor(game.time * 4) % 2 ? '#b48cff' : '#ffe27a';
    ctx.beginPath(); ctx.arc(x0 + (th.x + 0.5) * s, y0 + (th.y + 0.5) * s, s * 0.55, 0, Math.PI * 2); ctx.fill();
  },

  pos() {
    const th = this.th;
    return [th.fx + (th.x - th.fx) * th.t, th.fy + (th.y - th.fy) * th.t];
  },

  // ---------- 2D (atsarginis) ----------
  drawWorld(game, ctx) {
    if (this.state !== 'chase' && this.state !== 'caught') return;
    const T = game.TILE, t = game.time, [x, y] = this.pos();
    const cx = (x + 0.5) * T, cy = (y + 0.5) * T;
    const hood = this.state === 'chase';
    ctx.fillStyle = 'rgba(138,43,208,0.25)';
    ctx.beginPath(); ctx.arc(cx, cy, 15, 0, Math.PI * 2); ctx.fill();
    if (hood) {
      ctx.fillStyle = '#1a0f26';
      ctx.beginPath(); ctx.moveTo(cx, cy - 13); ctx.quadraticCurveTo(cx + 13, cy + 2, cx + 9, cy + 12); ctx.lineTo(cx - 9, cy + 12); ctx.quadraticCurveTo(cx - 13, cy + 2, cx, cy - 13); ctx.fill();
      ctx.fillStyle = '#fff2b0';
      ctx.fillRect(cx - 4, cy - 4, 2, 2); ctx.fillRect(cx + 2, cy - 4, 2, 2);
      // šukė rankose
      ctx.fillStyle = Math.floor(t * 6) % 2 ? '#ffe27a' : '#fff8d0';
      ctx.beginPath(); ctx.moveTo(cx + 9, cy - 1); ctx.lineTo(cx + 12, cy + 4); ctx.lineTo(cx + 9, cy + 9); ctx.lineTo(cx + 6, cy + 4); ctx.fill();
    } else {
      // elfas be gobtuvo
      ctx.fillStyle = '#2e8b3e';
      ctx.beginPath(); ctx.ellipse(cx, cy + 4, 7, 9, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#f2c9a5';
      ctx.beginPath(); ctx.arc(cx, cy - 6, 5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#c62f2f';
      ctx.beginPath(); ctx.moveTo(cx - 5, cy - 9); ctx.lineTo(cx + 5, cy - 9); ctx.lineTo(cx + 8, cy - 16); ctx.fill();
      ctx.fillStyle = '#1a0f26';
      ctx.fillRect(cx - 9, cy + 9, 18, 4);    // nukritęs gobtuvas
    }
  },

  // ---------- 3D ----------
  makeThief(R) {
    const THREE = R.THREE, g = new THREE.Group();
    const elf = R.models.elf();
    elf.scale.setScalar(0.85);
    g.add(elf);
    // gobtuvas – tamsus apsiaustas su švytinčiomis akimis
    const cloak = new THREE.Group();
    const cm = new THREE.MeshStandardMaterial({ color: 0x1a0f26, roughness: 0.95, emissive: 0x2a0a40, emissiveIntensity: 0.6 });
    const body = new THREE.Mesh(R.geo('psCloak', () => new THREE.ConeGeometry(0.34, 0.95, 16, 1, true)), cm);
    body.material.side = THREE.DoubleSide;
    body.position.y = 0.47;
    body.castShadow = true;
    const hood = new THREE.Mesh(R.geo('psHood', () => new THREE.SphereGeometry(0.2, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.62)), cm);
    hood.position.y = 0.88;
    hood.scale.set(1, 1.2, 1.05);
    const holeM = new THREE.MeshBasicMaterial({ color: 0x05020a });
    const hole = new THREE.Mesh(R.geo('psHole', () => new THREE.CircleGeometry(0.12, 14)), holeM);
    hole.position.set(0, 0.86, 0.19);
    cloak.add(body, hood, hole);
    for (const side of [-1, 1]) {
      const eye = new THREE.Mesh(R.geo('psEye', () => new THREE.SphereGeometry(0.022, 8, 6)), R.mat(0xfff2b0, { basic: true }));
      eye.position.set(side * 0.045, 0.88, 0.2);
      cloak.add(eye);
    }
    g.add(cloak);
    const aura = R.glow(0x8a2bd0, 1.4, 0.45);
    aura.position.y = 0.5;
    g.add(aura);
    // pavogta šukė rankose
    const shard = new THREE.Group();
    const cm2 = R.mat(0xffd84a, { emissive: 0xffb300, ei: 0.9, rough: 0.15, metal: 0.3, flat: true });
    const c = R.mesh(R.geo('psShard', () => new THREE.OctahedronGeometry(0.09, 0)), cm2, false);
    c.scale.set(1, 1.6, 1);
    shard.add(c);
    const sg = R.glow(0xffe27a, 0.6, 0.85);
    shard.add(sg);
    shard.position.set(0.22, 0.55, 0.22);
    g.add(shard);
    g.userData = { elf, cloak, aura, shard };
    return g;
  },

  scene3d(game, R) {
    if (this._key !== R.gridKey) {
      this._key = R.gridKey;
      this._obj = this.makeThief(R);
      R.dyn.add(this._obj);
    }
    const o = this._obj, u = o.userData, t = game.time;
    const show = this.state === 'chase' || this.state === 'caught' || (this.state === 'gone' && t - this.goneT < 0.6);
    o.visible = show;
    if (!show) return;
    const [x, y] = this.pos(), th = this.th;
    o.position.set(x + 0.5, 0, y + 0.5);
    let target;
    if (this.state === 'chase') target = Math.atan2(th.dx, th.dy);
    else target = Math.atan2(R.playerPos.x - o.position.x, R.playerPos.z - o.position.z);
    let diff = target - o.rotation.y;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    o.rotation.y += diff * 0.25;
    const running = this.state === 'chase' && th.t < 1;
    R.models.animateElf(u.elf, { time: t, moving: running, sliding: false, phase: (t * 4) % 1, lantern: false });
    if (this.state === 'chase') {
      o.scale.setScalar(1);
      u.cloak.visible = true;
      u.cloak.position.set(0, running ? Math.abs(Math.sin(t * 25)) * 0.04 : 0, 0);
      u.cloak.rotation.x = running ? 0.15 : 0;
      u.cloak.scale.setScalar(1);
      u.elf.visible = false;
      u.shard.visible = true;
      u.shard.rotation.y = t * 4;
      u.aura.visible = true;
      u.aura.material.opacity = 0.35 + 0.1 * Math.sin(t * 4);
    } else {
      // gobtuvas nukrenta
      const k = Math.min(1, (t - this.revealT) * 2.5);
      u.elf.visible = true;
      u.cloak.visible = k < 1;
      u.cloak.scale.set(1 + k * 0.4, 1 - k * 0.9, 1 + k * 0.4);
      u.aura.visible = false;
      u.shard.visible = this.state === 'caught';
      u.shard.position.y = 0.55;
      u.shard.rotation.y = t * 2;
      if (this.state === 'gone') o.scale.setScalar(Math.max(0.01, 1 - (t - this.goneT) * 1.8));
      else o.scale.setScalar(1);
    }
  },
});
