/* ---------- intro timing, in milliseconds ---------- */
const HI_GATHER_MS = 600;     // scattered dots gather into "Hi!"
const HI_HOLD_MS = 550;       // "Hi!" stays still
const HI_TO_NAME_MS = 850;    // "Hi!" turns into "I'm Ian"

/* "I'm Ian" made of particles that turn into a bar chart as you scroll.
   On the first visit the same particles spell "Hi!" before they spell the name (see "the intro" below).
   1. The browser lays out the <h1> and the chart normally. We measure both.
   2. Every particle gets two addresses: a spot inside a letter ("home") and a spot inside a bar ("goal").
   3. Scrolling sets how far along the trip each particle's resting place ("base") is.
   4. Each frame, the cursor pushes nearby particles and a damped spring pulls every one back to its base.
   5. WebGL draws them all as small round points in one call. */
(() => {
const COUNT = {wide: 42000, phone: 28000};
const SPRING = 42, DAMPING = 13.5;           // damping above 2*sqrt(SPRING) means no bounce
const PUSH = 46, FAST_PUSH = 34000, FAST_DRAG = 15000; // gentle push (times reach); the other two only build with speed
const MAX_SPEED = 3200;
const CHART_SCATTER = .65;                    // size of the scatter over the chart, compared with over the name
const TRIP = .72;                            // share of the pinned scroll spent travelling; the rest holds the chart
const SPREAD = .8;                           // how staggered the departures are

const title = document.getElementById('name'), canvas = document.getElementById('particles'), hero = canvas.parentElement;
const story = hero.parentElement, about = document.getElementById('about'), root = document.documentElement;
const bars = [...about.querySelectorAll('.bars li')], LOW = bars.findIndex(b => b.className === 'low');
const still = matchMedia('(prefers-reduced-motion: reduce)');
const showName = () => root.classList.remove('intro');   // index.html hides the heading while "Hi!" is on its way
const unlock = () => root.classList.remove('greeting');   // scrolling waits until the intro is over
const gl = canvas.getContext('webgl2', {alpha: true, antialias: false, powerPreference: 'high-performance'});
if (!gl) return unlock(), showName();                // the plain heading and chart stay visible

let n = 0, W = 0, H = 0, dpr = 1, reach = 90;
let home, goal, delay, base, pos, vel, mass, swirl, stray;
let p = 0, placed = -1;                      // p: 0 is the name, 1 is the chart
let intro = null;                            // the "Hi!" clocks while it plays, otherwise null
let hi, dust, lead, late;                    // each particle's spot in "Hi!", where it starts, and how late it leaves

/* ---------- drawing ---------- */
const shader = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s };
const prog = gl.createProgram();
gl.attachShader(prog, shader(gl.VERTEX_SHADER, `
attribute vec2 home, goal, pos, hi; attribute float radius, delay, bar, lead;
uniform vec2 size; uniform float dpr, p, turn, barRadius; uniform vec4 rects[24]; uniform vec3 ink, silver, tint;
varying float r, atName, atBar, atHi; varying vec3 color; varying vec4 rect;
void main(){
  float dn = distance(home, pos), db = distance(goal, pos), t = clamp(p * (1. + SPREAD) - delay * SPREAD, 0., 1.);
  atName = 1. - smoothstep(0.2, 1.8, dn); atBar = 1. - smoothstep(0.2, 1.8, db);
  // turn: 0 is "Hi!", 1 is the name. A particle is trimmed only by the letters it currently belongs to.
  float dh = distance(hi, pos), k = clamp(turn * (1. + SPREAD) - lead * SPREAD, 0., 1.), named = smoothstep(.5, 1., k);
  atHi = (1. - smoothstep(0.2, 1.8, dh)) * (1. - smoothstep(0., .5, k)); atName *= named; atBar *= named;
  float full = mix(radius, barRadius, step(.5, t));
  r = mix(full, radius * .42, smoothstep(0.4, 7.0, min(min(dn, db), dh + k * 1000.))) * dpr;   // packed at rest, finer when loose
  rect = rects[int(bar)];
  color = mix(ink, abs(bar - LOW) < .5 ? tint : silver, smoothstep(.1, .8, t));
  gl_Position = vec4(pos.x / size.x * 2. - 1., 1. - pos.y / size.y * 2., 0., 1.);
  gl_PointSize = r * 2. + 2.;
}`.replaceAll('SPREAD', SPREAD.toFixed(2)).replace('LOW', LOW.toFixed(1))));
gl.attachShader(prog, shader(gl.FRAGMENT_SHADER, `
precision highp float; varying float r, atName, atBar, atHi; varying vec3 color; varying vec4 rect;
uniform sampler2D letters, hello; uniform vec4 area, helloArea; uniform float glow;
float inside(sampler2D text, vec4 box){
  vec2 uv = (gl_FragCoord.xy - box.xy) / box.zw;
  return uv.x < 0. || uv.y < 0. || uv.x > 1. || uv.y > 1. ? 0. : texture2D(text, uv).a;
}
void main(){
  float d = length(gl_PointCoord - .5) * (r * 2. + 2.);
  float a = clamp(r - d + .5, 0., 1.);
  // At rest a particle is trimmed by the real outline of its letter or bar, so edges are as sharp as normal text.
  vec2 e = clamp(gl_FragCoord.xy - rect.xy + .5, 0., 1.) * clamp(rect.zw - gl_FragCoord.xy + .5, 0., 1.);
  a *= mix(1., inside(letters, area), atName) * mix(1., e.x * e.y, atBar) * mix(1., inside(hello, helloArea), atHi) * glow;
  gl_FragColor = vec4(color * a, a);
}`));
gl.linkProgram(prog);
if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return unlock(), showName(), console.warn(gl.getProgramInfoLog(prog));
gl.useProgram(prog);
const U = {}, buffers = {};
for (const k of ['size', 'dpr', 'p', 'barRadius', 'rects', 'ink', 'silver', 'tint', 'area', 'turn', 'glow', 'letters', 'hello', 'helloArea']) U[k] = gl.getUniformLocation(prog, k);
const attr = (k, dim, data, use) => {
  const loc = gl.getAttribLocation(prog, k);
  gl.bindBuffer(gl.ARRAY_BUFFER, buffers[k] ??= gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, data, use);
  gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, dim, gl.FLOAT, false, 0, 0);
};
gl.enable(gl.BLEND); gl.blendEquation(gl.MAX);   // overlapping particles merge instead of building up
gl.uniform1i(U.letters, 0); gl.uniform1i(U.hello, 1);
for (const unit of [1, 0]) {                 // one picture of the letters of "Hi!", one of the name
gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
for (const [k, v] of [['MIN_FILTER', 'NEAREST'], ['MAG_FILTER', 'NEAREST'], ['WRAP_S', 'CLAMP_TO_EDGE'], ['WRAP_T', 'CLAMP_TO_EDGE']]) gl.texParameteri(gl.TEXTURE_2D, gl['TEXTURE_' + k], gl[v]);
}
gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);

