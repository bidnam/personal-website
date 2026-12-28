// Explorations, up above the land. Twelve level layers on one stem; opening one parts them.
// Everything here is placed from a few numbers per layer: y (its top edge), o (how open it is) and p (how far its build is tipped up to look at).
import { move } from './motion.js';
import { up, down, at, GO, BACK } from './rise.js';
const still = matchMedia('(prefers-reduced-motion: reduce)'), $ = (e, q) => e.querySelector(q), mix = (a, b, k) => a + (b - a) * k, clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const layers = [...document.querySelectorAll('.layer')].map((el, i) => ({ i, el, name: $(el, '.name'), line: $(el, '.line'), v: 0, vw: +el.dataset.w, vh: +el.dataset.h, no: $(el, '.no'), state: $(el, '.state'), hole: $(el, '.hole'), more: $(el, '.more'), bits: [...$(el, '.more').children],
  build: document.querySelectorAll('.build')[i], y: 0, o: 0, p: 0, from: { y: 0, o: 0 }, to: { y: 0, o: 0 }, wait: 0, peek: 0 }));
layers.forEach(l => { l.edge = $(l.el, '.edge'); l.face = $(l.build, '.face'); l.rim = $(l.build, '.rim'); l.lip = $(l.build, '.lip'); });
const N = layers.length, h1 = $(document, 'h1'), lede = $(document, '.lede'), stem = $(document, '.stem line'), below = $(document, '.below'), main = $(document, 'main'), base = $(document, '.floor'), canvas = $(below, 'canvas'), framed = parent !== self;
const HOLD = 860; let STEP = 9;    // one layer's move, and how much later each layer further out sets off: a wave through the stack, never so long that two names touch
const zoom = { k: 0, from: 0, to: 0, t0: 0, box: null };
let open = -1, ground = { y: 0, from: 0, to: 0 }, t0 = -1e5, busy = 0, F = {}, trip = null, globe = null, sway = 0;

