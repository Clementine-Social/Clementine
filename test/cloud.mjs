// The cloud, tested like a saboteur would (claude/cloud-model.md, ported from Sudachi and Zest): the Drive layout (a core that
// keeps friends and contacts where Mandarin reads them + 8 parts), only changed parts going up or coming down, a Drive copy from
// before the split, two devices editing at once, a mass delete from another device, a hung connection, a damaged part file, a
// state too big for localStorage, a cut-off save on the device, and two tabs at once. Made-up data only. Run: node test/cloud.mjs
import { chromium, serve, sleep, checker } from './helpers.mjs';
import { createFakeGoogle } from './fake-google.mjs';
import { shifts, state as fixture } from './fixture.mjs';

const { server, url } = await serve(), browser = await chromium.launch(), { check, bad } = checker();
const g = createFakeGoogle();
g.put('shifts.json', g.path(['My Apps', 'hub', 'mandarin']), shifts);
const ME = ['My Apps', 'hub', 'clementine'], NOW = '2026-11-16T19:30:00+03:00';
const part = (i) => `part-${String(i).padStart(2, '0')}.json`;
const MAPS = ['groups', 'outings', 'polls', 'wishlist', 'treats', 'touches', 'life', 'asks', 'ties'];
const driveState = () => { const core = g.readJsonAt(ME, 'state.json'); if (!core) return null; const out = { ...core }; for (const k of MAPS) { out[k] = { ...(core[k] || {}) }; for (let i = 0; i < 8; i++) Object.assign(out[k], g.readJsonAt(ME, part(i))?.[k] || {}); } return out; };

async function device(label, { seed = null, ctx = null, width = 390, google = g } = {}) {
  ctx ||= await browser.newContext({ viewport: { width, height: 844 }, isMobile: width < 700, hasTouch: width < 700, serviceWorkers: 'block', timezoneId: 'Asia/Riyadh' });
  if (!ctx.__attached) { await google.attach(ctx); ctx.__attached = true; }
  const p = await ctx.newPage(); p.errors = []; p.label = label;
  p.on('pageerror', e => p.errors.push(e.message));
  await p.route(/fonts\.(googleapis|gstatic)\.com/, r => r.fulfill({ status: 200, contentType: 'application/json', body: '{}' }));
  await p.clock.install({ time: new Date(NOW) });
  await p.addInitScript(([s]) => {
    if (!localStorage.getItem('clementine.google')) localStorage.setItem('clementine.google', JSON.stringify({ access_token: 'tok', exp: Date.now() + 3600e3, email: 'tester@example.com' }));
    if (s && !localStorage.getItem('clementine.seeded')) { localStorage.setItem('clementine.state.v1', JSON.stringify(s)); localStorage.setItem('clementine.seeded', '1'); }
  }, [seed]);
  await p.goto(url); await p.waitForSelector('#view-today.active');
  return { ctx, p };
}
const ours = (l) => l.filter(n => n === 'state.json' || /^part-\d\d\.json$/.test(n));
const resetCounts = () => { g.counts.up = 0; g.counts.down = 0; g.counts.upNames = []; g.counts.downNames = []; };
const S = (p) => p.evaluate(() => window.__clementine.store.get());
const until = async (p, fn, ms = 8000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (await p.evaluate(fn).catch(() => false)) return true; await sleep(150); } return false; };
const sync = async (p) => { await until(p, () => !window.__clementine.rt.syncing); await p.evaluate(() => window.__clementine.refreshAll(true)); await until(p, () => !window.__clementine.rt.syncing, 15000); await sleep(300); };
const act = (p, fn, arg) => p.evaluate(([f, a]) => { const w = window.__clementine; w.store.update(s => new Function('w', 's', 'a', `return (${f})(w, s, a)`)(w, s, a)); }, [fn.toString(), arg]);
const seed = { ...fixture, migrated: { from: 'skipped', at: 1, counts: {} } };
const N = (s, k = 'outings') => Object.keys(s[k] || {}).length;
const touch = (a, i) => ({ who: ['fa'], kind: 'call', date: '2026-11-1' + (i % 6), note: `Test call ${a}-${i}` });

