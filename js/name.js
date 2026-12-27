/* "I'm Ian" made of particles.
   1. The browser lays out the <h1> normally. We copy that text into a hidden canvas.
   2. Every spot covered by ink becomes a particle's "home".
   3. Each frame, the cursor pushes nearby particles and a damped spring pulls every one home.
   4. WebGL draws them all as small round points in one call. */
(() => {
const COUNT = {wide: 42000, phone: 28000};
const SPRING = 42, DAMPING = 13.5;           // damping above 2*sqrt(SPRING) means no bounce
const PUSH = 46, FAST_PUSH = 34000, FAST_DRAG = 15000; // gentle push (times reach); the other two only build with speed
const MAX_SPEED = 3200;

const title = document.getElementById('name'), canvas = document.getElementById('particles'), hero = canvas.parentElement;
const still = matchMedia('(prefers-reduced-motion: reduce)');
const gl = canvas.getContext('webgl2', {alpha: true, antialias: false, powerPreference: 'high-performance'});
if (!gl) return;                             // the plain heading stays visible

let n = 0, W = 0, H = 0, dpr = 1, reach = 90;
let home, pos, vel, mass, swirl, stray;

/* ---------- drawing ---------- */
const shader = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s };
const prog = gl.createProgram();
gl.attachShader(prog, shader(gl.VERTEX_SHADER, `
attribute vec2 home, pos; attribute float radius;
uniform vec2 size; uniform float dpr; varying float r, away;
void main(){
  float d = distance(home, pos); away = smoothstep(0.2, 1.8, d);
  r = mix(radius, radius * .42, smoothstep(0.4, 7.0, d)) * dpr;   // packed at home, finer when loose
  gl_Position = vec4(pos.x / size.x * 2. - 1., 1. - pos.y / size.y * 2., 0., 1.);
  gl_PointSize = r * 2. + 2.;
}`));
gl.attachShader(prog, shader(gl.FRAGMENT_SHADER, `
precision highp float; varying float r, away; uniform vec3 ink; uniform sampler2D letters; uniform vec4 area;
void main(){
  float d = length(gl_PointCoord - .5) * (r * 2. + 2.);
  float a = clamp(r - d + .5, 0., 1.);
  // At home a particle is trimmed by the real letter outline, so edges are as sharp as normal text.
  float inside = texture2D(letters, (gl_FragCoord.xy - area.xy) / area.zw).a;
  a *= mix(inside, 1., away);
  gl_FragColor = vec4(ink * a, a);
}`));
gl.linkProgram(prog); gl.useProgram(prog);
const U = k => gl.getUniformLocation(prog, k), buffers = {};
const attr = (k, dim, data, use) => {
  const loc = gl.getAttribLocation(prog, k);
  gl.bindBuffer(gl.ARRAY_BUFFER, buffers[k] ??= gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, data, use);
  gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, dim, gl.FLOAT, false, 0, 0);
};
gl.enable(gl.BLEND); gl.blendEquation(gl.MAX);   // overlapping particles merge instead of building up
gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
for (const [k, v] of [['MIN_FILTER', 'NEAREST'], ['MAG_FILTER', 'NEAREST'], ['WRAP_S', 'CLAMP_TO_EDGE'], ['WRAP_T', 'CLAMP_TO_EDGE']]) gl.texParameteri(gl.TEXTURE_2D, gl['TEXTURE_' + k], gl[v]);
gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);

function draw() {
  gl.bindBuffer(gl.ARRAY_BUFFER, buffers.pos);
  gl.bufferSubData(gl.ARRAY_BUFFER, 0, pos);
  gl.clear(gl.COLOR_BUFFER_BIT);
  gl.drawArrays(gl.POINTS, 0, n);
}

