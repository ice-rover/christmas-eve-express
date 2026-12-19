// Builds one chapter's scenery: snowy ground, railway, bridges, tunnels, stations, trees.
import * as THREE from 'three';
import { Kit, solid, glow, sweep, rng } from './kit.js';
import { child, toy, reindeer, santa, treeGeo, house, lamp, snowman, christmasTree, workshop } from './models.js';

let slowMap = null;
function slowTexture() { // a turtle: slow down, a turn is coming
  if (slowMap) return slowMap;
  const cv = document.createElement('canvas'); cv.width = cv.height = 128; const x = cv.getContext('2d');
  const dot = (c, a, b, r, s = r) => { x.fillStyle = c; x.beginPath(); x.ellipse(a, b, r, s, 0, 0, 7); x.fill(); };
  x.fillStyle = '#ffe27a'; x.fillRect(0, 0, 128, 128);
  for (const a of [42, 76]) dot('#4f9a4a', a, 88, 9, 12);
  dot('#4f9a4a', 101, 62, 14, 13); dot('#111', 105, 58, 3.5); dot('#2f6b3a', 58, 70, 36, 25); dot('#3f8a4c', 58, 66, 29, 18);
  for (const a of [42, 58, 74]) dot('#2f6b3a', a, 66, 5, 6);
  slowMap = new THREE.CanvasTexture(cv); slowMap.colorSpace = THREE.SRGBColorSpace; return slowMap;
}
let signMap = null;
function signTexture() { // a reindeer head, drawn
  if (signMap) return signMap;
  const cv = document.createElement('canvas'); cv.width = cv.height = 128; const x = cv.getContext('2d');
  x.fillStyle = '#ffe27a'; x.fillRect(0, 0, 128, 128); x.strokeStyle = '#5a3a20'; x.lineWidth = 7; x.lineCap = 'round'; x.beginPath();
  for (const s of [-1, 1]) for (const [a, b, c, d] of [[12, 52, 34, 18], [24, 36, 46, 34], [18, 44, 12, 22]]) { x.moveTo(64 + s * a, b); x.lineTo(64 + s * c, d); }
  x.stroke(); x.fillStyle = '#8a5a35'; x.beginPath(); x.ellipse(64, 76, 22, 32, 0, 0, 7); x.ellipse(38, 60, 14, 7, 0.4, 0, 7); x.ellipse(90, 60, 14, 7, -0.4, 0, 7); x.fill();
  x.fillStyle = '#111'; x.beginPath(); x.arc(55, 68, 4, 0, 7); x.arc(73, 68, 4, 0, 7); x.fill(); x.fillStyle = '#ff3b30'; x.beginPath(); x.arc(64, 98, 10, 0, 7); x.fill();
  signMap = new THREE.CanvasTexture(cv); signMap.colorSpace = THREE.SRGBColorSpace; return signMap;
}
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const WALLS = ['#b5523f', '#5d7fa8', '#c98d4b', '#7b9a6a', '#a86a8a', '#d4b483'];
const ARCH_W = 3.6, ARCH_H = 3.4;

