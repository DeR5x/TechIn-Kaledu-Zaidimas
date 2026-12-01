/*
 * ŠABLONAS naujam Grinčo trukdžiui.
 * 1. Nukopijuok šį failą, pvz. diena02-sniego-audra.js
 * 2. Pakeisk day, id, name, description ir įrašyk logiką.
 * 3. index.html faile pridėk <script src="js/disruptions/diena02-sniego-audra.js"></script>
 *    (žemiau komentaro „Grinčo trukdžiai“).
 * 4. Patikrink, ar žaidimas vis dar įveikiamas:  node tools/check-levels.js
 * 5. Atskiras commit: git commit -m "Diena 2: Sniego audra"
 *
 * Šis failas pats nėra įtrauktas į index.html, todėl žaidimo nekeičia.
 */
G.disruptions.register({
  day: 0,
  id: 'sablonas',
  name: 'Šablonas',
  description: 'Pavyzdys: kas 20 s ekranas trumpam sumirga žaliai.',
  enabled: false, // pakeisk į true arba ištrink eilutę

  timer: 0,
  flash: 0,

  levelStart(game, level) {
    this.timer = 0;
  },

  update(game, dt) {
    if (this.flash > 0) this.flash -= dt;
    if (!game.isPlaying()) return;
    this.timer += dt;
    if (this.timer > 20) {
      this.timer = 0;
      this.flash = 0.5;
      game.api.toast('Grinčas kikena kažkur netoliese...');
      game.api.shake(0.3);
    }
  },

  drawOverlay(game, ctx) {
    if (this.flash > 0) {
      ctx.fillStyle = `rgba(60, 200, 60, ${0.5 * this.flash})`;
      ctx.fillRect(0, 0, game.W, game.H);
    }
  },
});
