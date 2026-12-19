// The game: title -> build (fill the gaps) -> drive -> done.
import * as THREE from 'three';
import { CHAPTERS, buildPath } from './chapters.js';
import { PLACES, FREE } from './places.js';
import { buildNetwork, Route } from './network.js';
import { buildWorld, buildSky, buildSnow } from './world.js';
import { RailMap } from './map.js';
import { Train } from './models.js';
import { Puffs, rng } from './kit.js';
import * as audio from './audio.js';

const $ = (id) => document.getElementById(id);
const FREE_MAX = 14, MAX = 11.5, CURVE_MAX = 7, START = 33, NEAR = 120; // NEAR = how far before a switch the arrows come up
// above CURVE_MAX in a turn the train rocks and slows itself
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

// ---- scene ----
const renderer = new THREE.WebGLRenderer({ canvas: $('view'), antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
const scene = new THREE.Scene();
scene.fog = new THREE.Fog('#3a5596', 60, 330);
const camera = new THREE.PerspectiveCamera(55, 1, 0.3, 1500);
scene.add(new THREE.HemisphereLight('#a9c1ff', '#5a6ba0', 1.7));
const moon = new THREE.DirectionalLight('#dfe8ff', 1.7); moon.position.set(0.5, 0.8, 0.55); scene.add(moon);
const sky = buildSky(scene), snow = buildSnow(scene);
const steam = new Puffs(scene, 70, new THREE.MeshLambertMaterial({ color: '#ffffff', emissive: '#59678f', transparent: true, opacity: 0.8 }));
const sparks = new Puffs(scene, 160, new THREE.MeshBasicMaterial());
const train = new Train(scene);
const COLORS = ['#ffd23e', '#ff5a4f', '#5ee07f', '#5ab8ff', '#ffffff'];

// ---- saved progress ----
const unlockAll = new URLSearchParams(location.search).has('all');
let doneCount = Math.min(CHAPTERS.length, Math.max(0, Number(localStorage.getItem('cee-done')) || 0));

const G = { mode: 'loading', n: 0, s: START, v: 0, lever: 0, time: 0, idle: 0, world: null, path: null, stop: null, act: null, builtAt: 0, crossed: new Set() };
const camPos = V(0, 20, -30), camLook = V();
let snapCam = true;

function setMode(m) { if (m !== 'drive') { letGo(); bigMap(false); } G.mode = m; document.body.dataset.mode = m; G.idle = 0; hideHand(); }

function load(n) { G.n = n; G.free = null; enter(CHAPTERS[n], buildPath(CHAPTERS[n].track, CHAPTERS[n].place), n + 1); }
function enter(ch, path, seed) {
  G.world?.dispose();
  G.ch = ch; G.path = path; document.body.toggleAttribute('data-free', !!G.free);
  G.world = buildWorld(ch, path, seed); scene.add(G.world.group);
  G.s = START; G.v = 0; G.act = null; G.climb = 0; train.wobble = 0; G.crossed.clear(); setLever(0); steam.clear(); sparks.clear();
  const far = !!ch.place; scene.fog.near = far ? 110 : 60; scene.fog.far = far ? 850 : 330; // clear air, to see the mountains
  let kids = 0, toys = 0;
  if (!G.free) for (const c of CHAPTERS.slice(0, G.n)) { if (c.aurora) kids = toys = 0; // everyone got off at the workshop
    if (c.load === 'kids') kids += 4; if (c.load === 'toys') toys += 3; }
  train.setLoad(kids, toys);
  for (const st of G.world.stops) st.place?.(0);
  sky.aurora.visible = !!ch.aurora;
  train.place(G.path, G.s, 0, 0);
  snapCam = true;
}

// ---- title ----
function showTitle() {
  $('lands').classList.remove('on');
  const n = Math.min(doneCount, CHAPTERS.length - 1);
  load(n);
  $('chapters').replaceChildren(...CHAPTERS.map((c, i) => {
    const b = document.createElement('button');
    const open = unlockAll || i <= doneCount;
    b.textContent = c.icon; b.setAttribute('aria-label', `Chapter ${i + 1}`);
    b.className = `${i < doneCount ? 'done' : ''} ${open ? '' : 'locked'} ${i === n ? 'now' : ''}`;
    b.onclick = () => { audio.unlock(); if (open) startChapter(i); };
    return b;
  }));
  setMode('title');
}
function startChapter(n) { load(n); startBuild(); }

// ---- build ----
const snowBg = '<rect x="2" y="2" width="96" height="96" rx="16" fill="#dbe8ff"/>';
const sleepers = [14, 32, 50, 68, 86].map((y) => `<rect x="26" y="${y - 4}" width="48" height="8" rx="2" fill="#7a5237"/>`).join('');
const rails = '<path d="M36 4V96M64 4V96" stroke="#4a5672" stroke-width="7"/>';
const ICON = {
  straight: snowBg + sleepers + rails,
  curve: snowBg + [8, 26, 45, 64, 82].map((a) => `<rect x="-24" y="-4" width="48" height="8" rx="2" fill="#7a5237" transform="rotate(${a} 96 96) translate(38 96)"/>`).join('')
    + '<path d="M24 98A72 72 0 0 1 98 24M52 98A44 44 0 0 1 98 52" fill="none" stroke="#4a5672" stroke-width="7"/>',
  bridge: '<rect x="2" y="2" width="96" height="96" rx="16" fill="#bfe3f7"/><rect x="2" y="74" width="96" height="24" rx="10" fill="#58aedb"/><path d="M6 58Q50 -8 94 58" fill="none" stroke="#d8483c" stroke-width="8"/><path d="M28 58V36M50 58V26M72 58V36" stroke="#d8483c" stroke-width="5"/><rect x="2" y="56" width="96" height="9" fill="#4a5672"/><rect x="22" y="65" width="11" height="22" fill="#8f97ab"/><rect x="67" y="65" width="11" height="22" fill="#8f97ab"/>',
  tunnel: '<rect x="2" y="2" width="96" height="96" rx="16" fill="#6f86c4"/><path d="M4 94L30 28L48 10L66 26L96 94z" fill="#8c97b4"/><path d="M22 48L30 28L48 10L66 26L76 48L64 40L50 50L36 40z" fill="#fff"/><path d="M28 96V72a22 22 0 0 1 44 0v24z" fill="#1c1a2c" stroke="#c9b59a" stroke-width="6"/><path d="M42 96l4-16M58 96l-4-16" stroke="#cdd6e6" stroke-width="4"/>',
};
let selected = null, drag = null;

function startBuild() {
  const kinds = [...G.world.gaps.map((g) => g.kind), ...CHAPTERS[G.n].decoys], R = rng(G.n * 31 + 7);
  for (let i = kinds.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [kinds[i], kinds[j]] = [kinds[j], kinds[i]]; }
  $('tray').replaceChildren(...kinds.map((kind) => {
    const b = document.createElement('button');
    b.className = 'piece'; b.dataset.kind = kind; b.setAttribute('aria-label', kind);
    b.innerHTML = `<svg viewBox="0 0 100 100">${ICON[kind]}</svg>`;
    b.addEventListener('pointerdown', (e) => grab(e, b));
    b.addEventListener('pointermove', moveDrag);
    b.addEventListener('pointerup', (e) => drop(e, false));
    b.addEventListener('pointercancel', (e) => drop(e, true));
    return b;
  }));
  selected = null; setMode('build'); frameGaps();
}

const toScreen = (p) => { const q = p.clone().project(camera); return { x: (q.x + 1) / 2 * innerWidth, y: (1 - q.y) / 2 * innerHeight }; };
function gapAt(x, y, kind, reach) { // nearest open gap to a screen point; one of the right kind wins if it's in reach
  let best = null, score = 1e9;
  for (const g of G.world.gaps) {
    if (g.filled) continue;
    const [a, b] = g.ends.map(toScreen), dx = b.x - a.x, dy = b.y - a.y;
    const t = Math.min(1, Math.max(0, ((x - a.x) * dx + (y - a.y) * dy) / (dx * dx + dy * dy || 1)));
    const d = Math.hypot(a.x + dx * t - x, a.y + dy * t - y);
    const w = d + (g.kind === kind ? 0 : 45);
    if (d < reach && w < score) { score = w; best = g; }
  }
  return best;
}
const reach = () => Math.max(75, Math.min(innerWidth, innerHeight) * 0.2);

function grab(e, b) {
  audio.unlock(); G.idle = 0; hideHand();
  if (drag || G.act || G.mode !== 'build') return;
  e.preventDefault(); b.setPointerCapture(e.pointerId);
  const r = b.getBoundingClientRect(), ghost = b.cloneNode(true);
  ghost.className = 'piece ghost'; ghost.style.width = `${r.width}px`;
  drag = { b, ghost, id: e.pointerId, home: r, x0: e.clientX, y0: e.clientY, moved: false, x: 0, y: 0 };
  $('ui').append(ghost); b.style.opacity = 0.25; moveDrag(e);
}
function moveDrag(e) {
  if (!drag || e.pointerId !== drag.id) return;
  G.idle = 0;
  if (Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0) > 12) drag.moved = true;
  const r = drag.home, lift = e.pointerType === 'mouse' ? 0 : 34; // keep the piece visible above the finger
  drag.x = e.clientX; drag.y = e.clientY - (drag.moved ? lift : 0);
  drag.ghost.style.left = `${drag.x - r.width / 2}px`; drag.ghost.style.top = `${drag.y - r.height / 2}px`;
}
function drop(e, cancelled) {
  if (!drag || e.pointerId !== drag.id) return;
  const d = drag; drag = null;
  const g = !cancelled && d.moved && G.mode === 'build' ? gapAt(d.x, d.y, d.b.dataset.kind, reach()) : null;
  if (g && g.kind === d.b.dataset.kind) { d.ghost.remove(); d.b.style.opacity = ''; fill(g, d.b); return; }
  d.ghost.classList.add('back'); d.ghost.style.left = `${d.home.left}px`; d.ghost.style.top = `${d.home.top}px`;
  setTimeout(() => { d.ghost.remove(); d.b.style.opacity = ''; if (g) shake(d.b); }, 360);
  if (!d.moved && !cancelled) select(d.b); // a tap picks a piece; then tap a gap
}
function select(b) { selected?.classList.remove('sel'); selected = selected === b ? null : b; selected?.classList.add('sel'); }
function shake(b) { b.classList.remove('shake'); void b.offsetWidth; b.classList.add('shake'); }
$('view').addEventListener('pointerdown', (e) => {
  audio.unlock(); G.idle = 0; hideHand();
  if (G.mode !== 'build' || !selected || G.act) return;
  const b = selected, g = gapAt(e.clientX, e.clientY, b.dataset.kind, reach());
  if (!g) return;
  if (g.kind === b.dataset.kind) fill(g, b); else shake(b);
});

function fill(g, b) {
  if (selected) select(selected);
  b.classList.add('used');
  g.filled = true; g.before.visible = false; g.made.visible = true; g.drop = 0; G.idle = 0;
  if (G.world.gaps.every((q) => q.filled)) G.act = { type: 'built', t: 0 };
}
function burst(p, n = 26, up = 9) {
  for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, r = 2 + Math.random() * 6; sparks.emit(p, V(Math.cos(a) * r, up * (0.5 + Math.random() * 0.8), Math.sin(a) * r), 0.22 + Math.random() * 0.22, 1.3, 14, COLORS[i % 5]); }
}

