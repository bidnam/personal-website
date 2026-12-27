// Shared by the four pages. A link to another page of the site, in the menu or in the words: the page asks the homepage to change it (transitions.js). The land travels on to the next page,
// and the word you chose travels from the menu to become its heading.
function pageTo(a) { const to = (a.getAttribute('href').match(/^(work|about|explorations|contact)\.html$/) || [])[1], o = document.querySelector('.menu-overlay'), open = o.classList.contains('active'); if (!to || o.classList.contains('going')) return;
  if (to === PAGE) { if (open) document.querySelector('.menu-toggle').click(); scrollTo({ top: 0, behavior: 'smooth' }); return; }
  const r = document.createRange(); r.selectNodeContents(a); const b = r.getBoundingClientRect();
  o.classList.add('going'); a.classList.add('chosen'); parent.postMessage({ go: to, from: PAGE, word: open && { x: b.left, y: b.top, size: parseFloat(getComputedStyle(a).fontSize) } }, '*'); }
function pageSet() { document.querySelector('.menu-overlay').classList.remove('going', 'taken'); document.querySelectorAll('.chosen').forEach(a => a.classList.remove('chosen')); }
// The homepage carries the land on to the next page. From the open menu, this page is gone before the green lifts, so nothing shows through it; without the menu it fades where it stands.
function onward(put) { const b = document.body, menu = document.querySelector('.menu-overlay').classList.contains('active'); b.classList.add(menu ? 'handed' : 'fading'); const angle = put(); if (menu) b.classList.remove('leaving'); parent.postMessage({ onward: PAGE, angle }, '*'); setTimeout(() => { b.classList.remove('handed', 'fading'); pageSet(); }, 750); }
// The browser's own Back asks for home as the name in the corner does. While a word is still on its way, the heading it becomes waits.
addEventListener('message', e => { const m = e.data?.home; if (m === 'back') document.querySelector('.inner-name').click(); if (m === 'taken') document.querySelector('.menu-overlay').classList.add('taken'); if (m === 'hold') document.body.classList.add('held'); if (m === 'set') document.body.classList.remove('held'); });
// The menu says whether it is open, and which page you are on
addEventListener('DOMContentLoaded', () => { const t = document.querySelector('.menu-toggle'), o = document.querySelector('.menu-overlay'), say = () => t.setAttribute('aria-expanded', o.classList.contains('active')); say(); new MutationObserver(say).observe(o, { attributes: true, attributeFilter: ['class'] });
  document.querySelector(`.overlay-link[href="${PAGE}.html"]`)?.setAttribute('aria-current', 'page'); });
// Opened on its own, by a refresh or a link: the browser's Back can then change the address without changing the page, so load what the address says
if (parent === self) addEventListener('popstate', () => { if (!location.pathname.endsWith(`/${PAGE}.html`)) location.reload(); });
addEventListener('scroll', () => document.body.classList.toggle('scrolled', scrollY > 6), { passive: true });
