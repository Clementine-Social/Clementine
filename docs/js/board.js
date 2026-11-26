// The people board: a right-hand column on wide screens (1600 px and up, the 27" monitor at 1440p; after Zest 1.1.0). It keeps
// what you reach for all day in view whatever tab is open — what's next, who is free tonight, birthdays and dates this week,
// money between you, quick actions and your streak — and leaves out what the open tab already shows. Phones never see it.
import { h, keyOf, fromKey, relDay, addDays, startOfDay } from './util.js';
import * as F from './social.js';
import * as L from './life.js';
import * as HUB from './hub.js';
import * as SU from './social-ui.js';
import * as PU from './person-ui.js';
import * as LU from './life-ui.js';

let ctx = null, wide = false, lastView = 'today';
const MQ = '(min-width: 1600px)';
export function initBoard(c) {
  ctx = c;
  try { const mq = matchMedia(MQ); wide = mq.matches; mq.addEventListener?.('change', (e) => { wide = e.matches; renderBoard(lastView); }); } catch {}
}
const S = () => ctx.S();
const av = (f, o) => PU.ring(f, o);
const card = (cls, title, more, ...kids) => h('section', { class: `bd-card ${cls}` }, h('div', { class: 'bd-h' }, h('span', { class: 'grow' }, title), more || null), ...kids);
const more = (label, run) => h('button', { class: 'btn sm ghost', onClick: run }, label);

function nextUp() {
  const s = S(), now = new Date(), up = HUB.upcoming(s, now)[0];
  if (!up) return card('bd-now', 'Next', more('Plan', () => SU.inviteSheet([])), h('div', { class: 'small muted' }, 'Nothing planned yet.'));
  return card('bd-now', 'Next', null, h('button', { class: 'bd-next', onClick: () => SU.outingSheet(up) }, h('span', { class: 'bd-who' }, up.who.slice(0, 2).map(id => s.friends?.[id] ? av(s.friends[id], { size: 36 }) : null)),
    h('span', { class: 'grow' }, h('span', { class: 'tiny dim' }, `${relDay(fromKey(up.date))}${up.start != null ? ` ${F.hhmm(up.start)}` : ''}`), h('b', {}, up.what || 'Meet-up'), up.where ? h('span', { class: 'tiny dim' }, up.where) : null), h('span', { class: 'bd-go' }, '›')));
}
function freeTonight() {
  const s = S(), now = new Date(), today = startOfDay(now), faces = F.todayFaces(s, today, { busy: SU.busyOf(today), now, cfg: { show: 'free', sort: 'free', max: 8, order: [], hidden: { date: '', ids: [] } } }).filter(x => x.window);
  return card('bd-free', 'Free with you today', more('Grid', () => ctx.go('free')), faces.length ? h('div', { class: 'bd-faces' }, faces.map(x => h('button', { class: 'bd-face', onClick: () => PU.profileSheet(x.f), title: `${x.f.name}, ${SU.win(x.window)}` }, av(x.f, { size: 40, frac: x.frac }), h('small', {}, F.shortName(x.f))))) : h('div', { class: 'small muted' }, 'Nobody free at the same time as you today.'));
}
function dates() {
  const s = S(), list = F.birthdays(s, new Date(), 10);
  return card('bd-dates', 'Birthdays and dates', more('All', () => ctx.go('people', 'birthdays')), list.length ? list.slice(0, 6).map(b => h('div', { class: 'bd-line' }, b.friend ? av(b.friend, { size: 28 }) : h('span', { 'aria-hidden': 'true' }, '🎂'), h('span', { class: 'small grow' }, b.birthday ? `${b.name}` : `${b.name}: ${b.label}`), h('span', { class: 'tiny dim' }, b.inDays === 0 ? 'today' : b.inDays === 1 ? 'tomorrow' : `in ${b.inDays} d`))) : h('div', { class: 'small muted' }, 'None in the next ten days.'));
}
function money() {
  const s = S(), bal = Object.entries(F.balances(s)).filter(([id, v]) => s.friends?.[id] && Math.abs(v) > 0.009);
  if (!bal.length) return null;
  const owed = bal.filter(([, v]) => v > 0).reduce((t, [, v]) => t + v, 0), owe = bal.filter(([, v]) => v < 0).reduce((t, [, v]) => t - v, 0);
  return card('bd-money', 'Money between you', more('Outings', () => ctx.go('outings')), h('div', { class: 'row bd-moneyrow' }, owed ? h('div', {}, h('div', { class: 'bd-big ok' }, `${Math.round(owed)}`), h('div', { class: 'tiny dim' }, 'SAR owed to you')) : null, owe ? h('div', {}, h('div', { class: 'bd-big late' }, `${Math.round(owe)}`), h('div', { class: 'tiny dim' }, 'SAR you owe')) : null),
    bal.slice(0, 4).map(([id, v]) => h('div', { class: 'bd-line' }, av(s.friends[id], { size: 28 }), h('span', { class: 'small grow' }, F.shortName(s.friends[id])), h('span', { class: `tiny ${v > 0 ? 'ok' : 'late'}` }, `${v > 0 ? '+' : '−'}${Math.round(Math.abs(v) * 100) / 100}`), h('button', { class: 'btn sm ghost', onClick: () => PU.settleSheet(s.friends[id]) }, 'Settle'))));
}
function actions() {
  const a = (ic, l, run) => h('button', { class: 'bd-act', onClick: run }, h('span', { class: 'bd-ai', 'aria-hidden': 'true' }, ic), l);
  return card('bd-acts', 'Quick', null, h('div', { class: 'bd-actgrid' }, a('💬', 'Plan', () => SU.inviteSheet([])), a('📞', 'Log a call', () => PU.touchSheet()), a('📝', 'Log outing', () => SU.outingSheet(null)), a('🔎', 'Find a day', () => SU.findSheet()), a('🗓', 'Free time', () => PU.availabilitySheet()), a('＋', 'More', () => SU.addSheet())));
}
function streak() {
  const s = S(), n = L.weekStreak(s), got = L.stickers(s).filter(x => x.got).length, asks = L.asksNow(s).length;
  return card('bd-streak', 'Keeping in touch', more('Circles', () => ctx.go('people', 'circles')), h('div', { class: 'row bd-moneyrow' }, h('div', {}, h('div', { class: 'bd-big' }, `🔥 ${n}`), h('div', { class: 'tiny dim' }, `week${n === 1 ? '' : 's'} in a row`)), h('div', {}, h('div', { class: 'bd-big' }, `${got}`), h('div', { class: 'tiny dim' }, 'stickers'))),
    asks ? h('button', { class: 'btn sm', style: { marginTop: '8px' }, onClick: () => ctx.go('today') }, `👂 ${asks} thing${asks === 1 ? '' : 's'} to ask`) : null);
}
export function renderBoard(view = 'today') {
  lastView = view; const el = document.getElementById('board'); if (!el) return;
  if (!wide) { if (el.childElementCount) el.replaceChildren(); return; }
  const parts = { next: nextUp, free: freeTonight, acts: actions, dates, money, streak };
  const skip = { today: ['next', 'free', 'streak'], free: ['free'], outings: ['money', 'next'], people: ['dates'] }[view] || [];
  el.replaceChildren(...['next', 'free', 'acts', 'dates', 'money', 'streak'].filter(k => !skip.includes(k)).map(k => { try { return parts[k](); } catch (e) { console.error('board', k, e); return null; } }).filter(Boolean));
}
void keyOf; void addDays; void LU;
