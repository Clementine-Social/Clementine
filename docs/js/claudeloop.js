// The weekly Claude loop for Clementine (claude/claude-loop.md, after Orange 9.4.0). Pure functions (no DOM, no network).
// Clementine writes a weekly packet (the week with your people, what its own rules can't settle, and its error log) into a
// `claude` folder in its Drive folder; a scheduled Claude run writes a review back. The review is outside input: it is checked
// field by field, shown as text, and only allow-listed actions become buttons. Nothing changes without a tap.
import { keyOf, fromKey, addDays, startOfDay } from './util.js';
import * as F from './social.js';
import * as L from './life.js';
import * as X from './extras.js';

export const SCHEMA = 1;
const str = (v, n) => typeof v === 'string' ? v.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').trim().slice(0, n) : '';
const isObj = (v) => v && typeof v === 'object' && !Array.isArray(v);
/** Friday that starts the week holding `now` (Fri–Thu weeks, as the contract says). */
export function weekStart(now = new Date()) { const d = startOfDay(now); d.setDate(d.getDate() - ((d.getDay() + 2) % 7)); return keyOf(d); }

// ── errors this session (different errors, counted, with the version that threw them): Diagnostics and the packet
const errs = new Map();
export function logError(e, where = '', v = '') {
  const msg = str(String(e?.message || e || 'error'), 200), key = `${where}|${msg}`, now = Date.now(), had = errs.get(key);
  if (had) { had.n++; had.last = now; return; }
  if (errs.size >= 30) errs.delete(errs.keys().next().value);
  errs.set(key, { at: now, last: now, n: 1, v, where: str(where, 60), msg, stack: str(String(e?.stack || ''), 600) });
}
export const errorLog = () => [...errs.values()];

/** The packet for the week holding `now` (or the one before with final: true). Short names only: no phone numbers, handles,
 *  notes or photos; nothing from other apps. */