function draw() {
  gl.uniform1f(U.p, p);
  gl.uniform1f(U.turn, intro ? Math.min(1, intro.turn / HI_TO_NAME_MS) : 1);
  gl.uniform1f(U.glow, intro ? Math.min(1, .25 + intro.clock / HI_GATHER_MS) : 1);   // the first dots are faint
  gl.bindBuffer(gl.ARRAY_BUFFER, buffers.pos);
  gl.bufferSubData(gl.ARRAY_BUFFER, 0, pos);
  gl.clear(gl.COLOR_BUFFER_BIT);
  gl.drawArrays(gl.POINTS, 0, n);
}

/* ---------- turning the text into particles ---------- */
// Draws the letters of an element exactly where the browser put them, so we can see which pixels are ink.
function picture(el, frame0) {
  const css = getComputedStyle(el), S = dpr, box = el.getBoundingClientRect(), pad = 20;
  const x0 = Math.round((box.left - frame0.left - pad) * S) / S, y0 = Math.round((box.top - frame0.top - pad) * S) / S;
  const w = Math.ceil(box.width + pad * 2) * S, h = Math.ceil(box.height + pad * 2) * S;
  const c = Object.assign(document.createElement('canvas'), {width: w, height: h}).getContext('2d', {willReadFrequently: true});
  c.scale(S, S); c.font = `${css.fontWeight} ${css.fontSize} ${css.fontFamily}`;
  const ascent = c.measureText('I').fontBoundingBoxAscent, range = document.createRange();
  for (const span of el.children) for (let i = 0, t = span.firstChild; i < t.length; i++) {
    range.setStart(t, i); range.setEnd(t, i + 1);
    const r = range.getBoundingClientRect();
    c.fillText(t.data[i], r.left - frame0.left - x0, r.top - frame0.top - y0 + ascent);
  }
  return {x0, y0, w, h, canvas: c.canvas, px: c.getImageData(0, 0, w, h).data};
}
// Evenly spaced spots on the ink, then nudged at random so there are no rows to see.
function fill({x0, y0, w, h, px}, gap) {
  const P = [], S = dpr;
  for (let y = 0, row = 0; y < h; y += gap * .866, row++) for (let x = row % 2 * gap / 2; x < w; x += gap) {
    const X = x + (Math.random() - .5) * gap * .7, Y = y + (Math.random() - .5) * gap * .7;
    let near = false;                        // keep it if any ink is within half a gap
    for (const [a, b] of [[0, 0], [.5, 0], [-.5, 0], [0, .5], [0, -.5]]) {
      const u = X + a * gap | 0, v = Y + b * gap | 0;
      if (u >= 0 && v >= 0 && u < w && v < h && px[(v * w + u) * 4 + 3] > 20) { near = true; break }
    }
    if (near) P.push(X / S + x0, Y / S + y0);
  }
  return P;
}
function build() {
  W = hero.clientWidth; H = hero.clientHeight; dpr = Math.min(devicePixelRatio || 1, 2);
  const frame0 = hero.getBoundingClientRect(), css = getComputedStyle(title), S = dpr;
  const name = picture(title, frame0), {x0, y0, h, w, px} = name;
  let area = 0;
  for (let i = 3; i < px.length; i += 4) if (px[i] > 20) area++;
  const gap = Math.sqrt(area / (W > 700 ? COUNT.wide : COUNT.phone) / .866), P = fill(name, gap);

  n = P.length / 2; home = new Float32Array(P); base = new Float32Array(P); pos = new Float32Array(P); vel = new Float32Array(n * 2);
  mass = new Float32Array(n); swirl = new Float32Array(n); stray = new Float32Array(n * 2);
  for (let i = 0; i < n; i++) {
    const x = home[i*2], y = home[i*2+1];
    const turn = Math.random() * 6.283, far = Math.sqrt(Math.random());
    stray[i*2] = Math.cos(turn) * far; stray[i*2+1] = Math.sin(turn) * far; // each one's own direction in a fast swipe
    mass[i] = .55 + Math.random() * .9;      // some travel further in a fast swipe, so clumps open up
    swirl[i] = .55 * Math.sin(x * .021 + Math.sin(y * .017) * 2) + (Math.random() - .5) * .5;
  }
  const chart = plan(frame0);
  reach = Math.min(92, Math.max(48, parseFloat(css.fontSize) * .24));
  canvas.width = W * dpr; canvas.height = H * dpr; gl.viewport(0, 0, canvas.width, canvas.height);
  attr('home', 2, home, gl.STATIC_DRAW); attr('radius', 1, new Float32Array(n).fill(gap * 1.15 / S), gl.STATIC_DRAW); attr('pos', 2, pos, gl.DYNAMIC_DRAW);
  attr('goal', 2, goal, gl.STATIC_DRAW); attr('delay', 1, delay, gl.STATIC_DRAW); attr('bar', 1, chart.bar, gl.STATIC_DRAW);
  gl.uniform4fv(U.rects, chart.rects); gl.uniform1f(U.barRadius, chart.gap * 1.15);
  gl.uniform3f(U.silver, .706, .737, .788); gl.uniform3f(U.tint, .525, .773, .776);
  gl.uniform2f(U.size, W, H); gl.uniform1f(U.dpr, dpr); gl.uniform3f(U.ink, .953, .961, .973);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, name.canvas);
  gl.uniform4f(U.area, Math.round(x0 * dpr), canvas.height - Math.round(y0 * dpr) - h, w, h);
  greet(frame0, gap);
  p = target(); placed = -1; place(); pos.set(base); reveal(); draw();
  showName();                                // the particles have taken over from the heading
}