export function buildWorld(ch, path, seed) {
  const R = rng(seed * 977 + 5), group = new THREE.Group(), { pts, pieces } = path;
  const bridges = pieces.filter((p) => p.code === 'B').map((p) => path.at((p.s0 + p.s1) / 2));
  const hills = pieces.filter((p) => p.code === 'T').map((p) => path.at((p.s0 + p.s1) / 2));
  const onBridge = new Uint8Array(pts.length);
  for (const p of pieces) if (p.code === 'B') onBridge.fill(1, p.i0 + 1, p.i1);
  const near = (x, z) => { // distance to the line, and to the line without its bridges
    let best = 1e9, land = 1e9, i = 0;
    for (let j = 0; j < pts.length; j += 2) {
      const d = (pts[j].x - x) ** 2 + (pts[j].z - z) ** 2;
      if (d < best) { best = d; i = j; }
      if (!onBridge[j] && d < land) land = d;
    }
    return { d: Math.sqrt(best), land: Math.sqrt(land), y: pts[i].y };
  };
  const bumps = (x, z) => (Math.sin(x * 0.045 + seed) + Math.sin(z * 0.038 + seed * 2) + Math.sin((x + z) * 0.021) + Math.sin((x - z) * 0.08) * 0.4) / 3.4 + 0.55;
  const ground = (x, z) => {
    const n = near(x, z);
    let h = n.y - 0.35 + smooth(6, 50, n.d) * ch.hill * bumps(x, z) * 1.6;
    for (const b of bridges) h -= (h - (b.y - 5)) * (1 - smooth(26, 40, Math.hypot(x - b.x, z - b.z))) * smooth(4.2, 8.8, n.land);
    return h;
  };

  // ---- ground ----
  const box = new THREE.Box2();
  for (const p of pts) box.expandByPoint(new THREE.Vector2(p.x, p.z));
  box.expandByScalar(120);
  const size = box.getSize(new THREE.Vector2()), mid = box.getCenter(new THREE.Vector2()), cell = 2.6;
  const plane = new THREE.PlaneGeometry(size.x, size.y, Math.ceil(size.x / cell), Math.ceil(size.y / cell)).rotateX(-Math.PI / 2).translate(mid.x, 0, mid.y);
  const gp = plane.attributes.position;
  for (let i = 0; i < gp.count; i++) gp.setY(i, ground(gp.getX(i), gp.getZ(i)));
  plane.computeVertexNormals();
  group.add(new THREE.Mesh(plane, new THREE.MeshLambertMaterial({ color: '#e9f1ff' })));
  for (const b of bridges) {
    const ice = new THREE.Mesh(new THREE.CircleGeometry(42, 40).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: '#7fc4e8', emissive: '#16405f' }));
    ice.position.set(b.x, b.y - 3.4, b.z); group.add(ice);
  }

  // ---- railway ----
  const railMat = new THREE.MeshLambertMaterial({ color: '#cdd6e6', emissive: '#39435a', side: THREE.DoubleSide });
  const bedMat = new THREE.MeshLambertMaterial({ color: '#7c8296', side: THREE.DoubleSide });
  const sleeper = new THREE.BoxGeometry(3.3, 0.16, 0.6), sleeperMat = new THREE.MeshLambertMaterial({ color: '#6b4630' });
  function railway(i0, i1) {
    const g = new THREE.Group();
    for (const x of [-0.95, 0.95]) g.add(new THREE.Mesh(sweep(pts, i0, i1, [[x - 0.1, 0], [x - 0.1, 0.26], [x + 0.1, 0.26], [x + 0.1, 0]]), railMat));
    g.add(new THREE.Mesh(sweep(pts, i0, i1, [[-2.7, -0.75], [-1.9, -0.08], [1.9, -0.08], [2.7, -0.75]], false), bedMat));
    const n = Math.floor((i1 - i0) / 3), im = new THREE.InstancedMesh(sleeper, sleeperMat, n), o = new THREE.Object3D();
    for (let k = 0; k < n; k++) { const p = pts[i0 + 1 + k * 3]; o.position.set(p.x, p.y, p.z); o.rotation.y = p.h; o.updateMatrix(); im.setMatrixAt(k, o.matrix); }
    im.computeBoundingSphere(); g.add(im);
    return g;
  }
  const atPose = (obj, p, side = 0, up = 0, turn = 0) => { obj.position.set(p.x - Math.cos(p.h) * side, p.y + up, p.z + Math.sin(p.h) * side); obj.rotation.y = p.h + turn; return obj; };

  function bridge(p) {
    const k = new Kit(), red = '#d8483c';
    for (const x of [-2.5, 2.5]) {
      k.box(0.35, 0.5, 18.4, red, x, -0.15, 0);
      for (let i = 0; i < 12; i++) {
        const z0 = -9 + i * 1.5, f = (z) => 4.6 * (1 - (z / 9) ** 2), a = f(z0), b = f(z0 + 1.5);
        k.box(0.35, 0.4, Math.hypot(1.5, b - a) + 0.1, red, x, (a + b) / 2, z0 + 0.75, -Math.atan2(b - a, 1.5));
        if (i && i % 2 === 0) k.box(0.18, a, 0.18, '#ffd9a0', x, a / 2, z0);
      }
    }
    k.box(5, 0.3, 18, '#8d5d3d', 0, -0.35, 0);
    for (const z of [-5, 5]) k.box(4.6, 5, 1.6, '#8f97ab', 0, -2.9, z).box(5.2, 0.4, 2, '#f4f8ff', 0, -0.7, z);
    return atPose(k.mesh(), p);
  }
  function hillMesh(open) {
    const s = new THREE.Shape();
    const prof = [[-26, -4], [-23, 3], [-18, 7], [-13, 12], [-7, 14], [-1, 18], [5, 15.5], [11, 13], [16, 8], [22, 4], [26, -4]];
    s.moveTo(...prof[0]); for (const q of prof.slice(1)) s.lineTo(...q);
    if (open) {
      const h = new THREE.Path(); h.moveTo(-ARCH_W, -1); h.lineTo(-ARCH_W, ARCH_H); h.absarc(0, ARCH_H, ARCH_W, Math.PI, 0, true); h.lineTo(ARCH_W, -1); h.closePath(); s.holes.push(h);
    }
    const geo = new THREE.ExtrudeGeometry(s, { depth: 18, bevelEnabled: false, curveSegments: 10 }).translate(0, 0, -9);
    const cap = new THREE.MeshLambertMaterial({ color: '#8c97b4' }), side = new THREE.MeshLambertMaterial({ color: '#f2f7ff' });
    const g = new THREE.Group(); g.add(new THREE.Mesh(geo, [cap, side]));
    const k = new Kit(), l = new Kit();
    // snow drifts soften the cliff faces
    for (const z of [-9, 9]) for (const [x, y, r] of [[-20, 1, 6], [-12, 0, 5], [12, 0, 5.4], [20, 1, 6.2], [-8, -1, 3.6], [8.2, -1, 3.8]]) k.ball(r, '#eaf2ff', x, y, z);
    for (const q of prof.slice(2, -2)) k.ball(2.6, '#fbfdff', q[0], q[1] - 1, 7.4).ball(2.6, '#fbfdff', q[0], q[1] - 1, -7.4);
    if (open) {
      for (const z of [-9.2, 9.2]) for (let i = 0; i <= 12; i++) {
        const a = Math.PI * i / 12; k.box(1.3, 1, 0.9, i % 2 ? '#c9b59a' : '#b09a7e', Math.cos(a) * (ARCH_W + 0.4), ARCH_H + Math.sin(a) * (ARCH_W + 0.4), z, 0, 0, a);
        if (i < 4) for (const x of [-1, 1]) k.box(1.3, 0.95, 0.9, i % 2 ? '#c9b59a' : '#b09a7e', x * (ARCH_W + 0.4), i * 1 - 0.4, z);
      }
      const tube = new THREE.Mesh(sweepArch(), new THREE.MeshLambertMaterial({ color: '#59506b', side: THREE.DoubleSide })); g.add(tube);
      for (let z = -7; z <= 7; z += 3.5) for (const x of [-1, 1]) l.ball(0.22, '#ffcf6a', x * (ARCH_W - 0.25), 3.6, z);
    }
    g.add(k.mesh()); if (open) g.add(l.mesh(glow));
    else { // a painted glowing doorway: a tunnel goes here
      const a = new THREE.Shape(); a.moveTo(-ARCH_W, 0.2); a.lineTo(-ARCH_W, ARCH_H); a.absarc(0, ARCH_H, ARCH_W, Math.PI, 0, true); a.lineTo(ARCH_W, 0.2);
      const door = new THREE.ShapeGeometry(a, 10);
      for (const z of [-9.15, 9.15]) {
        const rim = new THREE.Mesh(door, new THREE.MeshBasicMaterial({ color: '#ffa800', side: THREE.DoubleSide })); rim.position.z = z; g.add(rim);
        const dark = new THREE.Mesh(door, new THREE.MeshBasicMaterial({ color: '#241f3a', side: THREE.DoubleSide })); dark.position.z = z * 1.012; dark.scale.set(0.84, 0.9, 1); g.add(dark);
      }
    }
    return g;
  }
  function sweepArch() {
    const prof = [[-1, -1], [-1, 0], ...Array.from({ length: 9 }, (_, i) => [-Math.cos(Math.PI * i / 8), i]), [1, 0], [1, -1]]
      .map(([x, t], i, a) => [x * (ARCH_W - 0.06), i === 0 || i === a.length - 1 ? -0.4 : i === 1 || i === a.length - 2 ? ARCH_H : ARCH_H + Math.sin(Math.PI * t / 8) * (ARCH_W - 0.06)]);
    return sweep([-9, -6, -3, 0, 3, 6, 9].flatMap((z) => [{ x: 0, y: 0, z, h: 0 }, { x: 0, y: 0, z, h: 0 }]).slice(0, 13), 0, 12, prof, false);
  }

  // Finished pieces; the gaps start hidden with a glowing strip in their place.
  const gaps = [], done = [];
  let from = 0;
  for (const p of pieces) {
    const c = path.at((p.s0 + p.s1) / 2);
    const extra = p.code === 'B' ? bridge(c) : p.code === 'T' ? atPose(hillMesh(true), c) : null;
    if (!p.gap) { if (extra) group.add(extra); continue; }
    if (p.i0 > from) group.add(railway(from, p.i0));
    from = p.i1;
    const made = new THREE.Group(); made.add(railway(p.i0, p.i1)); if (extra) made.add(extra); made.visible = false; group.add(made);
    const before = new THREE.Group();
    const strip = new THREE.Mesh(sweep(pts, p.i0 + 1, p.i1 - 1, [[-2.6, 0.3], [2.6, 0.3]], false),
      new THREE.MeshBasicMaterial({ color: '#ffa800', transparent: true, opacity: 0.8, side: THREE.DoubleSide, depthTest: false, depthWrite: false }));
    strip.renderOrder = 5; before.add(strip);
    if (p.code === 'T') before.add(atPose(hillMesh(false), c));
    group.add(before);
    gaps.push({ piece: p, kind: p.kind, center: new THREE.Vector3(c.x, c.y, c.z), made, before, strip, filled: false, drop: 1,
      ends: [p.i0, p.i1].map((i) => new THREE.Vector3(pts[i].x, pts[i].y, pts[i].z)) });
  }
  if (from < pts.length - 1) group.add(railway(from, pts.length - 1));

  // ---- stations, crossings ----
  const stops = [], keepOut = hills.map((h) => ({ x: h.x, z: h.z, r: 30 }));
  const anim = [];
  for (let i = 0; i < pieces.length; i++) {
    const p = pieces[i];
    if ((p.code === 'P' || p.code === 'E') && pieces[i + 1]?.code === p.code) {
      const end = p.code === 'E', a = path.at(p.s1), plat = new THREE.Group();
      plat.add(new Kit().box(5, 1.2, 24, '#a7907a', 0, 0.2, 0).box(5.2, 0.25, 24.2, '#f4f8ff', 0, 0.85, 0).mesh());
      const rim = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.3, 24.2), new THREE.MeshBasicMaterial({ color: '#ffd23e' })); rim.position.set(2.5, 0.9, 0); plat.add(rim);
      for (const z of [-11, 11]) { const q = lamp(); q.position.set(-2, 0.9, z); plat.add(q); }
      group.add(atPose(plat, a, 4.9)); // local +x of the platform points at the train
      const ws = end && ch.aurora;
      const b = ws ? workshop() : house(WALLS[(seed + i) % WALLS.length], 9, 4.5, 6);
      group.add(atPose(b, a, ws ? -15 : -10.5, -0.3, -Math.PI / 2));
      if (ws) {
        for (const dz of [-15, 15]) { const t = house('#3f7f5c', 7, 12, 7); group.add(atPose(t, path.at(p.s1 + dz), -15, -0.3, -Math.PI / 2)); }
        const sa = santa(); group.add(atPose(sa, path.at(p.s1 + 2), 5.4, 0.95, Math.PI / 2)); sa.scale.setScalar(1.15); anim.push((t) => { sa.rotation.z = Math.sin(t * 3) * 0.06; });
        for (let n = 0; n < 3; n++) group.add(atPose(reindeer(n === 0), path.at(p.s1 + 12 + n * 3.4), 11, -0.2, 0.4));
      }
      if (end) group.add(atPose(christmasTree(), path.at(p.s1 + 13), -8, -0.3));
      else { const sm = snowman(); group.add(atPose(sm, path.at(p.s1 + 14), -7, -0.3, -Math.PI / 2 - 0.8)); }
      keepOut.push({ x: a.x, z: a.z, r: ws ? 32 : 21 });
      // who is waiting
      const waiting = [];
      if (!end && ch.load) for (let n = 0; n < (ch.load === 'kids' ? 4 : 3); n++) {
        const m = ch.load === 'kids' ? child(n + seed) : toy(n + seed * 3);
        group.add(atPose(m, path.at(p.s1 + 2 - n * 3), 4.6, 0.98, -Math.PI / 2 * 0.4)); waiting.push(m);
        if (ch.load === 'kids') anim.push((t) => { if (m.parent === group && !m.userData.busy) m.position.y = a.y + 0.98 + Math.abs(Math.sin(t * 4 + n)) * 0.35; });
      }
      stops.push({ type: end ? 'end' : 'station', s: p.s1 + 10, zone: 15, rim, waiting, pose: a, workshop: ws });
      i++;
    } else if (p.code === 'X') {
      const c = path.at((p.s0 + p.s1) / 2), herd = [];
      for (let n = 0; n < 4; n++) { const r = reindeer(n === 0); r.scale.setScalar(n === 3 ? 0.65 : 1); group.add(r); herd.push(r); }
      for (const side of [-4.4, 4.4]) { // a picture sign: reindeer ahead
        const sg = new Kit().cyl(0.1, 0.1, 3, '#555e75', 0, 1.5, 0).cyl(1.35, 1.35, 0.12, '#e0433f', 0, 3.6, 0, Math.PI / 2).mesh();
        const face = new THREE.Mesh(new THREE.CircleGeometry(1.2, 24), new THREE.MeshBasicMaterial({ map: signTexture() })); face.position.set(0, 3.6, 0.08); sg.add(face); group.add(atPose(sg, path.at(p.s0 - 3), side, -0.2, Math.PI));
      }
      keepOut.push({ x: c.x, z: c.z, r: 15 });
      const st = { type: 'cross', s: p.s0 - 1, zone: 6, herd, t: 0, going: false, pose: c };
      st.place = (time) => herd.forEach((r, n) => {
        const side = -9 - n * 3.6 + st.t * 34, walking = st.going && st.t < 1;
        const x = Math.min(side, 12 + (3 - n) * 3.2);
        atPose(r, c, x, 0, -Math.PI / 2); r.position.y = (Math.abs(x) < 5 ? c.y : c.y - 0.25) + (walking ? Math.abs(Math.sin(time * 9 + n)) * 0.3 : 0);
      });
      stops.push(st);
    }
  }

  // turtle signs before every turn
  pieces.forEach((p, i) => {
    if (p.kind !== 'curve' || pieces[i - 1]?.kind === 'curve') return;
    for (const back of [4, 16]) {
      const q = path.at(p.s0 - back), side = p.code === 'L' ? 4.4 : -4.4; // on the outside of the turn
      if (hills.concat(bridges).some((h) => Math.hypot(h.x - q.x, h.z - q.z) < 14)) continue;
      const sg = new Kit().cyl(0.1, 0.1, 3, '#555e75', 0, 1.5, 0).cyl(1.35, 1.35, 0.12, '#e0433f', 0, 3.6, 0, Math.PI / 2).mesh();
      const face = new THREE.Mesh(new THREE.CircleGeometry(1.2, 24), new THREE.MeshBasicMaterial({ map: slowTexture() })); face.position.set(0, 3.6, 0.08); sg.add(face);
      group.add(atPose(sg, q, side, -0.2, Math.PI));
    }
  });

  // ---- scatter ----
  const free = (x, z, r) => near(x, z).d > 6 + r && !keepOut.some((k) => Math.hypot(k.x - x, k.z - z) < k.r + r) && !bridges.some((b) => Math.hypot(b.x - x, b.z - z) < 40 + r);
  const spot = (spread, r) => { // somewhere beside the line
    for (let tries = 0; tries < 30; tries++) {
      const p = pts[Math.floor(R() * pts.length)], d = (6 + r + R() ** 1.6 * spread) * (R() < 0.5 ? -1 : 1);
      const x = p.x - Math.cos(p.h) * d, z = p.z + Math.sin(p.h) * d;
      if (free(x, z, r)) return { x, z, p, d };
    }
    return null;
  };
  for (let i = 0; i < ch.houses; i++) {
    const q = spot(26, 5); if (!q) continue;
    const b = house(WALLS[i % WALLS.length], 5 + R() * 2.5, 3.2 + R() * 1.6, 5 + R() * 2);
    b.position.set(q.x, ground(q.x, q.z) - 0.2, q.z); b.rotation.y = q.p.h + (q.d > 0 ? Math.PI / 2 : -Math.PI / 2) + (R() - 0.5) * 0.5;
    group.add(b); keepOut.push({ x: q.x, z: q.z, r: 5 });
  }
  const trees = new THREE.InstancedMesh(treeGeo(), solid, ch.trees), o = new THREE.Object3D();
  let n = 0;
  for (let i = 0; i < ch.trees; i++) {
    const q = spot(70, 1.6); if (!q) continue;
    o.position.set(q.x, ground(q.x, q.z) - 0.2, q.z); o.rotation.y = R() * 6; o.scale.setScalar(0.7 + R() * 0.9); o.updateMatrix(); trees.setMatrixAt(n++, o.matrix);
  }
  trees.count = n; trees.computeBoundingSphere(); group.add(trees);
  // far mountains
  const mk = new Kit();
  for (let i = 0; i < 26; i++) {
    const a = i / 26 * Math.PI * 2, rx = size.x / 2 + 30, rz = size.y / 2 + 30, h = 35 + R() * 45;
    mk.cone(40 + R() * 20, h, '#8ea3d0', mid.x + Math.cos(a) * rx, h / 2 - 8, mid.y + Math.sin(a) * rz);
  }
  group.add(mk.mesh());

  group.traverse((m) => { if (m.isMesh && !m.isInstancedMesh && m.geometry) m.geometry.computeBoundingSphere(); });
  return { group, gaps, stops, hills, anim, ground,
    dispose() { group.removeFromParent(); group.traverse((m) => { if (m.isInstancedMesh) m.dispose(); m.geometry?.dispose(); }); } };
}