export function buildPacket(s, { now = new Date(), version = '', final = false, health = {}, note = '' } = {}) {
  const ws = final ? keyOf(addDays(fromKey(weekStart(now)), -7)) : weekStart(now), we = keyOf(addDays(fromKey(ws), 6)), at = (k) => k >= ws && k <= we;
  const name = (id) => s.friends?.[id] ? F.shortName(s.friends[id]) : 'someone';
  const outs = F.outingList(s).filter(o => !o.planned && at(o.date)), touches = F.touchList(s).filter(t => at(t.date));
  const people = new Set([...outs.flatMap(o => o.who), ...touches.flatMap(t => t.who)].filter(id => s.friends?.[id]));
  const end = fromKey(we), cs = L.circles(s, end).filter(c => c.id);
  const overdue = F.friendList(s).map(f => ({ f, d: F.overdue(s, f, end) })).filter(x => x.d > 0).sort((a, b) => b.d - a.d);
  const questions = [];
  for (const { f, d } of overdue) { const cad = F.cadence(f); if (['inner', 'close'].includes(f.circle) && d >= cad * 2) questions.push({ id: `drift:${f.id}:${ws}`, kind: 'drift', friendId: f.id, text: `${F.shortName(f)} is in your ${f.circle === 'inner' ? 'inner circle' : 'close friends'} but ${d} days overdue. Still the right circle, or is something in the way?`, evidence: `${F.lastContact(s, f.id, end) || 'never'} last in touch; circle gap ${cad} days` }); }
  const loose = F.friendList(s).filter(f => !f.circle && !f.every); if (loose.length >= 5) questions.push({ id: `unplaced:${ws}`, kind: 'unplaced', text: `${loose.length} people have no circle and no reminder. Which of them matter most?`, evidence: loose.slice(0, 12).map(f => `${f.id}:${F.shortName(f)}`).join(', ') });
  if (str(note, 600)) questions.push({ id: `note:${ws}`, kind: 'note', text: str(note, 600), evidence: 'your own question' });
  const last = Object.values(s.reviews || {}).filter(r => r.week?.start < ws).sort((a, b) => b.week.start.localeCompare(a.week.start))[0];
  return {
    schema: SCHEMA, app: 'clementine', version, generatedAt: new Date().toISOString(), week: { start: ws, end: we, final }, wants: 'week',
    summary: { outings: outs.length, touches: touches.length, people: people.size, friends: F.friendList(s).length, streak: L.weekStreak(s, end), stickers: L.stickers(s, end).filter(x => x.got).length },
    outings: outs.slice(0, 30).map(o => ({ date: o.date, what: str(o.what, 60), where: str(o.where, 60), who: o.who.map(name), rating: o.rating || 0, size: o.who.length + 1 })),
    touches: Object.entries(touches.reduce((m, t) => { m[t.kind] = (m[t.kind] || 0) + 1; return m; }, {})).map(([kind, n]) => ({ kind, n })),
    circles: cs.map(c => ({ id: c.id, label: c.label, days: c.days, ok: c.ok, total: c.people.length, late: c.people.filter(p => p.late).map(p => ({ id: p.f.id, name: F.shortName(p.f), days: p.late })).slice(0, 10) })),
    overdue: overdue.slice(0, 15).map(({ f, d }) => ({ id: f.id, name: F.shortName(f), circle: f.circle || '', days: d, kind: f.kind })),
    dates: F.birthdays(s, end, 14).slice(0, 10).map(b => ({ name: b.name, label: b.label, inDays: b.inDays })),
    asks: { open: L.askList(s).length, doneThisWeek: Object.values(s.asks || {}).filter(a => a.done && at(a.done)).length },
    life: L.lifeList(s).filter(l => at(l.date)).map(l => ({ who: name(l.who), kind: l.kind })),
    polls: X.pollList(s).filter(p => p.status === 'open').length,
    money: (() => { let owed = 0, owe = 0; for (const v of Object.values(F.balances(s))) v > 0 ? owed += v : owe -= v; return { owedToYou: Math.round(owed), youOwe: Math.round(owe) }; })(),
    questions,
    health: { errors: (health.errors || []).slice(0, 30), failedSyncs: (health.failedSyncs || []).slice(0, 10).map(x => str(x, 200)), recordsSetAside: +health.recordsSetAside || 0, ua: str(health.ua || '', 160) },
    lastReview: last ? { week: last.week.start, answers: (last.answers || []).map(a => ({ q: a.q, action: a.action?.kind || '', status: last.done?.[a.q] || 'open' })) } : null,
  };
}
/** What changes between two packets apart from the time they were made (so an unchanged week is not written again). */
export const packetFingerprint = (p) => JSON.stringify({ ...p, generatedAt: 0 });