// ---- where everything goes, for this window
function measure() {
  const W = document.documentElement.clientWidth, H = innerHeight, phone = W <= 700, L = phone ? 24 : Math.max(32, W / 2 - 368), R = W - L, axis = phone ? W - 24 - 32 : Math.min(R, W - 74), stack = W < 860;   // stack: a row's line goes under its name when there is no room beside it
  h1.style.cssText = `left:${L}px;top:${phone ? 95 : 105}px`; lede.style.cssText = `left:${L}px;top:${phone ? 141 : 154}px;width:${phone ? W - 2 * L : Math.min(R - L + 24, W - L - 24)}px`;
  const top = Math.round(lede.offsetTop + lede.offsetHeight + (phone ? 20 : 23)), row = stack ? 50 : clamp((H - top - 250) / N, 31, 40), tight = stack ? 48 : Math.max(27, row - 8);
  const wide = phone ? W - 2 * L : clamp((H * .285 - 40) * 16 / 9, 330, 440), tall = wide * 9 / 16, mid = phone ? W / 2 : Math.min(axis, W - 24 - wide / 2);
  const nameX = phone ? L + 34 : L + 48, small = phone ? 64 : 116, stateX = axis + small / 2 + 26, lineX = stack ? nameX : nameX + Math.max(...layers.map(l => l.name.offsetWidth)) + 24, lineK = Math.min(phone ? .83 : .92, (axis - small / 2 - 18 - lineX) / Math.max(...layers.map(l => l.line.offsetWidth)));
  F = { cross: matchMedia('(hover: none)').matches, clearTo: Math.round(L + Math.max(lede.offsetWidth, h1.offsetWidth)) + 16, stack, lineX, lineK, states: !stack && stateX + 72 < W, W, H, phone, L, R, axis, top, row, tight, wide, tall, mid, nameX, stateX, small, foot: phone ? 140 : 176 };
  layers.forEach(l => {
    l.more.style.left = (phone ? L : nameX) + 'px'; l.more.style.width = (phone ? W - 2 * L : Math.min(mid - wide / 2 - 36 - nameX, 460)) + 'px'; l.more.style.top = (phone ? 60 : 62) + 'px';
    l.bits.forEach(b => { b.style.marginTop = ''; }); if (phone) { l.bits[1].style.marginTop = tall + 26 + 'px'; }
    const subH = l.bits[0].offsetHeight, words = l.more.offsetHeight; l.tallest = Math.round(phone ? 60 + words + 24 : Math.max(tall + 40, 62 + words + 24)); l.stand = phone ? 60 + subH + 13 + tall / 2 : l.tallest / 2;
    l.nameW = l.name.offsetWidth; l.fit = phone ? Math.min(20 / 23, (axis - 32 - 12 - nameX) / l.nameW) : 1; l.big = phone ? Math.min(1.3, (W - 2 * L) / l.nameW) : Math.min(34 / 23, (mid - wide / 2 - 30 - nameX) / l.nameW);
    Object.assign(l.face.style, { width: wide + 'px', height: tall + 'px', left: -wide / 2 + 'px' });
    const b = $(l.build, '.play'), c = $(l.build, '.bigger'); b.style.left = -wide / 2 + 10 + 'px'; c.style.left = wide / 2 - 10 + 'px'; b.style.top = c.style.top = tall / 2 - 37 + 'px';
  });
  const box = { w: phone ? 260 : 340, h: phone ? 220 : 280, x: phone ? 176 : 214, y: phone ? 62 : 74, unit: phone ? 28 : 37 }; F.box = box; Object.assign(below.style, { width: box.w + 'px', height: box.h + 'px' }); Object.assign($(below, 'span').style, { left: box.x - 90 + 'px', top: box.h - 34 + 'px' });
}
// the resting heights, with layer n open (or none)
function plan(n) { let y = F.top; const ys = layers.map((l, i) => { const v = y; y += i === n ? l.tallest : n < 0 ? F.row : F.tight; return v; }); const rest = F.top + F.row * N; return { ys, end: y, land: Math.max(y + 50, n < 0 ? F.H - F.foot : 0, rest + 50) }; }

