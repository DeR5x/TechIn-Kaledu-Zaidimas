/*
 * PAVOGTA ŽVAIGŽDĖ – 3D KINO SCENOS
 *
 * Atskira 3D scena pradžios meniu, įžangai ir pabaigai:
 *   – Kalėdų Senelio dirbtuvės su stogu, langais, kaminu ir dūmais,
 *     girlianda, varvekliais, rogėmis ir žibintais;
 *   – kelrodės žvaigždės bokštas, žvaigždėtas dangus, mėnulis, šiaurės pašvaistė;
 *   – tolumoje Ledinis kalnas su mažu šviečiančiu langeliu (istorijos dalis).
 *
 * Scenos režimai (game.js kviečia renderCinematic(game, mode, page)):
 *   'title' – meniu fone: šukės sukasi ten, kur buvo žvaigždė
 *   'intro' – įžangos dialogo puslapiai: žvaigždė užgęsta ir sudūžta į 12 šukių,
 *             atsiranda žali pėdsakai, raštelis ant durų, elfas
 *   'win'   – šukės sugrįžta, žvaigždė užsidega, Senelis su laišku,
 *             spindulys pasiekia Ledinio kalno langelį, fejerverkai
 *   'lose'  – šukės guli sniege, tik langelis kalne vis dar šviečia
 */
