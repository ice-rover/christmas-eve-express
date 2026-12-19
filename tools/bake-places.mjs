// Makes the real-landscape levels from the terrain and building data in ice-rover/deck-the-halls:
//   node tools/bake-places.mjs /path/to/deck-the-halls
// For each place it shrinks the real elevation to train size, searches for a railway route that is gentle enough
// but scenic, and writes places/<id>.bin (heights) and js/places.js (route, houses).
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { inflateSync } from 'node:zlib';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { buildPath } from '../js/chapters.js';
import { plan, roundLine, buildNetwork } from '../js/network.js';
import { rng } from '../js/rng.js';

const src = process.argv[2], only = process.argv[3]; // a place id as third argument: try just its free-drive railway, write nothing
if (!src) throw new Error('usage: node tools/bake-places.mjs /path/to/deck-the-halls');
const geo = await import(pathToFileURL(join(src, 'js/geo.js')).href);

// "?" may become a curve either way or a straight, "!" must become a curve.
const PLACES = [
  { id: 'bergen', scale: 4, freeScale: 2.8, origin: [60.3929, 5.3241], reach: 620, water: 60, walls: 0.5,
    track: 'S S S S *S S *B S *! S S ? S S P P S S ? S S ? S B S ? S S X S ? S S ? S T S ? S S ? S S ? S E E S S S' },
  { id: 'innsbruck', scale: 5, freeScale: 4, origin: [47.2683, 11.3933], reach: 650, water: 0, walls: 1,
    track: 'S S S S *S S *T S *! S *S S ? S S P P S ? S S ? S S B S ? S S ? S X S ? S S T S ? S S ? S S ? S E E S S S' },
  { id: 'lauterbrunnen', scale: 4, freeScale: 2.6, below: 1010, origin: [46.585, 7.907], reach: 800, water: 0, walls: 1.6,
    track: 'S S S S *! S *B S *! S *S S ? S S P P S ? S T S ? S S ? S B S ? S S X S ? S S ? S T S ? S S ? S E E S S S' },
];

function png(file) { // 8-bit RGB, not interlaced
  const b = readFileSync(file); let o = 8, w = 0, h = 0; const idat = [];
  while (o < b.length) {
    const len = b.readUInt32BE(o), type = b.toString('latin1', o + 4, o + 8), d = b.subarray(o + 8, o + 8 + len);
    if (type === 'IHDR') { w = d.readUInt32BE(0); h = d.readUInt32BE(4); if (d[8] !== 8 || d[9] !== 2 || d[12]) throw new Error(`unexpected PNG ${file}`); }
    if (type === 'IDAT') idat.push(d);
    o += 12 + len;
  }
  const raw = inflateSync(Buffer.concat(idat)), s = w * 3, out = new Uint8Array(s * h);
  for (let y = 0; y < h; y++) for (let i = 0, f = raw[y * (s + 1)]; i < s; i++) {
    const a = i > 2 ? out[y * s + i - 3] : 0, up = y ? out[(y - 1) * s + i] : 0, c = i > 2 && y ? out[(y - 1) * s + i - 3] : 0;
    const p = a + up - c, pa = Math.abs(p - a), pb = Math.abs(p - up), pc = Math.abs(p - c);
    out[y * s + i] = raw[y * (s + 1) + 1 + i] + [0, a, up, (a + up) >> 1, pa <= pb && pa <= pc ? a : pb <= pc ? up : c][f];
  }
  return { w, out };
}

const MAX_STEEP = 0.27;
// Adds up every real climb and descent of at least 3 units.
function hills(y) {
  let total = 0, n = 0, from = y[0], top = y[0], dir = 0;
  for (const v of y) {
    if (dir >= 0 && v > top || dir <= 0 && v < top) top = v;
    if (dir === 0 && Math.abs(v - from) > 3) { dir = Math.sign(v - from); top = v; }
    if (dir && (top - v) * dir > 3) { total += Math.abs(top - from); n++; from = top; top = v; dir = -dir; }
  }
  if (dir) { total += Math.abs(top - from); n++; }
  return { total, n };
}