// ── the review: outside input, checked field by field
const STATUSES = ['followed', 'not-followed', 'worked', 'did-not-work', 'too-early'];
const lines = (v, n, len) => Array.isArray(v) ? v.map(x => str(x, len)).filter(Boolean).slice(0, n) : [];
const secs = (v, n, m) => Array.isArray(v) ? v.filter(isObj).map(x => ({ title: str(x.title, 80), lines: lines(x.lines, m, 320) })).filter(x => x.title || x.lines.length).slice(0, n) : [];
/** Allowed actions; anything else is dropped (the text stays). */
export function cleanAction(a, s) {
  if (!isObj(a)) return null;
  const f = s.friends?.[a.friendId];
  if (a.kind === 'circle' && f && ['inner', 'close', 'friends', 'wider', ''].includes(a.circle)) return { kind: 'circle', friendId: a.friendId, circle: a.circle };
  if (a.kind === 'every' && f && Number.isInteger(+a.days) && +a.days >= 3 && +a.days <= 365) return { kind: 'every', friendId: a.friendId, days: +a.days };
  if (a.kind === 'ask' && f && str(a.text, 140)) return { kind: 'ask', friendId: a.friendId, text: str(a.text, 140) };
  if (a.kind === 'invite' && Array.isArray(a.friendIds)) { const ids = a.friendIds.filter(id => s.friends?.[id]).slice(0, 8); if (ids.length) return { kind: 'invite', friendIds: ids, what: str(a.what, 60) }; }
  return null;
}
/** A review file → a clean review, or null when it is not one. `dropped` counts actions that did not pass. */
export function parseReview(raw, s) {
  if (!isObj(raw) || raw.app !== 'clementine' || +raw.schema !== SCHEMA || !isObj(raw.week) || !/^\d{4}-\d\d-\d\d$/.test(raw.week.start || '')) return null;
  let dropped = 0;
  const answers = Array.isArray(raw.answers) ? raw.answers.filter(isObj).slice(0, 14).map(a => { const action = a.action ? cleanAction(a.action, s) : null; if (a.action && !action) dropped++; return { q: str(a.q, 80), text: str(a.text, 600), ...(action ? { action } : {}) }; }).filter(a => a.text) : [];
  const score = isObj(raw.score) && Number.isFinite(+raw.score.value) ? { value: Math.max(0, Math.min(100, Math.round(+raw.score.value))), why: str(raw.score.why, 200) } : null;
  return { id: raw.week.start, week: { start: raw.week.start, end: /^\d{4}-\d\d-\d\d$/.test(raw.week.end || '') ? raw.week.end : keyOf(addDays(fromKey(raw.week.start), 6)) }, kind: raw.kind === 'month' ? 'month' : 'week',
    writtenAt: str(raw.writtenAt, 40), headline: str(raw.headline, 240), ...(score ? { score } : {}), sections: secs(raw.sections, 6, 8), focus: lines(raw.focus, 3, 240),
    followUps: Array.isArray(raw.followUps) ? raw.followUps.filter(isObj).slice(0, 8).map(x => ({ text: str(x.text, 320), status: STATUSES.includes(x.status) ? x.status : 'too-early' })).filter(x => x.text) : [],
    answers, full: secs(raw.full, 10, 14), shipped: Array.isArray(raw.shipped) ? raw.shipped.filter(x => isObj(x) && /^\d+\.\d+\.\d+$/.test(x.version || '')).slice(0, 6).map(x => ({ version: x.version, what: str(x.what, 240) })) : [],
    needsYou: lines(raw.needsYou, 6, 320), dropped, read: false, done: {}, at: Date.now() };
}
/** Keep a review (newest write wins; your taps and "read" survive a correction of the same week). */
export function keepReview(s, r) {
  const had = s.reviews?.[r.id]; if (had && had.writtenAt && r.writtenAt && had.writtenAt >= r.writtenAt) return s;
  return { ...s, reviews: { ...(s.reviews || {}), [r.id]: { ...r, read: had?.read || false, done: had?.done || {} } } };
}
/** What a tap on an answer's action does to the state (invite is opened by the UI, not applied here). */
export function applyAction(s, a) {
  if (a.kind === 'circle') return F.updateFriend(s, a.friendId, a.circle ? { circle: a.circle, every: 0 } : { circle: '' });
  if (a.kind === 'every') return F.updateFriend(s, a.friendId, { every: a.days });
  if (a.kind === 'ask') return L.addAsk(s, { who: a.friendId, text: a.text });
  return s;
}
export function markAnswer(s, week, q, status) { const r = s.reviews?.[week]; if (!r) return s; return { ...s, reviews: { ...s.reviews, [week]: { ...r, done: { ...(r.done || {}), [q]: status }, at: Date.now() } } }; }
export function markRead(s, week) { const r = s.reviews?.[week]; if (!r || r.read) return s; return { ...s, reviews: { ...s.reviews, [week]: { ...r, read: true, at: Date.now() } } }; }
export const reviewList = (s) => Object.values(s.reviews || {}).filter(r => r?.week?.start).sort((a, b) => b.week.start.localeCompare(a.week.start));
