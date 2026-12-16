/*
 * GRINČO TRUKDIS #5 (gruodžio 6 d.) – UŽRAKINTI VARTAI
 *
 * „Grinčas paslėpė tris rakto dalis.“
 * Kiekvienoje zonoje su vartais (dirbtuvės, ežeras, miškas, tiltai) Grinčas
 * užkabino savo spyną. Vartai atsidaro tik surinkus visas tris rakto dalis:
 * galvutę, liemenį ir barzdelę. Kai surenkamos visos trys, raktas sudedamas
 * ir spyna nukrenta.
 *
 * Rakto dalys padėtos tik ant langelių, per kuriuos eina įrodytas zonos
 * sprendimas (tools/check-levels.js), todėl zonas vis dar įmanoma įveikti.
 * Ant ledo dalį paimi ir praslysdamas, ant tiltų – pereidamas.
 * Surinktos dalys lieka ir įkritus ar pagavus šešėliui (kaip šukės).
 */
G.disruptions.register({
  day: 6,
  id: 'uzrakinti-vartai',
  name: 'Užrakinti vartai',
  description: 'Grinčas paslėpė tris rakto dalis: vartai atsidaro tik surinkus visas tris.',

  PARTS: ['galvutė', 'liemuo', 'barzdelė'],
  spots: {
    dirbtuves: [[2, 8], [6, 7], [17, 9]],
    ezeras:    [[10, 2], [2, 9], [14, 11]],
    miskas:    [[6, 12], [12, 11], [16, 1]],
    tiltai:    [[4, 8], [13, 1], [12, 7]],
  },

  levelId: null,
  keys: [],          // { x, y, part, got }
  warned: false,
  assembled: 0,      // animacijos laikmatis, kai raktas sudedamas

  newGame() { this.levelId = null; this.keys = []; this.warned = false; },

  levelStart(game, level) {
    if (level.id === this.levelId) return;   // prisikėlus surinktos dalys lieka
    this.levelId = level.id;
    this.assembled = 0;
    this.keys = (this.spots[level.id] || []).map(([x, y], i) => ({ x, y, part: i, got: false, spin: i * 2 }));
    if (this.keys.length) {
      game.api.toast(this.warned ? 'Šioje zonoje – vėl trys rakto dalys.' : 'Grinčas užrakino vartus! Surink 3 rakto dalis.', '#ffd27a');
      this.warned = true;
    }
  },

  count() { return this.keys.filter(k => k.got).length; },

  lockReason() {
    if (!this.keys.length) return null;
    const n = this.count();
    return n < this.keys.length ? `Vartai užrakinti Grinčo spyna – rakto dalių ${n}/${this.keys.length}.` : null;
  },

  update(game, dt) {
    const p = game.player;
    if (this.assembled > 0) this.assembled = Math.max(0, this.assembled - dt);
    for (const k of this.keys) {
      if (k.got || p.x !== k.x || p.y !== k.y) continue;
      k.got = true;
      const n = this.count();
      game.api.burst(k.x, k.y, '#ffd24a', 18);
      [880, 1175, 1568].forEach((f, i) => G.audio.tone(f, 0.25, { type: 'triangle', vol: 0.14, delay: i * 0.06 }));
      if (n < this.keys.length) {
        game.api.toast(`Rakto dalis „${this.PARTS[k.part]}“ – ${n}/${this.keys.length}`, '#ffd27a');
      } else {
        this.assembled = 2;
        game.api.flash('255,230,150', 0.35);
        G.audio.sfx.open();
        const shardsDone = game.level.theme === 'hub' ? game.talkedToSanta : game.levelShards >= game.levelShardTotal;
        game.api.toast(shardsDone ? 'Raktas sudėtas! Grinčo spyna nukrito – vartai atviri.' : 'Raktas sudėtas! Dar surink šios zonos šukes.', '#a8ffb0');
      }
    }
  },

  // ---------- Sąsaja: rakto lizdai po šukių juosta ----------
  drawScreen(game, ctx) {
    if (game.state !== 'play' || !this.keys.length) return;
    const ui = game.ui, n = this.count();
    const w = 118, x = game.W / 2 - w / 2, y = ui.slot(24);
    const done = n >= this.keys.length;
    ui.panel(x, y, w, 24, { r: 12, shadow: 8, border: done ? 'rgba(94,227,143,0.6)' : 'rgba(242,201,76,0.35)' });
    for (let i = 0; i < this.keys.length; i++) this.drawKeyIcon(ctx, x + 20 + i * 22, y + 12, this.keys[i].got, i);
    ctx.font = `bold 11px ${ui.font}`;
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = done ? ui.colors.green : ui.colors.sub;
    ctx.fillText(`${n}/${this.keys.length}`, x + w - 10, y + 12.5);
    ctx.textBaseline = 'alphabetic';
    if (this.assembled > 0) {
      const a = Math.min(1, this.assembled);
      ctx.fillStyle = `rgba(255,224,138,${0.25 * a})`;
      ui.rr(x - 3, y - 3, w + 6, 30, 15);
      ctx.fill();
    }
  },

  drawKeyIcon(ctx, cx, cy, got, part) {
    ctx.save();
    ctx.strokeStyle = got ? '#f2c94c' : 'rgba(255,255,255,0.3)';
    ctx.fillStyle = got ? '#f2c94c' : 'transparent';
    ctx.lineWidth = 2;
    if (part === 0) { ctx.beginPath(); ctx.arc(cx, cy, 5, 0, Math.PI * 2); ctx.stroke(); }
    else if (part === 1) { ctx.beginPath(); ctx.moveTo(cx - 7, cy); ctx.lineTo(cx + 7, cy); ctx.stroke(); }
    else { ctx.beginPath(); ctx.moveTo(cx - 5, cy - 3); ctx.lineTo(cx + 3, cy - 3); ctx.moveTo(cx - 3, cy - 3); ctx.lineTo(cx - 3, cy + 4); ctx.moveTo(cx + 2, cy - 3); ctx.lineTo(cx + 2, cy + 2); ctx.stroke(); }
    ctx.restore();
  },

  minimap(game, ctx, x0, y0, s) {
    const dark = !!game.level.dark;
    for (const k of this.keys) {
      if (k.got) continue;
      if (dark && !game.explored.has(k.y * game.COLS + k.x)) continue;
      ctx.fillStyle = Math.floor(game.time * 3) % 2 ? '#ffb000' : '#fff0b0';
      ctx.beginPath();
      ctx.arc(x0 + (k.x + 0.5) * s, y0 + (k.y + 0.5) * s, s * 0.45, 0, Math.PI * 2);
      ctx.fill();
    }
  },

  // ---------- 2D (atsarginis) ----------
  drawWorld(game, ctx) {
    const T = game.TILE;
    for (const k of this.keys) {
      if (k.got) continue;
      const cx = k.x * T + T / 2, cy = k.y * T + T / 2 + Math.sin(game.time * 3 + k.part) * 2;
      const g = ctx.createRadialGradient(cx, cy, 1, cx, cy, 14);
      g.addColorStop(0, 'rgba(255,220,120,0.8)');
      g.addColorStop(1, 'rgba(255,200,80,0)');
      ctx.fillStyle = g;
      ctx.fillRect(cx - 14, cy - 14, 28, 28);
      this.drawKeyIcon(ctx, cx, cy, true, k.part);
    }
  },

  // ---------- 3D: auksinės rakto dalys ir Grinčo spyna ant vartų ----------
  makePart(R, part) {
    const THREE = R.THREE;
    const gold = R.mat(0xf2c94c, { metal: 0.85, rough: 0.25, emissive: 0x6a4a00, ei: 0.6 });
    const g = new THREE.Group();
    if (part === 0) {
      const ring = R.mesh(R.geo('keybow', () => new THREE.TorusGeometry(0.13, 0.04, 10, 22)), gold);
      const gem = R.mesh(R.geo('keygem', () => new THREE.OctahedronGeometry(0.05, 0)), R.mat(0x3cff7a, { emissive: 0x1a8a3a, ei: 0.8 }));
      g.add(ring, gem);
    } else if (part === 1) {
      const shaft = R.mesh(R.geo('keyshaft', () => new THREE.CylinderGeometry(0.03, 0.03, 0.38, 10)), gold);
      shaft.rotation.z = Math.PI / 2;
      const collar = R.mesh(R.geo('keycollar', () => new THREE.TorusGeometry(0.045, 0.015, 6, 12)), gold);
      collar.rotation.y = Math.PI / 2;
      collar.position.x = -0.1;
      g.add(shaft, collar);
    } else {
      const bar = R.mesh(R.geo('keybit', () => new THREE.BoxGeometry(0.18, 0.05, 0.05)), gold);
      const t1 = R.mesh(R.geo('keytooth1', () => new THREE.BoxGeometry(0.04, 0.12, 0.05)), gold);
      const t2 = R.mesh(R.geo('keytooth2', () => new THREE.BoxGeometry(0.04, 0.08, 0.05)), gold);
      t1.position.set(-0.05, -0.07, 0);
      t2.position.set(0.05, -0.05, 0);
      g.add(bar, t1, t2);
    }
    return g;
  },

  scene3d(game, R) {
    const THREE = R.THREE;
    if (this._key !== R.gridKey || this._arr !== this.keys) {
      this._key = R.gridKey;
      this._arr = this.keys;
      this._objs = this.keys.map((k) => {
        const g = new THREE.Group();
        const part = this.makePart(R, k.part);
        part.scale.setScalar(1.6);
        const glow = R.glow(0xffd77a, 1.1, 0.7);
        const ring = R.decal(0xffd24a, 0.25);
        ring.scale.setScalar(0.7);
        const beam = new THREE.Mesh(R.geo('keybeam', () => new THREE.CylinderGeometry(0.05, 0.12, 2.4, 10, 1, true)),
          R.mat(0xfff0b0, { basic: true, transparent: true, opacity: 0.14, add: true, depthWrite: false, double: true }));
        beam.position.y = 1.5;
        g.add(part, glow, ring, beam);
        g.position.copy(R.tile(k.x, k.y));
        R.dyn.add(g);
        return { k, g, part, glow };
      });
      // Grinčo spyna su grandinėmis ant vartų
      this._locks = [];
      for (let y = 0; y < game.ROWS; y++) for (let x = 0; x < game.COLS; x++) {
        if (game.api.tileAt(x, y) !== 'E' || !this.keys.length) continue;
        const lock = new THREE.Group();
        const body = R.mesh(R.geo('glock', () => new THREE.BoxGeometry(0.3, 0.26, 0.12)), R.mat(0x2f7a2a, { metal: 0.5, rough: 0.4 }));
        const shackle = R.mesh(R.geo('glockshackle', () => new THREE.TorusGeometry(0.09, 0.028, 8, 14, Math.PI)), R.mat(0x9aa3b5, { metal: 0.8, rough: 0.3 }));
        shackle.position.y = 0.13;
        const hole = R.mesh(R.geo('glockhole', () => new THREE.CylinderGeometry(0.03, 0.03, 0.13, 8)), R.mat(0x101010));
        hole.rotation.x = Math.PI / 2;
        lock.add(body, shackle, hole);
        const chainM = R.mat(0x8a93a6, { metal: 0.8, rough: 0.35 });
        for (const side of [-1, 1]) {
          for (let i = 0; i < 5; i++) {
            const link = R.mesh(R.geo('glink', () => new THREE.TorusGeometry(0.05, 0.014, 6, 10)), chainM);
            link.position.set(side * (0.12 + i * 0.08), 0.06 + i * 0.07, 0.02);
            link.rotation.set(0, i % 2 ? Math.PI / 2 : 0, side * 0.8);
            lock.add(link);
          }
        }
        const f = R.exitFacing ? R.exitFacing(game, x, y) : { dx: 0, dy: 1 };
        lock.position.copy(R.tile(x, y, 0.6));
        lock.position.x += f.dx * 0.16;
        lock.position.z += f.dy * 0.16;
        lock.rotation.y = Math.atan2(f.dx, f.dy);
        R.dyn.add(lock);
        this._locks.push(lock);
      }
    }
    for (const o of this._objs) {
      o.g.visible = !o.k.got;
      o.part.rotation.y = game.time * 2 + o.k.spin;
      o.part.position.y = 0.75 + Math.sin(game.time * 2.5 + o.k.spin) * 0.08;
      o.glow.position.y = o.part.position.y;
      o.glow.material.opacity = 0.55 + 0.2 * Math.sin(game.time * 4 + o.k.spin);
    }
    const locked = !!this.lockReason();
    for (const l of this._locks) {
      if (locked) { l.visible = true; l.position.y = 0.6; l.rotation.z = Math.sin(game.time * 2) * 0.05; }
      else if (l.visible) {
        l.position.y -= 0.04;            // spyna nukrenta
        l.rotation.z += 0.08;
        if (l.position.y < -0.3) l.visible = false;
      }
    }
  },
});
