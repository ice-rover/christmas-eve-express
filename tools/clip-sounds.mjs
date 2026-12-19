// Cuts the game's sound clips from the original Commons recordings (see sounds/CREDITS.md).
// Usage: node tools/clip-sounds.mjs <folder with the downloaded originals> sounds
import { chromium } from 'playwright';
import { serveStatic } from './serve-static.mjs';
import { writeFileSync } from 'node:fs';
const [dir, out] = process.argv.slice(2);
// name, file, start, end, loop crossfade (s; 0 = fades only)
const CLIPS = [
  ['chuff-a', 'Steam_engine.ogg', 30.0, 34.0, 0.25],
  ['chuff-b', 'The_Jacobite_steam_train_-_2026-09-06.ogg', 14.0, 18.0, 0.25],
  ['whistle-a', 'Parovoz_sound.ogg', 0.0, 3.4, 0],
  ['whistle-b', 'WWS_SteamWhistle.ogg', 5.4, 7.4, 0],
  ['whistle-c', 'WWS_SteamWhistle.ogg', 0.4, 3.6, 0],
  ['steam-burst', 'WWS_PrussianpassengersteamlocomotiveP-8.ogg', 15.0, 17.8, 0],
  ['air-pump', 'WWS_Airpumpsteamlocomotive.ogg', 30.0, 36.0, 0.2],
  ['coal-shovel', 'WWS_Firemanstokeratworkinasteamlocomotive.ogg', 2.0, 8.0, 0],
];
const server = await serveStatic(dir);
const b = await chromium.launch();
const p = await b.newPage();
await p.goto(server.url + 'x');
for (const [name, file, t0, t1, xf] of CLIPS) {
  const b64 = await p.evaluate(async ({ url, t0, t1, xf }) => {
    const ctx = new OfflineAudioContext(1, 1, 44100);
    const src = await ctx.decodeAudioData(await (await fetch(url)).arrayBuffer());
    const SR = 22050;
    const len = Math.round((t1 - t0 + xf) * SR);
    const off = new OfflineAudioContext(1, len, SR);
    const n = off.createBufferSource(); n.buffer = src; n.connect(off.destination); n.start(0, t0, t1 - t0 + xf);
    const r = await off.startRendering();
    let d = r.getChannelData(0);
    const X = Math.round(xf * SR);
    let o;
    if (X > 0) { // loop: fold the extra tail over the head with an equal-power crossfade
      o = new Float32Array(len - X);
      for (let i = 0; i < o.length; i++) o[i] = d[i];
      for (let i = 0; i < X; i++) { const a = i / X; o[i] = d[i] * Math.sin(a * Math.PI / 2) + d[o.length + i] * Math.cos(a * Math.PI / 2); }
    } else {
      o = d.slice(); const F = Math.round(0.03 * SR);
      for (let i = 0; i < F; i++) { o[i] *= i / F; o[o.length - 1 - i] *= i / F; }
    }
    let pk = 0; for (const v of o) pk = Math.max(pk, Math.abs(v));
    const g = 0.89 / pk;
    const buf = new ArrayBuffer(44 + o.length * 2), v = new DataView(buf);
    const w = (p, s) => [...s].forEach((c, i) => v.setUint8(p + i, c.charCodeAt(0)));
    w(0, 'RIFF'); v.setUint32(4, 36 + o.length * 2, true); w(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
    v.setUint32(24, SR, true); v.setUint32(28, SR * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); w(36, 'data'); v.setUint32(40, o.length * 2, true);
    for (let i = 0; i < o.length; i++) v.setInt16(44 + i * 2, Math.max(-1, Math.min(1, o[i] * g)) * 32767, true);
    let s = ''; const u8 = new Uint8Array(buf); for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode(...u8.subarray(i, i + 0x8000));
    return btoa(s);
  }, { url: server.url + encodeURIComponent(file), t0, t1, xf });
  writeFileSync(`${out}/${name}.wav`, Buffer.from(b64, 'base64'));
  console.log(name, Math.round(Buffer.from(b64, 'base64').length / 1024), 'KB');
}
await b.close(); server.close();
