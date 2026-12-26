/*
 * GRINČO TRUKDIS #19 (gruodžio 20 d.) – PAGREITINTAS LAIKRODIS
 *
 * „Grinčas užbūrė laikrodį, ir šis ėmė skubėti, todėl žaidimo laikas bėga
 * dvigubai greičiau. Užduotis: veikėjas turi surasti laikrodį ir atidaryti jo
 * langelį, kad jį pataisytų, o viduje randa nuotrauką su Kalėdų Seneliu ir
 * Grinču, darytą prieš 50 metų.“
 *
 * Zonose, kur laikas bėga, kol laikrodis nepataisytas, Kūčių laikrodis eina
 * dvigubai greičiau. Kiekvienoje tokioje zonoje kažkur ant sniego stovi užburtas
 * žadintuvas – vieta parenkama taip, kad elfas tikrai galėtų prieiti (pagal tas
 * pačias ledo taisykles). Jo tiksėjimas girdisi vis garsiau ir dažniau, kai elfas
 * artėja. Priėjus (ant langelio arba šalia) ir paspaudus Enter atsidaro langelis:
 * laikrodis pataisomas visam likusiam žaidimui, o viduje – sena 1976 m. nuotrauka.
 *
 * Žemėlapis nekeičiamas, todėl zonų įveikiamumas nesikeičia.
 */
