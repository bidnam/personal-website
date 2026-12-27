import { move } from './motion.js';
import * as RISE from './rise.js';
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, mix = (a, b, k) => a + (b - a) * k, clamp = t => Math.max(0, Math.min(1, t)), part = (t, a, b) => move(clamp((t - a) / (b - a)));
const stage = document.getElementById('canvas-container'), stem = document.querySelector('#rise line'), GO = 980, BACK = 860, TURN = -.85, LEAN = .13, FRONT = -.35; let quick = false, meet = null, busy = false, away = false, eager = null, stood = 0;   // stood: how far open the land was when you left
const pages = { about: { title: 'About', src: 'about.html' }, work: { title: 'Work', src: 'work.html' }, explorations: { title: 'Explorations', src: 'explorations.html' }, contact: { title: 'Contact', src: 'contact.html' } };
const load = name => { const p = pages[name]; if (p.frame) return; p.frame = document.createElement('iframe'); p.frame.className = 'inner'; p.frame.id = name + '-page'; p.frame.title = p.title; p.frame.src = p.src + location.search; document.body.append(p.frame); };
// Every page has its own address, so the browser's Back and Forward move between them as the links do, a refresh stays where you are, and any page can be sent to someone.
// Where a browser will not let the address change (some previews), Back and Forward still work.
const HOME = location.pathname + location.search, TITLE = document.title, where = () => history.state?.page || 'home'; let here = 'home'; history.scrollRestoration = 'manual';
const log = to => { here = to; if (where() !== to) { const s = { page: to }; try { history.pushState(s, '', to === 'home' ? HOME : new URL(pages[to].src + location.search, document.baseURI)); } catch { try { history.pushState(s, ''); } catch {} } } let t = TITLE; try { if (to !== 'home') t = pages[to].frame.contentDocument.title; } catch {} document.title = t; };
let turnOf = 0; addEventListener('popstate', async () => { const mine = ++turnOf; while (busy || eager) { if (eager) eager = null; await pause(40); } if (mine !== turnOf) return; const to = where(); if (to === here) return; if (to === 'home') tell(here, 'back'); else if (here === 'home') leaveFor(to); else change(here, to); });
// One after the other, so the homepage never has two pages waking up at once. Waking one holds the homepage up for a moment,
// so it waits until you are on the homepage with your hand still: never during a move, and never under a moving pointer.
let stirred = 0; for (const e of ['pointermove', 'pointerdown', 'wheel', 'touchmove', 'keydown']) addEventListener(e, () => { stirred = performance.now(); }, { passive: true, capture: true });
const wake = ([name, ...rest]) => { if (!name || window.landLost) return; if (pages[name].frame) return wake(rest); if (!window.land || busy || away || land.sliding || performance.now() - stirred < 900) return setTimeout(wake, 300, [name, ...rest]);   /* the pages behind wait for the land: loading them sooner takes the line from its maps */ load(name); setTimeout(wake, 4000, rest); };
const begin = () => setTimeout(wake, 1400, ['work', 'explorations', 'about', 'contact']); document.readyState === 'complete' ? begin() : addEventListener('load', begin);
const run = (ms, step) => new Promise(done => { if (calm || quick) { step(ms); return done(); } const t0 = performance.now(), f = t => { const now = Math.max(0, Math.min(ms, t - t0)); step(now); now < ms ? requestAnimationFrame(f) : done(); }; requestAnimationFrame(f); });
const tell = (name, m, more) => pages[name].frame.contentWindow.postMessage({ home: m, ...more }, '*'), clock = () => Date.now();
// Each of 0 to 1: how far the land has got in size, across the page, and up or down it.
function place(size, across, up) {
  if (size <= 0 && across <= 0 && up <= 0) { land.pose = null; land.steady = 0; land.state.res = 1; land.level = 0; return; }
  land.pose = [size, across, up]; land.level = size; land.state.res = [.16, .22, .3, .42, .56].find(r => r >= shrink(size) * 1.1) || .72;   /* never draw much more than will be seen */
}
const shrink = size => Math.pow(meet.pin.unit / land.pin.unit, size); let reach = null;
// called by the homepage right after each frame is drawn, so the drawing and its place on the page never disagree
let arc = 0;   // how far to one side the land bends on its way up to About, whose heading stands right under its place, so the word can go straight there
let ride = null;   // on the way between two pages (between, below)
// Where the middle of the land goes, and how much larger or smaller than it stands on the homepage. The nearer it is to Explorations, the more it is held by its summit there rather than by its middle, as that page holds it.
const spot = () => { const a = land.pin; let x, y, s, grip, axis, foot; if (ride) ({ x, y, grip, axis, foot } = ride, s = ride.unit / a.unit, land.steady = grip); else { const [size, across, up] = land.pose, b = meet.pin; s = shrink(size); x = mix(a.x, b.x, across) + arc * Math.sin(Math.PI * across); y = mix(a.y, b.y, up); grip = land.steady = meet.axis ? size : 0; axis = meet.axis; foot = meet.foot + 6; }
  if (grip) { x += grip * (axis - x - (land.tip.x - a.x) * s); y += grip * (foot - y - (land.tip.y - a.y) * s); } return [x, y, s]; };
