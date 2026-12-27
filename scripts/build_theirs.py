#!/usr/bin/env python3
"""Sculpts "their" land for the Contact page into assets/terrain-theirs/, with the homepage land's own sculptor (build_range.py)
   but its own geography: twin summits, a long ridge curling round a big lake, one lone crag.
   python3 scripts/build_theirs.py [--check]     --check: exit 1 if the files differ from a fresh build
   The highest summit stands at 0,0, so the land can turn under the end of the line without the line moving."""
import sys, types
from pathlib import Path
here = Path(__file__).parent; out = here / '../assets/terrain-theirs'; tool = here / 'build_range.py'
code = tool.read_text(); a = 'N, HALF, ROT = 768,'; assert code.count(a) == 1
M = types.ModuleType('sculptor'); M.__file__ = str(tool); exec(compile(code.replace(a, 'N, HALF, ROT = 384,'), str(tool), 'exec'), M.__dict__)
T, U, K = (0, 0, 2.52), (.98, -.52, 1.74), (1.50, 1.02, 1.02)
M.RIDGES = [
    ([(-.12, .06, 1.92), (-.22, .10, 1.74)], .55, 4.0, .95),
    ([(1.12, -.62, 1.56), (1.22, -.66, 1.42)], .5, 4.0, .95),
    ([T, (.26, -.16, 1.78), (.55, -.30, 1.36), (.78, -.42, 1.50), U], .85, 2.6, .9),                 # the saddle between the two
    ([T, (-.34, -.22, 1.70), (-.78, -.56, 1.34), (-1.24, -.72, 1.18), (-1.70, -.52, .98), (-2.02, -.02, .74), (-2.10, .52, .46)], .74, 2.5, .9),   # the long arm
    ([(-.78, -.56, 1.30), (-.84, -1.05, .92), (-.70, -1.55, .56)], .5, 2.4, .85),
    ([(-1.24, -.72, 1.14), (-1.42, -1.22, .74)], .46, 2.4, .85),
    ([(-1.24, -.72, 1.10), (-1.12, -.30, .70)], .42, 2.4, .85),
    ([T, (.10, .34, 1.56), (.32, .70, 1.10), (.44, 1.08, .66)], .8, 2.4, .9),
    ([T, (-.18, .30, 1.50), (-.30, .56, .96)], .8, 2.5, .9),
    ([U, (1.44, -.58, 1.30), (1.86, -.80, .84)], .62, 2.5, .9),
    ([U, (1.08, -.08, 1.22), (1.22, .32, .76)], .62, 2.5, .9),
    ([U, (.90, -1.02, 1.20), (.72, -1.48, .72)], .6, 2.5, .9),
    ([K, (1.72, 1.20, .78), (1.84, 1.48, .46)], .5, 3.0, .85),
    ([K, (1.30, .84, .74)], .5, 3.0, .85),
]
M.SHELVES = [([(-.9, -1.9), (.5, -2.1), (.4, -1.5), (-.6, -1.4)], .56, .26)]
M.STREAM = [(-.52, -.02, .62), (-.60, .20, .40), (-.66, .44, .22), (-.74, .66, .10), (-.80, .90, .03)]
M.LAKE, M.LAKE_R, M.LAKE_Y = (-.86, 1.24), (.92, .58), .02
def outline():
    """A longer, narrower block than the homepage's, broken at its own corners."""
    np = M.np; r = np.random.default_rng(41); n = 34; pts = []
    for i in range(n):
        a = (i + r.uniform(-.34, .34)) / n * 2 * np.pi; q = 2.44 / (abs(np.cos(a)) ** 3.2 + abs(np.sin(a) * 1.06) ** 3.2) ** (1 / 3.2) - r.uniform(0, .20)
        pts.append([round(float(q * np.cos(a)), 4), round(float(q * np.sin(a)), 4)])
    return pts
M.outline = outline
blob = M.build()
if '--check' in sys.argv:
    bad = [n for n, b in blob.items() if not (out / n).exists() or (out / n).read_bytes() != b]; print('their land differs: ' + ', '.join(bad) if bad else 'their land matches its generator'); sys.exit(bool(bad))
for n, b in blob.items(): (out / n).write_bytes(b); print(n, len(b) // 1024, 'KB')
