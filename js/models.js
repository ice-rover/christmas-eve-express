// Everything that stands in the snow: people, reindeer, toys, houses, and the train itself.
import * as THREE from 'three';
import { Kit, solid, glow } from './kit.js';

const COATS = ['#e0433f', '#2f8fd8', '#f2b33d', '#3da85b', '#b565d9', '#ef7f3a', '#e86fa4', '#36b5b0'];
const SKIN = ['#f3c9a5', '#8d5a3b', '#d9a06f', '#5f3b28'];

export function child(i) {
  const c = COATS[i % COATS.length], hat = COATS[(i + 3) % COATS.length], skin = SKIN[i % SKIN.length];
  return new Kit()
    .cyl(0.13, 0.13, 0.5, '#33405e', -0.17, 0.25, 0).cyl(0.13, 0.13, 0.5, '#33405e', 0.17, 0.25, 0)
    .cyl(0.28, 0.48, 0.95, c, 0, 0.95, 0).cyl(0.3, 0.3, 0.18, hat, 0, 1.46, 0)
    .cyl(0.1, 0.12, 0.6, c, -0.48, 1.1, 0, 0, 0, -0.5).cyl(0.1, 0.12, 0.6, c, 0.48, 1.1, 0, 0, 0, 0.5)
    .ball(0.4, skin, 0, 1.85, 0).ball(0.06, '#222', -0.14, 1.9, 0.37).ball(0.06, '#222', 0.14, 1.9, 0.37)
    .cone(0.43, 0.6, hat, 0, 2.38, 0).ball(0.14, '#fff', 0, 2.7, 0).mesh();
}

export function toy(i) {
  const k = new Kit();
  if (i % 4 === 1) { // teddy
    k.ball(0.5, '#a9713f', 0, 0.5, 0).ball(0.38, '#b9804b', 0, 1.2, 0).ball(0.15, '#a9713f', -0.3, 1.52, 0).ball(0.15, '#a9713f', 0.3, 1.52, 0)
      .ball(0.15, '#ecd0a6', 0, 1.12, 0.32).ball(0.05, '#222', -0.13, 1.3, 0.35).ball(0.05, '#222', 0.13, 1.3, 0.35);
  } else if (i % 4 === 3) { // spinning top
    k.cone(0.6, 0.8, '#2f8fd8', 0, 0.4, 0, Math.PI).cyl(0.6, 0.6, 0.18, '#f2b33d', 0, 0.88, 0).cyl(0.3, 0.6, 0.3, '#e0433f', 0, 1.1, 0).cyl(0.07, 0.07, 0.5, '#fff', 0, 1.45, 0);
  } else { // present
    const c = COATS[(i * 3 + 1) % COATS.length], r = COATS[(i * 3 + 4) % COATS.length];
    k.box(1.1, 0.95, 1.1, c, 0, 0.48, 0).box(1.14, 0.99, 0.22, r, 0, 0.48, 0).box(0.22, 0.99, 1.14, r, 0, 0.48, 0)
      .ball(0.2, r, -0.18, 1.08, 0).ball(0.2, r, 0.18, 1.08, 0);
  }
  return k.mesh();
}

export function reindeer(red) {
  const b = '#9a6a43', d = '#6e4729', k = new Kit();
  for (const [x, z] of [[-0.35, 0.8], [0.35, 0.8], [-0.35, -0.8], [0.35, -0.8]]) k.cyl(0.12, 0.1, 1.5, d, x, 0.75, z);
  k.add(new THREE.SphereGeometry(0.75, 12, 8).scale(0.85, 0.85, 1.6), b, 0, 1.9, 0).cyl(0.26, 0.4, 1.3, b, 0, 2.7, 1.1, 0.5)
    .add(new THREE.SphereGeometry(0.42, 12, 8).scale(0.85, 0.85, 1.4), b, 0, 3.35, 1.6).ball(red ? 0.2 : 0.14, red ? '#ff3b30' : '#2a1a12', 0, 3.3, 2.2)
    .ball(0.07, '#111', -0.3, 3.5, 1.8).ball(0.07, '#111', 0.3, 3.5, 1.8).ball(0.22, '#fff', 0, 2.2, -1.2).cyl(0.36, 0.42, 0.2, '#d0312d', 0, 2.5, 1, 0.5);
  for (const s of [-1, 1]) {
    k.cyl(0.05, 0.08, 1.2, '#e6cfa4', s * 0.45, 4.15, 1.4, 0, 0, -s * 0.5).cyl(0.04, 0.06, 0.6, '#e6cfa4', s * 0.85, 4.35, 1.5, 0.6, 0, -s * 0.9)
      .cyl(0.04, 0.06, 0.6, '#e6cfa4', s * 0.5, 4.5, 1.25, -0.6);
  }
  return k.mesh();
}

