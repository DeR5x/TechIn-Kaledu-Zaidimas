/*
 * GRINČO TRUKDIS #1 (gruodžio 2 d.) – KLAMPIOS PUSNYS
 *
 * „Grinčas supustė sniegą ant kelių.“
 * Kiekvienoje zonoje atsiranda pusnių ('d'). Įbridęs į pusnį elfas
 * juda dvigubai lėčiau, o šešėliai – ne. Pusnys supustytos ir per
 * šešėlių patruliuojamus takus, todėl ten reikia gerai apsiskaičiuoti.
 */
G.disruptions.register({
  day: 2,
  id: 'klampios-pusnys',
  name: 'Klampios pusnys',
  description: 'Grinčas supustė sniegą ant kelių: pusnyse elfas juda dvigubai lėčiau.',

  SLOW: 2,           // kiek kartų lėčiau
  warned: false,

  // Kur supustyti pusnis: stačiakampiai [x0, y0, x1, y1] kiekvienai zonai.
  // Pusnis atsiranda tik ant paprasto sniego ('.'), todėl šukių, vartų ir kelio
  // per ledą ar tiltus ji neužkemša – zonos lieka įveikiamos.
  drifts: {
    dirbtuves: [[12, 8, 16, 10]],
    ezeras:    [[1, 2, 2, 2], [18, 1, 18, 2]],
    miskas:    [[3, 9, 10, 9], [7, 3, 10, 3], [14, 9, 18, 9]],
    tiltai:    [[9, 6, 11, 8], [1, 9, 2, 10]],
    ola:       [[1, 2, 3, 3], [7, 5, 12, 5], [6, 11, 14, 11]],
  },

  init() { this.warned = false; },

  levelStart(game, level) {
    for (const [x0, y0, x1, y1] of this.drifts[level.id] || []) {
      for (let y = y0; y <= y1; y++) {
        for (let x = x0; x <= x1; x++) {
          const p = game.player;
          if (game.api.tileAt(x, y) === '.' && !(p.x === x && p.y === y)) game.api.setTile(x, y, 'd');
        }
      }
    }
  },

  stepTime(game, step) {
    if (step.slide) return;
    if (step.to === 'd' || step.from === 'd') {
      step.mul *= this.SLOW;
      if (step.to === 'd') {
        game.api.burst(step.toX, step.toY, '#ffffff', 6);
        G.audio.noise(0.18, { freq: 400, vol: 0.18 });
      }
      if (!this.warned && step.to === 'd') {
        this.warned = true;
        game.api.toast('Klampi pusnis! Čia eini dvigubai lėčiau.', '#cfe9ff');
      }
    }
  },

  drawTile(game, ctx, x, y, t) {
    if (t !== 'd') return;
    const T = game.TILE, px = x * T, py = y * T;
    // pusnies kauburiai
    ctx.fillStyle = '#a9c4de';
    ctx.beginPath(); ctx.ellipse(px + 16, py + 24, 15, 7, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.ellipse(px + 10, py + 19, 9, 7, 0, 0, Math.PI * 2);
    ctx.ellipse(px + 22, py + 17, 9, 8, 0, 0, Math.PI * 2);
    ctx.ellipse(px + 16, py + 12, 7, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    // blizgučiai
    const s = (Math.sin(game.time * 3 + x * 7 + y * 3) + 1) / 2;
    ctx.fillStyle = `rgba(150,200,255,${s})`;
    ctx.fillRect(px + 8 + (x * 5) % 14, py + 10 + (y * 3) % 8, 2, 2);
  },

  // Kai elfas stovi pusnyje, sniegas užkloja jo kojas.
  drawWorld(game, ctx) {
    const p = game.player;
    const x = p.moving && p.t < 0.5 ? p.fx : p.x;
    const y = p.moving && p.t < 0.5 ? p.fy : p.y;
    if (game.api.tileAt(x, y) !== 'd') return;
    const T = game.TILE;
    const px = (p.fx + (p.x - p.fx) * p.t) * T, py = (p.fy + (p.y - p.fy) * p.t) * T;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.ellipse(px + 10, py + T - 6, 9, 5, 0, 0, Math.PI * 2);
    ctx.ellipse(px + 22, py + T - 5, 9, 6, 0, 0, Math.PI * 2);
    ctx.fill();
  },

  // ---------- 3D ----------
  tile3d(game, R, x, y, t) {
    if (t !== 'd') return null;
    const g = new R.THREE.Group();
    const m = R.mat(0xffffff, { rough: 1 });
    const sg = R.geo('drift', () => new R.THREE.SphereGeometry(0.33, 14, 10));
    [[-0.2, 0.08, 1.0], [0.2, -0.1, 0.9], [0.03, 0.22, 0.75], [0.12, 0.25, 0.6]].forEach(([ox, oz, k]) => {
      const b = R.mesh(sg, m);
      b.scale.set(k, k * 0.6, k);
      b.position.set(ox, 0.02, oz);
      g.add(b);
    });
    const sp = R.glow(0xbfe0ff, 0.25, 0.6);
    sp.position.set(-0.1, 0.25, 0.1);
    g.add(sp);
    g.userData.anim = (time) => { sp.material.opacity = 0.3 + 0.3 * Math.sin(time * 3 + x * 7 + y * 3); };
    return g;
  },

  scene3d(game, R) {
    const p = game.player;
    const x = Math.round(p.fx + (p.x - p.fx) * p.t), y = Math.round(p.fy + (p.y - p.fy) * p.t);
    if (game.api.tileAt(x, y) === 'd') R.elfSink = 0.2;
  },
});
