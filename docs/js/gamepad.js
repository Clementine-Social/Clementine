// Steam Deck (or any controller) at the 27" monitor (Mephisto 12 / Yuzu 1.7 pattern): A presses the focused button, B steps back
// or closes, the D-pad walks the focus to the nearest button in that direction (a visible ring), L1/R1 change tabs, Start opens
// Settings. In cook mode the D-pad's left/right turn the page. Polls only while a pad is connected, and pauses in a hidden tab.
let opt = null, raf = 0, prev = [];
const FOCUSABLE = 'button:not([disabled]), a[href], input:not([type=hidden]):not([disabled]), select, textarea, [role=button], [tabindex="0"]';
const visible = (el) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== 'hidden'; };
function scope() { return [...document.querySelectorAll('.ck, .search, .sheet-bg')].pop() || document; }
/** Move the focus to the nearest focusable element in a direction (dx, dy ∈ -1, 0, 1). */
export function walk(dx, dy) {
  const all = [...scope().querySelectorAll(FOCUSABLE)].filter(visible);
  if (!all.length) return;
  const cur = document.activeElement && all.includes(document.activeElement) ? document.activeElement : null;
  if (!cur) { all[0].focus(); mark(all[0]); return; }
  const a = cur.getBoundingClientRect(), ax = a.left + a.width / 2, ay = a.top + a.height / 2;
  let best = null, bd = Infinity;
  for (const el of all) {
    if (el === cur) continue;
    const b = el.getBoundingClientRect(), bx = b.left + b.width / 2, by = b.top + b.height / 2, ddx = bx - ax, ddy = by - ay;
    if (dx && Math.sign(ddx) !== dx) continue; if (dy && Math.sign(ddy) !== dy) continue;
    if (dx && Math.abs(ddx) < 4) continue; if (dy && Math.abs(ddy) < 4) continue;
    const d = dx ? Math.abs(ddx) + Math.abs(ddy) * 2.5 : Math.abs(ddy) + Math.abs(ddx) * 2.5;
    if (d < bd) { bd = d; best = el; }
  }
  if (best) { best.focus({ preventScroll: false }); best.scrollIntoView({ block: 'nearest', inline: 'nearest' }); mark(best); }
}
function mark(el) { document.documentElement.classList.add('pad'); el.classList.add('pad-focus'); el.addEventListener('blur', () => el.classList.remove('pad-focus'), { once: true }); }
const key = (k) => document.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true }));
function press(i) {
  const cook = document.querySelector('.ck');
  switch (i) {
    case 0: { const el = document.activeElement; if (el && el !== document.body) el.click(); else walk(0, 1); break; }   // A
    case 1: opt.back(); break;                                                                                         // B
    case 12: cook ? walk(0, -1) : walk(0, -1); break;
    case 13: walk(0, 1); break;
    case 14: cook ? key('ArrowLeft') : walk(-1, 0); break;
    case 15: cook ? key('ArrowRight') : walk(1, 0); break;
    case 4: case 5: { if (cook || document.querySelector('.sheet-bg')) break; const tabs = opt.tabs(), curr = document.documentElement.dataset.view, j = tabs.indexOf(curr); opt.show(tabs[(j + (i === 5 ? 1 : -1) + tabs.length) % tabs.length] || 'today'); break; }
    case 9: if (!cook) opt.show('more'); break;                                                                       // Start
    case 8: key('?'); break;                                                                                            // Select/View: the keys list
  }
}
function loop() {
  raf = 0;
  if (document.visibilityState !== 'visible') return;
  const pads = [...(navigator.getGamepads?.() || [])].filter(Boolean); if (!pads.length) return;
  const b = pads[0].buttons.map(x => x.pressed);
  b.forEach((on, i) => { if (on && !prev[i]) press(i); });
  prev = b; raf = requestAnimationFrame(loop);
}
export function initPad(o) {
  opt = o;
  addEventListener('gamepadconnected', () => { if (!raf) raf = requestAnimationFrame(loop); });
  addEventListener('gamepaddisconnected', () => { prev = []; });
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && !raf && [...(navigator.getGamepads?.() || [])].some(Boolean)) raf = requestAnimationFrame(loop); });
  addEventListener('pointerdown', () => document.documentElement.classList.remove('pad'));
  if ([...(navigator.getGamepads?.() || [])].some(Boolean)) raf = requestAnimationFrame(loop);
}
