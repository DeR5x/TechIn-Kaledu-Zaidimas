/*
 * PAVOGTA ŽVAIGŽDĖ – 3D MODELIAI
 *
 * Visi modeliai sudėti iš Three.js primityvų (jokių atsisiųstų modelių).
 * Pasikartojantys objektai (eglės, sienos, akmenukai, dekoracijos) piešiami
 * per InstancedMesh: šimtai eglių – vos keliolika piešimo komandų, todėl
 * žaidimas veikia sklandžiai ir telefone.
 *
 *   H              – pagalbinės funkcijos (medžiagos, geometrijos, švytėjimai)
 *   M.elf()        – elfas su rankomis, kojomis, veidu ir kepure su varpeliu
 *   M.santa()      – Kalėdų Senelis su maišu ir akiniais
 *   M.shadow()     – Grinčo šešėlis su nagais ir dūmų uodega
 *   M.shard(), M.exit(), M.altar(), M.bridge(), M.broken(), M.footprints()
 *   M.instanced()  – vieno modelio daug kopijų (InstancedMesh)
 *   M.treeParts(), M.wallParts(), M.decoParts() – dalys instancijoms
 */
(function () {
  'use strict';
  if (!window.THREE) return;

  const M = (G.models3d = {});

  // ================= Spalvų tvarka (kaip Unity „Linear“ režime) =================
  // Visos spalvos kode užrašytos įprastai (sRGB, pvz. 0xd62828). Apšvietimas
  // skaičiuojamas tiesinėje erdvėje, o galutinis vaizdas (render3d.js present())
  // pereina ACES tonų atvaizdavimą ir grąžinamas į sRGB. Todėl kiekviena spalva čia
  // automatiškai paverčiama į tiesinę, o drobės tekstūros pažymimos kaip sRGB.
  if (!THREE.Color.prototype.__linear) {
    const CP = THREE.Color.prototype;
    const setHex = CP.setHex, setStyle = CP.setStyle, setHSL = CP.setHSL;
    CP.setHex = function (h) { return setHex.call(this, h).convertSRGBToLinear(); };
    CP.setStyle = function (s) { return setStyle.call(this, s).convertSRGBToLinear(); };
    CP.setHSL = function (h, s, l) { return setHSL.call(this, h, s, l).convertSRGBToLinear(); };
    CP.__linear = true;
    const CT = THREE.CanvasTexture;
    THREE.CanvasTexture = function (...a) { const t = new CT(...a); t.encoding = THREE.sRGBEncoding; return t; };
    THREE.CanvasTexture.prototype = CT.prototype;
  }

  // ================= Pagalbinės =================
  const matCache = {}, geoCache = {};
  function mat(color, o) {
    o = o || {};
    const key = color + JSON.stringify(o);
    if (!matCache[key]) {
      matCache[key] = o.basic
        ? new THREE.MeshBasicMaterial({
          color, transparent: !!o.transparent, opacity: o.opacity == null ? 1 : o.opacity,
          depthWrite: o.depthWrite !== false, blending: o.add ? THREE.AdditiveBlending : THREE.NormalBlending,
          side: o.double ? THREE.DoubleSide : THREE.FrontSide,
        })
        : new THREE.MeshStandardMaterial({
          color, roughness: o.rough == null ? 0.85 : o.rough, metalness: o.metal || 0,
          // ryškios šviesos (ei ≥ 0.7) HDR vaizde švyti (bloom), todėl jos dar paryškinamos
          emissive: o.emissive || 0x000000, emissiveIntensity: o.ei == null ? 1 : o.ei >= 0.7 ? o.ei * 2.4 : o.ei,
          transparent: !!o.transparent, opacity: o.opacity == null ? 1 : o.opacity,
          flatShading: !!o.flat, side: o.double ? THREE.DoubleSide : THREE.FrontSide,
        });
    }
    return matCache[key];
  }
  function geo(key, make) { return geoCache[key] || (geoCache[key] = make()); }
  function mesh(g, m, shadow) {
    const me = new THREE.Mesh(g, m);
    if (shadow !== false) { me.castShadow = true; me.receiveShadow = true; }
    return me;
  }
  function at(obj, x, y, z, rx, ry, rz, s) {
    obj.position.set(x || 0, y || 0, z || 0);
    obj.rotation.set(rx || 0, ry || 0, rz || 0);
    if (s != null) { if (typeof s === 'number') obj.scale.setScalar(s); else obj.scale.set(s[0], s[1], s[2]); }
    return obj;
  }

  // Netaisyklinga („rankų darbo“) forma: tos pačios vietos viršūnės pasislenka vienodai,
  // todėl nesiūlių nėra.
  function jitter(g, amt, seed) {
    const p = g.attributes.position;
    const v = new THREE.Vector3();
    const h = (a) => { const s = Math.sin(a) * 43758.5453; return s - Math.floor(s); };
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i);
      const k = Math.round(v.x * 1000) * 0.137 + Math.round(v.y * 1000) * 0.311 + Math.round(v.z * 1000) * 0.719 + (seed || 0);
      p.setXYZ(i, v.x + (h(k) - 0.5) * amt, v.y + (h(k + 11.3) - 0.5) * amt, v.z + (h(k + 27.1) - 0.5) * amt);
    }
    g.computeVertexNormals();
    return g;
  }

  function canvasTex(w, h, draw) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    draw(c.getContext('2d'), w, h);
    return new THREE.CanvasTexture(c);
  }
  const glowTex = canvasTex(64, 64, (x) => {
    const g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.35, 'rgba(255,255,255,0.45)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g; x.fillRect(0, 0, 64, 64);
  });
  function glow(color, size, opacity) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({
      map: glowTex, color, transparent: true, opacity: opacity == null ? 0.9 : opacity,
      blending: THREE.AdditiveBlending, depthWrite: false,
    }));
    s.material.color.multiplyScalar(1.6);   // HDR: šviesos aureolės švyti (bloom)
    s.scale.set(size, size, 1);
    return s;
  }
  function decal(color, opacity) {
    const m = new THREE.Mesh(geo('decal', () => new THREE.CircleGeometry(0.5, 24)),
      new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false }));
    m.rotation.x = -Math.PI / 2;
    m.position.y = 0.012;
    return m;
  }
  function textSprite(text, color, size) {
    const t = canvasTex(64, 64, (x) => {
      x.font = 'bold 52px system-ui, sans-serif';
      x.textAlign = 'center'; x.textBaseline = 'middle';
      x.lineWidth = 8; x.strokeStyle = 'rgba(0,0,0,0.6)'; x.strokeText(text, 32, 34);
      x.fillStyle = color; x.fillText(text, 32, 34);
    });
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false }));
    s.scale.set(size, size, 1);
    return s;
  }
  function starShape(r1, r2) {
    const sh = new THREE.Shape();
    for (let i = 0; i < 10; i++) {
      const r = i % 2 ? r2 : r1, a = i * Math.PI / 5 + Math.PI / 2;
      if (i === 0) sh.moveTo(Math.cos(a) * r, Math.sin(a) * r); else sh.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    sh.closePath();
    return sh;
  }
  // deterministinis atsitiktinumas
  function rng(seed) { let s = seed % 233280; return () => (s = (s * 9301 + 49297) % 233280) / 233280; }

  M.H = { mat, geo, mesh, at, jitter, glow, decal, textSprite, starShape, canvasTex, rng, glowTex };

  // ================= ELFAS =================
  M.elf = function () {
    const root = new THREE.Group();
    const body = new THREE.Group();
    root.add(body);
    const green = mat(0x2e8b3e, { rough: 0.8 }), dgreen = mat(0x1f6a2c, { rough: 0.8 });
    const skin = mat(0xf2c9a5, { rough: 0.7 }), red = mat(0xc62f2f, { rough: 0.7 }), white = mat(0xffffff, { rough: 0.9 });
    const gold = mat(0xf0c040, { metal: 0.7, rough: 0.3 }), brown = mat(0x5a2d1a);

    // kojos: dryžuotos kojinės ir riestanosiai batai
    const legs = [];
    for (const side of [-1, 1]) {
      const hip = new THREE.Group();
      hip.position.set(side * 0.065, 0.3, 0);
      for (let i = 0; i < 4; i++) {
        const seg = mesh(geo('elegseg', () => new THREE.CylinderGeometry(0.042, 0.042, 0.058, 10)), i % 2 ? white : red);
        seg.position.y = -0.03 - i * 0.058;
        hip.add(seg);
      }
      const shoe = mesh(geo('eshoe', () => new THREE.SphereGeometry(0.06, 12, 8)), dgreen);
      at(shoe, 0, -0.255, 0.03, 0, 0, 0, [1, 0.7, 1.6]);
      const tip = mesh(geo('eshoetip', () => new THREE.ConeGeometry(0.03, 0.1, 8)), dgreen);
      at(tip, 0, -0.23, 0.13, -0.6, 0, 0);
      const pom = mesh(geo('eshoepom', () => new THREE.SphereGeometry(0.02, 6, 6)), gold);
      at(pom, 0, -0.19, 0.17);
      hip.add(shoe, tip, pom);
      body.add(hip);
      legs.push(hip);
    }

    // tunika su dantytu kraštu
    const tunic = mesh(geo('etunic', () => new THREE.CylinderGeometry(0.12, 0.2, 0.3, 16)), green);
    tunic.position.y = 0.43;
    body.add(tunic);
    for (let i = 0; i < 10; i++) {
      const a = i / 10 * Math.PI * 2;
      const tooth = mesh(geo('etooth', () => new THREE.ConeGeometry(0.045, 0.08, 4)), dgreen);
      at(tooth, Math.sin(a) * 0.19, 0.26, Math.cos(a) * 0.19, Math.PI, a, 0);
      body.add(tooth);
    }
    const belt = mesh(geo('ebelt', () => new THREE.CylinderGeometry(0.155, 0.16, 0.05, 16)), mat(0x2b1a10));
    belt.position.y = 0.42;
    const buckle = mesh(geo('ebuckle', () => new THREE.BoxGeometry(0.07, 0.055, 0.025)), gold);
    at(buckle, 0, 0.42, 0.16);
    body.add(belt, buckle);
    for (let i = 0; i < 2; i++) {
      const b = mesh(geo('ebutton', () => new THREE.SphereGeometry(0.016, 6, 6)), gold);
      at(b, 0, 0.49 + i * 0.05, 0.135 - i * 0.01);
      body.add(b);
    }
    // šalikas
    const scarf = mesh(geo('escarf', () => new THREE.TorusGeometry(0.115, 0.04, 8, 18)), red);
    at(scarf, 0, 0.585, 0, Math.PI / 2);
    const tail = mesh(geo('etail', () => new THREE.BoxGeometry(0.06, 0.17, 0.025)), red);
    at(tail, 0.07, 0.5, -0.12, 0.3, 0, 0.2);
    const tailStripe = mesh(geo('etailstripe', () => new THREE.BoxGeometry(0.062, 0.02, 0.027)), white);
    at(tailStripe, 0.07, 0.45, -0.135, 0.3, 0, 0.2);
    body.add(scarf, tail, tailStripe);

    // rankos su kumštinėmis pirštinėmis
    const arms = [];
    for (const side of [-1, 1]) {
      const sh = new THREE.Group();
      sh.position.set(side * 0.13, 0.56, 0);
      const up = mesh(geo('earm', () => new THREE.CylinderGeometry(0.038, 0.034, 0.2, 8)), green);
      at(up, 0, -0.1, 0);
      const cuff = mesh(geo('ecuff', () => new THREE.TorusGeometry(0.036, 0.015, 6, 12)), white);
      at(cuff, 0, -0.2, 0, Math.PI / 2);
      const mitt = mesh(geo('emitt', () => new THREE.SphereGeometry(0.048, 10, 8)), red);
      at(mitt, 0, -0.24, 0.005);
      const thumb = mesh(geo('ethumb', () => new THREE.SphereGeometry(0.02, 6, 6)), red);
      at(thumb, -side * 0.035, -0.22, 0.03);
      sh.add(up, cuff, mitt, thumb);
      sh.rotation.z = side * 0.18;
      body.add(sh);
      arms.push(sh);
    }
    // žibintas (rodomas tamsiose zonose)
    const lantern = new THREE.Group();
    const frame = mesh(geo('elanframe', () => new THREE.CylinderGeometry(0.04, 0.045, 0.09, 6)), mat(0xffd27a, { emissive: 0xffa531, ei: 1.3 }), false);
    const lid = mesh(geo('elanlid', () => new THREE.ConeGeometry(0.05, 0.04, 6)), mat(0x2b2b2b, { metal: 0.6 }));
    at(lid, 0, 0.065, 0);
    const handle = mesh(geo('elanhandle', () => new THREE.TorusGeometry(0.025, 0.006, 4, 10, Math.PI)), mat(0x2b2b2b));
    at(handle, 0, 0.09, 0);
    const lg = glow(0xffb84a, 0.6, 0.85);
    lantern.add(frame, lid, handle, lg);
    lantern.position.set(0, -0.34, 0.02);
    arms[1].add(lantern);
    lantern.visible = false;

    // galva ir veidas
    const head = new THREE.Group();
    head.position.y = 0.75;
    body.add(head);
    const skull = mesh(geo('ehead', () => new THREE.SphereGeometry(0.15, 20, 16)), skin);
    head.add(skull);
    const nose = mesh(geo('enose', () => new THREE.SphereGeometry(0.03, 10, 8)), mat(0xeeb08f));
    at(nose, 0, -0.01, 0.15);
    head.add(nose);
    for (const side of [-1, 1]) {
      const eyeW = mesh(geo('eeyew', () => new THREE.SphereGeometry(0.03, 10, 8)), white, false);
      at(eyeW, side * 0.055, 0.025, 0.125, 0, 0, 0, [1, 1.2, 0.6]);
      const pupil = mesh(geo('epupil', () => new THREE.SphereGeometry(0.017, 8, 6)), mat(0x1a1a1a), false);
      at(pupil, side * 0.055, 0.025, 0.143);
      const shine = mesh(geo('eshine', () => new THREE.SphereGeometry(0.006, 4, 4)), mat(0xffffff, { basic: true }), false);
      at(shine, side * 0.05, 0.035, 0.155);
      const brow = mesh(geo('ebrow', () => new THREE.BoxGeometry(0.045, 0.01, 0.01)), mat(0x6b3d1f));
      at(brow, side * 0.055, 0.075, 0.13, 0, 0, -side * 0.15);
      const cheek = mesh(geo('echeek', () => new THREE.SphereGeometry(0.025, 8, 6)), mat(0xf09a9a), false);
      at(cheek, side * 0.09, -0.035, 0.11, 0, 0, 0, [1, 0.7, 0.4]);
      const ear = mesh(geo('eear', () => new THREE.ConeGeometry(0.045, 0.17, 8)), skin);
      at(ear, side * 0.16, 0.03, -0.01, 0, 0, -side * (Math.PI / 2 - 0.45));
      const hair = mesh(geo('ehair', () => jitter(new THREE.SphereGeometry(0.05, 8, 6), 0.02, 3)), mat(0x8a4b22, { flat: true }));
      at(hair, side * 0.11, 0.06, -0.05);
      head.add(eyeW, pupil, shine, brow, cheek, ear, hair);
    }
    const smile = mesh(geo('esmile', () => new THREE.TorusGeometry(0.035, 0.007, 6, 12, Math.PI)), mat(0x9b2d2d), false);
    at(smile, 0, -0.055, 0.135, 0, 0, Math.PI);
    head.add(smile);

    // ilga kepurė, sulinkusi atgal, su varpeliu
    const fur = mesh(geo('ebrim', () => new THREE.TorusGeometry(0.14, 0.04, 10, 20)), white);
    at(fur, 0, 0.08, 0, Math.PI / 2);
    head.add(fur);
    const hat1 = new THREE.Group();
    hat1.position.set(0, 0.1, 0);
    hat1.rotation.x = -0.35;
    head.add(hat1);
    const hatA = mesh(geo('ehatA', () => new THREE.CylinderGeometry(0.075, 0.145, 0.2, 14)), green);
    at(hatA, 0, 0.1, 0);
    hat1.add(hatA);
    const hat2 = new THREE.Group();
    hat2.position.set(0, 0.2, 0);
    hat2.rotation.x = -0.6;
    hat1.add(hat2);
    const hatB = mesh(geo('ehatB', () => new THREE.ConeGeometry(0.075, 0.26, 12)), green);
    at(hatB, 0, 0.13, 0);
    const bell = mesh(geo('ebell', () => new THREE.SphereGeometry(0.035, 10, 8)), gold);
    at(bell, 0, 0.27, 0);
    hat2.add(hatB, bell);

    root.userData = { body, legs, arms, head, hat1, hat2, lantern };
    root.traverse((o) => { if (o.isMesh && o.castShadow === undefined) o.castShadow = true; });
    return root;
  };

  // Elfo animacija: ėjimas, slydimas, ramybė
  M.animateElf = function (elf, s) {
    const u = elf.userData;
    const t = s.time;
    if (s.sliding) {
      u.legs[0].rotation.x = u.legs[1].rotation.x = 0.35;
      u.arms[0].rotation.set(0, 0, -1.3);
      u.arms[1].rotation.set(0, 0, 1.3);
      u.body.rotation.x = 0.2;
      u.body.position.y = 0;
    } else if (s.moving) {
      const ph = Math.sin(s.phase * Math.PI * 2);
      u.legs[0].rotation.x = ph * 0.7;
      u.legs[1].rotation.x = -ph * 0.7;
      u.arms[0].rotation.set(-ph * 0.6, 0, -0.18);
      u.arms[1].rotation.set(ph * 0.6, 0, 0.18);
      u.body.rotation.x = 0.06;
      u.body.position.y = Math.abs(Math.sin(s.phase * Math.PI)) * 0.1;
    } else {
      u.legs[0].rotation.x = u.legs[1].rotation.x = 0;
      u.arms[0].rotation.set(Math.sin(t * 2) * 0.05, 0, -0.18);
      u.arms[1].rotation.set(-Math.sin(t * 2) * 0.05, 0, 0.18);
      u.body.rotation.x = 0;
      u.body.position.y = Math.sin(t * 2.5) * 0.008;
    }
    if (s.lantern) u.arms[1].rotation.x = -0.5; // žibintą laiko prieš save
    u.hat1.rotation.z = Math.sin(t * 3) * 0.06;
    u.hat2.rotation.x = -0.6 + Math.sin(t * 4 + (s.moving ? s.phase * 6 : 0)) * 0.15;
    u.head.rotation.y = s.moving ? 0 : Math.sin(t * 0.7) * 0.25;
    u.lantern.visible = !!s.lantern;
  };

  // ================= KALĖDŲ SENELIS =================
  M.santa = function () {
    const root = new THREE.Group();
    const red = mat(0xc62f2f, { rough: 0.75 }), white = mat(0xffffff, { rough: 0.95 }), skin = mat(0xf2c9a5, { rough: 0.7 });
    const black = mat(0x1d1712, { rough: 0.6 }), gold = mat(0xf0c040, { metal: 0.7, rough: 0.3 });
    for (const side of [-1, 1]) {
      const boot = mesh(geo('sboot', () => new THREE.SphereGeometry(0.08, 10, 8)), black);
      at(boot, side * 0.1, 0.05, 0.04, 0, 0, 0, [1, 0.7, 1.4]);
      const leg = mesh(geo('sleg', () => new THREE.CylinderGeometry(0.065, 0.07, 0.18, 10)), red);
      at(leg, side * 0.1, 0.17, 0);
      root.add(boot, leg);
    }
    const coat = mesh(geo('scoat', () => new THREE.CylinderGeometry(0.22, 0.3, 0.46, 18)), red);
    at(coat, 0, 0.5, 0);
    const belly = mesh(geo('sbelly', () => new THREE.SphereGeometry(0.24, 16, 12)), red);
    at(belly, 0, 0.5, 0.06, 0, 0, 0, [1, 0.95, 0.9]);
    const hem = mesh(geo('shem', () => new THREE.TorusGeometry(0.29, 0.045, 8, 24)), white);
    at(hem, 0, 0.29, 0, Math.PI / 2);
    const strip = mesh(geo('sstrip', () => new THREE.BoxGeometry(0.07, 0.42, 0.04)), white);
    at(strip, 0, 0.5, 0.29, -0.12);
    const belt = mesh(geo('sbelt', () => new THREE.CylinderGeometry(0.255, 0.26, 0.07, 18)), black);
    at(belt, 0, 0.52, 0.02, 0, 0, 0, [1, 1, 1.18]);
    const buckle = mesh(geo('sbuckle', () => new THREE.TorusGeometry(0.045, 0.012, 6, 4)), gold);
    at(buckle, 0, 0.52, 0.31, 0, 0, Math.PI / 4);
    root.add(coat, belly, hem, strip, belt, buckle);
    const arms = [];
    for (const side of [-1, 1]) {
      const sh = new THREE.Group();
      sh.position.set(side * 0.25, 0.68, 0);
      const arm = mesh(geo('sarm', () => new THREE.CylinderGeometry(0.06, 0.055, 0.28, 10)), red);
      at(arm, 0, -0.14, 0);
      const cuff = mesh(geo('scuff', () => new THREE.TorusGeometry(0.055, 0.022, 6, 14)), white);
      at(cuff, 0, -0.28, 0, Math.PI / 2);
      const mitt = mesh(geo('smitt', () => new THREE.SphereGeometry(0.06, 10, 8)), black);
      at(mitt, 0, -0.33, 0);
      sh.add(arm, cuff, mitt);
      sh.rotation.z = side * 0.35;
      root.add(sh);
      arms.push(sh);
    }
    const head = new THREE.Group();
    head.position.y = 0.95;
    root.add(head);
    const skull = mesh(geo('shead', () => new THREE.SphereGeometry(0.16, 18, 14)), skin);
    const nose = mesh(geo('snose', () => new THREE.SphereGeometry(0.035, 10, 8)), mat(0xe89b86));
    at(nose, 0, 0, 0.16);
    const beard = mesh(geo('sbeard', () => jitter(new THREE.SphereGeometry(0.17, 14, 12), 0.03, 7)), white);
    at(beard, 0, -0.12, 0.07, 0, 0, 0, [1, 1.25, 0.8]);
    head.add(skull, nose, beard);
    for (const side of [-1, 1]) {
      const mus = mesh(geo('smus', () => new THREE.SphereGeometry(0.05, 10, 8)), white);
      at(mus, side * 0.045, -0.035, 0.15, 0, 0, side * 0.4, [1.3, 0.6, 0.6]);
      const eye = mesh(geo('seye', () => new THREE.SphereGeometry(0.018, 8, 6)), mat(0x1a1a1a), false);
      at(eye, side * 0.055, 0.04, 0.145);
      const glass = mesh(geo('sglass', () => new THREE.TorusGeometry(0.035, 0.006, 6, 16)), gold, false);
      at(glass, side * 0.055, 0.04, 0.155);
      const brow = mesh(geo('sbrow', () => new THREE.BoxGeometry(0.06, 0.018, 0.02)), white);
      at(brow, side * 0.06, 0.095, 0.14, 0, 0, side * 0.2);
      const cheek = mesh(geo('scheek', () => new THREE.SphereGeometry(0.03, 8, 6)), mat(0xf09a9a), false);
      at(cheek, side * 0.09, -0.005, 0.12, 0, 0, 0, [1, 0.7, 0.4]);
      head.add(mus, eye, glass, brow, cheek);
    }
    const hatFur = mesh(geo('shatfur', () => new THREE.TorusGeometry(0.155, 0.045, 10, 22)), white);
    at(hatFur, 0, 0.11, 0, Math.PI / 2);
    const hatA = mesh(geo('shatA', () => new THREE.CylinderGeometry(0.08, 0.16, 0.2, 14)), red);
    at(hatA, 0, 0.21, -0.02, -0.3);
    const hatB = mesh(geo('shatB', () => new THREE.ConeGeometry(0.08, 0.2, 12)), red);
    at(hatB, 0.06, 0.3, -0.14, -0.9, 0, -0.5);
    const pom = mesh(geo('spom', () => new THREE.SphereGeometry(0.055, 10, 8)), white);
    at(pom, 0.12, 0.3, -0.24);
    head.add(hatFur, hatA, hatB, pom);
    // dovanų maišas už nugaros
    const sack = mesh(geo('ssack', () => jitter(new THREE.SphereGeometry(0.22, 14, 12), 0.06, 11)), mat(0x8a5a2b, { flat: true, rough: 1 }));
    at(sack, 0.12, 0.62, -0.3, 0, 0, 0, [1, 1.15, 0.9]);
    const tie = mesh(geo('ssacktie', () => new THREE.TorusGeometry(0.06, 0.018, 6, 12)), mat(0xd9b44a));
    at(tie, 0.12, 0.86, -0.3, Math.PI / 2);
    const gift = mesh(geo('ssackgift', () => new THREE.BoxGeometry(0.1, 0.1, 0.1)), mat(0x2e8b3e));
    at(gift, 0.12, 0.92, -0.3, 0.3, 0.5, 0);
    root.add(sack, tie, gift);
    root.userData = { arms, head };
    return root;
  };
  M.animateSanta = function (s, t, waving) {
    const u = s.userData;
    s.scale.y = 1 + Math.sin(t * 2) * 0.015;
    u.head.rotation.y = Math.sin(t * 0.8) * 0.3;
    if (waving) {
      u.arms[1].rotation.z = 2.5 + Math.sin(t * 8) * 0.35;
    } else {
      u.arms[1].rotation.z = 0.35 + Math.sin(t * 1.5) * 0.05;
    }
  };

  // ================= GRINČO ŠEŠĖLIS =================
  M.shadow = function () {
    const root = new THREE.Group();
    const dark = new THREE.MeshStandardMaterial({ color: 0x14081e, roughness: 1, transparent: true, opacity: 0.9, emissive: 0x2a0a40, emissiveIntensity: 0.8 });
    const pts = [];
    for (let i = 0; i <= 12; i++) {
      const t = i / 12;
      const r = t < 0.15 ? 0.3 + Math.sin(t * 60) * 0.03 : 0.32 * Math.sin(Math.PI * (0.15 + t * 0.85)) + 0.02;
      pts.push(new THREE.Vector2(Math.max(0.001, r), t * 0.8));
    }
    const body = new THREE.Mesh(geo('shlathe', () => new THREE.LatheGeometry(pts, 18)), dark);
    body.position.y = 0.12;
    body.castShadow = true;
    root.add(body);
    const eyeM = new THREE.MeshBasicMaterial({ color: 0x8dff6a });
    const slitM = new THREE.MeshBasicMaterial({ color: 0x0a1a05 });
    for (const side of [-1, 1]) {
      const eye = new THREE.Mesh(geo('sheye', () => new THREE.SphereGeometry(0.055, 10, 8)), eyeM);
      at(eye, side * 0.1, 0.62, 0.25, 0, 0, side * 0.4, [1.3, 0.7, 0.5]);
      const slit = new THREE.Mesh(geo('shslit', () => new THREE.BoxGeometry(0.012, 0.06, 0.01)), slitM);
      at(slit, side * 0.1, 0.62, 0.28);
      root.add(eye, slit);
    }
    const hands = [];
    for (const side of [-1, 1]) {
      const hand = new THREE.Group();
      hand.position.set(side * 0.38, 0.45, 0.08);
      const palm = new THREE.Mesh(geo('shpalm', () => new THREE.SphereGeometry(0.07, 8, 6)), dark);
      hand.add(palm);
      for (let k = -1; k <= 1; k++) {
        const claw = new THREE.Mesh(geo('shclaw', () => new THREE.ConeGeometry(0.018, 0.14, 5)), mat(0x9fe08a, { emissive: 0x2a6a1a }));
        at(claw, k * 0.035, 0.05, 0.06, 0.9, 0, k * 0.25);
        hand.add(claw);
      }
      root.add(hand);
      hands.push(hand);
    }
    const tail = [];
    for (let i = 0; i < 5; i++) {
      const w = new THREE.Mesh(geo('shwisp', () => new THREE.SphereGeometry(0.2, 10, 8)), dark);
      w.scale.setScalar(1 - i * 0.17);
      tail.push(w);
    }
    const aura = glow(0x8a2bd0, 1.6, 0.5);
    aura.position.y = 0.45;
    root.add(aura);
    root.userData = { body, hands, tail, aura, hist: [] };
    return root;
  };
  M.animateShadow = function (s, t, i, scene) {
    const u = s.userData;
    u.body.scale.set(1 + Math.sin(t * 5 + i) * 0.04, 1 + Math.sin(t * 4 + i) * 0.06, 1);
    u.hands.forEach((h, k) => {
      h.position.y = 0.45 + Math.sin(t * 4 + k * 2 + i) * 0.07;
      h.rotation.z = Math.sin(t * 6 + k) * 0.3;
    });
    u.aura.material.opacity = 0.4 + 0.15 * Math.sin(t * 3 + i);
    // dūmų uodega seka iš paskos
    if (!u.tail[0].parent) u.tail.forEach((w) => scene.add(w));
    u.hist.unshift(s.position.clone());
    if (u.hist.length > 25) u.hist.pop();
    u.tail.forEach((w, k) => {
      const p = u.hist[Math.min(u.hist.length - 1, (k + 1) * 4)];
      w.position.set(p.x, 0.3 + Math.sin(t * 5 + k) * 0.05, p.z);
      w.visible = s.visible;
    });
  };

  // ================= ŽVAIGŽDĖS ŠUKĖ =================
  M.shard = function () {
    const g = new THREE.Group();
    const crystal = mat(0xffd84a, { emissive: 0xffb300, ei: 0.9, rough: 0.15, metal: 0.3, flat: true, transparent: true, opacity: 0.92 });
    const cl = new THREE.Group();
    [[0, 0, 0, 0.17, 1.6], [0.09, -0.06, 0.05, 0.09, 1.4], [-0.08, -0.08, -0.04, 0.07, 1.5]].forEach(([x, y, z, r, sy], i) => {
      const c = mesh(geo('shardc' + i, () => new THREE.OctahedronGeometry(r, 0)), crystal, false);
      at(c, x, y, z, i * 0.4, i, i * 0.5, [1, sy, 1]);
      c.castShadow = true;
      cl.add(c);
    });
    const core = mesh(geo('shardcore', () => new THREE.SphereGeometry(0.05, 8, 6)), mat(0xffffff, { basic: true }), false);
    cl.add(core);
    cl.position.y = 0.6;
    const gl = glow(0xffe27a, 1.4, 0.85);
    gl.position.y = 0.6;
    const beam = new THREE.Mesh(geo('shardbeam', () => new THREE.CylinderGeometry(0.1, 0.16, 3, 12, 1, true)),
      mat(0xffe9a0, { basic: true, transparent: true, opacity: 0.16, add: true, depthWrite: false, double: true }));
    beam.position.y = 1.9;
    const d = decal(0xffe27a, 0.28);
    d.scale.setScalar(0.8);
    const sparks = [];
    for (let i = 0; i < 3; i++) { const sp = glow(0xffffff, 0.12, 0.9); sparks.push(sp); g.add(sp); }
    g.add(cl, gl, beam, d);
    const ph = Math.random() * 6;
    g.userData.anim = (t) => {
      cl.rotation.y = t * 1.6 + ph;
      cl.position.y = gl.position.y = 0.6 + Math.sin(t * 3 + ph) * 0.08;
      gl.material.opacity = 0.7 + 0.2 * Math.sin(t * 5 + ph);
      sparks.forEach((sp, i) => {
        const a = t * 2 + i * 2.1 + ph;
        sp.position.set(Math.cos(a) * 0.3, 0.55 + Math.sin(t * 3 + i) * 0.2, Math.sin(a) * 0.3);
      });
    };
    return g;
  };

  // ================= VARTAI =================
  const swirlTex = canvasTex(128, 128, (x) => {
    const g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.4, 'rgba(200,160,255,0.8)');
    g.addColorStop(1, 'rgba(110,60,220,0.2)');
    x.fillStyle = g; x.fillRect(0, 0, 128, 128);
    x.strokeStyle = 'rgba(255,255,255,0.7)'; x.lineWidth = 4;
    for (let k = 0; k < 3; k++) {
      x.beginPath();
      for (let a = 0; a < 10; a += 0.1) {
        const r = a * 5.5, an = a + k * 2.1;
        x.lineTo(64 + Math.cos(an) * r, 64 + Math.sin(an) * r);
      }
      x.stroke();
    }
  });
  M.exit = function (isOpen) {
    const g = new THREE.Group();
    const stone = mat(0x8c93a6, { flat: true, rough: 0.9 }), snowM = mat(0xf4f8ff, { rough: 1 });
    // akmeninės kolonos
    for (const side of [-1, 1]) {
      for (let i = 0; i < 4; i++) {
        const b = mesh(geo('exstone' + (i % 2), () => jitter(new THREE.BoxGeometry(0.2, 0.26, 0.24), 0.04, i)), stone);
        at(b, side * 0.42, 0.13 + i * 0.26, 0, 0, i * 0.2, 0);
        g.add(b);
      }
    }
    // arka iš akmenų
    for (let i = 0; i <= 6; i++) {
      const a = Math.PI - i / 6 * Math.PI;
      const b = mesh(geo('exarch', () => jitter(new THREE.BoxGeometry(0.2, 0.18, 0.26), 0.03, 5)), stone);
      at(b, Math.cos(a) * 0.42, 1.05 + Math.sin(a) * 0.42, 0, 0, 0, a - Math.PI / 2);
      g.add(b);
    }
    const snowTop = mesh(geo('exsnow', () => jitter(new THREE.SphereGeometry(0.16, 8, 6), 0.05, 9)), snowM);
    at(snowTop, 0, 1.52, 0, 0, 0, 0, [1.6, 0.5, 1.2]);
    g.add(snowTop);
    // girlianda su lemputėmis
    const garland = mesh(geo('exgarland', () => new THREE.TorusGeometry(0.42, 0.045, 8, 24, Math.PI)), mat(0x1f6b3a, { flat: true }));
    at(garland, 0, 1.05, 0.14);
    g.add(garland);
    const bulbs = [];
    const cols = [0xff4a4a, 0xffd24a, 0x4ad2ff, 0x7dff6a];
    for (let i = 0; i < 9; i++) {
      const a = Math.PI - i / 8 * Math.PI;
      const b = new THREE.Mesh(geo('exbulb', () => new THREE.SphereGeometry(0.035, 8, 6)), new THREE.MeshBasicMaterial({ color: cols[i % 4] }));
      at(b, Math.cos(a) * 0.42, 1.05 + Math.sin(a) * 0.42, 0.19);
      g.add(b);
      bulbs.push(b);
    }
    // uždarytos medinės durys
    const door = new THREE.Group();
    const wood = mat(0x6b4424, { rough: 0.9 });
    for (let i = 0; i < 4; i++) {
      const plank = mesh(geo('explank', () => new THREE.BoxGeometry(0.155, 1.0, 0.06)), wood);
      at(plank, -0.24 + i * 0.16, 0.5, 0, 0, 0, (i % 2 ? 1 : -1) * 0.01);
      door.add(plank);
    }
    for (const y of [0.25, 0.75]) {
      const band = mesh(geo('exband', () => new THREE.BoxGeometry(0.66, 0.06, 0.07)), mat(0x2b2b2b, { metal: 0.6, rough: 0.5 }));
      at(band, 0, y, 0.01);
      door.add(band);
    }
    const lock = mesh(geo('exlock', () => new THREE.BoxGeometry(0.14, 0.12, 0.06)), mat(0xd9b44a, { metal: 0.7, rough: 0.3 }));
    at(lock, 0, 0.5, 0.06);
    const shackle = mesh(geo('exshackle', () => new THREE.TorusGeometry(0.045, 0.014, 6, 12, Math.PI)), mat(0xbfc4cf, { metal: 0.8, rough: 0.3 }));
    at(shackle, 0, 0.56, 0.06);
    door.add(lock, shackle);
    g.add(door);
    // portalas
    const portal = new THREE.Mesh(geo('exportal', () => new THREE.CircleGeometry(0.36, 32)),
      new THREE.MeshBasicMaterial({ map: swirlTex, transparent: true, opacity: 0.95, side: THREE.DoubleSide }));
    portal.scale.set(1, 1.45, 1);
    portal.position.y = 0.62;
    g.add(portal);
    const gl = glow(0xb48cff, 2, 0.6);
    gl.position.y = 0.7;
    g.add(gl);
    const motes = [];
    for (let i = 0; i < 5; i++) { const m = glow(0xe0d0ff, 0.12, 0.9); motes.push(m); g.add(m); }
    g.userData.anim = (t) => {
      const open = isOpen();
      door.visible = !open;
      portal.visible = gl.visible = open;
      motes.forEach((m, i) => {
        m.visible = open;
        const k = (t * 0.5 + i / 5) % 1;
        m.position.set(Math.sin(i * 2.3 + t) * 0.25, 0.1 + k * 1.2, 0.1);
        m.material.opacity = 1 - k;
      });
      if (open) { portal.rotation.z = -t * 2; gl.material.opacity = 0.55 + 0.25 * Math.sin(t * 4); }
      bulbs.forEach((b, i) => { b.visible = Math.sin(t * 3 + i * 1.3) > -0.6; });
    };
    return g;
  };

  // ================= ŽVAIGŽDĖS ALTORIUS =================
  const runeTex = canvasTex(256, 32, (x) => {
    x.fillStyle = '#000'; x.fillRect(0, 0, 256, 32);
    x.strokeStyle = '#ffd86a'; x.lineWidth = 2.5;
    for (let i = 0; i < 12; i++) {
      const cx = 10 + i * 21;
      x.beginPath();
      x.moveTo(cx, 6); x.lineTo(cx + 6, 16); x.lineTo(cx, 26);
      if (i % 2) { x.moveTo(cx + 8, 6); x.lineTo(cx + 8, 26); } else { x.moveTo(cx - 4, 16); x.lineTo(cx + 10, 16); }
      x.stroke();
    }
  });
  M.altar = function (getShards, total) {
    const g = new THREE.Group();
    const stone = mat(0x8a8fa8, { rough: 0.7, flat: true });
    [[0.48, 0.1, 0.05], [0.4, 0.1, 0.15], [0.32, 0.1, 0.25]].forEach(([r, h, y], i) => {
      const step = mesh(geo('altstep' + i, () => new THREE.CylinderGeometry(r, r + 0.03, h, 12)), stone);
      at(step, 0, y, 0);
      g.add(step);
    });
    const pillar = new THREE.Mesh(geo('altpillar', () => new THREE.CylinderGeometry(0.18, 0.2, 0.45, 12)), [
      new THREE.MeshStandardMaterial({ color: 0x9aa0b8, roughness: 0.6, emissive: 0xffaa00, emissiveMap: runeTex, emissiveIntensity: 0.4 }),
      stone, stone,
    ]);
    pillar.castShadow = true;
    at(pillar, 0, 0.52, 0);
    const bowl = mesh(geo('altbowl', () => new THREE.SphereGeometry(0.26, 16, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2)), mat(0xb5bad0, { rough: 0.5, double: true }));
    at(bowl, 0, 0.98, 0, Math.PI);
    const rim = mesh(geo('altrim', () => new THREE.TorusGeometry(0.26, 0.03, 8, 20)), mat(0xd9b44a, { metal: 0.7, rough: 0.3 }));
    at(rim, 0, 0.98, 0, Math.PI / 2);
    g.add(pillar, bowl, rim);
    const starM = new THREE.MeshStandardMaterial({ color: 0xaab0c8, transparent: true, opacity: 0.4, emissive: 0x000000, roughness: 0.3, metalness: 0.4 });
    const star = mesh(geo('altstar', () => new THREE.ExtrudeGeometry(starShape(0.34, 0.15), { depth: 0.06, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.025, bevelSegments: 2 })), starM, false);
    star.position.y = 1.45;
    const gl = glow(0xffe27a, 2.8, 0);
    gl.position.y = 1.45;
    const beam = new THREE.Mesh(geo('altbeam', () => new THREE.CylinderGeometry(0.2, 0.5, 8, 16, 1, true)),
      mat(0xfff0b0, { basic: true, transparent: true, opacity: 0.0, add: true, depthWrite: false, double: true }));
    beam.material = beam.material.clone();
    beam.position.y = 5;
    g.add(star, gl, beam);
    // 12 kristalų ratu – užsidega pagal surinktas šukes
    const crystals = [];
    for (let i = 0; i < total; i++) {
      const c = new THREE.Mesh(geo('altcrystal', () => new THREE.OctahedronGeometry(0.06, 0)),
        new THREE.MeshStandardMaterial({ color: 0x555a6a, emissive: 0x000000, flatShading: true }));
      c.scale.y = 1.6;
      g.add(c);
      crystals.push(c);
    }
    g.userData.anim = (t) => {
      const n = getShards();
      const ready = n >= total;
      star.rotation.y = t * (ready ? 2 : 0.5);
      star.position.y = gl.position.y = 1.45 + Math.sin(t * 2) * 0.06;
      crystals.forEach((c, i) => {
        const a = i / total * Math.PI * 2 + t * 0.4;
        c.position.set(Math.cos(a) * 0.62, 0.95 + Math.sin(t * 2 + i) * 0.05, Math.sin(a) * 0.62);
        c.rotation.y = t * 2 + i;
        const lit = i < n;
        c.material.color.setHex(lit ? 0xffe066 : 0x555a6a);
        c.material.emissive.setHex(lit ? 0xffb300 : 0x000000);
      });
      if (ready) {
        starM.color.setHex(0xffe066); starM.emissive.setHex(0xffb300); starM.opacity = 1;
        gl.material.opacity = 0.6 + 0.3 * Math.sin(t * 3);
        beam.material.opacity = 0.18 + 0.06 * Math.sin(t * 3);
      }
    };
    return g;
  };

  // ================= TILTAI =================
  M.bridge = function (color, horizontal, isOn) {
    const g = new THREE.Group();
    const inner = new THREE.Group();
    g.add(inner);
    const m = new THREE.MeshStandardMaterial({ color, roughness: 0.2, metalness: 0.1 });
    const widths = [0.2, 0.18, 0.21, 0.19];
    let x = -0.42;
    widths.forEach((w, i) => {
      const p = mesh(geo('bplank' + i, () => jitter(new THREE.BoxGeometry(w, 0.08, 0.84, 1, 1, 3), 0.02, i)), m);
      at(p, x + w / 2, -0.05 + (i % 2) * 0.01, 0, 0, (i - 1.5) * 0.03, 0);
      inner.add(p);
      x += w + 0.03;
    });
    const rope = mat(0xb08a5a, { rough: 1 });
    for (const z of [-0.36, 0.36]) {
      const r = mesh(geo('brope', () => new THREE.CylinderGeometry(0.018, 0.018, 1, 6)), rope);
      at(r, 0, 0.12, z, 0, 0, Math.PI / 2);
      const post = mesh(geo('bpost', () => new THREE.CylinderGeometry(0.03, 0.035, 0.26, 6)), mat(0x6b4424));
      at(post, -0.45, 0.06, z);
      const frost = mesh(geo('bfrost', () => new THREE.SphereGeometry(0.04, 6, 4)), mat(0xf4f8ff));
      at(frost, -0.45, 0.2, z);
      inner.add(r, post, frost);
    }
    if (!horizontal) g.rotation.y = Math.PI / 2;
    g.userData.anim = (t) => {
      const on = isOn();
      m.color.setHex(on ? 0x5d8fae : color);
      inner.rotation.x = on ? Math.sin(t * 30) * 0.02 : 0;
      inner.position.y = on ? -0.04 : 0;
    };
    return g;
  };
  M.broken = function (color, seed) {
    const g = new THREE.Group();
    const m = mat(color, { rough: 0.3 });
    const a = mesh(geo('bpiece', () => jitter(new THREE.BoxGeometry(0.28, 0.06, 0.16), 0.03, 4)), m);
    const b = mesh(geo('bpiece2', () => jitter(new THREE.BoxGeometry(0.2, 0.06, 0.12), 0.03, 6)), m);
    const ripple = new THREE.Mesh(geo('bripple', () => new THREE.RingGeometry(0.15, 0.19, 24)),
      new THREE.MeshBasicMaterial({ color: 0xbfe3ff, transparent: true, opacity: 0.4, depthWrite: false }));
    ripple.rotation.x = -Math.PI / 2;
    ripple.position.y = -0.4;
    g.add(a, b, ripple);
    g.userData.anim = (t) => {
      a.position.set(-0.15, -0.38 + Math.sin(t * 2 + seed) * 0.03, -0.1);
      b.position.set(0.2, -0.38 + Math.sin(t * 2.3 + seed * 2) * 0.03, 0.18);
      a.rotation.y = 0.4 + Math.sin(t * 0.7 + seed) * 0.2;
      b.rotation.y = -0.6 + Math.sin(t * 0.6 + seed) * 0.2;
      const k = (t * 0.6 + seed) % 1;
      ripple.scale.setScalar(0.5 + k * 1.8);
      ripple.material.opacity = 0.45 * (1 - k);
    };
    return g;
  };

  // ================= GRINČO PĖDSAKAI =================
  M.footprints = function () {
    const g = new THREE.Group();
    const green = mat(0x3f8a35, { basic: true });
    const dent = mat(0x9aa8bc, { basic: true, transparent: true, opacity: 0.55, depthWrite: false });
    const soot = mat(0x22252b, { basic: true, transparent: true, opacity: 0.22, depthWrite: false });
    [[-0.18, -0.15, 0.15], [0.17, 0.2, -0.1]].forEach(([ox, oz, rot]) => {
      const p = new THREE.Group();
      at(p, ox, 0, oz, 0, rot, 0);
      const patch = new THREE.Mesh(geo('fpatch', () => new THREE.CircleGeometry(0.22, 16)), soot);
      const hole = new THREE.Mesh(geo('fhole', () => new THREE.CircleGeometry(0.11, 14)), dent);
      const pad = new THREE.Mesh(geo('fpad', () => new THREE.CircleGeometry(0.075, 12)), green);
      [[patch, 0.006, [0.9, 1.3, 1]], [hole, 0.008, [1, 1.6, 1]], [pad, 0.01, [1, 1.6, 1]]].forEach(([m, y, s]) => {
        at(m, 0, y, 0.02, -Math.PI / 2, 0, 0, s);
        p.add(m);
      });
      for (let k = -1; k <= 1; k++) {
        const claw = new THREE.Mesh(geo('fclaw', () => new THREE.ConeGeometry(0.022, 0.16, 4)), green);
        at(claw, k * 0.055, 0.012, -0.17 - Math.abs(k) * -0.02, -Math.PI / 2, 0, -k * 0.25);
        p.add(claw);
      }
      g.add(p);
    });
    return g;
  };

  // ================= INSTANCIJOS =================
  // parts: [{ g, m, pos:[x,y,z], rot:[x,y,z], scale:[x,y,z], color?:fn(i)->hex, shadow?:bool }]
  // places: [{ x, y, z, ry, s }]
  const tmpM = new THREE.Matrix4(), tmpP = new THREE.Matrix4(), tmpQ = new THREE.Quaternion(), tmpE = new THREE.Euler();
  const tmpV = new THREE.Vector3(), tmpS = new THREE.Vector3(), tmpC = new THREE.Color();
  M.instanced = function (parts, places, group) {
    if (!places.length) return;
    for (const part of parts) {
      const im = new THREE.InstancedMesh(part.g, part.m, places.length);
      const local = new THREE.Matrix4().compose(
        tmpV.set(...(part.pos || [0, 0, 0])),
        tmpQ.setFromEuler(tmpE.set(...(part.rot || [0, 0, 0]))),
        tmpS.set(...(part.scale || [1, 1, 1])));
      places.forEach((pl, i) => {
        const s = pl.s || 1;
        tmpP.compose(tmpV.set(pl.x, pl.y || 0, pl.z), tmpQ.setFromEuler(tmpE.set(pl.rx || 0, pl.ry || 0, 0)),
          tmpS.set(pl.sx || s, pl.sy || s, pl.sz || s));
        tmpM.multiplyMatrices(tmpP, local);
        im.setMatrixAt(i, tmpM);
        if (part.color) im.setColorAt(i, tmpC.setHex(part.color(i, pl)));
      });
      im.instanceMatrix.needsUpdate = true;
      if (im.instanceColor) im.instanceColor.needsUpdate = true;
      im.castShadow = part.shadow !== false;
      if (part.depth) im.customDepthMaterial = part.depth;
      im.receiveShadow = true;
      // InstancedMesh ribas Three.js skaičiuoja tik pagal vieną kopiją, todėl
      // kamerai pasisukus visos kopijos galėtų dingti – išjungiame atkirtimą.
      im.frustumCulled = false;
      group.add(im);
    }
  };

  // ================= Tikri 3D modeliai (js/assets3d.js) =================
  // Quaternius „Stylized Nature MegaKit“ (CC0): eglės, sausas medis, uolos.
  // Geometrija suspausta (tools/build-assets.py) – čia ją išskleidžiame.
  const A = G.assets3dData;
  const texCache = {}, assetCache = {};
  function b64bytes(s) {
    const bin = atob(s), out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }
  function dequant(b64, lo, hi, n) {
    const u = new Uint16Array(b64bytes(b64).buffer), out = new Float32Array(u.length);
    for (let i = 0; i < u.length; i++) { const c = i % n; out[i] = lo[c] + (hi[c] - lo[c]) * u[i] / 65535; }
    return out;
  }
  function assetTex(name) {
    if (!texCache[name]) {
      const t = new THREE.TextureLoader().load(A.textures[name]);
      t.encoding = THREE.sRGBEncoding;
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.anisotropy = 4;
      texCache[name] = t;
    }
    return texCache[name];
  }

  // Sniegas ant viršutinių paviršių (kaip „Unity“ sniego šešėliuoklis): kuo labiau
  // paviršius atsuktas į viršų, tuo baltesnis. snow – 0..1 (kiek sniego).
  function addSnow(m, snow, tint) {
    if (!snow && !tint) return m;
    m.onBeforeCompile = (sh) => {
      sh.uniforms.uSnow = { value: snow || 0 };
      sh.uniforms.uTint = { value: new THREE.Color(tint || 0xffffff) };
      sh.vertexShader = 'varying vec3 vWN;\nvarying vec3 vWP;\n' + sh.vertexShader.replace('#include <worldpos_vertex>',
        `#include <worldpos_vertex>
        vec4 wpS = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          wpS = instanceMatrix * wpS;
        #endif
        vWP = (modelMatrix * wpS).xyz;
        vWN = normalize((vec4(transformedNormal, 0.0) * viewMatrix).xyz);`);
      sh.fragmentShader = 'uniform float uSnow;\nuniform vec3 uTint;\nvarying vec3 vWN;\nvarying vec3 vWP;\n' + sh.fragmentShader.replace('#include <map_fragment>',
        `#include <map_fragment>
        diffuseColor.rgb *= uTint;
        vec3 q = vWP * 3.0, qi = floor(q), qf = fract(q);
        qf = qf * qf * (3.0 - 2.0 * qf);
        #define HS(o) fract(sin(dot(qi + o, vec3(12.9898, 78.233, 45.164))) * 43758.5453)
        float nS = mix(mix(mix(HS(vec3(0,0,0)), HS(vec3(1,0,0)), qf.x), mix(HS(vec3(0,1,0)), HS(vec3(1,1,0)), qf.x), qf.y),
                       mix(mix(HS(vec3(0,0,1)), HS(vec3(1,0,1)), qf.x), mix(HS(vec3(0,1,1)), HS(vec3(1,1,1)), qf.x), qf.y), qf.z);
        float up = (gl_FrontFacing ? 1.0 : -1.0) * vWN.y;
        // uSnow – kiek paviršiaus padengta (ne permatomumas): sniegas guli aiškiomis dėmėmis
        float cover = smoothstep(0.05, 0.6, up);
        float th = 1.02 - uSnow * 0.75;
        float sn = uSnow > 0.0 ? smoothstep(th, th + 0.08, cover + (nS - 0.5) * 0.3) : 0.0;
        // iš apačios matoma šakų pusė sniego neturi (spyglių normalės visos į viršų)
        sn *= smoothstep(-0.05, 0.2, cameraPosition.y - vWP.y);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.93, 0.96, 1.0), sn);`);
    };
    m.customProgramCacheKey = () => 'snow' + (snow || 0) + '_' + (tint || 0);
    return m;
  }
  M.addSnow = addSnow;

  // Grąžina modelio dalis M.instanced() funkcijai. opt: { height | width, snow, tint, rough }
  // Modelis pastatomas ant žemės (y = 0) ir sucentruojamas.
  M.asset = function (name, opt) {
    opt = opt || {};
    if (!A || !A.models[name]) return null;
    const key = name + JSON.stringify(opt);
    if (assetCache[key]) return assetCache[key];
    const src = A.models[name];
    if (!assetCache['geo:' + name]) {
      assetCache['geo:' + name] = src.map((p) => {
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.BufferAttribute(dequant(p.pos, p.pmin, p.pmax, 3), 3));
        g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(b64bytes(p.nrm).buffer), 3, true));
        if (p.uv) g.setAttribute('uv', new THREE.BufferAttribute(dequant(p.uv, p.umin, p.umax, 2), 2));
        if (p.ao) {
          const ao = b64bytes(p.ao), c = new Float32Array(ao.length * 3);
          for (let i = 0; i < ao.length; i++) c[i * 3] = c[i * 3 + 1] = c[i * 3 + 2] = 0.35 + 0.65 * ao[i] / 255;
          g.setAttribute('color', new THREE.BufferAttribute(c, 3));
        }
        g.setIndex(new THREE.BufferAttribute(new Uint16Array(b64bytes(p.idx).buffer), 1));
        g.computeBoundingBox();
        return g;
      });
    }
    const geos = assetCache['geo:' + name];
    const box = new THREE.Box3();
    geos.forEach((g) => box.union(g.boundingBox));
    const size = box.getSize(new THREE.Vector3());
    const s = opt.height ? opt.height / size.y : opt.width ? opt.width / Math.max(size.x, size.z) : 1;
    // maxWidth: siauresnis modelis (pvz. eglės siauruose miško takuose)
    const sw = opt.maxWidth ? Math.min(s, opt.maxWidth / Math.max(size.x, size.z)) : s;
    const cx = (box.min.x + box.max.x) / 2, cz = (box.min.z + box.max.z) / 2;
    const parts = src.map((p, i) => {
      const leaf = p.mat.alpha;
      const m = new THREE.MeshStandardMaterial({
        map: p.mat.tex ? assetTex(p.mat.tex) : null, vertexColors: !!p.ao,
        roughness: opt.rough == null ? 0.9 : opt.rough, metalness: 0,
        alphaTest: leaf ? 0.45 : 0, side: leaf ? THREE.DoubleSide : THREE.FrontSide,
      });
      addSnow(m, opt.snow == null ? 0 : opt.snow * (leaf ? 1 : 0.8), leaf ? opt.leafTint : opt.tint);
      // spyglių šešėliai pagal tekstūros formą, o ne kvadratais
      const depth = leaf ? new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: m.map, alphaTest: 0.45 }) : null;
      return { g: geos[i], m, depth, pos: [-cx * sw, -box.min.y * s, -cz * sw], scale: [sw, s, sw] };
    });
    assetCache[key] = parts;
    return parts;
  };
  M.hasAssets = () => !!(A && A.models);

  // ----- Eglė -----
  M.treeParts = function (th) {
    const parts = [];
    const treeM = mat(th.tree || 0x1f6b3a, { flat: true, rough: 0.9 });
    const snowM = mat(0xf4f8ff, { flat: true, rough: 1 });
    parts.push({ g: geo('ttrunk', () => jitter(new THREE.CylinderGeometry(0.07, 0.12, 0.35, 7), 0.02, 1)), m: mat(0x5a3a22, { flat: true }), pos: [0, 0.17, 0] });
    const tiers = [[0.5, 0.5, 0.5], [0.42, 0.46, 0.78], [0.33, 0.42, 1.03], [0.23, 0.36, 1.26]];
    tiers.forEach(([r, h, y], i) => {
      parts.push({ g: geo('ttier' + i, () => jitter(new THREE.ConeGeometry(r, h, 11, 2), 0.06, i * 3)), m: treeM, pos: [0, y, 0], rot: [0, i * 0.7, 0] });
      if (th.snow) {
        parts.push({ g: geo('tsnow' + i, () => jitter(new THREE.ConeGeometry(r * 0.75, h * 0.32, 11), 0.05, i * 5 + 1)), m: snowM, pos: [0, y + h * 0.22, 0], rot: [0, i * 0.7 + 0.3, 0] });
      }
    });
    if (th.ornaments) {
      // žaisliukai (spalva kiekvienai eglei skirtinga)
      const cols = [0xd62828, 0xf0c040, 0x3a7bd5, 0xffffff, 0xc77dff];
      const ornM = mat(0xffffff, { metal: 0.5, rough: 0.25 });
      const slots = [[0.38, 0.62, 0.1], [-0.3, 0.68, 0.22], [0.08, 0.66, -0.4], [0.3, 0.9, -0.12], [-0.25, 0.92, -0.18], [-0.05, 0.92, 0.33], [0.2, 1.12, 0.17], [-0.17, 1.15, 0.1]];
      slots.forEach(([x, y, z], k) => {
        parts.push({ g: geo('torn', () => new THREE.SphereGeometry(0.05, 8, 6)), m: ornM, pos: [x, y, z], color: (i) => cols[(i * 3 + k) % cols.length], shadow: false });
      });
      parts.push({ g: geo('ttopstar', () => new THREE.ExtrudeGeometry(starShape(0.1, 0.045), { depth: 0.03, bevelEnabled: false })), m: mat(0xffd24a, { emissive: 0xffaa00, ei: 0.8 }), pos: [0, 1.5, -0.015] });
    }
    if (th.magic) {
      const orbM = mat(0xc9a0ff, { basic: true, transparent: true, opacity: 0.55 });
      [[0.3, 0.75, 0.25], [-0.28, 1.0, 0.1]].forEach(([x, y, z]) => {
        parts.push({ g: geo('torb', () => new THREE.SphereGeometry(0.025, 6, 6)), m: orbM, pos: [x, y, z], shadow: false });
      });
    }
    return parts;
  };

  // ----- Sienos pagal temą -----
  M.wallParts = function (th, dir) {
    const parts = [];
    const H = th.wallH;
    const snowM = mat(0xf4f8ff, { flat: true, rough: 1 });
    if (th.walls === 'logs') {
      // rąstų tvora: 3 rąstai su galais ir sniegu
      const logM = mat(th.wall, { rough: 0.9 }), endM = mat(0xc89a6a, { rough: 0.9 });
      const n = Math.max(3, Math.round(H / 0.32)), r = 0.17;
      for (let i = 0; i < n; i++) {
        const y = r - 0.08 + i * (H - 0.1) / n;
        const rot = dir === 'x' ? [0, 0, Math.PI / 2] : [Math.PI / 2, 0, 0];
        parts.push({ g: geo('wlog' + (i % 3), () => jitter(new THREE.CylinderGeometry(r, r * 1.05, 1.02, 10), 0.015, i)), m: logM, pos: [0, y, 0], rot });
        const endRot = dir === 'x' ? [0, 0, Math.PI / 2] : [Math.PI / 2, 0, 0];
        const endPos = dir === 'x' ? [0.515, y, 0] : [0, y, 0.515];
        parts.push({ g: geo('wlogend', () => new THREE.CircleGeometry(r * 0.9, 10)), m: endM, pos: endPos, rot: dir === 'x' ? [0, Math.PI / 2, 0] : [0, 0, 0], shadow: false });
        void endRot;
      }
      parts.push({ g: geo('wlogsnow', () => jitter(new THREE.BoxGeometry(1.0, 0.09, 0.3, 4, 1, 2), 0.04, 2)), m: snowM, pos: [0, H + 0.05, 0], rot: dir === 'x' ? [0, 0, 0] : [0, Math.PI / 2, 0] });
    } else if (th.walls === 'stone') {
      const stoneM = mat(th.wall, { flat: true, rough: 0.9 });
      parts.push({ g: geo('wst1' + H, () => jitter(new THREE.BoxGeometry(0.98, H * 0.55, 0.98, 2, 2, 2), 0.1, 1)), m: stoneM, pos: [0, H * 0.27 - 0.05, 0] });
      parts.push({ g: geo('wst2' + H, () => jitter(new THREE.BoxGeometry(0.8, H * 0.5, 0.85, 2, 2, 2), 0.1, 2)), m: stoneM, pos: [0.05, H * 0.75 - 0.05, -0.03], rot: [0, 0.3, 0] });
      parts.push({ g: geo('wstsnow', () => jitter(new THREE.SphereGeometry(0.42, 8, 5), 0.08, 3)), m: snowM, pos: [0.04, H + 0.02, 0], scale: [1, 0.3, 1] });
    } else if (th.walls === 'mossy') {
      const rockM = mat(th.wall, { flat: true, rough: 1 }), mossM = mat(0x3f6b3a, { flat: true });
      parts.push({ g: geo('wmoss1', () => jitter(new THREE.IcosahedronGeometry(0.55, 1), 0.15, 4)), m: rockM, pos: [0, 0.2, 0], scale: [1, H * 1.1, 1] });
      parts.push({ g: geo('wmoss2', () => jitter(new THREE.SphereGeometry(0.3, 6, 4), 0.1, 5)), m: mossM, pos: [-0.2, H * 0.55, 0.25], scale: [1, 0.35, 0.8] });
      parts.push({ g: geo('wmosssnow', () => jitter(new THREE.SphereGeometry(0.35, 7, 4), 0.1, 6)), m: snowM, pos: [0.1, H * 0.85, -0.05], scale: [1, 0.3, 1] });
    } else {
      // olos uolos – smailios kolonos
      const rockM = mat(th.wall, { flat: true, rough: 0.95 });
      parts.push({ g: geo('wcave1' + H, () => jitter(new THREE.CylinderGeometry(0.42, 0.55, H + 0.4, 7, 2), 0.14, 7)), m: rockM, pos: [0, H / 2 - 0.2, 0] });
      parts.push({ g: geo('wcave2', () => jitter(new THREE.ConeGeometry(0.3, 0.6, 6), 0.1, 8)), m: rockM, pos: [0.1, H + 0.2, -0.05] });
    }
    return parts;
  };

  // olos kristalai ant kai kurių sienų
  M.crystalParts = function () {
    const cm = mat(0x7fe0ff, { emissive: 0x2aa0ff, ei: 0.9, flat: true, rough: 0.2, transparent: true, opacity: 0.9 });
    return [
      { g: geo('cry1', () => new THREE.OctahedronGeometry(0.12, 0)), m: cm, pos: [0.25, 0.95, 0.3], rot: [0.3, 0, 0.4], scale: [0.8, 2.4, 0.8], shadow: false, color: (i) => (i % 2 ? 0xc79dff : 0x7fe0ff) },
      { g: geo('cry2', () => new THREE.OctahedronGeometry(0.09, 0)), m: cm, pos: [0.35, 0.85, 0.15], rot: [-0.2, 0, 0.9], scale: [0.8, 2.2, 0.8], shadow: false, color: (i) => (i % 2 ? 0xc79dff : 0x7fe0ff) },
      { g: geo('cry3', () => new THREE.OctahedronGeometry(0.07, 0)), m: cm, pos: [0.15, 0.85, 0.4], rot: [0.6, 0, -0.2], scale: [0.8, 2, 0.8], shadow: false, color: (i) => (i % 2 ? 0xc79dff : 0x7fe0ff) },
    ];
  };

  // ----- Smulkmenos ant žemės -----
  M.groundParts = function (th) {
    if (th.walls === 'cave') {
      return {
        a: [{ g: geo('gpeb', () => jitter(new THREE.DodecahedronGeometry(0.07, 0), 0.03, 1)), m: mat(0x3a3f52, { flat: true }), shadow: false }],
        b: [{ g: geo('gmush', () => new THREE.CylinderGeometry(0.015, 0.02, 0.08, 5)), m: mat(0xd8d0c0), pos: [0, 0.04, 0], shadow: false },
          { g: geo('gmushcap', () => new THREE.SphereGeometry(0.05, 8, 4, 0, Math.PI * 2, 0, Math.PI / 2)), m: mat(0x7dff9a, { emissive: 0x2aff6a, ei: 0.7 }), pos: [0, 0.08, 0], shadow: false }],
      };
    }
    return {
      a: [{ g: geo('gbump', () => jitter(new THREE.SphereGeometry(0.12, 7, 4), 0.04, 2)), m: mat(0xffffff, { flat: true, rough: 1 }), scale: [1, 0.35, 1], shadow: false }],
      b: [{ g: geo('gpeb2', () => jitter(new THREE.DodecahedronGeometry(0.05, 0), 0.02, 3)), m: mat(0x6b7280, { flat: true }), shadow: false }],
    };
  };
  M.iceCrackParts = function () {
    const m = mat(0xffffff, { basic: true, transparent: true, opacity: 0.35, depthWrite: false });
    return [
      { g: geo('icrack1', () => new THREE.PlaneGeometry(0.5, 0.02)), m, pos: [-0.05, 0.002, 0], rot: [-Math.PI / 2, 0, 0.5], shadow: false },
      { g: geo('icrack2', () => new THREE.PlaneGeometry(0.3, 0.015)), m, pos: [0.15, 0.002, 0.1], rot: [-Math.PI / 2, 0, -0.6], shadow: false },
      { g: geo('ibubble', () => new THREE.CircleGeometry(0.03, 8)), m, pos: [-0.2, 0.002, 0.2], rot: [-Math.PI / 2, 0, 0], shadow: false },
    ];
  };

  // ----- Dekoracijos už zonos ribų -----
  M.decoSets = function (th) {
    const sets = {};
    if (th.deco === 'trees') {
      sets.lamp = [
        { g: geo('dlpost', () => new THREE.CylinderGeometry(0.04, 0.06, 1.4, 8)), m: mat(0x2b2b2b, { metal: 0.6, rough: 0.4 }), pos: [0, 0.7, 0] },
        { g: geo('dlbox', () => new THREE.BoxGeometry(0.18, 0.22, 0.18)), m: mat(0xffd27a, { emissive: 0xffa531, ei: 1.2 }), pos: [0, 1.5, 0], shadow: false },
        { g: geo('dlroof', () => new THREE.ConeGeometry(0.16, 0.12, 4)), m: mat(0x2b2b2b, { metal: 0.6 }), pos: [0, 1.67, 0], rot: [0, Math.PI / 4, 0] },
        { g: geo('dlsnow', () => new THREE.SphereGeometry(0.1, 6, 4)), m: mat(0xffffff), pos: [0, 1.72, 0], scale: [1, 0.4, 1] },
      ];
      const giftCols = [0xd62828, 0x2e8b3e, 0x3a7bd5, 0xf0c040, 0xc77dff];
      sets.gift = [
        { g: geo('dgift', () => new THREE.BoxGeometry(0.4, 0.3, 0.4)), m: mat(0xffffff, { rough: 0.6 }), pos: [0, 0.15, 0], color: (i) => giftCols[i % giftCols.length] },
        { g: geo('dribbon1', () => new THREE.BoxGeometry(0.42, 0.31, 0.07)), m: mat(0xf4e3a1, { metal: 0.3 }), pos: [0, 0.15, 0] },
        { g: geo('dribbon2', () => new THREE.BoxGeometry(0.07, 0.31, 0.42)), m: mat(0xf4e3a1, { metal: 0.3 }), pos: [0, 0.15, 0] },
        { g: geo('dbow', () => new THREE.TorusGeometry(0.06, 0.02, 6, 10)), m: mat(0xf4e3a1, { metal: 0.3 }), pos: [0, 0.34, 0] },
      ];
      sets.cane = [
        { g: geo('dcane', () => new THREE.CylinderGeometry(0.04, 0.04, 0.9, 8)), m: mat(0xffffff), pos: [0, 0.45, 0] },
        { g: geo('dcanetop', () => new THREE.TorusGeometry(0.12, 0.04, 8, 12, Math.PI)), m: mat(0xffffff), pos: [0.12, 0.9, 0] },
        ...[0.15, 0.35, 0.55, 0.75].map((y) => ({ g: geo('dcanestripe', () => new THREE.CylinderGeometry(0.042, 0.042, 0.06, 8)), m: mat(0xd62828), pos: [0, y, 0], rot: [0, 0, 0.3], shadow: false })),
      ];
      sets.snowman = [
        { g: geo('dsm1', () => new THREE.SphereGeometry(0.3, 12, 10)), m: mat(0xffffff, { rough: 1 }), pos: [0, 0.25, 0] },
        { g: geo('dsm2', () => new THREE.SphereGeometry(0.22, 12, 10)), m: mat(0xffffff, { rough: 1 }), pos: [0, 0.65, 0] },
        { g: geo('dsm3', () => new THREE.SphereGeometry(0.16, 12, 10)), m: mat(0xffffff, { rough: 1 }), pos: [0, 0.97, 0] },
        { g: geo('dsmnose', () => new THREE.ConeGeometry(0.03, 0.14, 6)), m: mat(0xff8a2a), pos: [0, 0.97, 0.2], rot: [Math.PI / 2, 0, 0] },
        { g: geo('dsmhat', () => new THREE.CylinderGeometry(0.1, 0.1, 0.16, 10)), m: mat(0x1a1a1a), pos: [0, 1.17, 0] },
        { g: geo('dsmbrim', () => new THREE.CylinderGeometry(0.16, 0.16, 0.02, 12)), m: mat(0x1a1a1a), pos: [0, 1.1, 0] },
        { g: geo('dsmscarf', () => new THREE.TorusGeometry(0.15, 0.04, 6, 14)), m: mat(0xd62828), pos: [0, 0.83, 0], rot: [Math.PI / 2, 0, 0] },
      ];
      if (th.magic) {
        sets.mushroom = [
          { g: geo('dmstem', () => new THREE.CylinderGeometry(0.05, 0.07, 0.25, 8)), m: mat(0xe8e0d0), pos: [0, 0.12, 0] },
          { g: geo('dmcap', () => new THREE.SphereGeometry(0.17, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2)), m: mat(0xb98cff, { emissive: 0x7a3dff, ei: 0.8 }), pos: [0, 0.24, 0], shadow: false },
        ];
        sets.log = [
          { g: geo('dlog', () => jitter(new THREE.CylinderGeometry(0.15, 0.17, 1.4, 9), 0.03, 4)), m: mat(0x5a3a22, { flat: true }), pos: [0, 0.12, 0], rot: [0, 0, Math.PI / 2] },
          { g: geo('dlogsnow', () => jitter(new THREE.BoxGeometry(1.3, 0.08, 0.22), 0.04, 5)), m: mat(0xffffff), pos: [0, 0.28, 0] },
        ];
      }
    } else if (th.deco === 'water') {
      sets.floe = [
        { g: geo('dfloe', () => jitter(new THREE.CylinderGeometry(0.6, 0.7, 0.15, 8), 0.12, 1)), m: mat(0xe8f4ff, { flat: true }), pos: [0, -0.18, 0] },
      ];
      sets.berg = [
        { g: geo('dberg', () => jitter(new THREE.IcosahedronGeometry(0.6, 1), 0.25, 2)), m: mat(0xdff2ff, { flat: true, rough: 0.4 }), pos: [0, 0.1, 0], scale: [1, 1.4, 1] },
        { g: geo('dbergtop', () => jitter(new THREE.ConeGeometry(0.35, 0.7, 6), 0.12, 3)), m: mat(0xffffff, { flat: true }), pos: [0.1, 0.85, 0] },
      ];
    } else if (th.deco === 'rocks') {
      sets.stalag = [
        { g: geo('dstalag', () => jitter(new THREE.ConeGeometry(0.35, 1.6, 6, 2), 0.1, 4)), m: mat(0x1c1f30, { flat: true }), pos: [0, 0.6, 0] },
      ];
      sets.crystal = [
        { g: geo('dcry', () => new THREE.OctahedronGeometry(0.2, 0)), m: mat(0xffffff, { emissive: 0x3a7bd5, ei: 0.9, flat: true }), pos: [0, 0.35, 0], scale: [0.8, 2.6, 0.8], color: (i) => (i % 3 ? 0x8fd8ff : 0xc79dff), shadow: false },
        { g: geo('dcry2', () => new THREE.OctahedronGeometry(0.14, 0)), m: mat(0xffffff, { emissive: 0x3a7bd5, ei: 0.9, flat: true }), pos: [0.2, 0.2, 0.1], rot: [0, 0, -0.6], scale: [0.8, 2.4, 0.8], color: (i) => (i % 3 ? 0x8fd8ff : 0xc79dff), shadow: false },
        { g: geo('dcry3', () => new THREE.OctahedronGeometry(0.12, 0)), m: mat(0xffffff, { emissive: 0x3a7bd5, ei: 0.9, flat: true }), pos: [-0.18, 0.18, -0.05], rot: [0.3, 0, 0.6], scale: [0.8, 2.2, 0.8], color: (i) => (i % 3 ? 0x8fd8ff : 0xc79dff), shadow: false },
      ];
      // laiškų krūvelė (istorijos detalė)
      sets.letters = [
        ...[0, 1, 2, 3, 4, 5].map((k) => ({
          g: geo('dletter', () => new THREE.BoxGeometry(0.22, 0.015, 0.15)), m: mat(0xf2ead8, { rough: 1 }),
          pos: [Math.sin(k * 2.1) * 0.12, 0.01 + k * 0.016, Math.cos(k * 1.7) * 0.1], rot: [0, k * 0.7, 0],
        })),
        { g: geo('dseal', () => new THREE.CylinderGeometry(0.025, 0.025, 0.01, 8)), m: mat(0xb02020), pos: [0.03, 0.11, 0], shadow: false },
      ];
    }
    return sets;
  };
})();