console.log('the Drive layout');
const A = await device('phone', { seed });
await sleep(500); await sync(A.p);
const core = g.readJsonAt(ME, 'state.json'), nParts = [...Array(8).keys()].filter(i => g.readJsonAt(ME, part(i))).length;
check(core && !core.outings && core.layout === 2 && nParts === 8, `state.json is a core and the records sit in 8 parts (${nParts})`);
check(core && N(core, 'friends') === N(fixture, 'friends') && N(core, 'contacts') === N(fixture, 'contacts'), 'friends and contacts stay in state.json, where Mandarin reads them');
check(N(driveState()) === N(fixture) && N(driveState(), 'touches') === N(fixture, 'touches'), 'every outing and call is on Drive, each in exactly one part');

console.log('only what changed moves');
resetCounts();
await act(A.p, (w, s) => w.F.logTouch(s, { who: ['fa'], kind: 'message', date: '2026-11-16', note: 'Test hello' }));
await sync(A.p);
check(ours(g.counts.upNames).length === 1 && /^part-\d\d\.json$/.test(ours(g.counts.upNames)[0]), `logging a message uploads one part, not everything (${g.counts.upNames.join(', ')})`);
const B = await device('tablet', { width: 800 });
await sleep(400); await sync(B.p);
check(N(await S(B.p)) === N(fixture) && N(await S(B.p), 'friends') === N(fixture, 'friends'), 'a fresh device reads everything');
await act(A.p, (w, s) => w.F.logOuting(s, { id: 'oA', who: ['fa'], date: '2026-11-15', what: 'Test coffee', where: 'Test Café' })); await sync(A.p);
resetCounts(); await sync(B.p);
check(ours(g.counts.downNames).length === 1 && (await S(B.p)).outings.oA, `the other device downloads only the one part that moved (${ours(g.counts.downNames).join(', ')})`);
resetCounts(); await sync(B.p);
check(!ours(g.counts.downNames).length && !ours(g.counts.upNames).length, `a sync with nothing new moves none of the data (${[...g.counts.downNames, ...g.counts.upNames].join(', ') || 'nothing at all'})`);

console.log('two devices editing at once');
await act(A.p, (w, s) => w.F.updateFriend(s, 'fa', { fav: true }));
await act(B.p, (w, s) => w.F.logOuting(s, { id: 'fromB', who: ['fz'], date: '2026-11-14', what: 'Test dinner from the tablet' }));
await sync(A.p); await sync(B.p); await sync(A.p);
const [sa, sb] = [await S(A.p), await S(B.p)];
check(sa.friends.fa.fav && sb.friends.fa.fav && sa.outings.fromB && sb.outings.oA, 'both devices end up with both sets of edits');

console.log('a mass delete on another device');
for (let i = 0; i < 6; i++) await act(B.p, (w, s, a) => { let x = s; for (let k = 0; k < 20; k++) x = w.F.logTouch(x, { who: ['fa'], kind: 'call', date: '2026-11-10', note: `Test bulk ${a}-${k}` }); return x; }, i);
await sync(B.p); await sync(A.p);
const sA0 = await S(A.p), total = ['friends', 'contacts', 'outings', 'touches', 'life', 'ties'].reduce((n, k) => n + N(sA0, k), 0);
const victims = Object.values((await S(B.p)).touches).filter(t => /Test bulk/.test(t.note)).map(t => t.id).slice(0, Math.ceil(total * 0.25));
await act(B.p, (w, s, a) => { let x = s; for (const id of a) x = w.F.deleteTouch(x, id); return x; }, victims);
await sync(B.p); await sync(A.p);
check(await until(A.p, () => /were removed on another device/.test(document.querySelector('.sheet')?.innerText || ''), 4000), `the phone stops and asks (${victims.length} of ${total} things removed elsewhere)`);
check(g.tree().some(l => /before-mass-delete/.test(l)), 'a copy from just before is kept on Drive');
await A.p.click('.sheet button:has-text("Bring them back")'); await sleep(400);
await sync(A.p); await sync(B.p);
check((await S(B.p)).touches[victims[0]] && (await S(A.p)).touches[victims[3]], 'Bring them back restores them on both devices');