/* ---------- a spot in the chart for every particle ---------- */
function plan(frame0) {
  const boxes = bars.map(b => { const r = b.lastElementChild.getBoundingClientRect(); return {l: r.left - frame0.left, t: r.top - frame0.top, w: r.width, h: r.height} });
  // Snap to whole screen pixels so all 24 bars are equally crisp.
  const snap = v => Math.round(v * dpr) / dpr;
  for (const b of boxes) { const r = snap(b.l + b.w), f = snap(b.t + b.h); b.l = snap(b.l); b.t = snap(b.t); b.w = r - b.l; b.h = f - b.t }
  // Same loose packing as the letters. Widen the gap until there are no more spots than particles.
  let gap = Math.sqrt(boxes.reduce((s, b) => s + b.w * b.h, 0) / n / .866), spots;
  do {
    spots = []; gap *= 1.006;
    boxes.forEach((b, k) => {
      const across = Math.max(1, Math.round(b.w / gap)), gx = b.w / across, rows = Math.max(1, Math.round(b.h / (gap * .866))), gy = b.h / rows;
      for (let y = 0; y < rows; y++) for (let x = 0; x < across; x++) spots.push([b.l + (x + (y % 2 ? .75 : .25)) * gx, b.t + (y + .5) * gy, k]);
    });
  } while (spots.length > n);
  const real = spots.length;
  while (spots.length < n) spots.push(spots[Math.random() * real | 0]);  // the few left over double up
  // Match left to left and top to top, loosely, so the streams flow instead of crossing at random.
  const loose = W * .1, ids = Array.from({length: n}, (_, i) => i), key = new Float32Array(n);
  for (let i = 0; i < n; i++) key[i] = home[i*2] + (Math.random() - .5) * loose;
  ids.sort((a, b) => key[a] - key[b]); spots.sort((a, b) => a[2] - b[2]);
  goal = new Float32Array(n * 2); delay = new Float32Array(n);
  const bar = new Float32Array(n);
  for (let from = 0; from < n;) {
    let to = from; while (to < n && spots[to][2] === spots[from][2]) to++;
    const group = ids.slice(from, to).sort((a, b) => home[a*2+1] - home[b*2+1]), col = spots.slice(from, to).sort((a, b) => a[1] - b[1]);
    group.forEach((i, q) => {
      const s = col[q]; goal[i*2] = s[0] + (Math.random() - .5) * gap * .5; goal[i*2+1] = s[1] + (Math.random() - .5) * gap * .5;
      bar[i] = s[2]; delay[i] = .45 * home[i*2] / W + .55 * Math.random();
    });
    from = to;
  }
  const rects = new Float32Array(96);
  boxes.forEach((b, k) => rects.set([b.l * dpr, (H - b.t - b.h) * dpr, (b.l + b.w) * dpr, (H - b.t) * dpr], k * 4));
  return {bar, rects, gap};
}