// ---- drawing one moment
// Lying flat, a build is a thin sliver that shows a little more of its top the further below you it is. Tipped up, it is the whole picture.
function shape(l, y, tip, big) { const w = mix(F.small, F.wide, big), eye = 96, flat = clamp(2.5 + (y - eye) / (ground.end - eye) * mix(F.row * .5, F.tight * .5, F.squeeze), .8, 30) * w / F.small; return { w, tip, big, high: mix(flat, w * 9 / 16, Math.sin(tip * Math.PI / 2)), lip: 2.2 * (1 - tip) }; }
function build(l, y, cx, { w, tip, big, high, lip }) {
  const lean = w * .062 * (1 - tip) + w * .07 * Math.sin(tip * Math.PI), a = w / 2, b = a - lean, r = a / b, H = F.tall, y1 = high / 2, y0 = -y1, m = (n) => +n.toFixed(5), f = n => n.toFixed(2), z = l.i === open ? zoom.k : 0;
  if (z) {   // on its way to the larger view: the frame itself grows to the clip's own shape, so nothing stays cropped
    const Z = zoom.box, w2 = mix(F.wide, Z.w, z), h2 = mix(F.tall, Z.h, z); l.build.style.transform = `translate(${f(mix(cx, Z.x, z))}px, ${f(mix(y, scrollY + Z.y, z))}px) rotate(${f(Z.turn * z)}deg)`; l.build.style.zIndex = 301; Object.assign(l.face.style, { width: f(w2) + 'px', height: f(h2) + 'px', left: f(-w2 / 2) + 'px', transform: `translateY(${f(-h2 / 2)}px)` });
    l.rim.setAttribute('d', `M${f(-w2 / 2)} ${f(-h2 / 2)}h${f(w2)}v${f(h2)}h${f(-w2)}z`); l.lip.setAttribute('d', ''); l.grown = true; return;
  }
  if (l.grown) { l.grown = false; Object.assign(l.face.style, { width: F.wide + 'px', height: F.tall + 'px', left: -F.wide / 2 + 'px' }); }
  l.build.style.transform = `translate(${f(cx)}px, ${f(y)}px)`;
  l.face.style.transform = `matrix3d(${m(w / F.wide)},0,0,0, 0,${m((y1 - y0 * r) / H)},0,${((1 - r) / H).toFixed(8)}, 0,0,1,0, 0,${m(y0 * r)},0,${m(r)})`;
  l.rim.setAttribute('d', `M${f(-b)} ${f(y0)}H${f(b)}L${f(a)} ${f(y1)}H${f(-a)}z`); l.rim.setAttribute('stroke-width', mix(1.1, 1.5, big)); l.lip.setAttribute('d', lip > .05 ? `M${f(-a - .5)} ${f(y1)}H${f(a + .5)}v${f(lip)}H${f(-a - .5)}z` : '');
}
// No two builds ever touch. When one tips up, the ones around it slide along the stem just far enough to clear it, and the tipped one hardly moves.
// Least total movement that keeps every gap: neighbors that would collide are pooled and share the shift by weight.
const CLEAR = 4;
function clear(c, up, dn, weight) {
  let gone = 0; const pools = []; c.forEach((v, i) => { if (i) gone += dn[i - 1] + CLEAR + up[i]; let p = { sum: (v - gone) * weight[i], w: weight[i], n: 1 }; while (pools.length && pools.at(-1).sum / pools.at(-1).w > p.sum / p.w) { const q = pools.pop(); p = { sum: p.sum + q.sum, w: p.w + q.w, n: p.n + q.n }; } pools.push(p); });
  gone = 0; const at = pools.flatMap(p => Array(p.n).fill(p.sum / p.w)); return at.map((v, i) => { if (i) gone += dn[i - 1] + CLEAR + up[i]; return v + gone; });
}
const CREAM = [248, 246, 241], DARK = [26, 26, 26], PALE = [180, 193, 184], GREY = [111, 111, 111], SOFT = [92, 102, 94], SAGE = [201, 214, 201], tint = (a, b, k) => `rgb(${a.map((v, n) => Math.round(mix(v, b[n], k)))})`;
// on its way past the heading a line shows only beside the words, never through them
function beside(line, y) { const k = trip ? clamp((y - F.top + 40) / 40) : 1, m = k < 1 ? `linear-gradient(90deg, rgba(0,0,0,${k.toFixed(3)}) ${F.clearTo}px, #000 ${F.clearTo + 90}px)` : ''; if (line.style.maskImage !== m) line.style.maskImage = m; }
function draw(now) {
  const put = [], lifted = layers.map(l => trip ? at(l.i, trip.k(l.i, now - trip.t0), l.y) : l.y);
  layers.forEach((l, i) => {
    const y = lifted[i], next = trip ? (i < N - 1 ? lifted[i + 1] : y + F.row) : i < N - 1 ? layers[i + 1].y : ground.end, gap = Math.max(0, next - y), o = l.o, dark = l.to.o ? clamp(o * 14) : clamp((o - .04) / .1);   // it opens at the first touch, and is gone before the last slow stretch of closing
    l.el.style.transform = `translateY(${y.toFixed(2)}px)`; l.el.style.height = Math.max(1, gap).toFixed(1) + 'px';
    beside(l.edge, y);
    const say = trip ? clamp((trip.k(i, now - trip.t0) - .5) / .3) * clamp((y - F.top + 22) / 22) : 1   /* a name shows once its layer is clear of the heading */, line = Math.min(gap, F.row) / 2, small = l.fit * mix(1, 20 / 23, F.squeeze * (1 - o)), under = F.stack ? 8 * (1 - o) : 0;
    const nx = mix(F.nameX, F.phone ? F.L : F.nameX, o), ny = mix(gap > F.row ? F.row / 2 : gap / 2, F.phone ? 38 : 42, o) - 15 - under; l.name.style.transform = `translate(${nx.toFixed(2)}px, ${ny.toFixed(2)}px) scale(${mix(small, l.big, o).toFixed(4)})`; l.name.style.color = o ? tint(DARK, CREAM, dark) : '';
    l.no.style.transform = `translate(${F.L}px, ${(ny + under + mix(F.cross && F.phone ? -8 : 1.5, F.phone ? -24 : 4, o)).toFixed(2)}px)`; l.no.style.color = o ? tint(GREY, PALE, dark) : ''; l.no.style.opacity = say * (F.phone ? clamp(1 - o * 5) : 1);
    l.name.style.opacity = say; l.state.style.transform = `translate(${F.stateX}px, ${(ny + 1.5).toFixed(2)}px)`; l.state.style.opacity = F.states ? say * clamp(1 - o * 3) : 0;
    // a phone has no pointer to tip a row and say so: a small cross by its number does, and closes to a dash as the row opens
    if (F.cross) { l.no.style.setProperty('--turn', (90 * (1 - o)).toFixed(1) + 'deg'); l.no.style.setProperty('--cx', F.phone ? '0px' : '-22px'); l.no.style.setProperty('--cy', F.phone ? '34px' : '15px'); }
    // the row's line is the open row's subtitle: it drops clear of the name first, then slides in under it
    const down = move(clamp(o / .5)), over = move(clamp((o - .15) / .85)), rest = F.stack ? gap / 2 - 15 - under + 22 : (gap > F.row ? F.row : gap) / 2 - 10.5; l.line.style.transform = `translate(${mix(F.lineX, F.phone ? F.L : F.nameX, over).toFixed(2)}px, ${mix(rest, F.phone ? 60 : 62, down).toFixed(2)}px) scale(${mix(F.lineK, 1, over).toFixed(4)})`; l.line.style.opacity = say; l.line.style.color = o ? tint(SOFT, SAGE, dark) : '';
    // the dark is what shows between two layers once they part
    const lit = dark > 0; l.hole.style.visibility = lit ? 'visible' : 'hidden'; if (lit) { l.hole.style.height = (gap * dark).toFixed(1) + 'px'; l.bits.forEach((b, n) => { const k = clamp((o - .5 - n * .1) / .3); b.style.opacity = k; b.style.transform = `translateY(${((1 - k) * 10).toFixed(1)}px)`; }); }
    const cy = y + mix(Math.min(gap, F.row) / 2, l.stand, o), fall = trip ? Math.sin(Math.PI * trip.k(i, now - trip.t0)) * .42 : 0, g = shape(l, cy, Math.max(o, l.p * .56, fall), Math.max(o, l.p * .02)); l.build.style.zIndex = o > 0 ? 4 : l.p > .01 ? 3 : 2;   // on the way up or down they tip with the air, and lie flat as they land
    put.push({ cy, g, cx: mix(F.axis + (trip ? sway : 0), F.mid, o), up: o ? Math.max(cy - y, g.high / 2) : g.high / 2, dn: o ? Math.max(next - cy, g.high / 2) : g.high / 2 + g.lip, w: o ? 1e6 : 1 + 40 * l.p });
  });
  const cys = clear(put.map(b => b.cy), put.map(b => b.up), put.map(b => b.dn), put.map(b => b.w)); layers.forEach((l, i) => { l.cy = cys[i]; build(l, l.cy, put[i].cx, put[i].g); });
  const foot = ground.y, under = trip ? lifted[N - 1] + F.row : ground.end; base.style.transform = `translateY(${under.toFixed(2)}px)`; beside(base, under); below.style.transform = `translate(${(F.axis - F.box.x).toFixed(1)}px, ${(foot - F.box.y).toFixed(2)}px)`;
  stem.setAttribute('x1', F.axis); stem.setAttribute('x2', F.axis); stem.setAttribute('y1', (foot - 6).toFixed(1)); stem.setAttribute('y2', layers[0].cy.toFixed(1));   // drawn from the summit up, so the dashes hold still against the land
}