// called by the homepage right after each frame is drawn, so the drawing and its place on the page never disagree
const settle = () => { if (!land.pose) { if (stage.style.transform) stage.style.transform = ''; return; }
  const a = land.pin, [X, Y, s] = spot(), res = land.state.res; stage.style.transform = ride?.close ? res === 1 ? '' : `scale(${1 / res})` : `translate(${X - a.x * s}px, ${Y - a.y * s}px) scale(${s / res})`;
  if (ride?.to === 'contact' && !ride.close) { const t = land.summit('contact'); tell('contact', 'tip', { x: X + (t.x - a.x) * s, y: Y + (t.y - a.y) * s }); }
  if (reach) { const x = X + (land.tip.x - a.x) * s, foot = Y + (land.tip.y - a.y) * s - 6; tell('explorations', 'stem', { x }); stem.setAttribute('x1', x); stem.setAttribute('x2', x); stem.setAttribute('y1', foot); stem.setAttribute('y2', Math.min(foot, reach(foot))); } };
const ready = (name, m) => { pages[name].meet = m; if (eager === name) { eager = null; leaveFor(name); } };
const nearest = (to, from) => from + Math.atan2(Math.sin(to - from), Math.cos(to - from));

// ---- Contact: nothing is shrunk or swapped. The homepage's camera goes in on its own land and stays there, drawing it at full sharpness, while the page lies over it.
const CLOSE = 1350, FACE = 1.86; let near = 0;
const lens = camera => { if (!near && !ride) return; const a = land.pin, b = pages.contact.meet?.pin, W = innerWidth, H = innerHeight, [px, py, s] = ride ? spot() : [mix(a.x, b.x, near), mix(a.y, b.y, near), Math.pow(b.unit / a.unit, near)]; if (ride && !(ride.close = s >= 1)) return; const X = px / W * 2 - 1, Y = 1 - py / H * 2, ox = a.x / W * 2 - 1, oy = 1 - a.y / H * 2;
  const e = camera.projectionMatrix.elements, x = X - ox * s, y = Y - oy * s; for (let i = 0; i < 4; i++) { e[i * 4] = e[i * 4] * s + e[i * 4 + 3] * x; e[i * 4 + 1] = e[i * 4 + 1] * s + e[i * 4 + 3] * y; } if (!ride || ride.to === 'contact') tell('contact', 'tip', land.summit('contact')); };
