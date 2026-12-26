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
 *     drawWorld(game, ctx) {},        // piešti ant 2D žemėlapio (prieš tamsą ir HUD)
 *     drawOverlay(game, ctx) {},      // piešti virš visko
 *     onShard(game) {}, onFall(game) {}, onCaught(game) {}, onWin(game) {},
 *     stepTime(game, step) {},        // pakeisk step.mul, kad žingsnis būtų lėtesnis / greitesnis
 *     drawTile(game, ctx, x, y, t) {},// nupiešk savo langelį (pvz. 'd'), jau ant sniego
 *     modifyInput(game, mv) {},       // pakeisk mv.dx / mv.dy (žaidėjo norima kryptis); mv.block = true – nejudėti
 *     onAction(game) {},              // paspaustas Enter / tarpas / A; grąžink true, jei paspaudimą „pasiėmei“
 *     wantsAction(game) {},           // grąžink true, jei šalia yra tavo daiktas – kiti trukdžiai Enter tada praleidžia
 *     drawScreen(game, ctx) {},       // ekrano efektai (veikia ir 2D, ir 3D režimu)
 *     lockReason(game) {},            // grąžink tekstą, jei zonos vartai turi likti užrakinti
 *     newGame(game) {},               // pradedant naują žaidimą (išvalyk savo būseną)
 *     clockRate(game, rate) {},       // pakeisk rate.mul, kad Kūčių laikas bėgtų greičiau / lėčiau
 *     solid: 'n',                     // savi neperžengiami langeliai (tikrina ir tools/check-levels.js)
 *     transformRows(rows, levelId) {},// gryna funkcija: kaip trukdis keičia žemėlapį (lygių patikrai)
 *
 *   3D režimui (js/render3d.js, Three.js):
 *     scene3d(game, R, dt) {},        // kurk / judink 3D objektus; dėk juos į R.dyn
 *                                     // (R.dyn išvaloma prisikėlus – tada pasikeičia R.gridKey)
 *     tile3d(game, R, x, y, t) {},    // grąžink 3D objektą savo langeliui (pvz. 'd')
 *     fog3d(game, R, fog) {},         // pakeisk rūką (fog.color, near, far); R.hideSky = true paslepia dangų
 *   R turi: THREE, mat(), geo(), mesh(), glow(), decal(), tile(x, y), playerPos, elfSink.
 *   });
 *
 * Tada index.html faile pridėk <script src="js/disruptions/tavo-failas.js"></script>
 * Naudingos funkcijos: žr. game.api (game.js faile), pvz. game.api.nudge(dx, dy) – saugiai
 * pastumti elfą. Būsenos juostą ekrano viršuje dėk per y = game.ui.slot(aukštis).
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

  // Grąžina pirmą ne tuščią atsakymą (pvz. lockReason – kodėl vartai užrakinti)
  first(hook, ...args) {
    for (const d of this.active()) {
      if (typeof d[hook] === 'function') {
        try { const r = d[hook](...args); if (r) return r; }
        catch (e) { console.error(`Trukdis "${d.id}" (${hook}):`, e); }
      }
    }
    return null;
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
