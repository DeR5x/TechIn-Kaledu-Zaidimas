/*
 * GRINČO TRUKDIS #16 (gruodžio 17 d.) – SUGADINTOS DOVANOS
 *
 * „Veikėjas turi nunešti dovaną iki lygio pabaigos. Kas kelias sekundes dovana
 * sunkėja, todėl veikėjas juda vis sunkiau.“
 *
 * Kiekvienos zonos pradžioje elfas gauna Grinčo „sugadintą“ dovaną: į ją pamažu
 * prisirenka anglių, todėl kas 6 s ji tampa sunkesnė (iki 6 lygių), o kiekvienas
 * žingsnis – lėtesnis (iki beveik dvigubai). Vartai (ir ola – altorius) neatsidaro,
 * kol elfas neturi dovanos rankose.
 *
 * Gudrybė: Enter / tarpas / A padeda dovaną ant sniego – be jos elfas eina greitai,
 * o padėta dovana nebesunkėja. Bet prieš vartus ją vis tiek reikia pasiimti
 * (užlipk ant jos arba spausk Enter šalia).
 *
 * Žemėlapis nekeičiamas, todėl zonų įveikiamumas nesikeičia.
 */
G.disruptions.register({
  day: 17,
  id: 'sugadintos-dovanos',
  name: 'Sugadintos dovanos',
  description: 'Dovaną reikia nunešti iki vartų, bet kas 6 s ji sunkėja ir elfas eina vis lėčiau. Enter – padėti / paimti.',

  GROW: 6,          // kas kiek sekundžių dovana pasunkėja
  MAX: 6,           // daugiausia sunkumo lygių
  SLOW: 0.15,       // kiek kiekvienas lygis sulėtina žingsnį
  DROP_ON: '.gd',   // kur galima padėti dovaną (ne ant ledo, tiltų ar vartų)

  carry: true, w: 0, timer: 0, gift: null, skipTile: null, levelId: null, warned: false, puff: 0,

  newGame() { this.levelId = null; this.warned = false; },

  levelStart(game, level) {
    const delivered = this.levelId && this.levelId !== level.id;
    this.levelId = level.id;
    this.carry = true; this.w = 0; this.timer = 0; this.gift = null; this.skipTile = null; this.puff = 0;
    if (!this.warned) {
      game.api.toast('Grinčas įbruko sugadintą dovaną: nunešk ją iki vartų. Ji vis sunkėja!', '#ff9a4a', 'alert');
      this.warned = true;
    } else if (delivered) {
      game.api.toast('Dovana nunešta! Grinčas jau įbruko kitą…', '#a8ffb0');
    }
  },

  slowMul() { return 1 + this.SLOW * this.w; },

  update(game, dt) {
    const p = game.player;
    if (this.puff > 0) this.puff = Math.max(0, this.puff - dt);
    if (this.carry) {
      this.timer += dt;
      if (this.timer >= this.GROW && this.w < this.MAX) {
        this.timer = 0;
        this.w++;
        this.puff = 0.8;
        G.audio.tone(140 - this.w * 8, 0.25, { type: 'triangle', slideTo: 70, vol: 0.12 });
        G.audio.tone(900, 0.05, { type: 'square', vol: 0.03, delay: 0.05 });
        if (this.w === 2) game.api.toast('Dovana sunkėja! Gali ją padėti (Enter) ir paimti vėliau.', '#ffd27a');
        if (this.w === this.MAX) game.api.toast('Dovana sunki kaip akmuo – elfas vos paeina.', '#ff8a8a');
      }
      return;
    }
    // padėta dovana: paimama užlipus (bet ne iškart po padėjimo – pirma reikia nulipti)
    const g = this.gift;
    if (this.skipTile && (p.x !== this.skipTile.x || p.y !== this.skipTile.y)) this.skipTile = null;
    if (g && !p.moving && p.x === g.x && p.y === g.y && !this.skipTile) this.pickUp(game);
  },

  pickUp(game) {
    this.carry = true;
    this.gift = null;
    this.timer = 0;
    G.audio.tone(520, 0.1, { type: 'triangle', vol: 0.1 });
    G.audio.tone(330, 0.15, { type: 'triangle', vol: 0.1, delay: 0.08 });
    game.api.toast('Dovana vėl rankose.', '#ffd27a');
  },

  onAction(game) {
    const p = game.player, api = game.api;
    if (p.moving) return false;
    // šalia Kalėdų Senelio Enter skirtas pokalbiui
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (api.tileAt(p.x + dx, p.y + dy) === 'S') return false;
    // kitas trukdis (pvz. laikrodis, Grinčas) šalia laukia Enter – jam pirmenybė
    if (G.disruptions.active().some(d => d !== this && typeof d.wantsAction === 'function' && d.wantsAction(game))) return false;
    if (this.carry) {
      if (!this.DROP_ON.includes(api.tileAt(p.x, p.y))) {
        api.toast('Čia dovanos padėti negalima – rask sniego.', '#ffd27a');
        return true;
      }
      this.carry = false;
      this.gift = { x: p.x, y: p.y };
      this.skipTile = { x: p.x, y: p.y };
      G.audio.tone(110, 0.2, { type: 'triangle', slideTo: 60, vol: 0.14 });
      api.burst(p.x, p.y, '#e8f4ff', 10);
      api.toast('Dovana padėta. Nepamiršk jos prieš vartus!', '#ffd27a');
      return true;
    }
    const g = this.gift;
    if (g && Math.abs(g.x - p.x) + Math.abs(g.y - p.y) <= 1) { this.pickUp(game); return true; }
    return false;
  },

  stepTime(game, step) {
    if (this.carry && !step.slide && !step.forced) step.mul *= this.slowMul();
  },

  lockReason(game) {
    if (this.carry) return null;
    return game.level.theme === 'cave'
      ? 'Altorius laukia Grinčo dovanos – grįžk jos paimti.'
      : 'Vartai neatsidaro be dovanos – grįžk jos paimti.';
  },

  // ---------- Sąsaja ----------
  drawScreen(game, ctx) {
    if (game.state !== 'play') return;
    const ui = game.ui, w = 168, x = game.W / 2 - w / 2, y = ui.slot(26);
    const warn = !this.carry;
    ui.panel(x, y, w, 26, { r: 13, shadow: 8, border: warn ? 'rgba(255,107,107,0.7)' : 'rgba(255,154,74,0.45)' });
    this.drawGiftIcon(ctx, x + 16, y + 13, 7, warn && Math.floor(game.time * 3) % 2);
    ctx.font = `bold 11px ${ui.font}`;
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    if (warn) {
      ctx.fillStyle = '#ff8a8a';
      ctx.fillText('Dovana padėta', x + 30, y + 13.5);
    } else {
      // sunkumo juosta: 6 langeliai, paskutinis pildosi pagal laikmatį
      for (let i = 0; i < this.MAX; i++) {
        const bx = x + 30 + i * 15, full = i < this.w, cur = i === this.w;
        ctx.fillStyle = 'rgba(255,255,255,0.12)';
        ui.rr(bx, y + 8, 12, 10, 3); ctx.fill();
        if (full || cur) {
          const f = full ? 1 : this.timer / this.GROW;
          ctx.fillStyle = i >= 4 ? '#ff6b6b' : i >= 2 ? '#ffb34a' : '#f2c94c';
          ctx.globalAlpha = full ? 1 : 0.45;
          ui.rr(bx, y + 8, 12 * f, 10, 3); ctx.fill();
          ctx.globalAlpha = 1;
        }
      }
      ctx.textAlign = 'right';
      ctx.fillStyle = this.w >= 4 ? '#ff8a8a' : ui.colors.sub;
      ctx.fillText(`×${this.slowMul().toFixed(1)}`, x + w - 10, y + 13.5);
    }
    ctx.textBaseline = 'alphabetic';
  },

  drawGiftIcon(ctx, cx, cy, r, dim) {
    ctx.save();
    ctx.globalAlpha = dim ? 0.4 : 1;
    ctx.fillStyle = '#d62828';
    ctx.fillRect(cx - r, cy - r * 0.6, r * 2, r * 1.6);
    ctx.fillStyle = '#5a8a2a';
    ctx.fillRect(cx - r - 1, cy - r, r * 2 + 2, r * 0.6);
    ctx.fillStyle = '#f2c94c';
    ctx.fillRect(cx - 1.5, cy - r, 3, r * 2);
    ctx.beginPath(); ctx.ellipse(cx - 3, cy - r - 2, 3, 2, -0.4, 0, Math.PI * 2); ctx.ellipse(cx + 3, cy - r - 2, 3, 2, 0.4, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  },

  minimap(game, ctx, x0, y0, s) {
    if (this.carry || !this.gift) return;
    const g = this.gift;
    ctx.fillStyle = Math.floor(game.time * 3) % 2 ? '#ff4d4d' : '#ffd27a';
    ctx.fillRect(x0 + g.x * s + s * 0.1, y0 + g.y * s + s * 0.1, s * 0.8, s * 0.8);
  },

  // ---------- 2D (atsarginis) ----------
  drawWorld(game, ctx) {
    const T = game.TILE, p = game.player;
    if (!this.carry && this.gift) {
      this.drawGiftIcon(ctx, (this.gift.x + 0.5) * T, (this.gift.y + 0.55) * T, 7, false);
      // žali Grinčo dūmeliai
      ctx.fillStyle = 'rgba(120,220,90,0.35)';
      const k = game.time * 1.5;
      ctx.beginPath(); ctx.arc((this.gift.x + 0.5) * T + Math.sin(k) * 4, (this.gift.y + 0.1) * T - (k % 1) * 6, 3, 0, Math.PI * 2); ctx.fill();
    } else if (this.carry) {
      const px = p.fx + (p.x - p.fx) * p.t, py = p.fy + (p.y - p.fy) * p.t;
      const sag = this.w * 0.6;
      this.drawGiftIcon(ctx, (px + 0.5) * T, (py + 0.5) * T - 12 + sag, 5, false);
    }
  },

  // ---------- 3D ----------
  makeGift(R, s) {
    const THREE = R.THREE, g = new THREE.Group();
    const box = R.mesh(R.geo('sdBox', () => new THREE.BoxGeometry(0.34, 0.26, 0.34)), R.mat(0xc8242b, { rough: 0.6 }));
    box.position.y = 0.13;
    const lid = R.mesh(R.geo('sdLid', () => new THREE.BoxGeometry(0.37, 0.07, 0.37)), R.mat(0x4f7d24, { rough: 0.7 }));
    lid.position.y = 0.28;
    lid.rotation.z = 0.08;       // Grinčo pravertas dangtis
    const gold = R.mat(0xf2c94c, { rough: 0.35, metal: 0.3 });
    const r1 = R.mesh(R.geo('sdRib1', () => new THREE.BoxGeometry(0.05, 0.335, 0.35)), gold);
    r1.position.y = 0.155;
    const r2 = R.mesh(R.geo('sdRib2', () => new THREE.BoxGeometry(0.35, 0.335, 0.05)), gold);
    r2.position.y = 0.155;
    g.add(box, lid, r1, r2);
    for (const side of [-1, 1]) {
      const bow = R.mesh(R.geo('sdBow', () => new THREE.TorusGeometry(0.06, 0.018, 6, 12)), gold);
      bow.position.set(side * 0.05, 0.35, 0);
      bow.rotation.set(0, Math.PI / 2, side * 0.6);
      g.add(bow);
    }
    // anglies gabaliukai, kyšantys pro plyšį
    for (let i = 0; i < 3; i++) {
      const c = R.mesh(R.geo('sdCoal', () => new THREE.DodecahedronGeometry(0.04)), R.mat(0x1b1b1b, { rough: 0.9 }));
      c.position.set(-0.1 + i * 0.09, 0.3, 0.13 - i * 0.05);
      g.add(c);
    }
    g.scale.setScalar(s || 1);
    return g;
  },

  scene3d(game, R) {
    const THREE = R.THREE;
    // padėta dovana – pasaulyje
    if (this._key !== R.gridKey) {
      this._key = R.gridKey;
      this._ground = this.makeGift(R, 1.1);
      this._smoke = [0, 1, 2].map(() => R.glow(0x7ee06a, 0.3, 0.4));
      this._halo = R.glow(0xff9a4a, 1.0, 0.35);
      R.dyn.add(this._ground, this._halo, ...this._smoke);
    }
    const g = this.gift, t = game.time;
    const onGround = !this.carry && !!g;
    this._ground.visible = this._halo.visible = onGround;
    this._smoke.forEach(s => { s.visible = onGround; });
    if (onGround) {
      this._ground.position.set(g.x + 0.5, 0, g.y + 0.5);
      this._ground.rotation.y = 0.4;
      this._halo.position.set(g.x + 0.5, 0.25, g.y + 0.5);
      this._halo.material.opacity = 0.25 + 0.12 * Math.sin(t * 4);
      this._smoke.forEach((s, i) => {
        const k = (t * 0.5 + i / 3) % 1;
        s.position.set(g.x + 0.5 + Math.sin(t + i * 2) * 0.1, 0.4 + k * 0.6, g.y + 0.5);
        s.material.opacity = 0.4 * (1 - k);
      });
    }
    // nešama dovana – prie kameros, tarp abiejų pirštinių
    if (!this._held || this._held.parent !== R.camera) {
      this._held = this.makeGift(R, 0.34);
      this._held.traverse((o) => { if (o.isMesh) { o.renderOrder = 11; o.castShadow = false; } });
      R.camera.add(this._held);
      // jei trukdis išjungiamas, scene3d nebekviečiamas – dovana neturi likti rankose
      const self = this;
      this._held.children.forEach((c) => {
        c.onBeforeRender = function () { if (self._seen !== R.frame3d) self._held.visible = false; };
      });
    }
    this._seen = R.frame3d;
    const h = this._held, p = game.player;
    h.visible = this.carry && game.state === 'play' && this.enabled !== false && !(p.safe > 0 && Math.floor(t * 12) % 2);
    if (h.visible) {
      const walk = p.moving && !p.sliding ? Math.sin(p.t * Math.PI * 2) : 0;
      const shake = this.w >= 4 ? Math.sin(t * 40) * 0.003 * (this.w - 3) : 0;
      h.position.set(shake, -0.4 - this.w * 0.01 + walk * 0.01, -0.62);
      h.rotation.set(0.12 + this.w * 0.02, 0.45, walk * 0.04 + shake * 4);
      const sc = 0.34 * (1 + this.puff * 0.15);
      h.scale.setScalar(sc);
    }
  },
});
