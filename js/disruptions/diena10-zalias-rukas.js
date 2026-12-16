/*
 * GRINČO TRUKDIS #9 (gruodžio 10 d.) – ŽALIAS RŪKAS
 *
 * „Grinčas išleido savo žalią rūką.“
 * Kiekvienoje zonoje lėtai plaukioja Grinčo rūko debesys (jie praeina ir pro
 * sienas). Iš toli jie matyti kaip žalsvi kamuoliai, todėl galima jų išvengti
 * arba palaukti, kol praplauks. Patekus į rūką:
 *   – matyti tik pora langelių aplink, viskas nusidažo žaliai;
 *   – minižemėlapis „užsikemša“ (rodo tik triukšmą), todėl orientuotis
 *     tenka iš atminties;
 *   – kartais rūke sukikena Grinčas.
 * Rūkas nežeidžia ir nekeičia žemėlapio, todėl zonų įveikiamumas nesikeičia.
 */
G.disruptions.register({
  day: 10,
  id: 'zalias-rukas',
  name: 'Žalias rūkas',
  description: 'Grinčo rūko debesys plaukioja po zonas: rūke matyti tik pora langelių, o minižemėlapis neveikia.',

  RADIUS: 2.4,       // rūko debesies spindulys (langeliais)
  SPEED: 0.45,       // kiek langelių per sekundę plaukia debesis
  // debesų maršrutai (langelių centrai); keli debesys tame pačiame maršrute – su poslinkiu
  ROUTES: {
    dirbtuves: [{ path: [[3, 3], [6, 9], [12, 10], [13, 4]], n: 1 }],
    ezeras:    [{ path: [[4, 3], [15, 4], [15, 10], [4, 10]], n: 2 }],
    miskas:    [{ path: [[3, 3], [16, 3], [16, 9], [3, 9]], n: 1 }],
    tiltai:    [{ path: [[3, 2], [17, 2], [17, 11], [3, 11]], n: 2 }],
    ola:       [{ path: [[3, 2], [17, 4], [10, 11], [3, 8]], n: 1 }],
  },

  clouds: [],
  k: 0,              // kiek elfas rūke (0–1)
  warned: false,
  giggle: 0,

  newGame() { this.warned = false; },

  levelStart(game, level) {
    this.k = 0;
    this.clouds = [];
    for (const r of this.ROUTES[level.id] || []) {
      const len = this.routeLen(r.path);
      for (let i = 0; i < r.n; i++) this.clouds.push({ path: r.path, len, d: len * (0.35 + i / r.n), x: 0, y: 0, seed: i * 3.1 + r.path.length });
    }
    for (const c of this.clouds) this.place(c);
  },

  routeLen(path) {
    let L = 0;
    for (let i = 0; i < path.length; i++) {
      const a = path[i], b = path[(i + 1) % path.length];
      L += Math.hypot(b[0] - a[0], b[1] - a[1]);
    }
    return L;
  },

  place(c) {
    let d = ((c.d % c.len) + c.len) % c.len;
    for (let i = 0; i < c.path.length; i++) {
      const a = c.path[i], b = c.path[(i + 1) % c.path.length];
      const s = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (d <= s) { c.x = a[0] + (b[0] - a[0]) * d / s; c.y = a[1] + (b[1] - a[1]) * d / s; return; }
      d -= s;
    }
  },

  update(game, dt) {
    const p = game.player;
    const px = p.fx + (p.x - p.fx) * p.t, py = p.fy + (p.y - p.fy) * p.t;
    let want = 0;
    for (const c of this.clouds) {
      c.d += this.SPEED * dt;
      this.place(c);
      const dist = Math.hypot(c.x - px, c.y - py);
      want = Math.max(want, Math.min(1, Math.max(0, (this.RADIUS - dist) / 1.1)));
    }
    const was = this.k;
    this.k += (want - this.k) * Math.min(1, dt * 3);
    if (was < 0.5 && this.k >= 0.5) {
      G.audio.tone(140, 0.9, { type: 'sine', slideTo: 90, vol: 0.06 });
      if (!this.warned) {
        this.warned = true;
        game.api.toast('Žalias Grinčo rūkas! Nieko nematyti, o minižemėlapis neveikia.', '#9dff8a', 'smoke');
      }
    }
    // rūke kartais sukikena Grinčas
    if (this.k > 0.6) {
      this.giggle -= dt;
      if (this.giggle <= 0) {
        this.giggle = 4 + Math.random() * 4;
        [520, 610, 480, 560].forEach((f, i) => G.audio.tone(f, 0.09, { type: 'square', vol: 0.025, delay: i * 0.11 }));
      }
    } else this.giggle = 1.5;
  },

  // ---------- Sąsaja ----------
  drawScreen(game, ctx) {
    if (game.state !== 'play' || this.k <= 0.01) return;
    const W = game.W, H = game.H, k = this.k;
    const g = ctx.createRadialGradient(W / 2, H / 2, H * 0.1, W / 2, H / 2, H * 0.75);
    g.addColorStop(0, `rgba(70,140,60,${0.12 * k})`);
    g.addColorStop(1, `rgba(40,100,35,${0.6 * k})`);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    // lėtai slenkantys rūko kamuoliai
    for (let i = 0; i < 7; i++) {
      const x = (i * 131 + game.time * (12 + i * 3)) % (W + 200) - 100;
      const y = H * (0.25 + 0.5 * ((i * 0.37) % 1)) + Math.sin(game.time * 0.6 + i) * 14;
      const r = 90 + (i % 3) * 30;
      const gg = ctx.createRadialGradient(x, y, 0, x, y, r);
      gg.addColorStop(0, `rgba(110,190,90,${0.22 * k})`);
      gg.addColorStop(1, 'rgba(110,190,90,0)');
      ctx.fillStyle = gg;
      ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    }
    if (k < 0.5) return;
    const ui = game.ui, w = 226, x = W / 2 - w / 2, y = ui.slot(26);
    ui.panel(x, y, w, 26, { r: 13, accent: '#6fdc5a', border: 'rgba(111,220,90,0.45)' });
    ui.icon('smoke', x + 16, y + 13, 8);
    ctx.font = `bold 11.5px ${ui.font}`;
    ctx.fillStyle = '#dcffd2';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('Žalias rūkas – žemėlapis neveikia', x + 30, y + 13.5);
    ctx.textBaseline = 'alphabetic';
  },

  // minižemėlapis rūke rodo tik triukšmą (elfo rodyklė lieka)
  minimap(game, ctx, x0, y0, s) {
    const k = this.k;
    if (k < 0.35) return;
    const a = Math.min(1, (k - 0.35) / 0.3);
    const t = Math.floor(game.time * 12);
    for (let y = 0; y < game.ROWS; y++) for (let x = 0; x < game.COLS; x++) {
      const n = Math.sin(x * 12.9898 + y * 78.233 + t * 3.17) * 43758.5453;
      const v = n - Math.floor(n);
      ctx.fillStyle = `rgba(${40 + v * 60},${90 + v * 110},${40 + v * 50},${a})`;
      ctx.fillRect(x0 + x * s, y0 + y * s, s, s);
    }
    ctx.save();
    ctx.globalAlpha = a;
    ctx.font = `bold 11px ${game.ui.font}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(10,30,10,0.75)';
    game.ui.rr(x0 + game.COLS * s / 2 - 34, y0 + game.ROWS * s / 2 - 10, 68, 20, 8);
    ctx.fill();
    ctx.fillStyle = '#c8ffb8';
    ctx.fillText('RŪKAS', x0 + game.COLS * s / 2, y0 + game.ROWS * s / 2 + 0.5);
    ctx.restore();
  },

  // ---------- 2D (atsarginis) ----------
  drawWorld(game, ctx) {
    const T = game.TILE;
    for (const c of this.clouds) {
      const cx = (c.x + 0.5) * T, cy = (c.y + 0.5) * T, r = this.RADIUS * T;
      const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
      g.addColorStop(0, 'rgba(70,150,60,0.85)');
      g.addColorStop(0.6, 'rgba(70,150,60,0.55)');
      g.addColorStop(1, 'rgba(70,150,60,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
    }
  },

  // ---------- 3D ----------
  fog3d(game, R, fog) {
    const k = this.k;
    if (k <= 0.01) return;
    const green = R._rukasGreen || (R._rukasGreen = new R.THREE.Color(0x3d7a34));
    fog.color.lerp(green, k * (game.level.dark ? 0.7 : 0.9));
    fog.near = fog.near + (0.1 - fog.near) * k;
    fog.far = Math.min(fog.far, fog.far + (2.6 - fog.far) * k);
    if (k > 0.5 && !game.level.dark) R.hideSky = true;
  },

  scene3d(game, R) {
    const THREE = R.THREE;
    if (this._key !== R.gridKey || this._arr !== this.clouds) {
      this._key = R.gridKey;
      this._arr = this.clouds;
      this._objs = this.clouds.map((c) => {
        const g = new THREE.Group();
        const puffs = [];
        for (let i = 0; i < 9; i++) {
          const s = R.glow(i % 3 ? 0x5fae48 : 0x88d36a, 2.2 + (i % 4) * 0.5, 0.3);
          s.material.blending = THREE.NormalBlending;
          s.userData.o = [Math.cos(i * 2.4) * (0.4 + (i % 3) * 0.45), 0.4 + (i % 4) * 0.35, Math.sin(i * 2.4) * (0.4 + (i % 3) * 0.45)];
          g.add(s); puffs.push(s);
        }
        R.dyn.add(g);
        return { c, g, puffs };
      });
    }
    const inside = this.k;
    for (const o of this._objs) {
      o.g.position.set(o.c.x + 0.5, 0, o.c.y + 0.5);
      const near = Math.hypot(o.c.x + 0.5 - R.playerPos.x, o.c.y + 0.5 - R.playerPos.z);
      // iš arti debesies kamuoliai išnyksta – tada veikia pats rūkas (fog3d)
      const fade = Math.min(1, Math.max(0, (near - 1.2) / 1.6)) * (1 - inside * 0.8);
      o.puffs.forEach((s, i) => {
        const [ox, oy, oz] = s.userData.o;
        s.position.set(ox + Math.sin(game.time * 0.5 + i) * 0.25, oy + Math.sin(game.time * 0.8 + i * 1.7) * 0.12, oz + Math.cos(game.time * 0.4 + i) * 0.25);
        s.material.opacity = 0.5 * fade;
      });
    }
  },
});
