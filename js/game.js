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
  game.view = game.settings.view;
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
    if (game.level.theme === 'hub') return game.talkedToSanta;
    return game.levelShards >= game.levelShardTotal;
  }
  function isBlocked(t) {
    if (t === '#' || t === 'T' || t === 'S') return true;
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
    tileAt, setTile, isWater, isBlocked, exitOpen: () => exitOpen(), is3d: () => is3d(),
    toast: (text, color) => toast(text, color),
    shake: (sec) => { game.shakeT = Math.max(game.shakeT, sec || 0.3); },
    flash: (rgb, sec) => { game.flashColor = rgb || '255,255,255'; game.flashT = sec || 0.3; },
    addPenalty: (min, label) => addPenalty(min, label),
    showDialog: (pages, onClose) => showDialog(pages, onClose),
    respawn: () => respawn(),
    burst: (x, y, color, n) => burst(x, y, color, n),
    loadLevel: (i) => loadLevel(i),   // naudinga testams ir trukdžiams
    penalty: () => diff().penalty,    // bauda pagal sunkumo lygį (min)
  };

  // ---------- Įvestis ----------
  const KEY_DIRS = {
    ArrowUp: [0, -1], KeyW: [0, -1], ArrowDown: [0, 1], KeyS: [0, 1],
    ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0],
  };
  const dirStack = [];
  let actionQueued = false;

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
    if (KEY_DIRS[e.code]) { pushDir(e.code); e.preventDefault(); return; }
    if (e.code === 'Space' || e.code === 'Enter' || e.code === 'KeyE') {
      if (!e.repeat) actionQueued = true;
      e.preventDefault();
    } else if (e.code === 'KeyR' && !e.repeat) {
      restartZone();
    } else if (e.code === 'KeyM' && !e.repeat) {
      toggleMute();
    } else if (e.code === 'KeyV' && !e.repeat) {
      toggleView();
    } else if (e.code === 'KeyC' && !e.repeat) {
      cycleCamera(1);
    } else if ((e.code === 'Escape' || e.code === 'KeyP') && !e.repeat) {
      togglePause();
    }
  });
  window.addEventListener('keyup', (e) => { if (KEY_DIRS[e.code]) popDir(e.code); });
  window.addEventListener('blur', () => { dirStack.length = 0; });

  // Lietimui: mygtukai su data-key atributu (žr. index.html)
  document.querySelectorAll('[data-key]').forEach((btn) => {
    const code = btn.dataset.key;
    const down = (e) => {
      e.preventDefault();
      G.audio.unlock();
      if (game.menu && !game.dialog) { menuKey(code); return; }
      if (KEY_DIRS[code]) pushDir(code);
      else if (code === 'Action') actionQueued = true;
      else if (code === 'Restart') restartZone();
      else if (code === 'Mute') toggleMute();
      else if (code === 'View') toggleView();
      else if (code === 'Camera') cycleCamera(1);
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
  canvas.addEventListener('pointerdown', (e) => {
    G.audio.unlock();
    if (game.menu && !game.dialog) {
      const i = hitMenu(toGame(e));
      if (i >= 0) { game.menu.sel = i; menuActivate(); }
      return;
    }
    actionQueued = true;
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!game.menu || game.dialog) return;
    const i = hitMenu(toGame(e));
    if (i >= 0) game.menu.sel = i;
  });

  // ---------- 2D / 3D vaizdas ----------
  function is3d() { return game.view === '3d' && G.render3d && G.render3d.ok; }
  function toggleView() {
    if (!G.render3d || !G.render3d.ok) { toast('3D vaizdas šioje naršyklėje neveikia', '#ffd27a'); return; }
    game.view = game.settings.view = game.view === '3d' ? '2d' : '3d';
    saveSettings();
    toast(game.view === '3d' ? '3D vaizdas (V – perjungti)' : '2D vaizdas (V – perjungti)');
  }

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
    else if (code === 'KeyV' || code === 'View') toggleView();
    else if (code === 'KeyC' || code === 'Camera') cycleCamera(1);
  }
  const CAMERAS = { fp: 'Pirmuoju asmeniu', tp: 'Iš už nugaros', top: 'Iš viršaus' };
  function cycleCamera(d) {
    const order = ['fp', 'tp', 'top'];
    const i = order.indexOf(game.settings.camera);
    game.settings.camera = order[(i + (d || 1) + order.length) % order.length];
    saveSettings();
    dirStack.length = 0;
    if (game.state === 'play') toast(`Kamera: ${CAMERAS[game.settings.camera]} (C)`);
  }

  function mainMenu() {
    const sv = loadSave();
    openMenu({
      id: 'main', top: 166,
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
        { label: 'Vaizdas', value: () => (game.view === '3d' ? '3D' : '2D'), cycle: () => toggleView() },
        { label: 'Kamera (3D)', value: () => CAMERAS[game.settings.camera] || CAMERAS.fp, cycle: (d) => cycleCamera(d) },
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
        'Pirmuoju asmeniu: ▲ / W – eiti pirmyn, ▼ / S – atgal, ◀ ▶ / A D – pasisukti. Kitose kamerose rodyklės veda tiesiai į tą pusę.',
        'Tarpas / Enter – kalbėti. R – zona iš naujo. P / Esc – pauzė. M – garsas. V – 2D/3D. C – kamera.',
        'Minižemėlapis viršuje dešinėje rodo šukes (geltona), vartus (violetinė) ir šešėlius (raudona).',
        'Ant ledo slysti, kol atsitrenki. Tiltai lūžta, kai nuo jų nulipi. Tamsoje saugokis šešėlių.',
        'Įkritus ar pagavus šešėliui – bauda ir grįžimas į zonos pradžią. Surinktos šukės lieka.',
        'Žaidimas išsaugomas kiekvienos zonos pradžioje – meniu gali spausti „Tęsti“.',
      ],
      items: [{ label: 'Atgal', act: mainMenu }],
    });
  }

  function disruptionsMenu() {
    const list = G.disruptions.active();
    openMenu({
      title: 'Grinčo trukdžiai', back: mainMenu,
      lines: list.length ? list.map(d => `Gruodžio ${d.day} d. – ${d.name}: ${d.description || ''}`) : ['Kol kas ramu...'],
      items: [{ label: 'Atgal', act: mainMenu }],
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
  function toast(text, color) {
    game.toasts.push({ text, color: color || '#fff', t: 0, life: 2.6 });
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
    if (isBlocked(t)) { if (!slide) bump(t); return false; }
    if (isWater(t) && !slide) return false;
    leaveTile(p.x, p.y);
    p.fx = p.x; p.fy = p.y;
    p.x = nx; p.y = ny;
    p.t = 0; p.moving = true; p.sliding = slide;
    // Trukdžiai gali pakeisti žingsnio trukmę (pvz. klampios pusnys)
    const step = { fromX: p.fx, fromY: p.fy, toX: nx, toY: ny, from: tileAt(p.fx, p.fy), to: t, slide, mul: 1 };
    G.disruptions.call('stepTime', game, step);
    p.dur = (slide ? SLIDE_TIME : WALK_TIME) * step.mul;
    if (!slide) sfx.step();
    return true;
  }

  function bump(t) {
    if (game.bumpCooldown > 0) return;
    if (t === 'S') { talkToSanta(); return; }
    if (t === 'E') {
      game.bumpCooldown = 1.2;
      sfx.locked();
      toast(game.level.theme === 'hub' ? S.exitLockedHub : S.exitLocked, '#ffd27a');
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
      if (game.shards >= TOTAL_SHARDS) { win(); return; }
      if (game.bumpCooldown <= 0) { toast(S.altarLocked, '#ffd27a'); game.bumpCooldown = 1.5; }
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
      if (zoneDone && game.level.theme !== 'cave') { sfx.open(); toast(S.zoneDone, '#a8ffb0'); }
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
    if (!p.moving && game.isPlaying()) {
      const d = currentDir();
      if (!d) p.turnCd = 0;
      else if (relativeControls()) {
        // Pirmasis asmuo: ▲ – pirmyn, ▼ – atgal, ◀ ▶ – pasisukti.
        // Trukdžiai (pvz. apversti ženklai) sukeičia ir posūkius.
        const mv = { dx: d[0], dy: d[1] };
        G.disruptions.call('modifyInput', game, mv);
        if (mv.dx !== 0) {
          if (p.turnCd <= 0) {
            const f = p.face;
            p.face = mv.dx > 0 ? { dx: -f.dy, dy: f.dx } : { dx: f.dy, dy: -f.dx };
            p.turnCd = 0.28;
            G.audio.noise(0.06, { filter: 'highpass', freq: 2500, vol: 0.04 });
          }
        } else if (mv.dy !== 0) {
          const k = -mv.dy; // 1 – pirmyn, -1 – atgal
          tryStep(p.face.dx * k, p.face.dy * k, false);
        }
      } else {
        // Trukdžiai gali pakeisti valdymą (pvz. apversti ženklai sukeičia kairę su dešine)
        const mv = { dx: d[0], dy: d[1] };
        G.disruptions.call('modifyInput', game, mv);
        tryStep(mv.dx, mv.dy, false);
      }
    }
    // ištyrinėti langeliai (minižemėlapiui)
    const r = game.level.dark ? 2 : 99;
    for (let y = Math.max(0, p.y - r); y <= Math.min(ROWS - 1, p.y + r); y++) {
      for (let x = Math.max(0, p.x - r); x <= Math.min(COLS - 1, p.x + r); x++) game.explored.add(y * COLS + x);
    }
  }
  function relativeControls() { return is3d() && game.settings.camera === 'fp'; }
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
      paused: false, stats: { falls: 0, caught: 0, restarts: 0 }, toasts: [], dialog: null,
    });
    game.zoneStart = { shards: 0, clock: START_MIN };
    dirStack.length = 0;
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
      game.clock += dt / diff().sec;
      if (END_MIN - game.clock < 30 && Math.floor(game.clock) !== before) sfx.tick();
      if (game.clock >= END_MIN) { game.clock = END_MIN; lose(); return; }
    }
    if (consumeAction()) interact();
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
    const r = game.level.dark * TILE;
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
    const x0 = W - mw - 10, y0 = 36;
    ctx.fillStyle = 'rgba(6,10,26,0.88)';
    ctx.fillRect(x0 - 4, y0 - 4, mw + 8, mh + 8);
    ctx.strokeStyle = 'rgba(217,180,74,0.6)';
    ctx.lineWidth = 1;
    ctx.strokeRect(x0 - 4.5, y0 - 4.5, mw + 9, mh + 9);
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
    const p = game.player;
    for (const e of game.enemies) {
      if (dark && Math.max(Math.abs(e.x - p.x), Math.abs(e.y - p.y)) > 3) continue;
      ctx.fillStyle = '#ff4a5a';
      ctx.fillRect(x0 + (e.fx + (e.x - e.fx) * e.t) * s + 1, y0 + (e.fy + (e.y - e.fy) * e.t) * s + 1, s - 2, s - 2);
    }
    // elfas – rodyklė žiūrėjimo kryptimi
    const px = x0 + ((p.fx + (p.x - p.fx) * p.t) + 0.5) * s, py = y0 + ((p.fy + (p.y - p.fy) * p.t) + 0.5) * s;
    const f = game.settings.camera === 'fp' ? p.face : { dx: p.dx, dy: p.dy };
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

  function drawHUD() {
    if (is3d() && game.settings.camera !== 'top' && game.explored) drawMinimap();
    ctx.fillStyle = 'rgba(8,12,30,0.78)';
    ctx.fillRect(0, 0, W, 28);
    ctx.font = `bold 13px ${FONT}`;
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    ctx.fillStyle = '#cfe3ff';
    ctx.fillText(game.level.name, 10, 14);

    ctx.textAlign = 'center';
    drawStarShape(W / 2 - 50, 14, 7, 3, 0);
    ctx.fillStyle = '#ffe066'; ctx.fill();
    ctx.fillStyle = '#fff';
    let txt = `${game.shards}/${TOTAL_SHARDS}`;
    if (game.levelShardTotal) txt += `   zonoje ${game.levelShards}/${game.levelShardTotal}`;
    ctx.textAlign = 'left';
    ctx.fillText(txt, W / 2 - 38, 14);

    ctx.textAlign = 'right';
    const left = END_MIN - game.clock;
    const urgent = game.level.clock && left < 60;
    ctx.fillStyle = urgent ? (Math.floor(game.time * 2) % 2 ? '#ff6b6b' : '#ffd0d0') : '#fff';
    ctx.fillText(`Kūčios ${formatClock(game.clock)}`, W - 10, 14);
    ctx.textBaseline = 'alphabetic';
  }

  function drawToasts() {
    ctx.font = `bold 14px ${FONT}`;
    ctx.textAlign = 'center';
    let y = 52;
    game.toasts.forEach((t) => {
      const a = Math.min(1, t.t * 6, (t.life - t.t) * 2);
      // kai rodomas minižemėlapis, pranešimai siauresni, kad jo neuždengtų
      const lines = wrapText(t.text, is3d() && game.settings.camera !== 'top' && game.state === 'play' ? W - 330 : W - 120);
      const w = Math.max(...lines.map(l => ctx.measureText(l).width)) + 24;
      const h = lines.length * 18 + 8;
      ctx.fillStyle = `rgba(10,14,35,${0.85 * a})`;
      ctx.fillRect(W / 2 - w / 2, y - 16, w, h);
      ctx.globalAlpha = a;
      ctx.fillStyle = t.color;
      lines.forEach((l, k) => ctx.fillText(l, W / 2, y + k * 18));
      ctx.globalAlpha = 1;
      y += h + 6; // kitas pranešimas po šiuo (net jei šis kelių eilučių)
    });
  }

  function drawDialog() {
    const d = game.dialog;
    const page = d.pages[d.i];
    const bx = 18, bh = 128, by = H - bh - 14, bw = W - 36;
    ctx.fillStyle = 'rgba(8,12,34,0.93)';
    ctx.fillRect(bx, by, bw, bh);
    ctx.strokeStyle = '#d9b44a';
    ctx.lineWidth = 2;
    ctx.strokeRect(bx + 1, by + 1, bw - 2, bh - 2);
    let ty = by + 28;
    ctx.textAlign = 'left';
    if (page.who) {
      ctx.font = `bold 14px ${FONT}`;
      ctx.fillStyle = '#ffd24a';
      ctx.fillText(page.who, bx + 16, ty);
      ty += 24;
    }
    ctx.font = `15px ${FONT}`;
    ctx.fillStyle = '#f2f5ff';
    const shown = page.text.slice(0, Math.floor(d.shown));
    const lines = wrapText(page.text, bw - 32);
    let count = 0;
    for (const line of lines) {
      const part = shown.slice(count, count + line.length);
      ctx.fillText(part, bx + 16, ty);
      count += line.length + 1;
      ty += 21;
    }
    if (d.shown >= page.text.length && Math.floor(game.time * 2) % 2) {
      ctx.textAlign = 'right';
      ctx.font = `12px ${FONT}`;
      ctx.fillStyle = '#9fb3d9';
      ctx.fillText('▼ Tarpas / Enter', bx + bw - 14, by + bh - 12);
    }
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
    const g = ctx.createLinearGradient(0, 70, 0, 170);
    g.addColorStop(0, 'rgba(4,8,24,0)'); g.addColorStop(0.5, 'rgba(4,8,24,0.55)'); g.addColorStop(1, 'rgba(4,8,24,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 70, W, 100);
    ctx.textAlign = 'center';
    ctx.font = `bold 46px ${FONT}`;
    ctx.lineWidth = 6; ctx.strokeStyle = 'rgba(0,0,0,0.45)';
    ctx.strokeText(S.title, cx, 128);
    const tg = ctx.createLinearGradient(0, 95, 0, 135);
    tg.addColorStop(0, '#fff6d0'); tg.addColorStop(1, '#ffd24a');
    ctx.fillStyle = tg;
    ctx.fillText(S.title, cx, 128);
    ctx.font = `16px ${FONT}`;
    ctx.fillStyle = '#e3ecff';
    ctx.fillText(S.subtitle, cx, 153);
    const fg = ctx.createLinearGradient(0, H - 48, 0, H);
    fg.addColorStop(0, 'rgba(4,8,24,0)'); fg.addColorStop(1, 'rgba(4,8,24,0.8)');
    ctx.fillStyle = fg;
    ctx.fillRect(0, H - 48, W, 48);
    ctx.font = `12px ${FONT}`;
    ctx.fillStyle = 'rgba(220,230,255,0.9)';
    try {
      const best = Number(localStorage.getItem('pavogta-zvaigzde-best') || -1);
      if (best >= 0) ctx.fillText(`Geriausias rezultatas: suspėta likus ${best} min iki vidurnakčio`, cx, H - 26);
    } catch (e) { /* nieko */ }
    ctx.fillText(`Sunkumas: ${diff().label} · ${game.view === '3d' ? '3D' : '2D'} · rodyklės + Enter arba pelė`, cx, H - 10);
  }

  function drawIntroBackground() {
    if (cine()) G.render3d.renderCinematic(game, 'intro', game.dialog ? game.dialog.i : 9);
    else { drawSky(); drawSnow(); drawShardRing(W / 2, 110, 30 + (game.dialog ? game.dialog.i * 40 : 0)); }
    ctx.textAlign = 'right';
    ctx.font = `12px ${FONT}`;
    ctx.fillStyle = 'rgba(220,230,255,0.75)';
    ctx.fillText('Esc / II – praleisti įžangą', W - 12, 20);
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
    // tamsus pagrindas po tekstu
    ctx.fillStyle = 'rgba(4,8,24,0.6)';
    ctx.fillRect(0, 160, W, 120);
    if (game.ending === 'win') {
      if (!c) {
        const pulse = 1 + Math.sin(game.time * 2) * 0.06;
        const g = ctx.createRadialGradient(cx, 90, 5, cx, 90, 80);
        g.addColorStop(0, 'rgba(255,240,160,0.8)');
        g.addColorStop(1, 'rgba(255,220,80,0)');
        ctx.fillStyle = g;
        ctx.fillRect(cx - 100, 0, 200, 180);
        drawStarShape(cx, 90, 38 * pulse, 16 * pulse, 0);
        ctx.fillStyle = '#ffe066'; ctx.fill();
      }
      ctx.fillStyle = '#fff';
      ctx.font = `bold 36px ${FONT}`;
      ctx.fillText('Kalėdos išgelbėtos!', cx, 202);
      ctx.font = `16px ${FONT}`;
      ctx.fillStyle = '#cfe3ff';
      const left = Math.max(0, Math.floor(END_MIN - game.clock));
      ctx.fillText(`Žvaigždė sulipdyta ${formatClock(game.clock)} – likus ${left} min iki vidurnakčio`, cx, 230);
    } else {
      ctx.fillStyle = '#fff';
      ctx.font = `bold 36px ${FONT}`;
      ctx.fillText('Nespėjai...', cx, 202);
      ctx.font = `16px ${FONT}`;
      ctx.fillStyle = '#cfe3ff';
      ctx.fillText(`Surinkta šukių: ${game.shards}/${TOTAL_SHARDS}`, cx, 230);
    }
    ctx.fillStyle = '#9fb3d9';
    ctx.font = `14px ${FONT}`;
    const st = game.stats;
    ctx.fillText(`Įkritimai: ${st.falls} · Pagavo šešėliai: ${st.caught} · Zonos iš naujo: ${st.restarts} · ${diff().label}`, cx, 258);
  }

  // Meniu piešimas (ir paspaudimų zonos pelei / lietimui)
  function drawMenu() {
    const m = game.menu;
    const items = menuItems();
    const w = 470, itemH = 30, lineH = 19, pad = 16;
    ctx.font = `14px ${FONT}`;
    const lines = (m.lines || []).flatMap(l => wrapText(l, w - pad * 2));
    const h = (m.title ? 44 : 12) + lines.length * lineH + (lines.length ? 10 : 0) + items.length * itemH + 12;
    const x = W / 2 - w / 2;
    const y = m.top != null ? m.top : Math.max(34, H / 2 - h / 2);
    ctx.fillStyle = 'rgba(8,12,34,0.9)';
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = '#d9b44a';
    ctx.lineWidth = 2;
    ctx.strokeRect(x + 1, y + 1, w - 2, h - 2);
    let cy = y + 12;
    if (m.title) {
      ctx.textAlign = 'center';
      ctx.font = `bold 20px ${FONT}`;
      ctx.fillStyle = '#ffd24a';
      ctx.fillText(m.title, W / 2, y + 30);
      cy = y + 44;
    }
    ctx.textAlign = 'left';
    ctx.font = `14px ${FONT}`;
    ctx.fillStyle = '#dbe6ff';
    for (const l of lines) { ctx.fillText(l, x + pad, cy + 14); cy += lineH; }
    if (lines.length) cy += 10;
    m.rects = [];
    items.forEach((it, i) => {
      const ry = cy + i * itemH;
      const sel = i === m.sel;
      if (sel) {
        ctx.fillStyle = 'rgba(217,180,74,0.22)';
        ctx.fillRect(x + 8, ry + 2, w - 16, itemH - 4);
      }
      ctx.font = `${sel ? 'bold ' : ''}15px ${FONT}`;
      ctx.textAlign = 'left';
      ctx.fillStyle = sel ? '#ffd24a' : '#f2f5ff';
      const label = typeof it.label === 'function' ? it.label() : it.label;
      ctx.fillText((sel ? '▶ ' : '   ') + label, x + pad, ry + 20);
      if (it.value) {
        ctx.textAlign = 'right';
        ctx.fillStyle = sel ? '#ffe9a8' : '#a9bbdf';
        ctx.fillText(`◀ ${it.value()} ▶`, x + w - pad, ry + 20);
      }
      m.rects.push({ x: x + 8, y: ry, w: w - 16, h: itemH, i });
    });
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
      // ekrano efektai abiem režimais (pvz. anglių dūmai)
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
