// A random-tap sweep (Orange 8.11.0 monkey.mjs): hundreds of taps on whatever is on screen, in every tab, at phone and desk
// sizes, with Back, Escape and the + key mixed in. It fails on any page error and on "undefined", "NaN" or "null" shown as
// text. Seeded, so a failure repeats. Made-up people only. Run: node test/monkey.mjs   (TAPS=1500 for a longer run, FIND=1 to log each tap)
import { chromium, serve, page, sleep, checker } from './helpers.mjs';
import { shifts, state } from './fixture.mjs';

const { server, url } = await serve(), browser = await chromium.launch(), { check, bad } = checker();
const TAPS = +process.env.TAPS || 350, FIND = !!process.env.FIND;
let seed = 20261126; const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
for (const [w, hgt] of [[390, 844], [1700, 960]]) {
  const { p, errors } = await page(browser, { width: w, height: hgt, time: '2026-11-16T19:30:00+03:00', seed: state, shifts });
  p.on('dialog', d => d.dismiss().catch(() => {}));
  await p.route(/^https?:\/\/(?!127\.0\.0\.1|localhost)/, r => r.abort());   // no leaving the app (WhatsApp, maps…)
  await p.goto(url); await p.waitForSelector('#view-today.active');
  const shown = [];
  for (let i = 0; i < TAPS; i++) {
    const r = rnd();
    try {
      if (r < 0.05) { await p.keyboard.press('Escape'); continue; }
      if (r < 0.08) { await p.evaluate(() => history.back()).catch(() => {}); await sleep(120); if (!p.url().startsWith(url)) { await p.goto(url); await p.waitForSelector('section.view.active'); } continue; }
      if (r < 0.10) { await p.keyboard.press('+'); continue; }
      if (r < 0.16) { await p.click(`nav.tabs button >> nth=${Math.floor(rnd() * 5)}`, { timeout: 800 }); continue; }
      const targets = await p.$$('.sheet button:visible, .sheet .item:visible, main section.view.active button:visible, main section.view.active .clickable:visible, #board button:visible');
      if (!targets.length) continue;
      const t = targets[Math.floor(rnd() * targets.length)], label = FIND ? (await t.innerText().catch(() => '')).slice(0, 40) : '';
      if (FIND) console.log(w, i, label);
      const danger = await t.evaluate(el => /delete|remove|erase|sign out|clear|reinstall|reset|download/i.test(el.textContent || '') || el.closest('a[target=_blank]') != null).catch(() => true);
      if (danger) continue;
      await t.click({ timeout: 800 }).catch(() => {});
      if (i % 10 === 0) { const txt = await p.evaluate(() => document.body.innerText); const m = /\b(undefined|NaN|null)\b/.exec(txt); if (m) shown.push(`${m[0]} after tap ${i}`); }
    } catch {}
    await sleep(25);
  }
  const real = errors.filter(e => !/Access is denied for this document/.test(e));   // the seeding script on a page outside the app
  check(!real.length, `${w}px: ${TAPS} random taps, no page errors${real.length ? ` (${[...new Set(real)].slice(0, 3).join(' | ')})` : ''}`);
  check(!shown.length, `${w}px: no undefined / NaN / null on screen${shown.length ? ` (${shown.slice(0, 3).join(', ')})` : ''}`);
  await p.context().close();
}
await browser.close(); server.close();
if (bad()) { console.log(`${bad()} check(s) FAILED`); process.exit(1); }
console.log('all good'); process.exit(0);