(function () {
  'use strict';
  const R3 = G.render3d;
  if (!R3 || !R3.ok || !G.models3d) return;
  const M = G.models3d, H = M.H;
  const renderer = R3.renderer;

  let built = false;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(50, 640 / 448, 0.1, 400);
  const camPos = new THREE.Vector3(), camLook = new THREE.Vector3();
  const goalPos = new THREE.Vector3(), goalLook = new THREE.Vector3();
  let lastMode = null, lastPage = -1, modeT = 0, pageT = 0, lastNow = performance.now();

  // svarbios vietos
  const STAR = new THREE.Vector3(-4.2, 8.9, -2.2);
  const WINDOW = new THREE.Vector3(22, 19.3, -56.9);
  const DOOR = new THREE.Vector3(0, 0, 1.85);

  // objektai, kuriuos animuojame
  const O = {};

  function build() {
    built = true;
    scene.background = new THREE.Color(0x070c22);
    scene.fog = new THREE.FogExp2(0x0b1430, 0.011);

    // ---------- Šviesos ----------
    const hemi = new THREE.HemisphereLight(0x8fa8ff, 0x2a3550, 0.45);
    const moon = new THREE.DirectionalLight(0xbfd0ff, 0.55);
    moon.position.set(-30, 40, 25);
    moon.castShadow = true;
    moon.shadow.mapSize.set(R3.MOBILE ? 1024 : 2048, R3.MOBILE ? 1024 : 2048);
    Object.assign(moon.shadow.camera, { left: -16, right: 16, top: 16, bottom: -16, near: 5, far: 110 });
    moon.shadow.bias = -0.0006;
    scene.add(hemi, moon, moon.target);
    O.moonLight = moon;
    R3.onQuality = (q) => { moon.castShadow = q === 'high'; };
    if (R3.getQuality && R3.getQuality() === 'low') moon.castShadow = false;
    O.starLight = new THREE.PointLight(0xffd76a, 2.2, 32, 1.4);
    O.starLight.position.copy(STAR);
    scene.add(O.starLight);
    const doorLight = new THREE.PointLight(0xffb45a, 1.2, 9, 1.6);
    doorLight.position.set(0, 2.2, 3.4);
    scene.add(doorLight);

    // ---------- Dangus ----------
    const starCount = 1400;
    const sp = new Float32Array(starCount * 3);
    const rnd = H.rng(4242);
    for (let i = 0; i < starCount; i++) {
      const a = rnd() * Math.PI * 2, e = 0.05 + rnd() * 1.4;
      sp[i * 3] = Math.cos(a) * Math.cos(e) * 150;
      sp[i * 3 + 1] = Math.sin(e) * 150;
      sp[i * 3 + 2] = Math.sin(a) * Math.cos(e) * 150;
    }
    const sg = new THREE.BufferGeometry();
    sg.setAttribute('position', new THREE.BufferAttribute(sp, 3));
    O.sky = new THREE.Points(sg, new THREE.PointsMaterial({ color: 0xffffff, size: 1.7, sizeAttenuation: false, fog: false, transparent: true, opacity: 0.9 }));
    scene.add(O.sky);

    const moonMesh = new THREE.Mesh(new THREE.SphereGeometry(3.2, 24, 16), new THREE.MeshBasicMaterial({ color: 0xf4f1e4, fog: false }));
    moonMesh.position.set(-55, 48, -110);
    const moonGlow = H.glow(0xcfe0ff, 22, 0.35);
    moonGlow.material.fog = false;
    moonGlow.position.copy(moonMesh.position);
    scene.add(moonMesh, moonGlow);

    // šiaurės pašvaistė – banguojančios juostos
    const auroraTex = H.canvasTex(64, 128, (x, w, h) => {
      const g = x.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, 'rgba(120,80,255,0)');
      g.addColorStop(0.35, 'rgba(140,90,255,0.35)');
      g.addColorStop(0.7, 'rgba(60,255,170,0.7)');
      g.addColorStop(1, 'rgba(60,255,170,0)');
      x.fillStyle = g; x.fillRect(0, 0, w, h);
      for (let i = 0; i < 18; i++) {
        x.fillStyle = `rgba(255,255,255,${0.04 + (i % 3) * 0.03})`;
        x.fillRect(i * 3.6, 0, 1.5, h);
      }
    });
    O.aurora = [];
    [[-10, 30, -75, 110, 0], [25, 34, -85, 90, 1.7], [-35, 26, -65, 70, 3.1]].forEach(([x, y, z, w, ph]) => {
      const g = new THREE.PlaneGeometry(w, 16, 70, 1);
      const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({
        map: auroraTex, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false,
      }));
      m.position.set(x, y, z);
      m.rotation.x = -0.25;
      m.userData = { base: Float32Array.from(g.attributes.position.array), ph };
      scene.add(m);
      O.aurora.push(m);
    });

    // ---------- Žemė ----------
    const gg = new THREE.PlaneGeometry(320, 320, 90, 90);
    const gp = gg.attributes.position;
    for (let i = 0; i < gp.count; i++) {
      const x = gp.getX(i), y = gp.getY(i);
      const d = Math.sqrt(x * x + y * y);
      const hill = d < 14 ? 0 : (Math.sin(x * 0.08) * Math.cos(y * 0.07) * 1.6 + Math.sin(x * 0.21 + y * 0.13) * 0.5) * Math.min(1, (d - 14) / 14);
      gp.setZ(i, hill);
    }
    gg.computeVertexNormals();
    const ground = new THREE.Mesh(gg, new THREE.MeshStandardMaterial({ color: 0xe8eef8, roughness: 1 }));
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    scene.add(ground);

    // ---------- Kalnai (tarp jų – Ledinis kalnas) ----------
    const mtnM = H.mat(0x3a4a6e, { flat: true, rough: 1 }), snowM = H.mat(0xf2f6ff, { flat: true, rough: 1 });
    [[-60, -80, 22, 30], [-25, -95, 26, 38], [55, -90, 24, 34], [85, -70, 20, 26], [22, -62, 18, 26]].forEach(([x, z, r, h], i) => {
      const m = new THREE.Mesh(H.jitter(new THREE.ConeGeometry(r, h, 9, 4), 2.2, i * 7), mtnM);
      m.position.set(x, h / 2 - 1, z);
      const cap = new THREE.Mesh(H.jitter(new THREE.ConeGeometry(r * 0.42, h * 0.42, 9, 2), 1.0, i * 7 + 1), snowM);
      cap.position.set(x, h - 1 - h * 0.21 + 0.3, z);
      scene.add(m, cap);
    });
    // trobelė ant Ledinio kalno su žiburiu lange
    const hut = new THREE.Group();
    const hutBox = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.2, 1.4), H.mat(0x4a3424, { flat: true }));
    hutBox.position.y = 0.6;
    const hutRoof = new THREE.Mesh(new THREE.ConeGeometry(1.35, 0.9, 4), H.mat(0xf2f6ff, { flat: true }));
    hutRoof.position.y = 1.6;
    hutRoof.rotation.y = Math.PI / 4;
    const win = new THREE.Mesh(new THREE.PlaneGeometry(0.45, 0.4), new THREE.MeshBasicMaterial({ color: 0xffc35a }));
    win.position.set(0, 0.65, 0.71);
    hut.add(hutBox, hutRoof, win);
    hut.position.set(WINDOW.x, WINDOW.y - 0.65, WINDOW.z - 0.71);
    scene.add(hut);
    O.windowGlow = H.glow(0xffb84a, 5, 0.7);
    O.windowGlow.material.fog = false;
    O.windowGlow.position.copy(WINDOW);
    scene.add(O.windowGlow);

    // ---------- Eglės ----------
    const trees = [];
    for (let i = 0; i < 150; i++) {
      const a = rnd() * Math.PI * 2, d = 9 + rnd() * 45;
      const x = Math.cos(a) * d, z = Math.sin(a) * d - 6;
      if (z > 4 && Math.abs(x) < 14) continue;          // neuždengti kameros
      trees.push({ x, y: 0, z, ry: rnd() * 6, s: 1.6 + rnd() * 1.6 });
    }
    if (M.hasAssets && M.hasAssets()) {
      // tikros eglės (Quaternius) su sniegu; arčiausios – su žaisliukais ir žvaigžde
      const kinds = ['pine1', 'pine2', 'pine4', 'pine5'];
      const groups = kinds.map(() => []);
      trees.forEach((t, i) => groups[i % 4].push({ ...t, s: t.s / 1.55 }));
      kinds.forEach((k, i) => M.instanced(M.asset(k, { height: 2.3, snow: 0.85, leafTint: 0x8fae86 }), groups[i], scene));
      const near = trees.filter((t) => Math.hypot(t.x, t.z + 6) < 22).map((t) => ({ ...t, s: t.s / 1.55 * 1.5 }));
      M.instanced(M.treeParts({ ornaments: true }).filter((p) => p.shadow === false || (p.m.emissive && p.m.emissive.getHex())), near, scene);
    } else {
      M.instanced(M.treeParts({ tree: 0x1f6b3a, snow: true, ornaments: true }), trees, scene);
    }

    // ---------- Dirbtuvės ----------
    scene.add(buildWorkshop());

    // ---------- Žvaigždės bokštas ----------
    const tower = new THREE.Group();
    const pole = H.mesh(new THREE.CylinderGeometry(0.18, 0.32, 8, 10), H.mat(0x6b4424));
    pole.position.y = 4;
    const base = H.mesh(H.jitter(new THREE.CylinderGeometry(0.9, 1.1, 0.6, 9), 0.08, 3), H.mat(0x8c93a6, { flat: true }));
    base.position.y = 0.3;
    const top = H.mesh(new THREE.CylinderGeometry(0.75, 0.6, 0.18, 12), H.mat(0x6b4424));
    top.position.y = 8;
    tower.add(pole, base, top);
    for (let i = 0; i < 24; i++) { // spiralinė girlianda ant stulpo
      const a = i * 0.9, y = 0.8 + i * 0.3;
      const b = new THREE.Mesh(H.geo('cbulb', () => new THREE.SphereGeometry(0.07, 6, 6)), new THREE.MeshBasicMaterial({ color: [0xff4a4a, 0xffd24a, 0x4ad2ff, 0x7dff6a][i % 4] }));
      b.position.set(Math.cos(a) * 0.3, y, Math.sin(a) * 0.3);
      tower.add(b);
    }
    tower.position.set(STAR.x, 0, STAR.z);
    scene.add(tower);

    O.starMat = new THREE.MeshStandardMaterial({ color: 0xffe066, emissive: 0xffb300, emissiveIntensity: 1.2, roughness: 0.3, metalness: 0.3 });
    O.star = new THREE.Mesh(new THREE.ExtrudeGeometry(H.starShape(1.15, 0.48), { depth: 0.28, bevelEnabled: true, bevelThickness: 0.08, bevelSize: 0.06, bevelSegments: 2 }), O.starMat);
    O.star.geometry.center();
    O.star.position.copy(STAR);
    O.starGlow = H.glow(0xffe27a, 9, 0.85);
    O.starGlow.position.copy(STAR);
    scene.add(O.star, O.starGlow);
    // spinduliai
    O.rays = new THREE.Group();
    for (let i = 0; i < 10; i++) {
      const r = new THREE.Mesh(new THREE.PlaneGeometry(0.12, 7), new THREE.MeshBasicMaterial({
        color: 0xfff0b0, transparent: true, opacity: 0.25, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
      }));
      r.rotation.z = i / 10 * Math.PI;
      O.rays.add(r);
    }
    O.rays.position.copy(STAR);
    scene.add(O.rays);

    // 12 šukių
    O.shards = [];
    const shardM = new THREE.MeshStandardMaterial({ color: 0xffd84a, emissive: 0xffb300, emissiveIntensity: 1, flatShading: true, roughness: 0.2 });
    for (let i = 0; i < 12; i++) {
      const g = new THREE.Group();
      const c = H.mesh(H.geo('cshard', () => new THREE.OctahedronGeometry(0.28, 0)), shardM);
      c.scale.y = 1.6;
      const gl = H.glow(0xffe27a, 1.6, 0.8);
      g.add(c, gl);
      const a = i / 12 * Math.PI * 2;
      g.userData = {
        dir: new THREE.Vector3(Math.cos(a) * (0.6 + rnd()), 0.3 + rnd() * 0.9, Math.sin(a) * (0.6 + rnd())).normalize(),
        far: new THREE.Vector3(Math.cos(a) * 35, 4 + rnd() * 14, Math.sin(a) * 35 - 10),
        ground: new THREE.Vector3(STAR.x + Math.cos(a) * (1.4 + rnd() * 2), 0.18, STAR.z + Math.sin(a) * (1.4 + rnd() * 2)),
        spin: rnd() * 6, glow: gl, crystal: c,
      };
      scene.add(g);
      O.shards.push(g);
    }
    O.shardMat = shardM;

    // spindulys iki Ledinio kalno
    const dir = WINDOW.clone().sub(STAR);
    const len = dir.length();
    O.beam = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 1.4, len, 16, 1, true), new THREE.MeshBasicMaterial({
      color: 0xfff0b0, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false,
    }));
    O.beam.position.copy(STAR).add(dir.clone().multiplyScalar(0.5));
    O.beam.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());
    scene.add(O.beam);

    // ---------- Veikėjai ----------
    O.elf = M.elf();
    O.elf.scale.setScalar(1.25);
    O.santa = M.santa();
    O.santa.scale.setScalar(1.2);
    O.letter = H.mesh(new THREE.BoxGeometry(0.22, 0.15, 0.02), H.mat(0xf2ead8));
    O.letter.position.set(0, -0.36, 0.08);
    O.santa.userData.arms[0].add(O.letter);
    O.shadowFig = M.shadow();
    O.shadowFig.scale.setScalar(1.3);
    scene.add(O.elf, O.santa, O.shadowFig);

    // žali pėdsakai nuo durų link kalnų
    O.prints = [];
    for (let i = 0; i < 16; i++) {
      const f = M.footprints();
      const t = i / 15;
      f.position.set(1 + t * 13, 0.01, 3 - t * 16 + Math.sin(t * 6) * 1.2);
      f.rotation.y = -0.7 + Math.sin(t * 6) * 0.3;
      f.scale.setScalar(1.2);
      scene.add(f);
      O.prints.push(f);
    }

    // sniegas
    const SN = 900;
    const snp = new Float32Array(SN * 3);
    for (let i = 0; i < SN; i++) { snp[i * 3] = rnd() * 60 - 30; snp[i * 3 + 1] = rnd() * 20; snp[i * 3 + 2] = rnd() * 50 - 30; }
    const sng = new THREE.BufferGeometry();
    sng.setAttribute('position', new THREE.BufferAttribute(snp, 3));
    O.snow = new THREE.Points(sng, new THREE.PointsMaterial({ color: 0xffffff, size: 0.09, transparent: true, opacity: 0.85, depthWrite: false }));
    scene.add(O.snow);

    // fejerverkai
    O.fireworks = [];
    for (let k = 0; k < 4; k++) {
      const n = 70;
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
      const p = new THREE.Points(g, new THREE.PointsMaterial({ color: 0xffffff, size: 0.35, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
      p.userData = { vel: [], t: 99, origin: new THREE.Vector3() };
      for (let i = 0; i < n; i++) p.userData.vel.push(new THREE.Vector3(rnd() * 2 - 1, rnd() * 2 - 1, rnd() * 2 - 1).normalize().multiplyScalar(3 + rnd() * 2));
      scene.add(p);
      O.fireworks.push(p);
    }
    O.fwTimer = 0;
  }

  // ---------- Dirbtuvių pastatas ----------
  function buildWorkshop() {
    const g = new THREE.Group();
    const plankTex = H.canvasTex(128, 128, (x) => {
      x.fillStyle = '#8a5530'; x.fillRect(0, 0, 128, 128);
      for (let i = 0; i < 8; i++) {
        x.fillStyle = i % 2 ? '#7d4c2a' : '#935b34'; x.fillRect(0, i * 16, 128, 15);
        x.fillStyle = '#4a2a14'; x.fillRect(0, i * 16 + 15, 128, 1);
        x.fillRect((i * 37) % 128, i * 16, 1, 15);
      }
    });
    plankTex.wrapS = plankTex.wrapT = THREE.RepeatWrapping;
    plankTex.repeat.set(2, 1.2);
    const wallM = new THREE.MeshStandardMaterial({ map: plankTex, roughness: 0.9 });
    const body = H.mesh(new THREE.BoxGeometry(5, 2.4, 3.6), wallM);
    body.position.y = 1.35;
    const found = H.mesh(H.jitter(new THREE.BoxGeometry(5.3, 0.35, 3.9, 6, 1, 4), 0.05, 2), H.mat(0x8c93a6, { flat: true }));
    found.position.y = 0.17;
    g.add(body, found);
    // stogas: du šlaitai su sniegu
    const roofM = H.mat(0x7a1f1f, { rough: 0.8 }), snowM = H.mat(0xf6f9ff, { rough: 1, flat: true });
    for (const side of [-1, 1]) {
      const slope = H.mesh(new THREE.BoxGeometry(3.45, 0.18, 4.3), roofM);
      slope.position.set(side * 1.42, 3.4, 0);
      slope.rotation.z = -side * 0.6;
      const snow = H.mesh(H.jitter(new THREE.BoxGeometry(3.2, 0.16, 4.2, 6, 1, 6), 0.06, side + 5), snowM);
      snow.position.set(side * 1.48, 3.55, 0);
      snow.rotation.z = -side * 0.6;
      g.add(slope, snow);
    }
    const gable = new THREE.Shape();
    gable.moveTo(-2.5, 0); gable.lineTo(2.5, 0); gable.lineTo(0, 1.75); gable.closePath();
    for (const z of [1.8, -1.8]) {
      const gm = H.mesh(new THREE.ShapeGeometry(gable), new THREE.MeshStandardMaterial({ map: plankTex, side: THREE.DoubleSide }));
      gm.position.set(0, 2.55, z);
      g.add(gm);
    }
    // kaminas su dūmais
    const chim = H.mesh(new THREE.BoxGeometry(0.6, 1.5, 0.6), H.mat(0x8e3b2c, { flat: true }));
    chim.position.set(1.55, 4.1, -0.7);
    const chimSnow = H.mesh(H.jitter(new THREE.BoxGeometry(0.72, 0.15, 0.72), 0.04, 9), snowM);
    chimSnow.position.set(1.55, 4.9, -0.7);
    g.add(chim, chimSnow);
    O.smoke = [];
    for (let i = 0; i < 9; i++) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: H.glowTex, color: 0x9aa0b0, transparent: true, opacity: 0.4, depthWrite: false }));
      s.userData.off = i / 9;
      g.add(s);
      O.smoke.push(s);
    }
    // durys, vainikas, rankena
    const door = H.mesh(new THREE.BoxGeometry(0.95, 1.7, 0.1), H.mat(0x4a2a14));
    door.position.set(0, 1.02, 1.83);
    const knob = H.mesh(new THREE.SphereGeometry(0.05, 8, 6), H.mat(0xf0c040, { metal: 0.7, rough: 0.3 }));
    knob.position.set(0.33, 1.0, 1.9);
    const wreath = H.mesh(new THREE.TorusGeometry(0.25, 0.08, 8, 18), H.mat(0x1f6b3a, { flat: true }));
    wreath.position.set(0, 2.15, 1.9);
    const bow = H.mesh(new THREE.SphereGeometry(0.07, 8, 6), H.mat(0xd62828));
    bow.position.set(0, 1.93, 1.95);
    g.add(door, knob, wreath, bow);
    for (let i = 0; i < 8; i++) {
      const berry = new THREE.Mesh(H.geo('cberry', () => new THREE.SphereGeometry(0.035, 6, 4)), H.mat(0xd62828));
      const a = i / 8 * Math.PI * 2;
      berry.position.set(Math.cos(a) * 0.25, 2.15 + Math.sin(a) * 0.25, 1.98);
      g.add(berry);
    }
    // raštelis ant durų (rodomas nuo įžangos 3 puslapio)
    const noteTex = H.canvasTex(128, 96, (x) => {
      x.fillStyle = '#f2ead8'; x.fillRect(0, 0, 128, 96);
      x.strokeStyle = '#8a7a5a'; x.lineWidth = 2;
      for (let i = 0; i < 5; i++) { x.beginPath(); x.moveTo(12, 18 + i * 12); x.lineTo(100 - (i % 2) * 20, 16 + i * 12 + (i % 3)); x.stroke(); }
      x.fillStyle = '#2f7a2a'; x.font = 'bold 26px serif'; x.fillText('– G.', 66, 88);
    });
    O.note = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.38), new THREE.MeshBasicMaterial({ map: noteTex }));
    O.note.position.set(-0.05, 1.35, 1.89);
    O.note.rotation.z = 0.08;
    const pin = new THREE.Mesh(new THREE.SphereGeometry(0.025, 6, 4), H.mat(0x2f7a2a));
    pin.position.set(-0.05, 1.52, 1.9);
    O.note.add(pin);
    pin.position.set(0, 0.17, 0.01);
    g.add(O.note);
    // langai su šilta šviesa
    const winM = new THREE.MeshBasicMaterial({ color: 0xffcc66 });
    const frameM = H.mat(0xf2f2f2);
    [[-1.6, 1.85, 1, 0], [1.6, 1.85, 1, 0], [-2.52, 1.6, 0, 1], [2.52, 1.6, 0, -1]].forEach(([x, z, front, side]) => {
      const w = new THREE.Mesh(H.geo('cwin', () => new THREE.PlaneGeometry(0.8, 0.7)), winM);
      const f1 = H.mesh(H.geo('cwinf1', () => new THREE.BoxGeometry(0.06, 0.78, 0.05)), frameM);
      const f2 = H.mesh(H.geo('cwinf2', () => new THREE.BoxGeometry(0.88, 0.06, 0.05)), frameM);
      const sill = H.mesh(H.geo('cwinsill', () => new THREE.BoxGeometry(0.95, 0.06, 0.18)), snowM);
      const grp = new THREE.Group();
      sill.position.set(0, -0.4, 0.05);
      grp.add(w, f1, f2, sill);
      if (front) { grp.position.set(x, 1.55, z + 0.01); }
      else { grp.position.set(x, 1.55, 0); grp.rotation.y = side * Math.PI / 2; }
      const gl = H.glow(0xffb84a, 1.8, 0.55);
      gl.position.set(0, 0, 0.3);
      grp.add(gl);
      g.add(grp);
    });
    // iškaba
    const signTex = H.canvasTex(256, 64, (x) => {
      x.fillStyle = '#5a3a22'; x.fillRect(0, 0, 256, 64);
      x.strokeStyle = '#d9b44a'; x.lineWidth = 4; x.strokeRect(4, 4, 248, 56);
      x.fillStyle = '#ffe9a8'; x.font = 'bold 34px system-ui, sans-serif'; x.textAlign = 'center'; x.fillText('DIRBTUVĖS', 128, 44);
    });
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 0.45), new THREE.MeshStandardMaterial({ map: signTex }));
    sign.position.set(0, 2.62, 1.86);
    g.add(sign);
    // girlianda ir varvekliai palei stogo kraštą
    O.bulbs = [];
    for (let i = 0; i < 16; i++) {
      const b = new THREE.Mesh(H.geo('cbulb2', () => new THREE.SphereGeometry(0.07, 6, 6)), new THREE.MeshBasicMaterial({ color: [0xff4a4a, 0xffd24a, 0x4ad2ff, 0x7dff6a][i % 4] }));
      b.position.set(-2.55 + i * 0.34, 2.5 - Math.sin(i / 15 * Math.PI) * 0.12, 2.15);
      g.add(b);
      O.bulbs.push(b);
    }
    const iceM = H.mat(0xdff6ff, { rough: 0.05, transparent: true, opacity: 0.9 });
    for (let i = 0; i < 22; i++) {
      const len = 0.15 + ((i * 7) % 5) * 0.06;
      const ic = new THREE.Mesh(H.geo('cic' + len.toFixed(2), () => new THREE.ConeGeometry(0.04, len, 5)), iceM);
      ic.rotation.x = Math.PI;
      ic.position.set(-2.6 + i * 0.25, 2.45 - len / 2, 2.2);
      g.add(ic);
    }
    // žibintai prie durų
    for (const x of [-3.4, 3.4]) {
      const post = H.mesh(new THREE.CylinderGeometry(0.05, 0.08, 2, 8), H.mat(0x2b2b2b, { metal: 0.6, rough: 0.4 }));
      post.position.set(x, 1, 3.3);
      const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.3, 0.24), new THREE.MeshBasicMaterial({ color: 0xffd27a }));
      lamp.position.set(x, 2.1, 3.3);
      const cap = H.mesh(new THREE.ConeGeometry(0.22, 0.16, 4), H.mat(0x2b2b2b));
      cap.position.set(x, 2.33, 3.3);
      cap.rotation.y = Math.PI / 4;
      const gl = H.glow(0xffc27a, 2.4, 0.7);
      gl.position.set(x, 2.1, 3.3);
      g.add(post, lamp, cap, gl);
    }
    // rogės su dovanomis
    g.add(buildSleigh());
    return g;
  }

  function buildSleigh() {
    const s = new THREE.Group();
    const gold = H.mat(0xf0c040, { metal: 0.7, rough: 0.3 });
    for (const z of [-0.45, 0.45]) {
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-1.1, 0.12, z), new THREE.Vector3(0.9, 0.08, z), new THREE.Vector3(1.35, 0.3, z), new THREE.Vector3(1.3, 0.65, z), new THREE.Vector3(1.05, 0.7, z),
      ]);
      s.add(H.mesh(new THREE.TubeGeometry(curve, 30, 0.045, 8, false), gold));
      for (const x of [-0.7, 0.5]) {
        const strut = H.mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.35, 6), gold);
        strut.position.set(x, 0.28, z);
        s.add(strut);
      }
    }
    const side = new THREE.Shape();
    side.moveTo(-1.0, 0); side.lineTo(0.8, 0); side.quadraticCurveTo(1.2, 0.1, 1.15, 0.6);
    side.quadraticCurveTo(0.9, 0.5, 0.6, 0.45); side.lineTo(-0.5, 0.45); side.quadraticCurveTo(-0.9, 1.1, -1.2, 0.9);
    side.quadraticCurveTo(-1.1, 0.4, -1.0, 0);
    const body = H.mesh(new THREE.ExtrudeGeometry(side, { depth: 0.9, bevelEnabled: true, bevelThickness: 0.04, bevelSize: 0.04, bevelSegments: 2 }), H.mat(0xb3202a, { rough: 0.5 }));
    body.position.set(0, 0.45, -0.45);
    const seat = H.mesh(new THREE.BoxGeometry(0.7, 0.15, 0.8), H.mat(0x5a1018));
    seat.position.set(-0.55, 0.95, 0);
    s.add(body, seat);
    const cols = [0x2e8b3e, 0x3a7bd5, 0xf0c040, 0xc77dff];
    [[0.2, 1.05, 0.1, 0.4], [0.45, 1.0, -0.2, 0.3], [0.0, 1.0, -0.25, 0.32], [0.25, 1.35, -0.05, 0.25]].forEach(([x, y, z, sz], i) => {
      const box = H.mesh(new THREE.BoxGeometry(sz, sz, sz), H.mat(cols[i]));
      box.position.set(x, y, z);
      box.rotation.y = i * 0.5;
      const rib = H.mesh(new THREE.BoxGeometry(sz + 0.02, sz + 0.02, 0.05), H.mat(0xf4e3a1));
      rib.position.copy(box.position);
      rib.rotation.y = box.rotation.y;
      s.add(box, rib);
    });
    s.position.set(4.3, 0, 0.6);
    s.rotation.y = -0.5;
    return s;
  }

  // ---------- Kameros taškai ----------
  function cameraGoal(mode, page, t) {
    if (mode === 'title') {
      const a = -0.5 + Math.sin(t * 0.05) * 0.45;
      goalPos.set(Math.sin(a) * 15, 3.2 + Math.sin(t * 0.1) * 0.5, Math.cos(a) * 15);
      goalLook.set(-1.2, 3.4, -1);
      return;
    }
    const P = {
      intro: [
        [[4, 4.5, 13], [STAR.x, 6.8, STAR.z]],
        [[0.5, 7.5, 7.5], [7, -2.5, -6]],
        [[0.4, 1.9, 4.6], [0, 0.6, 1.8]],
        [[1.6, 1.9, 6.4], [0.3, -0.2, 2.6]],
      ],
      win: [
        [[4, 4.5, 13], [STAR.x, 7.2, STAR.z]],
        [[2.4, 2.6, 7.6], [0.2, -0.5, 2.6]],
        [[1.6, 2.4, 6.6], [0, -0.3, 2.6]],
        [[4.6, 2.5, 8.6], [2.6, -0.4, 2.0]],
        [[-3, 7, 17], [12, 11, -40]],
        [[-1, 8, 16], [10, 12, -40]],
      ],
      lose: [
        [[1.5, 3.2, 6.5], [STAR.x, 0.4, STAR.z]],
        [[-2, 5, 14], [18, 14, -50]],
      ],
    }[mode];
    const k = P[Math.min(page, P.length - 1)];
    goalPos.set(...k[0]);
    goalLook.set(...k[1]);
    goalPos.x += Math.sin(t * 0.3) * 0.25;
    goalPos.y += Math.sin(t * 0.23) * 0.12;
  }

  // ---------- Kadras ----------
  R3.renderCinematic = function (game, mode, page) {
    if (!built) build();
    const now = performance.now();
    const dt = Math.min(0.05, (now - lastNow) / 1000);
    lastNow = now;
    const t = game.time;
    let snap = false;
    if (mode !== lastMode) { lastMode = mode; lastPage = -1; modeT = 0; snap = true; }
    if (page !== lastPage) { lastPage = page; pageT = 0; }
    modeT += dt; pageT += dt;
    const p = page;

    // --- žvaigždė ir šukės ---
    let starOn = 0;               // 0..1 kiek žvaigždė šviečia
    O.shards.forEach((s) => { s.visible = false; });
    if (mode === 'title') {
      O.shards.forEach((s, i) => {
        s.visible = true;
        const a = i / 12 * Math.PI * 2 + t * 0.35;
        s.position.set(STAR.x + Math.cos(a) * 1.5, STAR.y + Math.sin(t * 1.3 + i) * 0.25, STAR.z + Math.sin(a) * 1.5);
      });
    } else if (mode === 'intro') {
      if (p === 0) {
        if (pageT < 1.6) starOn = 1;
        else if (pageT < 2.4) starOn = Math.random() < 0.5 ? 0.15 : 0.9;   // mirga
        else {
          const k = pageT - 2.4;
          O.shards.forEach((s) => {
            const u = s.userData;
            s.visible = k < 3;
            s.position.copy(STAR).addScaledVector(u.dir, k * 9).add(new THREE.Vector3(0, -2.5 * k * k, 0));
            s.scale.setScalar(Math.max(0.01, 1 - k / 3));
          });
          if (k < 0.3 && !O.boomPlayed) { O.boomPlayed = true; G.audio.noise(0.7, { freq: 900, vol: 0.35 }); G.audio.tone(1400, 0.6, { slideTo: 200, vol: 0.12 }); }
        }
      }
    } else if (mode === 'win') {
      if (p === 0) {
        const k = Math.min(1, pageT / 2.4);
        const e = 1 - Math.pow(1 - k, 3);
        O.shards.forEach((s) => {
          const u = s.userData;
          s.visible = k < 1;
          s.position.lerpVectors(u.far, STAR, e);
        });
        starOn = k < 1 ? 0 : Math.min(1, (pageT - 2.4) * 3);
        if (k >= 1 && !O.flashPlayed) { O.flashPlayed = true; G.audio.sfx.win(); }
      } else starOn = 1;
    } else if (mode === 'lose') {
      O.shards.forEach((s) => {
        s.visible = true;
        s.position.copy(s.userData.ground);
        s.scale.setScalar(0.8);
      });
    }
    if (mode !== 'intro' || p > 0) O.boomPlayed = mode === 'intro';
    if (mode !== 'win') O.flashPlayed = false;
    O.shardMat.emissiveIntensity = mode === 'lose' ? 0.25 : 1;
    O.shards.forEach((s, i) => {
      s.userData.crystal.rotation.y = t * 2 + s.userData.spin;
      s.userData.glow.material.opacity = mode === 'lose' ? 0.25 : 0.8;
      if (mode !== 'intro') s.scale.setScalar(mode === 'lose' ? 0.8 : 1);
      void i;
    });
    O.star.visible = starOn > 0.05;
    O.starMat.emissiveIntensity = 0.4 + starOn * 1.2;
    O.star.rotation.y = Math.sin(t * 0.8) * 0.4;
    O.starGlow.material.opacity = starOn * (0.75 + 0.1 * Math.sin(t * 3));
    O.starGlow.scale.setScalar(9 + (mode === 'win' && p === 0 ? Math.max(0, 1 - (pageT - 2.4)) * 14 : 0));
    O.rays.visible = starOn > 0.5;
    O.rays.rotation.z = t * 0.15;
    O.rays.children.forEach((r, i) => { r.material.opacity = 0.18 + 0.1 * Math.sin(t * 2 + i); });
    O.starLight.intensity = 0.2 + starOn * 2;

    // --- spindulys ir langelis kalne ---
    const beamOn = mode === 'win' && p >= 4 ? Math.min(1, (p > 4 ? 1 : pageT / 2)) : 0;
    O.beam.material.opacity = beamOn * (0.22 + 0.05 * Math.sin(t * 3));
    O.windowGlow.material.opacity = (mode === 'lose' ? 0.95 : 0.6) + 0.2 * Math.sin(t * 2.3) + beamOn * 0.3;
    O.windowGlow.scale.setScalar(5 + beamOn * 6);

    // --- pėdsakai, raštelis ---
    const printsShown = mode === 'intro' ? (p === 1 ? Math.floor(pageT * 6) : p > 1 ? 99 : 0) : (mode === 'win' || mode === 'lose' ? 99 : 0);
    O.prints.forEach((f, i) => { f.visible = i < printsShown; });
    O.note.visible = (mode === 'intro' && p >= 2) || mode === 'lose';

    // --- veikėjai ---
    const elfOn = (mode === 'intro' && p >= 3) || mode === 'win' || mode === 'lose' || mode === 'title';
    O.elf.visible = elfOn;
    if (mode === 'title') { O.elf.position.set(2.2, 0, 3.6); O.elf.rotation.y = -2.4; }
    else if (mode === 'lose') { O.elf.position.set(STAR.x + 1.5, 0, STAR.z + 2.2); O.elf.rotation.y = -2.6; }
    else { O.elf.position.set(0.8, 0, 3.0); O.elf.rotation.y = mode === 'intro' ? 0.4 + Math.sin(pageT * 0.8) * 0.3 : -0.2; }
    M.animateElf(O.elf, { time: t, moving: false, sliding: false, phase: 0, lantern: mode !== 'win' });
    const santaOn = mode === 'win' && p >= 1;
    O.santa.visible = santaOn;
    O.santa.position.set(-0.7, 0, 2.7);
    O.santa.rotation.y = 0.5;
    M.animateSanta(O.santa, t, false);
    O.santa.userData.arms[0].rotation.set(-1.1, 0, -0.3);   // tiesia laišką
    const figOn = mode === 'win' && p >= 3;
    O.shadowFig.visible = figOn;
    if (figOn) {
      const k = p === 3 ? Math.min(1, pageT / 3) : 1;
      O.shadowFig.position.set(4.4 - k * 1.6, 0, 1.4 + k * 0.8);
      O.shadowFig.rotation.y = -1.2;
    }
    M.animateShadow(O.shadowFig, t, 0, scene);

    // --- aplinka ---
    for (const a of O.aurora) {
      const pos = a.geometry.attributes.position, base = a.userData.base;
      for (let i = 0; i < pos.count; i++) {
        const x = base[i * 3];
        pos.array[i * 3 + 2] = Math.sin(x * 0.08 + t * 0.4 + a.userData.ph) * 5 + Math.sin(x * 0.03 - t * 0.2) * 3;
      }
      pos.needsUpdate = true;
      a.material.opacity = (mode === 'intro' && p >= 1) || mode === 'lose' ? 0.22 : 0.55;
    }
    O.smoke.forEach((s) => {
      const k = (t * 0.25 + s.userData.off) % 1;
      s.position.set(1.55 + Math.sin(k * 6 + s.userData.off * 9) * 0.3 + k * 0.8, 5 + k * 3.5, -0.7 - k * 0.5);
      s.scale.setScalar(0.5 + k * 1.6);
      s.material.opacity = 0.35 * (1 - k);
    });
    O.bulbs.forEach((b, i) => { b.visible = Math.sin(t * 3 + i * 1.3) > -0.5; });
    const sp = O.snow.geometry.attributes.position;
    for (let i = 0; i < sp.count; i++) {
      sp.array[i * 3 + 1] -= dt * (0.8 + (i % 5) * 0.2);
      sp.array[i * 3] += Math.sin(t + i) * dt * 0.2;
      if (sp.array[i * 3 + 1] < 0) sp.array[i * 3 + 1] = 18 + (i % 7);
    }
    sp.needsUpdate = true;

    // --- fejerverkai pabaigoje ---
    if (mode === 'win' && p >= 5) {
      O.fwTimer -= dt;
      if (O.fwTimer <= 0) {
        O.fwTimer = 0.7;
        const fw = O.fireworks.find(f => f.userData.t > 1.6);
        if (fw) {
          fw.userData.t = 0;
          fw.userData.origin.set(STAR.x + (Math.random() - 0.5) * 16, 10 + Math.random() * 6, STAR.z - 6 - Math.random() * 8);
          fw.material.color.setHSL(Math.random(), 0.9, 0.65);
          G.audio.noise(0.3, { freq: 500, vol: 0.12 });
        }
      }
    }
    O.fireworks.forEach((fw) => {
      const u = fw.userData;
      u.t += dt;
      const pos = fw.geometry.attributes.position;
      for (let i = 0; i < u.vel.length; i++) {
        pos.array[i * 3] = u.origin.x + u.vel[i].x * u.t;
        pos.array[i * 3 + 1] = u.origin.y + u.vel[i].y * u.t - 2 * u.t * u.t;
        pos.array[i * 3 + 2] = u.origin.z + u.vel[i].z * u.t;
      }
      pos.needsUpdate = true;
      fw.material.opacity = Math.max(0, 1 - u.t / 1.6);
    });

    // --- kamera ---
    cameraGoal(mode, p, t);
    if (snap) { camPos.copy(goalPos); camLook.copy(goalLook); }
    const k = 1 - Math.exp(-dt * 1.8);
    camPos.lerp(goalPos, k);
    camLook.lerp(goalLook, k);
    camera.position.copy(camPos);
    camera.lookAt(camLook);

    R3.resize(camera);
    R3.present(scene, camera);
  };
})();