// Finds a view that shows every gap, above the tray.
const view = { pos: V(), look: V() };
function frameGaps() {
  const gaps = G.world.gaps, ends = gaps.flatMap((g) => g.ends), mid = new THREE.Box3().setFromPoints(ends).getCenter(V());
  const first = gaps[0].ends[0], last = gaps.at(-1).ends[1], along = last.clone().sub(first).setY(0).normalize();
  const side = V(-along.z, 0, along.x), portrait = innerHeight > innerWidth;
  const back = (portrait ? along.clone().addScaledVector(side, 0.25) : side.clone().addScaledVector(along, 0.6)).normalize(); // turned a little, so a hill shows its cliff
  const dir = V(0, portrait ? 1.35 : 0.95, 0).addScaledVector(back, -1).normalize();
  const cam = camera.clone(), top = 0.66, low = portrait ? -0.45 : -0.35, wide = portrait ? 0.76 : 0.7;
  for (let d = 30; d < 220; d += 2) {
    view.look.copy(mid);
    for (let k = 0; k < 4; k++) { // slide until the gaps sit in the middle of the free space
      view.pos.copy(view.look).addScaledVector(dir, d); cam.position.copy(view.pos); cam.lookAt(view.look); cam.updateMatrixWorld();
      const q = ends.map((p) => p.clone().project(cam)), xs = q.map((p) => p.x), ys = q.map((p) => p.y);
      const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
      if (k === 3) { if (x0 > -wide && x1 < wide && y0 > low && y1 < top) return; break; }
      const h = Math.tan(cam.fov * Math.PI / 360) * d, right = V(1, 0, 0).applyQuaternion(cam.quaternion), fwd = V(-dir.x, 0, -dir.z).normalize();
      view.look.addScaledVector(right, (x0 + x1) / 2 * h * cam.aspect).addScaledVector(fwd, ((y0 + y1) / 2 - (top + low) / 2) * h / dir.y);
    }
  }
}

