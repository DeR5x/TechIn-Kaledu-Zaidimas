/*
 * Pavogta žvaigždė – žaidimo variklis.
 * Viskas piešiama Canvas 2D pagalba (jokių atsisiųstų paveikslėlių).
 */
(function () {
  'use strict';

  // ---------- Nustatymai ----------
  const TILE = 32, COLS = 20, ROWS = 14;
  const W = COLS * TILE, H = ROWS * TILE;
  const SCALE = 2;                       // ryškesniam vaizdui
  const START_MIN = 18 * 60;             // Kūčios, 18:00
  const END_MIN = 24 * 60;               // vidurnaktis
  const SEC_PER_GAME_MIN = 1.5;          // kiek realių sekundžių trunka viena žaidimo minutė
  const PENALTY_MIN = 15;                // bauda už įkritimą / pagavimą
  const RESTART_PENALTY_MIN = 10;        // bauda už zonos pradėjimą iš naujo
  const WALK_TIME = 0.13, SLIDE_TIME = 0.065, ENEMY_STEP = 0.42;
  const TOTAL_SHARDS = 12;
  // Sunkumo lygiai: kiek realių sekundžių trunka žaidimo minutė ir kokia bauda
  const DIFFICULTY = {
    easy:   { label: 'Lengvas',  sec: 2.0, penalty: 10 },
    normal: { label: 'Normalus', sec: SEC_PER_GAME_MIN, penalty: PENALTY_MIN },
    hard:   { label: 'Sunkus',   sec: 1.1, penalty: 20 },
  };
  const SETTINGS_KEY = 'pavogta-zvaigzde-settings', SAVE_KEY = 'pavogta-zvaigzde-save';

  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  canvas.width = W * SCALE;
  canvas.height = H * SCALE;
  const dark = document.createElement('canvas');
  dark.width = canvas.width; dark.height = canvas.height;
  const dctx = dark.getContext('2d');

  const S = G.story;
  const sfx = G.audio.sfx;
  const FONT = 'system-ui, "Segoe UI", Roboto, Arial, sans-serif';

  // ---------- Būsena ----------
  const game = {
    W, H, TILE, COLS, ROWS, TOTAL_SHARDS, START_MIN, END_MIN,
    state: 'title',            // title | play | ending
    levelIndex: 0, level: null, grid: null,
    player: { x: 0, y: 0, fx: 0, fy: 0, dx: 0, dy: 1, t: 1, moving: false, dur: WALK_TIME, sliding: false, startX: 0, startY: 0, safe: 0 },
    enemies: [],
    shards: 0, levelShards: 0, levelShardTotal: 0, collectedHere: new Set(),
    clock: START_MIN, talkedToSanta: false,
    dialog: null, toasts: [], particles: [], snow: [],
    time: 0, shakeT: 0, flashT: 0, flashColor: '255,255,255',
    paused: false, ending: null, endingReady: false,
    stats: { falls: 0, caught: 0, restarts: 0 },
    bumpCooldown: 0,
    view: '3d',                // '3d' arba '2d' (V klavišas, nustatymai)
    isPlaying() { return this.state === 'play' && !this.dialog && !this.paused; },
  };
  G.game = game;
  game.settings = { sound: true, music: true, view: '3d', quality: 'high', difficulty: 'normal', camera: 'fp' };
  try {
    const saved = localStorage.getItem(SETTINGS_KEY);
    if (saved) Object.assign(game.settings, JSON.parse(saved));
    else if (localStorage.getItem('pavogta-zvaigzde-view')) game.settings.view = localStorage.getItem('pavogta-zvaigzde-view');
  } catch (e) { /* naršyklė neleidžia saugoti – naudojame numatytuosius */ }
  // Žaidimas visada 3D pirmuoju asmeniu (2D lieka tik kaip atsarginis variantas be WebGL)
  game.settings.view = '3d';
  game.settings.camera = 'fp';
  game.view = '3d';
  game.menu = null;
  game.zoneStart = { shards: 0, clock: START_MIN };

  // ---------- Pagalbinės funkcijos ----------
  const lerp = (a, b, t) => a + (b - a) * t;
  const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };

  function tileAt(x, y) {
    if (x < 0 || y < 0 || x >= COLS || y >= ROWS) return '#';
    return game.grid[y][x];
  }
  function setTile(x, y, c) {
    if (x < 0 || y < 0 || x >= COLS || y >= ROWS) return;
    game.grid[y][x] = c;
  }
  const isWater = t => t === '~' || t === 'x';
  function exitOpen() {
    const base = game.level.theme === 'hub' ? game.talkedToSanta : game.levelShards >= game.levelShardTotal;
    return base && !lockReason();
  }
  // Trukdžiai gali papildomai užrakinti vartus (pvz. trūksta rakto dalių)
  function lockReason() { return G.disruptions.first('lockReason', game); }
  // Trukdžiai gali turėti savo neperžengiamų langelių (pvz. 'n' – sniego senis): d.solid = 'n'
  let SOLID = '';
  function isBlocked(t) {
    if (t === '#' || t === 'T' || t === 'S') return true;
    if (SOLID && SOLID.includes(t)) return true;
    if (t === 'E') return !exitOpen();
    return false;
  }
  function formatClock(min) {
    const m = Math.min(Math.floor(min), END_MIN);
    const hh = Math.floor(m / 60) % 24, mm = m % 60;
    return String(hh === 0 && m >= END_MIN ? 24 : hh).padStart(2, '0') + ':' + String(mm).padStart(2, '0');
  }

  // ---------- Viešos funkcijos trukdžiams ----------
  game.api = {
    tileAt, setTile, isWater, isBlocked, exitOpen: () => exitOpen(), lockReason: () => lockReason(), is3d: () => is3d(),
    toast: (text, color, kind) => toast(text, color, kind),
    shake: (sec) => { game.shakeT = Math.max(game.shakeT, sec || 0.3); },
    flash: (rgb, sec) => { game.flashColor = rgb || '255,255,255'; game.flashT = sec || 0.3; },
    addPenalty: (min, label) => addPenalty(min, label),
    showDialog: (pages, onClose) => showDialog(pages, onClose),
    respawn: () => respawn(),
    burst: (x, y, color, n) => burst(x, y, color, n),
    loadLevel: (i) => loadLevel(i),   // naudinga testams ir trukdžiams
    penalty: () => diff().penalty,    // bauda pagal sunkumo lygį (min)
    nudge: (dx, dy) => nudge(dx, dy), // saugiai pastumti elfą vienu langeliu (vėjas, smūgis)
  };

  // ---------- Įvestis ----------
  const KEY_DIRS = {
    ArrowUp: [0, -1], KeyW: [0, -1], ArrowDown: [0, 1], KeyS: [0, 1],
    ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0],
  };
  const dirStack = [];
  let actionQueued = false;
  // Paspaudimų buferis: trumpas paspaudimas judant neprapuola, o įvykdomas iškart po žingsnio
  let pressBuf = null;         // { code, t }
  let shiftHeld = false;       // Shift + ◀ ▶ – žingsnis į šoną
  function bufferPress(code) { pressBuf = { code, t: game.time }; }
  function bufferedDir() {
    if (!pressBuf || game.time - pressBuf.t > 0.35) return null;
    return KEY_DIRS[pressBuf.code] || null;
  }

  function pushDir(name) { if (!dirStack.includes(name)) dirStack.push(name); }
  function popDir(name) { const i = dirStack.indexOf(name); if (i >= 0) dirStack.splice(i, 1); }
  function currentDir() { return dirStack.length ? KEY_DIRS[dirStack[dirStack.length - 1]] : null; }
  function consumeAction() { const a = actionQueued; actionQueued = false; return a; }

  window.addEventListener('keydown', (e) => {
    G.audio.unlock();
    if (game.menu && !game.dialog) {
      // meniu valdomas rodyklėmis, Enter ir Esc
      if (KEY_DIRS[e.code] || ['Space', 'Enter', 'Escape', 'KeyE', 'KeyP'].includes(e.code)) e.preventDefault();
      menuKey(e.code);
      return;
    }
    if (e.key === 'Shift') shiftHeld = true;
    if (KEY_DIRS[e.code]) { pushDir(e.code); if (!e.repeat) bufferPress(e.code); e.preventDefault(); return; }
    if (e.code === 'Space' || e.code === 'Enter' || e.code === 'KeyE') {
      if (!e.repeat) actionQueued = true;
      e.preventDefault();
    } else if (e.code === 'KeyR' && !e.repeat) {
      restartZone();
    } else if (e.code === 'KeyM' && !e.repeat) {
      toggleMute();

    } else if ((e.code === 'Escape' || e.code === 'KeyP') && !e.repeat) {
      togglePause();
    }
  });
  window.addEventListener('keyup', (e) => { if (e.key === 'Shift') shiftHeld = false; if (KEY_DIRS[e.code]) popDir(e.code); });
  window.addEventListener('blur', () => { dirStack.length = 0; shiftHeld = false; });

  // Lietimui: mygtukai su data-key atributu (žr. index.html)
  document.querySelectorAll('[data-key]').forEach((btn) => {
    const code = btn.dataset.key;
    const down = (e) => {
      e.preventDefault();
      G.audio.unlock();
      if (game.menu && !game.dialog) { menuKey(code); return; }
      if (KEY_DIRS[code]) { pushDir(code); bufferPress(code); }
      else if (code === 'Action') actionQueued = true;
      else if (code === 'Restart') restartZone();
      else if (code === 'Mute') toggleMute();

      else if (code === 'Pause') togglePause();
    };
    const up = (e) => { e.preventDefault(); if (KEY_DIRS[code]) popDir(code); };
    btn.addEventListener('pointerdown', down);
    btn.addEventListener('pointerup', up);
    btn.addEventListener('pointerleave', up);
    btn.addEventListener('pointercancel', up);
  });
  // pelė / lietimas: meniu punktų paspaudimas arba dialogo tęsimas
  function toGame(e) {
    const r = canvas.getBoundingClientRect();
    return { x: (e.clientX - r.left) / r.width * W, y: (e.clientY - r.top) / r.height * H };
  }
  function hitMenu(pt) {
    const rects = (game.menu && game.menu.rects) || [];
    for (const r of rects) if (pt.x >= r.x && pt.x <= r.x + r.w && pt.y >= r.y && pt.y <= r.y + r.h) return r.i;
    return -1;
  }
  // Telefone: bakstelėjimas – veiksmas, braukimas ← → – pasisukti, ↑ – eiti (laikant – eina toliau), ↓ – atgal
  let swipe = null;
  canvas.addEventListener('pointerdown', (e) => {
    G.audio.unlock();
    if (game.menu && !game.dialog) {
      const i = hitMenu(toGame(e));
      if (i >= 0) { game.menu.sel = i; menuActivate(); }
      return;
    }
    swipe = { x: e.clientX, y: e.clientY, t: performance.now(), dir: null };
    try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* nieko */ }
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!swipe || swipe.dir || game.dialog || game.state !== 'play') return;
    const dx = e.clientX - swipe.x, dy = e.clientY - swipe.y;
    if (Math.hypot(dx, dy) < 28) return;
    swipe.dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'ArrowRight' : 'ArrowLeft') : (dy > 0 ? 'ArrowDown' : 'ArrowUp');
    bufferPress(swipe.dir);
    if (swipe.dir === 'ArrowUp' || swipe.dir === 'ArrowDown') pushDir(swipe.dir);   // laikant pirštą – eina toliau
  });
  const endSwipe = () => {
    if (!swipe) return;
    if (swipe.dir) popDir(swipe.dir);
    else if (performance.now() - swipe.t < 500) actionQueued = true;   // trumpas bakstelėjimas
    swipe = null;
  };
  canvas.addEventListener('pointerup', endSwipe);
  canvas.addEventListener('pointercancel', endSwipe);
  canvas.addEventListener('pointermove', (e) => {
    if (!game.menu || game.dialog) return;
    const i = hitMenu(toGame(e));
    if (i >= 0) game.menu.sel = i;
  });

  // ---------- 3D (pirmuoju asmeniu); be WebGL – automatiškai 2D ----------
  function is3d() { return !!(G.render3d && G.render3d.ok); }
  function toggleMute() {
    game.settings.sound = !game.settings.sound;
    applySettings();
    saveSettings();
    toast(game.settings.sound ? 'Garsas įjungtas (M)' : 'Garsas išjungtas (M)');
  }
  function togglePause() {
    // įžangą galima praleisti su Esc / P
    if (game.state === 'intro' && game.dialog) { const d = game.dialog; game.dialog = null; if (d.onClose) d.onClose(); return; }
    if (game.state !== 'play' || game.dialog) return;
    if (game.paused) resume(); else pauseMenu();
  }

  // ---------- Nustatymai ----------
  function diff() { return DIFFICULTY[game.settings.difficulty] || DIFFICULTY.normal; }
  function saveSettings() {
    try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(game.settings)); } catch (e) { /* nieko */ }
  }
  function applySettings() {
    game.view = game.settings.view;
    G.audio.setMuted(!game.settings.sound);
    G.audio.musicEnabled = game.settings.music;
    if (!game.settings.music) G.audio.stopMusic();
    if (G.render3d && G.render3d.setQuality) G.render3d.setQuality(game.settings.quality);
  }

  // ---------- Išsaugojimas (zonos pradžia) ----------
  function loadSave() {
    try {
      const sv = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null');
      if (sv && sv.v === 1 && G.levels[sv.levelIndex] && sv.levelIndex > 0) return sv;
    } catch (e) { /* sugadintas įrašas – ignoruojame */ }
    return null;
  }
  function writeSave() {
    if (game.levelIndex < 1) return;
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify({
        v: 1, levelIndex: game.levelIndex, shards: game.zoneStart.shards, clock: game.zoneStart.clock,
        stats: game.stats, difficulty: game.settings.difficulty,
      }));
    } catch (e) { /* nieko */ }
  }
  function clearSave() { try { localStorage.removeItem(SAVE_KEY); } catch (e) { /* nieko */ } }

  // ---------- Meniu ----------
  // Meniu: { title, lines, items: [{ label, value(), act(), cycle(dir), hidden }], back(), top }
  function openMenu(m) {
    game.menu = Object.assign({ sel: 0 }, m);
    dirStack.length = 0;
  }
  function closeMenu() { game.menu = null; }
  function menuItems() { return game.menu ? game.menu.items.filter(it => !it.hidden) : []; }
  function menuMove(d) {
    const n = menuItems().length;
    if (!n) return;
    game.menu.sel = (game.menu.sel + d + n) % n;
    sfx.talk();
  }
  function menuActivate(dir) {
    const it = menuItems()[game.menu.sel];
    if (!it) return;
    sfx.step();
    if (it.cycle) it.cycle(dir || 1);
    else if (it.act) it.act();
  }
  function menuKey(code) {
    if (!game.menu) return;
    if (code === 'ArrowUp' || code === 'KeyW') menuMove(-1);
    else if (code === 'ArrowDown' || code === 'KeyS') menuMove(1);
    else if (code === 'ArrowLeft' || code === 'KeyA' || code === 'ArrowRight' || code === 'KeyD') {
      const it = menuItems()[game.menu.sel];
      if (it && it.cycle) { sfx.step(); it.cycle(code === 'ArrowLeft' || code === 'KeyA' ? -1 : 1); }
    } else if (code === 'Enter' || code === 'Space' || code === 'KeyE' || code === 'Action') menuActivate();
    else if ((code === 'Escape' || code === 'KeyP' || code === 'Pause') && game.menu.back) game.menu.back();
    else if (code === 'KeyM' || code === 'Mute') toggleMute();
  }
  function mainMenu() {
    const sv = loadSave();
    openMenu({
      id: 'main', top: 184,
      items: [
        { label: 'Naujas žaidimas', act: newGame },
        {
          label: sv ? `Tęsti: ${G.levels[sv.levelIndex].name} · ${sv.shards}/${TOTAL_SHARDS} · ${formatClock(sv.clock)}` : 'Tęsti',
          hidden: !sv, act: continueGame,
        },
        { label: 'Nustatymai', act: () => settingsMenu(mainMenu, true) },
        { label: 'Kaip žaisti', act: howToMenu },
        { label: `Grinčo trukdžiai (${G.disruptions.active().length})`, act: disruptionsMenu },
      ],
    });
  }

  function settingsMenu(back, canChangeDifficulty) {
    const st = game.settings;
    const order = ['easy', 'normal', 'hard'];
    openMenu({
      title: 'Nustatymai', back,
      lines: ['Lengvas: laikas eina lėčiau, bauda 10 min. Normalus: bauda 15 min. Sunkus: laikas bėga greičiau, bauda 20 min.'],
      items: [
        { label: 'Garsai', value: () => (st.sound ? 'Įjungti' : 'Išjungti'), cycle: () => { st.sound = !st.sound; applySettings(); saveSettings(); } },
        {
          label: 'Muzika', value: () => (st.music ? 'Įjungta' : 'Išjungta'),
          cycle: () => { st.music = !st.music; saveSettings(); G.audio.setMusic(st.music); },
        },
        {
          label: 'Grafikos kokybė', value: () => (st.quality === 'high' ? 'Aukšta' : 'Žema (greitesnė)'),
          cycle: () => { st.quality = st.quality === 'high' ? 'low' : 'high'; applySettings(); saveSettings(); },
        },
        {
          label: 'Sunkumas', value: () => diff().label + (canChangeDifficulty ? '' : ' 🔒'),
          cycle: (d) => {
            if (!canChangeDifficulty) { toast('Sunkumą galima keisti tik prieš pradedant žaidimą', '#ffd27a'); return; }
            const i = order.indexOf(st.difficulty);
            st.difficulty = order[(i + (d || 1) + order.length) % order.length];
            saveSettings();
          },
        },
        { label: 'Atgal', act: back },
      ],
    });
  }

  function howToMenu() {
    openMenu({
      title: 'Kaip žaisti', back: mainMenu,
      lines: [
        'Surink 12 žvaigždės šukių ir sunešk jas prie altoriaus Grinčo oloje iki Kūčių vidurnakčio.',
        '▲ / W – eiti pirmyn, ▼ / S – atgal, ◀ ▶ / A D – pasisukti (galima ir einant). Shift + ◀ ▶ – žingsnis į šoną.',
        'Telefone: brauk ← → – pasisukti, ↑ – eiti (laikyk pirštą – eis toliau), ↓ – atgal, bakstelėk – kalbėti.',
        'Tarpas / Enter – kalbėti, daužyti ledą užšalus, padėti / paimti dovaną. R – zona iš naujo. P / Esc – pauzė. M – garsas.',
        'Minižemėlapis viršuje dešinėje rodo šukes (geltona), vartus (violetinė) ir šešėlius (raudona).',
        'Ant ledo slysti, kol atsitrenki. Tiltai lūžta, kai nuo jų nulipi. Tamsoje saugokis šešėlių.',
        'Įkritus ar pagavus šešėliui – bauda ir grįžimas į zonos pradžią. Surinktos šukės lieka.',
        'Žaidimas išsaugomas kiekvienos zonos pradžioje – meniu gali spausti „Tęsti“.',
      ],
      items: [{ label: 'Atgal', act: mainMenu }],
    });
  }

  // Trukdžių daug – rodome puslapiais, kad sąrašas tilptų ekrane
  function disruptionsMenu(page) {
    const list = G.disruptions.active();
    const PER = 4, pages = Math.max(1, Math.ceil(list.length / PER));
    page = Math.max(0, Math.min(pages - 1, page || 0));
    const part = list.slice(page * PER, page * PER + PER);
    openMenu({
      title: pages > 1 ? `Grinčo trukdžiai · ${page + 1}/${pages}` : 'Grinčo trukdžiai', back: mainMenu,
      lines: part.length ? part.map(d => `Gruodžio ${d.day} d. – ${d.name}: ${d.description || ''}`) : ['Kol kas ramu...'],
      items: [
        { label: 'Kiti trukdžiai ›', hidden: page >= pages - 1, act: () => disruptionsMenu(page + 1) },
        { label: '‹ Ankstesni', hidden: page === 0, act: () => disruptionsMenu(page - 1) },
        { label: 'Atgal', act: mainMenu },
      ],
    });
  }

  function pauseMenu() {
    game.paused = true;
    openMenu({
      title: 'Pauzė', back: resume,
      items: [
        { label: 'Tęsti', act: resume },
        { label: 'Nustatymai', act: () => settingsMenu(pauseMenu, false) },
        { label: `Pradėti zoną iš naujo (−${RESTART_PENALTY_MIN} min)`, hidden: !game.level || game.level.theme === 'hub', act: () => { resume(); restartZone(); } },
        { label: 'Išsaugoti ir išeiti į meniu', act: saveAndQuit },
      ],
    });
  }
  function resume() { closeMenu(); game.paused = false; dirStack.length = 0; }
  function saveAndQuit() {
    writeSave();
    G.audio.stopMusic();
    toTitle();
    if (game.levelIndex > 0) toast('Išsaugota: tęsi nuo šios zonos pradžios', '#a8ffb0');
  }
  function toTitle() {
    game.state = 'title';
    game.paused = false;
    game.dialog = null;
    mainMenu();
  }
  function endMenu() {
    openMenu({
      id: 'end', top: 300,
      items: [
        { label: 'Žaisti dar kartą', act: newGame },
        { label: 'Į pagrindinį meniu', act: toTitle },
      ],
    });
  }

  // ---------- Pranešimai, dalelės ----------
  function toast(text, color, kind) {
    // tas pats pranešimas dar rodomas – tik pratęsiame jį, o ne dubliuojame
    const same = game.toasts.find(t => t.text === text);
    if (same) { same.t = Math.min(same.t, 0.25); return; }
    game.toasts.push({ text, color: color || '#fff', kind, t: 0, life: 2.8 });
    if (game.toasts.length > 3) game.toasts.shift();
  }
  function burst(tx, ty, color, n) {
    for (let i = 0; i < (n || 16); i++) {
      const a = Math.random() * Math.PI * 2, sp = 40 + Math.random() * 120;
      game.particles.push({
        x: tx * TILE + TILE / 2, y: ty * TILE + TILE / 2,
        vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 40,
        life: 0.6 + Math.random() * 0.5, t: 0, color: color || '#ffe27a', size: 2 + Math.random() * 2,
      });
    }
  }

  // ---------- Dialogai ----------
  function showDialog(pages, onClose) {
    game.dialog = { pages, i: 0, shown: 0, t: 0, onClose };
  }
  function updateDialog(dt) {
    const d = game.dialog;
    const page = d.pages[d.i];
    d.t += dt;
    const before = Math.floor(d.shown);
    d.shown = Math.min(page.text.length, d.shown + dt * 55);
    if (Math.floor(d.shown) !== before && Math.floor(d.shown) % 3 === 0) sfx.talk();
    if (consumeAction()) {
      if (d.shown < page.text.length) { d.shown = page.text.length; return; }
      d.i++;
      d.shown = 0;
      d.t = 0;
      if (d.i >= d.pages.length) {
        game.dialog = null;
        dirStack.length = 0;
        if (d.onClose) d.onClose();
      }
    }
  }

  // ---------- Zonos ----------
  function loadLevel(index) {
    game.levelIndex = index;
    game.level = G.levels[index];
    game.levelShards = 0;
    game.collectedHere = new Set();
    game.levelShardTotal = game.level.map.join('').split('*').length - 1;
    game.explored = new Set();
    buildGrid();
    game.player.safe = 0;
    G.disruptions.call('levelStart', game, game.level);
  }

  // Sukuria tinklelį iš žemėlapio (naudojama ir prisikeliant).
  function buildGrid() {
    const lvl = game.level;
    SOLID = G.disruptions.active().map(d => d.solid || '').join('');
    game.grid = lvl.map.map(r => r.split(''));
    game.enemies = [];
    for (let y = 0; y < ROWS; y++) {
      for (let x = 0; x < COLS; x++) {
        const c = game.grid[y][x];
        if (c === 'P') {
          game.grid[y][x] = '.';
          Object.assign(game.player, { x, y, fx: x, fy: y, startX: x, startY: y, t: 1, moving: false, dx: 0, dy: 1, turnCd: 0 });
        } else if (c === 'h' || c === 'v') {
          game.grid[y][x] = '.';
          const dx = c === 'h' ? 1 : 0, dy = c === 'v' ? 1 : 0;
          game.enemies.push({ x, y, fx: x, fy: y, t: 1, dx, dy, timer: Math.random() * ENEMY_STEP });
        } else if (c === '*' && game.collectedHere.has(x + ',' + y)) {
          game.grid[y][x] = '.';
        }
      }
    }
    game.player.safe = 1.0;
    game.player.face = startFacing();
  }

  // Pirmojo asmens režime elfas pradžioje žiūri ten, kur daugiausia laisvos vietos
  function startFacing() {
    const p = game.player;
    let best = { dx: 0, dy: 1 }, bestN = -1;
    for (const [dx, dy] of [[0, 1], [1, 0], [-1, 0], [0, -1]]) {
      let n = 0;
      for (let k = 1; k < 6; k++) {
        const t = game.grid[p.y + dy * k] && game.grid[p.y + dy * k][p.x + dx * k];
        if (!t || isBlocked(t) || isWater(t)) break;
        n++;
      }
      if (n > bestN) { bestN = n; best = { dx, dy }; }
    }
    return best;
  }

  function respawn() {
    buildGrid();
    G.disruptions.call('levelStart', game, game.level);
  }

  function restartZone() {
    if (!game.isPlaying() || game.level.theme === 'hub') return;
    game.stats.restarts++;
    addPenalty(RESTART_PENALTY_MIN, 'Zona iš naujo');
    respawn();
    toast(S.restarted);
  }

  function addPenalty(min, label) {
    if (!game.level || !game.level.clock) return;
    game.clock += min;
    toast(`${label ? label + ': ' : ''}−${min} min`, '#ff8a8a');
  }

  function nextLevel() {
    sfx.portal();
    game.api.flash('200,180,255', 0.5);
    const next = game.levelIndex + 1;
    if (next >= G.levels.length) return;
    loadLevel(next);
    game.zoneStart = { shards: game.shards, clock: game.clock };
    writeSave();
    const lvl = game.level;
    showDialog([{ who: lvl.name, text: lvl.hint || '' }]);
  }

  // ---------- Žaidėjas ----------
  function tryStep(dx, dy, slide) {
    const p = game.player;
    p.dx = dx; p.dy = dy;
    const nx = p.x + dx, ny = p.y + dy;
    const t = tileAt(nx, ny);
    if (isBlocked(t) || (isWater(t) && !slide)) {
      if (!slide && !(p.bumpT > 0)) {
        p.bumpT = 0.22;                 // kamera trumpam „atsitrenkia“
        if (t !== 'S' && t !== 'E' && game.time - (p.lastBump || -9) > 0.7) sfx.bump();
        p.lastBump = game.time;
      }
      if (!slide) bump(t);
      return false;
    }
    leaveTile(p.x, p.y);
    p.fx = p.x; p.fy = p.y;
    p.x = nx; p.y = ny;
    p.t = 0; p.moving = true; p.sliding = slide;
    // Trukdžiai gali pakeisti žingsnio trukmę (pvz. klampios pusnys)
    const step = { fromX: p.fx, fromY: p.fy, toX: nx, toY: ny, from: tileAt(p.fx, p.fy), to: t, slide, mul: 1, forced: nudging };
    G.disruptions.call('stepTime', game, step);
    p.dur = (slide ? SLIDE_TIME : WALK_TIME) * step.mul;
    if (!slide) {
      if (t === 'i') sfx.iceStep();
      else if (t === 'b') sfx.woodStep();
      else if (game.level.theme === 'cave') sfx.stoneStep();
      else if (t !== 'd') sfx.snowStep();
    }
    return true;
  }

  // Trukdžiai gali pastumti elfą vienu langeliu (vėjas, sniego gniūžtė). Saugiai: tik nuo
  // paprasto sniego ant paprasto sniego – niekada ant ledo, tiltų, vandens ar plono ledo,
  // todėl pastūmimas negali nei įmesti į vandenį, nei sulaužyti tilto galvosūkio.
  const NUDGE_FROM = '.g*', NUDGE_TO = '.dg*';
  let nudging = false;       // step.forced – žingsnis ne žaidėjo valia
  function nudge(dx, dy) {
    const p = game.player;
    if (p.moving || !game.isPlaying()) return false;
    const from = tileAt(p.x, p.y), to = tileAt(p.x + dx, p.y + dy);
    if (!NUDGE_FROM.includes(from) || !NUDGE_TO.includes(to) || isBlocked(to)) return false;
    nudging = true;
    try { return tryStep(dx, dy, false); } finally { nudging = false; }
  }

  function bump(t) {
    if (game.bumpCooldown > 0) return;
    if (t === 'S') { talkToSanta(); return; }
    if (t === 'E') {
      game.bumpCooldown = 1.2;
      sfx.locked();
      const baseOpen = game.level.theme === 'hub' ? game.talkedToSanta : game.levelShards >= game.levelShardTotal;
      toast(baseOpen && lockReason() ? lockReason() : game.level.theme === 'hub' ? S.exitLockedHub : S.exitLocked, '#ffd27a');
    }
  }

  function leaveTile(x, y) {
    if (tileAt(x, y) === 'b') {
      setTile(x, y, 'x');
      sfx.crack();
      burst(x, y, '#cfeefc', 10);
    }
  }

  function arrive() {
    const p = game.player;
    const t = tileAt(p.x, p.y);
    if (isWater(t)) { fall(); return; }
    if (t === '*') collectShard(p.x, p.y);
    if (t === 'E' && exitOpen()) { nextLevel(); return; }
    if (t === 'A') {
      if (game.shards >= TOTAL_SHARDS && !lockReason()) { win(); return; }
      if (game.bumpCooldown <= 0) { toast(game.shards >= TOTAL_SHARDS ? lockReason() : S.altarLocked, '#ffd27a'); game.bumpCooldown = 1.5; }
    }
    if (t === 'i') {
      if (tryStep(p.dx, p.dy, true)) { if (Math.random() < 0.4) sfx.slide(); }
    }
  }

  function collectShard(x, y) {
    setTile(x, y, '.');
    game.collectedHere.add(x + ',' + y);
    game.shards++;
    game.levelShards++;
    sfx.shard();
    burst(x, y, '#ffe27a', 26);
    game.api.flash('255,240,180', 0.35);
    G.disruptions.call('onShard', game);
    const n = game.shards;
    const zoneDone = game.levelShards >= game.levelShardTotal;
    showDialog([{ who: `Šukės atsiminimas · ${n}/${TOTAL_SHARDS}`, text: S.memories[n - 1] || '...' }], () => {
      if (zoneDone && game.level.theme !== 'cave') {
        if (lockReason()) toast('Visos šukės surinktos! ' + lockReason(), '#ffd27a');
        else { sfx.open(); toast(S.zoneDone, '#a8ffb0'); }
      }
      if (zoneDone && game.level.theme === 'cave') { sfx.open(); toast('Visos šukės surinktos! Nešk jas prie altoriaus.', '#a8ffb0'); }
    });
  }

  function fall() {
    sfx.splash();
    burst(game.player.x, game.player.y, '#8fd3ff', 22);
    game.stats.falls++;
    game.api.shake(0.3);
    toast(S.fell, '#8fd3ff');
    addPenalty(diff().penalty);
    G.disruptions.call('onFall', game);
    respawn();
  }

  function caught() {
    sfx.caught();
    game.stats.caught++;
    game.api.shake(0.4);
    game.api.flash('120,40,160', 0.4);
    toast(S.caught, '#d9a8ff');
    addPenalty(diff().penalty);
    G.disruptions.call('onCaught', game);
    respawn();
  }

  function talkToSanta() {
    if (!game.talkedToSanta) {
      showDialog(S.santa, () => {
        game.talkedToSanta = true;
        sfx.open();
        toast('Vartai atidaryti! Jie – rytinėje kiemo pusėje.', '#a8ffb0');
      });
    } else {
      showDialog(S.santaAgain);
    }
  }

  function interact() {
    // Kalbėtis su Kalėdų Seneliu, jei jis šalia
    const p = game.player;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      if (tileAt(p.x + dx, p.y + dy) === 'S') { talkToSanta(); return; }
    }
  }

  function updatePlayer(dt) {
    const p = game.player;
    if (p.safe > 0) p.safe -= dt;
    if (p.moving) {
      p.t += dt / p.dur;
      if (p.t >= 1) { p.t = 1; p.moving = false; arrive(); }
    }
    if (p.turnCd > 0) p.turnCd -= dt;
    if (p.bumpT > 0) p.bumpT -= dt;
    if (game.isPlaying()) {
      const held = currentDir();
      const d = held || bufferedDir();
      if (!d) p.turnCd = 0;
      if (d && relativeControls()) {
        // Pirmasis asmuo: ▲ – pirmyn, ▼ – atgal, ◀ ▶ – pasisukti (galima ir einant),
        // Shift + ◀ ▶ – žingsnis į šoną. Trukdžiai (apversti ženklai) sukeičia kairę su dešine.
        const mv = { dx: d[0], dy: d[1] };
        G.disruptions.call('modifyInput', game, mv);
        if (mv.block) {
          pressBuf = null;          // trukdis neleidžia judėti (pvz. elfas užšalęs)
        } else if (mv.dx !== 0 && !shiftHeld) {
          if (p.turnCd <= 0) {
            const f = p.face;
            p.face = mv.dx > 0 ? { dx: -f.dy, dy: f.dx } : { dx: f.dy, dy: -f.dx };
            p.turnCd = 0.24;
            pressBuf = null;
            sfx.turn();
          }
        } else if (!p.moving) {
          let sx, sy;
          if (mv.dx !== 0) { sx = -p.face.dy * mv.dx; sy = p.face.dx * mv.dx; }   // į šoną
          else { const k = -mv.dy; sx = p.face.dx * k; sy = p.face.dy * k; }      // pirmyn / atgal
          tryStep(sx, sy, false);
          pressBuf = null;
        }
      } else if (d && !p.moving) {
        // atsarginis 2D: rodyklės veda tiesiai į tą pusę
        const mv = { dx: d[0], dy: d[1] };
        G.disruptions.call('modifyInput', game, mv);
        if (!mv.block) tryStep(mv.dx, mv.dy, false);
        pressBuf = null;
      }
    }
    // ištyrinėti langeliai (minižemėlapiui)
    const r = game.level.dark ? 2 : 99;
    for (let y = Math.max(0, p.y - r); y <= Math.min(ROWS - 1, p.y + r); y++) {
      for (let x = Math.max(0, p.x - r); x <= Math.min(COLS - 1, p.x + r); x++) game.explored.add(y * COLS + x);
    }
  }
  function relativeControls() { return is3d(); }
  game.relativeControls = relativeControls;

  // ---------- Šešėliai ----------
  function enemyBlocked(x, y) {
    const t = tileAt(x, y);
    return isBlocked(t) || isWater(t) || t === 'E' || t === 'A';
  }
  function updateEnemies(dt) {
    for (const e of game.enemies) {
      if (e.t < 1) e.t = Math.min(1, e.t + dt / (ENEMY_STEP * 0.9));
      e.timer += dt;
      if (e.timer >= ENEMY_STEP) {
        e.timer -= ENEMY_STEP;
        if (enemyBlocked(e.x + e.dx, e.y + e.dy)) { e.dx = -e.dx; e.dy = -e.dy; }
        if (!enemyBlocked(e.x + e.dx, e.y + e.dy)) {
          e.fx = e.x; e.fy = e.y; e.x += e.dx; e.y += e.dy; e.t = 0;
        }
      }
    }
  }
  function checkEnemies() {
    const p = game.player;
    if (p.safe > 0) return;
    const px = lerp(p.fx, p.x, p.t), py = lerp(p.fy, p.y, p.t);
    for (const e of game.enemies) {
      const ex = lerp(e.fx, e.x, e.t), ey = lerp(e.fy, e.y, e.t);
      if (Math.abs(ex - px) < 0.6 && Math.abs(ey - py) < 0.6) { caught(); return; }
    }
  }

  // ---------- Žaidimo eiga ----------
  function resetRun() {
    Object.assign(game, {
      shards: 0, clock: START_MIN, talkedToSanta: false, ending: null, endingReady: false,
      paused: false, stats: { falls: 0, caught: 0, restarts: 0 }, toasts: [], dialog: null, endingShownAt: 0,
    });
    game.zoneStart = { shards: 0, clock: START_MIN };
    dirStack.length = 0;
    G.disruptions.call('newGame', game);
  }

  // Naujas žaidimas: kino įžanga (žvaigždė sudūžta), tada dirbtuvės
  function newGame() {
    resetRun();
    clearSave();
    closeMenu();
    game.state = 'intro';
    G.audio.startMusic();
    showDialog(S.intro, startPlay);
  }
  function startPlay() {
    game.state = 'play';
    loadLevel(0);
    toast('Eik pasikalbėti su Kalėdų Seneliu (trobelė kiemo viduryje).', '#ffd27a');
  }
  function continueGame() {
    const sv = loadSave();
    if (!sv) return;
    resetRun();
    closeMenu();
    if (sv.difficulty && DIFFICULTY[sv.difficulty]) game.settings.difficulty = sv.difficulty;
    game.shards = sv.shards;
    game.clock = sv.clock;
    if (sv.stats) game.stats = sv.stats;
    game.talkedToSanta = true;
    game.state = 'play';
    loadLevel(sv.levelIndex);
    game.zoneStart = { shards: sv.shards, clock: sv.clock };
    G.audio.startMusic();
    showDialog([{ who: game.level.name, text: 'Tęsiame nuo zonos pradžios. ' + (game.level.hint || '') }]);
  }
  // senas pavadinimas (testams ir atgaliniam suderinamumui)
  function startGame() { newGame(); }
  game.api.newGame = newGame;

  function win() {
    game.state = 'ending';
    game.ending = 'win';
    sfx.win();
    game.api.flash('255,240,180', 1.2);
    const left = Math.max(0, Math.floor(END_MIN - game.clock));
    try {
      const best = Number(localStorage.getItem('pavogta-zvaigzde-best') || -1);
      if (left > best) localStorage.setItem('pavogta-zvaigzde-best', String(left));
    } catch (e) { /* naršyklė neleidžia saugoti – nieko tokio */ }
    G.disruptions.call('onWin', game);
    clearSave();
    showDialog(S.winEnding, () => { game.endingReady = true; endMenu(); });
  }

  function lose() {
    game.state = 'ending';
    game.ending = 'lose';
    sfx.lose();
    clearSave();
    showDialog(S.loseEnding, () => { game.endingReady = true; endMenu(); });
  }

  function update(dt) {
    game.time += dt;
    if (game.menu) game.menu.t = (game.menu.t || 0) + dt;
    if (game.bumpCooldown > 0) game.bumpCooldown -= dt;
    if (game.shakeT > 0) game.shakeT -= dt;
    if (game.flashT > 0) game.flashT -= dt;
    updateSnow(dt);
    for (const pt of game.particles) { pt.t += dt; pt.x += pt.vx * dt; pt.y += pt.vy * dt; pt.vy += 160 * dt; }
    game.particles = game.particles.filter(pt => pt.t < pt.life);
    for (const t of game.toasts) t.t += dt;
    game.toasts = game.toasts.filter(t => t.t < t.life);

    if (game.dialog) { updateDialog(dt); return; }
    if (game.menu) { actionQueued = false; return; }      // meniu turi savo valdymą
    if (game.state !== 'play') { actionQueued = false; return; }
    if (game.paused) return;

    if (game.level.clock) {
      const before = Math.floor(game.clock);
      const rate = { mul: 1 };            // trukdžiai gali pagreitinti / sulėtinti laiką
      G.disruptions.call('clockRate', game, rate);
      game.clock += dt / diff().sec * rate.mul;
      if (END_MIN - game.clock < 30 && Math.floor(game.clock) !== before) sfx.tick();
      if (game.clock >= END_MIN) { game.clock = END_MIN; lose(); return; }
    }
    // veiksmo mygtuką pirmiausia gali „pasiimti“ trukdis (onAction grąžina true)
    if (consumeAction() && !G.disruptions.first('onAction', game)) interact();
    game.lightMul = 1;          // trukdžiai gali pritemdyti žibintą (pvz. šikšnosparniai)
    updatePlayer(dt);
    updateEnemies(dt);
    checkEnemies();
    G.disruptions.call('update', game, dt);
  }

  // ---------- Sniegas ----------
  for (let i = 0; i < 90; i++) {
    game.snow.push({ x: Math.random() * W, y: Math.random() * H, r: 0.6 + Math.random() * 1.8, s: 15 + Math.random() * 35, w: Math.random() * 6 });
  }
  function updateSnow(dt) {
    for (const f of game.snow) {
      f.y += f.s * dt;
      f.x += Math.sin(game.time + f.w) * 8 * dt;
      if (f.y > H) { f.y = -4; f.x = Math.random() * W; }
    }
  }
  function drawSnow() {
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    for (const f of game.snow) { ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2); ctx.fill(); }
  }

  // ---------- Piešimas: plytelės ----------
  const THEMES = {
    hub:     { floor: '#eef3fa', speck: '#d5e0ee', wall: '#7a4a2b', wallTop: '#f4f8ff', wood: true, tree: '#1f6b3a' },
    lake:    { floor: '#eef3fa', speck: '#d5e0ee', wall: '#5d6b80', wallTop: '#f4f8ff', tree: '#1f6b3a', ice: '#bfe6f7', water: '#123a63' },
    forest:  { floor: '#dde6f0', speck: '#c4d0de', wall: '#2f3d33', wallTop: '#e8eef6', tree: '#174a2c', magic: true },
    bridges: { floor: '#e8eef6', speck: '#cfd9e6', wall: '#4a5568', wallTop: '#f4f8ff', water: '#0e2a4d', bridge: '#a9d6ee' },
    cave:    { floor: '#3a3f52', speck: '#2e3243', wall: '#1b1e2c', wallTop: '#2d3247', ice: '#6fa8c9', water: '#081426', bridge: '#7fb3cf', tree: '#174a2c' },
  };

  function drawFloor(x, y, th) {
    const px = x * TILE, py = y * TILE;
    ctx.fillStyle = th.floor;
    ctx.fillRect(px, py, TILE, TILE);
    ctx.fillStyle = th.speck;
    for (let i = 0; i < 3; i++) {
      const hx = hash(x * 3 + i, y * 7 - i);
      const hy = hash(y * 5 + i, x * 2 + i);
      ctx.fillRect(px + hx * (TILE - 3), py + hy * (TILE - 3), 2, 2);
    }
  }

  function drawWall(x, y, th) {
    const px = x * TILE, py = y * TILE;
    ctx.fillStyle = th.wall;
    ctx.fillRect(px, py, TILE, TILE);
    if (th.wood) {
      ctx.strokeStyle = 'rgba(0,0,0,0.25)';
      ctx.lineWidth = 1;
      for (let i = 1; i < 4; i++) { ctx.beginPath(); ctx.moveTo(px, py + i * 8 + 0.5); ctx.lineTo(px + TILE, py + i * 8 + 0.5); ctx.stroke(); }
    } else {
      ctx.fillStyle = 'rgba(255,255,255,0.06)';
      ctx.fillRect(px + 3 + hash(x, y) * 10, py + 10 + hash(y, x) * 10, 10, 6);
    }
    // sniego kepurė, jei virš sienos nėra sienos
    if (tileAt(x, y - 1) !== '#') {
      ctx.fillStyle = th.wallTop;
      ctx.fillRect(px, py, TILE, 6);
      ctx.beginPath();
      for (let i = 0; i <= 4; i++) ctx.arc(px + i * 8, py + 6, 3, 0, Math.PI);
      ctx.fill();
    }
  }

  function drawTree(x, y, th) {
    drawFloor(x, y, th);
    const cx = x * TILE + TILE / 2, by = y * TILE + TILE - 3;
    const sway = th.magic ? Math.sin(game.time * 1.5 + x + y) * 1.5 : 0;
    ctx.fillStyle = '#5a3a22';
    ctx.fillRect(cx - 3, by - 6, 6, 6);
    for (let i = 0; i < 3; i++) {
      const w = 26 - i * 6, top = by - 10 - i * 7;
      ctx.fillStyle = th.tree;
      ctx.beginPath();
      ctx.moveTo(cx - w / 2 + sway * i * 0.3, top + 8);
      ctx.lineTo(cx + sway * i, top - 6);
      ctx.lineTo(cx + w / 2 + sway * i * 0.3, top + 8);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      ctx.fillRect(cx - w / 2 + 3 + sway * i * 0.3, top + 6, w - 6, 2);
    }
    if (th.magic) {
      ctx.fillStyle = `rgba(190,140,255,${0.25 + 0.2 * Math.sin(game.time * 3 + x * 2)})`;
      ctx.beginPath(); ctx.arc(cx + 6, by - 20, 1.6, 0, Math.PI * 2); ctx.fill();
    }
  }

  function drawIce(x, y, th) {
    const px = x * TILE, py = y * TILE;
    ctx.fillStyle = th.ice || '#bfe6f7';
    ctx.fillRect(px, py, TILE, TILE);
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.lineWidth = 1.5;
    const o = hash(x, y) * 14;
    ctx.beginPath(); ctx.moveTo(px + 4 + o, py + 6); ctx.lineTo(px + 12 + o, py + 2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(px + 2, py + 24 - o / 2); ctx.lineTo(px + 10, py + 20 - o / 2); ctx.stroke();
    ctx.strokeStyle = 'rgba(80,140,180,0.25)';
    ctx.strokeRect(px + 0.5, py + 0.5, TILE - 1, TILE - 1);
  }

  function drawWater(x, y, th) {
    const px = x * TILE, py = y * TILE;
    ctx.fillStyle = th.water || '#123a63';
    ctx.fillRect(px, py, TILE, TILE);
    ctx.strokeStyle = 'rgba(160,210,255,0.25)';
    ctx.lineWidth = 1.5;
    for (let i = 0; i < 2; i++) {
      const yy = py + 10 + i * 12;
      ctx.beginPath();
      for (let k = 0; k <= TILE; k += 4) {
        const wy = yy + Math.sin(game.time * 2 + (px + k) * 0.15 + i * 2) * 2;
        if (k === 0) ctx.moveTo(px + k, wy); else ctx.lineTo(px + k, wy);
      }
      ctx.stroke();
    }
  }

  function drawBridge(x, y, th, cracked) {
    drawWater(x, y, th);
    const px = x * TILE, py = y * TILE;
    const isB = (c) => c === 'b' || c === 'x';
    const horizontal = isB(tileAt(x - 1, y)) || isB(tileAt(x + 1, y)) || !(isB(tileAt(x, y - 1)) || isB(tileAt(x, y + 1)));
    ctx.fillStyle = th.bridge || '#a9d6ee';
    for (let i = 0; i < 4; i++) {
      if (horizontal) ctx.fillRect(px + i * 8 + 1, py + 4, 6, TILE - 8);
      else ctx.fillRect(px + 4, py + i * 8 + 1, TILE - 8, 6);
    }
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    if (horizontal) ctx.fillRect(px, py + 4, TILE, 2); else ctx.fillRect(px + 4, py, 2, TILE);
    if (cracked) {
      ctx.strokeStyle = 'rgba(20,40,70,0.9)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(px + 6, py + 6); ctx.lineTo(px + 14, py + 15); ctx.lineTo(px + 11, py + 24);
      ctx.moveTo(px + 14, py + 15); ctx.lineTo(px + 25, py + 12);
      ctx.stroke();
    }
  }

  function drawBroken(x, y, th) {
    drawWater(x, y, th);
    const px = x * TILE, py = y * TILE;
    ctx.fillStyle = th.bridge || '#a9d6ee';
    const b = Math.sin(game.time * 2 + x) * 2;
    ctx.save();
    ctx.translate(px + 10, py + 12 + b); ctx.rotate(0.4); ctx.fillRect(-5, -3, 10, 5); ctx.restore();
    ctx.save();
    ctx.translate(px + 22, py + 22 - b); ctx.rotate(-0.6); ctx.fillRect(-4, -2, 8, 4); ctx.restore();
  }

  function drawFootprints(x, y, th) {
    drawFloor(x, y, th);
    const px = x * TILE, py = y * TILE;
    // ilgas žalias pėdsakas su nagais, aplink – pajuodęs sniegas
    const pr = (ox, oy) => {
      ctx.fillStyle = 'rgba(25,25,30,0.28)';
      ctx.beginPath(); ctx.ellipse(px + ox, py + oy, 6, 9, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#3f8a35';
      ctx.beginPath(); ctx.ellipse(px + ox, py + oy + 2, 2.6, 5.5, 0, 0, Math.PI * 2); ctx.fill();
      for (let k = -1; k <= 1; k++) { // aštrūs nagai
        const bx = px + ox + k * 2.4, by = py + oy - 3;
        ctx.beginPath(); ctx.moveTo(bx - 1.2, by); ctx.lineTo(bx + k * 1.5, by - 6); ctx.lineTo(bx + 1.2, by); ctx.fill();
      }
    };
    pr(10, 14); pr(22, 26);
  }

  function drawStarShape(cx, cy, r1, r2, rot) {
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const r = i % 2 ? r2 : r1;
      const a = rot + i * Math.PI / 5 - Math.PI / 2;
      ctx.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
    }
    ctx.closePath();
  }

  function drawShard(x, y, th) {
    drawFloor(x, y, th);
    const cx = x * TILE + TILE / 2, cy = y * TILE + TILE / 2 + Math.sin(game.time * 3 + x) * 2;
    const g = ctx.createRadialGradient(cx, cy, 1, cx, cy, 16);
    g.addColorStop(0, 'rgba(255,240,150,0.9)');
    g.addColorStop(1, 'rgba(255,220,80,0)');
    ctx.fillStyle = g;
    ctx.fillRect(cx - 16, cy - 16, 32, 32);
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(Math.sin(game.time * 2 + y) * 0.4);
    ctx.fillStyle = '#ffe066';
    ctx.strokeStyle = '#fff6c2';
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(0, -9); ctx.lineTo(6, -1); ctx.lineTo(2, 9); ctx.lineTo(-5, 3); ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.restore();
    // žybsnis
    const s = (Math.sin(game.time * 5 + x * 3) + 1) / 2;
    ctx.fillStyle = `rgba(255,255,255,${s})`;
    ctx.fillRect(cx + 5, cy - 9, 2, 2);
  }

  function drawExit(x, y, th) {
    drawFloor(x, y, th);
    const px = x * TILE, py = y * TILE, cx = px + TILE / 2;
    const open = exitOpen();
    ctx.fillStyle = '#4a3b2a';
    ctx.fillRect(px + 3, py + 6, 4, TILE - 6);
    ctx.fillRect(px + TILE - 7, py + 6, 4, TILE - 6);
    ctx.beginPath(); ctx.arc(cx, py + 10, 13, Math.PI, 0); ctx.lineWidth = 4; ctx.strokeStyle = '#4a3b2a'; ctx.stroke();
    if (open) {
      const g = ctx.createRadialGradient(cx, py + 18, 1, cx, py + 18, 14);
      g.addColorStop(0, 'rgba(255,255,255,0.95)');
      g.addColorStop(0.5, `rgba(180,140,255,${0.6 + 0.3 * Math.sin(game.time * 4)})`);
      g.addColorStop(1, 'rgba(120,80,220,0.2)');
      ctx.fillStyle = g;
      ctx.fillRect(px + 7, py + 8, TILE - 14, TILE - 8);
    } else {
      ctx.fillStyle = '#2a2230';
      ctx.fillRect(px + 7, py + 8, TILE - 14, TILE - 8);
      ctx.fillStyle = '#d9b44a';
      ctx.fillRect(cx - 4, py + 18, 8, 7);
      ctx.strokeStyle = '#d9b44a'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(cx, py + 18, 3, Math.PI, 0); ctx.stroke();
    }
  }

  function drawAltar(x, y, th) {
    drawFloor(x, y, th);
    const px = x * TILE, py = y * TILE, cx = px + TILE / 2;
    ctx.fillStyle = '#8a8fa8';
    ctx.fillRect(px + 6, py + 18, TILE - 12, 12);
    ctx.fillStyle = '#b5bad0';
    ctx.fillRect(px + 4, py + 16, TILE - 8, 4);
    const ready = game.shards >= TOTAL_SHARDS;
    const pulse = 0.5 + 0.5 * Math.sin(game.time * 3);
    if (ready) {
      const g = ctx.createRadialGradient(cx, py + 8, 1, cx, py + 8, 20);
      g.addColorStop(0, `rgba(255,240,150,${0.6 + 0.4 * pulse})`);
      g.addColorStop(1, 'rgba(255,220,80,0)');
      ctx.fillStyle = g;
      ctx.fillRect(px - 8, py - 12, TILE + 16, TILE);
    }
    drawStarShape(cx, py + 8, 9, 4, 0);
    ctx.strokeStyle = ready ? '#ffe066' : 'rgba(255,255,255,0.4)';
    ctx.lineWidth = 1.5;
    ctx.setLineDash(ready ? [] : [2, 2]);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  function drawSanta(x, y, th) {
    drawFloor(x, y, th);
    const cx = x * TILE + TILE / 2, cy = y * TILE + TILE / 2 + Math.sin(game.time * 2) * 0.8;
    ctx.fillStyle = '#c62f2f';
    ctx.beginPath(); ctx.ellipse(cx, cy + 7, 10, 9, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#2b1a10';
    ctx.fillRect(cx - 10, cy + 6, 20, 3);
    ctx.fillStyle = '#f2c9a5';
    ctx.beginPath(); ctx.arc(cx, cy - 4, 6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.ellipse(cx, cy + 1, 6, 5, 0, 0, Math.PI); ctx.fill();
    ctx.fillStyle = '#c62f2f';
    ctx.beginPath(); ctx.moveTo(cx - 7, cy - 7); ctx.lineTo(cx + 8, cy - 15); ctx.lineTo(cx + 7, cy - 7); ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.fillRect(cx - 7, cy - 9, 14, 3);
    ctx.beginPath(); ctx.arc(cx + 8, cy - 15, 2.2, 0, Math.PI * 2); ctx.fill();
    if (!game.talkedToSanta && game.state === 'play') {
      ctx.fillStyle = '#ffd24a';
      ctx.font = `bold 14px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText('!', cx, y * TILE - 4 + Math.sin(game.time * 5) * 2);
    }
  }

  function drawTiles() {
    const th = THEMES[game.level.theme] || THEMES.hub;
    const p = game.player;
    for (let y = 0; y < ROWS; y++) {
      for (let x = 0; x < COLS; x++) {
        const t = game.grid[y][x];
        switch (t) {
          case '#': drawWall(x, y, th); break;
          case 'T': drawTree(x, y, th); break;
          case 'i': drawIce(x, y, th); break;
          case '~': drawWater(x, y, th); break;
          case 'x': drawBroken(x, y, th); break;
          case 'b': drawBridge(x, y, th, p.x === x && p.y === y); break;
          case 'g': drawFootprints(x, y, th); break;
          case '*': drawShard(x, y, th); break;
          case 'E': drawExit(x, y, th); break;
          case 'A': drawAltar(x, y, th); break;
          case 'S': drawSanta(x, y, th); break;
          default:
            drawFloor(x, y, th);
            // nauji trukdžių langeliai (pvz. 'd' – pusnis) piešiami ant sniego
            if (t !== '.' && t !== 'P') G.disruptions.call('drawTile', game, ctx, x, y, t);
        }
      }
    }
  }

  // ---------- Piešimas: veikėjai ----------
  function drawElf(px, py, p) {
    const moving = p.moving;
    const bob = moving && !p.sliding ? Math.abs(Math.sin(p.t * Math.PI)) * -2 : 0;
    const cx = px + TILE / 2, cy = py + TILE / 2 + bob;
    // šešėlis
    ctx.fillStyle = 'rgba(0,0,0,0.2)';
    ctx.beginPath(); ctx.ellipse(cx, py + TILE - 4, 8, 3, 0, 0, Math.PI * 2); ctx.fill();
    // kūnas
    ctx.fillStyle = '#2e8b3e';
    ctx.beginPath(); ctx.ellipse(cx, cy + 6, 7, 8, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#c62f2f'; // šalikas
    ctx.fillRect(cx - 6, cy - 1, 12, 3);
    ctx.fillStyle = '#f0c040';  // diržo sagtis
    ctx.fillRect(cx - 2, cy + 6, 4, 3);
    // galva
    ctx.fillStyle = '#f2c9a5';
    ctx.beginPath(); ctx.arc(cx, cy - 6, 6, 0, Math.PI * 2); ctx.fill();
    // ausys
    ctx.beginPath(); ctx.moveTo(cx - 6, cy - 7); ctx.lineTo(cx - 10, cy - 10); ctx.lineTo(cx - 5, cy - 4); ctx.fill();
    ctx.beginPath(); ctx.moveTo(cx + 6, cy - 7); ctx.lineTo(cx + 10, cy - 10); ctx.lineTo(cx + 5, cy - 4); ctx.fill();
    // akys pagal kryptį
    if (p.dy !== -1) {
      ctx.fillStyle = '#222';
      const ox = p.dx * 2;
      ctx.fillRect(cx - 3 + ox, cy - 7, 2, 2);
      ctx.fillRect(cx + 1 + ox, cy - 7, 2, 2);
    }
    // kepurė
    ctx.fillStyle = '#2e8b3e';
    const tip = Math.sin(game.time * 4) * 1.5 - p.dx * 3;
    ctx.beginPath(); ctx.moveTo(cx - 7, cy - 9); ctx.lineTo(cx + 7, cy - 9); ctx.lineTo(cx + 3 + tip, cy - 21); ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.fillRect(cx - 7, cy - 10, 14, 3);
    ctx.fillStyle = '#ffd24a';
    ctx.beginPath(); ctx.arc(cx + 3 + tip, cy - 21, 2.2, 0, Math.PI * 2); ctx.fill();
  }

  function drawShadow(e) {
    const px = lerp(e.fx, e.x, e.t) * TILE, py = lerp(e.fy, e.y, e.t) * TILE;
    const cx = px + TILE / 2, cy = py + TILE / 2;
    const g = ctx.createRadialGradient(cx, cy, 2, cx, cy, 18);
    g.addColorStop(0, 'rgba(110,40,150,0.5)');
    g.addColorStop(1, 'rgba(40,0,60,0)');
    ctx.fillStyle = g;
    ctx.fillRect(cx - 18, cy - 18, 36, 36);
    ctx.fillStyle = 'rgba(15,5,25,0.92)';
    ctx.beginPath();
    ctx.arc(cx, cy - 2, 10, Math.PI, 0);
    for (let k = 0; k <= 4; k++) {
      const xx = cx + 10 - k * 5;
      ctx.lineTo(xx, cy + 10 + Math.sin(game.time * 8 + k) * 2 * (k % 2 ? 1 : -1));
    }
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#7dff6a';
    const ox = e.dx * 2, oy = e.dy * 2;
    ctx.fillRect(cx - 5 + ox, cy - 4 + oy, 3, 3);
    ctx.fillRect(cx + 2 + ox, cy - 4 + oy, 3, 3);
  }

  function drawDarkness() {
    const r = game.level.dark * TILE * (game.lightMul == null ? 1 : game.lightMul);
    if (!r) return;
    const p = game.player;
    const px = (lerp(p.fx, p.x, p.t) + 0.5) * TILE, py = (lerp(p.fy, p.y, p.t) + 0.5) * TILE;
    dctx.setTransform(SCALE, 0, 0, SCALE, 0, 0);
    dctx.globalCompositeOperation = 'source-over';
    dctx.clearRect(0, 0, W, H);
    dctx.fillStyle = 'rgba(4,6,18,0.94)';
    dctx.fillRect(0, 0, W, H);
    dctx.globalCompositeOperation = 'destination-out';
    const flick = 1 + Math.sin(game.time * 7) * 0.02;
    const cut = (x, y, rad, a) => {
      const g = dctx.createRadialGradient(x, y, 0, x, y, rad);
      g.addColorStop(0, `rgba(0,0,0,${a})`);
      g.addColorStop(0.55, `rgba(0,0,0,${a})`);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      dctx.fillStyle = g;
      dctx.beginPath(); dctx.arc(x, y, rad, 0, Math.PI * 2); dctx.fill();
    };
    cut(px, py, r * flick, 1);
    for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
      const t = game.grid[y][x];
      if (t === '*') cut((x + 0.5) * TILE, (y + 0.5) * TILE, TILE * 0.9, 0.75);
      if ((t === 'E' && exitOpen()) || t === 'A') cut((x + 0.5) * TILE, (y + 0.5) * TILE, TILE * 1.1, 0.6);
    }
    for (const e of game.enemies) {
      cut((lerp(e.fx, e.x, e.t) + 0.5) * TILE, (lerp(e.fy, e.y, e.t) + 0.5) * TILE, TILE * 0.45, 0.5);
    }
    ctx.drawImage(dark, 0, 0, W, H);
  }

  // ---------- Piešimas: sąsaja ----------
  function wrapText(text, maxW) {
    const words = text.split(' ');
    const lines = [];
    let line = '';
    for (const w of words) {
      const test = line ? line + ' ' + w : w;
      if (ctx.measureText(test).width > maxW && line) { lines.push(line); line = w; }
      else line = test;
    }
    if (line) lines.push(line);
    return lines;
  }

  // Minižemėlapis 3D kameroms (ypač pirmuoju asmeniu). Tamsiose zonose rodo tik ištyrinėtą dalį.
  const MINI_COL = {
    '#': '#5a6378', 'T': '#2f6b3a', '.': '#dfe7f2', 'g': '#dfe7f2', 'd': '#ffffff', 'i': '#8fd0f0',
    '~': '#163a66', 'x': '#163a66', 'b': '#a9d6ee', 'S': '#d23a3a', 'A': '#d9b44a',
  };
  function drawMinimap() {
    const s = 6, mw = COLS * s, mh = ROWS * s;
    const x0 = W - mw - 14, y0 = 48;
    panel(x0 - 6, y0 - 6, mw + 12, mh + 12, { r: 10, shadow: 10, alpha: 0.95 });
    const dark = !!game.level.dark;
    for (let y = 0; y < ROWS; y++) {
      for (let x = 0; x < COLS; x++) {
        if (dark && !game.explored.has(y * COLS + x)) continue;
        const t = game.grid[y][x];
        let c = MINI_COL[t] || MINI_COL['.'];
        if (t === 'E') c = exitOpen() ? '#b48cff' : '#4a3b5a';
        ctx.fillStyle = c;
        ctx.globalAlpha = t === '#' ? 0.8 : 0.9;
        ctx.fillRect(x0 + x * s, y0 + y * s, s, s);
        if (t === '*' && Math.floor(game.time * 3) % 2 === 0) {
          ctx.fillStyle = '#ffd24a';
          ctx.fillRect(x0 + x * s - 1, y0 + y * s - 1, s + 2, s + 2);
        }
      }
    }
    ctx.globalAlpha = 1;
    G.disruptions.call('minimap', game, ctx, x0, y0, s);   // trukdžiai gali pažymėti savo daiktus
    const p = game.player;
    for (const e of game.enemies) {
      if (dark && Math.max(Math.abs(e.x - p.x), Math.abs(e.y - p.y)) > 3) continue;
      ctx.fillStyle = '#ff4a5a';
      ctx.fillRect(x0 + (e.fx + (e.x - e.fx) * e.t) * s + 1, y0 + (e.fy + (e.y - e.fy) * e.t) * s + 1, s - 2, s - 2);
    }
    // elfas – rodyklė žiūrėjimo kryptimi
    const px = x0 + ((p.fx + (p.x - p.fx) * p.t) + 0.5) * s, py = y0 + ((p.fy + (p.y - p.fy) * p.t) + 0.5) * s;
    const f = is3d() ? p.face : { dx: p.dx, dy: p.dy };
    const a = Math.atan2(f.dy, f.dx);
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(a);
    ctx.fillStyle = '#3cff7a';
    ctx.strokeStyle = '#08200f';
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(6, 0); ctx.lineTo(-4, -4); ctx.lineTo(-2, 0); ctx.lineTo(-4, 4); ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.restore();
  }

  // =================================================================
  // UI DIZAINAS – vienodas stilius visiems langams: stiklinės plokštės,
  // apvalinti kampai, aukso akcentas, ikonos ir klavišų užuominos.
  // =================================================================
  const UI = {
    text: '#eef3ff', sub: '#9fb0d4', gold: '#f2c94c', goldHi: '#ffe08a',
    red: '#ff6b6b', green: '#5ee38f', blue: '#6fc3ff', purple: '#c39bff',
  };
  function rr(x, y, w, h, r) {
    r = Math.min(r, h / 2, w / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }
  // Stiklinė plokštė su šešėliu, švelniu gradientu ir šviesia viršutine briauna
  function panel(x, y, w, h, o) {
    o = o || {};
    const r = o.r == null ? 12 : o.r, a = o.alpha == null ? 1 : o.alpha;
    ctx.save();
    ctx.globalAlpha *= a;
    ctx.shadowColor = 'rgba(0,0,0,0.45)';
    ctx.shadowBlur = o.shadow == null ? 18 : o.shadow;
    ctx.shadowOffsetY = 5;
    rr(x, y, w, h, r);
    const g = ctx.createLinearGradient(0, y, 0, y + h);
    g.addColorStop(0, o.top || 'rgba(26,34,70,0.93)');
    g.addColorStop(1, o.bottom || 'rgba(10,14,34,0.95)');
    ctx.fillStyle = g;
    ctx.fill();
    ctx.shadowColor = 'transparent';
    ctx.lineWidth = 1;
    ctx.strokeStyle = o.border || 'rgba(255,255,255,0.12)';
    ctx.stroke();
    // šviesi viršutinė briauna
    ctx.beginPath();
    ctx.moveTo(x + r, y + 1.5); ctx.lineTo(x + w - r, y + 1.5);
    ctx.strokeStyle = 'rgba(255,255,255,0.10)';
    ctx.stroke();
    if (o.accent) {
      rr(x, y, w, h, r);
      ctx.save(); ctx.clip();
      ctx.fillStyle = o.accent;
      ctx.fillRect(x, y, 3, h);
      ctx.restore();
    }
    ctx.restore();
  }
  // Klavišo „kepurėlė“ (pvz. Enter, Esc, ↑↓). Grąžina plotį.
  function keycap(label, x, y, alpha) {
    ctx.save();
    ctx.globalAlpha *= alpha == null ? 1 : alpha;
    ctx.font = `bold 10px ${FONT}`;
    const w = Math.max(18, ctx.measureText(label).width + 10);
    rr(x, y - 9, w, 17, 4);
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.28)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.fillRect(x + 3, y + 7, w - 6, 1);
    ctx.fillStyle = UI.text;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, x + w / 2, y);
    ctx.restore();
    return w;
  }
  // Užuominų eilutė: [[klavišas, tekstas], ...], centruota ties cx
  function hintRow(items, cx, y, alpha) {
    ctx.font = `11px ${FONT}`;
    let total = 0;
    const parts = items.map(([k, t]) => {
      ctx.font = `bold 10px ${FONT}`;
      const kw = Math.max(18, ctx.measureText(k).width + 10);
      ctx.font = `11px ${FONT}`;
      const tw = ctx.measureText(t).width;
      total += kw + 5 + tw + 14;
      return { k, t, kw, tw };
    });
    total -= 14;
    let x = cx - total / 2;
    for (const pt of parts) {
      keycap(pt.k, x, y, alpha);
      x += pt.kw + 5;
      ctx.save();
      ctx.globalAlpha *= alpha == null ? 1 : alpha;
      ctx.font = `11px ${FONT}`;
      ctx.fillStyle = UI.sub;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(pt.t, x, y);
      ctx.restore();
      x += pt.tw + 14;
    }
  }
  // Apvali ikona su simboliu
  const ICONS = {
    star:  { c: '#f2c94c' }, alert: { c: '#ff6b6b' }, check: { c: '#5ee38f' }, info: { c: '#f2b84c' },
    water: { c: '#4fb0ff' }, ghost: { c: '#b07cff' }, ice: { c: '#8fdcff' }, smoke: { c: '#ff9a4a' },
    swap:  { c: '#c77dff' }, snow: { c: '#cfe3ff' }, santa: { c: '#d23a3a' }, elf: { c: '#2e8b3e' }, sound: { c: '#9fb0d4' },
  };
  function icon(kind, cx, cy, r) {
    const ic = ICONS[kind] || ICONS.info;
    ctx.save();
    const g = ctx.createRadialGradient(cx - r * 0.3, cy - r * 0.3, 1, cx, cy, r);
    g.addColorStop(0, ic.c);
    g.addColorStop(1, shade(ic.c, -0.35));
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = '#fff';
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = Math.max(1.5, r * 0.18);
    ctx.lineCap = 'round';
    const k = r * 0.5;
    switch (kind) {
      case 'star': drawStarShape(cx, cy, k * 1.15, k * 0.5, 0); ctx.fill(); break;
      case 'alert': ctx.fillRect(cx - 1, cy - k, 2.2, k * 1.2); ctx.beginPath(); ctx.arc(cx + 0.1, cy + k * 0.75, 1.4, 0, 7); ctx.fill(); break;
      case 'check': ctx.beginPath(); ctx.moveTo(cx - k * 0.8, cy); ctx.lineTo(cx - k * 0.2, cy + k * 0.6); ctx.lineTo(cx + k * 0.9, cy - k * 0.6); ctx.stroke(); break;
      case 'water': ctx.beginPath(); ctx.moveTo(cx, cy - k); ctx.quadraticCurveTo(cx + k, cy + k * 0.2, cx, cy + k * 0.8); ctx.quadraticCurveTo(cx - k, cy + k * 0.2, cx, cy - k); ctx.fill(); break;
      case 'ghost': ctx.beginPath(); ctx.arc(cx, cy - k * 0.1, k * 0.75, Math.PI, 0); ctx.lineTo(cx + k * 0.75, cy + k * 0.8); ctx.lineTo(cx, cy + k * 0.5); ctx.lineTo(cx - k * 0.75, cy + k * 0.8); ctx.fill();
        ctx.fillStyle = shade(ic.c, -0.4); ctx.fillRect(cx - k * 0.4, cy - k * 0.2, 2, 2); ctx.fillRect(cx + k * 0.2, cy - k * 0.2, 2, 2); break;
      case 'ice': case 'snow':
        for (let i = 0; i < 3; i++) { const a = i * Math.PI / 3; ctx.beginPath(); ctx.moveTo(cx - Math.cos(a) * k, cy - Math.sin(a) * k); ctx.lineTo(cx + Math.cos(a) * k, cy + Math.sin(a) * k); ctx.stroke(); }
        break;
      case 'smoke': ctx.beginPath(); ctx.arc(cx - k * 0.35, cy + k * 0.2, k * 0.45, 0, 7); ctx.arc(cx + k * 0.3, cy, k * 0.55, 0, 7); ctx.fill(); break;
      case 'swap': ctx.beginPath(); ctx.moveTo(cx - k, cy - k * 0.35); ctx.lineTo(cx + k, cy - k * 0.35); ctx.moveTo(cx + k * 0.5, cy - k * 0.8); ctx.lineTo(cx + k, cy - k * 0.35); ctx.lineTo(cx + k * 0.5, cy + k * 0.1);
        ctx.moveTo(cx + k, cy + k * 0.45); ctx.lineTo(cx - k, cy + k * 0.45); ctx.moveTo(cx - k * 0.5, cy); ctx.lineTo(cx - k, cy + k * 0.45); ctx.lineTo(cx - k * 0.5, cy + k * 0.9); ctx.stroke(); break;
      case 'santa': ctx.beginPath(); ctx.arc(cx, cy + k * 0.35, k * 0.75, 0, Math.PI); ctx.fill(); ctx.fillStyle = '#f2c9a5'; ctx.beginPath(); ctx.arc(cx, cy, k * 0.45, 0, 7); ctx.fill();
        ctx.fillStyle = '#fff'; ctx.fillRect(cx - k * 0.7, cy - k * 0.6, k * 1.4, k * 0.25); break;
      case 'elf': ctx.fillStyle = '#f2c9a5'; ctx.beginPath(); ctx.arc(cx, cy + k * 0.2, k * 0.5, 0, 7); ctx.fill();
        ctx.fillStyle = '#1f6a2c'; ctx.beginPath(); ctx.moveTo(cx - k * 0.6, cy - k * 0.1); ctx.lineTo(cx + k * 0.6, cy - k * 0.1); ctx.lineTo(cx + k * 0.3, cy - k * 1.05); ctx.fill(); break;
      case 'sound': ctx.fillRect(cx - k * 0.8, cy - k * 0.3, k * 0.5, k * 0.6); ctx.beginPath(); ctx.moveTo(cx - k * 0.3, cy - k * 0.3); ctx.lineTo(cx + k * 0.3, cy - k * 0.8); ctx.lineTo(cx + k * 0.3, cy + k * 0.8); ctx.lineTo(cx - k * 0.3, cy + k * 0.3); ctx.fill(); break;
      default: ctx.fillRect(cx - 1, cy - k * 0.2, 2.2, k); ctx.beginPath(); ctx.arc(cx + 0.1, cy - k * 0.6, 1.4, 0, 7); ctx.fill();
    }
    ctx.restore();
  }
  function shade(hex, amt) {
    const n = parseInt(hex.slice(1), 16);
    const f = (v) => Math.max(0, Math.min(255, Math.round(v + (amt < 0 ? v * amt : (255 - v) * amt))));
    return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`;
  }
  const easeOut = (t) => 1 - Math.pow(1 - Math.min(1, Math.max(0, t)), 3);
  // Būsenos juostos po šukių juosta (trukdžių laikmačiai, rakto lizdai...) dedamos viena po kita,
  // kad niekada neužliptų viena ant kitos. slot(h) grąžina y ir pastumia kitą juostą žemyn.
  const HUD_TOP = 40;
  game.hudY = HUD_TOP;
  function slot(h) { const y = game.hudY; game.hudY += h + 4; return y; }
  game.ui = { rr, panel, keycap, hintRow, icon, slot, colors: UI, font: FONT };

  // Pranešimo tipas pagal spalvą (kad senas toast(tekstas, spalva) API veiktų)
  const TOAST_KIND = {
    '#ff8a8a': 'alert', '#a8ffb0': 'check', '#ffd27a': 'info', '#8fd3ff': 'water', '#d9a8ff': 'ghost',
    '#bfe9ff': 'ice', '#cfe9ff': 'snow', '#ffb27a': 'smoke', '#e0b3ff': 'swap',
  };

  function drawHUD() {
    const showMini = is3d() && game.explored;
    if (showMini) drawMinimap();
    ctx.textBaseline = 'middle';
    // kairė: zona
    ctx.font = `bold 12px ${FONT}`;
    const zn = game.level.name;
    const zw = ctx.measureText(zn).width + 44;
    panel(8, 8, zw, 28, { r: 14, shadow: 10 });
    icon(game.level.theme === 'cave' ? 'ghost' : game.level.theme === 'lake' || game.level.theme === 'bridges' ? 'ice' : 'snow', 24, 22, 9);
    ctx.fillStyle = UI.text;
    ctx.textAlign = 'left';
    ctx.fillText(zn, 38, 22);

    // centras: 12 šukių lizdai
    const slot = 12, sw = TOTAL_SHARDS * slot + 22 + (game.levelShardTotal ? 46 : 0);
    const sx = W / 2 - sw / 2;
    panel(sx, 8, sw, 28, { r: 14, shadow: 10 });
    for (let i = 0; i < TOTAL_SHARDS; i++) {
      const cx = sx + 13 + i * slot, cy = 22;
      const got = i < game.shards;
      drawStarShape(cx, cy, got ? 5.2 : 4.5, got ? 2.3 : 2, 0);
      if (got) {
        ctx.fillStyle = UI.gold; ctx.fill();
        if (i === game.shards - 1) { ctx.save(); ctx.shadowColor = UI.goldHi; ctx.shadowBlur = 8; ctx.fill(); ctx.restore(); }
      } else { ctx.strokeStyle = 'rgba(255,255,255,0.28)'; ctx.lineWidth = 1; ctx.stroke(); }
    }
    if (game.levelShardTotal) {
      ctx.font = `bold 11px ${FONT}`;
      ctx.fillStyle = game.levelShards >= game.levelShardTotal ? UI.green : UI.sub;
      ctx.textAlign = 'right';
      ctx.fillText(`zona ${game.levelShards}/${game.levelShardTotal}`, sx + sw - 10, 22);
    }

    // dešinė: laikrodis su likusio laiko žiedu
    const left = Math.max(0, END_MIN - game.clock);
    const urgent = game.level.clock && left < 60;
    const cw = 104, cx0 = W - cw - 8;
    panel(cx0, 8, cw, 28, { r: 14, shadow: 10, border: urgent ? 'rgba(255,107,107,0.7)' : null });
    const rx = cx0 + 16, ry = 22;
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(255,255,255,0.12)';
    ctx.beginPath(); ctx.arc(rx, ry, 8, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = urgent ? UI.red : game.level.clock ? UI.gold : UI.sub;
    ctx.beginPath(); ctx.arc(rx, ry, 8, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (left / (END_MIN - START_MIN))); ctx.stroke();
    ctx.textAlign = 'left';
    ctx.font = `9px ${FONT}`;
    ctx.fillStyle = UI.sub;
    ctx.fillText(game.level.clock ? 'KŪČIOS' : 'LAIKAS STOVI', rx + 14, 16);
    ctx.font = `bold 14px ${FONT}`;
    ctx.fillStyle = urgent ? (Math.sin(game.time * 6) > 0 ? UI.red : '#ffd0d0') : UI.text;
    ctx.fillText(formatClock(game.clock), rx + 14, 28);
    ctx.textBaseline = 'alphabetic';
  }

  function drawToasts() {
    const narrow = is3d() && game.state === 'play';
    const maxW = narrow ? 290 : 400;
    // pranešimai prasideda po visomis būsenos juostomis (žr. slot())
    let y = game.state === 'play' ? Math.max(72, game.hudY + 6) : 46;
    for (const t of game.toasts) {
      const kind = t.kind || TOAST_KIND[t.color] || 'info';
      const inA = easeOut(t.t * 5), outA = Math.min(1, (t.life - t.t) / 0.4);
      const a = Math.min(inA, outA);
      ctx.font = `600 12.5px ${FONT}`;
      const lines = wrapText(t.text, maxW - 52);
      const w = Math.min(maxW, Math.max(...lines.map(l => ctx.measureText(l).width)) + 52);
      const h = Math.max(30, lines.length * 16 + 14);
      // vieta keičiasi sklandžiai: dingstantis pranešimas nebeužlenda po kitu
      t.y = t.y == null ? y : t.y + (y - t.y) * Math.min(1, 0.25);
      const x = W / 2 - w / 2, yy = t.y - (1 - inA) * 10;
      panel(x, yy, w, h, { r: 10, alpha: a, accent: (ICONS[kind] || ICONS.info).c, shadow: 14 });
      ctx.save();
      ctx.globalAlpha = a;
      icon(kind, x + 20, yy + h / 2, 9);
      ctx.fillStyle = UI.text;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      lines.forEach((l, k) => ctx.fillText(l, x + 36, yy + h / 2 + (k - (lines.length - 1) / 2) * 16));
      ctx.restore();
      y += h + 6;
    }
    ctx.textBaseline = 'alphabetic';
  }

  function speakerIcon(who) {
    if (!who) return null;
    if (/Senelis/.test(who)) return 'santa';
    if (/Elfas/.test(who)) return 'elf';
    if (/atsiminimas/i.test(who)) return 'star';
    return 'snow';
  }

  function drawDialog() {
    const d = game.dialog;
    const page = d.pages[d.i];
    const bx = 18, bh = 124, by = H - bh - 14, bw = W - 36;
    const appear = easeOut((d.i === 0 ? d.t : 1) * 6);
    const oy = (1 - appear) * 14;
    panel(bx, by + oy, bw, bh, { r: 14, alpha: appear, border: 'rgba(242,201,76,0.35)' });
    const ic = speakerIcon(page.who);
    let tx = bx + 20;
    ctx.save();
    ctx.globalAlpha = appear;
    if (ic) {
      // portretas
      icon(ic, bx + 40, by + oy + 50, 22);
      tx = bx + 76;
      // vardo lentelė
      ctx.font = `bold 12px ${FONT}`;
      const nw = ctx.measureText(page.who).width + 22;
      rr(tx - 4, by + oy - 11, nw, 22, 11);
      const ng = ctx.createLinearGradient(0, by + oy - 11, 0, by + oy + 11);
      ng.addColorStop(0, UI.goldHi); ng.addColorStop(1, UI.gold);
      ctx.fillStyle = ng;
      ctx.fill();
      ctx.fillStyle = '#2a1d05';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(page.who, tx + 7, by + oy);
      ctx.textBaseline = 'alphabetic';
    }
    ctx.font = `15px ${FONT}`;
    ctx.fillStyle = UI.text;
    ctx.textAlign = 'left';
    const shown = page.text.slice(0, Math.floor(d.shown));
    const lines = wrapText(page.text, bx + bw - tx - 18);
    let ty = by + oy + 34, count = 0;
    for (const line of lines) {
      ctx.fillText(shown.slice(count, count + line.length), tx, ty);
      count += line.length + 1;
      ty += 21;
    }
    // puslapių taškeliai
    if (d.pages.length > 1) {
      for (let i = 0; i < d.pages.length; i++) {
        ctx.fillStyle = i === d.i ? UI.gold : 'rgba(255,255,255,0.22)';
        ctx.beginPath(); ctx.arc(tx + 4 + i * 12, by + oy + bh - 16, i === d.i ? 3.2 : 2.5, 0, 7); ctx.fill();
      }
    }
    // tęsimo užuomina
    if (d.shown >= page.text.length) {
      const pa = 0.55 + 0.45 * Math.sin(game.time * 4);
      hintRow([['Enter', d.i < d.pages.length - 1 ? 'toliau' : 'tęsti']], bx + bw - 60, by + oy + bh - 16, pa);
    }
    ctx.restore();
  }

  function drawSky() {
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#060a24');
    g.addColorStop(1, '#1b2a5a');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    for (let i = 0; i < 70; i++) {
      const x = hash(i, 1) * W, y = hash(1, i) * H * 0.7;
      const a = 0.3 + 0.7 * Math.abs(Math.sin(game.time * (0.5 + hash(i, i)) + i));
      ctx.fillStyle = `rgba(255,255,255,${a})`;
      ctx.fillRect(x, y, 1.5, 1.5);
    }
    // kalnai (tamsūs, kad tekstas būtų įskaitomas)
    const peaks = [[0, H - 70], [120, H - 130], [230, H - 80], [360, H - 165], [470, H - 95], [560, H - 125], [W, H - 75]];
    ctx.fillStyle = '#1a2550';
    ctx.beginPath(); ctx.moveTo(0, H);
    for (const [x, y] of peaks) ctx.lineTo(x, y);
    ctx.lineTo(W, H);
    ctx.fill();
    ctx.strokeStyle = 'rgba(220,235,255,0.55)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    peaks.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.stroke();
    // langelis su žiburiu ant kalno
    const glow = 0.6 + 0.4 * Math.sin(game.time * 2.3);
    ctx.fillStyle = `rgba(255,200,90,${glow})`;
    ctx.fillRect(357, H - 140, 6, 6);
  }

  function cine() { return is3d() && G.render3d.renderCinematic; }

  // 2D atsarginis fonas: dangus ir besisukančios šukės
  function drawShardRing(cx, cy, spread) {
    for (let i = 0; i < 12; i++) {
      const a = i / 12 * Math.PI * 2 + game.time * 0.2;
      const r = spread + Math.sin(game.time + i) * 4;
      ctx.save();
      ctx.translate(cx + Math.cos(a) * r, cy + Math.sin(a) * r * 0.8);
      ctx.rotate(a + game.time);
      ctx.fillStyle = '#ffe066';
      ctx.beginPath(); ctx.moveTo(0, -6); ctx.lineTo(4, 0); ctx.lineTo(1, 6); ctx.lineTo(-4, 2); ctx.fill();
      ctx.restore();
    }
  }

  function drawTitle() {
    const c = cine();
    if (c) G.render3d.renderCinematic(game, 'title', 0);
    else { drawSky(); drawSnow(); drawShardRing(W / 2, 62, 26); }
    const cx = W / 2;
    // šešėlis po tekstu, kad būtų įskaitoma ant 3D scenos
    const g = ctx.createLinearGradient(0, 60, 0, 180);
    g.addColorStop(0, 'rgba(4,8,24,0)'); g.addColorStop(0.5, 'rgba(4,8,24,0.5)'); g.addColorStop(1, 'rgba(4,8,24,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 60, W, 120);
    ctx.textAlign = 'center';
    ctx.font = `600 10px ${FONT}`;
    ctx.fillStyle = 'rgba(242,201,76,0.9)';
    ctx.fillText('T E C H I N   K A L Ė D Ų   V I B E   C O D I N G   2 0 2 6', cx, 174);
    ctx.font = `800 46px ${FONT}`;
    ctx.save();
    ctx.shadowColor = 'rgba(255,200,80,0.55)';
    ctx.shadowBlur = 24;
    const tg = ctx.createLinearGradient(0, 98, 0, 136);
    tg.addColorStop(0, '#fff8df'); tg.addColorStop(0.55, '#ffe08a'); tg.addColorStop(1, '#f2b53a');
    ctx.fillStyle = tg;
    ctx.fillText(S.title, cx, 132);
    ctx.restore();
    ctx.font = `15px ${FONT}`;
    ctx.fillStyle = '#e3ecff';
    ctx.fillText(S.subtitle, cx, 155);
    const fg = ctx.createLinearGradient(0, H - 52, 0, H);
    fg.addColorStop(0, 'rgba(4,8,24,0)'); fg.addColorStop(1, 'rgba(4,8,24,0.85)');
    ctx.fillStyle = fg;
    ctx.fillRect(0, H - 52, W, 52);
    // apačioje: geriausias rezultatas ir nustatymų žymės
    let best = -1;
    try { best = Number(localStorage.getItem('pavogta-zvaigzde-best') || -1); } catch (e) { /* nieko */ }
    const chips = [`Sunkumas: ${diff().label}`, 'Pirmuoju asmeniu · 3D'];
    if (best >= 0) chips.unshift(`★ Rekordas: likus ${best} min`);
    ctx.font = `600 11px ${FONT}`;
    const cws = chips.map(c => ctx.measureText(c).width + 20);
    let chx = cx - (cws.reduce((a2, b2) => a2 + b2, 0) + (chips.length - 1) * 8) / 2;
    chips.forEach((c, i) => {
      panel(chx, H - 30, cws[i], 22, { r: 11, shadow: 6, alpha: 0.95 });
      ctx.fillStyle = i === 0 && best >= 0 ? UI.goldHi : UI.sub;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(c, chx + cws[i] / 2, H - 19);
      chx += cws[i] + 8;
    });
    ctx.textBaseline = 'alphabetic';
  }

  function drawIntroBackground() {
    if (cine()) G.render3d.renderCinematic(game, 'intro', game.dialog ? game.dialog.i : 9);
    else { drawSky(); drawSnow(); drawShardRing(W / 2, 110, 30 + (game.dialog ? game.dialog.i * 40 : 0)); }
    panel(W - 150, 10, 140, 26, { r: 13, shadow: 8, alpha: 0.9 });
    hintRow([['Esc', 'praleisti įžangą']], W - 80, 23);
  }

  function drawEnding() {
    const c = cine();
    const page = game.dialog ? game.dialog.i : 99;
    if (c) G.render3d.renderCinematic(game, game.ending, page);
    if (game.dialog) { if (!c) { drawSky(); drawSnow(); } return; }
    const cx = W / 2;
    ctx.textAlign = 'center';
    if (!c) {
      drawSky();
      drawSnow();
    }
    const win = game.ending === 'win';
    if (win && !c) {
      const pulse = 1 + Math.sin(game.time * 2) * 0.06;
      const g = ctx.createRadialGradient(cx, 80, 5, cx, 80, 80);
      g.addColorStop(0, 'rgba(255,240,160,0.8)');
      g.addColorStop(1, 'rgba(255,220,80,0)');
      ctx.fillStyle = g;
      ctx.fillRect(cx - 100, 0, 200, 170);
      drawStarShape(cx, 80, 36 * pulse, 15 * pulse, 0);
      ctx.fillStyle = '#ffe066'; ctx.fill();
    }
    // rezultatų kortelė
    const cw = 420, ch = 136, x = cx - cw / 2, y = 150;
    const a = easeOut(game.time - (game.endingShownAt || (game.endingShownAt = game.time)));
    panel(x, y + (1 - a) * 12, cw, ch, { r: 16, alpha: a, border: win ? 'rgba(242,201,76,0.5)' : 'rgba(255,107,107,0.45)' });
    ctx.save();
    ctx.globalAlpha = a;
    ctx.textAlign = 'center';
    ctx.font = `800 28px ${FONT}`;
    ctx.fillStyle = win ? UI.goldHi : '#ffd0d0';
    ctx.fillText(win ? 'Kalėdos išgelbėtos!' : 'Nespėjai...', cx, y + 40);
    ctx.font = `13px ${FONT}`;
    ctx.fillStyle = UI.sub;
    const left = Math.max(0, Math.floor(END_MIN - game.clock));
    ctx.fillText(win ? `Žvaigždė sulipdyta ${formatClock(game.clock)} – likus ${left} min iki vidurnakčio` : `Surinkta šukių: ${game.shards} iš ${TOTAL_SHARDS}`, cx, y + 62);
    const st = game.stats;
    const tiles = [['Įkritimai', st.falls], ['Šešėliai', st.caught], ['Iš naujo', st.restarts], ['Sunkumas', diff().label]];
    const tw = 92, gap = 6, tx0 = cx - (tiles.length * tw + (tiles.length - 1) * gap) / 2;
    tiles.forEach(([label, val], i) => {
      const tx = tx0 + i * (tw + gap);
      rr(tx, y + 76, tw, 46, 9);
      ctx.fillStyle = 'rgba(255,255,255,0.06)';
      ctx.fill();
      ctx.font = `bold 16px ${FONT}`;
      ctx.fillStyle = UI.text;
      ctx.fillText(String(val), tx + tw / 2, y + 98);
      ctx.font = `10px ${FONT}`;
      ctx.fillStyle = UI.sub;
      ctx.fillText(label.toUpperCase(), tx + tw / 2, y + 114);
    });
    ctx.restore();
  }

  // Meniu piešimas (ir paspaudimų zonos pelei / lietimui)
  function drawMenu() {
    const m = game.menu;
    const items = menuItems();
    const w = 440, itemH = 32, lineH = 18, pad = 20;
    const a = easeOut((m.t || 0) * 6);
    ctx.font = `13px ${FONT}`;
    const lines = (m.lines || []).flatMap(l => wrapText(l, w - pad * 2));
    const footer = 30;
    const h = (m.title ? 50 : 14) + lines.length * lineH + (lines.length ? 12 : 0) + items.length * itemH + 8 + footer;
    const x = W / 2 - w / 2;
    const y = (m.top != null ? m.top : Math.max(44, H / 2 - h / 2)) + (1 - a) * 10;
    if (m.title && game.state !== 'title') {
      // pritemdytas fonas po meniu
      ctx.fillStyle = `rgba(3,6,18,${0.35 * a})`;
      ctx.fillRect(0, 0, W, H);
    }
    panel(x, y, w, h, { r: 16, alpha: a, border: 'rgba(242,201,76,0.28)' });
    ctx.save();
    ctx.globalAlpha = a;
    let cy = y + 14;
    if (m.title) {
      drawStarShape(x + pad + 7, y + 26, 7, 3, 0);
      ctx.fillStyle = UI.gold; ctx.fill();
      ctx.textAlign = 'left';
      ctx.font = `800 18px ${FONT}`;
      ctx.fillStyle = UI.text;
      ctx.fillText(m.title, x + pad + 22, y + 32);
      const lg = ctx.createLinearGradient(x + pad, 0, x + w - pad, 0);
      lg.addColorStop(0, 'rgba(242,201,76,0.6)'); lg.addColorStop(1, 'rgba(242,201,76,0)');
      ctx.fillStyle = lg;
      ctx.fillRect(x + pad, y + 42, w - pad * 2, 1);
      cy = y + 50;
    }
    ctx.textAlign = 'left';
    ctx.font = `13px ${FONT}`;
    ctx.fillStyle = UI.sub;
    for (const l of lines) { ctx.fillText(l, x + pad, cy + 13); cy += lineH; }
    if (lines.length) cy += 12;
    // sklandžiai slenkantis pažymėjimas
    const targetY = cy + m.sel * itemH;
    if (m.hy == null || Math.abs(m.hy - targetY) > 200) m.hy = targetY;
    m.hy += (targetY - m.hy) * 0.35;
    rr(x + 10, m.hy + 2, w - 20, itemH - 4, 9);
    const hg = ctx.createLinearGradient(x, 0, x + w, 0);
    hg.addColorStop(0, 'rgba(242,201,76,0.30)'); hg.addColorStop(1, 'rgba(242,201,76,0.06)');
    ctx.fillStyle = hg;
    ctx.fill();
    ctx.fillStyle = UI.gold;
    rr(x + 10, m.hy + 8, 3, itemH - 16, 1.5);
    ctx.fill();
    m.rects = [];
    items.forEach((it, i) => {
      const ry = cy + i * itemH;
      const sel = i === m.sel;
      const label = typeof it.label === 'function' ? it.label() : it.label;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.font = `${sel ? '700' : '500'} 14px ${FONT}`;
      ctx.fillStyle = sel ? UI.goldHi : UI.text;
      ctx.fillText(label, x + pad + 6, ry + itemH / 2);
      if (it.value) {
        const v = it.value();
        ctx.font = `600 12px ${FONT}`;
        const vw = ctx.measureText(v).width + 44;
        const vx = x + w - pad - vw;
        rr(vx, ry + 6, vw, itemH - 12, 10);
        ctx.fillStyle = sel ? 'rgba(242,201,76,0.16)' : 'rgba(255,255,255,0.06)';
        ctx.fill();
        ctx.textAlign = 'center';
        ctx.fillStyle = sel ? UI.goldHi : UI.sub;
        ctx.fillText(v, vx + vw / 2, ry + itemH / 2 + 0.5);
        ctx.fillStyle = sel ? UI.gold : 'rgba(255,255,255,0.25)';
        ctx.fillText('‹', vx + 10, ry + itemH / 2);
        ctx.fillText('›', vx + vw - 10, ry + itemH / 2);
      } else if (sel) {
        ctx.textAlign = 'right';
        ctx.font = `700 14px ${FONT}`;
        ctx.fillStyle = UI.gold;
        ctx.fillText('›', x + w - pad, ry + itemH / 2);
      }
      ctx.textBaseline = 'alphabetic';
      m.rects.push({ x: x + 10, y: ry, w: w - 20, h: itemH, i });
    });
    // užuominos apačioje
    const fy = y + h - 17;
    ctx.fillStyle = 'rgba(255,255,255,0.07)';
    ctx.fillRect(x + 14, fy - 14, w - 28, 1);
    const sel = items[m.sel];
    const hints = [['↑↓', 'rinktis'], ['Enter', 'gerai']];
    if (sel && sel.value) hints.splice(1, 0, ['←→', 'keisti']);
    if (m.back) hints.push(['Esc', 'atgal']);
    hintRow(hints, W / 2, fy, 0.95);
    ctx.restore();
  }

  function render() {
    ctx.setTransform(SCALE, 0, 0, SCALE, 0, 0);
    ctx.clearRect(0, 0, W, H);

    if (game.state === 'title') { drawTitle(); }
    else if (game.state === 'intro') { drawIntroBackground(); }
    else if (game.state === 'ending') { drawEnding(); }
    else {
      if (is3d()) {
        // 3D pasaulis piešiamas atskiroje WebGL drobėje (js/render3d.js),
        // o ši 2D drobė lieka permatoma ir rodo tik sąsają.
        G.render3d.render(game);
      } else {
        let sx = 0, sy = 0;
        if (game.shakeT > 0) { sx = (Math.random() - 0.5) * 6; sy = (Math.random() - 0.5) * 6; }
        ctx.setTransform(SCALE, 0, 0, SCALE, sx * SCALE, sy * SCALE);
        drawTiles();
        for (const e of game.enemies) drawShadow(e);
        const p = game.player;
        const blink = p.safe > 0 && Math.floor(game.time * 12) % 2;
        if (!blink) drawElf(lerp(p.fx, p.x, p.t) * TILE, lerp(p.fy, p.y, p.t) * TILE, p);
        G.disruptions.call('drawWorld', game, ctx);
        for (const pt of game.particles) {
          ctx.globalAlpha = 1 - pt.t / pt.life;
          ctx.fillStyle = pt.color;
          ctx.fillRect(pt.x, pt.y, pt.size, pt.size);
        }
        ctx.globalAlpha = 1;
        if (game.level.theme !== 'cave') drawSnow();
        drawDarkness();
      }
      ctx.setTransform(SCALE, 0, 0, SCALE, 0, 0);
      game.hudY = HUD_TOP;
      // ekrano efektai abiem režimais (pvz. anglių dūmai); būsenos juostos – per game.ui.slot()
      G.disruptions.call('drawScreen', game, ctx);
      drawHUD();
      if (game.paused) {
        ctx.fillStyle = 'rgba(0,0,0,0.55)';
        ctx.fillRect(0, 0, W, H);
      }
    }
    ctx.setTransform(SCALE, 0, 0, SCALE, 0, 0);
    drawToasts();
    if (game.flashT > 0) {
      ctx.fillStyle = `rgba(${game.flashColor},${Math.min(0.6, game.flashT)})`;
      ctx.fillRect(0, 0, W, H);
    }
    if (game.dialog) drawDialog();
    else if (game.menu) drawMenu();
    G.disruptions.call('drawOverlay', game, ctx);
  }

  // ---------- Ciklas ----------
  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    update(dt);
    render();
    requestAnimationFrame(frame);
  }

  G.disruptions.call('init', game);
  applySettings();
  mainMenu();
  requestAnimationFrame(frame);
})();