// Best railway height for the ground under the route: close to it, but smooth, and level on stations, bridges, tunnels.
function grade(raw, level) {
  const n = raw.length;
  for (let a = 1, round = 0; round < 9; round++, a *= 2) {
    const M = Array.from({ length: n }, () => new Float64Array(n + 1));
    const add = (idx, co, w) => idx.forEach((i, p) => idx.forEach((j, q) => { M[i][j] += w * co[p] * co[q]; }));
    for (let i = 0; i < n; i++) { M[i][i] += 1; M[i][n] += raw[i]; }
    for (let i = 0; i < n - 1; i++) add([i, i + 1], [-1, 1], a + (level[i] ? 4000 : 0));
    for (let i = 1; i < n - 1; i++) add([i - 1, i, i + 1], [1, -2, 1], 60);
    for (let i = 0; i < n; i++) for (let r = i + 1; r < Math.min(n, i + 3); r++) { const f = M[r][i] / M[i][i]; if (f) { for (let c = i; c < Math.min(n, i + 3); c++) M[r][c] -= f * M[i][c]; M[r][n] -= f * M[i][n]; } }
    const y = new Array(n); for (let i = n - 1; i >= 0; i--) { let v = M[i][n]; for (let c = i + 1; c < Math.min(n, i + 3); c++) v -= M[i][c] * y[c]; y[i] = v / M[i][i]; }
    let steep = 0; for (let i = 1; i < n; i++) steep = Math.max(steep, Math.abs(y[i] - y[i - 1]) / 4);
    if (steep <= MAX_STEEP) return { y, steep, off: Math.max(...y.map((v, i) => Math.abs(v - raw[i]))) };
  }
  return null;
}