// After a quiet spell a hand shows what to do.
function hideHand() { $('hand').classList.remove('on'); }
function buildHint() {
  if (G.idle < 5 || drag || G.act) return;
  const g = G.world.gaps.find((q) => !q.filled), b = g && [...$('tray').children].find((q) => q.dataset.kind === g.kind && !q.classList.contains('used'));
  if (!b) return;
  const r = b.getBoundingClientRect(), to = toScreen(g.center), t = Math.min(1, ((G.idle - 5) % 2.4) / 1.6), e = t * t * (3 - 2 * t), h = $('hand');
  h.classList.add('on'); h.style.left = `${r.left + r.width / 2 + (to.x - r.left - r.width / 2) * e - 22}px`; h.style.top = `${r.top + r.height / 2 + (to.y - r.top - r.height / 2) * e - 4}px`;
}

// ---- drive ----
function setLever(v) {
  G.lever = Math.min(1, Math.max(0, v));
  const room = $('lever').clientHeight - 74;
  $('knob').style.bottom = `${G.lever * room}px`; $('fill').style.height = `${G.lever * room + 30}px`;
  $('mark').style.bottom = `${CURVE_MAX / MAX * room + 34}px`; $('lever').classList.toggle('fast', !G.free && G.lever * MAX > CURVE_MAX);
  $('lever').setAttribute('aria-valuenow', Math.round(G.lever * 100));
}
let leverId = null;
const leverMove = (e) => { const r = $('lever').getBoundingClientRect(); const v = (r.bottom - 42 - e.clientY) / (r.height - 84); setLever(v < 0.06 ? 0 : v); G.idle = 0; };
$('lever').addEventListener('pointerdown', (e) => { audio.unlock(); e.preventDefault(); if (G.act || leverId !== null) return; leverId = e.pointerId; $('lever').setPointerCapture(leverId); leverMove(e); });
$('lever').addEventListener('pointermove', (e) => { if (e.pointerId === leverId) leverMove(e); });
for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) $('lever').addEventListener(t, (e) => { if (e.pointerId === leverId) leverId = null; });

