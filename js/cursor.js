/* ---------- change these three ---------- */
const DOT_SIZE = 6;    // width of the dot, in pixels
const LAG_MS = 120;    // how long the dot takes to catch up with the mouse, in milliseconds. 0 turns the lag off.
const TEAL_OUTLINE = false;   // true: thin teal line around the dot. false: the original plain dot.

/* The mouse pointer as one particle: a small dot that opens into a ring over anything clickable.
   The dot trails the mouse slightly. Over anything clickable it locks onto the mouse, and clicks always use the real mouse.
   The normal pointer is hidden only while the dot is on screen, so if this script fails, nothing changes.
   Add class="selectable" to text people may want to copy, and the normal text cursor shows there. */
(() => {
const mouse = matchMedia('(hover: hover) and (pointer: fine)'), still = matchMedia('(prefers-reduced-motion: reduce)');
const CLICKABLE = 'a[href], button, summary, label, [role="button"], [role="tab"]', TEXT = '.selectable, input, textarea';
const LOCK_MS = 45;                          // how quickly leftover lag closes on reaching a link
const root = document.documentElement, el = document.createElement('div');
el.className = 'cursor'; el.setAttribute('aria-hidden', 'true'); el.append(document.createElement('i'));
el.classList.toggle('teal', TEAL_OUTLINE);
el.style.setProperty('--dot', DOT_SIZE + 'px');
document.body.append(el);

let mx = 0, my = 0, last = 0, raf = 0, locked = false;
// js/name.js reads this, so the particles scatter around the dot you see.
const dot = window.pointerDot = {x: 0, y: 0, active: false, advance};

// Closes the same share of the gap per millisecond, so it feels the same at 60Hz and 120Hz and can't overshoot.
// (After three time constants, 95% of the gap is gone.)
function advance(now) {
  const dt = Math.max(0, now - last); if (!dt) return;
  last = now;
  const time = still.matches ? 0 : (locked ? LOCK_MS : LAG_MS) / 3, left = time ? Math.exp(-dt / time) : 0;
  dot.x = mx + (dot.x - mx) * left; dot.y = my + (dot.y - my) * left;
  if (Math.hypot(dot.x - mx, dot.y - my) < .1) { dot.x = mx; dot.y = my }
}
const draw = () => { el.style.transform = `translate(${dot.x}px, ${dot.y}px)` };
function frame(now) {
  advance(now); draw();
  raf = dot.x === mx && dot.y === my ? 0 : requestAnimationFrame(frame);
}
const hide = () => { root.classList.remove('has-cursor'); dot.active = false };
function look(target) {                      // what is the mouse over?
  const hit = target instanceof Element ? target : null;
  const text = !!hit?.closest(TEXT); locked = !text && !!hit?.closest(CLICKABLE);
  el.classList.toggle('ring', locked);
  root.classList.toggle('has-cursor', !text);
}
addEventListener('pointermove', e => {
  if (e.pointerType !== 'mouse' || !mouse.matches) return hide();
  const dx = e.clientX - mx, dy = e.clientY - my, hidden = !root.classList.contains('has-cursor');
  mx = e.clientX; my = e.clientY; look(e.target);
  if (hidden || still.matches || !LAG_MS) { dot.x = mx; dot.y = my }  // appear in place
  else if (locked) { dot.x += dx; dot.y += dy }                      // move exactly with the mouse
  dot.active = true; draw();
  if (!raf && (dot.x !== mx || dot.y !== my)) { last = performance.now(); raf = requestAnimationFrame(frame) }
}, {passive: true, capture: true});
// The page can move under a mouse that is standing still.
addEventListener('scroll', () => { if (root.classList.contains('has-cursor')) look(document.elementFromPoint(mx, my)) }, {passive: true});
addEventListener('pointerdown', e => { if (e.pointerType === 'mouse') el.classList.add('down'); else hide() });
for (const t of ['pointerup', 'pointercancel', 'blur']) addEventListener(t, () => el.classList.remove('down'));
for (const t of ['mouseleave', 'dragstart']) root.addEventListener(t, hide);
})();
