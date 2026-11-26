import { chromium } from '/opt/npm-tools/node_modules/playwright/index.mjs';
import fs from 'fs';
const svg = fs.readFileSync('docs/icons/icon.svg', 'utf8'), b = await chromium.launch(), p = await b.newPage();
for (const [name, size, pad] of [['icon-192.png', 192, 0], ['icon-512.png', 512, 0], ['icon-512-maskable.png', 512, 0.1]]) {
  await p.setViewportSize({ width: size, height: size });
  const inner = pad ? svg.replace('<rect width="512" height="512" rx="112" fill="#1d1216"/>', '<rect width="512" height="512" fill="#1d1216"/>').replace('translate(40 44) scale(13.6)', 'translate(80 84) scale(11)') : svg;
  await p.setContent(`<html><body style="margin:0;background:transparent">${inner.replace('<svg ', `<svg width="${size}" height="${size}" `)}</body></html>`);
  await p.screenshot({ path: `docs/icons/${name}`, omitBackground: true, clip: { x: 0, y: 0, width: size, height: size } });
}
await b.close();