// The horn cord: pull the ring down and it sounds until you let go.
const PULL = 80;
let cordId = null, cordY = 0, pull = 0;
function setPull(k) {
  if (k > 0 && G.mode !== 'drive') k = 0;
  pull = k; $('cord').style.transform = k ? `translateY(${k * PULL}px)` : ''; $('cord').classList.toggle('on', k > 0);
  if (k > 0) { audio.hornOn(); audio.hornPull(k); } else audio.hornOff();
}
function letGo() { cordId = null; setPull(0); }
$('whistle').addEventListener('pointerdown', (e) => {
  audio.unlock(); e.preventDefault(); if (cordId !== null || G.mode !== 'drive') return;
  cordId = e.pointerId; cordY = e.clientY; $('whistle').setPointerCapture(cordId); setPull(0.25); // a grab already tugs it a bit
});
$('whistle').addEventListener('pointermove', (e) => { if (e.pointerId === cordId) setPull(Math.min(1, Math.max(0.25, 0.25 + (e.clientY - cordY) / PULL))); });
for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) $('whistle').addEventListener(t, (e) => { if (e.pointerId === cordId) letGo(); });
addEventListener('blur', letGo);
document.addEventListener('visibilitychange', () => { if (document.hidden) letGo(); });
addEventListener('pointerup', () => audio.unlock()); // iPhones only allow sound once a touch ends
let hornPuff = 0;
function blowing(dt) { // steam from the whistle, and the reindeer hop along
  if (!pull) return;
  hornPuff -= dt;
  if (hornPuff <= 0) { hornPuff = 0.07; steam.emit(train.engine.localToWorld(V(0, 3.6, 0)), V(Math.random() - 0.5, 5 + pull * 4, Math.random() - 0.5), 0.35 + pull * 0.3, 0.8); }
  for (const st of G.world.stops) if (st.type === 'cross' && st.going) st.hurry = 1.5;
}
addEventListener('keyup', (e) => { if (e.key === ' ') letGo(); });
addEventListener('keydown', (e) => {
  if (G.mode !== 'drive') return;
  if (e.key === ' ' && !e.repeat) { e.preventDefault(); setPull(1); }
  if (!G.act && e.key === 'ArrowUp') setLever(G.lever + 0.1);
  if (!G.act && e.key === 'ArrowDown') setLever(G.lever - 0.1);
  if (e.key === 'ArrowLeft') choose(0);
  if (e.key === 'ArrowRight') choose(1);
});

