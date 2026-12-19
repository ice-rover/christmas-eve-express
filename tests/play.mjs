// Plays all six chapters in headless Chromium with real touches/drags. Screenshots go to test-results/.
//   node tests/play.mjs [portrait|landscape]   (default: both, side by side)
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { chromium } from 'playwright';
import { serveStatic } from '../tools/serve-static.mjs';

const VIEWS = { portrait: { width: 390, height: 780 }, landscape: { width: 844, height: 390 } };
const which = process.argv[2] ? [process.argv[2]] : Object.keys(VIEWS);
const out = new URL('../test-results/', import.meta.url).pathname;
await mkdir(out, { recursive: true });
const server = await serveStatic(new URL('..', import.meta.url).pathname);
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });

async function run(name) {
  const page = await (await browser.newContext({ viewport: VIEWS[name], hasTouch: true })).newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !/GPU stall|GL Driver|swiftshader/i.test(m.text())) errors.push(m.text()); });
  page.on('response', (r) => { if (r.status() >= 400 && !r.url().endsWith('favicon.ico')) errors.push(`${r.status()} ${r.url()}`); });
  const step = (s) => page.evaluate((x) => game.step(x), s);
  const shot = async (id) => { await page.evaluate(() => game.draw()); await page.screenshot({ path: `${out}${name}-${id}.png` }); };
  const mode = () => page.evaluate(() => game.G.mode);
  const state = () => page.evaluate(() => ({ mode: game.G.mode, s: game.G.s, v: game.G.v, act: game.G.act?.type, lever: game.G.lever, stop: game.G.stop?.type, left: game.G.stop ? game.G.stop.s - game.G.s : null }));
  await page.goto(server.url);
  await page.waitForFunction(() => window.game?.G.mode === 'title', null, { timeout: 60000 });
  await page.evaluate(() => { game.G.paused = true; });
  await step(1); await shot('title'); let warned = false;
  for (let n = 0; n < 6; n++) {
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
    if (n === 0 || n === 3) { // never slowing down: off the rails at the first turn, then the same level from the beginning
      await lever(1);
      let t = 0; while ((await state()).act !== 'derail' && t++ < 60) { if (n === 0 && await page.locator('#lever.down').count() && !warned) { warned = true; await shot('1w-slow-down'); } await step(0.25); }
      assert.equal((await state()).act, 'derail', 'too fast in a turn derails'); assert.ok(warned, 'and the lever warned first');
      await step(1.6); await shot(`${n + 1}y-derailed`); await step(2.5);
      assert.deepEqual(await page.evaluate(() => [game.G.mode, game.G.n, game.G.world.gaps.some((g) => g.filled), game.G.act]), ['build', n, false, null], 'the level starts over');
      for (const g of await page.evaluate(() => game.G.world.gaps.map((q) => q.kind))) {
        await step(1.5); const to = await page.evaluate((k) => game.toScreen(game.G.world.gaps.find((q) => !q.filled && q.kind === k).center), g);
        await dragTo(page.locator(`.piece[data-kind=${g}]:not(.used):not(.ghost)`).first(), to);
      }
      await step(4); assert.equal(await mode(), 'drive', 'and can be played again');
    }
    let cross = false, station = false, frames = 0, tunnel = false, bridge = false, secs = 0;
    for (; secs < 220 && (await mode()) === 'drive'; secs++) {
      const q = await state();
      const bend = await page.evaluate(() => { const p = game.G.path.pieces.find((c) => c.kind === 'curve' && c.s1 > game.G.s); return p ? p.s0 - game.G.s : 999; });
      const want = bend < 32 ? 0.55 : 1; // slow for turns, flat out otherwise
      if (!q.act && Math.abs(q.lever - want) > 0.06) await lever(want);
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
      assert.notEqual(now.act, 'derail', `${name} ch${n + 1} slow enough at ${now.s}`);
      const hit = await page.evaluate(() => game.G.world.stops.filter((c) => c.type === 'cross' && c.t < 1 && c.s < game.G.s - 0.6).length);
      assert.equal(hit, 0, 'never drives into the reindeer'); frames++;
    }
    assert.equal(await mode(), 'done', `${name} ch${n + 1} finishes`);
    await step(2); await shot(`${n + 1}z-done`);
    const load = await page.evaluate(() => [game.train.slots.kids, game.train.slots.toys].map((l) => l.filter((q) => q.item).length));
    assert.deepEqual(load, [[4, 0], [4, 3], [8, 3], [8, 6], [8, 9], [0, 0]][n], 'everyone is aboard');
    console.log(`${name} chapter ${n + 1}: ${secs}s, draw calls ${await page.evaluate(() => game.info.render.calls)}, triangles ${await page.evaluate(() => game.info.render.triangles)}`);
  }
  await page.locator('#next').dispatchEvent('click'); assert.equal(await mode(), 'title');
  assert.equal(await page.locator('#chapters .done').count(), 6);
  await step(1); await shot('title-all');
  assert.deepEqual(errors, []);
}
try { const r = await Promise.allSettled(which.map(run)); for (const q of r) if (q.status === 'rejected') { console.error(q.reason); process.exitCode = 1; } } finally { await browser.close(); server.close(); }
if (!process.exitCode) console.log('all good');
