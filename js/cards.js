/* Builds the project cards from js/projects.js, then stacks them as you scroll.
   CSS pins each card near the top of the screen, so the next one slides over it.
   This script only shrinks and dims the card being covered, and on phones fades it out. */
(() => {
const make = (tag, props = {}, ...kids) => { const el = Object.assign(document.createElement(tag), props); el.append(...kids.filter(Boolean)); return el };
const PHONE = '(max-width: 600px)', SHORT = '(max-height: 700px)', PHONE_TALL = '(max-width: 600px) and (min-height: 760px)';
const SHRINK = .06, DIM = .55;               // how much a fully covered card shrinks and darkens

function picture(img) {
  const pic = make('img', {loading: 'lazy', decoding: 'async', alt: img.alt, width: img.size[0], height: img.size[1], src: img.file});
  if (img.phoneHeight) { pic.classList.add('limited'); pic.style.setProperty('--limit', img.phoneHeight + 'svh') }
  if (img.phoneTall) pic.classList.add('fill');
  // The sizes let the browser save the right space before an image arrives.
  const source = (media, srcset, size) => srcset && make('source', {media, srcset, width: size[0], height: size[1]});
  return make('picture', {className: img.hidePhone ? 'no-phone' : ''},
    source(PHONE_TALL, img.phoneTall, img.phoneTallSize), source(PHONE, img.phone, img.phoneSize), source(`(min-width: 601px) and ${SHORT}`, img.short, img.shortSize),
    pic);
}
// The first image's width-to-height ratio; css/style.css uses it to size the images and the caption together.
const ratios = ({size: [w, h], shortSize: [sw, sh] = [w, h]}) => `--ratio-tall:${(w / h).toFixed(4)};--ratio-short:${(sw / sh).toFixed(4)}`;
const card = p => make('article', {className: `card ${p.shape || ''} ${p.images.length > 1 ? 'pair' : 'one'}`},
  make('div', {className: 'words'},
    make('div', {}, make('h3', {textContent: p.title}), make('p', {className: 'what', textContent: p.what})),
    make('div', {},
      make('p', {className: 'result', textContent: p.result}),
      p.part && make('p', {className: 'part', textContent: p.part}),
      p.links && make('p', {className: 'links'}, ...p.links.map(l => make('a', {href: l.url, textContent: l.label}))))),
  make('figure', {className: 'shots', style: ratios(p.images[0])},
    make('div', {className: 'pics'}, ...p.images.map(picture)),
    p.caption && make('figcaption', {className: p.phoneCaption ? 'not-phone' : '', textContent: p.caption}),
    p.phoneCaption && make('figcaption', {className: 'phone', textContent: p.phoneCaption})));

const list = document.getElementById('cards'), cards = PROJECTS.map(card);
list.append(...cards);

/* ---------- stacking ---------- */
const still = matchMedia('(prefers-reduced-motion: reduce)'), phone = matchMedia(PHONE);
let queued = false;
function stack() {
  queued = false;
  const tops = cards.map(c => c.getBoundingClientRect().top), screen = innerHeight;
  cards.forEach((c, i) => {
    if (i === cards.length - 1) return;
    const pinned = parseFloat(getComputedStyle(cards[i + 1]).top) || 0;
    const over = Math.min(1, Math.max(0, (screen - tops[i + 1]) / (screen - pinned))), covered = still.matches ? 0 : over;
    // On phones a covered card also fades away, so its title never peeks out above the next one.
    c.style.opacity = phone.matches && over > .3 ? Math.max(0, 1 - (over - .3) / .6).toFixed(3) : '';
    c.style.setProperty('--dim', (covered * DIM).toFixed(3));
    c.style.transform = covered ? `scale(${(1 - covered * SHRINK).toFixed(4)})` : '';
  });
}
const queue = () => { if (!queued) { queued = true; requestAnimationFrame(stack) } };
// A card taller than the screen pins only once its bottom edge is in view, so nothing is ever hidden.
new ResizeObserver(() => { for (const c of cards) c.style.setProperty('--h', c.offsetHeight + 'px'); queue() }).observe(list);
addEventListener('scroll', queue, {passive: true});
addEventListener('resize', queue);
still.addEventListener('change', queue); phone.addEventListener('change', queue);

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