console.log('a dead connection');
g.faults.hang = 1;
await A.p.evaluate(() => { window.__clementine.refreshAll(false); });
await sleep(400); await A.p.clock.fastForward(35000); await sleep(600);
check(await until(A.p, () => !window.__clementine.rt.syncing, 5000), 'a request that never answers times out; syncing does not freeze');
check(await A.p.evaluate(() => window.__clementine.rt.nextRetry > Date.now() || !(window.__clementine.rt.lastProblems || []).length), 'and it either recovered by itself or a retry is scheduled');
check(await A.p.evaluate(() => window.__clementine.G.stats.timeouts) >= 1, 'the timeout is counted for Diagnostics');
g.faults.hang = 0;
await sync(A.p);
check(await A.p.evaluate(() => !(window.__clementine.rt.lastProblems || []).length), 'the next sync works');
await A.p.click('#btnMore'); await sleep(300);
check(/Everything is saved to Drive/.test(await A.p.locator('#view-more .cloud').innerText()), 'Settings says in plain words that everything is saved');

console.log('a damaged part on Drive');
const dmg = part(3), dmgF = [...g.files.values()].find(f => f.name === dmg && !f.trashed);
dmgF.content = Buffer.from('{"part":3,"outings":{"x":{'); dmgF.appProperties = { ...dmgF.appProperties, rev: 'broken' }; g.touch(dmgF);
await sync(A.p); await sync(A.p);
check(g.tree().some(l => /part-03\.damaged-/.test(l)), 'the unreadable part is set aside (renamed), never overwritten');
check(!!g.readJsonAt(ME, dmg)?.outings && N(driveState(), 'touches') === N(await S(A.p), 'touches'), 'a fresh good copy of that part is written from the device');

console.log('a contacts book too big for browser storage');
await act(A.p, (w, s) => { const t = { ...s.touches }, now = Date.now(); for (let k = 0; k < 6000; k++) t[`big${k}`] = { id: `big${k}`, who: ['fa'], kind: 'call', date: '2026-10-0' + (1 + k % 9), note: `Test long note number ${k} `.repeat(8).slice(0, 200), at: now }; return { ...s, touches: t }; });
await sleep(800);
const ls = await A.p.evaluate(() => ({ main: !!localStorage.getItem('clementine.state.v1'), flag: !!localStorage.getItem('clementine.state.inIdb'), n: Object.keys(window.__clementine.store.get().touches).length, ok: window.__clementine.store.persistence.ok }));
check(!ls.main && ls.flag && ls.ok, `over the limit, the state moves to IndexedDB only, still saved (${ls.n} calls)`);
resetCounts(); await A.p.reload(); await A.p.waitForSelector('section.view.active'); await sleep(500);
check(N(await S(A.p), 'touches') === ls.n, 'after a reload every call is still there');
await sync(A.p); await sleep(3500); await until(A.p, () => !window.__clementine.rt.syncing && !window.__clementine.rt.saveDirty, 15000); await sync(A.p);
check(ours(g.counts.upNames).length >= 1 && ours(g.counts.upNames).length <= 9, `the big state goes up as parts (${ours(g.counts.upNames).length} files)`);
await act(A.p, (w, s) => w.F.logOuting(s, { id: 'oneMore', who: ['fa'], date: '2026-11-16', what: 'Test one more' })); resetCounts(); await sync(A.p);
check(ours(g.counts.upNames).length === 1, `one change in a big state still sends one part (${g.counts.upNames.join(', ') || 'nothing'})`);

