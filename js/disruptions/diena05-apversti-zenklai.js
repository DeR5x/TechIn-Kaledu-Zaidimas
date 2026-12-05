/*
 * GRINČO TRUKDIS #4 (gruodžio 5 d.) – APVERSTI ŽENKLAI
 *
 * „Grinčas apsuko kelio rodykles į priešingą pusę.“
 * Ant kelių stovi Grinčo apsukti kelio ženklai. Elfui palietus ženklą
 * (užlipus ant jo langelio, taip pat ir slystant), 5 sekundes valdymas
 * susikeičia: kairė tampa dešine, o dešinė – kaire. Ženklas apsisuka
 * ir 6 s „ilsisi“, kol vėl gali suveikti.
 */
G.disruptions.register({
  day: 5,
  id: 'apversti-zenklai',
  name: 'Apversti ženklai',
  description: 'Palietus apverstą ženklą, kelias sekundes kairė tampa dešine, o dešinė – kaire.',

  DURATION: 5,   // kiek sekundžių valdymas sukeistas
  COOLDOWN: 6,   // po kiek laiko ženklas vėl suveikia

  spots: {
    dirbtuves: [[4, 11], [14, 11]],
    ezeras:    [[6, 4], [14, 10]],
    miskas:    [[5, 5], [16, 7]],
    tiltai:    [[13, 10], [17, 2]],
    ola:       [[2, 7], [17, 11], [12, 3]],
  },

  signs: [],
  reversed: 0,
  warned: false,

  levelStart(game, level) {
    this.reversed = 0;
    this.signs = (this.spots[level.id] || [])
      .filter(([x, y]) => '.di'.includes(game.api.tileAt(x, y)))
      .map(([x, y], i) => ({ x, y, cool: 0, spin: 0, dir: i % 2 ? 1 : -1 }));
  },

  update(game, dt) {
    const p = game.player;
    if (this.reversed > 0) this.reversed = Math.max(0, this.reversed - dt);
    for (const s of this.signs) {
      if (s.cool > 0) s.cool -= dt;
      if (s.spin > 0) s.spin = Math.max(0, s.spin - dt * 1.5);
      if (p.x === s.x && p.y === s.y && s.cool <= 0) {
        s.cool = this.COOLDOWN;
        s.spin = 1;
        s.dir = -s.dir;
        this.reversed = this.DURATION;
        [600, 450, 300].forEach((f, i) => G.audio.tone(f, 0.15, { type: 'square', vol: 0.06, delay: i * 0.08 }));
        game.api.flash('170,90,220', 0.25);
        game.api.toast(this.warned
          ? 'Apverstas ženklas! Kairė ↔ dešinė.'
          : 'Grinčo ženklas! 5 sekundes kairė tampa dešine, o dešinė – kaire.', '#e0b3ff');
        this.warned = true;
      }
    }
  },

  modifyInput(game, mv) {
    if (this.reversed > 0) mv.dx = -mv.dx;
  },

  drawWorld(game, ctx) {
    const T = game.TILE;
    for (const s of this.signs) {
      const cx = s.x * T + T / 2, by = s.y * T + T - 4;
      ctx.fillStyle = 'rgba(0,0,0,0.2)';
      ctx.beginPath(); ctx.ellipse(cx, by, 7, 2.5, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#6b4424';
      ctx.fillRect(cx - 1.5, by - 20, 3, 20);
      // lentelė su rodykle, sukasi kai paliečiama
      const sx = Math.cos(s.spin * Math.PI * 4);
      ctx.save();
      ctx.translate(cx, by - 20);
      ctx.scale(sx * s.dir, 1);
      ctx.fillStyle = s.cool > 0 ? '#9b7bb8' : '#c9a36a';
      ctx.beginPath();
      ctx.moveTo(-10, -6); ctx.lineTo(6, -6); ctx.lineTo(12, 0); ctx.lineTo(6, 6); ctx.lineTo(-10, 6);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#4a2f18'; ctx.lineWidth = 1; ctx.stroke();
      ctx.fillStyle = '#3b8a2f'; // žalias Grinčo įbrėžimas
      ctx.fillRect(-7, -1, 11, 2);
      ctx.restore();
    }
    // sūkurys aplink elfą, kol valdymas sukeistas
    if (this.reversed > 0) this.drawStatus(game, ctx);
  },

  drawStatus(game, ctx) {
    const T = game.TILE, p = game.player;
    const px = (p.fx + (p.x - p.fx) * p.t) * T + T / 2, py = (p.fy + (p.y - p.fy) * p.t) * T + T / 2;
    ctx.strokeStyle = 'rgba(200,120,255,0.8)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 2; i++) {
      const a = game.time * 6 + i * Math.PI;
      ctx.beginPath(); ctx.arc(px, py, 15, a, a + 1.6); ctx.stroke();
    }
    const k = this.reversed / this.DURATION;
    ctx.fillStyle = 'rgba(20,10,30,0.7)';
    ctx.fillRect(px - 14, py - 30, 28, 5);
    ctx.fillStyle = '#c77dff';
    ctx.fillRect(px - 14, py - 30, 28 * k, 5);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('⇄', px, py - 33);
  },
});
