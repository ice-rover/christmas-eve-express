// Draws icons/icon.svg as the PNGs that phones want: node tools/make-icons.mjs
import { readFile } from 'node:fs/promises';
import { chromium } from 'playwright';

const dir = new URL('../icons/', import.meta.url).pathname, svg = await readFile(`${dir}icon.svg`, 'utf8');
const browser = await chromium.launch(), page = await browser.newPage();
// "maskable": Android may cut off everything outside the middle 80%, so the picture is a little smaller
for (const [name, size, part] of [['apple-touch-icon', 180, 1], ['icon-192', 192, 1], ['icon-512', 512, 1], ['maskable-512', 512, 0.86]]) {
  await page.setViewportSize({ width: size, height: size });
  const edge = (size - size * part) / 2;
  await page.setContent(`<style>body{margin:0;background:linear-gradient(#101f52 50%,#eaf1ff 50%)}svg{position:absolute;left:${edge}px;top:${edge}px;width:${size * part}px;height:${size * part}px;overflow:visible}</style>${svg
    .replace('<rect width="512" height="512"', '<rect x="-60" y="-60" width="632" height="632"').replace('M0 408Q', 'M-60 420L0 408Q').replace('T512 398V512H0z', 'T512 398L572 410V572H-60z')}`);
  await page.screenshot({ path: `${dir}${name}.png` });
}
await browser.close();