const turn = own => ride ? ride.angle : near ? mix(own, nearest(FACE + (calm ? 0 : Math.sin(performance.now() / 7600) * .045), own), near) : own + land.spin;
addEventListener('message', e => { const d = e.data || {};
  if (d.from === 'contact' && d.work === 'home') { if (busy || !near) return; busy = true; document.body.classList.add('arriving'); log('home'); const S = land.state; S.open = land.opening.goal = stood; S.part.fill(0); land.rest();
    run(CLOSE - 150, t => { near = 1 - part(t, 0, CLOSE - 150); land.level = near; S.fold = stood ? part(t, 200, CLOSE - 150) : 1 - near; }).then(() => { near = 0; land.level = 0; tell('contact', 'gone'); pages.contact.frame.style.visibility = 'hidden'; S.fold = 1; S.hold = false; land.rest(); named(); away = busy = false; }); setTimeout(() => document.body.classList.remove('leaving'), calm ? 0 : CLOSE * .62); return; }
  if (d.work === 'ready') ready(d.from || 'work', d); if (d.page === 'explorations' && d.say === 'ready') ready('explorations', d);
  if (d.work === 'home' && d.from !== 'contact' && !busy) { busy = true; document.body.classList.add('arriving'); log('home'); const from = pages[d.from || 'work']; meet = from.meet; arc = 0; land.lean = 0; land.face(d.angle); land.spin = 0; unpack(); place(1, 1, 1); land.away = false;
    // the header lets go once the homepage's own land is standing in the same spot
    const go = () => { setTimeout(() => { from.frame.style.visibility = 'hidden'; }, calm ? 0 : 430);   /* its words go down and out while the land is already growing */
      run(BACK, t => { const k = 1 - part(t, 0, BACK); place(k, 1 - part(t, 40, BACK), 1 - part(t, 0, BACK - 60)); if (stood) land.state.fold = part(t, 100, BACK); land.spin = TURN * (1 - k); }).then(home); setTimeout(() => document.body.classList.remove('leaving'), calm ? 0 : BACK * .5); };
    calm ? go() : requestAnimationFrame(() => requestAnimationFrame(go)); }
  if (d.page === 'explorations' && d.say === 'home' && !busy) { busy = true; document.body.classList.add('arriving'); log('home'); meet = pages.explorations.meet; land.lean = LEAN; land.face(d.angle); land.spin = 0; unpack(); place(1, 1, 1); land.away = false; const T = RISE.BACK, late = calm ? 0 : clock() - d.t0;
    stem.parentNode.style.visibility = 'visible'; reach = foot => RISE.at(0, RISE.down(0, 0), meet.top);
    // coming down: the land rises to meet you while the layers go up past you
    run(T, t0 => { const t = Math.min(T, t0 + late), k = 1 - part(t, 40, T); place(k, 1 - part(t, 40, T), 1 - part(t, 0, T - 40)); if (stood) land.state.fold = part(t, 120, T); reach = foot => Math.max(-30, RISE.at(0, RISE.down(0, t), meet.top), mix(-30, foot - 34, part(t, T * .45, T))); })
      .then(() => { home(); tell('explorations', 'gone'); pages.explorations.frame.style.visibility = 'hidden'; setTimeout(() => { stem.parentNode.style.visibility = 'hidden'; reach = null; }, 60); }); setTimeout(() => document.body.classList.remove('leaving', 'up'), calm ? 0 : T * .74); }
});
// Leaving, the land is held just as it stands and folds up evenly as it goes. Coming back it unfolds again if you had it open; a mountain that was only parted under the pointer stays shut.
const pack = () => { const S = land.state, O = land.opening; O.held = false; O.goal = S.open; stood = S.open > .5 ? 1 : 0; S.show = 0; S.hold = true; };
const unpack = () => { const S = land.state; S.part.fill(0); S.open = land.opening.goal = stood; S.fold = stood ? 0 : 1; land.rest(); };
const home = () => { land.state.fold = 1; land.state.hold = false; land.rest(); land.face(land.angle); land.spin = 0; land.lean = 0; place(0, 0, 0); named(); away = busy = false; };
// the names are put in their places by the next frame drawn, and only then shown
const named = () => { document.querySelectorAll('.set-off').forEach(l => l.classList.remove('set-off')); requestAnimationFrame(() => requestAnimationFrame(() => document.body.classList.remove('arriving'))); };

// the word on the peak becomes the next page's heading: its italic stands up as it goes
function carry(name) { const label = document.querySelector(`.peak-label[data-peak="${name}"]`), text = document.createRange(); text.selectNodeContents(label); const r = text.getBoundingClientRect(), h = pages[name].meet.h1, ink = getComputedStyle(label).color, word = document.createElement('div'), up = document.createElement('span'), it = document.createElement('i'); up.textContent = it.textContent = pages[name].title; word.id = 'carried'; word.style.fontSize = h.size + 'px'; it.style.fontWeight = getComputedStyle(label).fontWeight; word.append(up, it); document.body.append(word); label.classList.add('set-off');
  const wi = it.offsetWidth, wu = up.offsetWidth, k0 = r.width / wi; up.style.cssText = 'display:inline-block;transform-origin:0 0'; it.style.transformOrigin = '0 0'; return { from: r.left + r.width / 2, put(size, x, y, stand) { word.style.transform = `translate(${mix(r.left, h.x, x)}px, ${mix(r.top, h.y, y)}px) scale(${mix(k0, 1, size)})`; up.style.transform = `scaleX(${mix(wi / wu, 1, stand)})`; it.style.transform = `scaleX(${mix(1, wu / wi, stand)})`; up.style.opacity = stand; it.style.opacity = 1 - stand; word.style.color = stand < .5 ? ink : ''; }, done: () => word.remove() }; }
