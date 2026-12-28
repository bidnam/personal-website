const STILL = {"w":961.5,"h":800,"x":442,"y":417,"unit":176,"tip":{"x":791.4,"y":280.1}};
import { move, ease } from './motion.js';
import { theirs } from './theirs.js';
const $ = q => document.querySelector(q), page = document.body, framed = parent !== self, calm = matchMedia('(prefers-reduced-motion: reduce)').matches, touch = matchMedia('(hover: none)').matches, mix = (a, b, k) => a + (b - a) * k, clamp = t => Math.max(0, Math.min(1, t));
const big = $('.big'), below = $('.below'), mine = $('.mine'), their = $('.their'), line = $('.line'), pen = line.getContext('2d');
if (framed) { page.classList.add('framed', 'waiting'); document.documentElement.style.background = 'none'; }

// ---- where everything stands, for this window
let F = null, from = null;   // from: the summit of your Contact mountain, where the line sets out
// The words that are about you stand together top left. The address sits on the line itself: the dots run up to it, stop just short, and pick up again on the other side.
const nm = $('h1'), intro = $('.intro'), mail = $('.mail'), note = $('.note');
let hole = null, lit = 0, was = -9; const open = (x, y) => clamp(Math.hypot(Math.max(hole.l - x, 0, x - hole.r), Math.max(hole.t - y, 0, y - hole.b)) / 9);   // 0 behind the address, 1 clear of it
function lay() { const W = document.documentElement.clientWidth, H = innerHeight, phone = W < 700, short = !phone && H < 500, n = phone ? Math.min(W / 390, H / 844) : Math.min(W / 1440, H / 900), set = (e, o) => Object.assign(e.style, o), px = v => v + 'px'; let left, y, f, u, pin, far, wide, size;
  if (phone) { left = 24; y = Math.max(98, 138 * n); f = Math.min(42 * n, W * .108); u = 74 * n; size = Math.max(14, 15 * n); wide = Math.min(W * .70, 300); if (H < 720) wide = W * (W < 350 ? .58 : .64); far = { x: W - 112 * n, y: 92 * n, unit: 20 * n }; pin = { x: W * .17, y: H - .62 * u, unit: u }; }
  else { left = Math.max(40, W * .076); y = Math.max(76, H * .098); f = Math.min(W * .060, H * .095); u = Math.min(W * .106, H * .170); size = Math.max(14.5, Math.min(18, 17.5 * Math.sqrt(n))); wide = Math.min(W * .40, 24.8 * size); far = { x: W * .865, y: H * .175, unit: Math.min(W * .036, H * .058) }; pin = { x: left + 1.02 * u, y: H - .40 * u, unit: u }; }
  if (short) { left = 64; y = 56; f = 36; u = 56; size = 14; wide = 285; pin.x = left + 1.02 * u; pin.y = H + 10; pin.unit = u; }   // a phone on its side
  far.x = Math.min(far.x, W - 3.05 * far.unit);
  if (phone) far.y = Math.max(far.y, $('.menu-toggle').getBoundingClientRect().bottom + 8 + 22 * n);   /* on a short phone screen everything shrinks but the menu button, and the far land and its line ran up into it */
  set(nm, { left: px(left), top: px(y), fontSize: phone ? px(Math.max(19, Math.min(28, f * .67))) : '' });   /* on a short phone the line under it shrinks, and at one size the two read as a single block */ y += (short || phone ? nm.offsetHeight : 41) + (short ? 4 : phone ? 1 : 3 * n); set(big, { left: px(left), top: px(y), fontSize: px(f) }); y += big.offsetHeight + (short ? 8 : (phone ? 14 : 22) * n);
  set(intro, { left: px(left), top: px(y), width: px(wide), fontSize: px(size) });
  set(note, { right: px(phone ? 24 : left), bottom: px(phone ? 22 * n : Math.max(20, 44 * n)) });
  set(mail, { fontSize: px(phone ? Math.max(W < 350 ? 16.5 : 18.5, 21 * n) : short ? 22 : Math.max(26, 36 * n)) });
  const m = STILL, s = pin.unit / m.unit, a = { x: pin.x + (m.tip.x - m.x) * s, y: pin.y + (m.tip.y - m.y) * s - 7 * n }, b = { x: far.x, y: far.y - 7 * n }, mid = phone ? { x: Math.min(W * .6, W - 24 - mail.offsetWidth / 2), y: Math.max(H * .652, intro.offsetTop + intro.offsetHeight + 16 + mail.offsetHeight / 2) } : on(curve(a, b, { W, far, n })[0], short ? .56 : .5);
  set(mail, { left: px(mid.x - mail.offsetWidth / 2), top: px(mid.y - mail.offsetHeight / 2) });
  hole = { l: mail.offsetLeft - 12 * n, r: mail.offsetLeft + mail.offsetWidth + 12 * n, t: mail.offsetTop - 5 * n, b: mail.offsetTop + mail.offsetHeight + 8 * n };
  const box = { w: Math.round(far.unit * 7.2), h: Math.round(far.unit * 5.6), unit: far.unit }; box.x = Math.round(box.w * .5); box.y = Math.round(box.h * .16);
  Object.assign(their.style, { width: box.w + 'px', height: box.h + 'px', transform: `translate(${far.x - box.x}px, ${far.y - box.y}px)` });
  const dpr = Math.min(3, devicePixelRatio); line.width = W * dpr; line.height = H * dpr; pen.setTransform(dpr, 0, 0, dpr, 0, 0);
  F = { W, H, n, phone, pin, far, box, mid, gap: phone ? 8.5 : 11, dot: phone ? 1.15 : 1.4 };
  // standing alone, without the homepage behind it, your land is a drawing of the same view (still.mjs measured where its middle and summit are)
  Object.assign(mine.style, { width: m.w * s + 'px', left: pin.x - m.x * s + 'px', top: pin.y - m.y * s + 'px' }); if (!framed) from = { x: pin.x + (m.tip.x - m.x) * s, y: pin.y + (m.tip.y - m.y) * s };
  const L = Math.max(0, pin.x - 2.6 * u), T = pin.y - 1.15 * u; Object.assign(below.style, { left: L + 'px', top: T + 'px', width: pin.x + 2.5 * u - L + 'px', height: H - T + 'px' }); Object.assign($('.below span').style, { left: pin.x - L + .55 * u + 'px', top: 1.55 * u + 'px' });
  if (them) them.size(box); draw(); }