const out = {}, free = {};
mkdirSync('places', { recursive: true });
for (const P of PLACES) {
  if (only && P.id !== only) continue;
  geo.setOrigin({ lat: P.origin[0], lon: P.origin[1] });
  const { x0, y0, n, tiles } = geo.originTiles(13, 2), size = n * 256, H = new Float32Array(size * size);
  for (const t of tiles) {
    const { out: px } = png(join(src, `data/${P.id}/terrain/13/${t.x}/${t.y}.png`));
    for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) { const i = (y * 256 + x) * 3; H[(t.j * 256 + y) * size + t.i * 256 + x] = px[i] * 256 + px[i + 1] + px[i + 2] / 256 - 32768; }
  }
  const land = (scale) => {
  const real = (x, z) => { // height in train units at a train-scale position
    const { lat, lon } = geo.toLatLon(x * scale, z * scale);
    const fx = Math.min(size - 2, Math.max(0, (geo.lonToTileX(lon, 13) - x0) * 256 - 0.5)), fy = Math.min(size - 2, Math.max(0, (geo.latToTileY(lat, 13) - y0) * 256 - 0.5));
    const i = Math.floor(fx), j = Math.floor(fy), u = fx - i, v = fy - j, k = j * size + i;
    return ((H[k] * (1 - u) + H[k + 1] * u) * (1 - v) + (H[k + size] * (1 - u) + H[k + size + 1] * u) * v) / scale;
  };
  // a ready-made grid makes the search fast
  const C = 5, R0 = 2000, gn = 2 * R0 / C + 1, g = new Float32Array(gn * gn);
  for (let j = 0; j < gn; j++) for (let i = 0; i < gn; i++) g[j * gn + i] = real(i * C - R0, j * C - R0);
  const at = (x, z) => { const i = Math.round((x + R0) / C), j = Math.round((z + R0) / C); return i < 0 || j < 0 || i >= gn || j >= gn ? -99 : g[j * gn + i]; };

  const all = JSON.parse(readFileSync(join(src, `data/${P.id}/buildings.json`))).buildings.map((b) => {
    let x = 0, z = 0; for (let i = 0; i < b.outer.length; i += 2) { x += b.outer[i]; z += b.outer[i + 1]; }
    const m = b.outer.length / 2 * scale; return [x / m, z / m];
  });
  const town = new Set(all.map(([x, z]) => `${Math.round(x / 30)},${Math.round(z / 30)}`));
  return { real, at, town, all };
  };

  free[P.id] = network(P, land(P.freeScale));
  if (only) process.exit();
  const { real, at, town, all } = land(P.scale);
  const R = rng(20261218), slots = P.track.split(' '), open = slots.flatMap((t, i) => (/[?!]/.test(t) ? [i] : []));
  const make = () => ({ x: (R() - 0.5) * 2 * P.reach, z: (R() - 0.5) * 2 * P.reach, h: R() * 2 * Math.PI, c: open.map((i) => (slots[i].includes('!') ? 'LR'[Math.floor(R() * 2)] : 'LRS'[Math.floor(R() * 3)])) });
  const tweak = (q) => { const r = { ...q, c: [...q.c] }; if (R() < 0.5) { const k = Math.floor(R() * open.length); r.c[k] = slots[open[k]].includes('!') ? 'LR'[Math.floor(R() * 2)] : 'LRS'[Math.floor(R() * 3)]; } else { r.x += (R() - 0.5) * 40; r.z += (R() - 0.5) * 40; r.h += (R() - 0.5) * 0.4; } return r; };
  const score = (q) => {
    let { x, z, h } = q, f = 0, turn = 0, rough = 0, scenic = 0, count = 0, ups = 0, a = null, b = null, curves = 0;
    for (let i = 0; i < slots.length; i++) {
      const t = slots[i], c = /[?!]/.test(t) ? q.c[f++] : t.replace('*', ''), len = c === 'B' || c === 'T' ? 18 : 12, d = c === 'L' ? Math.PI / 4 : c === 'R' ? -Math.PI / 4 : 0;
      if (d) { curves++; turn += Math.sign(d); if (Math.abs(turn) > 2) return -1e9; }
      x += Math.sin(h + d / 2) * len; z += Math.cos(h + d / 2) * len; h += d;
      const y = at(x, z); if (y < 1.2) return -1e9; // not through the sea
      if (a !== null) { rough += Math.max(0, Math.abs(y - a) - 3) * 5 + (b !== null ? Math.max(0, Math.abs(y - 2 * a + b) - 1.2) : 0); ups += Math.min(3, Math.abs(y - a)); }
      b = a; a = y;
      if (i % 2 === 0) {
        count++; let wet = 0, sides = 0;
        for (const s of [-1, 1]) { let up = 0; for (const o of [45, 80, 120, 170]) { const v = at(x - Math.cos(h) * o * s, z + Math.sin(h) * o * s); if (v === -99) return -1e9; if (v <= 0.3) wet = 1; up = Math.max(up, v - y); } sides += Math.min(90, up); }
        scenic += sides * P.walls + wet * P.water + (town.has(`${Math.round(x / 30)},${Math.round(z / 30)}`) ? 14 : 0);
      }
    }
    return scenic / count + ups * 1.6 - rough * 0.9 + Math.min(curves, 8) * 1.5;
  };
  let pool = Array.from({ length: 60000 }, () => { const q = make(); return [score(q), q]; }).sort((a, b) => b[0] - a[0]).slice(0, 400);
  for (let round = 0; round < 400; round++) pool = pool.map(([s, q]) => { const r = tweak(q), v = score(r); return v > s ? [v, r] : [s, q]; });
  pool.sort((a, b) => b[0] - a[0]);
  let best = null;
  for (const [s, q] of pool) {
    let f = 0; const track = slots.map((t) => (/[?!]/.test(t) ? t.replace(/[?!]/, q.c[f++]) : t)).join(' ');
    const path = buildPath(track, { start: [q.x, q.z, q.h] });
    const { pts } = path;
    let folds = false; for (let i = 0; i < pts.length; i += 8) for (let j = i + 120; j < pts.length; j += 8) folds ||= Math.hypot(pts[i].x - pts[j].x, pts[i].z - pts[j].z) < 40;
    if (folds) continue;
    const nodes = pts.filter((_, i) => i % 8 === 0), level = nodes.map((_, i) => path.pieces.some((p) => 'BTPXE'.includes(p.code) && i * 8 >= p.i0 - 8 && i * 8 < p.i1 + 8));
    const fit = grade(nodes.map((p) => real(p.x, p.z)), level); if (!fit) continue;
    if (Math.min(...fit.y) < 1) continue;
    const hl = hills(fit.y), v = s * 0.5 + Math.min(130, hl.total) * 2 + Math.min(8, hl.n) * 14 - Math.max(0, fit.off - 6) * 8;
    if (!best || v > best.v) best = { v, s, q, track, fit, pts, hl };
  }
  if (!best) throw new Error(`no route found in ${P.id}`);

  out[P.id] = { track: best.track, start: [best.q.x, best.q.z, best.q.h].map((v) => +v.toFixed(3)), y: best.fit.y.map((v) => +v.toFixed(2)), ...surroundings(P.id, best.pts, real, all, 240) };
  console.log(P.id, 'score', best.v.toFixed(1), 'cut/fill', best.fit.off.toFixed(1), 'steepest', best.fit.steep.toFixed(3), 'up and down', best.hl.total.toFixed(0), 'in', best.hl.n, 'hills', '\n ', best.track);
}

