/*
 * GRINČO TRUKDIS #21 (gruodžio 22 d.) – FINALINĖ KOVA
 *
 * „Grinčo oloje veikėjas susiduria su pačiu Grinču, kuris saugo paskutinę,
 * dvyliktąją šukę. Užduotis: Grinčas puola naudodamas ankstesnius trukdžius
 * (varveklius, anglis, žalią rūką, savo šunį), tačiau jo nugalėti neįmanoma.
 * Kova baigiasi tik tada, kai veikėjas paduoda Grinčui rastą seną nuotrauką:
 * Grinčas nuleidžia rankas, ir šalia šukės atsiveria dėžutė su jo laišku
 * Kalėdų Seneliui.“
 *
 * Oloje Grinčas stovi prie šukės, esančios arčiausiai altoriaus, ir laiko ją
 * žaliame narve (langelis 'Z' – neperžengiamas, todėl šukės paimti negalima).
 * Elfui priartėjus prasideda kova: Grinčas paeiliui krečia varveklius (raudonas
 * ratas rodo, kur kris), mėto anglis, paleidžia žalią rūką ir siunčia šunį.
 * Pataikymas kainuoja laiko ir atstumia elfą. Grinčo nugalėti negalima – reikia
 * prieiti arti ir paspausti Enter, kad paduotum nuotrauką iš 20 dienos laikrodžio.
 * Jei laikrodis dar nerastas, jis oloje (Grinčas pasišaipo ir užsimena apie jį).
 * Kai 20 dienos trukdis išjungtas, nuotrauka elfui jau „rasta“.
 *
 * Žemėlapis nekeičiamas: narvas dedamas ant esamos šukės ir nuimamas
 * pasibaigus kovai, todėl zonų įveikiamumas nesikeičia.
 */
