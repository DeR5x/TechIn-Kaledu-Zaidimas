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
  const camera = new THREE.PerspectiveCamera(50, 640 / 448, 0.05, 400);
  scene.add(camera); // kad prie kameros pritvirtintos rankos būtų matomos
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
  const lantern = new THREE.PointLight(0xffd6a0, 1, 6, 1.6);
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

  // Pirmuoju asmeniu sienos aukštesnės už elfo akis – tikras labirintas
  const FP_WALL = { hub: 1.25, lake: 1.05, forest: 1.5, bridges: 1.05, cave: 2.3 };
  const camMode = () => 'fp'; // žaidimas tik pirmuoju asmeniu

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
  R.exitFacing = function (game, x, y) {
    let best = { dx: 0, dy: 1 }, bestN = -1;
    for (const [dx, dy] of [[0, 1], [-1, 0], [1, 0], [0, -1]]) {
      let n = 0;
      for (let k = 1; k < 8; k++) {
        const t = game.api.tileAt(x + dx * k, y + dy * k);
        if (t === '#' || t === 'T') break;
        n++;
      }
      if (n > bestN) { bestN = n; best = { dx, dy }; }
    }
    return best;
  };
  R3.renderer = renderer;
  R3.MOBILE = MOBILE;

  // Grafikos kokybė: „low“ – be šešėlių ir mažesnė raiška (silpnesniems telefonams)
  let quality = 'high';
  R3.setQuality = function (q) {
    quality = q === 'low' ? 'low' : 'high';
    sun.castShadow = quality === 'high';
    renderer.setPixelRatio(quality === 'low' ? 1 : Math.min(window.devicePixelRatio || 1, MOBILE ? 1.5 : 2));
    lastW = 0; // priverstinai perskaičiuoti dydį
    lastLevel = null; // zona perstatoma (kitokios eglės)
    if (R3.onQuality) R3.onQuality(quality);
  };
  R3.getQuality = () => quality;

  // ---------- Galutinis vaizdas: HDR → švytėjimas (bloom) → ACES → sRGB ----------
  // Kaip Unity „post-processing“: ryškios šviesos (žibintai, šukės, kristalai,
  // pašvaistė) švyti, tonai suspaudžiami ACES kreive, kraštai lengvai patamsinti.
  const FinalShader = {
    uniforms: { tDiffuse: { value: null }, exposure: { value: 1.0 }, vignette: { value: 0.32 } },
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `
      uniform sampler2D tDiffuse; uniform float exposure; uniform float vignette; varying vec2 vUv;
      vec3 RRTAndODTFit(vec3 v) { vec3 a = v * (v + 0.0245786) - 0.000090537; vec3 b = v * (0.983729 * v + 0.4329510) + 0.238081; return a / b; }
      vec3 aces(vec3 c) {
        const mat3 IN = mat3(vec3(0.59719, 0.07600, 0.02840), vec3(0.35458, 0.90834, 0.13383), vec3(0.04823, 0.01566, 0.83777));
        const mat3 OUT = mat3(vec3(1.60475, -0.10208, -0.00327), vec3(-0.53108, 1.10813, -0.07276), vec3(-0.07367, -0.00605, 1.07602));
        c *= exposure / 0.6; c = IN * c; c = RRTAndODTFit(c); c = OUT * c; return clamp(c, 0.0, 1.0);
      }
      vec3 toSRGB(vec3 c) { return mix(pow(c, vec3(0.41666)) * 1.055 - vec3(0.055), c * 12.92, vec3(lessThanEqual(c, vec3(0.0031308)))); }
      void main() {
        vec3 c = aces(texture2D(tDiffuse, vUv).rgb);
        vec2 d = vUv - 0.5;
        c *= 1.0 - vignette * dot(d, d) * 1.6;
        c = toSRGB(c);
        c += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) / 255.0;   // be spalvų juostų
        gl_FragColor = vec4(c, 1.0);
      }`,
  };
  let composer = null, renderPass = null, bloomPass = null, finalPass = null, compKey = '';
  function buildComposer() {
    if (!THREE.EffectComposer || !THREE.UnrealBloomPass) return null;
    const gl2 = renderer.capabilities.isWebGL2;
    const opts = { format: THREE.RGBAFormat, type: gl2 ? THREE.HalfFloatType : THREE.UnsignedByteType };
    const rt = gl2 && quality === 'high' && THREE.WebGLMultisampleRenderTarget
      ? new THREE.WebGLMultisampleRenderTarget(4, 4, opts) : new THREE.WebGLRenderTarget(4, 4, opts);
    const c = new THREE.EffectComposer(renderer, rt);
    renderPass = new THREE.RenderPass(scene, camera);
    c.addPass(renderPass);
    bloomPass = null;
    if (quality === 'high') {
      bloomPass = new THREE.UnrealBloomPass(new THREE.Vector2(256, 256), 0.45, 0.5, 1.05);
      c.addPass(bloomPass);
    }
    finalPass = new THREE.ShaderPass(FinalShader);
    c.addPass(finalPass);
    return c;
  }
  R3.exposure = 1.0;
  // Piešia sceną per galutinio vaizdo grandinę (naudoja ir js/cinematic3d.js)
  R3.present = function (scn, cam) {
    const key = quality;
    if (key !== compKey) { compKey = key; if (composer) composer.renderTarget1.dispose(), composer.renderTarget2.dispose(); composer = buildComposer(); }
    if (!composer) { renderer.render(scn, cam); return; }
    const pr = renderer.getPixelRatio(), sz = renderer.getSize(new THREE.Vector2());
    if (composer._w !== sz.x || composer._h !== sz.y || composer._pr !== pr) {
      composer._w = sz.x; composer._h = sz.y; composer._pr = pr;
      composer.setPixelRatio(pr);
      composer.setSize(sz.x, sz.y);
    }
    renderPass.scene = scn;
    renderPass.camera = cam;
    finalPass.uniforms.exposure.value = R3.exposure;
    composer.render();
  };

  // ---------- Veikėjai ----------
  const elf = M.elf();
  elf.scale.setScalar(1.15);
  scene.add(elf);
  const elfShadow = H.decal(0x000000, 0.25);
  elfShadow.scale.setScalar(0.65);
  scene.add(elfShadow);
  let walkPhase = 0, camYaw = 0, yawVel = 0, snapYaw = true;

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

  // ---------- Dangus: žvaigždės, mėnulis, pašvaistė, kalnai (matomi pirmuoju asmeniu) ----------
  const sky = new THREE.Group();
  scene.add(sky);
  (function buildSkyObjects() {
    const rnd = H.rng(777);
    const n = 1100, sp = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const a = rnd() * Math.PI * 2, e = 0.08 + rnd() * 1.4;
      sp[i * 3] = Math.cos(a) * Math.cos(e) * 160; sp[i * 3 + 1] = Math.sin(e) * 160; sp[i * 3 + 2] = Math.sin(a) * Math.cos(e) * 160;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(sp, 3));
    sky.userData.stars = new THREE.Points(g, new THREE.PointsMaterial({ color: 0xffffff, size: 1.6, sizeAttenuation: false, fog: false, transparent: true, opacity: 0.9 }));
    const moon = new THREE.Mesh(new THREE.SphereGeometry(4, 20, 14), new THREE.MeshBasicMaterial({ color: 0xf4f1e4, fog: false }));
    moon.position.set(-60, 55, -120);
    const mg = H.glow(0xcfe0ff, 26, 0.3); mg.material.fog = false; mg.position.copy(moon.position);
    const auroraTex = H.canvasTex(64, 128, (x, w, h) => {
      const gr = x.createLinearGradient(0, 0, 0, h);
      gr.addColorStop(0, 'rgba(120,80,255,0)'); gr.addColorStop(0.35, 'rgba(140,90,255,0.35)');
      gr.addColorStop(0.7, 'rgba(60,255,170,0.7)'); gr.addColorStop(1, 'rgba(60,255,170,0)');
      x.fillStyle = gr; x.fillRect(0, 0, w, h);
    });
    const ag = new THREE.PlaneGeometry(160, 22, 60, 1);
    const aurora = new THREE.Mesh(ag, new THREE.MeshBasicMaterial({ map: auroraTex, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }));
    aurora.position.set(0, 45, -95);
    aurora.rotation.x = -0.3;
    aurora.userData.base = Float32Array.from(ag.attributes.position.array);
    sky.add(sky.userData.stars, moon, mg, aurora);
    sky.userData.aurora = aurora;
    // kalnų žiedas ir Ledinis kalnas su šviečiančiu langeliu
    const mtns = new THREE.Group();
    // Lambert medžiaga flatShading nepalaiko (r128) – Phong be blizgesio atrodo taip pat, bet su briaunomis
    const mM = new THREE.MeshPhongMaterial({ color: 0x33415f, flatShading: true, shininess: 0, fog: false });
    const cM = new THREE.MeshPhongMaterial({ color: 0xe8eefc, flatShading: true, shininess: 0, fog: false });
    for (let i = 0; i < 12; i++) {
      const a = i / 12 * Math.PI * 2 + 0.2, d = 95 + rnd() * 25, r = 18 + rnd() * 14, h = 22 + rnd() * 18;
      const m = new THREE.Mesh(H.jitter(new THREE.ConeGeometry(r, h, 8, 3), 2.5, i), mM);
      m.position.set(Math.cos(a) * d, h / 2 - 3, Math.sin(a) * d);
      const c = new THREE.Mesh(H.jitter(new THREE.ConeGeometry(r * 0.4, h * 0.4, 8, 2), 1, i + 50), cM);
      c.position.set(m.position.x, h - 3 - h * 0.2 + 0.3, m.position.z);
      mtns.add(m, c);
    }
    const ice = new THREE.Mesh(H.jitter(new THREE.ConeGeometry(26, 40, 9, 3), 2.5, 99), mM);
    ice.position.set(30, 17, -100);
    const iceCap = new THREE.Mesh(H.jitter(new THREE.ConeGeometry(11, 16, 9, 2), 1, 98), cM);
    iceCap.position.set(30, 30.5, -100);
    const win = H.glow(0xffb84a, 6, 0.9); win.material.fog = false;
    win.position.set(30, 27, -88);
    mtns.add(ice, iceCap, win);
    sky.add(mtns);
    sky.userData.mtns = mtns;
    sky.userData.win = win;
  })();
  function buildSky(themeId) {
    const outdoor = themeId !== 'cave';
    sky.userData.outdoor = outdoor;
    sky.userData.mtns.visible = outdoor;
    sky.userData.aurora.visible = outdoor;
    sky.userData.aurora.material.opacity = themeId === 'forest' ? 0.25 : 0.5;
  }

  // ---------- Elfo rankos pirmuoju asmeniu (pirštinės ir žibintas) ----------
  const hands = new THREE.Group();
  (function buildHands() {
    const red = H.mat(0xc62f2f, { rough: 0.7 }), green = H.mat(0x2e8b3e, { rough: 0.8 }), white = H.mat(0xffffff);
    for (const side of [-1, 1]) {
      const g = new THREE.Group();
      const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.05, 0.3, 10), green);
      sleeve.rotation.x = Math.PI / 2.4;
      sleeve.position.set(0, -0.02, 0.12);
      const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.018, 6, 12), white);
      cuff.position.set(0, 0.03, -0.02);
      cuff.rotation.x = Math.PI / 2.4;
      const mitt = new THREE.Mesh(new THREE.SphereGeometry(0.06, 12, 10), red);
      mitt.scale.set(1, 0.85, 1.2);
      mitt.position.set(0, 0.05, -0.07);
      const thumb = new THREE.Mesh(new THREE.SphereGeometry(0.025, 8, 6), red);
      thumb.position.set(-side * 0.05, 0.07, -0.05);
      g.add(sleeve, cuff, mitt, thumb);
      g.scale.setScalar(0.8);
      g.position.set(side * 0.27, -0.3, -0.45);
      hands.add(g);
      hands.userData[side < 0 ? 'left' : 'right'] = g;
    }
    // žibintas dešinėje rankoje
    const lan = new THREE.Group();
    const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.04, 0.08, 6), H.mat(0xffd27a, { emissive: 0xffa531, ei: 1.4 }));
    const lid = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.035, 6), H.mat(0x2b2b2b, { metal: 0.6 }));
    lid.position.y = 0.06;
    const lg = H.glow(0xffb84a, 0.35, 0.8);
    lan.add(glass, lid, lg);
    lan.position.set(0, -0.06, -0.08);
    hands.userData.right.add(lan);
    hands.userData.lantern = lan;
    hands.traverse((o) => { if (o.isMesh) o.renderOrder = 10; });
  })();
  camera.add(hands);

  // ---------- Automatinė raiška: jei kadrai lėti, sumažiname pikselių skaičių ----------
  let frameAcc = 0, frameN = 0, dprScale = 1;
  function adaptResolution(dt) {
    frameAcc += dt; frameN++;
    if (frameAcc < 2) return;
    const avg = frameAcc / frameN;
    frameAcc = 0; frameN = 0;
    const base = Math.min(window.devicePixelRatio || 1, MOBILE ? 1.5 : 2) * (quality === 'low' ? 0.7 : 1);
    if (avg > 1 / 40 && dprScale > 0.55) dprScale -= 0.15;          // < 40 kadrų/s – mažiname
    else if (avg < 1 / 57 && dprScale < 1) dprScale = Math.min(1, dprScale + 0.1);
    const want = Math.max(0.6, base * dprScale);
    if (Math.abs(renderer.getPixelRatio() - want) > 0.01) { renderer.setPixelRatio(want); lastW = 0; }
  }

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

  let builtMode = null, hasWater = false;
  // ---------- Paviršiai: sniegas su reljefu ir žvilgančiomis kruopelėmis, blizgus ledas ----------
  // Sniego reljefas: besikartojantis triukšmas -> normalių žemėlapis
  const snowNormal = (function () {
    const N = 128, h = new Float32Array(N * N);
    const rnd = H.rng(4242);
    const oct = [[8, 0.6], [16, 0.3], [32, 0.15]];
    for (const [f, amp] of oct) {
      const g = []; for (let i = 0; i < f * f; i++) g.push(rnd());
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
        const fx = x / N * f, fy = y / N * f, x0 = Math.floor(fx), y0 = Math.floor(fy);
        const tx = fx - x0, ty = fy - y0, sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
        const v = (i, j) => g[((j % f) * f) + (i % f)];
        const top = v(x0, y0) + (v(x0 + 1, y0) - v(x0, y0)) * sx, bot = v(x0, y0 + 1) + (v(x0 + 1, y0 + 1) - v(x0, y0 + 1)) * sx;
        h[y * N + x] += (top + (bot - top) * sy) * amp;
      }
    }
    const t = H.canvasTex(N, N, (x) => {
      const img = x.createImageData(N, N);
      for (let y = 0; y < N; y++) for (let xx = 0; xx < N; xx++) {
        const dx = h[y * N + (xx + 1) % N] - h[y * N + (xx + N - 1) % N], dy = h[((y + 1) % N) * N + xx] - h[((y + N - 1) % N) * N + xx];
        const nx = -dx * 3, ny = -dy * 3, l = Math.hypot(nx, ny, 1), k = (y * N + xx) * 4;
        img.data[k] = (nx / l * 0.5 + 0.5) * 255; img.data[k + 1] = (ny / l * 0.5 + 0.5) * 255; img.data[k + 2] = (1 / l * 0.5 + 0.5) * 255; img.data[k + 3] = 255;
      }
      x.putImageData(img, 0, 0);
    });
    t.encoding = THREE.LinearEncoding;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    return t;
  })();
  // Žvilgančios sniego kruopelės: mažyčiai blyksniai, kurie mirga sukantis kamerai
  function addSparkle(m, amount) {
    m.onBeforeCompile = (sh) => {
      sh.vertexShader = 'varying vec3 vWPs;\n' + sh.vertexShader.replace('#include <worldpos_vertex>',
        `#include <worldpos_vertex>
        vec4 wq = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          wq = instanceMatrix * wq;
        #endif
        vWPs = (modelMatrix * wq).xyz;`);
      sh.fragmentShader = 'varying vec3 vWPs;\n' + sh.fragmentShader.replace('#include <dithering_fragment>',
        `#include <dithering_fragment>
        vec3 cell = floor(vWPs * 38.0);
        vec3 vdir = normalize(cameraPosition - vWPs);
        float hsh = fract(sin(dot(cell + floor(vdir * 9.0), vec3(12.9898, 78.233, 37.719))) * 43758.5453);
        float sp = smoothstep(0.985, 1.0, hsh) * ${amount.toFixed(2)};
        gl_FragColor.rgb += sp * (totalEmissiveRadiance + reflectedLight.directDiffuse * 5.0 + reflectedLight.indirectDiffuse * 3.0);`);
    };
    m.customProgramCacheKey = () => 'sparkle' + amount;
    return m;
  }
  // Atspindžių aplinka ledui ir vandeniui (naktinis dangus, šviesesnis horizontas)
  const envCache = {};
  function envFor(th) {
    const key = th.bg + ':' + th.floor;
    if (envCache[key]) return envCache[key];
    const dim = th === THEMES.forest || th === THEMES.cave;
    const top = new THREE.Color(th.bg).convertLinearToSRGB(), hor = new THREE.Color(th.floor).convertLinearToSRGB().multiplyScalar(dim ? 0.12 : 0.7);
    const S = 32, moon = new THREE.Vector3(-0.4, 0.45, -0.8).normalize(), d = new THREE.Vector3();
    // kubo sienelės: +x, -x, +y, -y, +z, -z
    const faces = [(u, v) => d.set(1, -v, -u), (u, v) => d.set(-1, -v, u), (u, v) => d.set(u, 1, v),
      (u, v) => d.set(u, -1, -v), (u, v) => d.set(u, -v, 1), (u, v) => d.set(-u, -v, -1)];
    const imgs = faces.map((f) => {
      const c = document.createElement('canvas'); c.width = c.height = S;
      const x = c.getContext('2d'), img = x.createImageData(S, S);
      for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
        f((i + 0.5) / S * 2 - 1, (j + 0.5) / S * 2 - 1).normalize();
        const k = Math.min(1, Math.max(0, (d.y + 0.05) / 0.55)), sk = k * k * (3 - 2 * k);
        const glint = Math.pow(Math.max(0, d.dot(moon)), 60) * (dim ? 0.2 : 1);
        const o = (j * S + i) * 4;
        img.data[o] = Math.min(255, (hor.r + (top.r - hor.r) * sk + glint) * 255);
        img.data[o + 1] = Math.min(255, (hor.g + (top.g - hor.g) * sk + glint * 0.97) * 255);
        img.data[o + 2] = Math.min(255, (hor.b + (top.b - hor.b) * sk + glint * 0.9) * 255);
        img.data[o + 3] = 255;
      }
      x.putImageData(img, 0, 0);
      return c;
    });
    const t = new THREE.CubeTexture(imgs);
    t.encoding = THREE.sRGBEncoding;
    t.needsUpdate = true;
    envCache[key] = t;
    return t;
  }
  let snowMat = null, iceMat = null;

  function buildLevel(game) {
    builtMode = camMode(game) === 'fp' ? 'fp' : 'other';
    if (levelGroup) scene.remove(levelGroup);
    levelGroup = new THREE.Group();
    scene.add(levelGroup);
    R.levelKey++;
    const lvl = game.level;
    theme = THEMES[lvl.theme] || THEMES.hub;
    const th = builtMode === 'fp' ? Object.assign({}, theme, { wallH: FP_WALL[lvl.theme] || 1.2 }) : theme;
    applyTheme(th);
    buildSky(lvl.theme);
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
      envMap: envFor(th), envMapIntensity: 1.2,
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
    hasWater = false;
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
      if (t === '~' || t === 'x' || t === 'b') hasWater = true;
      if (t === 'T') trees.push({ x: x + 0.5, z: y + 0.5, ry: rnd() * 6, s: 0.85 + rnd() * 0.3 });
    }

    // grindys ir ledas
    const slab = H.geo('slab', () => new THREE.BoxGeometry(1, 0.4, 1));
    const env = envFor(th);
    snowMat = addSparkle(new THREE.MeshStandardMaterial({
      color: th.floor, roughness: 0.92, normalMap: snowNormal, normalScale: new THREE.Vector2(th.snow ? 0.55 : 0.8, th.snow ? 0.55 : 0.8),
    }), th.snow ? 1.0 : 0.25);
    iceMat = new THREE.MeshPhysicalMaterial({
      color: th.ice || 0xb3e1f6, roughness: 0.06, metalness: 0.05, clearcoat: 1, clearcoatRoughness: 0.04,
      envMap: env, envMapIntensity: 1.4,
    });
    M.instanced([{ g: slab, m: snowMat, pos: [0, -0.2, 0] }], floors, levelGroup);
    M.instanced([{ g: slab, m: iceMat, pos: [0, -0.22, 0] }], ices, levelGroup);
    M.instanced(M.iceCrackParts(), ices.map((p) => ({ ...p, ry: rnd() * 6, s: 0.8 + rnd() * 0.5 })), levelGroup);

    // sienos pagal temą
    const wallRot = () => (th.walls === 'logs' ? 0 : Math.floor(rnd() * 4) * Math.PI / 2);
    if (th.walls !== 'logs' && M.hasAssets()) {
      // tikros uolos (Quaternius): kiekvienam sienos langeliui – atsitiktinė uola,
      // ištempta iki sienos aukščio; ant viršaus – sniegas (ne oloje)
      const cave = th.walls === 'cave';
      const opt = { width: 1.25, snow: cave ? 0 : lvl.dark ? 0.45 : 1, tint: cave ? 0x59607a : th.walls === 'mossy' ? 0x8a9a8c : 0xc4ccd8 };
      const kinds = ['rockBig1', 'rockBig2', 'rockMed1', 'rockMed3'];
      const groups = kinds.map(() => []);
      for (const p of wallsX.concat(wallsZ)) {
        const k = Math.floor(rnd() * kinds.length);
        const big = k < 2;
        groups[k].push({ ...p, ry: rnd() * 6.28, s: 1, sx: 1 + rnd() * 0.15, sz: 1 + rnd() * 0.15,
          sy: (th.wallH + (cave ? 0.5 : 0.15)) / (big ? 0.9 : 0.8) * (0.9 + rnd() * 0.2) });
      }
      kinds.forEach((k, i) => M.instanced(M.asset(k, opt), groups[i], levelGroup));
    } else {
      M.instanced(M.wallParts(th, 'x'), wallsX.map((p) => ({ ...p, ry: wallRot() })), levelGroup);
      M.instanced(M.wallParts(th, 'z'), wallsZ.map((p) => ({ ...p, ry: wallRot() })), levelGroup);
    }
    if (lvl.theme === 'hub') buildHutRoof(grid, th);
    if (lvl.theme === 'cave') buildCaveCeiling(th, COLS, ROWS, rnd);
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
    if (M.hasAssets()) {
      // tikros eglės (Quaternius) su sniegu ant šakų
      const leafTint = lvl.theme === 'forest' ? 0x3f6e4c : 0x8fae86;
      const dark = !!lvl.dark;   // tamsoje (po žibintu) mažiau sniego ant spyglių, kad neatrodytų kaip popierius
      const inner = { height: 2.3, maxWidth: dark ? 1.0 : 1.15, snow: dark ? 0 : 0.85, leafTint };   // zonoje – siauros, kad šakos nelįstų į takus
      const outer = { height: 2.6, snow: 0.85, leafTint };
      // žemos kokybės režime – tik paprasčiausia eglė (mažiau viršūnių telefonams)
      const kinds = quality === 'low' ? ['pine5'] : ['pine1', 'pine2', 'pine4', 'pine5'];
      const gIn = kinds.map(() => []), gOut = kinds.map(() => []);
      trees.forEach((t, i) => (t.y === undefined ? gIn : gOut)[(i * 7 + Math.floor(rnd() * 4)) % kinds.length].push(t));
      // tamsioje zonoje rūkas baigiasi po kelių žingsnių – eglių už ribų nesimato, jų nestatome
      if (dark) gOut.forEach((g) => { g.length = 0; });
      // tolimos eglės (už zonos) šešėlių nemeta – jų vis tiek nesimatytų
      const noShadow = (parts) => parts.map((p) => ({ ...p, shadow: false }));
      kinds.forEach((k, i) => { M.instanced(M.asset(k, inner), gIn[i], levelGroup); M.instanced(noShadow(M.asset(k, outer)), gOut[i], levelGroup); });
      if (th.ornaments) M.instanced(M.treeParts(th).filter(p => p.shadow === false || p.m.emissive && p.m.emissive.getHex()), trees.filter(t => t.y === undefined).map(t => ({ ...t, s: t.s * 1.5 })), levelGroup);
    } else {
      M.instanced(M.treeParts(th), trees, levelGroup);
    }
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

  // Kalėdų Senelio trobelės stogas (dirbtuvėse): randame sienas aplink Senelį
  function buildHutRoof(grid, th) {
    let sx = -1, sy = -1;
    for (let y = 0; y < grid.length; y++) for (let x = 0; x < grid[y].length; x++) if (grid[y][x] === 'S') { sx = x; sy = y; }
    if (sx < 0) return;
    let x0 = 99, x1 = -1, y0 = 99, y1 = -1;
    for (let y = sy - 2; y <= sy + 2; y++) for (let x = sx - 2; x <= sx + 2; x++) {
      if (y <= 0 || x <= 0 || y >= grid.length - 1 || x >= grid[0].length - 1) continue;
      if (grid[y][x] === '#') { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    }
    if (x1 < 0) return;
    const W2 = x1 - x0 + 1, D2 = y1 - y0 + 1;           // plotis (x) ir gylis (z) langeliais
    const cx = x0 + W2 / 2, cz = y0 + D2 / 2;
    const base = th.wallH + 0.22, rise = 1.15, half = D2 / 2 + 0.25;
    const ang = Math.atan2(rise, half), len = Math.hypot(rise, half) + 0.1;
    const roof = new THREE.Group();
    const roofM = H.mat(0x8c2323, { rough: 0.75 }), snowM = H.mat(0xf6f9ff, { rough: 1, flat: true });
    const woodM = H.mat(0x7a4a2b, { rough: 0.9 });
    for (const side of [-1, 1]) {
      const slope = H.mesh(new THREE.BoxGeometry(W2 + 0.6, 0.14, len), roofM);
      slope.position.set(cx, base + rise / 2, cz + side * half / 2);
      slope.rotation.x = side * ang;
      const snowL = H.mesh(H.jitter(new THREE.BoxGeometry(W2 + 0.4, 0.14, len * 0.92, 8, 1, 4), 0.05, side + 3), snowM);
      snowL.position.set(cx, base + rise / 2 + 0.1, cz + side * half / 2);
      snowL.rotation.x = side * ang;
      roof.add(slope, snowL);
      // varvekliai palei stogo kraštą
      for (let i = 0; i < W2 * 3; i++) {
        const l = 0.12 + ((i * 7) % 4) * 0.05;
        const ic = new THREE.Mesh(H.geo('hutic' + l.toFixed(2), () => new THREE.ConeGeometry(0.035, l, 5)), H.mat(0xdff6ff, { rough: 0.05 }));
        ic.rotation.x = Math.PI;
        ic.position.set(x0 - 0.2 + i / 3 + 0.15, base - 0.05 - l / 2, cz + side * (half + 0.02));
        roof.add(ic);
      }
    }
    // frontonai (trikampės sienos)
    const gable = new THREE.Shape();
    gable.moveTo(-half, 0); gable.lineTo(half, 0); gable.lineTo(0, rise); gable.closePath();
    for (const ex of [x0 - 0.02, x1 + 1.02]) {
      const gm = H.mesh(new THREE.ShapeGeometry(gable), new THREE.MeshStandardMaterial({ color: 0x7a4a2b, side: THREE.DoubleSide, roughness: 0.9 }));
      gm.position.set(ex, base, cz);
      gm.rotation.y = Math.PI / 2;
      roof.add(gm);
      const win = new THREE.Mesh(H.geo('hutwin', () => new THREE.CircleGeometry(0.18, 12)), new THREE.MeshBasicMaterial({ color: 0xffcc66, side: THREE.DoubleSide }));
      win.position.set(ex + (ex < cx ? -0.01 : 0.01), base + 0.4, cz);
      win.rotation.y = Math.PI / 2;
      roof.add(win);
    }
    // sija po kraigu ir kaminas
    const beam = H.mesh(new THREE.BoxGeometry(W2 + 0.2, 0.16, 0.16), woodM);
    beam.position.set(cx, base + rise - 0.05, cz);
    const chim = H.mesh(new THREE.BoxGeometry(0.45, 1.1, 0.45), H.mat(0x8e3b2c, { flat: true }));
    chim.position.set(cx + W2 * 0.25, base + rise + 0.05, cz - 0.4);
    const chimSnow = H.mesh(new THREE.BoxGeometry(0.55, 0.12, 0.55), snowM);
    chimSnow.position.set(chim.position.x, chim.position.y + 0.6, chim.position.z);
    roof.add(beam, chim, chimSnow);
    // šilta šviesa trobelėje
    const warm = new THREE.PointLight(0xffb45a, 0.9, 4.5, 1.5);
    warm.position.set(cx, th.wallH, cz);
    roof.add(warm);
    const lampGlow = H.glow(0xffc27a, 1.2, 0.6);
    lampGlow.position.set(cx, base - 0.2, cz);
    roof.add(lampGlow);
    levelGroup.add(roof);
  }

  // Olos lubos su stalaktitais
  function buildCaveCeiling(th, COLS, ROWS, rnd) {
    const h = th.wallH + 0.35;
    const g = H.jitter(new THREE.PlaneGeometry(COLS + 8, ROWS + 8, COLS + 8, ROWS + 8), 0.35, 12);
    const ceil = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: 0x1b1e2c, roughness: 1, flatShading: true, side: THREE.DoubleSide }));
    ceil.rotation.x = Math.PI / 2;
    ceil.position.set(COLS / 2, h, ROWS / 2);
    levelGroup.add(ceil);
    const places = [];
    for (let i = 0; i < 160; i++) places.push({ x: rnd() * COLS, y: h, z: rnd() * ROWS, ry: rnd() * 6, s: 0.4 + rnd() * 0.9 });
    M.instanced([{ g: H.geo('stalactite', () => H.jitter(new THREE.ConeGeometry(0.16, 0.8, 6), 0.05, 3)), m: H.mat(0x262a3c, { flat: true }), pos: [0, -0.4, 0], rot: [Math.PI, 0, 0], shadow: false }], places, levelGroup);
    const drips = places.filter((_, i) => i % 9 === 0).map((p) => ({ ...p, s: 1 }));
    M.instanced([{ g: H.geo('cavecry', () => new THREE.OctahedronGeometry(0.07, 0)), m: H.mat(0x7fe0ff, { emissive: 0x2aa0ff, ei: 1 }), pos: [0, -0.15, 0], scale: [1, 2.2, 1], shadow: false }], drips, levelGroup);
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
      case 'E': {
        // vartai atsukti į ilgiausią laisvą taką, kuriuo prie jų prieinama
        const f = R.exitFacing(game, x, y);
        const g = M.exit(() => game.api.exitOpen());
        g.rotation.y = Math.atan2(f.dx, f.dy);
        return g;
      }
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
    if (!water || !hasWater) return;
    const pos = water.geometry.attributes.position;
    const a = pos.array;
    for (let i = 0; i < pos.count; i++) {
      const x = waterBase[i * 3], y = waterBase[i * 3 + 1];
      a[i * 3 + 2] = Math.sin(x * 1.7 + t * 1.6) * 0.035 + Math.cos(y * 2.1 + t * 1.3) * 0.03;
    }
    pos.needsUpdate = true; // normalės nereikalingos: flatShading jas skaičiuoja šešėliuoklėje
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

    const wantBuilt = camMode(game) === 'fp' ? 'fp' : 'other';
    if (game.level !== lastLevel || wantBuilt !== builtMode) { lastLevel = game.level; lastGrid = null; buildLevel(game); snapYaw = true; }
    if (game.grid !== lastGrid) {
      lastGrid = game.grid;
      if (R.dyn) levelGroup.remove(R.dyn);
      R.dyn = new THREE.Group();
      levelGroup.add(R.dyn);
      R.gridKey++;
      snapYaw = true;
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
    R.frame3d = (R.frame3d || 0) + 1;
    G.disruptions.call('scene3d', game, R, dt);

    // elfas
    const mode = camMode(game);
    const moving = p.moving && !p.sliding;
    if (moving) walkPhase = p.t; else if (!p.moving) walkPhase = 0;
    M.animateElf(elf, { time: game.time, moving, sliding: p.moving && p.sliding, phase: walkPhase, lantern: !!game.level.dark });
    elf.position.set(px, -R.elfSink, pz);
    elfShadow.position.set(px, 0.013, pz);
    elfShadow.visible = R.elfSink === 0 && mode !== 'fp';
    const face = mode === 'fp' && p.face ? p.face : { dx: p.dx, dy: p.dy };
    const targetRot = Math.atan2(face.dx, face.dy);
    let diff = targetRot - elf.rotation.y;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    elf.rotation.y += diff * Math.min(1, dt * 14);
    const blink = p.safe > 0 && Math.floor(game.time * 12) % 2;
    elf.visible = mode !== 'fp' && !blink;
    hands.visible = mode === 'fp' && !blink;
    hands.userData.lantern.visible = !!game.level.dark;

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

    // sniegas krenta aplink kamerą (žemos kokybės režime – mažiau snaigių)
    snowGeo.setDrawRange(0, quality === 'low' ? 250 : SNOW_N);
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
    const lm = game.lightMul == null ? 1 : game.lightMul;   // trukdžiai gali pritemdyti žibintą
    lantern.intensity = th.lantern[0] * 0.42 * (0.4 + 0.6 * lm);   // tiesinėje šviesoje žibintas ryškesnis – šiek tiek pritemdome
    lantern.distance = game.level.dark ? game.level.dark * 1.35 * lm : th.lantern[1];
    lantern.position.set(px, mode === 'fp' ? 1.0 : 1.4, pz + (mode === 'fp' ? 0 : 0.2));

    // dangus juda kartu su kamera (kaip dangaus kupolas)
    sky.position.set(px, 0, pz);
    sky.visible = sky.userData.outdoor !== false; // oloje – lubos, ne dangus
    if (sky.visible) {
      const a = sky.userData.aurora, ap = a.geometry.attributes.position, base = a.userData.base;
      for (let i = 0; i < ap.count; i++) ap.array[i * 3 + 2] = Math.sin(base[i * 3] * 0.06 + game.time * 0.4) * 6;
      ap.needsUpdate = true;
      sky.userData.win.material.opacity = 0.7 + 0.2 * Math.sin(game.time * 2.3);
    }

    // kamera
    if (mode === 'fp') {
      // pirmuoju asmeniu: akių aukštyje, spyruoklinis posūkis su lengvu pasvirimu,
      // žingsnių siūbavimas, „atsitrenkimas“ į sieną, platesnis vaizdas slystant
      const wantYaw = Math.atan2(face.dx, -face.dy);
      let dy = wantYaw - camYaw;
      while (dy > Math.PI) dy -= Math.PI * 2;
      while (dy < -Math.PI) dy += Math.PI * 2;
      if (snapYaw) { camYaw = wantYaw; yawVel = 0; snapYaw = false; dy = 0; }
      // kritiškai slopinama spyruoklė – greitai, bet be trūkčiojimo
      const K = 140, Dm = 2 * Math.sqrt(K);
      const n = Math.max(1, Math.ceil(dt / 0.008));       // keli smulkūs žingsneliai – stabilu ir lėtame telefone
      for (let i = 0; i < n; i++) {
        let e = wantYaw - camYaw;
        while (e > Math.PI) e -= Math.PI * 2;
        while (e < -Math.PI) e += Math.PI * 2;
        yawVel += (e * K - yawVel * Dm) * (dt / n);
        camYaw += yawVel * (dt / n);
      }
      const sliding = p.moving && p.sliding;
      const ph = walkPhase * Math.PI * 2;
      const bob = moving ? Math.abs(Math.sin(ph)) * 0.045 - 0.02 : Math.sin(game.time * 1.6) * 0.006;
      const sway = moving ? Math.sin(ph) * 0.025 : 0;
      const eye = 0.95 - R.elfSink * 1.4 + bob;
      const fx = Math.sin(camYaw), fz = -Math.cos(camYaw);
      // atsitrenkimas: kamera pasislenka į priekį ir grįžta
      const bumpK = p.bumpT > 0 ? Math.sin((1 - p.bumpT / 0.22) * Math.PI) * 0.07 : 0;
      const wantFov = sliding ? 80 : 72;
      camera.fov += (wantFov - camera.fov) * Math.min(1, dt * 6);
      camera.position.set(px + fx * bumpK - fz * sway, eye, pz + fz * bumpK + fx * sway);
      if (game.shakeT > 0) { camera.position.x += (Math.random() - 0.5) * 0.08; camera.position.y += (Math.random() - 0.5) * 0.08; }
      camera.lookAt(camera.position.x + fx * 2, eye - 0.32, camera.position.z + fz * 2);
      // pasvirimas sukantis ir slystant
      const roll = Math.max(-0.08, Math.min(0.08, -yawVel * 0.012)) + (sliding ? Math.sin(game.time * 9) * 0.01 : 0);
      camera.rotateZ(roll);
      // rankos: siūbuoja einant, atsilieka sukantis, išsitiesia slystant
      const hs = moving ? Math.sin(ph) : 0;
      const lag = Math.max(-0.06, Math.min(0.06, yawVel * 0.01));
      hands.userData.left.position.set(-0.27 + lag, -0.3 + hs * 0.02 - Math.abs(hs) * 0.01, -0.45 + hs * 0.03);
      hands.userData.right.position.set(0.27 + lag, -0.3 - hs * 0.02 + (game.level.dark ? 0.05 : 0), -0.45 - hs * 0.03);
      const spread = sliding ? 0.12 : 0;
      hands.userData.left.position.x -= spread; hands.userData.right.position.x += spread;
      camTarget.set(px, 0, pz);
    }
    camera.updateProjectionMatrix();

    // rūkas: pirmuoju asmeniu toliau matosi lauke, o tamsoje – tik žibinto ratas
    if (game.level.dark) { scene.fog.near = 1.5 * lm; scene.fog.far = game.level.dark * 1.9 * lm; }
    else { scene.fog.near = 14; scene.fog.far = 60; }
    // trukdžiai gali pakeisti rūką (pūga, žalias rūkas); R.hideSky – dangus pasislepia už rūko
    scene.fog.color.setHex(theme.bg);
    R.hideSky = false;
    G.disruptions.call('fog3d', game, R, scene.fog);
    scene.background.copy(scene.fog.color);
    if (R.hideSky) sky.visible = false;

    adaptResolution(dt);
    R3.present(scene, camera);
  };
})();