const swap = f => requestAnimationFrame(() => setTimeout(f));   // the page's own heading comes up in the frame before
function leaveFor(name) {
  if (window.landLost) { location.href = pages[name].src; return true; } if (busy || away) return true; if (!pages[name].meet || !window.land?.pin) { eager = name; load(name); return true; }   // clicked before the page is here: go as soon as it is
  log(name); shut();
  if (name === 'contact') { busy = true; land.lens = lens; land.turn = turn; pack(); document.body.classList.add('leaving'); land.lean = 0; const frame = pages.contact.frame, word = carry(name); word.put(0, 0, 0, 0); frame.style.visibility = 'visible'; let called = false;
    run(CLOSE, t => { near = Math.max(1e-6, part(t, 0, CLOSE)); land.level = near; land.state.fold = 1 - part(t, 0, CLOSE * .75); word.put(part(t, 70, GO), part(t, 110, GO), part(t, 60, GO - 60), part(t, 60, 520)); if (t > CLOSE * .42 && !called) { called = true; tell(name, 'coming'); } }).then(() => setTimeout(() => { tell(name, 'landed'); frame.focus(); away = true; busy = false; swap(word.done); }, calm ? 60 : 0)); return true; }
  busy = true; meet = pages[name].meet; land.settle = settle; pack(); const S = land.state, frame = pages[name].frame, word = carry(name); word.put(0, 0, 0, 0); frame.style.visibility = 'visible'; arc = name === 'about' && innerWidth >= 600 ? 200 * Math.max(-.35, Math.min(1, 1 - (word.from - land.pin.x) / 150)) : 0;
  const landed = () => { tell(name, 'landed', { angle: land.angle }); swap(word.done); setTimeout(() => { land.away = true; stem.parentNode.style.visibility = 'hidden'; reach = null; frame.focus(); away = true; busy = false; }, 90); }, arrive = () => calm ? setTimeout(landed, 60) : requestAnimationFrame(landed);
  if (name !== 'explorations') { document.body.classList.add('leaving'); land.lean = 0; let called = false;
    // the land gathers itself and sets off; the word follows a beat behind; the list starts rising while both are still slowing down
    const lag = name === 'about' ? 160 : 0;   // the About heading is straight below where the land comes to rest, so its word sets off a beat later
    run(GO + lag * .6, t => { const k = part(t, 0, GO - 80); S.fold = 1 - part(t, 0, GO - 80); place(k, k, part(t, 50, GO)); land.spin = TURN * k; word.put(part(t, 70, GO + lag * .6), part(t, 110 + lag, GO + lag * .6), part(t, 60, GO - 60), part(t, 60, 520)); if (t > (name === 'about' && innerWidth < 600 ? 700 : 380) && !called) { called = true; tell(name, 'coming'); } }).then(arrive); return true; }
  // Going up. The stem runs on up out of the summit, the land drops away beneath it, and the layers come down the stem.
  const T = RISE.GO, base = land.angle, goal = nearest(FRONT, base), line = document.querySelector('.peak-line[data-peak="explorations"]'), tall = Math.max(20, line.getAttribute('y2') - line.getAttribute('y1')); document.body.classList.add('leaving', 'up'); stem.parentNode.style.visibility = 'visible'; land.lean = LEAN;
  reach = foot => foot - tall; tell(name, 'coming', { t0: quick ? 0 : clock(), swift: quick });
  run(T, t => { const k = part(t, 60, T - 120); S.fold = 1 - part(t, 0, T - 100); place(k, part(t, 40, T - 160), part(t, 0, T - 120)); land.spin = part(t, 0, T - 60) * (goal - base) + (base - (land.angle - land.spin)) * 1; reach = foot => Math.max(-30, RISE.at(0, RISE.up(0, t), meet.top), mix(foot - tall, -30, part(t, 0, 520)));
    word.put(part(t, 40, 860), part(t, 60, 880), part(t, 20, 860), part(t, 80, 420)); }).then(arrive);
  return true;
}
const cover = document.getElementById('cover'), pause = ms => new Promise(r => setTimeout(r, ms)), frames = () => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
// From one page to the next, the land comes with you. It leaves its place on the page you were on, turns as it goes, and settles into its place on the page you chose, the same land drawn by the same camera all the way.
// From the menu, the green lifts off it at once and the word you chose becomes the heading. By the browser's Back there is no menu: the page fades, the land goes, and the heading comes up in its place.
// ride: the middle of the land, its size, its angle, and how firmly (grip) it is held by its Explorations summit, as that page holds it, so nothing moves when a page takes it over or lets it go.
const HIGH = 'explorations', LOW = 'contact', SKY = 300, PACE = 1.36, sway = () => FACE + (calm ? 0 : Math.sin(performance.now() / 7600) * .045);
const handed = from => new Promise(r => { const f = e => { if (e.data?.onward === from) { removeEventListener('message', f); r(e.data.angle); } }; addEventListener('message', f); });
// The way it goes: out to the right and round, so it stays clear of the words. To About it comes in from the side, because that page's heading stands right under its place; between Work and About it is already in its place, so it stays there and only turns a little while the page changes under it.
function route(from, to) { const W = innerWidth, H = innerHeight, slim = W < 600, low = from === LOW || to === LOW, high = from === HIGH || to === HIGH, about = to === 'about', word = slim ? .48 : .58;
  if (!low && !high) return { ms: 850, swell: 0, turn: .55, word: .75, call: .3 };
  return { ms: 1350, swell: low ? 0 : slim ? .52 : .7, via: about && !slim ? [W * .93, H * .1] : slim ? [W * (low ? .8 : .56), H * .46] : [W * (low ? .82 : .7), H * .48], word, call: to === LOW ? .42 : about ? slim ? .76 : .62 : .5 }; }   // on a phone the About portrait waits until the land has gone by