console.log('a save cut off on the device');
await A.p.evaluate(async () => { const db = await new Promise(r => { const q = indexedDB.open('clementine', 1); q.onsuccess = () => r(q.result); }); const all = await new Promise(r => { const q = db.transaction('slots').objectStore('slots').getAll(); q.onsuccess = () => r(q.result); }); const newest = all.sort((a, b) => b.hi - a.hi || b.savedAt - a.savedAt)[0]; await new Promise(r => { const t = db.transaction('slots', 'readwrite'); t.objectStore('slots').put({ ...newest, raw: newest.raw.slice(0, newest.raw.length / 2), hi: newest.hi + 5 }); t.oncomplete = r; }); });
await A.p.reload(); await A.p.waitForSelector('section.view.active'); await sleep(500);
check(N(await S(A.p), 'touches') >= ls.n - 1, 'a half-written copy is skipped: the other slot loads');

console.log('two tabs at once');
const A2 = await device('phone, second tab', { ctx: A.ctx });
await sleep(400);
await act(A.p, (w, s) => w.F.logOuting(s, { id: 'tab1', who: ['fa'], date: '2026-11-16', what: 'Test from tab one' }));
check(await until(A2.p, () => !!window.__clementine.store.get().outings.tab1, 4000), 'the other tab sees a change within moments');
await act(A2.p, (w, s) => w.F.logOuting(s, { ...s.outings.tab1, rating: 5 }));
check(await until(A.p, () => window.__clementine.store.get().outings.tab1?.rating === 5, 4000), 'and the other way round');
g.faults.delay = 600;
await A.p.evaluate(() => { window.__clementine.refreshAll(false); }); await sleep(150);
await A2.p.evaluate(() => window.__clementine.refreshAll(false)); await sleep(100);
check(await A.p.evaluate(() => window.__clementine.rt.syncing) && !(await A2.p.evaluate(() => window.__clementine.rt.syncing)), 'only one tab talks to Drive at a time');
g.faults.delay = 0; await until(A.p, () => !window.__clementine.rt.syncing, 20000);

console.log('a Drive copy from before the split (one big state.json)');
const g2 = createFakeGoogle(), at = Date.parse('2026-11-10T10:00:00Z');
g2.put('state.json', g2.path(ME), { app: 'clementine', version: 1, updatedAt: at, friends: { old1: { id: 'old1', name: 'Test Old Friend', kind: 'other', at } }, outings: { oo1: { id: 'oo1', who: ['old1'], date: '2026-11-01', what: 'Test old outing', at } }, deleted: {}, stamps: {}, settings: {}, migrated: { from: 'skipped', at, counts: {} } });
const C = await device('old-layout device', { google: g2 }); await sleep(400); await sync(C.p);
check(!!(await S(C.p)).outings.oo1 && !!(await S(C.p)).friends.old1, 'the old single-file copy (a restored backup) is read');
const c2 = g2.readJsonAt(ME, 'state.json'), inParts = [...Array(8).keys()].some(i => g2.readJsonAt(ME, part(i))?.outings?.oo1);
check(c2 && !c2.outings && c2.friends?.old1 && inParts, 'and rewritten as core + parts on the next save');
const f = [...g2.files.values()].find(x => x.name === 'state.json' && !x.trashed); f.content = Buffer.from(JSON.stringify({ ...c2, outings: { oo2: { id: 'oo2', who: ['old1'], date: '2026-11-02', what: 'Test from an old device', at: at + 9e6 } } })); f.appProperties = { ...f.appProperties, rev: 'old-device' }; g2.touch(f);
await sync(C.p);
check(!!(await S(C.p)).outings.oo2 && !!(await S(C.p)).outings.oo1, 'an outing written into the single file by an old version still arrives');

check([A, B, A2, C].every(d => !d.p.errors.length), `no page errors${[A, B, A2, C].flatMap(d => d.p.errors).slice(0, 2).join(' | ')}`);
await browser.close(); server.close();
console.log(bad() ? `\n${bad()} FAILED` : '\nall passed');
process.exit(bad() ? 1 : 0);