G.disruptions.register({
  day: 20,
  id: 'pagreitintas-laikrodis',
  name: 'Pagreitintas laikrodis',
  description: 'Užburtas laikrodis skuba – laikas bėga dvigubai greičiau. Surask jį zonoje ir atidaryk jo langelį.',

  RATE: 2,           // kiek kartų greičiau bėga laikas
  WALK_ON: '.gd',    // kur gali stovėti laikrodis

  fixed: false, spots: {}, spot: null, photo: false, warned: false,
  tickT: 0, hinted: false, openT: 0,

  newGame() { this.fixed = false; this.spots = {}; this.spot = null; this.photo = false; this.warned = false; },

  broken(game) { return !this.fixed && game.level && game.level.clock; },

  levelStart(game, level) {
    this.photo = false;
    this.hinted = false;
    if (!level.clock || this.fixed) { this.spot = null; return; }
    // vieta parenkama vieną kartą zonai (prisikėlus laikrodis lieka ten pat)
    if (!this.spots[level.id]) this.spots[level.id] = this.findSpot(game);
    this.spot = this.spots[level.id];
    if (!this.warned) {
      this.warned = true;
      game.api.toast('Grinčas užbūrė laikrodį – laikas bėga DVIGUBAI greičiau! Surask jį pagal tiksėjimą.', '#ff8a8a', 'alert');
    }
  },

  // Kūčių laikrodžio greitis (kabliukas iš game.js)
  clockRate(game, rate) {
    if (this.broken(game)) rate.mul *= this.RATE;
  },

  // Pasiekiama vieta toliau nuo starto (BFS per sustojimo vietas, ledas slidus)
  findSpot(game) {
    const api = game.api, p = game.player, COLS = game.COLS;
    const bad = (t) => api.isBlocked(t) || api.isWater(t) || 'blkE*A'.includes(t);
    const key = (x, y) => y * COLS + x;
    const dist = new Map([[key(p.x, p.y), 0]]);
    const q = [[p.x, p.y]];
    const cands = [];
    while (q.length) {
      const [x, y] = q.shift();
      const d = dist.get(key(x, y));
      if (d >= 3 && this.WALK_ON.includes(api.tileAt(x, y))) cands.push([x, y, d]);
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
        if (!ok || dist.has(key(nx, ny))) continue;
        dist.set(key(nx, ny), d + 1);
        q.push([nx, ny]);
      }
    }
    if (!cands.length) return null;
    const maxD = Math.max(...cands.map(c => c[2]));
    // ne prie starto, bet ir ne pačiame gale – kad nereikėtų grįžti per visą zoną
    const mid = cands.filter(c => c[2] >= maxD * 0.35 && c[2] <= maxD * 0.75);
    const pool = mid.length ? mid : cands;
    const c = pool[Math.floor(Math.random() * pool.length)];
    return { x: c[0], y: c[1] };
  },

  near(game) {
    const s = this.spot, p = game.player;
    return s && Math.abs(s.x - p.x) + Math.abs(s.y - p.y) <= 1;
  },

  update(game, dt) {
    if (!this.spot || this.fixed) return;
    const p = game.player, s = this.spot;
    const d = Math.hypot(s.x - p.x, s.y - p.y);
    // tiksėjimas: arčiau – garsiau ir dažniau
    this.tickT -= dt;
    if (this.tickT <= 0 && d < 12) {
      this.tickT = 0.16 + Math.min(1, d / 12) * 0.5;
      const v = 0.012 + 0.05 * Math.max(0, 1 - d / 12);
      this.tock = !this.tock;
      G.audio.tone(this.tock ? 2100 : 1700, 0.025, { type: 'square', vol: v });
    }
    if (this.near(game) && !this.hinted) {
      this.hinted = true;
      game.api.toast('Radai užburtą laikrodį! Spausk Enter – atidaryk jo langelį.', '#ffe07a');
    }
  },

  wantsAction(game) { return !!this.spot && !this.fixed && this.near(game); },

  onAction(game) {
    if (!this.spot || this.fixed || !this.near(game)) return false;
    this.open(game);
    return true;
  },

  open(game) {
    const api = game.api, s = this.spot;
    this.fixed = true;
    this.photo = true;
    this.openT = game.time;
    this.fixedAt = s;
    api.burst(s.x, s.y, '#ffe07a', 22);
    api.flash('255,240,190', 0.35);
    [523, 659, 784, 1047].forEach((f, i) => G.audio.tone(f, 0.22, { type: 'triangle', vol: 0.09, delay: i * 0.09 }));
    api.showDialog([
      { who: 'Elfas', text: 'Atidariau laikrodžio langelį… Rodyklės sulėtėjo – laikas vėl bėga įprastai!' },
      { who: 'Elfas', text: 'Viduje sena nuotrauka: jaunas Kalėdų Senelis ir Grinčas apsikabinę prie eglutės. Užrašas: „1976 m. Geriausiam draugui.“' },
      { who: 'Elfas', text: 'Tai jie kažkada buvo draugai? Gal todėl Grinčas taip pyksta…' },
    ], () => {
      this.photo = false;
      this.spot = null;
      api.toast('Laikrodis pataisytas – laikas vėl bėga įprastai.', '#a8ffb0');
    });
  },

  // ---------- HUD ----------
  drawScreen(game, ctx) {
    if (game.state !== 'play' || !this.broken(game)) return;
    const ui = game.ui, w = 210, x = game.W / 2 - w / 2, y = ui.slot(24);
    ui.panel(x, y, w, 24, { r: 12, shadow: 8, border: 'rgba(255,107,107,0.6)' });
    ctx.font = `bold 11px ${ui.font}`;
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'center';
    ctx.fillStyle = Math.floor(game.time * 2) % 2 ? '#ffffff' : '#ff8a8a';
    ctx.fillText('⏰ Laikas bėga ×2 – surask laikrodį', x + w / 2, y + 12.5);
    ctx.textBaseline = 'alphabetic';
  },

  // Nuotrauka virš dialogo
  drawOverlay(game, ctx) {
    if (!this.photo || !game.dialog) return;
    const k = Math.min(1, (game.time - this.openT) * 3);
    const e = 1 - Math.pow(1 - k, 3);
    const w = 230, h = 190, cx = game.W / 2, cy = (game.H - 150) / 2 + 10;
    ctx.save();
    ctx.globalAlpha = e;
    ctx.translate(cx, cy + (1 - e) * 30);
    ctx.rotate(-0.05);
    this.drawPhoto(ctx, -w / 2, -h / 2, w, h, game.ui.font);
    ctx.restore();
  },

  drawPhoto(ctx, x, y, w, h, font) {
    // polaroido rėmelis
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.fillRect(x + 6, y + 8, w, h);
    ctx.fillStyle = '#f3ead6';
    ctx.fillRect(x, y, w, h);
    const px = x + 12, py = y + 12, pw = w - 24, ph = h - 52;
    // sepija: fonas su eglute
    const g = ctx.createLinearGradient(0, py, 0, py + ph);
    g.addColorStop(0, '#6b5238'); g.addColorStop(1, '#b49572');
    ctx.fillStyle = g;
    ctx.fillRect(px, py, pw, ph);
    ctx.save();
    ctx.beginPath(); ctx.rect(px, py, pw, ph); ctx.clip();
    // eglutė viduryje
    ctx.fillStyle = '#4a3624';
    for (let i = 0; i < 3; i++) {
      const ty = py + 18 + i * 24, tw = 30 + i * 14;
      ctx.beginPath(); ctx.moveTo(px + pw / 2, ty); ctx.lineTo(px + pw / 2 - tw / 2, ty + 34); ctx.lineTo(px + pw / 2 + tw / 2, ty + 34); ctx.fill();
    }
    ctx.fillStyle = '#e8d3a8';
    ctx.beginPath(); ctx.arc(px + pw / 2, py + 16, 4, 0, Math.PI * 2); ctx.fill();
    // grindys
    ctx.fillStyle = '#d6c09a';
    ctx.fillRect(px, py + ph - 22, pw, 22);
    // Kalėdų Senelis (kairėje) – jaunesnis, trumpa barzda
    const sx = px + pw * 0.3, base = py + ph - 14;
    ctx.fillStyle = '#5a2e22';
    ctx.beginPath(); ctx.ellipse(sx, base - 26, 20, 28, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#e9d6b4';
    ctx.beginPath(); ctx.arc(sx, base - 62, 11, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#f6ecd8';
    ctx.beginPath(); ctx.ellipse(sx, base - 52, 10, 7, 0, 0, Math.PI); ctx.fill();
    ctx.fillStyle = '#5a2e22';
    ctx.beginPath(); ctx.moveTo(sx - 11, base - 66); ctx.lineTo(sx + 12, base - 66); ctx.lineTo(sx + 16, base - 84); ctx.fill();
    ctx.fillStyle = '#f6ecd8';
    ctx.fillRect(sx - 12, base - 68, 24, 4);
    ctx.beginPath(); ctx.arc(sx + 16, base - 84, 3, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#2b1d14';
    ctx.fillRect(sx - 5, base - 64, 2, 2); ctx.fillRect(sx + 3, base - 64, 2, 2);
    // Grinčas (dešinėje) – šypsosi
    const gx = px + pw * 0.7;
    ctx.fillStyle = '#5c5a3a';
    ctx.beginPath(); ctx.ellipse(gx, base - 24, 15, 26, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#7d7a50';
    ctx.beginPath(); ctx.ellipse(gx, base - 60, 11, 12, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.moveTo(gx - 9, base - 68); ctx.lineTo(gx - 14, base - 80); ctx.lineTo(gx - 3, base - 70); ctx.fill();
    ctx.beginPath(); ctx.moveTo(gx + 9, base - 68); ctx.lineTo(gx + 14, base - 80); ctx.lineTo(gx + 3, base - 70); ctx.fill();
    ctx.fillStyle = '#2b1d14';
    ctx.fillRect(gx - 5, base - 63, 3, 2); ctx.fillRect(gx + 2, base - 63, 3, 2);
    ctx.strokeStyle = '#2b1d14'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(gx, base - 57, 5, 0.2, Math.PI - 0.2); ctx.stroke();
    // apsikabinę – rankos
    ctx.strokeStyle = '#5a2e22'; ctx.lineWidth = 5; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(sx + 14, base - 40); ctx.quadraticCurveTo(px + pw / 2, base - 52, gx - 6, base - 44); ctx.stroke();
    // nusidėvėjimas: vinjetė ir dėmelės
    const v = ctx.createRadialGradient(px + pw / 2, py + ph / 2, ph * 0.3, px + pw / 2, py + ph / 2, pw * 0.75);
    v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(40,24,10,0.55)');
    ctx.fillStyle = v;
    ctx.fillRect(px, py, pw, ph);
    ctx.fillStyle = 'rgba(255,240,210,0.25)';
    [[0.15, 0.2], [0.8, 0.15], [0.55, 0.8], [0.9, 0.7]].forEach(([a, b]) => { ctx.beginPath(); ctx.arc(px + pw * a, py + ph * b, 1.5, 0, Math.PI * 2); ctx.fill(); });
    ctx.restore();
    // užrašas ranka
    ctx.fillStyle = '#4a3a2a';
    ctx.font = `italic bold 13px ${font}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('1976 m. – Geriausiam draugui', x + w / 2, y + h - 22);
    ctx.textBaseline = 'alphabetic';
  },

  minimap(game, ctx, x0, y0, s) {
    // matosi tik tada, kai jau esi visai arti (nebereikia ieškoti kampų)
    if (!this.spot || this.fixed) return;
    const p = game.player;
    if (Math.abs(this.spot.x - p.x) + Math.abs(this.spot.y - p.y) > 3) return;
    ctx.fillStyle = Math.floor(game.time * 4) % 2 ? '#ff4d4d' : '#ffe07a';
    ctx.beginPath(); ctx.arc(x0 + (this.spot.x + 0.5) * s, y0 + (this.spot.y + 0.5) * s, s * 0.55, 0, Math.PI * 2); ctx.fill();
  },

  // ---------- 2D (atsarginis) ----------
  drawWorld(game, ctx) {
    if (!this.spot || this.fixed) return;
    const T = game.TILE, t = game.time;
    const cx = (this.spot.x + 0.5) * T + Math.sin(t * 40) * 1.2, cy = (this.spot.y + 0.55) * T;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(Math.sin(t * 25) * 0.08);
    // kojelės ir varpeliai
    ctx.fillStyle = '#3a2a2a';
    ctx.fillRect(-8, 7, 3, 5); ctx.fillRect(5, 7, 3, 5);
    ctx.fillStyle = '#ffd24a';
    ctx.beginPath(); ctx.arc(-7, -9, 5, Math.PI, 0); ctx.fill();
    ctx.beginPath(); ctx.arc(7, -9, 5, Math.PI, 0); ctx.fill();
    // korpusas ir ciferblatas
    ctx.fillStyle = '#d62f2f';
    ctx.beginPath(); ctx.arc(0, 0, 11, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff8e8';
    ctx.beginPath(); ctx.arc(0, 0, 8, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#222'; ctx.lineWidth = 1.5;
    const a1 = t * 12, a2 = t * 1.5;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.sin(a1) * 6.5, -Math.cos(a1) * 6.5); ctx.stroke();
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.sin(a2) * 4.5, -Math.cos(a2) * 4.5); ctx.stroke();
    ctx.restore();
    // žalias Grinčo burtų švytėjimas
    ctx.fillStyle = `rgba(94,227,106,${0.15 + 0.1 * Math.sin(t * 5)})`;
    ctx.beginPath(); ctx.arc(cx, cy, 15, 0, Math.PI * 2); ctx.fill();
  },

  // ---------- 3D ----------
  makeClock(R) {
    const THREE = R.THREE, g = new THREE.Group(), body = new THREE.Group();
    g.add(body);
    body.position.y = 0.3;
    const red = R.mat(0xd62f2f, { rough: 0.35, metal: 0.3 }), gold = R.mat(0xffc93c, { rough: 0.3, metal: 0.8 });
    const dark = R.mat(0x222222, { rough: 0.5 });
    const shell = R.mesh(R.geo('lkShell', () => new THREE.CylinderGeometry(0.2, 0.2, 0.12, 28).rotateX(Math.PI / 2)), red);
    body.add(shell);
    const face = R.mesh(R.geo('lkFace', () => new THREE.CircleGeometry(0.165, 28)), R.mat(0xfff6e2, { rough: 0.6 }), false);
    face.position.z = 0.061;
    body.add(face);
    const rim = R.mesh(R.geo('lkRim', () => new THREE.TorusGeometry(0.175, 0.018, 8, 28)), gold);
    rim.position.z = 0.062;
    body.add(rim);
    // valandų brūkšneliai
    for (let i = 0; i < 12; i++) {
      const m = R.mesh(R.geo('lkMark', () => new THREE.BoxGeometry(0.01, 0.03, 0.005)), dark, false);
      const a = i / 12 * Math.PI * 2;
      m.position.set(Math.sin(a) * 0.14, Math.cos(a) * 0.14, 0.064);
      m.rotation.z = -a;
      body.add(m);
    }
    const hand = (len, wid, z) => {
      const pv = new THREE.Group();
      const m = R.mesh(R.geo('lkHand' + len, () => new THREE.BoxGeometry(wid, len, 0.006).translate(0, len / 2, 0)), dark, false);
      pv.add(m);
      pv.position.z = z;
      body.add(pv);
      return pv;
    };
    const minute = hand(0.13, 0.012, 0.068), hour = hand(0.085, 0.018, 0.072);
    // varpeliai ir plaktukas
    const bells = [];
    for (const side of [-1, 1]) {
      const b = R.mesh(R.geo('lkBell', () => new THREE.SphereGeometry(0.08, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2)), gold);
      b.position.set(side * 0.12, 0.2, 0);
      b.rotation.z = side * -0.5;
      body.add(b);
      bells.push(b);
      const leg = R.mesh(R.geo('lkLeg', () => new THREE.CylinderGeometry(0.015, 0.02, 0.14, 6)), dark);
      leg.position.set(side * 0.12, -0.21, 0);
      leg.rotation.z = side * 0.35;
      body.add(leg);
    }
    const knob = R.mesh(R.geo('lkKnob', () => new THREE.SphereGeometry(0.025, 8, 6)), gold);
    knob.position.y = 0.26;
    body.add(knob);
    // langelis nugarėlėje (atsidaro)
    const door = R.mesh(R.geo('lkDoor', () => new THREE.CircleGeometry(0.11, 20)), gold, false);
    door.position.z = -0.062;
    door.rotation.y = Math.PI;
    body.add(door);
    // Grinčo burtų švytėjimas
    const glow = R.glow(0x5ee36a, 0.9, 0.6);
    glow.position.y = 0.3;
    g.add(glow);
    g.userData = { body, minute, hour, bells, glow };
    return g;
  },

  scene3d(game, R) {
    if (this._key !== R.gridKey) {
      this._key = R.gridKey;
      this._clock = this.makeClock(R);
      this._clock.scale.setScalar(1.3);
      R.dyn.add(this._clock);
    }
    const c = this._clock, u = c.userData, t = game.time;
    const show = !!this.spot && (!this.fixed || this.photo);
    c.visible = show;
    if (!show) return;
    c.position.set(this.spot.x + 0.5, 0, this.spot.y + 0.5);
    // atsuktas į elfą
    const p = R.playerPos;
    c.rotation.y = Math.atan2(p.x - c.position.x, p.z - c.position.z);
    if (!this.fixed) {
      u.minute.rotation.z = -t * 12;
      u.hour.rotation.z = -t * 1.2;
      u.body.rotation.z = Math.sin(t * 30) * 0.06;
      u.body.position.y = 0.3 + Math.abs(Math.sin(t * 15)) * 0.03;
      u.bells.forEach((b, i) => { b.rotation.x = Math.sin(t * 40 + i * 2) * 0.15; });
      u.glow.visible = true;
      u.glow.material.opacity = 0.35 + 0.15 * Math.sin(t * 5);
    } else {
      u.minute.rotation.z -= 0.01;
      u.body.rotation.z = 0;
      u.body.position.y = 0.3;
      u.glow.visible = false;
    }
  },
});