export function santa() {
  return new Kit().cyl(0.3, 0.3, 0.6, '#222', -0.35, 0.3, 0).cyl(0.3, 0.3, 0.6, '#222', 0.35, 0.3, 0).cyl(0.6, 1.15, 2, '#d0312d', 0, 1.5, 0)
    .cyl(1.17, 1.2, 0.28, '#fff', 0, 0.6, 0).cyl(0.99, 1.02, 0.25, '#222', 0, 1.25, 0).box(0.4, 0.3, 0.1, '#ffd75e', 0, 1.25, 1)
    .ball(0.62, '#f3c9a5', 0, 2.95, 0).add(new THREE.SphereGeometry(0.6, 12, 8).scale(1, 1.15, 0.7), '#fff', 0, 2.55, 0.32)
    .ball(0.13, '#e88', 0, 2.98, 0.62).ball(0.07, '#111', -0.22, 3.12, 0.56).ball(0.07, '#111', 0.22, 3.12, 0.56)
    .cyl(0.64, 0.66, 0.25, '#fff', 0, 3.3, 0).cone(0.6, 1.1, '#d0312d', 0, 3.9, 0).ball(0.2, '#fff', 0, 4.45, 0)
    .cyl(0.2, 0.26, 1.3, '#d0312d', -1.1, 2.6, 0, 0, 0, 0.6).ball(0.25, '#fff', -1.5, 3.2, 0).cyl(0.2, 0.26, 1.2, '#d0312d', 0.95, 1.7, 0, 0, 0, 0.5).mesh();
}

export function treeGeo() {
  return new Kit().cyl(0.3, 0.4, 1.4, '#5b3d28', 0, 0.7, 0)
    .cone(2.1, 2.8, '#1f5c43', 0, 2.5, 0).cone(1.7, 2.4, '#26694c', 0, 4, 0).cone(1.2, 2.1, '#2c7655', 0, 5.4, 0)
    .cone(1.15, 1.2, '#eef5ff', 0, 4.75, 0).cone(0.78, 1.4, '#f6faff', 0, 5.95, 0).cone(1.35, 0.9, '#dfeafb', 0, 3.4, 0).geometry();
}

function gable(w, h, d) {
  const s = new THREE.Shape([new THREE.Vector2(-w / 2, 0), new THREE.Vector2(w / 2, 0), new THREE.Vector2(0, h)]);
  return new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false }).translate(0, 0, -d / 2);
}

// A cosy building, front towards +z.
export function house(wall, w = 6, h = 4, d = 6, roof = '#f4f8ff', lights = true) {
  const g = new THREE.Group(), k = new Kit(), l = new Kit();
  k.box(w, h + 2, d, wall, 0, h / 2 - 1, 0).add(gable(w, w * 0.5, d), wall, 0, h, 0);
  const a = Math.atan2(w * 0.5, w / 2), len = Math.hypot(w * 0.5, w / 2) + 0.9;
  for (const s of [-1, 1]) k.box(len, 0.5, d + 1.2, roof, s * (w / 4 + 0.1), h + w * 0.25 + 0.2, 0, 0, 0, -s * a);
  k.box(0.9, 2.4, 0.9, '#8d5548', w * 0.25, h + w * 0.45, -d * 0.2).box(1.1, 0.3, 1.1, '#fff', w * 0.25, h + w * 0.45 + 1.3, -d * 0.2);
  k.box(1.3, 2.2, 0.2, '#6a3626', 0, 1.1, d / 2 + 0.05).cyl(0.4, 0.4, 0.12, '#2f8a50', 0, 1.6, d / 2 + 0.2, Math.PI / 2);
  for (let x = -w / 2 + 1.1; x <= w / 2 - 1; x += (w - 2.2) / Math.max(1, Math.round((w - 2.2) / 3.4)))
    if (Math.abs(x) > 1) l.box(1.1, 1.2, 0.15, '#ffcf6a', x, h * 0.55, d / 2 + 0.05);
  for (const s of [-1, 1]) l.box(0.15, 1.2, 1.2, '#ffcf6a', s * (w / 2 + 0.03), h * 0.55, 0);
  if (lights) for (let i = 0; i <= w * 1.4; i++) { // fairy lights along the roof edge
    const t = i / (w * 1.4) * 2 - 1;
    l.ball(0.14, ['#ff5a4f', '#ffd75e', '#5ee07f', '#5ab8ff'][i % 4], t * (w / 2 + 0.2), h + (1 - Math.abs(t)) * w * 0.5 - 0.1, d / 2 + 0.65);
  }
  g.add(k.mesh(), l.mesh(glow));
  return g;
}