// Crops the heights to the railway plus a wide view, and picks the real houses near it.
function surroundings(id, pts, real, all, most) {
  const C = 5;
  const M = 640, xs = pts.map((p) => p.x), zs = pts.map((p) => p.z), gx = Math.floor((Math.min(...xs) - M) / C) * C, gz = Math.floor((Math.min(...zs) - M) / C) * C;
  const nx = Math.ceil((Math.max(...xs) + M - gx) / C) + 1, nz = Math.ceil((Math.max(...zs) + M - gz) / C) + 1, bin = new Int16Array(nx * nz);
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) bin[j * nx + i] = Math.round(Math.max(-3, real(gx + i * C, gz + j * C)) * 40);
  writeFileSync(`places/${id}.bin`, Buffer.from(bin.buffer));
  // real houses near the line, thinned out because ours are bigger than life
  const houses = [], dist = ([x, z]) => Math.min(...pts.filter((_, i) => i % 8 === 0).map((p) => Math.hypot(p.x - x, p.z - z)));
  for (const b of all.map((h) => [h, dist(h)]).filter(([, d]) => d > 13 && d < 330).sort((a, c) => a[1] - c[1]).map(([h]) => h)) {
    if (houses.length < most && houses.every((h) => Math.hypot(h[0] - b[0], h[1] - b[1]) > 12.5)) houses.push(b.map((v) => Math.round(v * 10) / 10));
  }
  return { grid: { x0: gx, z0: gz, nx, nz, cell: C }, houses };
}