function startDrive() { setMode('drive'); leverId = null; setLever(0); }

// Who hops on (or, at the workshop, off), one after another.
function arrive(st) {
  st.done = true; G.v = 0; $('lever').classList.remove('up', 'down'); leverId = null; setLever(0); audio.play('steam-burst', 0.5);
  for (const x of [-1.3, 1.3]) for (let i = 0; i < 5; i++) steam.emit(train.engine.localToWorld(V(x, 0.8, 2 - i * 0.5)), V((Math.random() - 0.5) * 2, 1, (Math.random() - 0.5) * 2), 0.7, 1.4);
  const hops = [];
  if (st.workshop) {
    [...train.slots.kids, ...train.slots.toys].filter((q) => q.item).forEach((q, i) => {
      const spot = G.path.at(st.pose ? G.s - 4 - i * 1.25 : 0), right = V(-Math.cos(spot.h), 0, Math.sin(spot.h));
      hops.push({ m: q.item, seat: q, off: true, to: V(spot.x, spot.y + 0.98, spot.z).addScaledVector(right, 3.8 + (i % 2) * 1.4) });
    });
  } else for (const m of st.waiting) {
    const seat = train.slots[G.ch.load].find((q) => !q.item); if (!seat) break;
    seat.item = m; m.userData.busy = true; hops.push({ m, seat });
  }
  st.rim.visible = false;
  G.act = { type: 'hop', hops, t: 0, gap: st.workshop ? 0.3 : 0.75, st };
}
function runHops(act, dt) {
  act.t += dt; let busy = false;
  act.hops.forEach((h, i) => {
    const t = (act.t - 0.8 - i * act.gap) / 0.7;
    if (t < 0) { busy = true; return; }
    if (h.over) return;
    if (!h.from) {
      scene.attach(h.m); h.from = h.m.position.clone(); h.turn = h.m.rotation.y;
      audio.play('coal-shovel', 0.25, 1.5, 1.62, 0.25);
    }
    const to = h.off ? h.to : h.seat.g.localToWorld(h.seat.p.clone()), k = Math.min(1, t);
    h.m.position.lerpVectors(h.from, to, k); h.m.position.y += Math.sin(k * Math.PI) * 2.6;
    if (k < 1) { busy = true; return; }
    h.over = true; burst(to.clone().add(V(0, 1, 0)), 7, 6);
    if (h.off) { h.seat.item = null; G.world.group.attach(h.m); } else { h.seat.g.add(h.m); h.m.position.copy(h.seat.p); h.m.rotation.set(0, 0, 0); }
  });
  return !busy && act.t > 1 + act.hops.length * act.gap + 0.5;
}
function finish() {
  G.act = null; setMode('done'); $('stars').textContent = CHAPTERS[G.n].aurora || G.n === CHAPTERS.length - 1 ? '🎄⭐🎄' : '⭐';
  if (G.n + 1 > doneCount) { doneCount = G.n + 1; localStorage.setItem('cee-done', doneCount); }
  audio.play('whistle-c', 0.6);
}

// ---- free drive ----
async function startFree(id) {
  const data = FREE[id], ch = CHAPTERS.find((c) => c.id === id);
  if (!data.heights) {
    $('lands').classList.add('wait');
    await fetch(`places/free-${id}.bin`).then((r) => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); }).then((b) => { data.heights = new Int16Array(b); }).catch((e) => console.warn('landscape', id, e));
    $('lands').classList.remove('wait');
  }
  if (G.mode !== 'title') return; // went somewhere else while it was loading
  $('lands').classList.remove('on');
  const net = buildNetwork(data), e = net.edges[3];
  G.free = new Route(net, e.id, Math.max(40, e.length - 110)); // coming up to a switch
  enter({ ...ch, place: data, load: 'kids', trees: 700 }, net, 40 + CHAPTERS.indexOf(ch));
  G.path = G.free; G.s = G.free.start; train.place(G.path, G.s, 0, 0);
  G.map = new RailMap(net, data, G.world.marks);
  startDrive(); showFork();
}
function bigMap(on) { if (on) { letGo(); leverId = null; } document.body.toggleAttribute('data-map', on); }
function drawMap() { if (!G.free || G.mode !== 'drive') return; const big = document.body.hasAttribute('data-map'); G.map.draw($(big ? 'bigmap' : 'minimap'), G.free, G.s, G.time, big); }
$('minimap').addEventListener('pointerdown', (e) => { e.preventDefault(); audio.unlock(); bigMap(true); });
$('bigmap').addEventListener('pointerdown', (e) => { e.preventDefault(); bigMap(false); });
function showFork() {
  const f = G.free, side = f.set[f.next];
  $('left').classList.toggle('on', side === 0); $('right').classList.toggle('on', side === 1);
  $('fork').classList.toggle('near', f.left < NEAR);
  for (const a of G.world.arrows) a.m.visible = a.node === f.next && a.side === side;
}
function choose(side) {
  audio.unlock(); G.idle = 0; if (!G.free || G.mode !== 'drive' || G.free.left >= NEAR) return;
  if (G.free.set[G.free.next] !== side) audio.play('coal-shovel', 0.8, 1.1, 1.62, 0.35); // the switch clunks over
  G.free.choose(side); G.free.follow(G.s); showFork();
}
$('left').addEventListener('pointerdown', (e) => { e.preventDefault(); choose(0); });
$('right').addEventListener('pointerdown', (e) => { e.preventDefault(); choose(1); });