/* ---------- the intro ----------
   Every particle gets two more addresses: a random spot on the screen ("dust") and a spot inside "Hi!" ("hi").
   Two clocks run. The first carries it from dust to hi. The second carries it from there to wherever the name (or, if
   the page is already scrolling, the chart) wants it. Skipping starts the second clock early and runs it faster, so
   there is no jump: each particle just bends toward the name from wherever it is. */
function greet(frame0, gap) {
  if (!intro) {                              // not playing: the shader still needs something to read
    hi = dust = lead = late = null;
    for (const k of ['hi', 'lead']) { const at = gl.getAttribLocation(prog, k); gl.disableVertexAttribArray(at); gl.vertexAttrib2f(at, 0, 0) }
    return;
  }
  // Lay out "Hi!" with the name's own style, draw it, then center it by its ink rather than its box.
  const word = title.cloneNode(); word.removeAttribute('id'); word.append(Object.assign(document.createElement('span'), {textContent: 'Hi!'}));
  word.style.cssText = 'position:absolute;visibility:hidden'; title.after(word);
  const pic = picture(word, frame0), {w, h, px} = pic; word.remove();
  let l = w, r = 0, t = h, b = 0;
  for (let y = 0, i = 3; y < h; y++) for (let x = 0; x < w; x++, i += 4) if (px[i] > 127) { if (x < l) l = x; if (x > r) r = x; if (y < t) t = y; if (y > b) b = y }
  pic.x0 = Math.round(W * dpr / 2 - (l + r + 1) / 2) / dpr; pic.y0 = Math.round(Math.min(H, innerHeight) * dpr / 2 - (t + b + 1) / 2) / dpr;
  let flat, tight = gap;
  do { flat = fill(pic, tight); tight *= 1.02 } while (flat.length / 2 > n);
  const spots = []; for (let i = 0; i < flat.length; i += 2) spots.push([flat[i], flat[i+1]]);
  const real = spots.length; while (spots.length < n) spots.push(spots[Math.random() * real | 0]);   // the rest double up
  // Match left to left and top to top, loosely, as the chart does.
  const loose = W * .1, key = new Float32Array(n), ids = Array.from({length: n}, (_, i) => i), slice = Math.ceil(n / 24);
  for (let i = 0; i < n; i++) key[i] = home[i*2] + (Math.random() - .5) * loose;
  ids.sort((a, b) => key[a] - key[b]); spots.sort((a, b) => a[0] - b[0]);
  hi = new Float32Array(n * 2); dust = new Float32Array(n * 2); lead = new Float32Array(n); late = new Float32Array(n);
  for (let from = 0; from < n; from += slice) {
    const group = ids.slice(from, from + slice).sort((a, b) => home[a*2+1] - home[b*2+1]), col = spots.slice(from, from + slice).sort((a, b) => a[1] - b[1]);
    group.forEach((i, q) => {
      hi[i*2] = col[q][0]; hi[i*2+1] = col[q][1];
      dust[i*2] = (Math.random() * 1.1 - .05) * W; dust[i*2+1] = (Math.random() * 1.1 - .05) * H;   // edge to edge
      lead[i] = .45 * col[q][0] / W + .55 * Math.random(); late[i] = Math.random();
    });
  }
  attr('hi', 2, hi, gl.STATIC_DRAW); attr('lead', 1, lead, gl.STATIC_DRAW);
  gl.activeTexture(gl.TEXTURE1); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, pic.canvas); gl.activeTexture(gl.TEXTURE0);
  gl.uniform4f(U.helloArea, Math.round(pic.x0 * dpr), canvas.height - Math.round(pic.y0 * dpr) - h, w, h);
}
// Clicks, taps and keys hurry it along. Keys that would scroll do nothing, because scrolling is off until it ends.
const SCROLL_KEYS = [' ', 'ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End'];
const SKIPS = {pointerdown: e => e.pointerType === 'mouse', click: () => true, keydown: e => !SCROLL_KEYS.includes(e.key), scroll: () => scrollY > 1};
const skip = e => { if (intro && SKIPS[e.type](e)) intro.skipped = true };
function openIntro() {
  clearTimeout(window.introGuard);           // from here closeIntro() turns scrolling back on
  intro = {clock: 0, turn: 0, rate: 1, skipped: false};
  try { sessionStorage.setItem('said-hi', '1') } catch {}
  for (const type in SKIPS) addEventListener(type, skip, {capture: true, passive: true});
}
function closeIntro() {
  intro = null; placed = -1; unlock();
  for (const type in SKIPS) removeEventListener(type, skip, true);
}
function runIntro(ms) {
  intro.rate += ((intro.skipped ? 2.2 : 1) - intro.rate) * (1 - Math.exp(-.012 * ms));
  intro.clock += ms * intro.rate;
  if (intro.skipped || intro.clock > HI_GATHER_MS + HI_HOLD_MS) intro.turn += ms * intro.rate;
  if (intro.turn >= HI_TO_NAME_MS) closeIntro();
}

