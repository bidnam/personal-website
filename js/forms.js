// Eleven mountains, one per project, in the order the projects are listed. They differ in how many summits they have and where those stand,
// so the outlines can be told apart at 60 pixels while all of them stay plain mountains. Size and shape say nothing about the work.
// height(i, x, z) in world units; x runs across the picture, z towards the viewer, both about -1.4 to 1.4
const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
const vn = (x, y) => { const i = Math.floor(x), j = Math.floor(y); let f = x - i, g = y - j; f = f * f * (3 - 2 * f); g = g * g * (3 - 2 * g); return (hash(i, j) * (1 - f) + hash(i + 1, j) * f) * (1 - g) + (hash(i, j + 1) * (1 - f) + hash(i + 1, j + 1) * f) * g; };
const fbm = (x, y) => vn(x, y) * .55 + vn(x * 2.1 + 3.7, y * 2.1) * .29 + vn(x * 4.3 + 9.1, y * 4.3) * .16;
// summits: [x, z, height, reach, ridges, turn, lean]   lean > 0 makes the right-hand side the steep one
const ranges = [
  /* one sharp horn      */ { s: [[0, 0, 1.95, .92, 4, .5, 0]] },
  /* twins               */ { s: [[-.5, .02, 1.45, .8, 4, .2, 0], [.54, -.02, 1.25, .76, 3, 1.1, 0]] },
  /* long low range      */ { s: [[-.8, .06, .72, .56, 3, .3, 0], [-.26, -.04, .96, .62, 4, .9, 0], [.3, .04, .9, .6, 3, 0, 0], [.82, 0, .42, .54, 4, .4, 0]] },
  /* broad shoulders     */ { s: [[-.2, 0, 1.3, .98, 5, .3, 0], [.34, .04, 1.2, .86, 4, .8, 0]], cap: .84 },
  /* peak with long tail */ { s: [[-.6, 0, 1.02, .86, 4, .6, -.3], [.14, .04, .68, .76, 3, .2, 0], [.74, .06, .1, .6, 3, 1, 0]] },
  /* steep right face    */ { s: [[.52, 0, 1.75, .9, 4, .1, .5]] },
  /* rounded             */ { s: [[0, 0, 1.06, .98, 5, .2, 0]], round: 1 },
  /* three, climbing     */ { s: [[-.78, .08, .6, .58, 4, .2, 0], [-.12, .02, .96, .68, 4, .7, 0], [.58, -.04, 1.36, .78, 4, 1.2, 0]] },
  /* narrow tops         */ { s: [[-.42, .04, 1.25, .56, 4, .3, 0], [-.02, -.06, 1.85, .66, 4, .9, 0], [.42, .06, 1.5, .56, 3, .1, 0]] },
  /* valley between      */ { s: [[-.72, 0, 1.12, .74, 5, .4, -.25], [.72, 0, 1.12, .74, 5, 1.3, .25]] },
  /* low one before high */ { s: [[.24, -.3, 1.3, .92, 4, .8, 0], [-.5, .36, .6, .7, 4, .3, 0]] },
];
export const height = (i, x, z) => {
  const R = ranges[i], wx = x + (fbm(x * 2.1 + i * 7, z * 2.1) - .5) * .24, wz = z + (fbm(x * 2.1 + 40, z * 2.1 + i * 5) - .5) * .24; let rock = 0, skirt = 0;
  for (const [cx, cz, h, w, n, turn, lean] of R.s) {
    const dx = wx - cx, dz = (wz - cz) * 1.12, a = Math.atan2(dz, dx), reach = w * (1 + .2 * Math.cos(n * a + turn * 6)) * (1 - lean * Math.cos(a)), d = Math.hypot(dx, dz) / reach;
    rock = Math.max(rock, h * (R.round ? Math.max(0, 1 - d * d) ** 1.15 : Math.max(0, 1 - d) ** 1.22)); skirt = Math.max(skirt, .27 * Math.max(0, 1.24 - d) ** .8);
  }
  if (R.cap) { const c = R.cap + (vn(x * 3, z * 3) - .5) * .14; rock = rock > c ? c + (rock - c) * .16 : rock; }
  const crease = 1 - .13 * Math.min(1, rock * 3) * Math.abs(vn(x * 4.2 + i * 3, z * 4.2) * 2 - 1);
  return Math.max(rock * crease, skirt * (.72 + .24 * vn(x * 2 + i, z * 2)));
};
export const COUNT = ranges.length;
