// Real steam-train recordings (see sounds/CREDITS.md). Loops for the chuff and the air pump, one-shots for the rest.
const FILES = ['chuff-a', 'whistle-a', 'whistle-b', 'whistle-c', 'steam-burst', 'air-pump', 'coal-shovel'];
let ctx = null, master = null, muted = localStorage.getItem('cee-muted') === '1';
const buf = {}, loops = {};

export function unlock() { // must run inside a tap
  if (navigator.audioSession) navigator.audioSession.type = 'playback'; // iPhone: play even when the ring switch is on silent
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

// The horn: whistle-a's steady note repeats for as long as the cord is held, then its own ending plays.
const HOLD = [1.2, 2.1];
let horn = null, hornBuf = null;
function hornBuffer() { // blend the end of the held part into its start, so the repeat can't be heard
  const b = buf['whistle-a'], r = b.sampleRate, d = b.getChannelData(0).slice(), n = Math.floor(0.2 * r), a = Math.floor(HOLD[0] * r), z = Math.floor(HOLD[1] * r);
  for (let i = 0; i < n; i++) { const k = i / n; d[z - n + i] = d[z - n + i] * Math.sqrt(1 - k) + b.getChannelData(0)[a - n + i] * Math.sqrt(k); }
  const out = ctx.createBuffer(1, d.length, r); out.copyToChannel(d, 0); return out;
}
function voice(buffer, from, fade) {
  const n = ctx.createBufferSource(), g = ctx.createGain(); n.buffer = buffer; g.gain.value = 0; g.gain.setTargetAtTime(0.9, ctx.currentTime, fade);
  n.connect(g).connect(master); n.start(0, from); return { n, g };
}
export function hornOn() {
  if (horn || !ctx || !buf['whistle-a']) return;
  hornBuf ||= hornBuffer();
  horn = voice(hornBuf, 0.05, 0.01); [horn.n.loopStart, horn.n.loopEnd] = HOLD; horn.n.loop = true;
}
export function hornPull(k) { // a harder pull is louder and a touch higher
  if (!horn) return;
  horn.g.gain.setTargetAtTime(0.6 + k * 0.4, ctx.currentTime, 0.06); horn.n.playbackRate.setTargetAtTime(0.95 + k * 0.06, ctx.currentTime, 0.06);
}
export function hornOff() {
  if (!horn) return;
  const { n, g } = horn; horn = null;
  g.gain.cancelScheduledValues(ctx.currentTime); g.gain.setTargetAtTime(0, ctx.currentTime, 0.04); n.stop(ctx.currentTime + 0.4);
  voice(buf['whistle-a'], HOLD[1], 0.04);
}
export const hornSounding = () => !!horn;
export const isMuted = () => muted;
export function toggleMute() { muted = !muted; localStorage.setItem('cee-muted', muted ? '1' : '0'); if (master) master.gain.value = muted ? 0 : 1; return muted; }