// ---- moving
let was = 0;
function settle(now) {
  let more = false; const t = now - t0, dt = clamp((now - was) / 1000, .004, .034); was = now;
  const step = (wait) => { const p = still.matches ? 1 : clamp((t - wait) / HOLD); if (p < 1) more = true; return move(p); };
  layers.forEach(l => { l.y = mix(l.from.y, l.to.y, step(l.wait)); l.o = mix(l.from.o, l.to.o, step(l.to.o ? 50 : 0)); const goal = l.peek && !l.to.o && !trip ? 1 : 0; if (still.matches) l.p = goal; else { l.v += ((goal - l.p) * 210 - l.v * 25) * dt; l.p = Math.max(0, l.p + l.v * dt); } if (Math.abs(goal - l.p) < .003 && Math.abs(l.v) < .03) { l.p = goal; l.v = 0; } else more = true; });   // a light spring, the same at any frame rate
  if (zoom.k !== zoom.to) { const p = still.matches ? 1 : clamp((now - zoom.t0) / 760); zoom.k = p < 1 ? mix(zoom.from, zoom.to, move(p)) : zoom.to; if (p < 1) more = true; const k = zoom.k; dim.style.opacity = k; dim.style.visibility = k ? 'visible' : 'hidden'; view.style.opacity = clamp((k - .7) / .3); const seen = k > .7; if (seen !== zoom.seen) { zoom.seen = seen; view.style.visibility = seen ? 'visible' : 'hidden'; if (seen && zoom.to) $(view, '.less').focus({ preventScroll: true }); } if (!k) grownDown(); }
  const far = step(ground.wait || 0); ground.y = mix(ground.from, ground.to, far); ground.end = mix(ground.endA, ground.endB, step(Math.max(0, (ground.wait || 0) - STEP))); F.squeeze = mix(F.sqA, F.sqB, step(0)); return more;
}
function frame(now) { const more = settle(now); if (follow) follow(now); draw(now); const on = more || trip; if (on) requestAnimationFrame(frame); else { busy = 0; done(); } }
const wake = () => { if (!busy) { busy = 1; requestAnimationFrame(frame); } };
let follow = null, afterwards = null; const done = () => { const f = afterwards; afterwards = null; f?.(); };
function go(n, quick = false) {
  const now = performance.now(), before = open; open = n; STEP = 2000 / Math.max(120, layers[n >= 0 ? n : Math.max(0, before)].tallest - F.row); const P = plan(n), pivot = n >= 0 ? n : before;
  layers.forEach((l, i) => { l.from = { y: l.y, o: l.o }; l.to = { y: P.ys[i], o: i === n ? 1 : 0 }; l.wait = pivot < 0 ? 0 : Math.abs(i <= pivot ? pivot - i : i - pivot - 1) * STEP; l.el.classList.toggle('open', i === n); l.build.classList.toggle('up', i === n); l.name.setAttribute('aria-expanded', i === n); l.more.inert = i !== n; });
  ground.wait = pivot < 0 ? 0 : (N - pivot) * STEP; ground.from = ground.y; ground.to = P.land; ground.endA = ground.end ?? P.end; ground.endB = P.end; F.sqA = F.squeeze ?? 0; F.sqB = n < 0 || F.phone ? 0 : 1; t0 = quick ? -1e5 : now;
  const tall = Math.max(F.H, P.land + (n < 0 || F.phone ? F.foot + (F.phone ? 34 : -6) : 60))   /* on a phone the whole land stays at the foot with a row open too: ended 60px in, it was cut flat above blank paper */; main.style.height = (quick ? tall : Math.max(tall, main.offsetHeight)) + 'px'; halt();
  // bring the open layer into view if it would not all fit, on the same curve as everything else. The visitor's own scrolling always wins.
  const s0 = scrollY, roof = 92, floor = F.H - 40; let s1 = s0; if (n >= 0) { const a = P.ys[n], b = a + layers[n].tallest; if (b - s1 > floor) s1 = b - floor; if (a - s1 < roof) s1 = Math.max(0, a - roof); } s1 = clamp(s1, 0, Math.max(0, tall - F.H));
  const mine = ++turnNo; follow = Math.abs(s1 - s0) < 1 || quick ? null : now => { if (mine !== turnNo) return follow = null; const p = still.matches ? 1 : clamp((now - t0) / HOLD); scrollTo({ top: mix(s0, s1, move(p)), behavior: 'instant' }); if (p >= 1) follow = null; };
  afterwards = () => { main.style.height = tall + 'px'; if (n >= 0) play(n); }; if (quick) { settle(now); draw(now); done(); } else wake();
}
let turnNo = 0; ['wheel', 'touchstart'].forEach(k => addEventListener(k, () => { turnNo++; }, { passive: true }));

