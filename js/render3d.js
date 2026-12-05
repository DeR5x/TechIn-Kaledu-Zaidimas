/*
 * PAVOGTA ŽVAIGŽDĖ – 3D VARIKLIS (Three.js)
 *
 * Žaidimo logika (judėjimas, ledas, tiltai, šukės, šešėliai, trukdžiai) lieka
 * game.js faile ir veikia ant to paties langelių tinklelio. Šis failas tik
 * PIEŠIA tą pačią būseną 3D erdvėje, o modeliai aprašyti js/models3d.js:
 *   – statiniai daiktai (eglės, sienos, akmenukai, dekoracijos) – InstancedMesh
 *   – kintantys langeliai (šukės, tiltai, vartai...) – atskiri modeliai,
 *     perstatomi, kai pasikeičia langelio simbolis
 *   – kamera sklandžiai seka elfą, tamsiose zonose šviečia tik elfo žibintas
 *   – trukdžiai gali turėti savo 3D vaizdą per kabliuką scene3d(game, R, dt)
 *     ir nežinomiems langeliams – tile3d(game, R, x, y, t), kuris grąžina objektą.
 *
 * Jei WebGL neveikia, G.render3d.ok = false ir žaidimas lieka 2D.
 */
(function () {
  'use strict';

  const R3 = (G.render3d = { ok: false });
  if (!window.THREE || !G.models3d) return;
  const M = G.models3d, H = M.H;

  const canvas3d = document.getElementById('game3d');
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas: canvas3d, antialias: true });
  } catch (e) {
    console.warn('WebGL neveikia – liekame 2D', e);
    return;
  }
  R3.ok = true;

  // telefonuose – mažiau pikselių ir mažesnis šešėlių žemėlapis, kad neštrigtų
  const MOBILE = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, MOBILE ? 1.5 : 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(50, 640 / 448, 0.1, 200);
  // kamera beveik iš viršaus (~65°), kad sienos ir eglės neuždengtų elfo
  const CAM_OFFSET = new THREE.Vector3(0, 11.5, 5.4);
  const camTarget = new THREE.Vector3(10, 0, 7);

  // ---------- Šviesos ----------
  const hemi = new THREE.HemisphereLight(0xdfe8ff, 0x445566, 0.8);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xffffff, 0.8);
  sun.castShadow = true;
  sun.shadow.mapSize.set(MOBILE ? 1024 : 2048, MOBILE ? 1024 : 2048);
  Object.assign(sun.shadow.camera, { left: -15, right: 15, top: 15, bottom: -15, near: 1, far: 60 });
  sun.shadow.bias = -0.0008;
  scene.add(sun, sun.target);
  const lantern = new THREE.PointLight(0xffc27a, 1, 6, 1.6);
  scene.add(lantern);

  // ---------- Temos ----------
  const THEMES = {
    hub:     { bg: 0x0d1736, fog: [26, 48], hemi: [0xcfe0ff, 0x6a7890, 0.75], sun: [0xfff2dd, 0.75], lantern: [0.5, 5],
               floor: 0xe6edf6, outer: 0xc9d6e6, wall: 0x8a5530, wallH: 0.7, walls: 'logs', tree: 0x1f6b3a, snow: true,
               ornaments: true, deco: 'trees', extras: ['lamp', 'gift', 'cane', 'snowman'] },
    lake:    { bg: 0x0d1736, fog: [26, 48], hemi: [0xcfe0ff, 0x6a7890, 0.7], sun: [0xe8f0ff, 0.75], lantern: [0.5, 5],
               floor: 0xe6edf6, outer: 0xc9d6e6, wall: 0x7a879b, wallH: 0.6, walls: 'stone', ice: 0x7cc6ec, water: 0x0f3560,
               tree: 0x1f6b3a, snow: true, deco: 'trees', extras: ['snowman', 'lamp'] },
    forest:  { bg: 0x03050c, fog: [13, 21], hemi: [0x445a88, 0x101418, 0.07], sun: [0x8899cc, 0.06], lantern: [2.4, 0],
               floor: 0xdde6f0, outer: 0x1a2230, wall: 0x3a4640, wallH: 0.6, walls: 'mossy', tree: 0x174a2c, snow: true,
               deco: 'trees', magic: true, extras: ['mushroom', 'log'] },
    bridges: { bg: 0x0a1230, fog: [24, 46], hemi: [0xbfd2ff, 0x34445c, 0.7], sun: [0xdfe8ff, 0.75], lantern: [0.5, 5],
               floor: 0xe2e9f3, outer: 0x0b2240, wall: 0x6a7690, wallH: 0.6, walls: 'stone', water: 0x0c2a4d, bridge: 0x9fd2ec,
               snow: true, deco: 'water', extras: ['floe', 'berg'] },
    cave:    { bg: 0x020308, fog: [13, 22], hemi: [0x3a4466, 0x0a0b10, 0.12], sun: [0x6677aa, 0.08], lantern: [2.6, 0],
               floor: 0x5a6078, outer: 0x101220, wall: 0x2a2f48, wallH: 0.8, walls: 'cave', ice: 0x6fa8c9, water: 0x061226,
               bridge: 0x7fb3cf, tree: 0x174a2c, snow: false, deco: 'rocks', extras: ['stalag', 'crystal'] },
  };

  // vandens bangų tekstūra
  const waveTex = H.canvasTex(128, 128, (x) => {
    x.strokeStyle = 'rgba(190,225,255,0.5)'; x.lineWidth = 3;
    for (let i = 0; i < 4; i++) {
      x.beginPath();
      for (let k = 0; k <= 128; k += 4) {
        const y = 16 + i * 32 + Math.sin(k / 128 * Math.PI * 4 + i) * 5;
        if (k === 0) x.moveTo(k, y); else x.lineTo(k, y);
      }
      x.stroke();
    }
  });
  waveTex.wrapS = waveTex.wrapT = THREE.RepeatWrapping;

  // ---------- Viešas API trukdžiams ----------
  const R = {
    THREE, scene, camera, models: M,
    mat: H.mat, geo: H.geo, mesh: H.mesh, glow: H.glow, decal: H.decal, textSprite: H.textSprite, starShape: H.starShape, jitter: H.jitter,
    dyn: null,          // grupė, kuri išvaloma kiekvieną kartą perkrovus tinklelį (prisikėlus)
    gridKey: 0,         // keičiasi kartu su dyn
    levelKey: 0,        // keičiasi pakeitus zoną
    time: 0,
    elfSink: 0,         // kiek elfas „įklimpęs“ (pusnys)
    playerPos: new THREE.Vector3(),
    tile: (x, y, h) => new THREE.Vector3(x + 0.5, h || 0, y + 0.5),
  };
  R3.api = R;
  R3.renderer = renderer;
  R3.MOBILE = MOBILE;

  // Grafikos kokybė: „low“ – be šešėlių ir mažesnė raiška (silpnesniems telefonams)
  let quality = 'high';
  R3.setQuality = function (q) {
    quality = q === 'low' ? 'low' : 'high';
    sun.castShadow = quality === 'high';
    renderer.setPixelRatio(quality === 'low' ? 1 : Math.min(window.devicePixelRatio || 1, MOBILE ? 1.5 : 2));
    lastW = 0; // priverstinai perskaičiuoti dydį
    if (R3.onQuality) R3.onQuality(quality);
  };
  R3.getQuality = () => quality;

  // ---------- Veikėjai ----------
  const elf = M.elf();
  elf.scale.setScalar(1.15);
  scene.add(elf);
  const elfShadow = H.decal(0x000000, 0.25);
  elfShadow.scale.setScalar(0.65);
  scene.add(elfShadow);
  let walkPhase = 0;

  const enemyPool = [];

  // ---------- Sniegas ir dalelės ----------
  const SNOW_N = 700;
  const snowGeo = new THREE.BufferGeometry();
  const snowPos = new Float32Array(SNOW_N * 3);
  for (let i = 0; i < SNOW_N; i++) {
    snowPos[i * 3] = Math.random() * 30 - 5;
    snowPos[i * 3 + 1] = Math.random() * 8;
    snowPos[i * 3 + 2] = Math.random() * 24 - 5;
  }
  snowGeo.setAttribute('position', new THREE.BufferAttribute(snowPos, 3));
  const snow = new THREE.Points(snowGeo, new THREE.PointsMaterial({ color: 0xffffff, size: 0.07, transparent: true, opacity: 0.85, depthWrite: false }));
  scene.add(snow);

  const PART_N = 400;
  const partGeo = new THREE.BufferGeometry();
  const partPos = new Float32Array(PART_N * 3), partCol = new Float32Array(PART_N * 3);
  partGeo.setAttribute('position', new THREE.BufferAttribute(partPos, 3));
  partGeo.setAttribute('color', new THREE.BufferAttribute(partCol, 3));
  const parts = new THREE.Points(partGeo, new THREE.PointsMaterial({ size: 0.11, vertexColors: true, transparent: true, depthWrite: false }));
  parts.frustumCulled = false;
  scene.add(parts);
  const tmpColor = new THREE.Color();

  // ---------- Zonos statyba ----------
  let levelGroup = null, lastLevel = null, lastGrid = null, props = [], water = null, waves = null, theme = THEMES.hub;
  let waterBase = null;

  function applyTheme(th) {
    scene.background = new THREE.Color(th.bg);
    scene.fog = new THREE.Fog(th.bg, th.fog[0], th.fog[1]);
    hemi.color.setHex(th.hemi[0]); hemi.groundColor.setHex(th.hemi[1]); hemi.intensity = th.hemi[2];
    sun.color.setHex(th.sun[0]); sun.intensity = th.sun[1];
    snow.visible = !!th.snow;
  }

  function buildLevel(game) {
    if (levelGroup) scene.remove(levelGroup);
    levelGroup = new THREE.Group();
    scene.add(levelGroup);
    R.levelKey++;
    const lvl = game.level;
    theme = THEMES[lvl.theme] || THEMES.hub;
    const th = theme;
    applyTheme(th);
    const COLS = game.COLS, ROWS = game.ROWS;
    const cx = COLS / 2, cz = ROWS / 2;
    sun.position.set(cx - 7, 16, cz + 9);
    sun.target.position.set(cx, 0, cz);
    const rnd = H.rng(1234 + lvl.id.length * 97 + lvl.id.charCodeAt(0));

    // išorinė žemė už zonos ribų
    const outer = new THREE.Mesh(H.geo('outer', () => new THREE.PlaneGeometry(120, 120)), H.mat(th.outer, { rough: 1 }));
    outer.rotation.x = -Math.PI / 2;
    outer.position.set(cx, -0.21, cz);
    outer.receiveShadow = true;
    levelGroup.add(outer);

    // vanduo su tikromis bangomis (viršūnės kilnojamos kiekviename kadre)
    const wg = new THREE.PlaneGeometry(COLS + 0.02, ROWS + 0.02, COLS * 2, ROWS * 2);
    waterBase = Float32Array.from(wg.attributes.position.array);
    water = new THREE.Mesh(wg, new THREE.MeshStandardMaterial({
      color: th.water || 0x123a63, roughness: 0.15, metalness: 0.3, emissive: th.water || 0x123a63, emissiveIntensity: 0.25, flatShading: true,
    }));
    water.rotation.x = -Math.PI / 2;
    water.position.set(cx, -0.45, cz);
    water.receiveShadow = true;
    levelGroup.add(water);
    waves = new THREE.Mesh(H.geo('waves', () => new THREE.PlaneGeometry(COLS, ROWS)),
      new THREE.MeshBasicMaterial({ map: waveTex, transparent: true, opacity: 0.3, depthWrite: false }));
    waves.material.map.repeat.set(COLS / 2, ROWS / 2);
    waves.rotation.x = -Math.PI / 2;
    waves.position.set(cx, -0.4, cz);
    levelGroup.add(waves);

    // langelių sąrašai
    const grid = game.grid;
    const floors = [], ices = [], wallsX = [], wallsZ = [], trees = [];
    const isWall = (x, y) => x < 0 || y < 0 || x >= COLS || y >= ROWS || grid[y][x] === '#';
    for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
      const t = grid[y][x];
      const pl = { x: x + 0.5, y: 0, z: y + 0.5, tx: x, ty: y };
      if (t === '#') {
        // rąstai guli išilgai sienos
        if ((isWall(x - 1, y) || isWall(x + 1, y)) && !(isWall(x, y - 1) && isWall(x, y + 1))) wallsX.push(pl); else wallsZ.push(pl);
      } else if (t === 'i') ices.push(pl);
      else if (t !== '~' && t !== 'x' && t !== 'b') floors.push(pl);
      if (t === 'T') trees.push({ x: x + 0.5, z: y + 0.5, ry: rnd() * 6, s: 0.85 + rnd() * 0.3 });
    }

    // grindys ir ledas
    const slab = H.geo('slab', () => new THREE.BoxGeometry(1, 0.4, 1));
    M.instanced([{ g: slab, m: H.mat(th.floor, { rough: 0.95 }), pos: [0, -0.2, 0] }], floors, levelGroup);
    M.instanced([{ g: slab, m: H.mat(th.ice || 0xb3e1f6, { rough: 0.08, metal: 0.25 }), pos: [0, -0.22, 0] }], ices, levelGroup);
    M.instanced(M.iceCrackParts(), ices.map((p) => ({ ...p, ry: rnd() * 6, s: 0.8 + rnd() * 0.5 })), levelGroup);

    // sienos pagal temą
    const wallRot = () => (th.walls === 'logs' ? 0 : Math.floor(rnd() * 4) * Math.PI / 2);
    M.instanced(M.wallParts(th, 'x'), wallsX.map((p) => ({ ...p, ry: wallRot() })), levelGroup);
    M.instanced(M.wallParts(th, 'z'), wallsZ.map((p) => ({ ...p, ry: wallRot() })), levelGroup);
    if (th.walls === 'cave') {
      const some = wallsX.concat(wallsZ).filter(() => rnd() < 0.15).map((p) => ({ ...p, ry: rnd() * 6 }));
      M.instanced(M.crystalParts(), some, levelGroup);
    }

    // smulkmenos ant žemės (sniego kauburėliai, akmenukai, grybai oloje)
    const gp = M.groundParts(th);
    const smallA = [], smallB = [];
    for (const f of floors) {
      if (grid[f.ty][f.tx] !== '.') continue;
      const n = rnd();
      if (n < 0.45) smallA.push({ x: f.x + (rnd() - 0.5) * 0.7, y: 0, z: f.z + (rnd() - 0.5) * 0.7, ry: rnd() * 6, s: 0.6 + rnd() * 0.8 });
      if (n > 0.8) smallB.push({ x: f.x + (rnd() - 0.5) * 0.7, y: 0.01, z: f.z + (rnd() - 0.5) * 0.7, ry: rnd() * 6, s: 0.7 + rnd() * 0.6 });
    }
    M.instanced(gp.a, smallA, levelGroup);
    M.instanced(gp.b, smallB, levelGroup);

    // dekoracijos už zonos ribų
    const outside = () => {
      let x, z;
      do { x = rnd() * (COLS + 16) - 8; z = rnd() * (ROWS + 14) - 7; } while (x > -0.8 && x < COLS + 0.8 && z > -0.8 && z < ROWS + 0.8);
      return { x, z };
    };
    if (th.deco === 'trees') {
      for (let i = 0; i < 85; i++) { const p = outside(); trees.push({ x: p.x, y: -0.2, z: p.z, ry: rnd() * 6, s: 1.1 + rnd() * 0.7 }); }
    }
    M.instanced(M.treeParts(th), trees, levelGroup);
    const sets = M.decoSets(th);
    const COUNTS = { lamp: 6, gift: 10, cane: 8, snowman: 3, mushroom: 22, log: 6, floe: 30, berg: 8, stalag: 70, crystal: 18 };
    const NEAR = { lamp: 1, gift: 1, cane: 1, snowman: 1, crystal: 1 };
    for (const name of th.extras || []) {
      if (!sets[name]) continue;
      const places = [];
      for (let i = 0; i < (COUNTS[name] || 6); i++) {
        const p = outside();
        if (NEAR[name]) { // arčiau zonos krašto, kad būtų matyti
          const side = i % 4;
          if (side === 0) { p.x = -1.2 - rnd() * 1.5; p.z = rnd() * ROWS; }
          if (side === 1) { p.x = COLS + 1.2 + rnd() * 1.5; p.z = rnd() * ROWS; }
          if (side === 2) { p.z = -1.2 - rnd() * 1.2; p.x = rnd() * COLS; }
          if (side === 3) { p.z = ROWS + 1.2 + rnd() * 1.5; p.x = rnd() * COLS; }
        }
        places.push({ x: p.x, y: name === 'floe' || name === 'berg' ? 0 : -0.2, z: p.z, ry: rnd() * 6, s: name === 'stalag' ? 0.6 + rnd() * 1.2 : 0.8 + rnd() * 0.5 });
        if (name === 'lamp') {
          const gl = H.glow(0xffc27a, 1.6, 0.75);
          gl.position.set(p.x, 1.3, p.z);
          levelGroup.add(gl);
        }
        if (name === 'crystal' && i % 2 === 0) {
          const gl = H.glow(0x7fc8ff, 1.4, 0.5);
          gl.position.set(p.x, 0.3, p.z);
          levelGroup.add(gl);
        }
      }
      M.instanced(sets[name], places, levelGroup);
    }
    // oloje prie altoriaus – penkiasdešimt metų neatplėštų laiškų krūvelė
    if (sets.letters) {
      const alt = [];
      for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) if (grid[y][x] === 'A') alt.push({ x: x + 1.35, y: 0, z: y + 0.5, ry: 0.4 });
      M.instanced(sets.letters, alt, levelGroup);
    }

    props = [];
    for (let y = 0; y < ROWS; y++) props.push(new Array(COLS).fill(null));
  }

  function isBridge(c) { return c === 'b' || c === 'x'; }
  function bridgeHorizontal(game, x, y) {
    const t = game.api.tileAt;
    return isBridge(t(x - 1, y)) || isBridge(t(x + 1, y)) || !(isBridge(t(x, y - 1)) || isBridge(t(x, y + 1)));
  }

  function buildProp(game, t, x, y) {
    const th = theme;
    switch (t) {
      case '*': return M.shard();
      case 'E': return M.exit(() => game.api.exitOpen());
      case 'A': return M.altar(() => game.shards, game.TOTAL_SHARDS);
      case 'S': {
        const s = M.santa();
        s.rotation.y = Math.PI / 2; // žiūri į trobelės angą
        const mark = H.textSprite('!', '#ffd24a', 0.5);
        mark.position.y = 1.65;
        s.add(mark);
        s.userData.anim = (time) => {
          M.animateSanta(s, time, !game.talkedToSanta);
          mark.visible = !game.talkedToSanta;
          mark.position.y = 1.65 + Math.sin(time * 5) * 0.06;
        };
        return s;
      }
      case 'b': return M.bridge(th.bridge || 0x9fd2ec, bridgeHorizontal(game, x, y), () => game.player.x === x && game.player.y === y);
      case 'x': return M.broken(th.bridge || 0x9fd2ec, x * 0.37 + y * 0.71);
      case 'g': {
        const f = M.footprints();
        f.rotation.y = ((x * 7 + y * 3) % 4) * 0.4;
        return f;
      }
      case '.': case '#': case '~': case 'i': case 'T': case 'P': case 'h': case 'v': return null;
      default: {
        // nežinomas langelis – gal jį piešia trukdis
        let obj = null;
        for (const d of G.disruptions.active()) {
          if (typeof d.tile3d === 'function') {
            try { obj = d.tile3d(game, R, x, y, t); } catch (e) { console.error(d.id, 'tile3d', e); }
            if (obj) break;
          }
        }
        return obj;
      }
    }
  }

  function syncProps(game) {
    const grid = game.grid;
    for (let y = 0; y < game.ROWS; y++) for (let x = 0; x < game.COLS; x++) {
      const t = grid[y][x];
      const cur = props[y][x];
      if (cur && cur.ch === t) continue;
      if (cur && cur.obj) levelGroup.remove(cur.obj);
      const obj = buildProp(game, t, x, y);
      if (obj) { obj.position.x += x + 0.5; obj.position.z += y + 0.5; levelGroup.add(obj); }
      props[y][x] = { ch: t, obj };
    }
  }

  function animateProps(t) {
    for (const row of props) for (const p of row) {
      if (p && p.obj && p.obj.userData.anim) p.obj.userData.anim(t);
    }
  }

  function animateWater(t) {
    if (!water) return;
    const pos = water.geometry.attributes.position;
    const a = pos.array;
    for (let i = 0; i < pos.count; i++) {
      const x = waterBase[i * 3], y = waterBase[i * 3 + 1];
      a[i * 3 + 2] = Math.sin(x * 1.7 + t * 1.6) * 0.035 + Math.cos(y * 2.1 + t * 1.3) * 0.03;
    }
    pos.needsUpdate = true;
    water.geometry.computeVertexNormals();
    waves.material.map.offset.x = t * 0.05;
    waves.material.map.offset.y = Math.sin(t * 0.5) * 0.05;
  }

  // ---------- Kadras ----------
  let lastW = 0, lastH = 0, lastNow = performance.now();

  function resize() {
    const w = canvas3d.clientWidth, h = canvas3d.clientHeight;
    if (!w || !h) return;
    if (w !== lastW || h !== lastH) {
      lastW = w; lastH = h;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    }
  }

  R3.resize = function (cam) {
    const w = canvas3d.clientWidth, h = canvas3d.clientHeight;
    if (!w || !h) return;
    resize();
    if (cam && cam.aspect !== w / h) { cam.aspect = w / h; cam.updateProjectionMatrix(); }
  };

  R3.render = function (game) {
    const now = performance.now();
    const dt = Math.min(0.05, (now - lastNow) / 1000);
    lastNow = now;
    R.time = game.time;
    resize();

    if (game.level !== lastLevel) { lastLevel = game.level; lastGrid = null; buildLevel(game); }
    if (game.grid !== lastGrid) {
      lastGrid = game.grid;
      if (R.dyn) levelGroup.remove(R.dyn);
      R.dyn = new THREE.Group();
      levelGroup.add(R.dyn);
      R.gridKey++;
    }
    syncProps(game);
    animateProps(game.time);
    animateWater(game.time);

    // elfo padėtis
    const p = game.player;
    const px = p.fx + (p.x - p.fx) * p.t + 0.5, pz = p.fy + (p.y - p.fy) * p.t + 0.5;
    R.playerPos.set(px, 0, pz);

    // trukdžių 3D vaizdai
    R.elfSink = 0;
    G.disruptions.call('scene3d', game, R, dt);

    // elfas
    const moving = p.moving && !p.sliding;
    if (moving) walkPhase = p.t; else if (!p.moving) walkPhase = 0;
    M.animateElf(elf, { time: game.time, moving, sliding: p.moving && p.sliding, phase: walkPhase, lantern: !!game.level.dark });
    elf.position.set(px, -R.elfSink, pz);
    elfShadow.position.set(px, 0.013, pz);
    elfShadow.visible = R.elfSink === 0;
    const targetRot = Math.atan2(p.dx, p.dy);
    let diff = targetRot - elf.rotation.y;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    elf.rotation.y += diff * Math.min(1, dt * 14);
    elf.visible = !(p.safe > 0 && Math.floor(game.time * 12) % 2);

    // šešėliai
    while (enemyPool.length < game.enemies.length) { const e = M.shadow(); enemyPool.push(e); scene.add(e); }
    enemyPool.forEach((m, i) => {
      const e = game.enemies[i];
      m.visible = !!e;
      if (e) {
        const ex = e.fx + (e.x - e.fx) * e.t + 0.5, ez = e.fy + (e.y - e.fy) * e.t + 0.5;
        m.position.set(ex, Math.sin(game.time * 3 + i) * 0.06, ez);
        m.rotation.y = Math.atan2(e.dx, e.dy);
      }
      M.animateShadow(m, game.time, i, scene);
    });

    // dalelės (iš 2D koordinačių į 3D)
    const T = game.TILE;
    let n = 0;
    for (const pt of game.particles) {
      if (n >= PART_N) break;
      const life = 1 - pt.t / pt.life;
      partPos[n * 3] = pt.x / T;
      partPos[n * 3 + 1] = 0.3 + life * 0.6;
      partPos[n * 3 + 2] = pt.y / T;
      tmpColor.set(pt.color);
      partCol[n * 3] = tmpColor.r; partCol[n * 3 + 1] = tmpColor.g; partCol[n * 3 + 2] = tmpColor.b;
      n++;
    }
    partGeo.setDrawRange(0, n);
    partGeo.attributes.position.needsUpdate = true;
    partGeo.attributes.color.needsUpdate = true;

    // sniegas krenta aplink kamerą
    if (snow.visible) {
      for (let i = 0; i < SNOW_N; i++) {
        snowPos[i * 3 + 1] -= dt * (0.6 + (i % 7) * 0.12);
        snowPos[i * 3] += Math.sin(game.time + i) * dt * 0.15;
        if (snowPos[i * 3 + 1] < -0.2) {
          snowPos[i * 3] = camTarget.x + Math.random() * 26 - 13;
          snowPos[i * 3 + 1] = 7 + Math.random();
          snowPos[i * 3 + 2] = camTarget.z + Math.random() * 20 - 8;
        }
      }
      snowGeo.attributes.position.needsUpdate = true;
    }

    // elfo žibintas
    const th = theme;
    lantern.intensity = th.lantern[0];
    lantern.distance = game.level.dark ? game.level.dark * 1.35 : th.lantern[1];
    lantern.position.set(px, 1.4, pz + 0.2);

    // kamera
    const k = 1 - Math.exp(-dt * 5);
    camTarget.x += (px - camTarget.x) * k;
    camTarget.z += (pz - camTarget.z) * k;
    camera.position.copy(camTarget).add(CAM_OFFSET);
    if (game.shakeT > 0) {
      camera.position.x += (Math.random() - 0.5) * 0.25;
      camera.position.y += (Math.random() - 0.5) * 0.25;
    }
    camera.lookAt(camTarget.x, 0.2, camTarget.z - 0.4);

    renderer.render(scene, camera);
  };
})();
