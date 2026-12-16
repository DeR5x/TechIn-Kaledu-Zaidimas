/*
 * GRINČO TRUKDIS #12 (gruodžio 13 d.) – SNIEGO SENIAI SARGAI
 *
 * „Grinčas pastatė sniego senius sargybai.“
 * Prie svarbių takų stovi sniego seniai su žaliais Grinčo šalikais. Jie
 * dairosi: žiūri į vieną pusę, paskui į kitą, o kartais užsimerkia. Kur
 * senis žiūri, ant sniego šviečia oranžinis matymo takas (iki 5 langelių,
 * sienos ir eglės jį užstoja).
 * Pastebėjęs elfą, senis sušunka („!“) ir po pusės sekundės sviedžia sniego
 * gniūžtę į tą vietą, kur elfą matė. Spėjai pasitraukti – prašovė!
 * Pataikė – ekraną aplimpa sniegas, elfas atstumiamas atgal ir praranda
 * 3 min. Sniego senio pro šalį neprabėgsi – jis užima visą langelį.
 *
 * Seniai stovi tik ten, kur zona lieka įveikiama: tools/check-levels.js
 * pritaiko transformRows ir laiko 'n' neperžengiamu langeliu.
 */
G.disruptions.register({
  day: 13,
  id: 'sniego-seniai',
  name: 'Sniego seniai sargai',
  description: 'Sniego seniai saugo takus: kur jie žiūri, šviečia takas. Pastebėtas elfas gauna sniego gniūžte.',

  solid: 'n',
  RANGE: 5,
  LOOK: 2.4,         // kiek sekundžių žiūri į vieną pusę
  NAP: 1.6,          // kiek sekundžių būna užsimerkęs (null)
  WINDUP: 0.55,      // „!“ prieš metimą
  FLY: 0.35,         // gniūžtės skrydis
  COOL: 2.5,
  PENALTY: 3,
  DIRS: { U: [0, -1], D: [0, 1], L: [-1, 0], R: [1, 0] },
  GUARDS: {
    dirbtuves: [{ x: 13, y: 2, seq: ['D', 'L', null] }],
    miskas:    [{ x: 14, y: 9, seq: ['U', 'R', null] }],
    tiltai:    [{ x: 2, y: 10, seq: ['U', null] }],
    ola:       [{ x: 14, y: 11, seq: ['L', 'L', null] }],
  },

  // Gryna funkcija lygių patikrai: sniego seniai užima savo langelius
  transformRows(rows, levelId) {
    const gs = this.GUARDS[levelId];
    if (!gs) return rows;
    const g = rows.map(r => [...r]);
    for (const s of gs) g[s.y][s.x] = 'n';
    return g.map(r => r.join(''));
  },

  guards: [],
  splat: 0, warned: false,

  newGame() { this.warned = false; },

  levelStart(game, level) {
    this.splat = 0;
    this.guards = (this.GUARDS[level.id] || []).map((s, i) => {
      game.api.setTile(s.x, s.y, 'n');
      return { x: s.x, y: s.y, seq: s.seq, i: 0, t: i * 0.9, cool: 1.5, wind: 0, ball: null, sight: [], yaw: 0, seen: null };
    });
    for (const g of this.guards) this.look(game, g);
  },

  dir(g) { return g.seq[g.i]; },

  // langeliai, kuriuos senis mato
  look(game, g) {
    g.sight = [];
    const d = this.dir(g);
    if (!d) return;
    const [dx, dy] = this.DIRS[d];
    for (let k = 1; k <= this.RANGE; k++) {
      const x = g.x + dx * k, y = g.y + dy * k;
      const t = game.api.tileAt(x, y);
      if (t === '#' || t === 'T' || game.api.isBlocked(t)) break;
      g.sight.push([x, y]);
    }
  },

  update(game, dt) {
    const p = game.player;
    if (this.splat > 0) this.splat = Math.max(0, this.splat - dt);
    for (const g of this.guards) {
      g.t += dt;
      if (g.cool > 0) g.cool -= dt;
      const dur = this.dir(g) ? this.LOOK : this.NAP;
      if (g.t >= dur && !g.wind) {
        g.t = 0;
        g.i = (g.i + 1) % g.seq.length;
        this.look(game, g);
      }
      // ar mato elfą?
      if (!g.wind && !g.ball && g.cool <= 0 && p.safe <= 0 && this.dir(g)) {
        const px = Math.round(p.fx + (p.x - p.fx) * p.t), py = Math.round(p.fy + (p.y - p.fy) * p.t);
        if (g.sight.some(([x, y]) => x === px && y === py)) {
          g.wind = this.WINDUP;
          g.seen = [px, py];
          G.audio.tone(330, 0.12, { type: 'square', vol: 0.07 });
          G.audio.tone(440, 0.16, { type: 'square', vol: 0.07, delay: 0.1 });
          if (!this.warned) {
            this.warned = true;
            game.api.toast('Sniego senis tave pamatė! Trauk iš jo matymo tako.', '#cfe9ff', 'alert');
          }
        }
      }
      if (g.wind > 0) {
        g.wind -= dt;
        if (g.wind <= 0) {
          g.wind = 0;
          g.ball = { t: 0, tx: g.seen[0], ty: g.seen[1] };
          G.audio.noise(0.2, { filter: 'highpass', freq: 1500, vol: 0.12 });
        }
      }
      if (g.ball) {
        g.ball.t += dt / this.FLY;
        if (g.ball.t >= 1) {
          const b = g.ball;
          g.ball = null;
          g.cool = this.COOL;
          game.api.burst(b.tx, b.ty, '#ffffff', 14);
          G.audio.noise(0.18, { filter: 'lowpass', freq: 700, vol: 0.3 });
          const qx = p.fx + (p.x - p.fx) * p.t, qy = p.fy + (p.y - p.fy) * p.t;
          if (p.safe <= 0 && Math.abs(qx - b.tx) < 0.6 && Math.abs(qy - b.ty) < 0.6) this.hit(game, g, b);
        }
      }
    }
  },

  hit(game, g, b) {
    this.splat = 2.2;
    game.api.shake(0.25);
    G.audio.tone(160, 0.25, { type: 'triangle', slideTo: 90, vol: 0.12 });
    if (game.level.clock) game.api.addPenalty(this.PENALTY, 'Sniego gniūžtė');
    else game.api.toast('Pliaukšt! Sniego gniūžtė tiesiai į kepurę.', '#cfe9ff', 'snow');
    // atstumia toliau nuo senio
    const dx = Math.sign(b.tx - g.x), dy = Math.sign(b.ty - g.y);
    game.api.nudge(Math.abs(dx) >= Math.abs(dy) ? dx : 0, Math.abs(dx) >= Math.abs(dy) ? 0 : dy);
    game.player.safe = Math.max(game.player.safe, 1.2);
  },

  // ---------- Sąsaja: sniegas ant „akinių“ ----------
  drawScreen(game, ctx) {
    if (game.state !== 'play') return;
    if (this.splat > 0) {
      const a = Math.min(1, this.splat / 0.8);
      ctx.fillStyle = `rgba(250,252,255,${0.9 * a})`;
      const blobs = [[0.3, 0.4, 70], [0.55, 0.3, 55], [0.45, 0.6, 80], [0.7, 0.55, 50], [0.2, 0.7, 45], [0.8, 0.25, 40]];
      for (const [bx, by, r] of blobs) {
        const cx = bx * game.W, cy = by * game.H + (2.2 - this.splat) * 18;
        ctx.beginPath();
        for (let i = 0; i <= 12; i++) {
          const an = i / 12 * Math.PI * 2, rr = r * (0.75 + 0.25 * Math.sin(an * 3 + bx * 10));
          if (i === 0) ctx.moveTo(cx + Math.cos(an) * rr, cy + Math.sin(an) * rr); else ctx.lineTo(cx + Math.cos(an) * rr, cy + Math.sin(an) * rr);
        }
        ctx.fill();
      }
    }
    // „!“ – jei kuris nors senis tave pastebėjo
    const spot = this.guards.find(g => g.wind > 0);
    if (spot) {
      const ui = game.ui, w = 190, x = game.W / 2 - w / 2, y = ui.slot(26);
      ui.panel(x, y, w, 26, { r: 13, accent: '#ff6b6b', border: 'rgba(255,107,107,0.6)' });
      ui.icon('alert', x + 16, y + 13, 8);
      ctx.font = `bold 12px ${ui.font}`;
      ctx.fillStyle = '#ffe3e3';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText('Sniego senis tave mato!', x + 30, y + 13.5);
      ctx.textBaseline = 'alphabetic';
    }
  },

  minimap(game, ctx, x0, y0, s) {
    const dark = !!game.level.dark;
    for (const g of this.guards) {
      if (dark && !game.explored.has(g.y * game.COLS + g.x)) continue;
      ctx.fillStyle = 'rgba(255,170,60,0.35)';
      for (const [x, y] of g.sight) ctx.fillRect(x0 + x * s, y0 + y * s, s, s);
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(x0 + (g.x + 0.5) * s, y0 + (g.y + 0.5) * s, s * 0.5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = g.wind > 0 ? '#ff4a5a' : '#2e8b3e';
      ctx.fillRect(x0 + g.x * s + 1, y0 + (g.y + 0.5) * s, s - 2, 1.5);
    }
  },

  // ---------- 2D (atsarginis) ----------
  drawTile(game, ctx, x, y, t) {
    if (t !== 'n') return;
    const T = game.TILE, cx = x * T + T / 2, by = y * T + T - 3;
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#b8c8dc';
    for (const [oy, r] of [[-7, 9], [-18, 7], [-27, 5]]) { ctx.beginPath(); ctx.arc(cx, by + oy, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); }
    ctx.fillStyle = '#2e8b3e';
    ctx.fillRect(cx - 6, by - 23, 12, 3);
    ctx.fillStyle = '#202020';
    ctx.fillRect(cx - 5, by - 37, 10, 6);
    ctx.fillRect(cx - 7, by - 32, 14, 2);
  },

  drawWorld(game, ctx) {
    const T = game.TILE;
    for (const g of this.guards) {
      ctx.fillStyle = g.wind > 0 ? 'rgba(255,80,80,0.3)' : 'rgba(255,170,60,0.25)';
      for (const [x, y] of g.sight) ctx.fillRect(x * T + 2, y * T + 2, T - 4, T - 4);
      if (g.wind > 0) {
        ctx.fillStyle = '#ff4a5a';
        ctx.font = 'bold 16px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('!', g.x * T + T / 2, g.y * T - 14);
      }
      if (g.ball) {
        const k = g.ball.t;
        const bx = (g.x + (g.ball.tx - g.x) * k) * T + T / 2, by = (g.y + (g.ball.ty - g.y) * k) * T + T / 2 - Math.sin(k * Math.PI) * 14;
        ctx.fillStyle = '#fff';
        ctx.beginPath(); ctx.arc(bx, by, 4, 0, Math.PI * 2); ctx.fill();
      }
    }
  },

  // ---------- 3D ----------
  tile3d(game, R, x, y, t) {
    if (t !== 'n') return null;
    const THREE = R.THREE, self = this;
    const root = new THREE.Group();
    const snow = R.mat(0xf6f9ff, { rough: 0.95 });
    const sizes = [[0.42, 0.38], [0.31, 0.98], [0.23, 1.44]];
    sizes.forEach(([r, h], i) => {
      const b = R.mesh(R.geo('snowball' + i, () => R.jitter(new THREE.SphereGeometry(r, 14, 10), 0.03, i + 2)), snow);
      b.position.y = h;
      root.add(b);
    });
    const coal = R.mat(0x1a1a1e, { rough: 0.6 });
    for (let i = 0; i < 3; i++) {
      const c = R.mesh(R.geo('snowBtn', () => new THREE.SphereGeometry(0.035, 6, 5)), coal, false);
      c.position.set(0, 0.86 + i * 0.13, 0.3 - Math.abs(i - 1) * 0.02);
      root.add(c);
    }
    // žalias Grinčo šalikas
    const scarf = R.mesh(R.geo('snowScarf', () => new THREE.TorusGeometry(0.21, 0.06, 8, 18)), R.mat(0x2e8b3e));
    scarf.rotation.x = Math.PI / 2;
    scarf.position.y = 1.24;
    const tail = R.mesh(R.geo('snowScarfTail', () => new THREE.BoxGeometry(0.1, 0.32, 0.04)), R.mat(0x2e8b3e));
    tail.position.set(0.12, 1.1, 0.2);
    tail.rotation.z = 0.25;
    root.add(scarf, tail);
    // šakų rankos
    const wood = R.mat(0x5a3a22);
    for (const side of [-1, 1]) {
      const arm = R.mesh(R.geo('snowArm', () => new THREE.CylinderGeometry(0.018, 0.025, 0.6, 5)), wood);
      arm.position.set(side * 0.48, 1.08, 0);
      arm.rotation.z = side * -1.0;
      root.add(arm);
    }
    // galva sukasi: akys, morka, cilindras
    const head = new THREE.Group();
    head.position.y = 1.44;
    const eyes = [];
    for (const side of [-1, 1]) {
      const e = R.mesh(R.geo('snowEye', () => new THREE.SphereGeometry(0.035, 8, 6)), R.mat(0x111111), false);
      e.position.set(side * 0.08, 0.06, 0.2);
      const glow = R.mesh(R.geo('snowEyeGlow', () => new THREE.SphereGeometry(0.02, 6, 4)), R.mat(0xff7a2a, { basic: true }), false);
      glow.position.set(side * 0.08, 0.06, 0.225);
      head.add(e, glow);
      eyes.push(e, glow);
    }
    const lid = R.mesh(R.geo('snowLid', () => new THREE.BoxGeometry(0.24, 0.03, 0.04)), R.mat(0x111111), false);
    lid.position.set(0, 0.06, 0.22);
    const nose = R.mesh(R.geo('snowNose', () => new THREE.ConeGeometry(0.04, 0.2, 8)), R.mat(0xff7a1a, { rough: 0.6 }));
    nose.rotation.x = Math.PI / 2;
    nose.position.set(0, 0, 0.3);
    const hat = R.mesh(R.geo('snowHat', () => new THREE.CylinderGeometry(0.14, 0.14, 0.24, 14)), R.mat(0x1f2420));
    hat.position.y = 0.32;
    const brim = R.mesh(R.geo('snowBrim', () => new THREE.CylinderGeometry(0.24, 0.24, 0.03, 16)), R.mat(0x1f2420));
    brim.position.y = 0.2;
    const band = R.mesh(R.geo('snowBand', () => new THREE.CylinderGeometry(0.145, 0.145, 0.05, 14)), R.mat(0x3a9a3a));
    band.position.y = 0.25;
    head.add(lid, nose, hat, brim, band);
    root.add(head);
    const alarm = R.textSprite('!', '#ff4a5a', 0.45);
    alarm.position.y = 2.15;
    root.add(alarm);
    let yaw = 0;
    root.userData.anim = (tm) => {
      const g = self.guards.find(q => q.x === x && q.y === y);
      if (!g) return;
      const d = self.dir(g);
      const want = d ? Math.atan2(self.DIRS[d][0], self.DIRS[d][1]) : yaw;
      let df = want - yaw;
      while (df > Math.PI) df -= Math.PI * 2;
      while (df < -Math.PI) df += Math.PI * 2;
      yaw += df * 0.12;
      head.rotation.y = yaw;
      root.rotation.z = g.wind > 0 ? Math.sin(tm * 40) * 0.03 : 0;
      eyes.forEach(e => { e.visible = !!d; });
      lid.visible = !d;
      alarm.visible = g.wind > 0;
      alarm.position.y = 2.15 + Math.sin(tm * 12) * 0.05;
    };
    return root;
  },

  scene3d(game, R) {
    const THREE = R.THREE;
    if (this._key !== R.gridKey || this._arr !== this.guards) {
      this._key = R.gridKey;
      this._arr = this.guards;
      // matymo takas: po vieną švytinčią plokštelę kiekvienam galimam langeliui
      this._paths = this.guards.map(() => {
        const tiles = [];
        for (let i = 0; i < this.RANGE; i++) {
          const m = new THREE.Mesh(R.geo('sightTile', () => new THREE.PlaneGeometry(0.86, 0.86)),
            new THREE.MeshBasicMaterial({ color: 0xff9a2a, transparent: true, opacity: 0.3, depthWrite: false }));
          m.rotation.x = -Math.PI / 2;
          R.dyn.add(m);
          tiles.push(m);
        }
        return tiles;
      });
      this._balls = this.guards.map(() => {
        const b = R.mesh(R.geo('snowBall', () => new THREE.SphereGeometry(0.11, 10, 8)), R.mat(0xffffff));
        R.dyn.add(b);
        return b;
      });
    }
    this.guards.forEach((g, gi) => {
      const tiles = this._paths[gi];
      tiles.forEach((m, i) => {
        const s = g.sight[i];
        m.visible = !!s;
        if (!s) return;
        m.position.copy(R.tile(s[0], s[1], 0.018 + i * 0.0005));
        m.material.color.setHex(g.wind > 0 ? 0xff3a3a : 0xff9a2a);
        m.material.opacity = (g.wind > 0 ? 0.45 : 0.28) * (1 - i / (this.RANGE + 2)) + 0.05 * Math.sin(game.time * 4 - i);
      });
      const b = this._balls[gi];
      b.visible = !!g.ball;
      if (g.ball) {
        const k = g.ball.t;
        const from = R.tile(g.x, g.y, 1.1), to = R.tile(g.ball.tx, g.ball.ty, 0.8);
        b.position.set(from.x + (to.x - from.x) * k, from.y + (to.y - from.y) * k + Math.sin(k * Math.PI) * 0.5, from.z + (to.z - from.z) * k);
      }
    });
  },
});