// ---- the line crosses as you arrive, and stays. `reach` is how much of the way it has got; once it lands, their land takes its color.
// Touch the address and a swell runs along the dots; when it gets there, their land parts and answers.
let them = null, reach = 0, trip = null, near = false, answer = 0, known = 0, awake = false, clock = 0, talk = -1, last = 0; const OUT = 1.15, PAUSE = .7;
const go = (goal, ms) => { trip = { a: reach, b: goal, ms, t: 0 }; if (calm) { reach = known = goal; trip = null; if (them) { them.known = known; them.draw(); } draw(); } };
const call = () => { if (near) return; near = true; greet(); };   // touched before the line has landed, it waits for it
const greet = () => { if (calm) return part(true); if (known < 1) return; talk = 0; clearTimeout(answer); answer = setTimeout(() => part(near), OUT * 1000 - 180); };
const rest = () => { near = false; clearTimeout(answer); answer = setTimeout(() => part(false), 260); }, part = v => { if (them) them.touched = v; };
for (const e of [...document.querySelectorAll('.mail a'), their]) { e.addEventListener('pointerenter', ev => { if (ev.pointerType === 'mouse') call(); }); e.addEventListener('pointerleave', ev => { if (ev.pointerType === 'mouse') rest(); }); e.addEventListener('focus', () => { if (e.matches(':focus-visible')) call(); }); e.addEventListener('blur', rest); e.addEventListener('click', () => { if (!near) { call(); setTimeout(() => { if (touch) rest(); }, 2600); } }); }