/* ---------- scrolling ---------- */
const target = () => {
  const room = story.offsetHeight - hero.offsetHeight, gone = -story.getBoundingClientRect().top;
  return Math.min(1, Math.max(0, gone / (room * TRIP)));
};
function place() {                           // moves every particle's resting place to match p
  if (p === placed && !intro) return;
  placed = p;
  const wide = Math.min(W, H) * .1, gathered = intro && Math.min(1, intro.clock / HI_GATHER_MS), turned = intro && intro.turn / HI_TO_NAME_MS;
  for (let i = 0, j = 0; i < n; i++, j += 2) {
    const t = Math.min(1, Math.max(0, p * (1 + SPREAD) - delay[i] * SPREAD)), e = t * t * (3 - 2 * t);
    const hx = home[j], hy = home[j+1], gx = goal[j] - hx, gy = goal[j+1] - hy;
    const arc = 4 * e * (1 - e), curl = swirl[i] * .5;        // zero at both ends, widest halfway
    let x = hx + gx * e + arc * (stray[j] * wide - gy * curl), y = hy + gy * e + arc * (stray[j+1] * wide + gx * curl);
    if (intro) {                             // dust to "Hi!", and from there to x, y; both curve the same way as above
      let k = Math.min(1, Math.max(0, gathered * (1 + SPREAD) - late[i] * SPREAD)), q = k * k * (3 - 2 * k), bow = 4 * q * (1 - q);
      let dx = hi[j] - dust[j], dy = hi[j+1] - dust[j+1];
      const ax = dust[j] + dx * q + bow * (stray[j] * wide - dy * curl), ay = dust[j+1] + dy * q + bow * (stray[j+1] * wide + dx * curl);
      k = Math.min(1, Math.max(0, turned * (1 + SPREAD) - lead[i] * SPREAD)); q = k * k * (3 - 2 * k); bow = 4 * q * (1 - q);
      dx = x - ax; dy = y - ay;
      x = ax + dx * q + bow * (stray[j] * wide - dy * curl); y = ay + dy * q + bow * (stray[j+1] * wide + dx * curl);
    }
    pos[j] += x - base[j]; pos[j+1] += y - base[j+1];          // carry any cursor push along
    base[j] = x; base[j+1] = y;
  }
}
const reveal = () => { about.style.opacity = Math.min(1, Math.max(0, (p - .55) / .3)) };