// ---- the clips. One player for the whole page; a clip is only fetched when its layer is opened
const dim = $(document, '.dim'), view = $(document, '.view'), hold = $(view, '.hold'), bar = $(view, 'input'); const player = document.createElement('video'); Object.assign(player, { muted: true, loop: true, playsInline: true, preload: 'auto' }); player.setAttribute('playsinline', ''); player.setAttribute('aria-hidden', 'true'); let asked = 0, blob = '', key = null;
const label = () => { const t = player.paused ? 'Play' : 'Pause'; if (key) key.textContent = t; hold.textContent = t; }; player.onplay = player.onpause = label;
const clips = {}, clip = n => clips[n] ??= fetch(`assets/explorations/${layers[n].el.dataset.clip}.mp4`).then(r => { if (!r.ok) throw r.status; return r.blob(); }).catch(e => { delete clips[n]; throw e; });
async function play(n) { const mine = ++asked; try { const data = await clip(n); if (mine !== asked) return; URL.revokeObjectURL(blob); player.src = blob = URL.createObjectURL(data);
    layers[n].face.append(player); key = $(layers[n].build, '.play'); player.onplaying = () => player.classList.add('on'); label(); key.classList.add('on'); if (!still.matches) await player.play().catch(() => {}); label(); } catch (e) { console.warn('That clip did not load', e); } }