// the way from one summit to the other: a single sweep, or on a phone two, meeting behind the address
const curve = (a, b, { W, far, n, phone, mid: m }) => phone ? [[a, { x: a.x + 56 * n, y: a.y - 14 * n }, { x: m.x - .1 * W, y: m.y + 80 * n }, m], [m, { x: m.x + .27 * W, y: m.y - 150 * n }, { x: Math.max(b.x + 158 * n, W * 1.1), y: b.y - 20 * n }, b]] : [[a, { x: a.x + 250 * n, y: a.y - 40 * n }, { x: b.x - 5.6 * far.unit, y: b.y - 1.15 * far.unit }, b]];
const on = ([p, c, d, q], t) => { const u = 1 - t, at = k => u * u * u * p[k] + 3 * u * u * t * c[k] + 3 * u * t * t * d[k] + t * t * t * q[k]; return { x: at('x'), y: at('y') }; };
// points spaced evenly along it
function path() { const { far, n } = F, a = { x: from.x, y: from.y - 7 * n }, b = { x: far.x, y: far.y - 7 * n - (them?.rise || 0) }, P = []; let px = a.x, py = a.y, run = 0;
  for (const part of curve(a, b, F)) for (let i = 0; i <= 160; i++) { const { x, y } = on(part, i / 160); run += Math.hypot(x - px, y - py); P.push([run, x, y]); px = x; py = y; } return P; }
function draw() { if (!F) return; pen.clearRect(0, 0, F.W, F.H); if (!from || reach <= 0) return; const P = path(), all = P.at(-1)[0], count = Math.round(all / F.gap), gap = all / count, end = reach * count; let j = 1; me.dots = 0; me.end = null; pen.fillStyle = '#212B26';
  // once they are joined, every so often a swell runs along the dots to them, and one comes back
  const under = [9e9, -9]; const t = talk, swell = talk < 0 ? -9 : t < OUT ? move(t / OUT) * count : t > OUT + PAUSE && t < 2 * OUT + PAUSE ? (1 - move((t - OUT - PAUSE) / OUT)) * count : -9;
  for (let i = 0; i <= Math.min(count, Math.ceil(end)); i++) { const s = i * gap; while (j < P.length - 1 && P[j][0] < s) j++; const [r0, x0, y0] = P[j - 1], [r1, x1, y1] = P[j], k = clamp((s - r0) / (r1 - r0 || 1)), x = mix(x0, x1, k), y = mix(y0, y1, k), clear = open(x, y), size = clamp(end - i + 1), w = Math.exp(-((i - swell) ** 2) / 5); if (size <= .02) continue; me.end = [x, y]; if (clear < .5) { under[0] = Math.min(under[0], i); under[1] = i; }
    if (clear <= .02) continue; pen.beginPath(); pen.arc(x, y, F.dot * size * clear * (1 + .95 * w), 0, 7); pen.fill(); me.dots++; }
  // judged by the stretch it covered since the last frame, so a slow frame cannot carry it past unseen
  const passing = swell > -9 && was > -9 && Math.max(was, swell) >= under[0] && Math.min(was, swell) <= under[1]; was = swell;
  if (passing && !lit) { me.passed++; mail.classList.add('passing'); lit = setTimeout(() => { lit = 0; mail.classList.remove('passing'); }, 420); } }   // the swell goes behind the address, and the underlines carry it across
const me = window.reaching = { get reach() { return reach; }, get known() { return known; }, get F() { return F; }, get from() { return from; }, get near() { return near; }, get talk() { return talk; }, get them() { return them; }, call, rest, dots: 0, passed: 0, end: null, get hole() { return hole; } };
function frame(t) { requestAnimationFrame(frame); const dt = Math.min(.05, (t - last) / 1000); last = t; if (!F || page.classList.contains('waiting') && reach <= 0) return; clock += dt;
  if (trip) { trip.t += dt * 1000; const k = clamp(trip.t / trip.ms); reach = mix(trip.a, trip.b, move(k)); if (k >= 1) trip = null; }
  if (!calm) { if (awake && reach > .985) { const was = known; known = Math.min(1, known + dt / 1.1); if (known === 1 && was < 1 && near) greet(); } if (known === 1 && !document.hidden) { talk += dt; if (talk > 9) talk = 0; } if (them) them.known = move(known); draw(); } else if (them && them.rise !== me.drawnAt) { me.drawnAt = them.rise; draw(); } }

