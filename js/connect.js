/* Connect: each tile shows the panel in the same position below it. Without this script, all panels are simply listed. */
(() => {
const box = document.getElementById('connect'), bar = box.querySelector('.tiles'), area = box.querySelector('.panels');
const tiles = [...bar.children], panels = [...area.children];
let now = -1;

function show(i, focus) {
  if (i !== now) {
    const next = panels[i];
    next.classList.add('next'); next.offsetWidth; next.classList.remove('next');   // start just below, then rise into place
    tiles.forEach((t, k) => { t.setAttribute('aria-selected', k === i); t.tabIndex = k === i ? 0 : -1; panels[k].classList.toggle('on', k === i) });
    now = i;
  }
  if (focus) tiles[i].focus();
}
bar.setAttribute('role', 'tablist'); bar.setAttribute('aria-label', 'Ways to reach me');
tiles.forEach((t, i) => {
  t.id = 'tile-' + i; panels[i].id = 'panel-' + i;
  t.setAttribute('role', 'tab'); t.setAttribute('aria-controls', 'panel-' + i);
  panels[i].setAttribute('role', 'tabpanel'); panels[i].setAttribute('aria-labelledby', 'tile-' + i);
  t.addEventListener('click', () => show(i));
});
bar.addEventListener('keydown', e => {
  const to = {ArrowRight: now + 1, ArrowDown: now + 1, ArrowLeft: now - 1, ArrowUp: now - 1, Home: 0, End: tiles.length - 1}[e.key];
  if (to === undefined) return;
  e.preventDefault(); show((to + tiles.length) % tiles.length, true);
});
area.classList.add('switching'); bar.hidden = false; show(0);

for (const b of box.querySelectorAll('[data-copy]')) {
  if (!navigator.clipboard) continue;        // the address can still be selected by hand
  const label = b.textContent; let timer;
  b.hidden = false; b.setAttribute('aria-live', 'polite');
  b.addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(b.dataset.copy); b.textContent = 'Copied' } catch { b.textContent = 'Select it above to copy' }
    clearTimeout(timer); timer = setTimeout(() => { b.textContent = label }, 1800);
  });
}
})();
