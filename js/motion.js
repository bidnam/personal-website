// The site's one curve: slow, fast, slow, with the long end on the arrival. Everything that travels uses it, in CSS as var(--move).
export const curve = [.58, 0, .14, 1];
export const move = (() => { const [a, b, c, d] = curve, at = (p, q, t) => 3 * p * t * (1 - t) ** 2 + 3 * q * t * t * (1 - t) + t ** 3;
  return x => { if (x <= 0) return 0; if (x >= 1) return 1; let lo = 0, hi = 1; for (let i = 0; i < 22; i++) { const m = (lo + hi) / 2; at(a, c, m) < x ? lo = m : hi = m; } return at(b, d, (lo + hi) / 2); }; })();
// something heavy changing speed: it takes `tau` seconds to come most of the way to the new one
export const ease = (now, goal, dt, tau) => goal + (now - goal) * Math.exp(-dt / tau);
// where the middle of the header's land sits in its 100 by 65 link, and the size of one unit of land there, in pixels
export const PIN = { x: 50, y: 35, unit: 14.6 };
