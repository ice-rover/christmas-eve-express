// Real steam-train recordings (see sounds/CREDITS.md). Loops for the chuff and the air pump, one-shots for the rest.
const FILES = ['chuff-a', 'whistle-a', 'whistle-b', 'whistle-c', 'steam-burst', 'air-pump', 'coal-shovel'];
let ctx = null, master = null, muted = localStorage.getItem('cee-muted') === '1';
const buf = {}, loops = {};

export function unlock() { // must run inside a tap
  if (ctx) { if (ctx.state !== 'running' && !document.hidden) ctx.resume().catch(() => {}); return; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC(); master = ctx.createGain(); master.gain.value = muted ? 0 : 1; master.connect(ctx.destination);
  ctx.resume().catch(() => {});
  for (const f of FILES) fetch(`sounds/${f}.wav`).then((r) => r.arrayBuffer()).then((b) => ctx.decodeAudioData(b)).then((b) => { buf[f] = b; }).catch((e) => console.warn('sound', f, e));
}
document.addEventListener('visibilitychange', () => { if (ctx) (document.hidden ? ctx.suspend() : ctx.resume()).catch(() => {}); });

export function play(name, vol = 1, rate = 1, offset = 0, length) {
  if (!ctx || !buf[name]) return;
  const n = ctx.createBufferSource(), g = ctx.createGain(); n.buffer = buf[name]; n.playbackRate.value = rate; g.gain.value = vol;
  n.connect(g).connect(master);
  if (length) { g.gain.setValueAtTime(vol, ctx.currentTime + length * 0.6); g.gain.linearRampToValueAtTime(0, ctx.currentTime + length); n.start(0, offset, length * rate); } else n.start(0, offset);
}
export function loop(name, vol, rate = 1) {
  if (!ctx || !buf[name]) return;
  let l = loops[name];
  if (!l) { const n = ctx.createBufferSource(), g = ctx.createGain(); n.buffer = buf[name]; n.loop = true; g.gain.value = 0; n.connect(g).connect(master); n.start(); l = loops[name] = { n, g }; }
  l.g.gain.setTargetAtTime(vol, ctx.currentTime, 0.12); l.n.playbackRate.setTargetAtTime(rate, ctx.currentTime, 0.12);
}
let turn = 0;
export const whistle = () => play(['whistle-b', 'whistle-a', 'whistle-c'][turn++ % 3], 0.7);
export const isMuted = () => muted;
export function toggleMute() { muted = !muted; localStorage.setItem('cee-muted', muted ? '1' : '0'); if (master) master.gain.value = muted ? 0 : 1; return muted; }
