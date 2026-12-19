// Plays all the chapters in headless Chromium with real touches/drags. Screenshots go to test-results/.
//   node tests/play.mjs [portrait|landscape|both] [free]   (default: both, side by side; free = only the free-drive part)
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { chromium } from 'playwright';
import { serveStatic } from '../tools/serve-static.mjs';

const VIEWS = { portrait: { width: 390, height: 780 }, landscape: { width: 844, height: 390 } };
const freeOnly = process.argv[3] === 'free', which = process.argv[2] && process.argv[2] !== 'both' ? [process.argv[2]] : Object.keys(VIEWS);
const out = new URL('../test-results/', import.meta.url).pathname;
await mkdir(out, { recursive: true });
const server = await serveStatic(new URL('..', import.meta.url).pathname);
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });

async function run(name) {
  const page = await (await browser.newContext({ viewport: VIEWS[name], hasTouch: true })).newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !/GPU stall|GL Driver|swiftshader|willReadFrequently/i.test(m.text())) errors.push(m.text()); });
  page.on('response', (r) => { if (r.status() >= 400 && !r.url().endsWith('favicon.ico')) errors.push(`${r.status()} ${r.url()}`); });
  const step = (s) => page.evaluate((x) => game.step(x), s);
  const shot = async (id) => { await page.evaluate(() => game.draw()); await page.screenshot({ path: `${out}${name}-${id}.png` }); };
  const mode = () => page.evaluate(() => game.G.mode);
  const state = () => page.evaluate(() => ({ mode: game.G.mode, s: game.G.s, v: game.G.v, act: game.G.act?.type, lever: game.G.lever, stop: game.G.stop?.type, left: game.G.stop ? game.G.stop.s - game.G.s : null }));
  await page.goto(server.url);
  await page.waitForFunction(() => window.game?.G.mode === 'title', null, { timeout: 60000 });
  await page.evaluate(() => { game.G.paused = true; });
  await step(1); await shot('title'); let warned = false;
  for (let n = 0; n < 9 && !freeOnly; n++) {
    if (n === 0) await page.locator('#play').dispatchEvent('click'); else await page.locator('#next').dispatchEvent('click');
    assert.equal(await mode(), 'build'); assert.equal(await page.evaluate(() => game.G.n), n);
    await step(3); await shot(`${n + 1}a-build`);
    const gaps = await page.evaluate(() => game.G.world.gaps.map((g) => ({ kind: g.kind, ...game.toScreen(g.center) })));
    const view = VIEWS[name];
    const tray = await page.locator('#tray').boundingBox();
    for (const g of gaps) assert.ok(g.x > 20 && g.x < view.width - 20 && g.y > 20 && g.y < tray.y + 12, `${name} ch${n + 1} ${g.kind} gap on screen: ${JSON.stringify(g)} tray ${tray.y}`);
    const dragTo = async (loc, to) => { const b = await loc.boundingBox(); await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2); await page.mouse.down(); await page.mouse.move(to.x, to.y, { steps: 4 }); await page.mouse.up(); };
    const filled = () => page.evaluate(() => game.G.world.gaps.filter((g) => g.filled).length);
    const wrong = page.locator(`.piece:not([data-kind=${gaps[0].kind}]):not(.ghost)`).first();
    if (n && gaps.length && await wrong.count()) { // a wrong piece goes back to the tray
      const kind = await wrong.getAttribute('data-kind');
      if (!gaps.some((g) => g.kind === kind)) { await dragTo(wrong, gaps[0]); assert.equal(await filled(), 0); await page.waitForTimeout(450); }
    }
    if (n === 0) { await step(6); await shot('1b-hint'); assert.ok(await page.locator('#hand.on').count()); }
    for (const [i, g] of gaps.entries()) {
      const piece = page.locator(`.piece[data-kind=${g.kind}]:not(.used):not(.ghost)`).first();
      if (n === 1) { const b = await piece.boundingBox(); await page.mouse.click(b.x + 30, b.y + 30); await page.waitForTimeout(450); await page.mouse.click(g.x, g.y); } // tap, tap
      else await dragTo(piece, g);
      assert.equal(await filled(), i + 1, `${name} ch${n + 1} piece ${i + 1} (${g.kind}) fits`); await step(0.6);
    }
    await shot(`${n + 1}c-built`); await step(2.5); assert.equal(await mode(), 'drive');
    const lever = async (f) => {
      const b = await page.locator('#lever').boundingBox(), y = (v) => b.y + b.height - 42 - v * (b.height - 84);
      await page.mouse.move(b.x + b.width / 2, y((await state()).lever)); await page.mouse.down(); await page.mouse.move(b.x + b.width / 2, y(f), { steps: 3 }); await page.mouse.up();
      assert.ok(Math.abs((await state()).lever - f) < 0.05, 'lever moves');
    };
    let turns = 0, cross = false, station = false, frames = 0, tunnel = false, bridge = false, secs = 0;
    for (; secs < 220 && (await mode()) === 'drive'; secs++) {
      const q = await state();
      if (!q.act && q.lever < 0.9) await lever(1); // flat out the whole way: nothing may go wrong
      if (n === 0 && !warned && await page.locator('#lever.down').count()) { warned = true; await shot('1w-slow-down'); }
      await step(1);
      if (secs === 6) { // pull the horn cord, hold it, let go
        const b = await page.locator('#whistle').boundingBox(), horn = () => page.evaluate(() => game.audio.hornSounding());
        await page.mouse.move(b.x + 60, b.y + 60); await page.mouse.down(); await page.mouse.move(b.x + 60, b.y + 125, { steps: 3 });
        assert.ok(await horn(), 'the horn sounds while pulled'); await step(0.3); assert.ok(await horn()); await shot(`${n + 1}d-drive`);
        await page.mouse.up(); assert.ok(!(await horn()), 'and stops when let go');
      }
      const now = await state();
      const here = await page.evaluate(() => game.G.path.pieces.find((p) => game.G.s - 6 < p.s1)?.code);
      if (here === 'T' && !tunnel) { tunnel = true; await shot(`${n + 1}t-tunnel`); }
      if (here === 'B' && !bridge) { bridge = true; await shot(`${n + 1}b-bridge`); }
      if (now.stop === 'cross' && now.left < 1 && !cross) { cross = true; await step(0.7); await shot(`${n + 1}x-reindeer`); }
      if (now.act === 'hop' && !station) { station = true; await step(1.2); await shot(`${n + 1}s-station`); }
      if (await page.evaluate(() => { const c = game.G.path.pieces.find((p) => game.G.s < p.s1); return c?.kind === 'curve' && game.G.s > c.s0 + 8 && !game.G.act; })) {
        turns++; assert.ok(now.v <= 7.5, `slows itself in a turn (${now.v})`);
      }
      const hit = await page.evaluate(() => game.G.world.stops.filter((c) => c.type === 'cross' && c.t < 1 && c.s < game.G.s - 0.6).length);
      assert.equal(hit, 0, 'never drives into the reindeer'); frames++;
    }
    if (n === 0) assert.ok(turns && warned, 'turns were driven, and the lever warned');
    assert.equal(await mode(), 'done', `${name} ch${n + 1} finishes`);
    await step(2); await shot(`${n + 1}z-done`);
    const load = await page.evaluate(() => [game.train.slots.kids, game.train.slots.toys].map((l) => l.filter((q) => q.item).length));
    assert.deepEqual(load, [[4, 0], [4, 3], [8, 3], [8, 6], [8, 9], [0, 0], [0, 3], [4, 3], [4, 6]][n], 'everyone is aboard');
    console.log(`${name} chapter ${n + 1}: ${secs}s, draw calls ${await page.evaluate(() => game.info.render.calls)}, triangles ${await page.evaluate(() => game.info.render.triangles)}`);
  }
  if (!freeOnly) { await page.locator('#next').dispatchEvent('click'); assert.equal(await mode(), 'title'); assert.equal(await page.locator('#chapters .done').count(), 9); }
  await step(1); await shot('title-all');
  // free drive, in every landscape
  for (const id of ['bergen', 'innsbruck', 'lauterbrunnen']) {
    await page.locator('#freeplay').dispatchEvent('click'); if (id === 'bergen') await shot('free-choose');
    await page.locator(`#lands [data-id=${id}]`).dispatchEvent('click');
    await page.waitForFunction(() => game.G.mode === 'drive' && game.G.free, null, { timeout: 60000 });
    await step(1); await shot(`free-${id}-0`);
    const tap = async (sel) => { await page.locator(sel).waitFor({ state: "visible", timeout: 5000 }); const b = await page.locator(sel).boundingBox(); await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2); await page.mouse.down(); await page.mouse.up(); };
    const b = await page.locator('#lever').boundingBox();
    const lever = async (f) => { const y = (v) => b.y + b.height - 42 - v * (b.height - 84); await page.mouse.move(b.x + b.width / 2, y((await state()).lever)); await page.mouse.down(); await page.mouse.move(b.x + b.width / 2, y(f), { steps: 3 }); await page.mouse.up(); };
    // the map: a tap makes it big, the arrows still work (and the green way follows them), another tap puts it away
    const colours = (sel) => page.evaluate((q) => { const c = document.querySelector(q), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data, s = new Set(); for (let i = 0; i < d.length; i += 40) s.add(d[i] >> 4 << 8 | d[i + 1] >> 4 << 4 | d[i + 2] >> 4); return s.size; }, sel);
    const boxes = await page.evaluate(() => ['#minimap', '#lever', '#left', '#right', '#whistle', '#mute', '#home'].map((q) => { const r = document.querySelector(q).getBoundingClientRect(); return [q, r.left, r.top, r.right, r.bottom]; }));
    for (const [q, l, t, r, b2] of boxes.slice(1)) assert.ok(l >= boxes[0][3] || r <= boxes[0][1] || t >= boxes[0][4] || b2 <= boxes[0][2], `the small map does not cover ${q}`);
    assert.ok(await colours('#minimap') > 15, 'the small map is drawn');
    await tap('#minimap'); await shot(`free-${id}-map`); assert.ok(await page.locator('#bigmap').isVisible()); assert.ok(await colours('#bigmap') > 15, 'the big map is drawn');
    const wayEnd = () => page.evaluate(() => { const g = game.G, p = g.map.ahead(g.free, g.s).at(-1), f = g.free, e = f.net.outs[f.next][f.set[f.next]], q = f.net.pts[e.i1]; return [Math.hypot(p.x - q.x, p.z - q.z), e.id]; });
    const near = () => page.evaluate(() => [game.G.free.left < 120, document.querySelector('#fork').classList.contains('near')]);
    await page.evaluate(() => game.setLever(1)); for (let i = 0; i < 60 && !(await near())[0]; i++) await step(0.3); await page.evaluate(() => game.setLever(0)); await page.waitForTimeout(450);
    assert.ok(await page.locator('#left').isVisible(), 'the arrows are there near a switch');
    const ways = []; for (const q of ['#left', '#right']) { await tap(q); const [off, e] = await wayEnd(); assert.ok(off < 0.01, 'the green way is the one chosen'); ways.push(e); } assert.notEqual(ways[0], ways[1]);
    await tap('#bigmap'); assert.ok(!(await page.locator('#bigmap').isVisible())); assert.ok(await page.locator('#minimap').isVisible());
    await lever(1);
    const seen = new Set(); let turns = 0, boarded = 0, hidden = false;
    for (let k = 0; k < 1600 && (seen.size < 12 || boarded < 2); k++) {
      const q = await page.evaluate(() => { const f = game.G.free; return { next: f.next, left: f.left, outs: f.net.outs[f.next].map((e) => e.id), edge: f.here.e.id }; });
      const [close, shown] = await near(); assert.equal(shown, close, 'arrows only near a switch');
      if (!close && !hidden) { hidden = true; await page.waitForTimeout(450); assert.ok(!(await page.locator('#left').isVisible())); await shot(`free-${id}-no-arrows`); }
      if (q.left < 20) { // choose the way that is new, with the arrow buttons, and check the train takes it
        const side = seen.has(q.outs[0]) ? (seen.has(q.outs[1]) ? k % 2 : 1) : 0; await tap(side ? '#right' : '#left');
        if (turns < 2) await shot(`free-${id}-switch${turns}`);
        for (let w = 0; w < 12 && (await page.evaluate(() => game.G.free.here.e.id)) !== q.outs[side]; w++) { await step(0.5); assert.notEqual(await page.evaluate(() => game.G.free.here.e.id), q.outs[1 - side], 'goes the way the arrow says'); }
        assert.equal(await page.evaluate(() => game.G.free.here.e.id), q.outs[side]); seen.add(q.outs[side]); turns++;
      } else { seen.add(q.edge); await step(q.left > 45 ? 0.8 : 0.5); }
      if (k % 25 === 12 && k < 110) await shot(`free-${id}-${(k + 13) / 25}`);
      // stop at a station if one is right here, and pick up the children
      if (await page.evaluate(() => { const g = game.G, h = g.free.global(g.s); return g.world.stops.some((t) => !t.done && Math.abs(t.s - 12 - h) < 6); })) {
        const before = await page.evaluate(() => game.train.slots.kids.filter((s) => s.item).length);
        await lever(0); await step(3.5); if (!boarded) await shot(`free-${id}-station`); await step(6);
        assert.equal(await page.evaluate(() => game.train.slots.kids.filter((s) => s.item).length), before + 4, 'children hop on'); boarded++; await lever(1);
      }
    }
    assert.equal(seen.size, 12, `${id}: every line was driven, not just ${[...seen]}`); assert.equal(boarded, 2, `${id}: both stations`);
    assert.ok(hidden, 'the arrows hide between switches');
    console.log(`${name} free ${id}: ${turns} switches, draw calls ${await page.evaluate(() => game.info.render.calls)}, triangles ${await page.evaluate(() => game.info.render.triangles)}`);
    await page.locator('#home').dispatchEvent('click'); assert.equal(await mode(), 'title');
  }
  assert.deepEqual(errors, []);
}
try { const r = await Promise.allSettled(which.map(run)); for (const q of r) if (q.status === 'rejected') { console.error(q.reason); process.exitCode = 1; } } finally { await browser.close(); server.close(); }
if (!process.exitCode) console.log('all good');