/* ---------- turning the text into particles ---------- */
function build() {
  W = hero.clientWidth; H = hero.clientHeight; dpr = Math.min(devicePixelRatio || 1, 2);
  const base = hero.getBoundingClientRect(), css = getComputedStyle(title), S = dpr;
  const box = title.getBoundingClientRect(), pad = 20;
  const x0 = Math.round((box.left - base.left - pad) * S) / S, y0 = Math.round((box.top - base.top - pad) * S) / S;
  const w = Math.ceil(box.width + pad * 2) * S, h = Math.ceil(box.height + pad * 2) * S;
  const c = Object.assign(document.createElement('canvas'), {width: w, height: h}).getContext('2d', {willReadFrequently: true});
  c.scale(S, S); c.font = `${css.fontWeight} ${css.fontSize} ${css.fontFamily}`;
  const ascent = c.measureText('I').fontBoundingBoxAscent, range = document.createRange();
  for (const span of title.children) for (let i = 0, t = span.firstChild; i < t.length; i++) {
    range.setStart(t, i); range.setEnd(t, i + 1);
    const r = range.getBoundingClientRect();
    c.fillText(t.data[i], r.left - base.left - x0, r.top - base.top - y0 + ascent);
  }
  const px = c.getImageData(0, 0, w, h).data;
  let area = 0;
  for (let i = 3; i < px.length; i += 4) if (px[i] > 20) area++;

  // Evenly spaced, then nudged at random so there are no rows to see.
  const P = [], R = [], gap = Math.sqrt(area / (W > 700 ? COUNT.wide : COUNT.phone) / .866);
  for (let y = 0, row = 0; y < h; y += gap * .866, row++) for (let x = row % 2 * gap / 2; x < w; x += gap) {
    const X = x + (Math.random() - .5) * gap * .7, Y = y + (Math.random() - .5) * gap * .7;
    let near = false;                        // keep it if any ink is within half a gap
    for (const [a, b] of [[0, 0], [.5, 0], [-.5, 0], [0, .5], [0, -.5]]) {
      const u = X + a * gap | 0, v = Y + b * gap | 0;
      if (u >= 0 && v >= 0 && u < w && v < h && px[(v * w + u) * 4 + 3] > 20) { near = true; break }
    }
    if (near) { P.push(X / S + x0, Y / S + y0); R.push(gap * 1.15 / S) }
  }

  n = R.length; home = new Float32Array(P); pos = new Float32Array(P); vel = new Float32Array(n * 2);
  mass = new Float32Array(n); swirl = new Float32Array(n); stray = new Float32Array(n * 2);
  for (let i = 0; i < n; i++) {
    const x = home[i*2], y = home[i*2+1];
    const turn = Math.random() * 6.283, far = Math.sqrt(Math.random());
    stray[i*2] = Math.cos(turn) * far; stray[i*2+1] = Math.sin(turn) * far; // each one's own direction in a fast swipe
    mass[i] = .55 + Math.random() * .9;      // some travel further in a fast swipe, so clumps open up
    swirl[i] = .55 * Math.sin(x * .021 + Math.sin(y * .017) * 2) + (Math.random() - .5) * .5;
  }
  reach = Math.min(92, Math.max(48, parseFloat(css.fontSize) * .24));
  canvas.width = W * dpr; canvas.height = H * dpr; gl.viewport(0, 0, canvas.width, canvas.height);
  attr('home', 2, home, gl.STATIC_DRAW); attr('radius', 1, new Float32Array(R), gl.STATIC_DRAW); attr('pos', 2, pos, gl.DYNAMIC_DRAW);
  gl.uniform2f(U('size'), W, H); gl.uniform1f(U('dpr'), dpr); gl.uniform3f(U('ink'), .953, .961, .973);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c.canvas);
  gl.uniform4f(U('area'), Math.round(x0 * dpr), canvas.height - Math.round(y0 * dpr) - h, w, h);
  draw(); title.classList.add('live');
}

/* ---------- movement ---------- */
const aim = {x: 0, y: 0, on: false}, cur = {x: 0, y: 0, vx: 0, vy: 0, power: 0};
let raf = 0, last = 0;