function halt() { asked++; player.pause(); player.classList.remove('on'); key?.classList.remove('on'); key = null; setTimeout(() => { if (!key) { player.removeAttribute('src'); player.load(); player.remove(); } }, 320); }
document.querySelectorAll('.play').forEach(b => b.addEventListener('click', e => { e.stopPropagation(); player.paused ? player.play().catch(() => {}) : player.pause(); }));

// ---- the larger view: the same picture, grown from where it stands to most of the window, and back
const behind = ['.inner-header', '.layers', '.below', '.site-footer'].map(q => $(document, q));
function room() { const l = layers[open], turn = F.phone && F.H > F.W && l.vw > l.vh * 1.2, W = turn ? F.H - 150 : F.W - (F.phone ? 24 : 96), H = turn ? F.W - 24 : F.H - (F.H < 500 ? 88 : 148), k = Math.min(W / l.vw, H / l.vh, 1.6), w = l.vw * k, h = l.vh * k, y = turn ? (F.H - 78) / 2 : (F.H - (F.H < 500 ? 68 : 84)) / 2, across = turn ? F.W - 40 : Math.max(w, Math.min(320, F.W - 40)), low = y + (turn ? w : h) / 2; zoom.box = { w, h, x: F.W / 2, y, turn: turn ? 90 : 0 }; Object.assign(view.style, { width: across + 'px', left: (F.W - across) / 2 + 'px', top: low + (F.H < 500 ? 4 : 14) + 'px' }); }
function larger(on) { if (open < 0 || trip || !!zoom.to === on) return; if (on) { room(); $(view, '.what').textContent = layers[open].name.textContent; } Object.assign(zoom, { from: zoom.k, to: on ? 1 : 0, t0: performance.now() }); if (on && !zoom.k) zoom.k = 1e-4; layers[open].build.classList.toggle('large', on); view.inert = !on; behind.forEach(e => { if (e) e.inert = on; }); wakeQuietly(); }
function grownDown() { if (open >= 0) $(layers[open].build, '.bigger').focus({ preventScroll: true }); }
$(view, '.less').addEventListener('click', () => larger(false)); dim.addEventListener('click', () => larger(false)); hold.addEventListener('click', () => { player.paused ? player.play().catch(() => {}) : player.pause(); });
bar.addEventListener('input', () => { if (player.duration) player.currentTime = bar.value / 1000 * player.duration; }); player.addEventListener('timeupdate', () => { if (player.duration && !bar.matches(':active')) bar.value = player.currentTime / player.duration * 1000; bar.style.setProperty('--at', bar.value / 10 + '%'); });
['wheel', 'touchmove'].forEach(k => addEventListener(k, e => { if (zoom.to && e.target !== bar) e.preventDefault(); }, { passive: false })); addEventListener('scroll', () => { if (zoom.k) wakeQuietly(); });

