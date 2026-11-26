// The weekly Claude loop: the packet (first names only, questions with stable ids, last week's answers) and the review treated
// as outside input (limits, allow-listed actions, hostile files). Made-up people only. Run: TZ=Asia/Riyadh node test/loop.mjs
import * as F from '../docs/js/social.js';
import * as CL from '../docs/js/claudeloop.js';
import { checker } from './helpers-node.mjs';

const { check, bad } = checker();
const NOW = new Date(2026, 10, 26, 9, 30), at = Date.parse('2026-11-10T10:00:00Z');
const fr = (id, name, extra = {}) => ({ id, name, nick: '', kind: 'other', every: 0, sched: {}, weeklyOff: [], hours: {}, phone: '0555000111', notes: 'private note', createdAt: at - 9e9, at, ...extra });
let s = { friends: { fa: fr('fa', 'Ann Able', { circle: 'inner' }), fb: fr('fb', 'Bo Bright', { circle: 'close' }), fc: fr('fc', 'Cy Cole') }, outings: {}, touches: {}, deleted: {} };
s = F.logOuting(s, { who: ['fb'], date: '2026-11-21', what: 'Padel', where: 'Court 3', rating: 4 }, NOW);
s = F.logTouch(s, { who: ['fc'], kind: 'call', date: '2026-11-24' }, NOW);

check(CL.weekStart(NOW) === '2026-11-20', 'weeks run Friday to Thursday');
const p = CL.buildPacket(s, { now: NOW, version: '1.4.0', note: 'Am I seeing my family enough?', health: { errors: [{ msg: 'x' }], failedSyncs: ['state: boom'] } });
check(p.schema === 1 && p.app === 'clementine' && p.week.start === '2026-11-20' && p.week.end === '2026-11-26' && !p.week.final, 'packet header');
check(p.summary.outings === 1 && p.summary.touches === 1 && p.summary.people === 2 && p.outings[0].who[0] === 'Bo', 'the week in numbers, first names only');
const txt = JSON.stringify(p);
check(!/0555000111|private note|Able/.test(txt), 'no phone numbers, notes or surnames in the packet');
check(p.questions.some(q => q.id === 'drift:fa:2026-11-20') && p.questions.some(q => q.id === 'note:2026-11-20' && q.kind === 'note'), 'questions with stable ids, the owner’s note among them');
check(p.health.errors.length === 1 && p.health.failedSyncs[0] === 'state: boom', 'the error log rides along');
check(CL.buildPacket(s, { now: NOW, final: true }).week.start === '2026-11-13', 'the final packet is last week’s');
check(CL.packetFingerprint(p) === CL.packetFingerprint({ ...p, generatedAt: 'later' }), 'an unchanged week has the same fingerprint');

// the review: outside input
const raw = { schema: 1, app: 'clementine', kind: 'week', week: { start: '2026-11-20', end: '2026-11-26' }, writtenAt: '2026-11-27T06:00:00Z', headline: 'A quiet week. '.repeat(40), score: { value: 140, why: 'two meet-ups' },
  sections: [{ title: 'Seen', lines: ['Bo', 7, null] }], focus: ['a', 'b', 'c', 'd'], followUps: [{ text: 'call Ann', status: 'weird' }],
  answers: [{ q: 'drift:fa:2026-11-20', text: 'Move Ann?', action: { kind: 'circle', friendId: 'fa', circle: 'close' } }, { q: 'x', text: 'Delete everyone', action: { kind: 'wipe' } }, { q: 'y', text: 'Ask', action: { kind: 'ask', friendId: 'nobody', text: 'hi' } }, { q: 'z', text: 'Meet', action: { kind: 'invite', friendIds: ['fa', 'zz'], what: 'Coffee' } }],
  shipped: [{ version: '1.4.1', what: 'fix' }, { version: 'v2', what: 'bad' }], needsYou: ['decide'] };
const r = CL.parseReview(raw, s);
check(r && r.headline.length === 240 && r.score.value === 100 && r.focus.length === 3 && r.sections[0].lines.length === 1, 'limits: headline, score, focus and lines are cut to size');
check(r.answers[0].action?.kind === 'circle' && !r.answers[1].action && !r.answers[2].action && r.answers[3].action.friendIds.length === 1 && r.dropped === 2, 'only allow-listed actions with known people survive');
check(r.followUps[0].status === 'too-early' && r.shipped.length === 1, 'unknown statuses and bad versions are dropped');
check(CL.parseReview({ ...raw, app: 'orange' }, s) === null && CL.parseReview([], s) === null && CL.parseReview({ ...raw, week: { start: 'soon' } }, s) === null, 'a file that is not a Clementine review is refused');
let t = CL.keepReview(s, r); t = CL.markAnswer(t, '2026-11-20', 'drift:fa:2026-11-20', 'accepted'); t = CL.applyAction(t, r.answers[0].action);
check(t.friends.fa.circle === 'close' && t.reviews['2026-11-20'].done['drift:fa:2026-11-20'] === 'accepted', 'a tap applies the action and remembers it');
const t2 = CL.keepReview(t, { ...r, writtenAt: '2026-11-27T08:00:00Z', headline: 'corrected' });
check(t2.reviews['2026-11-20'].headline === 'corrected' && t2.reviews['2026-11-20'].done['drift:fa:2026-11-20'] === 'accepted', 'a correction replaces the review but keeps your taps');
check(CL.keepReview(t2, { ...r, writtenAt: '2026-11-27T01:00:00Z' }) === t2, 'an older copy does not replace a newer one');
const p2 = CL.buildPacket(t2, { now: new Date(2026, 11, 3, 9) });
check(p2.lastReview?.week === '2026-11-20' && p2.lastReview.answers.find(a => a.q === 'drift:fa:2026-11-20').status === 'accepted', 'next week’s packet says what you did with the advice');

if (bad()) { console.log(`${bad()} check(s) FAILED`); process.exit(1); }
console.log('all good'); process.exit(0);
