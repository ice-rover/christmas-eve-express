// The free-drive railway: a loop with switches, shortcuts through the middle and detours up the hillsides.
// Trains only go forward, every split joins up again, and the line never ends.
//
//        west end   <--- S4 ---- S2 - M1 <--------------   east end
//            |      (detour)     |    ^                       ^
//            v                   v    |                       |
//            --------------->   M2 - S1 ---- S3 (detour) ----->
export const STEP = 0.5;

// Corner points in a plan (u along, v across) for length L, half width W and detour depth D.
// "fixed" points keep the line straight at a switch; the others may be moved to suit the land.
export function plan(L, W, D) {
  const f = (u, v) => [u, v, 1], m = (u, v) => [u, v, 0], q = (L - 190) / 3;
  const side = (s) => [ // the same things on both long sides, turned round
    { from: s ? 'S2' : 'S1', to: s ? 'S4' : 'S3', v: [f(25, -W), f(110, -W)] },
    { from: s ? 'S4' : 'S3', to: s ? 'M4' : 'M3', v: [f(110, -W), f(135, -W), m(130 + q, -W + 12), m(130 + q * 2, -W + 12), f(L - 85, -W), f(L - 60, -W)] },
    { from: s ? 'S4' : 'S3', to: s ? 'M4' : 'M3', v: [f(110, -W), f(135, -W), m(130 + D, -W - D), m(L - 80 - D, -W - D), f(L - 85, -W), f(L - 60, -W)] },
    { from: s ? 'M4' : 'M3', to: s ? 'M2' : 'M1', v: [f(L - 60, -W), f(L - 42, -W), m(L + 12, -W), m(L + 20, 0), m(L, W), m(L / 2 + 40, W + 10), f(80, W), f(25, W)] },
    { from: s ? 'S2' : 'S1', to: s ? 'M2' : 'M1', v: [f(25, -W), f(62, -W), m(66, 0), f(62, W), f(25, W)] },
    { from: s ? 'M1' : 'M2', to: s ? 'S2' : 'S1', v: [f(-25, -W), f(25, -W)] },
  ].map((e) => ({ ...e, v: s ? e.v.map(([a, b, c]) => [-a, -b, c]) : e.v }));
  return [...side(0), ...side(1)];
}

// Straight lines with rounded corners through the points. Returns null if a corner is too tight.
export function roundLine(v, step = STEP, want = 42, least = 22) {
  const bits = [], n = v.length;
  const dir = (a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz); return { l, h: Math.atan2(dx, dz) }; };
  const seg = []; for (let i = 0; i + 1 < n; i++) seg.push(dir(v[i], v[i + 1]));
  const turn = seg.slice(1).map((s, i) => { let t = s.h - seg[i].h; while (t > Math.PI) t -= 2 * Math.PI; while (t < -Math.PI) t += 2 * Math.PI; return t; });
  const cut = turn.map((t, i) => { // how much of the straights a corner uses
    const k = Math.tan(Math.abs(t) / 2), room = (j, end) => seg[j].l * (end ? 1 : 0.5);
    return Math.min(want * k, room(i, i === 0), room(i + 1, i + 1 === seg.length - 1));
  });
  let h = seg[0].h, total = 0;
  for (let i = 0; i < seg.length; i++) {
    const line = seg[i].l - (cut[i - 1] || 0) - (cut[i] || 0); if (line < -1e-6) return null;
    if (line > 1e-6) { bits.push({ l: line, c: 0 }); total += line; }
    if (i < turn.length && Math.abs(turn[i]) > 1e-4) {
      const r = cut[i] / Math.tan(Math.abs(turn[i]) / 2); if (r < least) return null;
      const l = r * Math.abs(turn[i]); bits.push({ l, c: Math.sign(turn[i]) / r }); total += l;
    }
  }
  const N = Math.round(total / step), ds = total / N, out = [];
  let x = v[0][0], z = v[0][1], b = 0, used = 0;
  for (let i = 0; i <= N; i++) {
    out.push({ x, y: 0, z, h });
    for (let left = ds; left > 1e-9 && b < bits.length;) {
      const go = Math.min(left, bits[b].l - used), c = bits[b].c, a = h + c * go / 2, chord = c ? 2 / c * Math.sin(c * go / 2) : go;
      x += Math.sin(a) * chord; z += Math.cos(a) * chord; h += c * go; used += go; left -= go;
      if (used >= bits[b].l - 1e-9) { b++; used = 0; }
    }
  }
  return out;
}