async function between(from, to, at) { busy = true; load(to); if (at) tell(from, 'taken'); const w = document.createElement('div'), gone = pages[from].frame, come = pages[to].frame; w.className = 'crossing'; w.textContent = pages[to].title; if (at) { w.style.fontSize = at.size + 'px'; w.style.transform = `translate(${at.x}px, ${at.y}px)`; document.body.append(w); }
  while (!pages[to].meet) await pause(60); if (at) await pause(150); tell(to, 'hold');   // a page still loading: the word you chose stays lit until it is there
  const pass = handed(from); tell(from, 'onward'); const angle = await pass ?? land.angle; setTimeout(() => w.classList.add('dark'), 45);   // in one step, when the green is a quarter gone and light and dark read equally well: a slow change would pass through the green's own color and lose the word
  const A = pages[from].meet, B = pages[to].meet, m = B.h1, S = land.state, R = route(from, to), [vx, vy] = R.via || [(A.pin.x + B.pin.x) / 2, (A.pin.y + B.pin.y) / 2], up = to === HIGH, lean = n => n === HIGH ? LEAN : 0, held = up ? B : A;
  if (!at) { at = m; w.style.fontSize = m.size + 'px'; w.style.opacity = 0; w.style.color = '#1A1A1A'; document.body.append(w); } const fresh = at === m, word = k => { w.style.transform = `translate(${mix(at.x, m.x, k)}px, ${mix(at.y, m.y, k)}px) scale(${mix(1, m.size / at.size, k)})`; }; word(0);
  const base = angle, face0 = to === LOW ? sway() : up ? FRONT : land.front(to), round = R.turn ? base + R.turn : nearest(face0, base), goal = () => to === LOW ? round + sway() - face0 : round, big = land.pin.unit * R.swell, axis = held.axis || 0, foot = (held.foot || 0) + 6;
  const set = k => { const q = 1 - k, a = A.pin, b = B.pin, unit = R.swell ? mix(a.unit, b.unit, k) + Math.max(0, big - (from === HIGH ? a.unit : b.unit)) * Math.sin(Math.PI * Math.pow(from === HIGH ? q : k, .8)) : a.unit * Math.pow(b.unit / a.unit, k);
    ride = { x: q * q * a.x + 2 * q * k * vx + k * k * b.x, y: q * q * a.y + 2 * q * k * vy + k * k * b.y, unit, angle: mix(base, goal(), k), grip: up ? k : from === HIGH ? q : 0, axis, foot, to }; const s = unit / land.pin.unit; S.res = s >= 1 ? 1 : [.16, .22, .3, .42, .56].find(r => r >= s * 1.1) || .72; land.lean = mix(lean(from), lean(to), k); };
  stood = 0; S.part.fill(0); S.fold = 0; S.hold = true; set(0); near = 0; land.lens = lens; land.turn = turn; land.settle = settle; land.pose = [1, 1, 1]; land.level = 1; land.away = false; log(to); gone.style.zIndex = 202; let called = false;
  document.body.classList.add('leaving'); document.body.classList.toggle('up', up); if (up) { stem.parentNode.style.visibility = 'visible'; reach = f => f; } await frames(); const open = up ? SKY : R.ms * R.call;
  await run(R.ms, t => { set(part(t, 0, R.ms)); if (fresh) w.style.opacity = part(t, R.ms * .35, R.ms * .7); else word(part(t, 0, R.ms * R.word));
    if (t >= open && !called) { called = true; come.style.visibility = 'visible'; tell(to, 'coming', { t0: clock() - (t - open), pace: PACE }); }
    if (up) reach = f => t < SKY ? f : Math.max(-30, RISE.at(0, RISE.up(0, (t - SKY) * PACE), B.top), mix(f, -30, part(t, SKY, SKY + 520))); });
  await frames(); tell(to, 'landed', { angle: land.angle }); gone.style.visibility = 'hidden'; gone.style.zIndex = ''; await pause(90); tell(to, 'set'); await new Promise(swap); w.remove();
  if (to === LOW) near = 1; else { land.away = true; meet = B; } ride = null; land.pose = null; S.res = 1; if (to === LOW) land.steady = 0; stem.parentNode.style.visibility = 'hidden'; reach = null; come.focus(); away = true; busy = false; }
