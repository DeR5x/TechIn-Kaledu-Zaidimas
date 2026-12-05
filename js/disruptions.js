/*
 * GRINČO TRUKDŽIŲ SISTEMA
 *
 * Kiekvienas dienos trukdis – atskiras failas aplanke js/disruptions/.
 * Failas užregistruoja trukdį:
 *
 *   G.disruptions.register({
 *     day: 2,
 *     id: 'sniego-audra',
 *     name: 'Sniego audra',
 *     description: 'Ką Grinčas padarė ir kaip tai veikia žaidimą.',
 *     init(game) {},                  // vieną kartą, paleidus žaidimą
 *     levelStart(game, level) {},     // kiekvieną kartą įėjus į zoną / prisikėlus
 *     update(game, dt) {},            // kiekviename kadre (dt – sekundės)
 *     drawWorld(game, ctx) {},        // piešti ant žemėlapio (prieš tamsą ir HUD)
 *     drawOverlay(game, ctx) {},      // piešti virš visko
 *     onShard(game) {}, onFall(game) {}, onCaught(game) {}, onWin(game) {},
 *     stepTime(game, step) {},        // pakeisk step.mul, kad žingsnis būtų lėtesnis / greitesnis
 *     drawTile(game, ctx, x, y, t) {},// nupiešk savo langelį (pvz. 'd'), jau ant sniego
 *     modifyInput(game, mv) {},       // pakeisk mv.dx / mv.dy (žaidėjo norima kryptis)
 *   });
 *
 * Tada index.html faile pridėk <script src="js/disruptions/tavo-failas.js"></script>
 * Naudingos funkcijos: žr. game.api (game.js faile).
 */
window.G = window.G || {};

G.disruptions = {
  list: [],

  register(d) {
    if (!d || !d.id) { console.warn('Trukdis be id', d); return; }
    if (this.list.some(x => x.id === d.id)) { console.warn('Toks trukdis jau yra:', d.id); return; }
    d.enabled = d.enabled !== false;
    this.list.push(d);
    this.list.sort((a, b) => (a.day || 0) - (b.day || 0));
  },

  active() {
    return this.list.filter(d => d.enabled);
  },

  // Iškviečia visų aktyvių trukdžių nurodytą funkciją. Klaida viename trukdyje
  // nesugadina viso žaidimo – ji tik užrašoma į konsolę.
  call(hook, ...args) {
    for (const d of this.active()) {
      if (typeof d[hook] === 'function') {
        try { d[hook](...args); }
        catch (e) { console.error(`Trukdis "${d.id}" (${hook}):`, e); }
      }
    }
  },
};