/* ---------- movement ---------- */
const aim = {x: 0, y: 0, on: false, dot: false}, cur = {x: 0, y: 0, vx: 0, vy: 0, power: 0};
let raf = 0, last = 0;

function step(dt, share) {                          // returns how unsettled things are, and how fast they move
  // With a mouse, stay exactly on the visible dot (js/cursor.js). A finger gets its own light smoothing.
  const k = aim.dot ? share : 1 - Math.exp(-24 * dt), ox = cur.x, oy = cur.y;
  cur.x += (aim.x - cur.x) * k; cur.y += (aim.y - cur.y) * k;
  const s = 1 - Math.exp(-30 * dt);
  cur.vx += ((cur.x - ox) / dt - cur.vx) * s; cur.vy += ((cur.y - oy) / dt - cur.vy) * s;
  cur.power += ((aim.on ? 1 : 0) - cur.power) * (1 - Math.exp(-9 * dt));
  // Full size over the name, easing down to CHART_SCATTER as the chart forms.
  const size = 1 + (CHART_SCATTER - 1) * p * p * (3 - 2 * p), near = reach * size;
  const raw = Math.hypot(cur.vx, cur.vy), speed = Math.min(raw, MAX_SPEED);
  const fast = (speed / MAX_SPEED) ** 2, even = 1 - Math.min(1, fast * 6), push = (PUSH * near + FAST_PUSH * size * fast) * cur.power;
  const pull = raw ? FAST_DRAG * size * fast * cur.power / raw : 0, dx = cur.vx * pull, dy = cur.vy * pull;
  const R = near * (1 + speed / MAX_SPEED * .35), R2 = R * R, hit = cur.power > .004;
  // Distance is measured from each particle's resting place, so a slow cursor can't shove a pile ahead of it, and
  // from the whole path the cursor just covered, so a fast swipe leaves no gaps.
  const soft = (near * (.08 + .5 * Math.sqrt(fast))) ** 2, spray = FAST_PUSH * size * .8 * fast * cur.power;
  const sx = cur.x - ox, sy = cur.y - oy, len = sx * sx + sy * sy || 1;
  let most = 0, quick = 0;
  for (let i = 0, j = 0; i < n; i++, j += 2) {
    const px = pos[j], py = pos[j+1];
    let ax = (base[j] - px) * SPRING - vel[j] * DAMPING, ay = (base[j+1] - py) * SPRING - vel[j+1] * DAMPING;
    if (hit) {
      const t0 = Math.min(1, Math.max(0, ((base[j] - ox) * sx + (base[j+1] - oy) * sy) / len));
      // The small nudge gives particles directly under the cursor a direction to leave in.
      const rx = base[j] - ox - sx * t0 + stray[j] * 5, ry = base[j+1] - oy - sy * t0 + stray[j+1] * 5, d2 = rx * rx + ry * ry;
      if (d2 < R2) {
        const d = Math.sqrt(d2), q = 1 - d / R, g = q * q * (3 - 2 * q) * (mass[i] + (1 - mass[i]) * even * .75), f = push * g / Math.sqrt(d2 + soft), t = swirl[i], k = spray * g;
        ax += (rx - ry * t) * f + dx * g + stray[j] * k; ay += (ry + rx * t) * f + dy * g + stray[j+1] * k;
      }
    }
    const vx = vel[j] += ax * dt, vy = vel[j+1] += ay * dt;
    pos[j] = px + vx * dt; pos[j+1] = py + vy * dt;
    const v = Math.abs(vx) + Math.abs(vy); if (v > quick) quick = v;
    const e = v + Math.abs(base[j] - px) + Math.abs(base[j+1] - py);
    if (e > most) most = e;
  }
  return [most, quick];
}
function frame(now) {
  let dt = Math.min((now - last) / 1000, .034), most = 0, quick = 0;
  if (intro) runIntro(Math.min(now - last, 60));
  last = now;
  const to = target(); p += (to - p) * (1 - Math.exp(-13 * dt)); // smooths out mouse-wheel steps
  if (Math.abs(to - p) < .0004) p = to;
  place(); reveal();
  if (aim.on && aim.dot) followDot(now);
  const parts = Math.max(1, Math.ceil(dt / .0085));
  for (let i = 0; i < parts; i++) [most, quick] = step(dt / parts, 1 / (parts - i));
  const home0 = most < .15 && !aim.on;
  if (home0) { pos.set(base); vel.fill(0); cur.power = 0 }
  // A resting cursor holds its hole open without redrawing it.
  const idle = !intro && p === to && (home0 || (aim.on && quick < .4 && cur.power > .99 && Math.hypot(aim.x - cur.x, aim.y - cur.y) < .1));
  draw();
  raf = idle ? 0 : requestAnimationFrame(frame); // nothing runs once everything has settled
}
const wake = () => { if (!raf && n) { last = performance.now() - 8; raf = requestAnimationFrame(frame) } };

