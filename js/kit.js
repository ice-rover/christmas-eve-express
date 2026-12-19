// Little helpers: build a model out of coloured shapes, merged into one mesh (one draw call).
import * as THREE from 'three';

export const solid = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
export const glow = new THREE.MeshBasicMaterial({ vertexColors: true });

export function rng(seed) {
  return () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

export class Kit {
  constructor() { this.geos = []; }
  add(geo, color, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
    const g = geo.index ? geo.toNonIndexed() : geo;
    g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz)).setPosition(x, y, z));
    this.geos.push([g, new THREE.Color(color)]);
    return this;
  }
  box(w, h, d, color, ...pose) { return this.add(new THREE.BoxGeometry(w, h, d), color, ...pose); }
  cyl(top, bottom, h, color, ...pose) { return this.add(new THREE.CylinderGeometry(top, bottom, h, 14), color, ...pose); }
  cone(r, h, color, ...pose) { return this.add(new THREE.ConeGeometry(r, h, 9), color, ...pose); }
  ball(r, color, ...pose) { return this.add(new THREE.SphereGeometry(r, 12, 8), color, ...pose); }
  geometry() {
    const n = this.geos.reduce((a, [g]) => a + g.attributes.position.count, 0);
    const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3);
    let o = 0;
    for (const [g, c] of this.geos) {
      pos.set(g.attributes.position.array, o * 3);
      nor.set(g.attributes.normal.array, o * 3);
      for (let i = 0; i < g.attributes.position.count; i++) c.toArray(col, (o + i) * 3);
      o += g.attributes.position.count;
    }
    const out = new THREE.BufferGeometry();
    out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    out.setAttribute('color', new THREE.BufferAttribute(col, 3));
    return out;
  }
  mesh(mat = solid) { return new THREE.Mesh(this.geometry(), mat); }
}

// Pulls a cross-section (list of [side, up]) along path samples i0..i1.
export function sweep(pts, i0, i1, profile, closed = true) {
  const ring = (p) => profile.map(([a, b]) => [p.x - Math.cos(p.h) * a, p.y + b, p.z + Math.sin(p.h) * a]);
  const v = [];
  const m = closed ? profile.length : profile.length - 1;
  for (let i = i0; i < i1; i += 2) {
    const A = ring(pts[i]), B = ring(pts[Math.min(i1, i + 2)]);
    for (let j = 0; j < m; j++) {
      const k = (j + 1) % profile.length;
      v.push(...A[j], ...B[j], ...A[k], ...A[k], ...B[j], ...B[k]);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
  g.computeVertexNormals();
  return g;
}

// A pool of little balls: steam puffs and sparkles.
export class Puffs {
  constructor(scene, count, mat) {
    this.mesh = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 8, 6), mat, count);
    this.mesh.frustumCulled = false;
    this.items = Array.from({ length: count }, () => ({ t: 1, life: 1, p: new THREE.Vector3(), v: new THREE.Vector3(), size: 0, g: 0 }));
    this.next = 0;
    const white = new THREE.Color('#fff');
    for (let i = 0; i < count; i++) this.mesh.setColorAt(i, white);
    scene.add(this.mesh);
  }
  emit(p, v, size, life, gravity = 0, color = null) {
    const i = this.next; this.next = (i + 1) % this.items.length;
    const it = this.items[i];
    it.p.copy(p); it.v.copy(v); it.size = size; it.life = life; it.t = 0; it.g = gravity;
    if (color) { this.mesh.setColorAt(i, new THREE.Color(color)); this.mesh.instanceColor.needsUpdate = true; }
  }
  clear() { for (const it of this.items) it.t = it.life; }
  update(dt) {
    const m = new THREE.Matrix4();
    this.items.forEach((it, i) => {
      let k = 0;
      if (it.t < it.life) {
        it.t += dt; it.v.y -= it.g * dt; it.p.addScaledVector(it.v, dt);
        const f = Math.min(1, it.t / it.life);
        k = it.size * (it.g ? 1 - f : Math.sin(Math.PI * Math.pow(f, 0.55)) * (0.5 + f));
      }
      m.makeScale(k, k, k).setPosition(it.p);
      this.mesh.setMatrixAt(i, m);
    });
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}
