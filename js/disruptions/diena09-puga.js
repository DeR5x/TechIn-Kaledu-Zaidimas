/*
 * GRINČO TRUKDIS #8 (gruodžio 9 d.) – PŪGA
 *
 * „Grinčas pripūtė pūgą.“
 * Lauko zonose kas 16–24 s užeina pūga. Pirma pasigirsta tolimas kaukimas ir
 * ekrano viršuje parodoma, iš kur pučia (2 s įspėjimas). Tada 4 sekundes:
 *   – viskas pabąla, matyti tik kelis langelius aplink;
 *   – vėjas kas ~0,9 s pastumia elfą vienu langeliu pavėjui;
 *   – prieš vėją žingsniai lėtesni, pavėjui – greitesni.
 * Užuovėja: jei iš tos pusės, iš kurios pučia, yra siena, eglė ar trobelė,
 * vėjas elfo nepajudina. Pusnyje įklimpęs elfas irgi stovi vietoje.
 *
 * Saugumas: vėjas stumia tik nuo paprasto sniego ant paprasto sniego
 * (game.api.nudge) – niekada ant ledo, tiltų, plono ledo ar į vandenį, todėl
 * zonų įveikiamumas nesikeičia. Oloje pūgos nėra – ten po žeme.
 */
G.disruptions.register({
  day: 9,
  id: 'puga',
  name: 'Pūga',
  description: 'Grinčas pripūtė pūgą: viskas pabąla, o vėjas stumia elfą. Slėpkis už sienų ir eglių!',

  ZONES: ['dirbtuves', 'ezeras', 'miskas', 'tiltai'],
  FIRST: 10, MIN_GAP: 16, MAX_GAP: 24,
  WARN: 2.0, BLOW: 4.0, PUSH_EVERY: 0.9,
  // iš kur pučia → į kurią pusę stumia
  WINDS: [
    { from: 'šiaurės', dx: 0, dy: 1 },
    { from: 'pietų', dx: 0, dy: -1 },
    { from: 'rytų', dx: -1, dy: 0 },
    { from: 'vakarų', dx: 1, dy: 0 },
  ],

  phase: 'idle',     // idle | warn | blow
  t: 0, timer: 0, pushT: 0, wind: null, k: 0, warned: false, sheltered: false,

  newGame() { this.warned = false; },

  levelStart(game, level) {
    this.active = this.ZONES.includes(level.id);
    this.phase = 'idle';
    this.timer = this.FIRST;
    this.k = 0;
  },

  isShelter(game, x, y) {
    const t = game.api.tileAt(x, y);
    return t === '#' || t === 'T' || t === 'S' || game.api.isBlocked(t);
  },

  update(game, dt) {
    // baltumas sklandžiai didėja ir mažėja
    const want = this.phase === 'blow' ? 1 : this.phase === 'warn' ? 0.25 * (this.t / this.WARN) : 0;
    this.k += (want - this.k) * Math.min(1, dt * 2.5);
    if (!this.active) return;
    const p = game.player;
    if (this.phase === 'idle') {
      this.timer -= dt;
      if (this.timer <= 0) {
        this.phase = 'warn';
        this.t = 0;
        this.wind = this.WINDS[Math.floor(Math.random() * this.WINDS.length)];
        G.audio.tone(180, 1.8, { type: 'sine', slideTo: 320, vol: 0.05 });
        G.audio.noise(2.0, { filter: 'bandpass', freq: 500, vol: 0.12 });
        if (!this.warned) {
          this.warned = true;
          game.api.toast('Artėja Grinčo pūga! Vėjas stums elfą – slėpkis už sienų ir eglių.', '#cfe9ff');
        }
      }
      return;
    }
    this.t += dt;
    if (this.phase === 'warn' && this.t >= this.WARN) {
      this.phase = 'blow';
      this.t = 0;
      this.pushT = 0.35;
      G.audio.noise(this.BLOW + 0.4, { filter: 'lowpass', freq: 900, vol: 0.4 });
      G.audio.tone(520, this.BLOW, { type: 'sine', slideTo: 760, vol: 0.035 });
      return;
    }
    if (this.phase === 'blow') {
      const w = this.wind;
      this.sheltered = this.isShelter(game, p.x - w.dx, p.y - w.dy) || game.api.tileAt(p.x, p.y) === 'd';
      this.pushT -= dt;
      if (this.pushT <= 0) {
        this.pushT = this.PUSH_EVERY;
        if (!this.sheltered && game.api.nudge(w.dx, w.dy)) {
          game.api.shake(0.12);
          G.audio.noise(0.3, { filter: 'highpass', freq: 1800, vol: 0.12 });
        }
      }
      if (this.t >= this.BLOW) {
        this.phase = 'idle';
        this.timer = this.MIN_GAP + Math.random() * (this.MAX_GAP - this.MIN_GAP);
      }
    }
  },

  // prieš vėją eiti sunkiau, pavėjui – lengviau
  stepTime(game, step) {
    if (this.phase !== 'blow' || step.slide) return;
    const w = this.wind, dx = step.toX - step.fromX, dy = step.toY - step.fromY;
    const dot = dx * w.dx + dy * w.dy;
    if (dot < 0) step.mul *= 1.6;
    else if (dot > 0) step.mul *= 0.8;
  },

  // vėjo kryptis elfo atžvilgiu: [į dešinę, į priekį]
  relWind(game) {
    const w = this.wind, p = game.player;
    const f = game.api.is3d() && p.face ? p.face : { dx: 0, dy: -1 };
    return [w.dx * -f.dy + w.dy * f.dx, w.dx * f.dx + w.dy * f.dy];
  },

  // ---------- Sąsaja ----------
  drawScreen(game, ctx) {
    if (game.state !== 'play') return;
    const W = game.W, H = game.H;
    if (this.k > 0.01 && this.wind) {
      // balta migla su švelnia vinjete
      const g = ctx.createRadialGradient(W / 2, H / 2, H * 0.15, W / 2, H / 2, H * 0.8);
      g.addColorStop(0, `rgba(235,242,252,${0.18 * this.k})`);
      g.addColorStop(1, `rgba(235,242,252,${0.75 * this.k})`);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);
      // snaigių brūkšniai, lekiantys vėjo kryptimi
      const [rx, rf] = game.api.is3d() ? this.relWind(game) : [this.wind.dx, this.wind.dy];
      const fwd = game.api.is3d() ? rf : 0;
      ctx.strokeStyle = `rgba(255,255,255,${0.75 * this.k})`;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      for (let i = 0; i < 90; i++) {
        const seed = i * 97.13;
        const sp = 0.6 + (i % 5) * 0.15;
        let x = ((seed * 7.7 + game.time * 520 * sp * rx) % W + W) % W;
        let y = ((seed * 3.3 + game.time * 120 * sp + (game.api.is3d() ? 0 : game.time * 520 * sp * this.wind.dy)) % H + H) % H;
        // vėjas į veidą – snaigės lekia nuo centro į kraštus
        if (fwd < -0.5) {
          const a = seed, r = ((game.time * 260 * sp + seed * 13) % (W * 0.6));
          x = W / 2 + Math.cos(a) * r; y = H / 2 + Math.sin(a) * r * 0.75;
          ctx.moveTo(x, y); ctx.lineTo(x - Math.cos(a) * 10, y - Math.sin(a) * 8);
          continue;
        }
        const lx = (game.api.is3d() ? rx : this.wind.dx) * 14, ly = 4 + (game.api.is3d() ? 0 : this.wind.dy * 14);
        ctx.moveTo(x, y); ctx.lineTo(x - lx, y - ly);
      }
      ctx.stroke();
    }
    if (this.phase === 'idle' || !this.wind) return;
    // būsenos juosta: iš kur pučia, kiek liko, ar užuovėjoje
    const ui = game.ui, w = 236, x = W / 2 - w / 2, y = ui.slot(30);
    const blow = this.phase === 'blow';
    const safe = blow && this.sheltered;
    ui.panel(x, y, w, 30, { r: 15, accent: safe ? '#5ee38f' : '#8fdcff', border: 'rgba(143,220,255,0.5)' });
    ui.icon('snow', x + 18, y + 15, 9);
    ctx.font = `bold 12px ${ui.font}`;
    ctx.fillStyle = '#eaf6ff';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(blow ? (safe ? 'Užuovėja – vėjas nepajudina' : `Pūga iš ${this.wind.from}!`) : `Artėja pūga iš ${this.wind.from}`, x + 34, y + 12);
    // rodyklė: kur stums (elfo atžvilgiu pirmuoju asmeniu)
    const [rx, rf] = game.api.is3d() ? this.relWind(game) : [this.wind.dx, -this.wind.dy];
    const ax = x + w - 18, ay = y + 13, ang = Math.atan2(rx, rf);
    ctx.save();
    ctx.translate(ax, ay); ctx.rotate(ang);
    ctx.fillStyle = safe ? '#5ee38f' : '#8fdcff';
    ctx.beginPath(); ctx.moveTo(0, -8); ctx.lineTo(6, 2); ctx.lineTo(2, 2); ctx.lineTo(2, 8); ctx.lineTo(-2, 8); ctx.lineTo(-2, 2); ctx.lineTo(-6, 2); ctx.closePath(); ctx.fill();
    ctx.restore();
    const left = blow ? 1 - this.t / this.BLOW : this.t / this.WARN;
    ui.rr(x + 34, y + 21, w - 66, 4, 2);
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    ctx.fill();
    ui.rr(x + 34, y + 21, (w - 66) * Math.max(0, Math.min(1, left)), 4, 2);
    ctx.fillStyle = blow ? '#8fdcff' : 'rgba(143,220,255,0.5)';
    ctx.fill();
    ctx.textBaseline = 'alphabetic';
  },

  // ---------- 2D (atsarginis): pusnys žemėlapyje nusidažo baltai ----------
  drawWorld(game, ctx) {
    if (this.k <= 0.01) return;
    ctx.fillStyle = `rgba(240,246,255,${0.35 * this.k})`;
    ctx.fillRect(0, 0, game.W, game.H);
  },

  // ---------- 3D ----------
  fog3d(game, R, fog) {
    if (this.k <= 0.01) return;
    const k = this.k, white = R._pugaWhite || (R._pugaWhite = new R.THREE.Color(0xdfe8f4));
    fog.color.lerp(white, game.level.dark ? 0.55 * k : k);
    fog.near = fog.near + (0.2 - fog.near) * k;
    fog.far = Math.min(fog.far, fog.far + (4.5 - fog.far) * k);
    if (k > 0.55 && !game.level.dark) R.hideSky = true;
  },

  scene3d(game, R, dt) {
    const THREE = R.THREE, N = 420;
    if (this._key !== R.gridKey) {
      this._key = R.gridKey;
      const pos = new Float32Array(N * 6);
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      this._lines = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false }));
      this._lines.frustumCulled = false;
      this._flakes = [];
      for (let i = 0; i < N; i++) this._flakes.push({ x: (Math.random() - 0.5) * 16, y: Math.random() * 3, z: (Math.random() - 0.5) * 16, s: 0.7 + Math.random() * 0.6 });
      R.dyn.add(this._lines);
    }
    const vis = this.k > 0.02 && this.wind;
    this._lines.visible = !!vis;
    if (!vis) return;
    this._lines.material.opacity = 0.8 * this.k;
    const w = this.wind, sp = 9, a = this._lines.geometry.attributes.position.array;
    const cx = R.playerPos.x, cz = R.playerPos.z;
    this._flakes.forEach((f, i) => {
      f.x += w.dx * sp * f.s * dt;
      f.z += w.dy * sp * f.s * dt;
      f.y -= 0.6 * dt;
      if (f.x > 8) f.x -= 16; if (f.x < -8) f.x += 16;
      if (f.z > 8) f.z -= 16; if (f.z < -8) f.z += 16;
      if (f.y < 0) f.y += 3;
      const x = cx + f.x, z = cz + f.z;
      a[i * 6] = x; a[i * 6 + 1] = f.y; a[i * 6 + 2] = z;
      a[i * 6 + 3] = x - w.dx * 0.45 * f.s; a[i * 6 + 4] = f.y + 0.03; a[i * 6 + 5] = z - w.dy * 0.45 * f.s;
    });
    this._lines.geometry.attributes.position.needsUpdate = true;
  },
});