function step(dt) {                          // returns the largest movement left
  const k = 1 - Math.exp(-24 * dt), ox = cur.x, oy = cur.y;
  cur.x += (aim.x - cur.x) * k; cur.y += (aim.y - cur.y) * k;
  const s = 1 - Math.exp(-30 * dt);
  cur.vx += ((cur.x - ox) / dt - cur.vx) * s; cur.vy += ((cur.y - oy) / dt - cur.vy) * s;
  cur.power += ((aim.on ? 1 : 0) - cur.power) * (1 - Math.exp(-9 * dt));
  const raw = Math.hypot(cur.vx, cur.vy), speed = Math.min(raw, MAX_SPEED);
  const fast = (speed / MAX_SPEED) ** 2, even = 1 - Math.min(1, fast * 6), push = (PUSH * reach + FAST_PUSH * fast) * cur.power;
  const pull = raw ? FAST_DRAG * fast * cur.power / raw : 0, dx = cur.vx * pull, dy = cur.vy * pull;
  const R = reach * (1 + speed / MAX_SPEED * .35), R2 = R * R, hit = cur.power > .004;
  // Distance is measured from each particle's home, so a slow cursor can't shove a pile ahead of it, and
  // from the whole path the cursor just covered, so a fast swipe leaves no gaps.
  const soft = (reach * (.08 + .5 * Math.sqrt(fast))) ** 2, spray = FAST_PUSH * .8 * fast * cur.power;
  const sx = cur.x - ox, sy = cur.y - oy, len = sx * sx + sy * sy || 1;
  let most = 0;
  for (let i = 0, j = 0; i < n; i++, j += 2) {
    const px = pos[j], py = pos[j+1];
    let ax = (home[j] - px) * SPRING - vel[j] * DAMPING, ay = (home[j+1] - py) * SPRING - vel[j+1] * DAMPING;
    if (hit) {
      const t0 = Math.min(1, Math.max(0, ((home[j] - ox) * sx + (home[j+1] - oy) * sy) / len));
      const rx = home[j] - ox - sx * t0, ry = home[j+1] - oy - sy * t0, d2 = rx * rx + ry * ry;
      if (d2 < R2) {
        const d = Math.sqrt(d2), q = 1 - d / R, g = q * q * (3 - 2 * q) * (mass[i] + (1 - mass[i]) * even * .75), f = push * g / Math.sqrt(d2 + soft), t = swirl[i], k = spray * g;
        ax += (rx - ry * t) * f + dx * g + stray[j] * k; ay += (ry + rx * t) * f + dy * g + stray[j+1] * k;
      }
    }
    const vx = vel[j] += ax * dt, vy = vel[j+1] += ay * dt;
    pos[j] = px + vx * dt; pos[j+1] = py + vy * dt;
    const e = Math.abs(vx) + Math.abs(vy) + Math.abs(home[j] - px) + Math.abs(home[j+1] - py);
    if (e > most) most = e;
  }
  return most;
}
function frame(now) {
  let dt = Math.min((now - last) / 1000, .034), most = 0; last = now;
  const parts = Math.max(1, Math.ceil(dt / .0085));
  for (let i = 0; i < parts; i++) most = step(dt / parts);
  const idle = most < .15 && !aim.on;
  if (idle) { pos.set(home); vel.fill(0); cur.power = 0 }
  draw();
  raf = idle ? 0 : requestAnimationFrame(frame); // nothing runs once the name has settled
}
const wake = () => { if (!raf && n) { last = performance.now() - 8; raf = requestAnimationFrame(frame) } };

function point(x, y, fresh) {
  if (still.matches) return;
  const b = hero.getBoundingClientRect(); aim.x = x - b.left; aim.y = y - b.top;
  if (fresh || (!aim.on && cur.power < .05)) { cur.x = aim.x; cur.y = aim.y; cur.vx = cur.vy = cur.power = 0 }
  aim.on = true; wake();
}
const release = () => { aim.on = false };
hero.addEventListener('pointermove', e => { if (e.pointerType !== 'touch') point(e.clientX, e.clientY) });
hero.addEventListener('pointerleave', release);
// Touch: passive listeners, so a finger can scatter the name and still scroll the page.
for (const t of ['touchstart', 'touchmove']) hero.addEventListener(t, e => point(e.touches[0].clientX, e.touches[0].clientY, t === 'touchstart'), {passive: true});
for (const t of ['touchend', 'touchcancel']) hero.addEventListener(t, release);

/* ---------- start ---------- */
const start = () => { build(); let t, w = innerWidth, h = hero.clientHeight;
  new ResizeObserver(() => { if (innerWidth === w && hero.clientHeight === h) return; w = innerWidth; h = hero.clientHeight; clearTimeout(t); t = setTimeout(build, 120) }).observe(hero) };
document.fonts.load('800 100px "Hanken Grotesk"', 'I’m Ian').then(start, start);
canvas.addEventListener('webglcontextlost', () => title.classList.remove('live'));
})();
