import { PIN } from './motion.js';

// ---- the interruption: touch the words and the photo is simply there, over the page and off its grid; leave them and it is gone
{ const words = document.querySelector('.flash'), shot = document.querySelector('.memory'), WIDE = 3 / 2; let held = false, gone = 0;
  document.querySelector('.memory img').decode().catch(() => 0);   // ready before it is wanted, so it can cut in at once
  function place() { const r = [...words.getClientRects()], W = document.documentElement.clientWidth, H = innerHeight, phone = W < 700, line = parseFloat(getComputedStyle(words.parentElement).lineHeight), lead = (line - r[0].height) / 2 + line, above = r[0].top - lead, below = H - r.at(-1).bottom - lead,   /* one whole line of text stays between, and none is cut */
      up = above >= below * .8, room = up ? above : below;
    // as big as the window allows. It may run a little past the window's edge, where there is only sky or grass, but never over the words
    const w = Math.min(phone ? W : Math.min(1080, W * .72), room / (up ? .86 : .8) * WIDE), h = w / WIDE, x = phone ? (W - w) / 2 : Math.max(0, W - w - W * .04);
    Object.assign(shot.style, { width: w + 'px', height: h + 'px', left: x + 'px', top: (up ? above - h : H - below) + 'px' }); }
  const show = () => { clearTimeout(gone); if (document.body.classList.contains('waiting')) return; place(); shot.classList.add('on'); words.classList.add('on'); words.setAttribute('aria-expanded', true); };
  const hide = () => { clearTimeout(gone); held = false; shot.classList.remove('on'); words.classList.remove('on'); words.setAttribute('aria-expanded', false); };
  words.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') show(); }); words.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse' && !held) gone = setTimeout(hide, 60); });   // long enough to cross from one line of the words to the next
  words.addEventListener('click', e => { e.stopPropagation(); if (held) return hide(); show(); held = true; });
  words.addEventListener('focus', () => { if (words.matches(':focus-visible')) show(); }); words.addEventListener('blur', hide);
  // reached by keyboard, the page itself scrolls to the words, so the photo follows them; any other scroll puts it away
  document.addEventListener('click', hide); addEventListener('keydown', e => { if (e.key === 'Escape') hide(); }); addEventListener('scroll', () => { if (!shot.classList.contains('on')) return; if (!held && document.activeElement === words && words.matches(':focus-visible')) place(); else hide(); }, { passive: true }); addEventListener('resize', hide); addEventListener('blur', hide); }

// ---- the homepage's land in the header, still turning
const spot = document.querySelector('.mini-terrain-link'), globe = document.createElement('canvas'); globe.className = 'turning'; globe.setAttribute('aria-hidden', 'true'); spot.append(globe); let top_ = null;
const small = import('./emblem.js').then(M => M.emblem(globe)).then(e => { top_ = e; e.shown = parent === self; spot.classList.add('live'); return e; }).catch(e => { console.warn('The header land stays as a still drawing', e); return null; });

// ---- the menu, as on the rest of the site
{ const t = document.querySelector('.menu-toggle'), o = document.querySelector('.menu-overlay'), h = document.querySelector('.inner-header'); setTimeout(() => document.body.classList.add('menu-ready'), 50);
  const flip = on => { o.classList.toggle('active', on); t.classList.toggle('open', on); h.classList.toggle('menu-open', on); }; t.addEventListener('click', () => flip(!o.classList.contains('active'))); addEventListener('keydown', e => { if (e.key === 'Escape') flip(false); }); }

// ---- to and from the homepage
if (parent !== self) { const page = document.body, home = m => parent.postMessage({ ...m, from: 'about' }, '*'), at = e => { const r = e.getBoundingClientRect(); return { x: r.left, y: r.top }; };
  page.classList.add('framed', 'waiting'); document.documentElement.style.background = 'none'; document.querySelectorAll('.editorial-photo, .about-text p').forEach((r, n) => r.style.setProperty('--n', n));
  const meet = () => { const h = document.querySelector('h1'); home({ work: 'ready', h1: { ...at(h), size: parseFloat(getComputedStyle(h).fontSize) }, pin: { x: at(spot).x + PIN.x, y: at(spot).y + PIN.y, unit: PIN.unit } }); };
  addEventListener('message', e => { if (e.data?.home === 'coming') { page.classList.add('coming'); page.offsetHeight; page.classList.remove('waiting'); } if (e.data?.home === 'landed') { if (top_) { top_.angle = e.data.angle; top_.speed = 0; top_.shown = true; top_.draw(); } page.classList.add('landed'); setTimeout(() => page.classList.remove('coming'), 1300); } });
  const put = () => { if (document.querySelector('.menu-overlay').classList.contains('active')) document.querySelector('.menu-toggle').click();
    const main_ = document.querySelector('main'), cut = document.querySelector('.inner-header').getBoundingClientRect().bottom - main_.getBoundingClientRect().top;
    /* a page left while scrolled fades where it stands, cut off at the header's edge, and goes back to its top once it is unseen: sent there first, the reader saw the top of the page flash up */
    if (scrollY > 0) { if (cut > 0) main_.style.clipPath = `inset(${cut}px -50px -50px -50px)`; setTimeout(() => { main_.style.clipPath = ''; scrollTo(0, 0); meet(); }, 440); } else meet();
    page.classList.add('waiting', 'leaving'); setTimeout(() => page.classList.remove('leaving'), 400); const angle = top_?.angle ?? -.35;
    requestAnimationFrame(() => requestAnimationFrame(() => { page.classList.remove('landed'); if (top_) top_.shown = false; }));   /* two frames on, when the great land is drawn beneath: let go at once, the small land blinked out */
    return angle; };
  addEventListener('message', e => { if (e.data?.home === 'aside') { put(); pageSet(); } if (e.data?.home === 'onward') onward(put); });
  document.addEventListener('click', e => { const a = e.target.closest('a'); if (!a || a.target === '_blank' || !/\.html$/.test(a.getAttribute('href'))) return; e.preventDefault(); if (!/index\.html$/.test(a.getAttribute('href'))) return pageTo(a); home({ work: 'home', angle: put() }); });
  addEventListener('resize', meet); Promise.all([document.fonts.ready, Promise.race([small, new Promise(r => setTimeout(r, 4000))])]).then(() => setTimeout(meet, 100)); }
