// The weekly review from Claude (claudeloop.js): read it, and tap the suggestions you agree with. Shown as text; only the
// allow-listed actions are buttons, and nothing changes without a tap.
import { h, toast, fromKey } from './util.js';
import * as F from './social.js';
import * as CL from './claudeloop.js';
import * as SU from './social-ui.js';

let ctx = null;
export function initLoop(c) { ctx = c; }
const S = () => ctx.S();
const dmy = (k) => { const d = fromKey(k); return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`; };
const STATUS = { followed: 'followed', 'not-followed': 'not followed', worked: 'worked', 'did-not-work': 'did not work', 'too-early': 'too early to say' };
function actionLabel(a, s) {
  const n = (id) => s.friends?.[id] ? F.shortName(s.friends[id]) : 'them';
  if (a.kind === 'circle') return a.circle ? `Move ${n(a.friendId)} to ${({ inner: 'inner circle', close: 'close friends', friends: 'friends', wider: 'wider circle' })[a.circle]}` : `Take ${n(a.friendId)} out of circles`;
  if (a.kind === 'every') return `Remind me about ${n(a.friendId)} every ${a.days} days`;
  if (a.kind === 'ask') return `Ask ${n(a.friendId)}: ${a.text}`;
  if (a.kind === 'invite') return `Plan a meet-up with ${a.friendIds.map(n).join(', ')}`;
  return 'Do it';
}
export function reviewSheet(week) {
  const s = S(), r = s.reviews?.[week]; if (!r) return;
  ctx.update(x => CL.markRead(x, week));
  const sec = (x) => h('section', { class: 'pf-sec' }, x.title ? h('h3', {}, x.title) : null, x.lines.map(l => h('p', { class: 'small', style: { margin: '4px 0' } }, l)));
  const ans = (a) => { const st = S().reviews?.[week]?.done?.[a.q], fits = a.action && CL.cleanAction(a.action, S());
    return h('div', { class: 'rv-ans' }, h('p', { class: 'small' }, a.text), a.action ? (st ? h('div', { class: `tiny ${st === 'accepted' ? 'ok' : 'dim'}` }, st === 'accepted' ? '✓ Done' : 'Not now') : fits ? h('div', { class: 'row wrap' },
      h('button', { class: 'btn sm primary', onClick: () => { if (a.action.kind === 'invite') { box.close(); SU.inviteSheet(a.action.friendIds, null, a.action.what); } else { const before = S(); ctx.update(x => CL.applyAction(x, a.action)); toast('Done', 'ok', { action: { label: 'Undo', run: () => ctx.update(() => before) } }); } ctx.update(x => CL.markAnswer(x, week, a.q, 'accepted')); if (a.action.kind !== 'invite') { box.close(); reviewSheet(week); } } }, actionLabel(a.action, S())),
      h('button', { class: 'btn sm ghost', onClick: () => { ctx.update(x => CL.markAnswer(x, week, a.q, 'dismissed')); box.close(); reviewSheet(week); } }, 'Not now')) : h('div', { class: 'tiny dim' }, 'No longer fits')) : null); };
  const box = ctx.sheet([h('h2', {}, `Your week with your people · ${dmy(r.week.start)}–${dmy(r.week.end)}`),
    h('div', { class: 'rv-head' }, r.score ? h('div', { class: 'rv-score', title: r.score.why }, h('b', {}, r.score.value), h('small', {}, '/100')) : null, h('div', { class: 'grow' }, h('p', { class: 'rv-headline' }, r.headline || 'Weekly review'), r.score?.why ? h('div', { class: 'tiny dim' }, r.score.why) : null)),
    ...r.sections.map(sec),
    r.focus.length ? h('section', { class: 'pf-sec' }, h('h3', {}, 'For next week'), h('ul', { class: 'rv-list' }, r.focus.map(x => h('li', { class: 'small' }, x)))) : null,
    r.answers.length ? h('section', { class: 'pf-sec' }, h('h3', {}, 'Answers and suggestions'), r.answers.map(ans)) : null,
    r.followUps.length ? h('section', { class: 'pf-sec' }, h('h3', {}, 'Last week’s advice'), r.followUps.map(x => h('div', { class: 'small' }, `${x.text} (${STATUS[x.status]})`))) : null,
    r.needsYou.length ? h('div', { class: 'card warn' }, h('div', { class: 'title' }, 'Needs your decision'), r.needsYou.map(x => h('div', { class: 'small' }, x))) : null,
    r.shipped.length ? h('section', { class: 'pf-sec' }, h('h3', {}, 'Fixed in the app'), r.shipped.map(x => h('div', { class: 'small' }, `${x.version}: ${x.what}`))) : null,
    r.full.length ? h('details', { class: 'pf-sec' }, h('summary', { class: 'title' }, 'The full report'), r.full.map(sec)) : null,
    r.dropped ? h('div', { class: 'tiny dim' }, `${r.dropped} suggestion${r.dropped === 1 ? ' was' : 's were'} not in a form Clementine can apply, so ${r.dropped === 1 ? 'it shows' : 'they show'} as text only.`) : null,
    h('div', { class: 'tiny dim', style: { marginTop: '10px' } }, 'Written by a scheduled Claude run from the weekly packet Clementine keeps on your Drive. It changes nothing by itself.')]);
}
/** Settings card: turn the loop on or off, ask your own question, send now, read the reviews. */
export function loopCard({ sendNow, last }) {
  const s = S(), c = ctx.custom().loop, list = CL.reviewList(s);
  const note = h('textarea', { rows: 2, class: 'inp', dir: 'auto', placeholder: 'A question for this week’s review (optional)', value: c.note, onChange: () => ctx.update(x => ctx.setCustom(x, 'loop', { note: note.value })) });
  return h('div', { class: 'card' }, h('div', { class: 'row' }, h('div', { class: 'title grow' }, 'Weekly review from Claude'), h('button', { class: `chip ${c.on ? 'sel' : ''}`, 'aria-pressed': String(c.on), onClick: () => { ctx.update(x => ctx.setCustom(x, 'loop', { on: !c.on })); ctx.render(); } }, c.on ? 'On' : 'Off')),
    h('div', { class: 'small muted' }, 'Each week Clementine keeps a short packet in its Drive folder: who you saw and called, your circles, what its own rules could not settle, and any errors. A scheduled Claude run reads it on Friday and writes a review back. First names only: no phone numbers, handles, notes or photos.'),
    c.on ? [note, h('div', { class: 'row wrap', style: { marginTop: '8px' } }, h('button', { class: 'btn sm', onClick: sendNow }, '⇪ Send this week’s packet now'), h('span', { class: 'tiny dim' }, last ? `last sent ${last}` : 'not sent yet'))] : null,
    list.length ? h('div', { class: 'list', style: { marginTop: '10px' } }, list.slice(0, 8).map(r => h('div', { class: 'item clickable', onClick: () => reviewSheet(r.id) }, h('div', { class: 'grow' }, h('div', { class: 'name' }, `${r.read ? '' : '● '}${dmy(r.week.start)}: ${r.headline || 'review'}`), h('div', { class: 'meta' }, [r.score ? `${r.score.value}/100` : '', `${r.answers.length} suggestion${r.answers.length === 1 ? '' : 's'}`].filter(Boolean).join(', ')))))) : h('div', { class: 'tiny dim', style: { marginTop: '8px' } }, 'No review yet.'));
}
