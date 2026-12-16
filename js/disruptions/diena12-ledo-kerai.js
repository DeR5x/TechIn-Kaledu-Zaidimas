/*
 * GRINČO TRUKDIS #11 (gruodžio 12 d.) – LEDO KERAI
 *
 * „Grinčas išraižė ledo kerų ženklus.“
 * Ant sniego švyti mėlyni Grinčo kerų ženklai (snaigės rune). Užlipęs ant
 * ženklo, elfas užšąla ledo luite: 3,5 s negali nei eiti, nei pasisukti.
 * Spausk Enter / tarpą / A – kiekvienas smūgis įskelia ledą ir sutrumpina
 * laiką. Šešėliai ir varvekliai tuo metu juda toliau – todėl ženklai padėti
 * ten, kur jie patruliuoja! Panaudotas ženklas 12 s ilsisi (blanksta).
 *
 * Ženklai dedami tik ant sniego (ne ant ledo ir tiltų), nekeičia žemėlapio,
 * todėl zonų įveikiamumas nesikeičia.
 */
G.disruptions.register({
  day: 12,
  id: 'ledo-kerai',
  name: 'Ledo kerai',
  description: 'Užlipus ant mėlyno Grinčo kerų ženklo, elfas užšąla ledo luite. Spausk Enter, kad išsilaužtum!',

  FREEZE: 3.5,       // kiek sekundžių užšąla
  HIT: 0.5,          // kiek sutrumpina vienas smūgis
  COOLDOWN: 12,
  SPOTS: {
    dirbtuves: [[5, 9], [13, 4]],
    miskas:    [[3, 5], [12, 9], [17, 9]],
    tiltai:    [[10, 2], [2, 9]],
    ola:       [[4, 5], [9, 11], [17, 6]],
  },

  runes: [],
  frozen: 0, hits: 0, crack: 0, warned: false,

  newGame() { this.warned = false; },

  levelStart(game, level) {
    this.frozen = 0;
    this.hits = 0;
    this.runes = (this.SPOTS[level.id] || [])
      .filter(([x, y]) => '.dg'.includes(game.api.tileAt(x, y)))
      .map(([x, y], i) => ({ x, y, cool: 0, seed: i * 2.3 }));
  },

  update(game, dt) {
    const p = game.player;
    if (this.crack > 0) this.crack = Math.max(0, this.crack - dt * 4);
    for (const r of this.runes) if (r.cool > 0) r.cool -= dt;
    if (this.frozen > 0) {
      this.frozen -= dt;
      if (this.frozen <= 0) this.thaw(game);
      return;
    }
    if (p.moving) return;
    for (const r of this.runes) {
      if (r.cool > 0 || p.x !== r.x || p.y !== r.y) continue;
      r.cool = this.COOLDOWN;
      this.frozen = this.FREEZE;
      this.hits = 0;
      G.audio.tone(1800, 0.5, { type: 'sine', slideTo: 600, vol: 0.08 });
      G.audio.noise(0.4, { filter: 'highpass', freq: 3500, vol: 0.2 });
      game.api.flash('170,220,255', 0.35);
      game.api.toast(this.warned ? 'Vėl užšalai! Daužyk ledą (Enter).' : 'Ledo kerai! Užšalai luite – spausk Enter, kad išsilaužtum.', '#bfe9ff', 'ice');
      this.warned = true;
      break;
    }
  },

  thaw(game) {
    this.frozen = 0;
    const p = game.player;
    game.api.burst(p.x, p.y, '#dff6ff', 20);
    G.audio.noise(0.35, { filter: 'bandpass', freq: 1600, vol: 0.3 });
    G.audio.sfx.crack();
  },

  // užšalęs elfas nei eina, nei sukasi
  modifyInput(game, mv) {
    if (this.frozen > 0) mv.block = true;
  },

  // kiekvienas paspaudimas įskelia ledą
  onAction(game) {
    if (this.frozen <= 0) return false;
    this.hits++;
    this.crack = 1;
    this.frozen -= this.HIT;
    game.api.shake(0.08);
    G.audio.tone(900 + this.hits * 80, 0.07, { type: 'triangle', vol: 0.1 });
    G.audio.noise(0.12, { filter: 'highpass', freq: 2500, vol: 0.15 });
    if (this.frozen <= 0) this.thaw(game);
    return true;
  },

  // ---------- Sąsaja: šerkšnas ekrano kraštuose ir įtrūkimai ----------
  drawScreen(game, ctx) {
    if (game.state !== 'play' || this.frozen <= 0) return;
    const W = game.W, H = game.H;
    const a = Math.min(1, (this.FREEZE - this.frozen) / 0.2 + 0.3, this.frozen / 0.3 + 0.2);
    const g = ctx.createRadialGradient(W / 2, H / 2, H * 0.2, W / 2, H / 2, H * 0.78);
    g.addColorStop(0, 'rgba(190,230,255,0)');
    g.addColorStop(0.7, `rgba(190,230,255,${0.35 * a})`);
    g.addColorStop(1, `rgba(225,245,255,${0.85 * a})`);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    // šerkšno kristalai kampuose
    ctx.strokeStyle = `rgba(255,255,255,${0.7 * a})`;
    ctx.lineWidth = 1.2;
    for (let i = 0; i < 26; i++) {
      const corner = i % 4, k = (i * 0.618) % 1;
      const cx = corner % 2 ? W - k * 120 : k * 120, cy = corner < 2 ? (i * 37) % 90 : H - (i * 37) % 90;
      const r = 6 + (i % 5) * 3;
      for (let j = 0; j < 3; j++) {
        const an = j * Math.PI / 3 + i;
        ctx.beginPath(); ctx.moveTo(cx - Math.cos(an) * r, cy - Math.sin(an) * r); ctx.lineTo(cx + Math.cos(an) * r, cy + Math.sin(an) * r); ctx.stroke();
      }
    }
    // įtrūkimai – tuo daugiau, kuo daugiau smūgių
    ctx.strokeStyle = `rgba(255,255,255,${0.55 + 0.4 * this.crack})`;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (let i = 0; i < Math.min(this.hits, 8); i++) {
      let x = W / 2 + Math.cos(i * 2.1) * 30, y = H / 2 + Math.sin(i * 2.1) * 20;
      ctx.moveTo(x, y);
      for (let j = 0; j < 4; j++) {
        x += Math.cos(i * 2.1 + j * 0.7) * 38; y += Math.sin(i * 2.1 + j * 0.9) * 30;
        ctx.lineTo(x, y);
      }
    }
    ctx.stroke();
    const ui = game.ui, w = 250, x = W / 2 - w / 2, y = ui.slot(30);
    ui.panel(x, y, w, 30, { r: 15, accent: '#8fdcff', border: 'rgba(143,220,255,0.6)' });
    ui.icon('ice', x + 18, y + 15, 9);
    ctx.font = `bold 12px ${ui.font}`;
    ctx.fillStyle = '#eaf8ff';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('Užšalai! Daužyk ledą', x + 34, y + 12);
    ui.keycap('Enter', x + w - 52, y + 12, 0.6 + 0.4 * Math.sin(game.time * 10));
    ui.rr(x + 34, y + 21, w - 46, 4, 2);
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    ctx.fill();
    ui.rr(x + 34, y + 21, (w - 46) * Math.max(0, this.frozen / this.FREEZE), 4, 2);
    ctx.fillStyle = '#8fdcff';
    ctx.fill();
    ctx.textBaseline = 'alphabetic';
  },

  minimap(game, ctx, x0, y0, s) {
    const dark = !!game.level.dark;
    for (const r of this.runes) {
      if (dark && !game.explored.has(r.y * game.COLS + r.x)) continue;
      ctx.fillStyle = r.cool > 0 ? 'rgba(120,170,220,0.5)' : '#5cc8ff';
      ctx.fillRect(x0 + r.x * s + 1, y0 + r.y * s + 1, s - 2, s - 2);
    }
  },

  // ---------- 2D (atsarginis) ----------
  drawRune(ctx, cx, cy, r, alpha, rot) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(rot);
    ctx.strokeStyle = `rgba(110,200,255,${alpha})`;
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.stroke();
    for (let i = 0; i < 6; i++) {
      const a = i * Math.PI / 3;
      ctx.beginPath();
      ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a) * r * 0.8, Math.sin(a) * r * 0.8);
      ctx.moveTo(Math.cos(a) * r * 0.45 + Math.cos(a + 0.6) * r * 0.2, Math.sin(a) * r * 0.45 + Math.sin(a + 0.6) * r * 0.2);
      ctx.lineTo(Math.cos(a) * r * 0.45, Math.sin(a) * r * 0.45);
      ctx.lineTo(Math.cos(a) * r * 0.45 + Math.cos(a - 0.6) * r * 0.2, Math.sin(a) * r * 0.45 + Math.sin(a - 0.6) * r * 0.2);
      ctx.stroke();
    }
    ctx.restore();
  },

  drawWorld(game, ctx) {
    const T = game.TILE;
    for (const r of this.runes) {
      const a = r.cool > 0 ? 0.25 : 0.6 + 0.35 * Math.sin(game.time * 3 + r.seed);
      this.drawRune(ctx, r.x * T + T / 2, r.y * T + T / 2, 12, a, game.time * 0.4 + r.seed);
    }
    if (this.frozen > 0) {
      const p = game.player;
      ctx.fillStyle = 'rgba(180,225,255,0.55)';
      ctx.strokeStyle = 'rgba(255,255,255,0.9)';
      ctx.lineWidth = 1.5;
      ctx.fillRect(p.x * T + 3, p.y * T - 6, T - 6, T + 2);
      ctx.strokeRect(p.x * T + 3, p.y * T - 6, T - 6, T + 2);
    }
  },

  // ---------- 3D ----------
  scene3d(game, R) {
    const THREE = R.THREE;
    if (this._key !== R.gridKey || this._arr !== this.runes) {
      this._key = R.gridKey;
      this._arr = this.runes;
      if (!R._runeTex) {
        const c = document.createElement('canvas');
        c.width = c.height = 128;
        const x = c.getContext('2d');
        x.shadowColor = '#7fd8ff'; x.shadowBlur = 10;
        this.drawRune(x, 64, 64, 50, 1, 0);
        x.lineWidth = 4;
        this.drawRune(x, 64, 64, 50, 0.9, Math.PI / 6);
        R._runeTex = new THREE.CanvasTexture(c);
      }
      this._objs = this.runes.map((r) => {
        const m = new THREE.Mesh(R.geo('runePlane', () => new THREE.PlaneGeometry(0.9, 0.9)),
          new THREE.MeshBasicMaterial({ map: R._runeTex, transparent: true, depthWrite: false, color: 0x2f9dff }));   // ne additive – kitaip ant balto sniego nematyti
        m.rotation.x = -Math.PI / 2;
        m.position.copy(R.tile(r.x, r.y, 0.02));
        const glow = R.glow(0x6fcfff, 0.9, 0.4);
        glow.position.copy(R.tile(r.x, r.y, 0.25));
        R.dyn.add(m, glow);
        return { r, m, glow };
      });
      // ledo luitas aplink elfą (kamera atsiduria jo viduje – vaizdas pamėlynuoja)
      const iceM = new THREE.MeshStandardMaterial({ color: 0xbfe8ff, transparent: true, opacity: 0.32, roughness: 0.1, metalness: 0.1, side: THREE.DoubleSide, depthWrite: false });
      this._block = new THREE.Mesh(R.geo('iceBlock', () => R.jitter(new THREE.BoxGeometry(0.8, 1.35, 0.8, 2, 3, 2), 0.06, 9)), iceM);
      const edges = new THREE.LineSegments(new THREE.EdgesGeometry(R.geo('iceBlock')), new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.6 }));
      this._block.add(edges);
      this._block.visible = false;
      R.dyn.add(this._block);
    }
    for (const o of this._objs) {
      const on = o.r.cool <= 0;
      o.m.rotation.z = game.time * 0.4 + o.r.seed;
      o.m.material.opacity = on ? 0.75 + 0.25 * Math.sin(game.time * 3 + o.r.seed) : 0.18;
      o.glow.material.opacity = on ? 0.35 + 0.15 * Math.sin(game.time * 3 + o.r.seed) : 0;
    }
    const fr = this.frozen > 0;
    this._block.visible = fr;
    if (fr) {
      const grow = Math.min(1, (this.FREEZE - this.frozen) / 0.25 + 0.2);
      this._block.position.set(R.playerPos.x, 0.67 * grow, R.playerPos.z);
      this._block.scale.set(1, grow, 1);
      this._block.rotation.y = Math.sin(this.hits * 1.7) * 0.05 + (this.crack * 0.04) * Math.sin(game.time * 60);
    }
  },
});
