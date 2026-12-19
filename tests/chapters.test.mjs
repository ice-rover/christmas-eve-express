// Checks every chapter's track without a browser.
import test from 'node:test';
import assert from 'node:assert/strict';
import { CHAPTERS, buildPath } from '../js/chapters.js';
import { FREE } from '../js/places.js';
import { buildNetwork, Route } from '../js/network.js';
import { rng } from '../js/rng.js';

for (const ch of CHAPTERS) test(ch.id, () => {
  const { pts, pieces, length, at } = buildPath(ch.track, ch.place);
  assert.ok(pieces.some((p) => p.gap), 'has a gap');
  for (const p of pieces) if (['B', 'T', 'X', 'P', 'E'].includes(p.code)) assert.ok(Math.abs(at(p.s0).y - at(p.s1).y) < 0.8, `${p.code} is level`);
  assert.equal(pieces.filter((p) => p.code === 'E').length, 2);
  assert.ok(pieces.findIndex((p) => p.gap) * 12 > 36, 'the train starts before the first gap');
  for (let s = 12; s < length; s += 12) assert.ok(Math.abs(at(s).y - at(s - 12).y) < 3.5, `not too steep at ${s}`);
  if (['mountain', 'bergen', 'innsbruck', 'lauterbrunnen'].includes(ch.id)) { // mountain levels really go up and down
    let up = 0, down = 0; for (let i = 1; i < pts.length; i++) { const d = pts[i].y - pts[i - 1].y; if (d > 0) up += d; else down -= d; }
    assert.ok(up > 12 && down > 12, `climbs ${up.toFixed(0)}, descends ${down.toFixed(0)}`);
  }
  // the line never comes back near itself
  for (let i = 0; i < pts.length; i += 8) for (let j = i + 120; j < pts.length; j += 8)
    assert.ok(Math.hypot(pts[i].x - pts[j].x, pts[i].z - pts[j].z) > 35, `track folds near ${i / 2} and ${j / 2}`);
  assert.ok(length > 280 && length < 760, `length ${length}`);
});

for (const [id, data] of Object.entries(FREE)) test(`free drive ${id}`, () => {
  const net = buildNetwork(data), { pts, edges, outs } = net;
  assert.equal(Object.values(outs).filter((l) => l.length === 2).length, 4, 'four switches');
  for (const e of edges) {
    for (let i = e.i0 + 12; i <= e.i1; i += 1) {
      assert.ok(Math.abs(pts[i].h - pts[i - 12].h) <= 6 / 21, `edge ${e.id} is not too bendy`);
      assert.ok(Math.abs(pts[i].y - pts[i - 12].y) < 6 * 0.3, `edge ${e.id} is not too steep`);
    }
    for (const o of outs[e.to]) { // joins smoothly
      const a = pts[e.i1], b = pts[o.i0], turn = Math.atan2(Math.sin(a.h - b.h), Math.cos(a.h - b.h));
      assert.ok(Math.hypot(a.x - b.x, a.z - b.z) < 0.1 && Math.abs(a.y - b.y) < 0.1 && Math.abs(turn) < 0.01, `${e.id} meets ${o.id}`);
    }
  }
  for (const [l, r] of Object.values(outs).filter((q) => q.length === 2)) { // the left arrow really goes left
    const p = pts[l.i0], x = (e) => (pts[e.i0 + 100].x - p.x) * Math.cos(p.h) - (pts[e.i0 + 100].z - p.z) * Math.sin(p.h); assert.ok(x(l) > x(r) + 8);
  }
  // drive for an hour with random switching: never a jump, and every line gets used
  const R = rng(3), route = new Route(net, 3, 60), seen = new Set(); let s = 60, was = route.at(s);
  for (let k = 0; k < 40000; k++) {
    if (R() < 0.01) route.choose(R() < 0.5 ? 0 : 1);
    s += 1; route.follow(s); seen.add(route.here.e.id); const p = route.at(s), tail = route.at(s - 30), front = route.at(s + 10);
    assert.ok(Math.hypot(p.x - was.x, p.z - was.z) < 1.2 && Math.abs(p.y - was.y) < 0.5, `jump at ${s}`); was = p;
    assert.ok(Math.hypot(p.x - tail.x, p.z - tail.z) < 30.6 && Math.hypot(p.x - front.x, p.z - front.z) < 10.5);
  }
  assert.equal(seen.size, edges.length);
});