// ---- choosing
layers.forEach(l => {
  l.el.addEventListener('click', () => { if (trip || zoom.to || getSelection().toString()) return; go(open === l.i ? -1 : l.i); });   // anywhere on an open row closes it, unless you were selecting its words
  l.face.addEventListener('click', () => larger(!zoom.to)); $(l.build, '.bigger').addEventListener('click', () => larger(true)); let near;
  const look = on => { l.peek = on; clearTimeout(near); if (on && open !== l.i) near = setTimeout(() => clip(l.i).catch(() => {}), 220); wakeQuietly(); };   // a pause over a row fetches its clip, so it is there when the row opens
   l.el.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') look(1); }); l.el.addEventListener('pointerleave', () => look(0));
  l.name.addEventListener('focus', () => { if (l.name.matches(':focus-visible')) look(1); }); l.name.addEventListener('blur', () => look(0));
});
const wakeQuietly = () => { if (!busy) { const keep = afterwards; afterwards = keep; wake(); } };
addEventListener('keydown', e => { const at = layers.findIndex(l => l.name === document.activeElement), step = { ArrowDown: 1, ArrowUp: -1 }[e.key]; if (at >= 0 && step && layers[at + step]) { e.preventDefault(); return layers[at + step].name.focus(); }   // up and down the list by arrow key
  if (e.key !== 'Escape') return; const m = $(document, '.menu-overlay'); if (m.classList.contains('active')) return flip(false); if (zoom.to) return larger(false); if (open >= 0) { const l = layers[open]; go(-1); l.name.focus({ preventScroll: true }); } });
const toggle = $(document, '.menu-toggle'), flip = on => { $(document, '.menu-overlay').classList.toggle('active', on); toggle.classList.toggle('open', on); $(document, '.inner-header').classList.toggle('menu-open', on); }; toggle.addEventListener('click', () => flip(!toggle.classList.contains('open'))); setTimeout(() => document.body.classList.add('menu-ready'), 50);

// ---- the land at the foot of the stem
const ready = import('./land.js').then(M => M.land(canvas, F.box)).then(g => { globe = g; g.shown = !framed; return g; }).catch(e => { console.warn('The land did not load', e); return null; });