// ---- the free-drive railway ----
// Moves, turns and bends the plan in js/network.js until it suits the land.
function network(P, { real, at, town, all }) {
  const R = rng(777), S = 4, far = 30, reach = P.reach * P.scale / P.freeScale;
  const lay = (q) => plan(q.L, q.W, q.D).map((e, i) => ({ ...e, v: e.v.map(([u, v, fixed], k) => {
    const [du, dv] = fixed ? [0, 0] : q.off[i][k]; u += du; v += dv;
    return [+(q.x + Math.sin(q.h) * u + Math.cos(q.h) * v).toFixed(2), +(q.z + Math.cos(q.h) * u - Math.sin(q.h) * v).toFixed(2)];
  }) }));
  const make = () => ({ x: (R() - 0.5) * 1.8 * reach, z: (R() - 0.5) * 1.8 * reach, h: R() * 2 * Math.PI, L: 330 + R() * 60, W: 85 + R() * 45, D: 45 + R() * 35, off: plan(1, 1, 1).map((e) => e.v.map(() => [0, 0])) });
  const tweak = (q) => {
    const r = { ...q, off: q.off.map((e) => e.map((o) => [...o])) }, k = R();
    if (k < 0.25) { r.x += (R() - 0.5) * 50; r.z += (R() - 0.5) * 50; r.h += (R() - 0.5) * 0.3; }
    else if (k < 0.4) { r.L = Math.min(420, Math.max(320, r.L + (R() - 0.5) * 40)); r.W = Math.min(150, Math.max(80, r.W + (R() - 0.5) * 30)); r.D = Math.min(95, Math.max(42, r.D + (R() - 0.5) * 25)); }
    else for (let n = 0; n < 3; n++) { const e = r.off[Math.floor(R() * r.off.length)], o = e[Math.floor(R() * e.length)]; for (const i of [0, 1]) o[i] = Math.max(-45, Math.min(45, o[i] + (R() - 0.5) * 40)); }
    return r;
  };
  const score = (q) => {
    let scenic = 0, rough = 0, ups = 0, count = 0;
    for (const e of lay(q)) {
      const line = roundLine(e.v, S); if (!line) return -1e9;
      let a = null, b = null;
      for (let i = 0; i < line.length; i += 3) {
        const { x, z, h } = line[i], y = at(x, z); if (y < 1.2 || y * P.freeScale > (P.below || 9999)) return -1e9; // not in the sea, nor up on the shelves above the valley
        if (a !== null) { rough += Math.max(0, Math.abs(y - a) - 2.8) * 5 + (b !== null ? Math.max(0, Math.abs(y - 2 * a + b) - 1.2) : 0); ups += Math.min(3, Math.abs(y - a)); }
        b = a; a = y;
        if (i % 6) continue;
        count++; let wet = 0, sides = 0;
        for (const s of [-1, 1]) { let up = 0; for (const o of [45, 90, 160]) { const v = at(x - Math.cos(h) * o * s, z + Math.sin(h) * o * s); if (v === -99) return -1e9; if (v <= 0.3) wet = 1; up = Math.max(up, v - y); } sides += Math.min(90, up); }
        scenic += sides * P.walls + wet * P.water + (town.has(`${Math.round(x / 30)},${Math.round(z / 30)}`) ? 14 : 0);
      }
    }
    return scenic / count + ups * 0.3 - rough * 0.6;
  };
  const clear = (q) => { // different lines keep apart, except where they meet
    const L = lay(q).map((e) => ({ ...e, line: roundLine(e.v, S) }));
    for (let i = 0; i < L.length; i++) for (let j = i; j < L.length; j++) {
      const A = L[i], B = L[j], na = A.line.length - 1, nb = B.line.length - 1;
      for (let a = 0; a <= na; a += 2) for (let b = i === j ? a + 22 : 0; b <= nb; b += 2) {
        if (Math.hypot(A.line[a].x - B.line[b].x, A.line[a].z - B.line[b].z) > far) continue;
        const ends = [[A.from, a], [A.to, na - a]], other = [[B.from, b], [B.to, nb - b]];
        if (i !== j && ends.some(([n, d]) => other.some(([m, f]) => n === m && d * S < 85 && f * S < 85))) continue;
        return false;
      }
    }
    return true;
  };
  let pool = []; while (pool.length < 12000) { const q = make(), v = score(q); if (v > -1e8 || R() < 0.02) pool.push([v, q]); }
  pool = pool.sort((a, b) => b[0] - a[0]).slice(0, 60);
  for (let k = 0; k < 900; k++) pool = pool.map(([s, q]) => { const r = tweak(q), v = score(r); return v > s && clear(r) ? [v, r] : [s, q]; });
  pool = pool.filter(([, q]) => clear(q)).sort((a, b) => b[0] - a[0]);
  if (only) console.log(P.id, 'layouts that fit', pool.length, 'best', pool.slice(0, 5).map(([s]) => s.toFixed(1)).join(' '));
  let best = null;
  for (const [s, q] of pool.slice(0, 16)) {
    const data = { edges: lay(q).map(({ from, to, v }) => ({ from, to, v })) }, net = buildNetwork(data);
    data.sights = sights(net, real);
    const fit = gradeNet(net, data.sights, real);
    if (only) console.log(P.id, s.toFixed(1), 'sights', data.sights.map((k) => k[0]).join(''), fit ? `steep ${fit.steep.toFixed(2)} off ${fit.off.toFixed(1)} low ${fit.low.toFixed(1)}` : 'too steep');
    if (!fit || fit.low < 1) continue;
    const kinds = [...'BTP'].map((c) => data.sights.filter(([k]) => k === c).length);
    const v = s + Math.min(...kinds) * 30 - Math.max(0, fit.off - 6) * 8;
    if (!best || v > best.v) best = { v, data, net, fit, kinds };
  }
  if (!best) throw new Error(`no free-drive railway found in ${P.id}`);
  best.data.edges.forEach((e, i) => { e.y = best.fit.y[i].map((v) => +v.toFixed(2)); });
  console.log(P.id, 'free drive: score', best.v.toFixed(1), 'length', best.net.length.toFixed(0), 'cut/fill', best.fit.off.toFixed(1), 'steepest', best.fit.steep.toFixed(3), 'heights', best.fit.low.toFixed(0), 'to', best.fit.high.toFixed(0), 'bridges/tunnels/stations', best.kinds.join('/'));
  return { ...best.data, ...surroundings(`free-${P.id}`, best.net.pts, real, all, 320) };
}