function driveFree(dt) {
  const route = G.free, slope = route.at(G.s).y - route.at(G.s - 6).y, steep = Math.max(-0.35, Math.min(0.35, slope * 0.3));
  G.climb += (Math.max(0, Math.min(1, slope / 1.5)) - G.climb) * Math.min(1, dt * 3);
  G.v += Math.min(Math.max(G.lever * FREE_MAX * (1 - steep) - G.v, -7 * dt), 3.2 * dt);
  if (G.lever === 0 && G.v < 0.05) G.v = 0;
  $('lever').classList.remove('down'); $('lever').classList.toggle('up', G.lever === 0 && G.v === 0 && G.idle > 1.5);
  const moved = G.v * dt, was = route.next, far = route.left >= NEAR; G.s += moved; route.follow(G.s);
  if (route.next !== was || far !== (route.left >= NEAR)) showFork();
  if (G.v === 0) { // stopping at a station is up to the driver; then the children hop on
    const here = route.global(G.s), st = G.world.stops.find((q) => !q.done && Math.abs(q.s - here) < q.zone + 4);
    if (st && G.lever === 0 && train.slots.kids.some((q) => !q.item)) arrive(st);
  }
  return moved;
}

function drive(dt) {
  if (G.free) return driveFree(dt);
  const { path, world } = G;
  let target = G.lever * MAX;
  const piece = path.pieces.find((p) => G.s - 3 < p.s1) || path.pieces.at(-1);
  const slope = path.at(G.s).y - path.at(G.s - 6).y; target *= 1 - Math.max(-0.35, Math.min(0.35, slope * 0.3)); // slower up, faster down
  G.climb += (Math.max(0, Math.min(1, slope / 1.5)) - G.climb) * Math.min(1, dt * 3);
  G.v += Math.min(Math.max(target - G.v, -7 * dt), 3.2 * dt);

  // Rolling downhill towards a turn it eases off to its normal top speed, so it can still slow itself in the turn.
  const turn = path.pieces.find((p) => p.kind === 'curve' && p.s0 >= G.s);
  if (turn) G.v = Math.min(G.v, Math.sqrt(MAX ** 2 + 2 * 5 * (turn.s0 - G.s)));
  // Too fast in a turn: the train rocks and eases itself down to a safe speed. It never crashes.
  if (path.pieces.find((p) => G.s < p.s1)?.kind === 'curve' && G.v > CURVE_MAX) {
    train.wobble = Math.max(train.wobble, 0.8); G.v = Math.max(CURVE_MAX, G.v - 9 * dt);
  }

  const st = world.stops.find((q) => !q.done); G.stop = st;
  const bend = path.pieces.find((p) => p.kind === 'curve' && p.s1 > G.s);
  let warn = !!bend && bend.s0 - G.s < 42 && G.lever * MAX > CURVE_MAX;
  if (st) {
    const left = st.s - G.s;
    if (st.type === 'cross') {
      if (left < 32) st.going = true;
      if (st.t >= 1) st.done = true;
    }
    if (!st.done) {
      G.v = Math.min(G.v, Math.sqrt(Math.max(0, 2 * 5 * (left - 0.15)))); // the train always stops in time by itself
      warn ||= left < 34 && G.lever > 0.3 && G.v > 3;
      if (st.type !== 'cross' && (left < 0.5 || (left < st.zone && G.lever === 0 && G.v < 0.05))) { arrive(st); warn = false; }
    }
  }
  if (G.lever === 0 && G.v < 0.05) G.v = 0;
  const crossing = st && st.type === 'cross' && !st.done && st.s - G.s < 2;
  $('lever').classList.toggle('down', warn);
  $('lever').classList.toggle('up', !G.act && G.lever === 0 && G.v === 0 && G.idle > 1.5 && !crossing);
  const before = G.s; G.s = Math.min(path.length - 1, G.s + G.v * dt);
  for (const g of world.gaps) if (G.s > g.piece.s0 + 4 && !G.crossed.has(g)) { G.crossed.add(g); if (g.kind !== 'tunnel') burst(g.center.clone().add(V(0, 1, 0)), 20); }
  return G.s - before;
}