// from the phone homepage's menu: the green lifts off the land and it goes as if you had tapped the mountain, its own name setting off
async function outward(to) { busy = true; load(to); while (!pages[to].meet || !land.pin) await pause(60); await pause(150); shut(); await pause(130); busy = false; leaveFor(to); }
// With reduced motion nothing travels: the menu's green covers the change and lifts off the new page.
async function change(from, to, at) { if (window.landLost) return void (location.href = pages[to].src); if (busy || (from ? !away : away) || !pages[to] || from === to) return; if (!calm) return from ? between(from, to, at) : at ? outward(to) : leaveFor(to); busy = true; load(to); while (!pages[to].meet) await pause(60);
  cover.classList.add('on'); await frames(); await pause(30); if (from) { tell(from, 'aside'); pages[from].frame.style.visibility = 'hidden'; near = 0; land.level = 0; unpack(); land.away = false; home(); reach = null; stem.parentNode.style.visibility = 'hidden'; } busy = true; document.body.classList.remove('up');
  await frames(); busy = false; quick = true; leaveFor(to); quick = false; while (busy) await pause(20); await frames(); cover.classList.remove('on'); }
addEventListener('message', e => { if (e.data?.go) change(e.data.from, e.data.go, e.data.word); });
// on a phone the homepage has the same menu as the other pages, for anyone who does not think to tap a mountain
const key = document.querySelector('.menu-toggle'), menu = document.querySelector('.menu-overlay'), flip = v => { menu.classList.toggle('active', v); key.classList.toggle('open', v); key.setAttribute('aria-expanded', v); }, shut = () => { if (menu.classList.contains('active')) flip(false); setTimeout(() => { if (menu.classList.contains('active')) return; menu.classList.remove('going'); menu.querySelector('.chosen')?.classList.remove('chosen'); }, 450); };
document.body.classList.add('menu-ready'); key.addEventListener('click', e => { e.stopPropagation(); flip(!menu.classList.contains('active')); }); addEventListener('keydown', e => { if (e.key === 'Escape') shut(); }); for (const e of ['touchstart', 'touchmove', 'wheel', 'mousedown', 'click']) menu.addEventListener(e, x => x.stopPropagation(), { passive: true });   // the land behind it holds still
menu.querySelectorAll('.overlay-link').forEach(a => a.addEventListener('click', e => { e.preventDefault(); const to = a.dataset.to; if (to === 'home') return shut(); if (menu.classList.contains('going')) return; const r = document.createRange(); r.selectNodeContents(a); const b = r.getBoundingClientRect(); menu.classList.add('going'); a.classList.add('chosen'); change(null, to, { x: b.left, y: b.top, size: parseFloat(getComputedStyle(a).fontSize) }); }));
window.leaveFor = leaveFor;
for (const name in pages) document.querySelectorAll(`.footer-nav [data-to="${name}"]`).forEach(a => a.addEventListener('click', e => { if (leaveFor(name)) { e.preventDefault(); e.stopImmediatePropagation(); } }, true));