// Santa's toy workshop: a big house with glowing doors, a round window and a star.
export function workshop() {
  const g = house('#e0574a', 20, 9, 10), k = new Kit(), l = new Kit();
  k.box(6.4, 5.6, 0.3, '#fff', 0, 2.6, 5.05).cyl(2.1, 2.1, 0.3, '#fff', 0, 12.2, 5.05, Math.PI / 2);
  l.box(2.7, 5, 0.3, '#ffcf6a', -1.45, 2.5, 5.15).box(2.7, 5, 0.3, '#ffcf6a', 1.45, 2.5, 5.15).cyl(1.8, 1.8, 0.3, '#ffe6a0', 0, 12.2, 5.15, Math.PI / 2)
    .add(new THREE.OctahedronGeometry(1.5), '#ffe27a', 0, 21.2, 5);
  k.box(0.25, 3.6, 0.2, '#fff', 0, 12.2, 5.3).box(3.6, 0.25, 0.2, '#fff', 0, 12.2, 5.3);
  for (const x of [-4.4, 4.4]) for (let i = 0; i < 8; i++) k.cyl(0.4, 0.4, 0.8, i % 2 ? '#fff' : '#d0312d', x, i * 0.8, 5.6); // candy-stripe posts
  g.add(k.mesh(), l.mesh(glow));
  return g;
}

export function lamp() {
  const g = new THREE.Group();
  g.add(new Kit().cyl(0.1, 0.16, 3.4, '#26314d', 0, 1.7, 0).cone(0.5, 0.4, '#f4f8ff', 0, 4.25, 0).mesh(), new Kit().ball(0.36, '#ffdf8a', 0, 3.75, 0).mesh(glow));
  return g;
}

export function snowman() {
  return new Kit().ball(1.1, '#f6faff', 0, 0.9, 0).ball(0.8, '#f6faff', 0, 2.3, 0).ball(0.55, '#f6faff', 0, 3.35, 0).cone(0.12, 0.7, '#ff8a3c', 0, 3.35, 0.8, Math.PI / 2)
    .ball(0.08, '#222', -0.2, 3.5, 0.48).ball(0.08, '#222', 0.2, 3.5, 0.48).cyl(0.58, 0.58, 0.25, '#d0312d', 0, 2.9, 0).cyl(0.65, 0.65, 0.1, '#26314d', 0, 3.8, 0).cyl(0.42, 0.42, 0.7, '#26314d', 0, 4.2, 0).mesh();
}

export function christmasTree() {
  const g = new THREE.Group(), tree = new THREE.Mesh(treeGeo(), solid), l = new Kit();
  for (let i = 0; i < 34; i++) { const f = i / 34, a = i * 2.4, r = 2.15 * (1 - f) + 0.15; l.ball(0.13, ['#ff5a4f', '#ffd75e', '#5ee07f', '#5ab8ff'][i % 4], Math.cos(a) * r, 1.5 + f * 4.8, Math.sin(a) * r); }
  l.add(new THREE.OctahedronGeometry(0.5), '#ffe27a', 0, 6.8, 0);
  g.add(tree, l.mesh(glow)); g.scale.setScalar(1.6);
  return g;
}

export function boat() {
  const g = new THREE.Group();
  g.add(new Kit().box(3, 1.4, 8, '#c8322b', 0, 0.5, 0).cone(1.5, 3, '#c8322b', 0, 0.5, 5.2, Math.PI / 2).box(2.2, 1.8, 3, '#f4f8ff', 0, 2, -1.2).cyl(0.1, 0.1, 4, '#555e75', 0, 4, 1).mesh(),
    new Kit().box(2.3, 0.6, 2.2, '#ffcf6a', 0, 2.2, -1.2).ball(0.3, '#ffe27a', 0, 6, 1).ball(0.16, '#ff5a4f', 0, 4.8, 2.6).ball(0.16, '#5ee07f', 0, 4.8, -1).mesh(glow));
  return g;
}
export function gondola() {
  const g = new THREE.Group();
  g.add(new Kit().box(0.2, 2.2, 0.2, '#555e75', 0, -1, 0).box(3, 0.3, 4, '#f4f8ff', 0, -2.1, 0).box(2.8, 0.9, 3.8, '#e0433f', 0, -4.1, 0).box(2.9, 0.2, 3.9, '#ffd75e', 0, -3.6, 0).mesh(),
    new Kit().box(2.6, 1.4, 3.6, '#ffcf6a', 0, -2.9, 0).mesh(glow));
  return g;
}

