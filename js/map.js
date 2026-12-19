// The free-drive map. Small: a round one that turns with the train, so ahead is always up.
// Big: the whole railway, turned whichever way fills the screen better.
const FAR = 400, PX = 2.5; // land drawn past the railway; map units per picture pixel
const CARS = ['#2d62b3', '#c8322b', '#1f7a4d'];

// net from buildNetwork, place with { grid, heights, houses }, marks [{ icon, x, z, stop }]
export class RailMap {
  constructor(net, place, marks) {
    this.net = net; this.marks = marks;
    const all = [...net.pts, ...marks], xs = all.map((p) => p.x), zs = all.map((p) => p.z), min = (l) => l.reduce((a, b) => Math.min(a, b)), max = (l) => l.reduce((a, b) => Math.max(a, b));
    const b = this.box = { x0: min(xs), x1: max(xs), z0: min(zs), z1: max(zs) };
    this.mid = { x: (b.x0 + b.x1) / 2, z: (b.z0 + b.z1) / 2 };
    this.land = place.heights ? this.paint(place) : null;
    this.rails = new Path2D();
    for (const e of net.edges) for (let i = e.i0; ; i = Math.min(i + 8, e.i1)) { const p = net.pts[i]; if (i === e.i0) this.rails.moveTo(p.x, p.z); else this.rails.lineTo(p.x, p.z); if (i === e.i1) break; }
    this.nodes = Object.entries(net.outs).filter(([, l]) => l.length > 1).map(([name, l]) => ({ name, ...net.pts[l[0].i0] }));
  }
  paint({ grid, heights, houses }) { // snowy hills with their shadows, blue water, little houses
    const { x0, z0, nx, nz, cell } = grid, b = this.box, cv = document.createElement('canvas');
    const w = cv.width = Math.ceil((b.x1 - b.x0 + FAR * 2) / PX), h = cv.height = Math.ceil((b.z1 - b.z0 + FAR * 2) / PX), c = cv.getContext('2d'), img = c.createImageData(w, h);
    const high = (x, z) => {
      const fx = Math.min(nx - 1.001, Math.max(0, (x - x0) / cell)), fz = Math.min(nz - 1.001, Math.max(0, (z - z0) / cell)), i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j, k = j * nx + i;
      return ((heights[k] * (1 - u) + heights[k + 1] * u) * (1 - v) + (heights[k + nx] * (1 - u) + heights[k + nx + 1] * u) * v) / 40;
    };
    for (let j = 0, o = 0; j < h; j++) for (let i = 0; i < w; i++, o += 4) {
      const x = b.x0 - FAR + i * PX, z = b.z0 - FAR + j * PX, y = high(x, z);
      if (y < -0.3) img.data.set([62, 134, 200, 255], o);
      else {
        const dx = (high(x + 4, z) - high(x - 4, z)) / 8, dz = (high(x, z + 4) - high(x, z - 4)) / 8; // light from the top left
        const light = Math.max(0.42, Math.min(1.06, 0.92 - (dx + dz) * -0.35 / Math.sqrt(1 + dx * dx + dz * dz)));
        const rock = Math.max(0, Math.min(1, (Math.hypot(dx, dz) - 0.8) / 0.8));
        img.data.set([(222 - rock * 92) * light, (233 - rock * 92) * light, (252 - rock * 78) * light, 255], o);
      }
    }
    c.putImageData(img, 0, 0); c.fillStyle = '#c0685a';
    for (const [x, z] of houses) c.fillRect((x - b.x0 + FAR) / PX - 1.5, (z - b.z0 + FAR) / PX - 1.5, 3, 3);
    return cv;
  }
  // the way the train will go: the rest of this line, up to the next switch and down the chosen side
  ahead(route, s) {
    const out = [], q = route.here; let e = q.e, i = e.i0 + Math.round((s - q.a) * 2), last = false;
    for (let n = 0; n < 12; n++) {
      for (; i < e.i1; i += 8) out.push(this.net.pts[i]);
      out.push(this.net.pts[e.i1]); if (last) break;
      const next = this.net.outs[e.to]; last = next.length > 1; e = last ? next[route.set[e.to]] : next[0]; i = e.i0;
    }
    return out;
  }
  view(route, s, w, h, big) {
    const p = route.at(s);
    if (!big) return { x: p.x, z: p.z, a: p.h + Math.PI, k: Math.min(w, h) / 270, px: w / 2, py: h * 0.64 };
    const b = this.box, pad = 34, wide = b.x1 - b.x0, tall = b.z1 - b.z0, fit = (p1, p2) => Math.min((w - pad * 2) / p1, (h - pad * 2) / p2), k0 = fit(wide, tall), k1 = fit(tall, wide);
    return { x: this.mid.x, z: this.mid.z, a: k1 > k0 ? Math.PI / 2 : 0, k: Math.max(k0, k1), px: w / 2, py: h / 2 };
  }
  draw(canvas, route, s, time, big) {
    const r = Math.min(2, devicePixelRatio || 1), w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return;
    if (canvas.width !== Math.round(w * r) || canvas.height !== Math.round(h * r)) { canvas.width = Math.round(w * r); canvas.height = Math.round(h * r); }
    const c = canvas.getContext('2d'), v = this.view(route, s, w, h, big), u = 1 / v.k; // u = one screen pixel in map units
    c.setTransform(r, 0, 0, r, 0, 0); c.fillStyle = '#b9c7e6'; c.fillRect(0, 0, w, h);
    c.translate(v.px, v.py); c.rotate(v.a); c.scale(v.k, v.k); c.translate(-v.x, -v.z); c.lineJoin = c.lineCap = 'round';
    if (this.land) c.drawImage(this.land, this.box.x0 - FAR, this.box.z0 - FAR, this.land.width * PX, this.land.height * PX);
    const line = (path, color, width) => { c.strokeStyle = color; c.lineWidth = width * u; c.stroke(path); };
    line(this.rails, '#ffffff', big ? 10 : 8); line(this.rails, '#4a3526', big ? 5 : 4);
    const way = new Path2D(); this.ahead(route, s).forEach((p, i) => (i ? way.lineTo(p.x, p.z) : way.moveTo(p.x, p.z)));
    line(way, '#0b6b33', big ? 11 : 9); line(way, '#4dff7c', big ? 7 : 6);
    const dot = (p, size, fill, edge, ew) => { c.beginPath(); c.arc(p.x, p.z, size * u, 0, 7); c.fillStyle = fill; c.fill(); if (edge) { c.strokeStyle = edge; c.lineWidth = ew * u; c.stroke(); } };
    for (const n of this.nodes) { const on = n.name === route.next; dot(n, on ? (big ? 9 : 7) + Math.sin(time * 5) * 1.5 : big ? 6 : 5, on ? '#4dff7c' : '#ffffff', '#12224b', 2.5); }
    for (const m of this.marks) { // pictures stay upright
      const size = (big ? 15 : 11) + (m.stop && !m.stop.done ? Math.sin(time * 4) * 1.2 : 0);
      if (m.stop) dot(m, size, m.stop.done ? '#5ee07f' : '#ffd75e', '#ffffff', 2);
      c.save(); c.translate(m.x, m.z); c.rotate(-v.a); c.scale(u, u); c.font = `${Math.round(size * (m.stop ? 1.25 : 1.6))}px system-ui, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#000'; c.fillText(m.icon, 0, 1); c.restore();
    }
    const gap = (big ? 12 : 11) * u; // the train, drawn large: carriages, then the engine pointing ahead
    CARS.forEach((color, i) => dot(route.at(s - gap * (3.4 - i)), big ? 6 : 5.5, color, '#ffffff', 2));
    const p = route.at(s); c.save(); c.translate(p.x, p.z); c.rotate(Math.PI - p.h); c.scale(u * (big ? 1.25 : 1.1), u * (big ? 1.25 : 1.1));
    c.beginPath(); c.moveTo(0, -15); c.lineTo(9, -2); c.lineTo(9, 9); c.lineTo(-9, 9); c.lineTo(-9, -2); c.closePath(); c.fillStyle = '#e0433f'; c.strokeStyle = '#ffffff'; c.lineWidth = 5; c.stroke(); c.fill();
    c.beginPath(); c.arc(0, 0, 4, 0, 7); c.fillStyle = '#ffd75e'; c.fill(); c.restore();
  }
}
