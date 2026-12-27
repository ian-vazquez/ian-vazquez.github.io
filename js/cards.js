/* Builds the project cards from js/projects.js, then stacks them as you scroll.
   CSS pins each card near the top of the screen, so the next one slides over it.
   This script only shrinks and dims the card being covered. */
(() => {
const make = (tag, props = {}, ...kids) => { const el = Object.assign(document.createElement(tag), props); el.append(...kids.filter(Boolean)); return el };
const PHONE = '(max-width: 600px)', SHORT = '(max-height: 700px)', PHONE_SHORT = '(max-width: 600px) and (max-height: 780px)';
const SHRINK = .06, DIM = .55;               // how much a fully covered card shrinks and darkens

function picture(img) {
  const pic = make('img', {loading: 'lazy', decoding: 'async', alt: img.alt, width: img.size[0], height: img.size[1], src: img.file});
  if (img.phoneHeight) { pic.classList.add('limited'); pic.style.setProperty('--limit', img.phoneHeight + 'svh') }
  const source = (media, srcset) => srcset && make('source', {media, srcset});
  return make('picture', {className: img.hidePhone ? 'no-phone' : ''},
    source(PHONE_SHORT, img.phoneShort), source(PHONE, img.phone), img.short && source(`(min-width: 601px) and ${SHORT}`, img.short),
    pic);
}
const card = p => make('article', {className: `card ${p.shape || ''} ${p.images.length > 1 ? 'pair' : 'one'}`},
  make('div', {className: 'words'},
    make('div', {}, make('h3', {textContent: p.title}), make('p', {className: 'what', textContent: p.what})),
    make('div', {},
      make('p', {className: 'result', textContent: p.result}),
      p.part && make('p', {className: 'part', textContent: p.part}),
      p.links && make('p', {className: 'links'}, ...p.links.map(l => make('a', {href: l.url, textContent: l.label}))))),
  make('figure', {className: 'shots'},
    make('div', {className: 'pics'}, ...p.images.map(picture)),
    p.caption && make('figcaption', {className: p.phoneCaption ? 'not-phone' : '', textContent: p.caption}),
    p.phoneCaption && make('figcaption', {className: 'phone', textContent: p.phoneCaption})));

const list = document.getElementById('cards'), cards = PROJECTS.map(card);
list.append(...cards);

/* ---------- stacking ---------- */
const still = matchMedia('(prefers-reduced-motion: reduce)');
let queued = false;
function stack() {
  queued = false;
  const tops = cards.map(c => c.getBoundingClientRect().top), screen = innerHeight;
  cards.forEach((c, i) => {
    if (i === cards.length - 1) return;
    const pinned = parseFloat(getComputedStyle(cards[i + 1]).top) || 0;
    const covered = still.matches ? 0 : Math.min(1, Math.max(0, (screen - tops[i + 1]) / (screen - pinned)));
    c.style.setProperty('--dim', (covered * DIM).toFixed(3));
    c.style.transform = covered ? `scale(${(1 - covered * SHRINK).toFixed(4)})` : '';
  });
}
const queue = () => { if (!queued) { queued = true; requestAnimationFrame(stack) } };
// A card taller than the screen pins only once its bottom edge is in view, so nothing is ever hidden.
new ResizeObserver(() => { for (const c of cards) c.style.setProperty('--h', c.offsetHeight + 'px'); queue() }).observe(list);
addEventListener('scroll', queue, {passive: true});
addEventListener('resize', queue);
still.addEventListener('change', queue);

// Tabbing to a link on a covered card brings that card back into view.
list.addEventListener('focusin', e => {
  const i = cards.indexOf(e.target.closest('.card')), next = cards[i + 1];
  if (!next || !e.target.matches(':focus-visible') || next.getBoundingClientRect().top > innerHeight * .8) return;
  const gap = parseFloat(getComputedStyle(list).rowGap) || 0;
  let y = list.getBoundingClientRect().top + scrollY;
  for (let k = 0; k < i; k++) y += cards[k].offsetHeight + gap;
  scrollTo(0, y - parseFloat(getComputedStyle(cards[i]).top));
});
})();