// ---- the train ----
const WHEEL_R = 0.72;
function wheels(group, zs, r, list) {
  for (const z of zs) {
    const k = new Kit().cyl(r, r, 0.2, '#b3271f', 1, 0, 0, 0, 0, Math.PI / 2).cyl(r, r, 0.2, '#b3271f', -1, 0, 0, 0, 0, Math.PI / 2).cyl(0.1, 0.1, 2, '#333', 0, 0, 0, 0, 0, Math.PI / 2);
    for (const x of [-1.12, 1.12]) for (let a = 0; a < 3; a++) k.box(0.06, r * 1.7, 0.14, '#ffd75e', x, 0, 0, a * Math.PI / 3);
    const m = k.mesh(); m.position.set(0, r + 0.25, z); m.userData.r = r; group.add(m); list.push(m);
  }
}

export class Train {
  constructor(scene) {
    this.wheelList = []; this.cars = [];
    const green = '#1f7a4d', gold = '#ffd75e', dark = '#23283a', red = '#c8322b';
    // engine: 6.4 long, local z = 0 in the middle
    const e = new THREE.Group(), k = new Kit(), l = new Kit();
    k.box(2, 0.35, 6.2, dark, 0, 1.15, 0).cyl(0.95, 0.95, 3.7, green, 0, 2.25, 0.9, Math.PI / 2).cyl(0.98, 0.98, 0.3, dark, 0, 2.25, 2.85, Math.PI / 2);
    for (const z of [-0.3, 0.8, 1.9]) k.cyl(0.99, 0.99, 0.12, gold, 0, 2.25, z, Math.PI / 2);
    k.cyl(0.32, 0.28, 1, dark, 0, 3.6, 2.2).cyl(0.55, 0.34, 0.45, red, 0, 4.2, 2.2).ball(0.42, gold, 0, 3.15, 0.9).cyl(0.14, 0.2, 0.5, gold, 0, 3.3, 0);
    k.box(2.3, 1.5, 1.9, red, 0, 2, -2).box(0.16, 1.2, 0.16, red, 1.05, 3.2, -1.2).box(0.16, 1.2, 0.16, red, -1.05, 3.2, -1.2)
      .box(0.16, 1.2, 0.16, red, 1.05, 3.2, -2.8).box(0.16, 1.2, 0.16, red, -1.05, 3.2, -2.8).box(2.7, 0.22, 2.4, green, 0, 3.85, -2).box(2.5, 0.2, 2.2, '#f6faff', 0, 4.02, -2);
    k.box(2.3, 0.5, 0.3, red, 0, 1.05, 3.2).cone(1.15, 0.9, red, 0, 0.75, 3.3, 0.5).cyl(0.16, 0.16, 0.3, dark, -0.7, 1.15, 3.45, Math.PI / 2).cyl(0.16, 0.16, 0.3, dark, 0.7, 1.15, 3.45, Math.PI / 2);
    for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; k.ball(0.17, i % 3 ? '#2f9a58' : red, Math.cos(a) * 0.68, 2.25 + Math.sin(a) * 0.68, 3.05); } // a wreath on the front
    l.ball(0.34, '#fff3c4', 0, 2.25, 3.05).box(1.7, 0.9, 0.06, '#ffb84d', 0, 2.95, -2.92);
    e.add(k.mesh(), l.mesh(glow));
    const driver = new Kit().cyl(0.35, 0.45, 0.8, '#2d4f9e', 0, 2.6, -2).ball(0.36, '#8d5a3b', 0, 3.25, -2).cyl(0.36, 0.38, 0.22, '#2d4f9e', 0, 3.52, -2).mesh();
    e.add(driver);
    wheels(e, [-1.9, -0.4, 1.1], WHEEL_R, this.wheelList); wheels(e, [2.5], 0.5, this.wheelList);
    this.rods = [-1.25, 1.25].map((x) => { const m = new Kit().box(0.1, 0.18, 3.4, '#d7dde8').mesh(); m.position.x = x; e.add(m); return m; });
    this.light = new THREE.SpotLight('#ffe2a0', 260, 70, 0.55, 0.6, 1.4);
    this.light.position.set(0, 3, 3.4); this.light.target.position.set(0, 0, 20); e.add(this.light, this.light.target);
    this.engine = e; scene.add(e);
    this.cars.push({ g: e, off: 3.4, half: 2 });
    // tender
    const t = new THREE.Group();
    const tk = new Kit().box(2.1, 0.3, 3.2, dark, 0, 1.1, 0).box(2.2, 1.2, 3, green, 0, 1.8, 0).box(2.24, 0.15, 3.04, gold, 0, 2.3, 0);
    for (let i = 0; i < 16; i++) tk.ball(0.35, '#15171f', ((i * 7) % 5 - 2) * 0.38, 2.4 + (i % 3) * 0.12, ((i * 3) % 7 - 3) * 0.4);
    t.add(tk.mesh()); wheels(t, [-0.9, 0.9], 0.5, this.wheelList); scene.add(t);
    this.cars.push({ g: t, off: 8.7, half: 1.1 });
    // two open carriages for children, then a toy wagon
    this.slots = { kids: [], toys: [] };
    [['#c8322b', 'kids'], ['#2d62b3', 'kids'], ['#8a5a35', 'toys']].forEach(([c, what], n) => {
      const g = new THREE.Group(), b = new Kit(), w = new Kit();
      b.box(2.2, 0.3, 4.8, dark, 0, 1.1, 0).box(0.16, 1, 4.8, c, 1.1, 1.75, 0).box(0.16, 1, 4.8, c, -1.1, 1.75, 0).box(2.3, 1, 0.16, c, 0, 1.75, 2.35).box(2.3, 1, 0.16, c, 0, 1.75, -2.35)
        .box(0.26, 0.14, 4.95, gold, 1.1, 2.3, 0).box(0.26, 0.14, 4.95, gold, -1.1, 2.3, 0).box(0.2, 0.25, 1.4, '#888', 0, 1, 2.9);
      if (what === 'kids') b.box(1.9, 0.4, 0.7, '#e9c48b', 0, 1.4, 0.8).box(1.9, 0.4, 0.7, '#e9c48b', 0, 1.4, -1.3);
      for (let i = 0; i < 9; i++) for (const x of [-1.22, 1.22]) w.ball(0.11, ['#ff5a4f', '#ffd75e', '#5ee07f', '#5ab8ff'][i % 4], x, 2.08 - (i % 2) * 0.1, -2.1 + i * 0.52);
      g.add(b.mesh(), w.mesh(glow)); wheels(g, [-1.5, 1.5], 0.5, this.wheelList); scene.add(g);
      this.cars.push({ g, off: 13.1 + n * 5.5, half: 1.5 });
      const spots = what === 'kids' ? [[-0.5, 1.1, 0.9], [0.5, 1.1, 0.9], [-0.5, 1.1, -1.2], [0.5, 1.1, -1.2]]
        : [[-0.5, 1.3, 1.4], [0.5, 1.3, 1.4], [-0.5, 1.3, 0], [0.5, 1.3, 0], [-0.5, 1.3, -1.4], [0.5, 1.3, -1.4], [0, 2.2, 0.8], [0, 2.2, -0.7], [0, 3.1, 0]];
      for (const p of spots) this.slots[what].push({ g, p: new THREE.Vector3(...p), item: null });
    });
    this.dist = 0; this.wobble = 0; this.time = 0;
  }
  // fill the first n seats (what was picked up in earlier chapters)
  setLoad(kids, toys) {
    for (const [what, n] of [['kids', kids], ['toys', toys]]) this.slots[what].forEach((sl, i) => {
      if (sl.item) { sl.item.removeFromParent(); sl.item = null; }
      if (i < n) { sl.item = what === 'kids' ? child(i) : toy(i); sl.item.position.copy(sl.p); sl.g.add(sl.item); }
    });
  }
  place(path, s, moved, dt) {
    this.dist += moved; this.time += dt; this.wobble = Math.max(0, this.wobble - dt * 0.8);
    this.cars.forEach((c, i) => {
      const a = path.at(s - c.off + c.half), b = path.at(s - c.off - c.half);
      c.g.position.set((a.x + b.x) / 2, (a.y + b.y) / 2 + 0.28, (a.z + b.z) / 2);
      c.g.rotation.set(-Math.atan2(a.y - b.y, c.half * 2), Math.atan2(a.x - b.x, a.z - b.z),
        Math.sin(this.time * 15 - i) * 0.1 * this.wobble + Math.sin(this.dist * 1.3 - i) * 0.008, 'YXZ');
    });
    for (const w of this.wheelList) w.rotation.x += moved / w.userData.r;
    const a = this.wheelList[0].rotation.x;
    for (const r of this.rods) r.position.set(r.position.x, WHEEL_R + 0.25 + Math.cos(a) * 0.35, -0.4 + Math.sin(a) * 0.35);
  }
  chimney() { return this.engine.localToWorld(new THREE.Vector3(0, 4.5, 2.2)); }
}
