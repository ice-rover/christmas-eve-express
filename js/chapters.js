// The chapters. A track is a list of pieces:
//   S straight · L/R 45° curve · B bridge · T tunnel · P platform (a pair = one stop) · X reindeer crossing · E the end station
// "*" in front = a gap the player fills. "+"/"-" after = the piece climbs/descends.
import { PLACES } from './places.js';

export const CHAPTERS = [
  { id: 'village', icon: '🏠', track: 'S S S S *S S L S S R S P P S S R S S L S S S S E E S S S',
    decoys: [], load: 'kids', trees: 130, houses: 26, hill: 3 },
  { id: 'forest', icon: '🌲', track: 'S S S S S *S S *R S S L S S P P S S L S S R S S R S S L S S E E S S S',
    decoys: ['bridge'], load: 'toys', trees: 480, houses: 2, hill: 4 },
  { id: 'lake', icon: '🌉', track: 'S S S S *L S *B S *R S S P P S S R S S L S B S S L S S E E S S S',
    decoys: ['straight'], load: 'kids', trees: 170, houses: 6, hill: 3 },
  { id: 'mountain', icon: '⛰️', track: 'S S S S *S S *T S L S+ S+ R+ S S- S- S P P S S+ S+ L+ S+ S T S S- R- S- S- L S S+ S+ S S- S- S E E S S S',
    decoys: ['bridge', 'curve'], load: 'toys', trees: 200, houses: 3, hill: 11 },
  { id: 'reindeer', icon: '🦌', track: 'S S S S *R S *S *L S S S X S S S P P S S L S S S X S S R S S L S S E E S S S',
    decoys: ['tunnel'], load: 'toys', trees: 260, houses: 4, hill: 5 },
  { id: 'northpole', icon: '⭐', track: 'S S S S *S S *B S *T S *R S S L S S S X S S L S S R S S S E E S S S',
    decoys: ['curve'], load: null, trees: 150, houses: 14, hill: 6, aurora: true },
  // The journey home, through real landscapes shrunk to train size (routes made by tools/bake-places.mjs).
  { id: 'bergen', icon: '🌊', decoys: ['tunnel'], load: 'toys', trees: 520, houses: 0, hill: 6, boats: true },
  { id: 'innsbruck', icon: '🚠', decoys: ['bridge'], load: 'kids', trees: 650, houses: 0, hill: 6, cable: true },
  { id: 'lauterbrunnen', icon: '🏔️', decoys: ['tunnel'], load: 'toys', trees: 520, houses: 0, hill: 6, falls: true },
];
for (const c of CHAPTERS) if (PLACES[c.id]) { c.place = PLACES[c.id]; c.track = c.place.track; }

export const KIND = { S: 'straight', P: 'straight', X: 'straight', E: 'straight', L: 'curve', R: 'curve', B: 'bridge', T: 'tunnel' };
const LENGTH = { B: 18, T: 18 };
const STEP = 0.5;

// Turns a chapter's track into evenly spaced samples {x,y,z,h} plus the pieces (with their start/end distance).
// A place (js/places.js) also says where on its real map the line starts, and how high the line is every 4 units.
export function buildPath(track, place = null) {
  const pieces = [];
  let [x, z, h] = place ? place.start : [0, 0, 0], y = 0;
  const pts = [{ x, y, z, h }];
  for (const token of track.split(/\s+/)) {
    const [, star, code, slope] = token.match(/^(\*?)([SLRBTPXE])([+-]?)$/);
    const len = LENGTH[code] || 12;
    const n = len / STEP;
    const turn = code === 'L' ? Math.PI / 4 : code === 'R' ? -Math.PI / 4 : 0;
    const rise = slope === '+' ? 3 : slope === '-' ? -3 : 0;
    const from = pts.length - 1;
    for (let i = 0; i < n; i++) {
      const mid = h + turn / n / 2;
      x += Math.sin(mid) * STEP; z += Math.cos(mid) * STEP; y += rise / n; h += turn / n;
      pts.push({ x, y, z, h });
    }
    pieces.push({ code, kind: KIND[code], gap: !!star, i0: from, i1: pts.length - 1, s0: from * STEP, s1: (pts.length - 1) * STEP });
  }
  // round off the corners where a climb starts or stops
  const ys = pts.map((p, i) => {
    if (!place?.y) return p.y;
    const k = Math.min(place.y.length - 2, Math.floor(i / 8)), t = Math.min(1, i / 8 - k); return place.y[k] * (1 - t) + place.y[k + 1] * t;
  });
  pts.forEach((p, i) => {
    let sum = 0, c = 0;
    for (let k = -10; k <= 10; k++) { const v = ys[Math.min(ys.length - 1, Math.max(0, i + k))]; sum += v; c++; }
    p.y = sum / c;
  });
  const length = (pts.length - 1) * STEP;
  const at = (s) => {
    const f = Math.min(length, Math.max(0, s)) / STEP;
    const i = Math.min(pts.length - 2, Math.floor(f)), t = f - i, a = pts[i], b = pts[i + 1];
    return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, z: a.z + (b.z - a.z) * t, h: a.h + (b.h - a.h) * t };
  };
  return { pts, pieces, length, at, STEP };
}