function followDot(now) {
  const dot = window.pointerDot, b = hero.getBoundingClientRect();
  if (now) dot.advance(now);
  aim.x = dot.x - b.left; aim.y = dot.y - b.top;
}
function point(x, y, fresh) {
  if (!root.classList.contains('moving')) return;
  const b = hero.getBoundingClientRect(); aim.x = x - b.left; aim.y = y - b.top;
  aim.dot = !fresh && !!window.pointerDot?.active; if (aim.dot) followDot();
  if (fresh || (!aim.on && cur.power < .05)) { cur.x = aim.x; cur.y = aim.y; cur.vx = cur.vy = cur.power = 0 }
  aim.on = true; wake();
}
const release = () => { aim.on = false };
hero.addEventListener('pointermove', e => { if (e.pointerType !== 'touch') point(e.clientX, e.clientY) });
hero.addEventListener('pointerleave', release);
addEventListener('scroll', () => { if (n && root.classList.contains('moving') && target() !== p) wake() }, {passive: true});
// Touch: passive listeners, so a finger can scatter the name and still scroll the page.
for (const t of ['touchstart', 'touchmove']) hero.addEventListener(t, e => point(e.touches[0].clientX, e.touches[0].clientY, t === 'touchstart'), {passive: true});
for (const t of ['touchend', 'touchcancel']) hero.addEventListener(t, release);

/* ---------- start ---------- */
function mode() {                            // reduced motion gets the two plain screens instead
  const on = !still.matches && !gl.isContextLost();
  root.classList.toggle('moving', on); about.style.opacity = '';
  if (on) build(); else { if (intro) closeIntro(); n = 0; showName() }
}
const start = () => {
  // index.html decides whether this visit gets the intro. A very slow load has already shown the name, so leave it.
  if (root.classList.contains('intro') && !still.matches && performance.now() - window.introAsked < 2400 && target() === 0) openIntro(); else unlock();
  mode(); if (intro) wake();
  let t, w = innerWidth, h = hero.clientHeight;
  new ResizeObserver(() => { if (innerWidth === w && hero.clientHeight === h) return; w = innerWidth; h = hero.clientHeight; clearTimeout(t); t = setTimeout(() => { if (n) build() }, intro ? 0 : 120) }).observe(hero) };
if (!still.matches) root.classList.add('moving');
document.fonts.load('800 100px "Hanken Grotesk"', 'I’m Ian').then(start, start);
still.addEventListener('change', mode);
canvas.addEventListener('webglcontextlost', mode);
addEventListener('pageshow', e => { if (e.persisted && intro) intro.skipped = true });
})();