// Finds straight spots for bridges (in dips), tunnels (through bumps) and stations.
function sights(net, real) {
  const { pts, edges } = net, found = [], list = [];
  for (const e of edges) for (let k = 100; k < e.i1 - e.i0 - 100; k += 6) {
    const i = e.i0 + k, straight = (n) => Math.abs(pts[i + n].h - pts[i - n].h) < 0.02;
    if (!straight(24)) continue;
    let clear = 1e9; for (let j = 0; j < pts.length; j += 6) if (j < e.i0 || j > e.i1 || Math.abs(j - i) > 110) clear = Math.min(clear, Math.hypot(pts[j].x - pts[i].x, pts[j].z - pts[i].z));
    const y = (n) => real(pts[i + n].x, pts[i + n].z), bump = y(0) - (y(-44) + y(44)) / 2, tilt = Math.abs(y(24) - y(-24));
    if (clear > 40) list.push(['T', e.id, k, bump - tilt * 0.6, i]);
    list.push(['B', e.id, k, -bump - tilt * 0.6, i]);
    if (straight(52) && clear > 42) list.push(['P', e.id, k, -Math.abs(bump) - Math.abs(y(40) - y(-40)), i]);
  }
  list.sort((a, b) => b[3] - a[3]);
  for (let round = 0; round < 3; round++) for (const code of round < 2 ? 'PTB' : 'TB') {
    const q = list.find(([c, e, , , i]) => c === code && found.every((f) => Math.hypot(pts[f[4]].x - pts[i].x, pts[f[4]].z - pts[i].z) > (f[1] === e || f[0] === code ? 100 : 75)));
    if (q) found.push(q);
  }
  return found.map((f) => f.slice(0, 3));
}

