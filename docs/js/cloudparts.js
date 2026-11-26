// How Clementine's data is laid out on Drive (claude/cloud-model.md, after Sudachi 1.4 and Zest 1.0): one core file (state.json:
// settings, tombstones, edit times, and the friends and contacts collections, which Mandarin reads from state.json for its
// Call / WhatsApp buttons) and every other record (outings, touches, polls, groups, the wishlist, treats, life events, asks,
// family links) split over 8 part files (part-00.json … part-07.json) by a hash of the record's id. Logging a call changes one
// part, so one small file is uploaded instead of everything; a sync where another device changed one outing downloads one part. Every part
// carries its own revision (appProperties.rev), so a device sees which parts moved from a single folder listing. A state.json
// from before the split (records inside it, e.g. a restored backup) is still read and merges the same way. Pure (no network).
import { RECORD_MAPS } from './store.js';

export const PARTS = 8;
export const LAYOUT = 2;                 // 1 = everything in state.json, 2 = core + parts
export const partName = (i) => `part-${String(i).padStart(2, '0')}.json`;
export const isPart = (name) => /^part-\d\d\.json$/.test(name || '');
const hash = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; };
/** Which part a record lives in: by collection + id (stable forever: never change PARTS without a migration). */
export const partOf = (coll, id) => hash(`${coll}:${id}`) % PARTS;
/** Kept in the core: Mandarin reads them from state.json (keep their shape and place stable). */
export const CORE_MAPS = ['friends', 'contacts'];
const MAPS = Object.keys(RECORD_MAPS).filter(k => !CORE_MAPS.includes(k));

/** A state → { core, parts: { 'part-00.json': {part, layout, recipes, meals, …}, … } } (all parts, empty ones included, so a part
 *  emptied by deletes is written empty rather than left with stale records). */
export function split(state) {
  const rest = { ...(state || {}) }, parts = {};
  for (let i = 0; i < PARTS; i++) { const p = { part: i, layout: LAYOUT }; for (const k of MAPS) p[k] = {}; parts[partName(i)] = p; }
  for (const k of MAPS) { for (const [id, r] of Object.entries(rest[k] || {})) parts[partName(partOf(k, id))][k][id] = r; delete rest[k]; }
  return { core: { ...rest, layout: LAYOUT, parts: PARTS }, parts };
}
/** core (may be a legacy state.json with records inside) + any parts read → one state for the merge. For the same id the newer
 *  record wins (they are merged record by record afterwards anyway). */
export function join(core, parts = {}) {
  const { layout, parts: _n, ...rest } = core || {};
  const out = { ...rest };
  for (const k of MAPS) {
    const m = { ...((core && core[k]) || {}) };
    for (const p of Object.values(parts)) if (p && typeof p === 'object' && p[k] && typeof p[k] === 'object') for (const [id, r] of Object.entries(p[k])) { if (!m[id] || (+r?.at || 0) >= (+m[id]?.at || 0)) m[id] = r; }
    out[k] = m;
  }
  return out;
}