// ---- every frame ----
let puffAt = 0, idlePuff = 0;
function update(dt) {
  G.time += dt; G.idle += dt;
  let moved = 0;
  const { world, path } = G;
  for (const g of world.gaps) {
    if (g.drop < 1) {
      const was = g.drop; g.drop = Math.min(1, g.drop + dt * 1.9);
      const t = g.drop, y = t < 0.65 ? 12 * (1 - (t / 0.65) ** 2) : Math.sin((t - 0.65) / 0.35 * Math.PI) * 0.9; g.made.position.y = y;
      if (was < 0.65 && t >= 0.65) { burst(g.center.clone().add(V(0, 1, 0))); audio.play('coal-shovel', 0.9, 0.9, 1.62, 0.5); }
    }
    g.strip.material.opacity = 0.78 + Math.sin(G.time * 5) * 0.18;
  }
  for (const f of world.anim) f(G.time);
  for (const st of world.stops) if (st.type === 'cross') {
    st.hurry = Math.max(0, (st.hurry || 0) - dt);
    if (st.going && st.t < 1) st.t = Math.min(1, st.t + dt / 6.5 * (st.hurry ? 2 : 1));
    st.place(G.time);
  }
  if (G.mode === 'build') {
    buildHint();
    if (G.act?.type === 'built') { const t0 = G.act.t; G.act.t += dt; if (t0 < 0.9 && G.act.t >= 0.9) audio.play('whistle-a', 0.7); if (G.act.t > 1.9) { G.act = null; startDrive(); } }
  } else if (G.mode === 'drive') {
    if (G.act?.type === 'hop') {
      if (runHops(G.act, dt)) { if (G.act.st.type === 'end') finish(); else { G.act = null; G.idle = 0; audio.play('whistle-b', 0.6); } }
    } else moved = drive(dt);
    blowing(dt); $('lever').classList.toggle('off', !!G.act);
  } else if (G.mode === 'done' && Math.random() < dt * 5) burst(train.engine.localToWorld(V((Math.random() - 0.5) * 24, 5 + Math.random() * 5, (Math.random() - 0.8) * 24)), 10, 4);

  train.light.intensity = G.mode === 'build' ? 40 : 200;
  train.place(path, G.s, moved, dt);
  // steam
  puffAt += moved; idlePuff += dt;
  if (puffAt > 1.7 - G.climb * 0.5 || (moved === 0 && idlePuff > 0.7)) {
    puffAt = 0; idlePuff = 0; const a = path.at(G.s);
    if (!world.hills.some((h) => Math.hypot(h.x - a.x, h.z - a.z) < 12)) steam.emit(train.chimney(), V(Math.sin(a.h) * G.v * 0.35, 3.4, Math.cos(a.h) * G.v * 0.35), moved ? 0.6 + G.v * 0.03 + G.climb * 0.45 : 0.45, 1.7);
  }
  steam.update(dt); sparks.update(dt);
  const live = G.mode === 'drive', r = G.v / MAX;
  audio.loop('chuff-a', live && G.v > 0.3 ? 0.25 + r * 0.4 + G.climb * 0.25 : 0, 0.5 + r * 0.9);
  audio.loop('air-pump', live && G.v <= 0.3 ? 0.14 : 0);

  moveCamera(dt);
  snow(dt, camera.position, G.time);
  sky.g.position.set(camera.position.x, 0, camera.position.z);
  if (sky.aurora.visible) sky.aurora.material.uniforms.t.value = G.time;
}

