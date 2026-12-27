/* Builds the project cards from js/projects.js. */
(() => {
const make = (tag, props = {}, ...kids) => { const el = Object.assign(document.createElement(tag), props); el.append(...kids); return el };
const PHONE = '(max-width: 600px)', SHORT = '(max-height: 700px)', PHONE_SHORT = '(max-width: 600px) and (max-height: 780px)';

function picture(img) {
  const source = (media, srcset) => make('source', {media, srcset});
  const el = make('picture');
  if (img.phone) el.append(source(PHONE_SHORT, img.phoneShort || img.phone), source(PHONE, img.phone));
  else el.className = 'no-phone';
  if (img.short) el.append(source(SHORT, img.short));
  el.append(make('img', {loading: 'lazy', decoding: 'async', alt: img.alt, width: img.size[0], height: img.size[1], src: img.file}));
  return el;
}
const card = p => make('article', {className: 'card'},
  make('div', {className: 'words'},
    make('div', {}, make('h3', {textContent: p.title}), make('p', {className: 'what', textContent: p.what})),
    make('div', {},
      make('p', {className: 'result', textContent: p.result}),
      make('p', {className: 'links'}, ...p.links.map(l => make('a', {href: l.url, textContent: l.label}))))),
  make('div', {className: 'shots'}, ...p.images.map(picture)));

document.getElementById('cards').append(...PROJECTS.map(card));
})();
