/*
 * PAVOGTA ŽVAIGŽDĖ – 3D VARIKLIS (Three.js)
 *
 * Žaidimo logika (judėjimas, ledas, tiltai, šukės, šešėliai, trukdžiai) lieka
 * game.js faile ir veikia ant to paties langelių tinklelio. Šis failas tik
 * PIEŠIA tą pačią būseną 3D erdvėje:
 *   – kiekvienas langelis turi savo 3D modelį (sienos, eglės, ledas, vanduo, tiltai...)
 *   – elfas, Kalėdų Senelis ir šešėliai – iš primityvų surinkti modeliai
 *   – kamera sklandžiai seka elfą, tamsiose zonose šviečia tik elfo žibintas
 *   – trukdžiai gali turėti savo 3D vaizdą per kabliuką scene3d(game, R, dt)
 *     ir nežinomiems langeliams – tile3d(game, R, x, y, t), kuris grąžina objektą.
 *
 * Jei WebGL neveikia, G.render3d.ok = false ir žaidimas lieka 2D.
 */
(function () {
  'use strict';

  const R3 = (G.render3d = { ok: false });
  if (!window.THREE) return;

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
               floor: 0xe6edf6, outer: 0xc9d6e6, wall: 0x8a5530, wallH: 0.7, cap: true, tree: 0x1f6b3a, snow: true, deco: 'trees' },
    lake:    { bg: 0x0d1736, fog: [26, 48], hemi: [0xcfe0ff, 0x6a7890, 0.7], sun: [0xe8f0ff, 0.75], lantern: [0.5, 5],
               floor: 0xe6edf6, outer: 0xc9d6e6, wall: 0x667489, wallH: 0.6, cap: true, ice: 0x7cc6ec, water: 0x0f3560, tree: 0x1f6b3a, snow: true, deco: 'trees' },
    forest:  { bg: 0x03050c, fog: [13, 21], hemi: [0x445a88, 0x101418, 0.07], sun: [0x8899cc, 0.06], lantern: [2.4, 0],
               floor: 0xdde6f0, outer: 0x1a2230, wall: 0x2f3d33, wallH: 0.6, cap: true, tree: 0x174a2c, snow: true, deco: 'trees', magic: true },
    bridges: { bg: 0x0a1230, fog: [24, 46], hemi: [0xbfd2ff, 0x34445c, 0.7], sun: [0xdfe8ff, 0.75], lantern: [0.5, 5],
               floor: 0xe2e9f3, outer: 0x0b2240, wall: 0x56627a, wallH: 0.6, cap: true, water: 0x0c2a4d, bridge: 0x9fd2ec, snow: true, deco: 'water' },
    cave:    { bg: 0x020308, fog: [13, 22], hemi: [0x3a4466, 0x0a0b10, 0.12], sun: [0x6677aa, 0.08], lantern: [2.6, 0],
               floor: 0x5a6078, outer: 0x101220, wall: 0x2a2f48, wallH: 0.8, cap: false, ice: 0x6fa8c9, water: 0x061226, bridge: 0x7fb3cf, tree: 0x174a2c, snow: false, deco: 'rocks' },
  };

  // ---------- Pagalbinės: medžiagos, geometrijos, tekstūros ----------
  const matCache = {};
  function mat(color, opts) {
    const o = opts || {};
    const key = color + JSON.stringify(o);
    if (!matCache[key]) {
      matCache[key] = o.basic
        ? new THREE.MeshBasicMaterial({ color, transparent: !!o.transparent, opacity: o.opacity == null ? 1 : o.opacity, depthWrite: o.depthWrite !== false })
        : new THREE.MeshStandardMaterial({
          color, roughness: o.rough == null ? 0.85 : o.rough, metalness: o.metal || 0,
          emissive: o.emissive || 0x000000, emissiveIntensity: o.ei == null ? 1 : o.ei,
          transparent: !!o.transparent, opacity: o.opacity == null ? 1 : o.opacity, flatShading: !!o.flat,
        });
    }
    return matCache[key];
  }
  const geoCache = {};
  function geo(key, make) { return geoCache[key] || (geoCache[key] = make()); }

  function mesh(g, m, shadow) {
    const me = new THREE.Mesh(g, m);
    if (shadow !== false) { me.castShadow = true; me.receiveShadow = true; }
    return me;
  }

  // apvalus švytėjimas (sprite)
  const glowTex = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const x = c.getContext('2d');
    const g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.35, 'rgba(255,255,255,0.45)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g; x.fillRect(0, 0, 64, 64);
    const t = new THREE.CanvasTexture(c);
    return t;
  })();
  function glow(color, size, opacity) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({
      map: glowTex, color, transparent: true, opacity: opacity == null ? 0.9 : opacity,
      blending: THREE.AdditiveBlending, depthWrite: false,
    }));
    s.scale.set(size, size, 1);
    return s;
  }

  // šešėlis / dėmė ant žemės
  function decal(color, opacity) {
    const m = new THREE.Mesh(geo('decal', () => new THREE.CircleGeometry(0.5, 24)),
      new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false }));
    m.rotation.x = -Math.PI / 2;
    m.position.y = 0.012;
    return m;
  }

  function textSprite(text, color, size) {
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const x = c.getContext('2d');
    x.font = 'bold 52px system-ui, sans-serif';
    x.textAlign = 'center'; x.textBaseline = 'middle';
    x.lineWidth = 8; x.strokeStyle = 'rgba(0,0,0,0.6)'; x.strokeText(text, 32, 34);
    x.fillStyle = color; x.fillText(text, 32, 34);
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false }));
    s.scale.set(size, size, 1);
    return s;
  }

  // žvaigždės forma
  function starShape(r1, r2) {
    const sh = new THREE.Shape();
    for (let i = 0; i < 10; i++) {
      const r = i % 2 ? r2 : r1, a = i * Math.PI / 5 + Math.PI / 2;
      const px = Math.cos(a) * r, py = Math.sin(a) * r;
      if (i === 0) sh.moveTo(px, py); else sh.lineTo(px, py);
    }
    sh.closePath();
    return sh;
  }

  // vandens bangų tekstūra
  const waveTex = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const x = c.getContext('2d');
    x.strokeStyle = 'rgba(190,225,255,0.5)'; x.lineWidth = 3;
    for (let i = 0; i < 4; i++) {
      x.beginPath();
      for (let k = 0; k <= 128; k += 4) {
        const y = 16 + i * 32 + Math.sin(k / 128 * Math.PI * 4 + i) * 5;
        if (k === 0) x.moveTo(k, y); else x.lineTo(k, y);
      }
      x.stroke();
    }
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    return t;
  })();

  // ---------- Viešas API trukdžiams ----------
  const R = {
    THREE, scene, camera, mat, geo, mesh, glow, decal, textSprite, starShape,
    dyn: null,          // grupė, kuri išvaloma kiekvieną kartą perkrovus tinklelį (prisikėlus)
    gridKey: 0,         // keičiasi kartu su dyn
    levelKey: 0,        // keičiasi pakeitus zoną
    time: 0,
    elfSink: 0,         // kiek elfas „įklimpęs“ (pusnys)
    playerPos: new THREE.Vector3(),
    tile: (x, y, h) => new THREE.Vector3(x + 0.5, h || 0, y + 0.5),
  };
  R3.api = R;

  // ---------- Modeliai ----------
  function buildTree(th, x, y) {
    const g = new THREE.Group();
    const trunk = mesh(geo('trunk', () => new THREE.CylinderGeometry(0.08, 0.11, 0.32, 8)), mat(0x5a3a22));
    trunk.position.y = 0.16;
    g.add(trunk);
    const tiers = [[0.46, 0.6, 0.55], [0.37, 0.52, 0.86], [0.27, 0.46, 1.13]];
    tiers.forEach(([r, h, yy], i) => {
      const c = mesh(geo('cone' + i, () => new THREE.ConeGeometry(r, h, 9)), mat(th.tree || 0x1f6b3a, { flat: true }));
      c.position.y = yy;
      g.add(c);
      if (th.snow) {
        const sn = mesh(geo('snowcone' + i, () => new THREE.ConeGeometry(r * 0.55, h * 0.38, 9)), mat(0xf4f8ff, { flat: true }));
        sn.position.y = yy + h * 0.32;
        g.add(sn);
      }
    });
    const s = 0.85 + ((x * 7 + y * 13) % 5) * 0.06;
    g.scale.set(s, s, s);
    g.rotation.y = (x * 3 + y) % 6;
    if (th.magic && (x + y) % 3 === 0) {
      const gl = glow(0xb98cff, 0.35, 0.8);
      gl.position.set(0.25, 0.9, 0.2);
      g.add(gl);
      g.userData.anim = (t) => { gl.material.opacity = 0.4 + 0.4 * Math.sin(t * 3 + x * 2); gl.position.y = 0.9 + Math.sin(t * 1.5 + y) * 0.1; };
    }
    return g;
  }

  function buildShard() {
    const g = new THREE.Group();
    const m = mesh(geo('shard', () => new THREE.OctahedronGeometry(0.17, 0)),
      mat(0xffd84a, { emissive: 0xffb300, ei: 0.9, rough: 0.3, metal: 0.4, flat: true }), false);
    m.scale.y = 1.5;
    m.castShadow = true;
    m.position.y = 0.6;
    const gl = glow(0xffe27a, 1.3, 0.85);
    gl.position.y = 0.6;
    const d = decal(0xffe27a, 0.25);
    d.scale.set(0.7, 0.7, 0.7);
    g.add(m, gl, d);
    const ph = Math.random() * 6;
    g.userData.anim = (t) => {
      m.rotation.y = t * 2 + ph;
      m.position.y = gl.position.y = 0.6 + Math.sin(t * 3 + ph) * 0.08;
      gl.material.opacity = 0.7 + 0.2 * Math.sin(t * 5 + ph);
    };
    return g;
  }

  function buildExit(game) {
    const g = new THREE.Group();
    const wood = mat(0x4a3b2a);
    for (const sx of [-0.4, 0.4]) {
      const p = mesh(geo('post', () => new THREE.BoxGeometry(0.13, 1.15, 0.13)), wood);
      p.position.set(sx, 0.575, 0);
      g.add(p);
    }
    const arch = mesh(geo('arch', () => new THREE.TorusGeometry(0.4, 0.07, 8, 18, Math.PI)), wood);
    arch.position.y = 1.15;
    g.add(arch);
    const portal = new THREE.Mesh(geo('portal', () => new THREE.PlaneGeometry(0.67, 1.05)),
      new THREE.MeshStandardMaterial({ color: 0x2a2230, emissive: 0x000000, side: THREE.DoubleSide, transparent: true, opacity: 0.95 }));
    portal.position.y = 0.6;
    g.add(portal);
    const lock = mesh(geo('lock', () => new THREE.BoxGeometry(0.16, 0.14, 0.06)), mat(0xd9b44a, { metal: 0.6, rough: 0.3 }));
    lock.position.set(0, 0.55, 0.05);
    g.add(lock);
    const gl = glow(0xb48cff, 1.8, 0);
    gl.position.y = 0.7;
    g.add(gl);
    g.userData.anim = (t) => {
      const open = game.api.exitOpen();
      lock.visible = !open;
      if (open) {
        portal.material.color.setHex(0xd9c8ff);
        portal.material.emissive.setHex(0x8f5cff);
        portal.material.emissiveIntensity = 0.8 + 0.4 * Math.sin(t * 4);
        gl.material.opacity = 0.6 + 0.25 * Math.sin(t * 4);
      } else {
        portal.material.color.setHex(0x2a2230);
        portal.material.emissive.setHex(0x000000);
        gl.material.opacity = 0;
      }
    };
    return g;
  }

  function buildAltar(game) {
    const g = new THREE.Group();
    const ped = mesh(geo('ped', () => new THREE.CylinderGeometry(0.28, 0.36, 0.5, 10)), mat(0x8a8fa8, { rough: 0.6 }));
    ped.position.y = 0.25;
    const top = mesh(geo('pedtop', () => new THREE.CylinderGeometry(0.38, 0.38, 0.08, 10)), mat(0xb5bad0, { rough: 0.5 }));
    top.position.y = 0.54;
    const star = mesh(geo('altarstar', () => new THREE.ExtrudeGeometry(starShape(0.32, 0.14), { depth: 0.07, bevelEnabled: false })),
      new THREE.MeshStandardMaterial({ color: 0xaab0c8, transparent: true, opacity: 0.45, emissive: 0x000000 }), false);
    star.position.y = 1.05;
    const gl = glow(0xffe27a, 2.4, 0);
    gl.position.y = 1.05;
    g.add(ped, top, star, gl);
    g.userData.anim = (t) => {
      const ready = game.shards >= game.TOTAL_SHARDS;
      star.rotation.y = t * (ready ? 2 : 0.6);
      star.position.y = 1.05 + Math.sin(t * 2) * 0.06;
      if (ready) {
        star.material.color.setHex(0xffe066);
        star.material.emissive.setHex(0xffb300);
        star.material.opacity = 1;
        gl.material.opacity = 0.6 + 0.3 * Math.sin(t * 3);
      }
    };
    return g;
  }

  function buildSanta(game) {
    const g = new THREE.Group();
    const red = mat(0xc62f2f), white = mat(0xffffff), skin = mat(0xf2c9a5);
    const body = mesh(geo('sbody', () => new THREE.CylinderGeometry(0.22, 0.3, 0.55, 12)), red);
    body.position.y = 0.3;
    const belt = mesh(geo('sbelt', () => new THREE.CylinderGeometry(0.265, 0.27, 0.07, 12)), mat(0x2b1a10));
    belt.position.y = 0.3;
    const head = mesh(geo('shead', () => new THREE.SphereGeometry(0.17, 14, 12)), skin);
    head.position.y = 0.72;
    const beard = mesh(geo('sbeard', () => new THREE.SphereGeometry(0.16, 12, 10)), white);
    beard.scale.set(1, 1.1, 0.8);
    beard.position.set(0, 0.62, 0.08);
    const hat = mesh(geo('shat', () => new THREE.ConeGeometry(0.17, 0.36, 12)), red);
    hat.position.set(0, 0.96, -0.02);
    hat.rotation.x = -0.35;
    const brim = mesh(geo('sbrim', () => new THREE.TorusGeometry(0.15, 0.045, 8, 16)), white);
    brim.rotation.x = Math.PI / 2;
    brim.position.y = 0.83;
    const pom = mesh(geo('spom', () => new THREE.SphereGeometry(0.06, 8, 8)), white);
    pom.position.set(0, 1.11, -0.13);
    g.add(body, belt, head, beard, hat, brim, pom);
    const mark = textSprite('!', '#ffd24a', 0.5);
    mark.position.y = 1.45;
    g.add(mark);
    g.userData.anim = (t) => {
      g.position.y = Math.abs(Math.sin(t * 2)) * 0.03;
      mark.visible = !game.talkedToSanta;
      mark.position.y = 1.45 + Math.sin(t * 5) * 0.06;
    };
    return g;
  }

  function isBridge(c) { return c === 'b' || c === 'x'; }
  function bridgeHorizontal(game, x, y) {
    const t = game.api.tileAt;
    return isBridge(t(x - 1, y)) || isBridge(t(x + 1, y)) || !(isBridge(t(x, y - 1)) || isBridge(t(x, y + 1)));
  }

  function buildBridge(game, th, x, y) {
    const g = new THREE.Group();
    const hor = bridgeHorizontal(game, x, y);
    const m = new THREE.MeshStandardMaterial({ color: th.bridge || 0x9fd2ec, roughness: 0.25, metalness: 0.1 });
    for (let i = 0; i < 4; i++) {
      const p = mesh(geo('plank', () => new THREE.BoxGeometry(0.2, 0.09, 0.86)), m);
      p.position.set(-0.375 + i * 0.25, -0.05, 0);
      g.add(p);
    }
    const rail = mesh(geo('rail', () => new THREE.BoxGeometry(1, 0.05, 0.08)), mat(0xe8f7ff, { rough: 0.2 }));
    rail.position.set(0, 0.0, -0.3);
    const rail2 = rail.clone();
    rail2.position.z = 0.3;
    g.add(rail, rail2);
    if (!hor) g.rotation.y = Math.PI / 2;
    g.userData.anim = (t) => {
      const p = game.player;
      const on = p.x === x && p.y === y;
      m.color.setHex(on ? 0x5d8fae : (th.bridge || 0x9fd2ec));
      g.rotation.z = on ? Math.sin(t * 30) * 0.02 : 0;
      g.position.y = on ? -0.03 : 0;
    };
    return g;
  }

  function buildBroken(th, x, y) {
    const g = new THREE.Group();
    const m = mat(th.bridge || 0x9fd2ec, { rough: 0.3 });
    const a = mesh(geo('piece', () => new THREE.BoxGeometry(0.28, 0.06, 0.16)), m);
    const b = a.clone();
    a.position.set(-0.15, -0.38, -0.1);
    b.position.set(0.2, -0.38, 0.18);
    g.add(a, b);
    g.userData.anim = (t) => {
      a.position.y = -0.38 + Math.sin(t * 2 + x) * 0.03;
      b.position.y = -0.38 + Math.sin(t * 2.3 + y) * 0.03;
      a.rotation.y = 0.4 + Math.sin(t * 0.7 + x) * 0.2;
      b.rotation.y = -0.6 + Math.sin(t * 0.6 + y) * 0.2;
    };
    return g;
  }

  function buildFootprints() {
    const g = new THREE.Group();
    const green = mat(0x3f8a35, { basic: true }), dirt = mat(0x22252b, { basic: true, transparent: true, opacity: 0.25, depthWrite: false });
    [[-0.18, -0.15], [0.17, 0.2]].forEach(([ox, oz]) => {
      const patch = new THREE.Mesh(geo('fpatch', () => new THREE.CircleGeometry(0.2, 16)), dirt);
      patch.scale.set(0.9, 1.3, 1);
      const pad = new THREE.Mesh(geo('fpad', () => new THREE.CircleGeometry(0.08, 12)), green);
      pad.scale.set(1, 1.7, 1);
      [patch, pad].forEach((m) => { m.rotation.x = -Math.PI / 2; m.position.set(ox, 0.01, oz); g.add(m); });
      for (let k = -1; k <= 1; k++) {
        const claw = new THREE.Mesh(geo('claw', () => new THREE.ConeGeometry(0.025, 0.14, 4)), green);
        claw.rotation.x = -Math.PI / 2;
        claw.position.set(ox + k * 0.06, 0.015, oz - 0.2);
        g.add(claw);
      }
    });
    return g;
  }

  // ---------- Elfas ----------
  function buildElf() {
    const g = new THREE.Group();
    const inner = new THREE.Group();
    g.add(inner);
    const green = mat(0x2e8b3e), skin = mat(0xf2c9a5), red = mat(0xc62f2f), white = mat(0xffffff);
    const body = mesh(geo('ebody', () => new THREE.CylinderGeometry(0.15, 0.21, 0.4, 12)), green);
    body.position.y = 0.3;
    const belt = mesh(geo('ebelt', () => new THREE.CylinderGeometry(0.185, 0.19, 0.06, 12)), mat(0x2b1a10));
    belt.position.y = 0.24;
    const buckle = mesh(geo('ebuckle', () => new THREE.BoxGeometry(0.08, 0.06, 0.03)), mat(0xf0c040, { metal: 0.6, rough: 0.3 }));
    buckle.position.set(0, 0.24, 0.19);
    const scarf = mesh(geo('escarf', () => new THREE.TorusGeometry(0.13, 0.045, 8, 16)), red);
    scarf.rotation.x = Math.PI / 2;
    scarf.position.y = 0.5;
    const tail = mesh(geo('etail', () => new THREE.BoxGeometry(0.07, 0.18, 0.03)), red);
    tail.position.set(0.08, 0.42, -0.14);
    const head = mesh(geo('ehead', () => new THREE.SphereGeometry(0.16, 16, 12)), skin);
    head.position.y = 0.66;
    const earG = geo('eear', () => new THREE.ConeGeometry(0.05, 0.17, 6));
    const earL = mesh(earG, skin), earR = mesh(earG, skin);
    earL.position.set(-0.17, 0.69, 0); earL.rotation.z = Math.PI / 2 + 0.4;
    earR.position.set(0.17, 0.69, 0); earR.rotation.z = -Math.PI / 2 - 0.4;
    const eyeG = geo('eeye', () => new THREE.SphereGeometry(0.025, 8, 6));
    const eyeL = mesh(eyeG, mat(0x1a1a1a), false), eyeR = mesh(eyeG, mat(0x1a1a1a), false);
    eyeL.position.set(-0.055, 0.68, 0.145); eyeR.position.set(0.055, 0.68, 0.145);
    const hat = mesh(geo('ehat', () => new THREE.ConeGeometry(0.165, 0.42, 12)), green);
    hat.position.set(0, 0.94, -0.03); hat.rotation.x = -0.3;
    const brim = mesh(geo('ebrim', () => new THREE.TorusGeometry(0.145, 0.04, 8, 16)), white);
    brim.rotation.x = Math.PI / 2; brim.position.y = 0.78;
    const pom = mesh(geo('epom', () => new THREE.SphereGeometry(0.055, 8, 8)), mat(0xffd24a, { emissive: 0x553300 }));
    pom.position.set(0, 1.12, -0.12);
    const footG = geo('efoot', () => new THREE.BoxGeometry(0.1, 0.08, 0.17));
    const footL = mesh(footG, mat(0x5a2d1a)), footR = mesh(footG, mat(0x5a2d1a));
    footL.position.set(-0.08, 0.04, 0.03); footR.position.set(0.08, 0.04, 0.03);
    inner.add(body, belt, buckle, scarf, tail, head, earL, earR, eyeL, eyeR, hat, brim, pom, footL, footR);
    const shadow = decal(0x000000, 0.25);
    shadow.scale.set(0.6, 0.6, 0.6);
    g.add(shadow);
    g.userData = { inner, footL, footR, hat, pom, shadow };
    return g;
  }
  const elf = buildElf();
  elf.scale.setScalar(1.3);
  scene.add(elf);

  // ---------- Šešėliai (priešai) ----------
  function buildShadowEnemy() {
    const g = new THREE.Group();
    const dark = new THREE.MeshStandardMaterial({ color: 0x14081e, roughness: 1, transparent: true, opacity: 0.9, emissive: 0x220833 });
    const body = new THREE.Mesh(geo('shbody', () => new THREE.SphereGeometry(0.3, 16, 12)), dark);
    body.scale.set(1, 1.15, 1);
    body.position.y = 0.5;
    body.castShadow = true;
    const skirt = new THREE.Mesh(geo('shskirt', () => new THREE.ConeGeometry(0.34, 0.5, 12, 1, true)), dark);
    skirt.rotation.x = Math.PI;
    skirt.position.y = 0.28;
    const eyeM = new THREE.MeshBasicMaterial({ color: 0x7dff6a });
    const eG = geo('sheye', () => new THREE.SphereGeometry(0.05, 8, 6));
    const eL = new THREE.Mesh(eG, eyeM), eR = new THREE.Mesh(eG, eyeM);
    eL.position.set(-0.1, 0.56, 0.26); eR.position.set(0.1, 0.56, 0.26);
    const gl = glow(0x8a2bd0, 1.4, 0.55);
    gl.position.y = 0.45;
    g.add(body, skirt, eL, eR, gl);
    g.userData = { body, skirt };
    return g;
  }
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

    // išorinė žemė už zonos ribų
    const outer = new THREE.Mesh(geo('outer', () => new THREE.PlaneGeometry(120, 120)), mat(th.outer, { rough: 1 }));
    outer.rotation.x = -Math.PI / 2;
    outer.position.set(cx, -0.21, cz);
    outer.receiveShadow = true;
    levelGroup.add(outer);

    // vanduo po visa zona (matosi ten, kur nėra grindų)
    water = new THREE.Mesh(geo('water', () => new THREE.PlaneGeometry(COLS + 0.02, ROWS + 0.02)),
      new THREE.MeshStandardMaterial({ color: th.water || 0x123a63, roughness: 0.15, metalness: 0.2, emissive: th.water || 0x123a63, emissiveIntensity: 0.25 }));
    water.rotation.x = -Math.PI / 2;
    water.position.set(cx, -0.45, cz);
    levelGroup.add(water);
    waves = new THREE.Mesh(geo('waves', () => new THREE.PlaneGeometry(COLS, ROWS)),
      new THREE.MeshBasicMaterial({ map: waveTex, transparent: true, opacity: 0.35, depthWrite: false }));
    waves.material.map.repeat.set(COLS / 2, ROWS / 2);
    waves.rotation.x = -Math.PI / 2;
    waves.position.set(cx, -0.43, cz);
    levelGroup.add(waves);

    // grindys, ledas ir sienos – InstancedMesh (greita net telefone)
    const grid = game.grid;
    const floors = [], ices = [], walls = [];
    for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
      const t = grid[y][x];
      if (t === '#') walls.push([x, y]);
      else if (t === 'i') ices.push([x, y]);
      else if (t !== '~' && t !== 'x' && t !== 'b') floors.push([x, y]);
    }
    const m4 = new THREE.Matrix4();
    function inst(list, g, m, yy, sy) {
      if (!list.length) return null;
      const im = new THREE.InstancedMesh(g, m, list.length);
      list.forEach(([x, y], i) => {
        m4.makeScale(1, sy || 1, 1);
        m4.setPosition(x + 0.5, yy, y + 0.5);
        im.setMatrixAt(i, m4);
      });
      im.instanceMatrix.needsUpdate = true;
      im.castShadow = true;
      im.receiveShadow = true;
      levelGroup.add(im);
      return im;
    }
    const slab = geo('slab', () => new THREE.BoxGeometry(1, 0.4, 1));
    inst(floors, slab, mat(th.floor, { rough: 0.95 }), -0.2);
    inst(ices, slab, mat(th.ice || 0xb3e1f6, { rough: 0.08, metal: 0.25 }), -0.22);
    const wallBox = geo('wallbox', () => new THREE.BoxGeometry(1, 1, 1));
    inst(walls, wallBox, mat(th.wall, { rough: 0.9, flat: true }), th.wallH / 2 - 0.2, th.wallH + 0.4);
    if (th.cap) {
      const capG = geo('cap', () => new THREE.BoxGeometry(1.04, 0.12, 1.04));
      inst(walls, capG, mat(0xf4f8ff, { rough: 1 }), th.wallH + 0.26);
    }

    // dekoracijos aplink zoną
    const deco = new THREE.Group();
    levelGroup.add(deco);
    const rnd = (() => { let s = 7 + lvl.id.length; return () => (s = (s * 9301 + 49297) % 233280) / 233280; })();
    for (let i = 0; i < 90; i++) {
      let x, z;
      do { x = rnd() * (COLS + 16) - 8; z = rnd() * (ROWS + 14) - 7; } while (x > -0.8 && x < COLS + 0.8 && z > -0.8 && z < ROWS + 0.8);
      if (th.deco === 'trees') {
        const t = buildTree(th, Math.round(x), Math.round(z));
        t.position.set(x, -0.2, z);
        t.scale.multiplyScalar(1.2 + rnd() * 0.6);
        deco.add(t);
      } else if (th.deco === 'rocks') {
        const r = mesh(geo('stalag', () => new THREE.ConeGeometry(0.35, 1.6, 6)), mat(0x1c1f30, { flat: true }));
        r.position.set(x, 0.6, z);
        r.scale.setScalar(0.6 + rnd() * 1.2);
        deco.add(r);
      } else if (th.deco === 'water' && rnd() < 0.35) {
        const floe = mesh(geo('floe', () => new THREE.CylinderGeometry(0.6, 0.7, 0.15, 7)), mat(0xe8f4ff, { flat: true }));
        floe.position.set(x, -0.18, z);
        floe.scale.setScalar(0.5 + rnd());
        deco.add(floe);
      }
    }
    props = [];
    for (let y = 0; y < ROWS; y++) props.push(new Array(COLS).fill(null));
  }

  function buildProp(game, t, x, y) {
    const th = theme;
    switch (t) {
      case 'T': return buildTree(th, x, y);
      case '*': return buildShard();
      case 'E': return buildExit(game);
      case 'A': return buildAltar(game);
      case 'S': return buildSanta(game);
      case 'b': return buildBridge(game, th, x, y);
      case 'x': return buildBroken(th, x, y);
      case 'g': return buildFootprints();
      case '.': case '#': case '~': case 'i': case 'P': case 'h': case 'v': return null;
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

    // vanduo
    if (waves) { waves.material.map.offset.x = game.time * 0.05; waves.material.map.offset.y = Math.sin(game.time * 0.5) * 0.05; }

    // elfo padėtis
    const p = game.player;
    const px = p.fx + (p.x - p.fx) * p.t + 0.5, pz = p.fy + (p.y - p.fy) * p.t + 0.5;
    R.playerPos.set(px, 0, pz);

    // trukdžių 3D vaizdai
    R.elfSink = 0;
    G.disruptions.call('scene3d', game, R, dt);

    const ud = elf.userData;
    const hop = p.moving && !p.sliding ? Math.sin(p.t * Math.PI) * 0.14 : 0;
    elf.position.set(px, 0, pz);
    ud.inner.position.y = hop - R.elfSink;
    ud.shadow.visible = R.elfSink === 0;
    const targetRot = Math.atan2(p.dx, p.dy);
    let diff = targetRot - elf.rotation.y;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    elf.rotation.y += diff * Math.min(1, dt * 14);
    ud.inner.rotation.x = p.sliding ? 0.25 : 0;
    const swing = p.moving && !p.sliding ? Math.sin(p.t * Math.PI * 2) * 0.08 : 0;
    ud.footL.position.z = 0.03 + swing; ud.footR.position.z = 0.03 - swing;
    ud.hat.rotation.z = Math.sin(game.time * 4) * 0.08;
    elf.visible = !(p.safe > 0 && Math.floor(game.time * 12) % 2);

    // šešėliai
    while (enemyPool.length < game.enemies.length) { const e = buildShadowEnemy(); enemyPool.push(e); scene.add(e); }
    enemyPool.forEach((m, i) => {
      const e = game.enemies[i];
      m.visible = !!e;
      if (!e) return;
      const ex = e.fx + (e.x - e.fx) * e.t + 0.5, ez = e.fy + (e.y - e.fy) * e.t + 0.5;
      m.position.set(ex, Math.sin(game.time * 3 + i) * 0.06, ez);
      m.rotation.y = Math.atan2(e.dx, e.dy);
      m.userData.skirt.rotation.y = game.time * 2;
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
