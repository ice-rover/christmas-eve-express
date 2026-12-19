// Checks every chapter's track without a browser.
import test from 'node:test';
import assert from 'node:assert/strict';
import { CHAPTERS, buildPath } from '../js/chapters.js';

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