// ---- sky ----
export function buildSky(scene) {
  const g = new THREE.Group();
  const dome = new THREE.SphereGeometry(700, 24, 16), c = [], lo = new THREE.Color('#3d5aa0'), hi = new THREE.Color('#070f2b'), t = new THREE.Color();
  for (let i = 0; i < dome.attributes.position.count; i++) { t.copy(lo).lerp(hi, smooth(0, 0.5, dome.attributes.position.getY(i) / 700)); c.push(t.r, t.g, t.b); }
  dome.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
  g.add(new THREE.Mesh(dome, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false })));
  const R = rng(4), sp = [];
  for (let i = 0; i < 500; i++) { const a = R() * 6.283, y = 0.08 + R() * 0.9, r = Math.sqrt(1 - y * y); sp.push(Math.cos(a) * r * 650, y * 650, Math.sin(a) * r * 650); }
  g.add(new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(sp, 3)), new THREE.PointsMaterial({ color: '#fff', size: 2.2, sizeAttenuation: false, fog: false })));
  const moon = new THREE.Mesh(new THREE.SphereGeometry(30, 20, 14), new THREE.MeshBasicMaterial({ color: '#fff6d8', fog: false })); moon.position.set(230, 260, 520); g.add(moon);
  const aurora = new THREE.Mesh(new THREE.CylinderGeometry(600, 560, 260, 80, 1, true, -1.7, 3.4), new THREE.ShaderMaterial({
    uniforms: { t: { value: 0 } }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    vertexShader: 'varying vec2 u; void main(){ u=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `varying vec2 u; uniform float t; void main(){ float x=u.x*18.; float w=sin(x+t*.3)*.1+sin(x*2.3-t*.4)*.06;
      float b=smoothstep(.12+w,.3+w,u.y)*(1.-smoothstep(.3+w,.95,u.y)); b*=.55+.45*sin(x*7.+t+sin(x*3.)*2.); b*=smoothstep(0.,.15,u.x)*smoothstep(1.,.85,u.x);
      gl_FragColor=vec4(mix(vec3(.15,1.,.55),vec3(.6,.3,1.),u.y)*b*.75,1.); }` }));
  aurora.position.y = 200; g.add(aurora);
  scene.add(g);
  return { g, aurora };
}

export function buildSnow(scene, count = 900) {
  const R = rng(9), a = new Float32Array(count * 3); for (let i = 0; i < a.length; i++) a[i] = R() * 60 - 30;
  const cv = document.createElement('canvas'); cv.width = cv.height = 32; const x = cv.getContext('2d'), gr = x.createRadialGradient(16, 16, 0, 16, 16, 15);
  gr.addColorStop(0, '#fff'); gr.addColorStop(1, '#fff0'); x.fillStyle = gr; x.fillRect(0, 0, 32, 32);
  const pts = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(a, 3)),
    new THREE.PointsMaterial({ map: new THREE.CanvasTexture(cv), size: 0.38, transparent: true, depthWrite: false, opacity: 0.85 }));
  pts.frustumCulled = false; scene.add(pts);
  const wrap = (v, c) => v - Math.round((v - c) / 60) * 60;
  return (dt, cam, time) => {
    for (let i = 0; i < count; i++) {
      a[i * 3] = wrap(a[i * 3] + Math.sin(time + i) * dt * 0.8, cam.x); a[i * 3 + 1] = wrap(a[i * 3 + 1] - dt * (2.4 + i % 5 * 0.3), cam.y); a[i * 3 + 2] = wrap(a[i * 3 + 2], cam.z);
    }
    pts.geometry.attributes.position.needsUpdate = true;
  };
}