// ---- waking: the far land shows faintly, and the line is already on its way to it
const wake = () => { if (awake) return; awake = true; their.classList.add('on'); go(1, 1700); };
const sleep = () => { awake = near = false; clearTimeout(answer); part(false); trip = null; go(0, 420); their.classList.remove('on'); known = 0; talk = -1; };

// ---- the menu, as on the rest of the site
{ const t = $('.menu-toggle'), o = $('.menu-overlay'), h = $('.inner-header'); setTimeout(() => page.classList.add('menu-ready'), 50); const flip = v => { o.classList.toggle('active', v); t.classList.toggle('open', v); h.classList.toggle('menu-open', v); }; t.addEventListener('click', () => flip(!o.classList.contains('active'))); addEventListener('keydown', e => { if (e.key === 'Escape') flip(false); }); }

lay(); const small = theirs(their, F.box).then(e => { them = e; e.known = known; e.shown = !framed; e.size(F.box); return e; }).catch(e => { console.warn('The far land could not be drawn', e); return null; });

// ---- to and from the homepage: its own land comes in close and stays, so there is nothing to swap
if (framed) { const home = m => parent.postMessage({ ...m, from: 'contact' }, '*'), meet = () => { const r = nm.getBoundingClientRect(); home({ work: 'ready', pin: F.pin, h1: { x: r.left, y: r.top, size: parseFloat(getComputedStyle(nm).fontSize) } }); };
  addEventListener('message', e => { const d = e.data || {}; if (d.home === 'tip') { from = { x: d.x, y: d.y }; if (calm) draw(); } if (d.home === 'coming') { if (them) them.shown = true; page.classList.add('coming'); page.offsetHeight; page.classList.remove('waiting'); setTimeout(wake, calm ? 0 : 420); } if (d.home === 'landed') { page.classList.add('landed'); wake(); setTimeout(() => page.classList.remove('coming'), 1300); } if (d.home === 'aside') { if ($('.menu-overlay').classList.contains('active')) $('.menu-toggle').click(); pageSet(); sleep(); page.classList.add('waiting'); page.classList.remove('landed', 'coming'); } if (d.home === 'onward') onward(() => { if ($('.menu-overlay').classList.contains('active')) $('.menu-toggle').click(); sleep(); page.classList.add('waiting', 'leaving'); page.classList.remove('landed', 'coming'); setTimeout(() => page.classList.remove('leaving'), 400); if (them) setTimeout(() => { them.shown = false; }, 300); }); if ((d.home === 'gone' || d.home === 'aside') && them) them.shown = false; });
  document.addEventListener('click', e => { const a = e.target.closest('a'); if (!a || a.target === '_blank' || !/\.html$/.test(a.getAttribute('href'))) return; e.preventDefault(); if (!/index\.html$/.test(a.getAttribute('href'))) return pageTo(a); if ($('.menu-overlay').classList.contains('active')) $('.menu-toggle').click();
    a.blur(); sleep(); page.classList.add('waiting', 'leaving'); page.classList.remove('landed'); setTimeout(() => page.classList.remove('leaving'), 400); home({ work: 'home' }); });
  addEventListener('resize', () => { lay(); meet(); }); Promise.all([document.fonts.ready, Promise.race([small, new Promise(r => setTimeout(r, 6000))])]).then(() => setTimeout(() => { lay(); meet(); }, 100)); }
else { addEventListener('resize', lay); Promise.all([document.fonts.ready, small, mine.decode().catch(() => 0)]).then(() => { lay(); setTimeout(wake, 500); }); }
requestAnimationFrame(frame);