G.disruptions.register({
  day: 22,
  id: 'finaline-kova',
  name: 'Finalinė kova',
  description: 'Grinčas oloje saugo paskutinę šukę ir puola varvekliais, anglimis, rūku ir šunimi. Jo nenugalėsi – paduok jam seną nuotrauką.',

  solid: 'Z',
  RANGE: 5.5,        // kada prasideda kova
  REACH: 2.3,        // iš kiek toli galima paduoti nuotrauką
  HURT: 5,           // bauda už pataikymą (min)

  resolved: false, state: 'idle', guard: null, introDone: false,

  newGame() { this.resolved = false; this.introDone = false; this.reset(); },
  reset() {
    this.state = 'idle'; this.guard = null; this.fx = []; this.dog = null; this.fogT = 0;
    this.next = 2; this.hurtT = 0; this.last = null; this.hintT = 0;
  },

  levelStart(game, level) {
    this.reset();
    if (level.theme !== 'cave' || this.resolved) return;
    const api = game.api;
    // saugoma šukė – arčiausiai altoriaus
    let alt = null; const shards = [];
    game.grid.forEach((row, y) => row.forEach((c, x) => { if (c === 'A') alt = [x, y]; if (c === '*') shards.push([x, y]); }));
    if (!shards.length) return;
    const ref = alt || [game.COLS - 1, game.ROWS - 1];
    shards.sort((a, b) => Math.hypot(a[0] - ref[0], a[1] - ref[1]) - Math.hypot(b[0] - ref[0], b[1] - ref[1]));
    const [gx, gy] = shards[0];
    // Grinčas stovi už šukės, nugara į sieną
    let back = [0, -1];
    for (const d of [[0, 1], [1, 0], [-1, 0], [0, -1]]) if (api.isBlocked(api.tileAt(gx + d[0], gy + d[1]))) { back = d; break; }
    this.guard = { x: gx, y: gy, back };
    api.setTile(gx, gy, 'Z');
    this.state = 'wait';
  },

  hasPhoto() {
    const c = G.disruptions.list.find(d => d.id === 'pagreitintas-laikrodis');
    return !c || !c.enabled || c.fixed;
  },

  near(game, r) {
    const g = this.guard, p = game.player;
    return g && Math.hypot(p.x - g.x, p.y - g.y) <= r;
  },

  walk(game, x, y) {
    const t = game.api.tileAt(x, y);
    return !!t && !game.api.isBlocked(t) && !game.api.isWater(t) && t !== 'b';
  },

  lockReason() {
    return this.state === 'wait' || this.state === 'fight' ? 'Paskutinę šukę saugo Grinčas!' : null;
  },

  update(game, dt) {
    if (this.state === 'wait' && this.near(game, this.RANGE)) this.startFight(game);
    if (this.state !== 'fight') { this.updateFx(game, dt, false); return; }
    if (this.hurtT > 0) this.hurtT -= dt;
    if (this.fogT > 0) this.fogT -= dt;
    if (this.hintT > 0) this.hintT -= dt;
    // puola tik kai elfas netoliese
    if (this.near(game, 9)) {
      this.next -= dt;
      if (this.next <= 0) { this.attack(game); this.next = 2.6 + Math.random() * 1.2; }
    }
    this.updateFx(game, dt, true);
  },

  startFight(game) {
    this.state = 'fight';
    this.next = 2.5;
    G.audio.tone(110, 0.6, { type: 'sawtooth', slideTo: 70, vol: 0.1 });
    game.api.shake(0.5);
    if (!this.introDone) {
      this.introDone = true;
      game.api.showDialog([
        { who: 'Grinčas', text: 'Cha! Toliau tu neisi, elfe. Paskutinė, dvyliktoji šukė – MANO!' },
        { who: 'Grinčas', text: 'Varvekliai, anglys, rūkas, mano šuo… Visi mano triukai prieš tave vieną! Manęs tu niekada nenugalėsi!' },
      ]);
    }
    game.api.toast('Grinčo nenugalėsi jėga. Prieik arti ir spausk Enter…', '#d9a8ff', 'alert');
  },

  attack(game) {
    const kinds = ['ice', 'coal', 'fog', 'dog'].filter(k => k !== this.last && !(k === 'fog' && this.fogT > 0) && !(k === 'dog' && this.dog));
    const k = kinds[Math.floor(Math.random() * kinds.length)];
    this.last = k;
    const p = game.player, g = this.guard, api = game.api;
    if (k === 'ice') {
      // varvekliai: elfo langelis ir keli aplink
      const spots = [[p.x, p.y]];
      const around = [];
      for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) if ((dx || dy) && Math.abs(dx) + Math.abs(dy) <= 2 && this.walk(game, p.x + dx, p.y + dy)) around.push([p.x + dx, p.y + dy]);
      for (let i = 0; i < 3 && around.length; i++) spots.push(around.splice(Math.floor(Math.random() * around.length), 1)[0]);
      spots.forEach(([x, y], i) => this.fx.push({ type: 'ice', x, y, t: -i * 0.12, warn: 1.1 }));
      api.toast('Grinčas krečia varveklius!', '#9fdcff');
      G.audio.tone(1400, 0.25, { type: 'triangle', slideTo: 2200, vol: 0.05 });
    } else if (k === 'coal') {
      for (let i = 0; i < 3; i++) this.fx.push({ type: 'coal', sx: g.x, sy: g.y, tx: null, ty: null, t: -i * 0.45, dur: 0.85 });
      api.toast('Grinčas mėto anglis!', '#ffb36b');
    } else if (k === 'fog') {
      this.fogT = 5;
      api.toast('Žalias Grinčo rūkas!', '#8fe08a');
      G.audio.tone(180, 1.2, { type: 'sine', slideTo: 120, vol: 0.08 });
    } else {
      // šuo išbėga iš už Grinčo
      let sx = g.x, sy = g.y;
      for (const [dx, dy] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) if (this.walk(game, g.x + dx, g.y + dy)) { sx = g.x + dx; sy = g.y + dy; break; }
      this.dog = { x: sx, y: sy, fx: g.x, fy: g.y, t: 0, dur: 0.25, life: 4, dx: 0, dy: 1 };
      api.toast('Grinčas siunčia savo šunį!', '#ffcf8a');
      G.audio.tone(600, 0.12, { type: 'square', vol: 0.05 });
      G.audio.tone(500, 0.12, { type: 'square', vol: 0.05, delay: 0.15 });
    }
  },

  updateFx(game, dt, live) {
    const p = game.player;
    const px = p.fx + (p.x - p.fx) * p.t, py = p.fy + (p.y - p.fy) * p.t;
    for (const f of this.fx) {
      f.t += dt;
      if (f.type === 'ice' && !f.hit && f.t >= f.warn) {
        f.hit = true;
        G.audio.tone(1800, 0.08, { type: 'triangle', slideTo: 600, vol: 0.06 });
        game.api.burst(f.x, f.y, '#cfeefc', 8);
        if (live && Math.hypot(px - f.x, py - f.y) < 0.6) this.hurt(game, 'Varveklis', f.x, f.y);
      }
      if (f.type === 'coal') {
        if (f.t >= 0 && f.tx === null) { f.tx = p.x; f.ty = p.y; G.audio.tone(300, 0.1, { type: 'triangle', vol: 0.04 }); }
        if (!f.hit && f.t >= f.dur) {
          f.hit = true;
          game.api.burst(f.tx, f.ty, '#ff8a3a', 10);
          if (live && Math.hypot(px - f.tx, py - f.ty) < 0.65) this.hurt(game, 'Anglis', f.tx, f.ty);
        }
      }
    }
    this.fx = this.fx.filter(f => (f.type === 'ice' ? f.t < f.warn + 0.5 : f.t < f.dur + 0.4));
    // šuo bėga prie elfo
    const d = this.dog;
    if (!d) return;
    d.life -= dt;
    if (d.t < 1) d.t = Math.min(1, d.t + dt / d.dur);
    const dxp = d.fx + (d.x - d.fx) * d.t, dyp = d.fy + (d.y - d.fy) * d.t;
    if (live && Math.hypot(px - dxp, py - dyp) < 0.6) { this.hurt(game, 'Grinčo šuo', d.x, d.y); d.life = Math.min(d.life, 0.4); }
    if (d.life <= 0 || !live) { game.api.burst(d.x, d.y, '#c98a4b', 8); this.dog = null; return; }
    if (d.t < 1 || d.life < 0.4) return;
    // kitas žingsnis artyn prie elfo (BFS)
    const COLS = game.COLS, key = (x, y) => y * COLS + x;
    const prev = new Map([[key(p.x, p.y), null]]);
    const q = [[p.x, p.y]];
    while (q.length) {
      const [x, y] = q.shift();
      if (x === d.x && y === d.y) break;
      for (const [ddx, ddy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + ddx, ny = y + ddy, k = key(nx, ny);
        if (prev.has(k) || !(this.walk(game, nx, ny) || game.api.tileAt(nx, ny) === 'b')) continue;
        prev.set(k, [x, y]);
        q.push([nx, ny]);
      }
    }
    const nxt = prev.get(key(d.x, d.y));
    if (!nxt) { d.life = 0; return; }
    d.fx = d.x; d.fy = d.y;
    d.dx = nxt[0] - d.x; d.dy = nxt[1] - d.y;
    d.x = nxt[0]; d.y = nxt[1];
    d.t = 0;
    d.dur = 0.26;
  },

  hurt(game, label, ox, oy) {
    if (this.hurtT > 0) return;
    this.hurtT = 1.4;
    const api = game.api, p = game.player;
    api.shake(0.35);
    api.flash('255,80,80', 0.3);
    api.addPenalty(this.HURT, label);
    G.audio.tone(220, 0.25, { type: 'sawtooth', slideTo: 110, vol: 0.08 });
    // atstumia nuo Grinčo
    const g = this.guard;
    let dx = Math.sign(p.x - g.x), dy = Math.sign(p.y - g.y);
    if (dx && dy) { if (Math.random() < 0.5) dx = 0; else dy = 0; }
    if (!dx && !dy) dy = 1;
    if (!api.nudge(dx, dy)) api.nudge(dy, dx) || api.nudge(-dy, -dx);
    p.safe = Math.max(p.safe || 0, 1.0);
  },

  wantsAction(game) { return (this.state === 'fight' || this.state === 'wait') && this.near(game, this.REACH); },

  onAction(game) {
    if (this.state !== 'fight' && this.state !== 'wait') return false;
    if (!this.near(game, this.REACH)) return false;
    if (!this.hasPhoto()) {
      if (this.hintT <= 0) {
        this.hintT = 3;
        G.audio.tone(160, 0.4, { type: 'sawtooth', slideTo: 260, vol: 0.06 });
        game.api.toast('Grinčas tik kvatoja: „Neturi nieko, kas mane sustabdytų!“ Gal oloje tiksi kažkoks laikrodis…', '#d9a8ff');
      }
      return true;
    }
    this.finish(game);
    return true;
  },

  finish(game) {
    const api = game.api, g = this.guard;
    this.state = 'calm';
    this.calmT = game.time;
    this.fx = []; this.dog = null; this.fogT = 0;
    [392, 494, 587, 784].forEach((f, i) => G.audio.tone(f, 0.35, { type: 'triangle', vol: 0.08, delay: i * 0.12 }));
    api.showDialog([
      { who: 'Elfas', text: 'Palauk, Grinčai! Pažiūrėk, ką radau laikrodyje…' },
      { who: 'Grinčas', text: '…1976-ieji. Ši nuotrauka… Mes tada buvome geriausi draugai.' },
      { who: 'Elfas', text: 'Grinčas lėtai nuleidžia rankas. Šalia šukės spragteli ir atsiveria maža dėžutė su laišku.' },
      { who: 'Grinčo laiškas', text: '„Mielas Kalėdų Seneli, jau penkiasdešimt Kūčių sutinku vienas. Žvaigždę pavogiau ne tam, kad sugadinčiau Kalėdas – tik norėjau, kad bent kartą prisimintum seną draugą. Tavo Grinčas.“' },
      { who: 'Grinčas', text: 'Imk tą šukę, elfe. Ir… nunešk jam mano laišką.' },
    ], () => {
      this.resolved = true;
      api.setTile(g.x, g.y, '*');
      api.burst(g.x, g.y, '#ffe27a', 24);
      api.toast('Grinčas nuleido rankas. Paimk paskutinę šukę!', '#a8ffb0');
    });
  },

  // Grinčo padėtis (už šukės, arčiau sienos)
  gpos() {
    const g = this.guard;
    return [g.x + 0.5 + g.back[0] * 0.32, g.y + 0.5 + g.back[1] * 0.32];
  },

  // ---------- HUD ----------
  drawScreen(game, ctx) {
    if (game.state !== 'play') return;
    if (this.fogT > 0) {
      const k = Math.min(1, this.fogT, (5 - this.fogT) * 2);
      const gr = ctx.createRadialGradient(game.W / 2, game.H / 2, 40, game.W / 2, game.H / 2, game.W * 0.6);
      gr.addColorStop(0, `rgba(60,140,50,${0.25 * k})`);
      gr.addColorStop(1, `rgba(30,90,25,${0.85 * k})`);
      ctx.fillStyle = gr;
      ctx.fillRect(0, 0, game.W, game.H);
    }
    if (this.state !== 'fight') return;
    const ui = game.ui, w = 230, x = game.W / 2 - w / 2, y = ui.slot(24);
    ui.panel(x, y, w, 24, { r: 12, shadow: 8, border: 'rgba(94,227,106,0.7)' });
    ctx.font = `bold 11px ${ui.font}`;
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'center';
    const close = this.near(game, this.REACH);
    ctx.fillStyle = close ? '#ffe07a' : '#8fe08a';
    ctx.fillText(close ? 'Spausk Enter – paduok Grinčui nuotrauką' : 'Finalinė kova: Grinčo nenugalėsi jėga', x + w / 2, y + 12.5);
    ctx.textBaseline = 'alphabetic';
  },

  minimap(game, ctx, x0, y0, s) {
    if (!this.guard || this.resolved) return;
    const g = this.guard;
    ctx.fillStyle = '#5ee36a';
    ctx.fillRect(x0 + g.x * s, y0 + g.y * s, s, s);
  },

  // ---------- 2D (atsarginis) ----------
  drawTile(game, ctx, x, y, t) {
    if (t !== 'Z') return;
    const T = game.TILE, cx = x * T + T / 2, cy = y * T + T / 2;
    ctx.fillStyle = '#ffd84a';
    ctx.beginPath(); ctx.moveTo(cx, cy - 8); ctx.lineTo(cx + 6, cy); ctx.lineTo(cx, cy + 8); ctx.lineTo(cx - 6, cy); ctx.fill();
    ctx.strokeStyle = '#5ee36a'; ctx.lineWidth = 2;
    for (let i = -2; i <= 2; i++) { ctx.beginPath(); ctx.moveTo(cx + i * 5, cy - 12); ctx.lineTo(cx + i * 5, cy + 12); ctx.stroke(); }
  },

  drawWorld(game, ctx) {
    const T = game.TILE, t = game.time;
    if (this.guard && this.state !== 'idle') {
      const [gx, gy] = this.gpos(), cx = gx * T, cy = gy * T;
      const calm = this.state === 'calm';
      ctx.fillStyle = '#3f8a3a';
      ctx.beginPath(); ctx.ellipse(cx, cy + 2, 10, 13, 0, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(cx, cy - 13, 8, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffe14a';
      ctx.fillRect(cx - 5, cy - 15, 3, 2); ctx.fillRect(cx + 2, cy - 15, 3, 2);
      ctx.strokeStyle = '#3f8a3a'; ctx.lineWidth = 3; ctx.lineCap = 'round';
      const a = calm ? 0.4 : -1.2 + Math.sin(t * 6) * 0.3;
      for (const s of [-1, 1]) { ctx.beginPath(); ctx.moveTo(cx + s * 8, cy - 2); ctx.lineTo(cx + s * (8 + Math.cos(a) * 9), cy - 2 + Math.sin(a) * 9 * (calm ? 1 : 1)); ctx.stroke(); }
      if (calm) {
        // atsivėrusi dėžutė su laišku
        ctx.fillStyle = '#8a5a2a'; ctx.fillRect(cx + 10, cy + 6, 9, 7);
        ctx.fillStyle = '#fff6e0'; ctx.fillRect(cx + 11, cy + 1, 7, 6);
      }
    }
    for (const f of this.fx) {
      if (f.type === 'ice') {
        const k = Math.max(0, Math.min(1, f.t / f.warn));
        ctx.strokeStyle = `rgba(255,70,70,${0.4 + 0.5 * k})`; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc((f.x + 0.5) * T, (f.y + 0.5) * T, 12 * (1.3 - 0.3 * k), 0, Math.PI * 2); ctx.stroke();
        if (f.t > f.warn - 0.25) {
          const yy = (f.y + 0.5) * T - Math.max(0, f.warn - f.t) * 120;
          ctx.fillStyle = '#cfeefc';
          ctx.beginPath(); ctx.moveTo((f.x + 0.5) * T - 4, yy - 12); ctx.lineTo((f.x + 0.5) * T + 4, yy - 12); ctx.lineTo((f.x + 0.5) * T, yy); ctx.fill();
        }
      } else if (f.type === 'coal' && f.tx !== null && f.t >= 0) {
        const k = Math.min(1, f.t / f.dur);
        const x = (f.sx + (f.tx - f.sx) * k + 0.5) * T, y = (f.sy + (f.ty - f.sy) * k + 0.5) * T - Math.sin(k * Math.PI) * 20;
        ctx.fillStyle = '#1a1a1a'; ctx.beginPath(); ctx.arc(x, y, 4, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = 'rgba(255,120,40,0.6)'; ctx.beginPath(); ctx.arc(x, y, 2, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = 'rgba(255,90,60,0.5)'; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.arc((f.tx + 0.5) * T, (f.ty + 0.5) * T, 10, 0, Math.PI * 2); ctx.stroke();
      }
    }
    if (this.dog) {
      const d = this.dog, x = (d.fx + (d.x - d.fx) * d.t + 0.5) * T, y = (d.fy + (d.y - d.fy) * d.t + 0.5) * T;
      ctx.fillStyle = '#c98a4b';
      ctx.beginPath(); ctx.ellipse(x, y, 8, 5, 0, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(x + d.dx * 7, y + d.dy * 7 - 2, 4, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#5ee36a'; ctx.fillRect(x - 3, y - 2, 6, 2);
    }
  },

  // ---------- 3D ----------
  tile3d(game, R, x, y, t) {
    if (t !== 'Z') return null;
    const THREE = R.THREE, g = new THREE.Group();
    const shard = R.models.shard();
    g.add(shard);
    const bar = R.mat(0x5ee36a, { emissive: 0x2fbf3a, ei: 0.9, rough: 0.4, metal: 0.4 });
    for (let i = 0; i < 8; i++) {
      const a = i / 8 * Math.PI * 2;
      const b = R.mesh(R.geo('fkBar', () => new THREE.CylinderGeometry(0.02, 0.02, 1.2, 6)), bar, false);
      b.position.set(Math.cos(a) * 0.32, 0.6, Math.sin(a) * 0.32);
      g.add(b);
    }
    for (const yy of [0.02, 1.2]) {
      const ring = R.mesh(R.geo('fkRing', () => new THREE.TorusGeometry(0.32, 0.025, 6, 20)), bar, false);
      ring.rotation.x = Math.PI / 2;
      ring.position.y = yy;
      g.add(ring);
    }
    g.userData.anim = (tm) => { if (shard.userData.anim) shard.userData.anim(tm); g.rotation.y = tm * 0.3; };
    return g;
  },

  fog3d(game, R, fog) {
    if (this.fogT <= 0) return;
    const k = Math.min(1, this.fogT, (5 - this.fogT) * 2);
    const green = R._fkGreen || (R._fkGreen = new R.THREE.Color(0x2f6a28));
    fog.color.lerp(green, k * 0.8);
    fog.near = fog.near + (0.1 - fog.near) * k;
    fog.far = Math.min(fog.far, fog.far + (2.4 - fog.far) * k);
  },

  makeGrinch(R) {
    const THREE = R.THREE, root = new THREE.Group(), body = new THREE.Group();
    root.add(body);
    const fur = R.mat(0x4f9a3c, { rough: 0.95 }), furD = R.mat(0x3a7a2c, { rough: 0.95 });
    const coat = R.mat(0x4a2a5a, { rough: 0.8 });
    const torso = R.mesh(R.geo('gcTorso', () => R.jitter(new THREE.SphereGeometry(0.36, 16, 12), 0.03, 7)), fur);
    torso.scale.set(1, 1.35, 0.85);
    torso.position.y = 0.72;
    const belly = R.mesh(R.geo('gcBelly', () => new THREE.SphereGeometry(0.3, 14, 10)), coat);
    belly.scale.set(1.05, 0.7, 0.85);
    belly.position.set(0, 0.55, 0.04);
    const head = new THREE.Group();
    head.position.y = 1.32;
    const skull = R.mesh(R.geo('gcHead', () => R.jitter(new THREE.SphereGeometry(0.27, 16, 12), 0.02, 3)), fur);
    skull.scale.set(1.05, 1, 0.95);
    head.add(skull);
    const eyeW = R.mat(0xfff2a0, { emissive: 0xffd400, ei: 0.9, rough: 0.3 });
    const eyes = [];
    for (const s of [-1, 1]) {
      const e = R.mesh(R.geo('gcEye', () => new THREE.SphereGeometry(0.06, 10, 8)), eyeW, false);
      e.scale.set(1.3, 0.65, 0.6);
      e.position.set(s * 0.1, 0.04, 0.23);
      e.rotation.z = s * -0.3;
      const pupil = R.mesh(R.geo('gcPupil', () => new THREE.SphereGeometry(0.022, 8, 6)), R.mat(0x1a1a10, { rough: 0.3 }), false);
      pupil.position.set(s * 0.1, 0.035, 0.27);
      const brow = R.mesh(R.geo('gcBrow', () => new THREE.BoxGeometry(0.13, 0.03, 0.04)), furD, false);
      brow.position.set(s * 0.1, 0.12, 0.24);
      brow.rotation.z = s * 0.35;
      head.add(e, pupil, brow);
      eyes.push(brow);
    }
    const grin = R.mesh(R.geo('gcGrin', () => new THREE.TorusGeometry(0.11, 0.018, 6, 16, Math.PI)), R.mat(0x1a2a12, { rough: 0.5 }), false);
    grin.rotation.z = Math.PI;
    grin.position.set(0, -0.06, 0.24);
    head.add(grin);
    const nose = R.mesh(R.geo('gcNose', () => new THREE.SphereGeometry(0.04, 8, 6)), furD, false);
    nose.position.set(0, -0.0, 0.27);
    head.add(nose);
    // susivėlę kailio kuokšteliai ant galvos
    for (let i = 0; i < 5; i++) {
      const tuft = R.mesh(R.geo('gcTuft', () => new THREE.ConeGeometry(0.05, 0.16, 6)), fur, false);
      tuft.position.set((i - 2) * 0.07, 0.25, -0.02);
      tuft.rotation.z = (i - 2) * 0.35;
      head.add(tuft);
    }
    const arms = [];
    for (const s of [-1, 1]) {
      const pivot = new THREE.Group();
      pivot.position.set(s * 0.36, 1.02, 0);
      const arm = R.mesh(R.geo('gcArm', () => new THREE.CylinderGeometry(0.06, 0.08, 0.55, 8).translate(0, -0.27, 0)), fur);
      const hand = R.mesh(R.geo('gcHand', () => new THREE.SphereGeometry(0.08, 8, 6)), furD);
      hand.position.y = -0.56;
      for (let k = -1; k <= 1; k++) {
        const claw = R.mesh(R.geo('gcClaw', () => new THREE.ConeGeometry(0.018, 0.09, 5)), R.mat(0x222211), false);
        claw.position.set(k * 0.035, -0.64, 0.02);
        claw.rotation.x = Math.PI;
        pivot.add(claw);
      }
      pivot.add(arm, hand);
      body.add(pivot);
      arms.push(pivot);
    }
    const legs = [];
    for (const s of [-1, 1]) {
      const leg = R.mesh(R.geo('gcLeg', () => new THREE.CylinderGeometry(0.08, 0.07, 0.4, 8)), furD);
      leg.position.set(s * 0.15, 0.2, 0);
      const foot = R.mesh(R.geo('gcFoot', () => new THREE.SphereGeometry(0.09, 8, 6)), furD);
      foot.scale.set(1, 0.5, 1.6);
      foot.position.set(s * 0.15, 0.03, 0.06);
      body.add(leg, foot);
      legs.push(leg);
    }
    body.add(torso, belly, head);
    const aura = R.glow(0x5ee36a, 2.2, 0.35);
    aura.position.y = 0.9;
    root.add(aura);
    // savo žalia šviesa – kad tamsioje oloje Grinčas matytųsi
    const light = new THREE.PointLight(0x7dff6a, 1.6, 4.5, 1.5);
    light.position.set(0, 1.7, 0.6);
    root.add(light);
    root.traverse((o) => { if (o.isMesh) o.castShadow = true; });
    root.userData = { body, head, arms, eyes, aura, light };
    return root;
  },

  makeBox(R) {
    const THREE = R.THREE, g = new THREE.Group();
    const wood = R.mat(0x8a5a2a, { rough: 0.8 }), gold = R.mat(0xffc93c, { rough: 0.3, metal: 0.8 });
    const box = R.mesh(R.geo('fkBox', () => new THREE.BoxGeometry(0.26, 0.16, 0.2)), wood);
    box.position.y = 0.08;
    const lidP = new THREE.Group();
    lidP.position.set(0, 0.16, -0.1);
    const lid = R.mesh(R.geo('fkLid', () => new THREE.BoxGeometry(0.27, 0.04, 0.21).translate(0, 0.02, 0.105)), wood);
    lidP.add(lid);
    const band = R.mesh(R.geo('fkBand', () => new THREE.BoxGeometry(0.03, 0.17, 0.21)), gold, false);
    band.position.y = 0.08;
    const letter = R.mesh(R.geo('fkLetter', () => new THREE.PlaneGeometry(0.18, 0.13)), R.mat(0xfff6e0, { rough: 0.9, double: true }), false);
    letter.position.set(0, 0.2, 0);
    letter.rotation.x = -0.4;
    const seal = R.mesh(R.geo('fkSeal', () => new THREE.CircleGeometry(0.022, 10)), R.mat(0x2fbf3a, { emissive: 0x1f8f2a, ei: 0.5, double: true }), false);
    seal.position.set(0, 0.195, 0.012);
    seal.rotation.x = -0.4;
    const gl = R.glow(0xfff0b0, 0.7, 0.6);
    gl.position.y = 0.25;
    g.add(box, lidP, band, letter, seal, gl);
    g.userData = { lidP, letter, seal, gl };
    return g;
  },

  scene3d(game, R) {
    const THREE = R.THREE;
    if (this._key !== R.gridKey) {
      this._key = R.gridKey;
      this._grinch = this.makeGrinch(R);
      this._grinch.scale.setScalar(1.0);
      this._box = this.makeBox(R);
      const dg = G.disruptions.list.find(d => d.id === 'grinco-suo');
      this._dog = dg && dg.makeDog ? dg.makeDog(R) : R.mesh(new THREE.SphereGeometry(0.2, 10, 8), R.mat(0xc98a4b));
      this._fxPool = [];
      R.dyn.add(this._grinch, this._box, this._dog);
    }
    const t = game.time, gr = this._grinch, u = gr.userData;
    const show = !!this.guard && this.state !== 'idle';
    gr.visible = show;
    this._box.visible = show && this.state === 'calm';
    if (show) {
      const [gx, gz] = this.gpos();
      gr.position.set(gx, 0, gz);
      const p = R.playerPos;
      const target = Math.atan2(p.x - gx, p.z - gz);
      let diff = target - gr.rotation.y;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      gr.rotation.y += diff * 0.1;
      if (this.state === 'calm') {
        const k = Math.min(1, (t - this.calmT) * 0.8);
        u.arms.forEach((a, i) => { a.rotation.z = (i ? 1 : -1) * 0.12 * (1 - k) + (i ? 1 : -1) * 0.08; a.rotation.x = 0.1; });
        u.head.rotation.x = 0.25 * k;
        u.eyes.forEach((b, i) => { b.rotation.z = (i ? -1 : 1) * 0.3; });
        u.body.position.y = 0;
        u.aura.material.opacity = 0.15;
        u.aura.material.color.setHex(0xffe27a);
        u.light.color.setHex(0xffd9a0);
        u.light.intensity = 1.2;
        const b = this._box, g = this.guard;
        b.position.set(g.x + 0.5 + (g.back[1] ? 0.32 : 0), 0, g.y + 0.5 + (g.back[0] ? 0.32 : 0));
        b.rotation.y = gr.rotation.y;
        b.userData.lidP.rotation.x = -Math.min(1.9, (t - this.calmT) * 2);
        b.userData.letter.position.y = 0.2 + Math.min(0.15, (t - this.calmT) * 0.1);
        b.userData.seal.position.y = b.userData.letter.position.y - 0.005;
      } else {
        const fight = this.state === 'fight';
        // rankos iškeltos, grasina; per ataką – mostas
        const swing = fight && this.next < 0.4 ? Math.sin(t * 20) * 0.4 : 0;
        u.arms.forEach((a, i) => { a.rotation.z = (i ? 1 : -1) * (2.3 + Math.sin(t * 3 + i) * 0.15) + swing; a.rotation.x = -0.2; });
        u.head.rotation.x = -0.05;
        u.head.rotation.z = Math.sin(t * 1.7) * 0.08;
        u.eyes.forEach((b, i) => { b.rotation.z = (i ? 1 : -1) * 0.35; });
        u.body.position.y = Math.abs(Math.sin(t * 2.5)) * 0.04;
        u.aura.material.color.setHex(0x5ee36a);
        u.light.color.setHex(0x7dff6a);
        u.light.intensity = 1.4 + 0.3 * Math.sin(t * 5);
        u.aura.material.opacity = 0.3 + 0.12 * Math.sin(t * 4);
      }
    }
    // šuo
    const d = this.dog;
    this._dog.visible = !!d;
    if (d) {
      const x = d.fx + (d.x - d.fx) * d.t + 0.5, z = d.fy + (d.y - d.fy) * d.t + 0.5;
      this._dog.position.set(x, 0, z);
      this._dog.rotation.y = Math.atan2(d.dx, d.dy);
      const du = this._dog.userData;
      if (du.legs) du.legs.forEach((l, i) => { l.rotation.x = Math.sin(t * 22 + (i % 2 ? 0 : Math.PI)) * 0.6; });
      if (du.tail) du.tail.rotation.z = Math.sin(t * 15) * 0.5;
      if (du.boot) du.boot.visible = false;
    }
    // varvekliai ir anglys
    const pool = this._fxPool;
    while (pool.length < this.fx.length) {
      const o = new THREE.Group();
      const ice = R.mesh(R.geo('fkIce', () => new THREE.ConeGeometry(0.09, 0.55, 7).rotateX(Math.PI)), R.mat(0xcfeefc, { rough: 0.1, metal: 0.1, emissive: 0x6fb8e0, ei: 0.3, transparent: true, opacity: 0.9 }));
      const ring = R.decal(0xff4646, 0.6);
      const coal = R.mesh(R.geo('fkCoal', () => R.jitter(new THREE.DodecahedronGeometry(0.09, 0), 0.02, 4)), R.mat(0x1a1a1a, { rough: 0.6, emissive: 0xff5a1a, ei: 0.25 }));
      const ember = R.glow(0xff7a2a, 0.45, 0.8);
      o.add(ice, ring, coal, ember);
      o.userData = { ice, ring, coal, ember };
      R.dyn.add(o);
      pool.push(o);
    }
    pool.forEach((o, i) => {
      const f = this.fx[i], u2 = o.userData;
      o.visible = !!f;
      if (!f) return;
      if (f.type === 'ice') {
        u2.coal.visible = u2.ember.visible = false;
        const k = Math.max(0, Math.min(1, f.t / f.warn));
        u2.ring.visible = f.t < f.warn + 0.1 && f.t >= 0;
        u2.ring.position.set(f.x + 0.5, 0.03, f.y + 0.5);
        u2.ring.scale.setScalar(0.9 * (1.3 - 0.3 * k));
        u2.ring.material.opacity = 0.3 + 0.5 * k * (0.6 + 0.4 * Math.sin(t * 20));
        const fall = Math.max(0, f.warn - f.t);
        u2.ice.visible = f.t > f.warn - 0.3 && f.t < f.warn + 0.35;
        u2.ice.position.set(f.x + 0.5, 0.28 + fall * 10, f.y + 0.5);
        u2.ice.scale.setScalar(f.t > f.warn ? Math.max(0.01, 1 - (f.t - f.warn) * 3) : 1);
      } else {
        u2.ice.visible = false;
        const vis = f.tx !== null && f.t >= 0;
        u2.coal.visible = u2.ember.visible = vis && f.t < f.dur;
        u2.ring.visible = vis && f.t < f.dur;
        if (!vis) return;
        const k = Math.min(1, f.t / f.dur);
        const [sx, sz] = this.gpos();
        const x = sx + (f.tx + 0.5 - sx) * k, z = sz + (f.ty + 0.5 - sz) * k, y = 1.3 + (0.1 - 1.3) * k + Math.sin(k * Math.PI) * 1.2;
        u2.coal.position.set(x, y, z);
        u2.coal.rotation.set(t * 8, t * 6, 0);
        u2.ember.position.set(x, y, z);
        u2.ring.position.set(f.tx + 0.5, 0.03, f.ty + 0.5);
        u2.ring.scale.setScalar(0.7);
        u2.ring.material.opacity = 0.35;
      }
    });
  },
});
