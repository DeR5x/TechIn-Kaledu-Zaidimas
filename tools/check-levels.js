#!/usr/bin/env node
/*
 * Lygių patikra: ar kiekvieną zoną galima įveikti (surinkti visas šukes ir pasiekti
 * išėjimą ar altorių). Taisyklės tokios pat kaip žaidime: ledas, properšos, lūžtantys tiltai.
 * Šešėliai (h, v) čia nevertinami – jie tik atima laiko.
 *
 * Paleidimas:  node tools/check-levels.js
 */
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const sandbox = { window: {} };
sandbox.G = sandbox.window.G = {};
vm.createContext(sandbox);
vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'js', 'levels.js'), 'utf8'), sandbox);
const levels = sandbox.window.G.levels;

// Grinčo trukdžiai, kurie keičia žemėlapį arba vartų sąlygas, tikrinami kartu.
const dlist = [];
sandbox.G.disruptions = { register: d => dlist.push(d) };
const ddir = path.join(__dirname, '..', 'js', 'disruptions');
for (const f of fs.readdirSync(ddir).filter(f => /^diena\d+.*\.js$/.test(f)).sort()) {
  vm.runInContext(fs.readFileSync(path.join(ddir, f), 'utf8'), sandbox);
}
const transforms = process.env.NOFIELDS ? [] : dlist.filter(d => typeof d.transformRows === 'function');
const keyGate = dlist.find(d => d.id === 'uzrakinti-vartai');
// trukdžių neperžengiami langeliai (pvz. 'n' – sniego senis, 'u' – užburta eglė)
const SOLID = dlist.map(d => d.solid || '').join('');

const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
let failed = false;

for (const level of levels) {
  let rows = level.map;
  for (const d of transforms) rows = d.transformRows(rows, level.id);
  const errors = [];
  if (rows.length !== 14) errors.push(`eilučių ${rows.length}, turi būti 14`);
  rows.forEach((r, i) => { if (r.length !== 20) errors.push(`eilutė ${i} ilgis ${r.length}`); });

  let start = null;
  const shards = [], bridges = [];
  rows.forEach((r, y) => [...r].forEach((c, x) => {
    if (c === 'P') start = [x, y];
    if (c === '*') shards.push(x + ',' + y);
    if (c === 'b') bridges.push(x + ',' + y);
  }));
  if (!start) errors.push('nėra P');
  const isFinal = rows.some(r => r.includes('A'));
  const realShards = shards.length;
  // rakto dalys (diena 6) – kaip papildomos šukės, be kurių vartai neatsidaro
  const keys = (keyGate && keyGate.spots[level.id]) || [];
  for (const [kx, ky] of keys) {
    const c = rows[ky][kx];
    if (c === '#' || c === 'T' || c === '~' || c === 'l') errors.push(`rakto dalis ant „${c}“ (${kx},${ky})`);
    shards.push(kx + ',' + ky);
  }
  const needShards = shards.length;

  const base = (x, y) => (y < 0 || y >= 14 || x < 0 || x >= 20) ? '#' : rows[y][x];

  function solve() {
    const startState = { x: start[0], y: start[1], got: 0, broken: 0n, path: '' };
    const seen = new Set();
    const key = s => `${s.x},${s.y},${s.got},${s.broken}`;
    const q = [startState];
    seen.add(key(startState));
    while (q.length) {
      const s = q.shift();
      for (const [dx, dy] of DIRS) {
        const r = step(s, dx, dy);
        if (!r) continue;
        if (r.goal) return r.path;
        const k = key(r);
        if (!seen.has(k)) { seen.add(k); q.push(r); }
      }
    }
    return null;
  }

  function tile(s, x, y) {
    const k = x + ',' + y;
    const bi = bridges.indexOf(k);
    if (bi >= 0 && ((s.broken >> BigInt(bi)) & 1n)) return 'x';
    const si = shards.indexOf(k);
    if (si >= 0 && (s.got >> si) & 1) return base(x, y) === '*' ? '.' : base(x, y);
    return base(x, y);
  }
  const count = m => { let c = 0; while (m) { c += m & 1; m >>= 1; } return c; };
  function blocked(s, t) {
    if (t === '#' || t === 'T' || t === 'S' || (SOLID && SOLID.includes(t))) return true;
    if (t === 'E' && count(s.got) < needShards) return true;
    return false;
  }
  const water = t => t === '~' || t === 'x' || t === 'l';   // l – plonas ledas (lūžta)

  function step(s0, dx, dy) {
    let s = { ...s0, path: s0.path + ({ '1,0': 'R', '-1,0': 'L', '0,1': 'D', '0,-1': 'U' })[dx + ',' + dy] };
    let first = true;
    while (true) {
      const nx = s.x + dx, ny = s.y + dy;
      const t = tile(s, nx, ny);
      if (blocked(s, t)) return first ? null : s;
      if (water(t)) return first ? null : null; // įslydo į vandenį – žuvo
      // palieka dabartinę plytelę
      const bi = bridges.indexOf(s.x + ',' + s.y);
      if (bi >= 0) s.broken |= (1n << BigInt(bi));
      s.x = nx; s.y = ny;
      const si = shards.indexOf(nx + ',' + ny);
      if (si >= 0) s.got |= (1 << si);
      const here = tile(s, nx, ny);
      if (here === 'E' && count(s.got) === needShards) { s.goal = true; return s; }
      if (here === 'A' && isFinal && count(s.got) === needShards) { s.goal = true; return s; }
      if (here !== 'i') return s;
      first = false;
    }
  }

  // visi pasiekiami langeliai (kur elfas gali sustoti) – netikroms šukėms ir rašteliams tikrinti
  function reachable() {
    const cells = new Set([start.join(',')]);
    const seen = new Set(), q = [{ x: start[0], y: start[1], got: 0, broken: 0n, path: '' }];
    while (q.length && seen.size < 400000) {
      const s = q.shift();
      for (const [dx, dy] of DIRS) {
        const r = step(s, dx, dy);
        if (!r || r.goal) continue;
        r.path = '';
        const k = `${r.x},${r.y},${r.got},${r.broken}`;
        if (seen.has(k)) continue;
        seen.add(k); cells.add(r.x + ',' + r.y); q.push(r);
      }
    }
    return cells;
  }
  const fakeD = dlist.find(d => d.id === 'netikros-sukes');
  const fs8 = fakeD && fakeD.spots[level.id];
  if (fs8 && start) {
    const cells = reachable();
    if (!cells.has(fs8[0] + ',' + fs8[1])) errors.push(`netikra šukė (${fs8[0]},${fs8[1]}) nepasiekiama`);
    if (!cells.has(fs8[2] + ',' + fs8[3])) errors.push(`raštelis (${fs8[2]},${fs8[3]}) nepasiekiamas`);
  }

  let result = null;
  if (!errors.length) {
    if (needShards === 0) result = 'hub';
    else result = solve();
  }
  const ok = !errors.length && result;
  if (!ok) failed = true;
  console.log(`${ok ? 'OK ' : 'KLAIDA'}  ${level.name.padEnd(28)} šukės: ${realShards}${keys.length ? ' + raktai ' + keys.length : ''}  ${errors.join('; ')}${result && result !== 'hub' ? '  sprendimas (' + result.length + ' ėj.): ' + result : ''}${!result && !errors.length ? '  NEĮVEIKIAMA' : ''}`);
}

const total = levels.reduce((n, l) => n + l.map.join('').split('*').length - 1, 0);
console.log(`Iš viso šukių: ${total} (turi būti 12)`);
if (total !== 12) failed = true;
process.exit(failed ? 1 : 0);