// data: { edges: [{ from, to, v, y }], sights: [[code, edge, sample]] } as made by tools/bake-places.mjs
export function buildNetwork(data) {
  const pts = [], edges = [], pieces = [], outs = {};
  data.edges.forEach((d, id) => {
    const line = roundLine(d.v), i0 = pts.length, n = line.length - 1;
    if (d.y) {
      const raw = line.map((_, i) => { const k = Math.min(d.y.length - 2, Math.floor(i / 8)), last = k === d.y.length - 2, span = last ? n - k * 8 : 8, t = Math.min(1, (i - k * 8) / span); return d.y[k] + (d.y[k + 1] - d.y[k]) * t; });
      line.forEach((p, i) => { const w = Math.min(10, i, n - i); let s = 0; for (let k = -w; k <= w; k++) s += raw[i + k]; p.y = s / (2 * w + 1); });
    }
    pts.push(...line);
    const e = { id, from: d.from, to: d.to, i0, i1: pts.length - 1, length: n * STEP }; edges.push(e); (outs[d.from] ||= []).push(e);
  });
  // at a switch: [left, right]
  for (const list of Object.values(outs)) if (list.length > 1) {
    const p = pts[list[0].i0], side = (e) => { const q = pts[e.i0 + 80]; return (q.x - p.x) * Math.cos(p.h) - (q.z - p.z) * Math.sin(p.h); };
    list.sort((a, b) => side(b) - side(a));
  }
  for (const [code, edge, k] of data.sights || []) {
    const i = edges[edge].i0 + k, add = (a, b) => pieces.push({ code, kind: 'straight', gap: false, i0: a, i1: b, s0: a * STEP, s1: b * STEP });
    if (code === 'P') { add(i - 24, i); add(i, i + 24); } else add(i - 18, i + 18);
  }
  const at = (s) => { const f = Math.min(pts.length - 1.001, Math.max(0, s / STEP)), i = Math.floor(f), t = f - i, a = pts[i], b = pts[i + 1]; return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, z: a.z + (b.z - a.z) * t, h: a.h + (b.h - a.h) * t }; };
  return { pts, pieces, edges, outs, at, STEP, length: (pts.length - 1) * STEP };
}

// The way the train goes: the edges it came along, and the ones the switches send it to.
export class Route {
  constructor(net, edge, local) { this.net = net; this.list = [{ e: net.edges[edge], a: 0 }]; this.start = local; this.set = {}; Object.keys(net.outs).forEach((n, i) => { this.set[n] = i % 2; }); this.follow(local); }
  follow(s) { // s = where the nose is; redo everything ahead of the edge it is on
    const end = (q) => q.a + q.e.length;
    while (this.list.length > 1 && this.list.at(-1).a > s) this.list.pop();
    while (end(this.list.at(-1)) < s + 80) { const q = this.list.at(-1), o = this.net.outs[q.e.to]; this.list.push({ e: o.length > 1 ? o[this.set[q.e.to]] : o[0], a: end(q) }); }
    while (end(this.list[0]) < s - 80) this.list.shift();
    this.here = this.list.findLast((q) => q.a <= s) || this.list[0];
    let q = this.here.e, left = end(this.here) - s; // the next switch
    while (this.net.outs[q.to].length < 2) { q = this.net.outs[q.to][0]; left += q.length; }
    this.next = q.to; this.left = left;
  }
  choose(side) { this.set[this.next] = side; }
  global(s) { return this.here.e.i0 * STEP + s - this.here.a; } // place in net.pts, as a distance
  at(s) {
    const q = this.list.findLast((k) => k.a <= s) || this.list[0];
    return this.net.at(q.e.i0 * STEP + Math.min(q.e.length - 0.002, Math.max(0, s - q.a)));
  }
}
