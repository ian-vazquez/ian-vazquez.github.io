/* Menu links travel to their section instead of jumping, the menu bar hides and returns as you scroll,
   and the footer shows the current year. */
(() => {
const SHORTEST = 700, LONGEST = 1550;        // how long a trip takes, in milliseconds
const BASE = 560, PER_SCREEN = 190;          // in between: BASE plus this much for every screen of distance
const still = matchMedia('(prefers-reduced-motion: reduce)');
const ease = t => t * t * t * (t * (6 * t - 15) + 10);   // gentle start, gentle landing, no bounce
const go = y => scrollTo({top: y, behavior: 'instant'});
let raf = 0, y = 0;

// The sections themselves are never sticky (only the cards inside are), so this is right from anywhere on the page.
const spot = section => Math.min(document.documentElement.scrollHeight - innerHeight, Math.max(0, section.getBoundingClientRect().top + scrollY));

/* ---------- menu bar ---------- */
const bar = document.querySelector('.top'), NUDGE = 4;   // ignore scrolls smaller than this many pixels
let last = 0, quiet = 0;                     // where the page last was; and until when page moves are not the visitor's own
bar.classList.add('bar');
function showBar(show) {
  const down = scrollY > 2;                  // at the very top it always shows
  bar.classList.toggle('scrolled', down); bar.classList.toggle('away', down && !show);
}
const settle = () => { last = scrollY; showBar(false) };       // the page moved itself: stay out of the way
const hush = () => { quiet = performance.now() + 200; settle() };
const tabbedTo = el => bar.contains(el) && el.matches(':focus-visible');
addEventListener('scroll', () => {
  if (raf || performance.now() < quiet) return settle();
  // Phones bounce past both ends of the page; the clamp keeps that from looking like a change of direction.
  const at = Math.max(0, Math.min(scrollY, document.documentElement.scrollHeight - innerHeight));
  if (at > 2 && Math.abs(at - last) < NUDGE) return;
  showBar(at < last || tabbedTo(document.activeElement)); last = at;
}, {passive: true});
document.addEventListener('focusin', e => {  // the keyboard brings the bar out, and never leaves it covering what has focus
  if (tabbedTo(e.target)) showBar(true); else if (e.target.matches(':focus-visible')) hush();
});
for (const type of ['popstate', 'hashchange', 'resize']) addEventListener(type, hush);
settle();

/* ---------- menu trips ---------- */
const STOP = ['wheel', 'touchstart', 'pointerdown', 'keydown', 'popstate', 'resize'];
function stop() {
  cancelAnimationFrame(raf); raf = 0;
  for (const type of STOP) removeEventListener(type, stop, true);
}
function arrive(section) {
  stop(); go(spot(section)); settle();
  // Focus the heading, so Tab and screen readers carry on from here. It stops being focusable once left.
  const heading = section.querySelector('h1, h2');
  heading.tabIndex = -1; heading.focus({preventScroll: true});
  heading.addEventListener('blur', () => heading.removeAttribute('tabindex'), {once: true});
}
function travel(section) {
  stop();
  const from = scrollY, way = spot(section) - from, began = performance.now();
  if (still.matches || Math.abs(way) < 2) return arrive(section);
  const time = Math.min(LONGEST, Math.max(SHORTEST, BASE + PER_SCREEN * Math.abs(way) / innerHeight));
  y = from; showBar(false);
  for (const type of STOP) addEventListener(type, stop, {capture: true, passive: true});
  raf = requestAnimationFrame(function step(now) {
    if (Math.abs(scrollY - y) > 3) return stop();         // something else moved the page, such as the scroll bar
    const t = Math.max(0, (now - began) / time);
    if (t >= 1) return arrive(section);
    go(from + way * ease(t)); y = scrollY;
    raf = requestAnimationFrame(step);
  });
}
document.addEventListener('click', e => {
  const link = e.target.closest('a[href^="#"]'), section = link && document.getElementById(link.hash.slice(1));
  if (!section || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  e.preventDefault();
  if (location.hash !== link.hash) history.pushState(null, '', link.hash);   // keeps the back button working
  travel(section);
});

document.getElementById('year').textContent = Math.max(2026, new Date().getFullYear());
})();