// ---- up from the homepage, and back
function start() { measure(); if (zoom.k) room(); go(open, true); }
start(); document.fonts.ready.then(start); let wasW = innerWidth, wasH = innerHeight; addEventListener('resize', () => { if (innerWidth === wasW && Math.abs(innerHeight - wasH) < 120 && F.phone) return; wasW = innerWidth; wasH = innerHeight; if (!trip) { start(); meet(); } });
const home = m => parent.postMessage(m, '*'), clock = () => Date.now();
function meet() { if (!framed || !globe?.pin) return; window.met = true; const r = h1.getBoundingClientRect(), s = scrollY; home({ page: 'explorations', say: 'ready', h1: { x: r.left, y: r.top, size: parseFloat(getComputedStyle(h1).fontSize) }, pin: { x: F.axis - F.box.x + globe.pin.x, y: ground.y - F.box.y + globe.pin.y - s, unit: globe.pin.unit }, axis: F.axis, top: layers[0].cy - s, foot: ground.y - 6 - s }); }
if (framed) {
  const page = document.body; page.classList.add('framed', 'away'); document.documentElement.style.background = 'none'; trip = { t0: 0, k: () => 0 }; draw(0); trip = null; layers.forEach(l => { l.el.style.visibility = l.build.style.visibility = 'hidden'; }); base.style.visibility = 'hidden';
  const show = on => { layers.forEach(l => { l.el.style.visibility = l.build.style.visibility = on ? '' : 'hidden'; }); base.style.visibility = on ? '' : 'hidden'; };
  const unzoom = () => { if (zoom.k) { Object.assign(zoom, { k: 0, to: 0, from: 0, seen: false }); view.inert = true; dim.style.visibility = view.style.visibility = 'hidden'; dim.style.opacity = view.style.opacity = 0; behind.forEach(e => { if (e) e.inert = false; }); layers[open]?.build.classList.remove('large'); } };
  addEventListener('message', e => { const m = e.data; if (!m?.home) return;
    if (m.home === 'coming') { scrollTo(0, 0); start(); if (m.swift) page.classList.remove('away'); const t = performance.now() - (clock() - m.t0); trip = { t0: still.matches ? -1e5 : t, k: m.pace ? (i, s) => up(i, s * m.pace) : up }; draw(performance.now()); show(true); wake(); setTimeout(() => page.classList.remove('away'), still.matches ? 0 : GO * .44); }
    if (m.home === 'stem') sway = m.x - F.axis;
    if (m.home === 'landed') { trip = null; if (globe) { globe.settle(m.angle); globe.shown = true; globe.draw(); } draw(performance.now()); page.classList.add('landed'); }
    if (m.home === 'aside') { flip(false); pageSet(); halt(); if (globe) globe.shown = false; meet(); page.classList.add('away'); page.classList.remove('landed'); }
    if (m.home === 'onward') onward(() => { const menu = $(document, '.menu-overlay').classList.contains('active'), clear = () => { show(false); go(-1, true); scrollTo(0, 0); meet(); }; flip(false); halt(); unzoom(); if (globe) globe.shown = false; meet(); page.classList.add('away', 'leaving'); page.classList.remove('landed'); trip = null; menu ? show(false) : 0; setTimeout(clear, 300); setTimeout(() => page.classList.remove('leaving'), 400); return globe?.angle ?? -.35; });
    if (m.home === 'gone' || m.home === 'aside') { trip = null; show(false); go(-1, true); scrollTo(0, 0); meet(); } });
  document.addEventListener('click', e => { const a = e.target.closest('a'); if (!a || a.target === '_blank' || !/\.html$/.test(a.getAttribute('href'))) return; e.preventDefault(); const to = a.getAttribute('href'); if (trip) return; if (!/index\.html$/.test(to)) return pageTo(a); flip(false);
    halt(); unzoom();   // Back, from the larger view
    if (globe) globe.shown = false; meet(); page.classList.add('away', 'leaving'); page.classList.remove('landed'); setTimeout(() => page.classList.remove('leaving'), 400); const angle = globe?.angle ?? -.35; if (still.matches) return home({ page: 'explorations', say: 'home', angle, t0: 0 });
    trip = { t0: performance.now(), k: down }; wake(); home({ page: 'explorations', say: 'home', angle, t0: clock() }); });
  Promise.all([document.fonts.ready, Promise.race([ready, new Promise(r => setTimeout(r, 6000))])]).then(() => setTimeout(meet, 80));
}