const side = (a, d, up) => V(a.x - Math.cos(a.h) * d, a.y + up, a.z + Math.sin(a.h) * d);
function moveCamera(dt) {
  const { path } = G, portrait = innerHeight > innerWidth; let pos, look, k = 2.2;
  if (G.mode === 'build' && !(G.act?.t > 1.3)) { pos = view.pos; look = view.look; k = 3; } else if (G.mode === 'title' || G.mode === 'loading') {
    const a = path.at(G.s - 5), w = Math.sin(G.time * 0.15) * 4; pos = side(path.at(G.s + 10 + w), portrait ? 15 : 12, 5); look = side(a, portrait ? 0 : -1, portrait ? 0.5 : 2);
  } else if (G.act?.type === 'hop' || G.mode === 'done') {
    const end = G.act?.st.type === 'end' || G.mode === 'done';
    pos = side(path.at(G.s + (end ? 3 : -3)), portrait ? 21 : 16, portrait ? 11 : 8); look = side(path.at(G.s - (end ? 9 : 13)), 0, 2.5);
  } else {
    const inside = Math.max(0, ...G.world.hills.map((h) => { const a = path.at(G.s - 8); return 1 - Math.max(0, Math.hypot(h.x - a.x, h.z - a.z) - 19) / 14; }));
    const t = Math.min(1, inside), b = path.at(G.s - 17 + t * 4);
    pos = side(b, (portrait ? 3.5 : 5) * (1 - t), (portrait ? 10.5 : 8.5) * (1 - t) + 5.6 * t); look = side(path.at(G.s + 9), portrait ? 2.2 * (1 - t) : 0, 1.6 + t * 1.4); k = 5;
  }
  const f = snapCam ? 1 : 1 - Math.exp(-k * dt); snapCam = false;
  camPos.lerp(pos, f); camLook.lerp(look, f);
  if (G.mode !== 'build') camPos.y = Math.max(camPos.y, G.world.ground(camPos.x, camPos.z) + 2);
  camera.position.copy(camPos); camera.lookAt(camLook); camera.updateMatrixWorld();
}

function resize() {
  renderer.setSize(innerWidth, innerHeight, false);
  camera.aspect = innerWidth / innerHeight; camera.fov = camera.aspect < 1 ? 64 : 50; camera.updateProjectionMatrix();
  if (G.mode === 'build') frameGaps();
  setLever(G.lever);
}
addEventListener('resize', resize);

$('play').onclick = () => { audio.unlock(); startChapter(Math.min(doneCount, CHAPTERS.length - 1)); };
$('home').onclick = () => { audio.unlock(); showTitle(); };
$('next').onclick = () => { audio.unlock(); if (G.n + 1 < CHAPTERS.length) startChapter(G.n + 1); else showTitle(); };
$('freeplay').onclick = () => { audio.unlock(); $('lands').classList.add('on'); };
$('lands').onclick = (e) => { if (e.target === $('lands')) $('lands').classList.remove('on'); };
$('lands').append(...Object.keys(FREE).map((id) => { const b = document.createElement('button'); b.textContent = CHAPTERS.find((c) => c.id === id).icon; b.dataset.id = id; b.setAttribute('aria-label', `Free drive: ${id}`); b.onclick = () => { audio.unlock(); startFree(id); }; return b; }));
const muteIcon = () => { $('mute').textContent = audio.isMuted() ? '🔇' : '🔊'; };
$('mute').onclick = () => { audio.unlock(); audio.toggleMute(); muteIcon(); };
$('info').onclick = () => $('credits').showModal();
addEventListener('contextmenu', (e) => e.preventDefault());
muteIcon(); resize();
// the heights of the real landscapes; without them those levels get made-up hills
await Promise.all(Object.entries(PLACES).map(([id, p]) => fetch(`places/${id}.bin`).then((r) => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); })
  .then((b) => { p.heights = new Int16Array(b); }).catch((e) => console.warn('landscape', id, e))));
showTitle();

let last = performance.now();
function frame(now) { const dt = Math.min(0.05, (now - last) / 1000); last = now; if (!G.paused) { update(dt); renderer.render(scene, camera); drawMap(); } requestAnimationFrame(frame); }
requestAnimationFrame(frame);

// for the tests: step time without waiting for frames
window.game = { G, train, startFree, choose, audio, CURVE_MAX, MAX, CHAPTERS, startChapter, toScreen, setLever, info: renderer.info,
  step(seconds) { for (let t = 0; t < seconds; t += 1 / 30) update(1 / 30); }, draw() { renderer.render(scene, camera); drawMap(); } };