// Like grade(), for the whole network at once: lines that meet must meet at the same height.
function gradeNet(net, sights, real) {
  const id = {}, raw = [], where = [], level = []; let n = 0;
  const node = (name, p) => { if (id[name] === undefined) { id[name] = n++; raw.push(real(p.x, p.z)); where.push(p); } return id[name]; };
  const rows = net.edges.map((e) => {
    const len = e.i1 - e.i0, r = [];
    for (let k = 0; ; k += 8) { const last = len - k < 12; if (k === 0) r.push(node(e.from, net.pts[e.i0])); else { r.push(node(`${e.id}:${k}`, net.pts[e.i0 + k])); } if (last) { r[r.length - 1] = null; break; } }
    r[r.length - 1] = node(e.to, net.pts[e.i1]);
    const flat = r.map((_, j) => sights.some(([c, ed, k]) => ed === e.id && Math.abs(j * 8 - k) < (c === 'P' ? 48 : 30))); level.push(flat);
    return r;
  });
  const base = []; // springs: [indices, coefficients, weight]
  rows.forEach((r, e) => {
    for (let j = 1; j < r.length; j++) if (level[e][j - 1] || level[e][j]) base.push([[r[j - 1], r[j]], [-1, 1], 1500]);
    for (let j = 1; j + 1 < r.length; j++) base.push([[r[j - 1], r[j], r[j + 1]], [1, -2, 1], 60]);
    rows.forEach((r2, e2) => { if (net.edges[e].to === net.edges[e2].from) base.push([[r.at(-2), r.at(-1), r2[1]], [1, -2, 1], 60]); });
  });
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) { const d = Math.hypot(where[i].x - where[j].x, where[i].z - where[j].z); if (d < 9 && !rows.some((r) => Math.abs(r.indexOf(i) - r.indexOf(j)) < 4 && r.includes(i) && r.includes(j))) base.push([[i, j], [-1, 1], 300]); else if (d > 9 && d < 30 && !rows.some((r) => r.includes(i) && r.includes(j))) base.push([[i, j], [-1, 1], 1.5]); }
  for (let a = 1, round = 0; round < 13; round++, a *= 2) {
    const spring = [...base]; for (const r of rows) for (let j = 1; j < r.length; j++) spring.push([[r[j - 1], r[j]], [-1, 1], a]);
    const mul = (x) => { const o = Float64Array.from(x); for (const [ix, co, w] of spring) { let s = 0; ix.forEach((i, k) => { s += co[k] * x[i]; }); s *= w; ix.forEach((i, k) => { o[i] += co[k] * s; }); } return o; };
    const dot = (p, q) => { let s = 0; for (let i = 0; i < n; i++) s += p[i] * q[i]; return s; };
    const x = Float64Array.from(raw), ax = mul(x), r = x.map((_, i) => raw[i] - ax[i]), p = Float64Array.from(r); let rr = dot(r, r);
    for (let k = 0; k < 6000 && rr > 1e-7; k++) { const ap = mul(p), al = rr / dot(p, ap); for (let i = 0; i < n; i++) { x[i] += al * p[i]; r[i] -= al * ap[i]; } const r2 = dot(r, r); for (let i = 0; i < n; i++) p[i] = r[i] + r2 / rr * p[i]; rr = r2; }
    let steep = 0; for (const row of rows) for (let j = 1; j < row.length; j++) steep = Math.max(steep, Math.abs(x[row[j]] - x[row[j - 1]]) / 4);
    if (steep <= MAX_STEEP) return { y: rows.map((row) => row.map((i) => x[i])), steep, off: Math.max(...raw.map((v, i) => Math.abs(v - x[i]))), low: Math.min(...x), high: Math.max(...x) };
  }
  return null;
}
const lines = (o) => JSON.stringify(o).replace(/("(?:bergen|innsbruck|lauterbrunnen)":)/g, '\n$1');
writeFileSync('js/places.js', `// Made by tools/bake-places.mjs. Do not edit by hand.
// House positions (c) OpenStreetMap contributors, ODbL (https://www.openstreetmap.org/copyright). Heights: AWS Terrain Tiles (Mapzen).
export const PLACES = ${lines(out)};\n// Free drive: railways with switches (js/network.js).\nexport const FREE = ${lines(free)};\n`);
