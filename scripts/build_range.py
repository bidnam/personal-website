#!/usr/bin/env python3
"""Sculpts the mountain range into three maps the homepage loads.

  python3 scripts/build_range.py           write height.webp, normal.webp, material.webp, outline.json
  python3 scripts/build_range.py --check   exit 1 if the files on disk differ from a fresh build

Positions below are in view space (x right, z toward the viewer) at the default
rotation, then turned into terrain space. Summits must stay on mainPeaks in js/main.js.
"""
import io, json, sys
from pathlib import Path
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter, distance_transform_edt, map_coordinates

HERE = Path(__file__).parent / "../assets/terrain"
N, HALF, ROT = 768, 2.5, -0.35
H_MIN, H_MAX = -0.5, 2.6
c, s = np.cos(ROT), np.sin(ROT)
ax = (np.arange(N) + 0.5) / N * 2 * HALF - HALF
PX, PZ = np.meshgrid(ax, ax)                       # terrain space, row = z
VX, VZ = PX * c + PZ * s, -PX * s + PZ * c         # view space
to_view = lambda x, z: (x * c + z * s, -x * s + z * c)
to_local = lambda x, z: (x * c - z * s, x * s + z * c)


def noise(x, y, seed):
    """Smooth value noise in 0..1."""
    r = np.random.default_rng(seed).random((256, 256))
    xi, yi = np.floor(x).astype(int), np.floor(y).astype(int)
    fx, fy = x - xi, y - yi
    fx, fy = fx * fx * (3 - 2 * fx), fy * fy * (3 - 2 * fy)
    g = lambda i, j: r[(yi + j) % 256, (xi + i) % 256]
    return (g(0, 0) * (1 - fx) + g(1, 0) * fx) * (1 - fy) + (g(0, 1) * (1 - fx) + g(1, 1) * fx) * fy


def fbm(x, y, seed, octaves=4):
    v, a, t = 0, 0.5, 0
    for o in range(octaves):
        v, t = v + a * noise(x * 2 ** o + 31, y * 2 ** o + 17, seed + o), t + a
        a *= 0.5
    return v / t


def jag(u, seed):
    """Piecewise-linear 1D noise in 0..1: makes flat buttress faces with sharp edges."""
    r = np.random.default_rng(seed).random(512)
    i = np.floor(u).astype(int)
    f = u - i
    return r[i % 512] * (1 - f) + r[(i + 1) % 512] * f


WX, WZ = (fbm(VX * 1.6, VZ * 1.6, 3) - 0.5) * 0.22, (fbm(VX * 1.6, VZ * 1.6, 9) - 0.5) * 0.22
QX, QZ = VX + WX, VZ + WZ

# Summit positions come from mainPeaks; ridges run out from them as (x, z, height)
work, about = to_view(0, 0), to_view(-1.5, -1.2)
expl, contact = to_view(1.5, -1.0), to_view(-1.2, 1.4)
W, A, X, C = (*work, 2.40), (*about, 1.52), (*expl, 1.78), (*contact, 1.22)
# (points, cliff depth below the crest, cliff slope, scree slope)
RIDGES = [
    # pinnacles and shoulders that break the cones
    ([(.12, -.10, 2.16), (.24, -.16, 2.02)], .60, 4.2, .95),
    ([(-.15, .02, 2.02), (-.24, .10, 1.86)], .60, 3.6, .95),
    ([(.44, -.10, 1.80), (.54, -.16, 1.62)], .50, 4.0, .95),
    ([(-1.20, -1.60, 1.38), (-1.30, -1.56, 1.28)], .45, 3.8, .85),
    ([(1.92, -.50, 1.60), (2.02, -.44, 1.46)], .45, 3.8, .9),
    ([(-1.44, .84, 1.12), (-1.34, .84, 1.04)], .40, 3.8, .85),
    ([(-1.76, .90, 1.08), (-1.84, .94, .98)], .40, 3.6, .85),
    # rock ribs and grassy folds across the slope left of Work
    ([(-.50, .56, .98), (-.40, .86, .82), (-.48, 1.16, .56)], .34, 2.6, .85),
    ([(-.98, .34, .86), (-1.06, .62, .70)], .30, 2.6, .85),
    ([(.02, 1.20, .74), (-.06, 1.50, .52), (.08, 1.74, .30)], .30, 2.6, .85),
    ([(-.52, 1.52, .50), (-.72, 1.80, .34)], .20, 2.4, .8),
    ([W, (.20, -.05, 2.02), (.46, -.18, 1.62), (.78, -.42, 1.14)], .95, 2.5, .95),
    ([W, (.10, .20, 1.86), (.04, .46, 1.44), (.16, .74, 1.12), (.24, .98, .74)], .80, 2.4, .9),
    ([W, (-.20, .06, 1.86), (-.46, .16, 1.36), (-.66, .40, 1.02), (-.80, .70, .72)], 1.0, 2.2, .95),
    ([(-.08, .26, 1.72), (-.20, .58, 1.40), (-.16, .88, 1.08), (-.30, 1.16, .70), (-.26, 1.36, .44)], .80, 2.5, .95),
    ([W, (-.12, -.40, 1.70), (-.35, -.85, 1.15), (-.6, -1.2, 1.0)], .70, 2.4, .9),
    ([A, (-1.26, -1.56, 1.22), (-1.60, -1.35, .84), (-1.95, -1.0, .50)], .58, 2.4, .85),
    ([A, (-.80, -1.50, 1.26), (-.55, -1.25, 1.0)], .58, 2.4, .85),
    ([A, (-1.00, -1.28, 1.14), (-1.10, -.90, .74), (-1.2, -.5, .44)], .54, 2.4, .85),
    ([X, (1.66, -.18, 1.44), (1.52, .08, 1.10)], .62, 2.6, .9),
    ([X, (1.98, -.42, 1.42), (2.20, -.12, 1.0), (2.3, .3, .7)], .62, 2.6, .9),
    ([X, (1.46, -.60, 1.36), (1.10, -.80, 1.05)], .60, 2.6, .9),
    ([C, (-1.36, .84, 1.02), (-1.08, .90, .88), (-.80, 1.10, .56)], .66, 2.5, .85),
    ([C, (-1.56, 1.12, .96), (-1.38, 1.34, .76), (-1.18, 1.58, .48)], .66, 2.5, .85),
    ([C, (-1.84, .92, .90), (-2.15, 1.0, .52)], .44, 2.5, .85),
    ([C, (-1.66, .60, .90), (-1.55, .20, .62)], .44, 2.5, .85),
]
# Benches: flat green shelves that end in a cliff. (polygon, top height, cliff depth)
SHELVES = [
    ([(.42, -.75), (2.3, -.75), (2.3, .22), (1.62, .30), (1.30, .16), (1.08, .02), (.90, .02), (.70, .20), (.46, .30)], .84, .44),
    ([(1.72, .10), (2.45, -.1), (2.5, .95), (2.12, 1.05), (1.78, .72)], .60, .30),
]
STREAM = [(1.05, -.62, .88), (.98, -.30, .845), (1.00, .00, .825), (1.00, .06, .30), (.98, .30, .25), (1.06, .54, .20),
          (.98, .78, .155), (.84, 1.00, .12), (.90, 1.22, .09), (1.00, 1.42, .06), (.94, 1.68, .03)]
def smooth_line(pts, n=6):
    p = np.array(pts); q = np.vstack([p[0], p, p[-1]]); out = []
    for i in range(1, len(q) - 2):
        for t in np.linspace(0, 1, n, endpoint=False):
            a, b, c_, d = q[i - 1], q[i], q[i + 1], q[i + 2]
            v = .5 * (2 * b + (c_ - a) * t + (2 * a - 5 * b + 4 * c_ - d) * t * t + (3 * b - a - 3 * c_ + d) * t ** 3)
            v[2] = b[2] + (c_[2] - b[2]) * t                                   # never flows uphill
            out.append(tuple(v))
    return out + [tuple(p[-1])]


LAKE, LAKE_R, LAKE_Y = (.98, 1.98), (.64, .34), .02


def seg(ax_, az_, bx, bz, X_, Z_):
    dx, dz = bx - ax_, bz - az_
    L2 = dx * dx + dz * dz
    t = np.clip(((X_ - ax_) * dx + (Z_ - az_) * dz) / L2, 0, 1)
    ex, ez = X_ - ax_ - t * dx, Z_ - az_ - t * dz
    return t, np.hypot(ex, ez), np.sign(ex * dz - ez * dx), np.sqrt(L2), np.arctan2(ez, ex)


def sculpt():
    # Meadow: rises toward the back, falls toward the stream
    h = .20 + .10 * np.clip(1.2 - VZ, 0, 3) + (fbm(VX * 1.1, VZ * 1.1, 21) - .5) * .20
    sd = np.full((N, N), 9.0); sy = np.zeros((N, N))
    line = smooth_line(STREAM)
    for (x0, z0, y0), (x1, z1, y1) in zip(line, line[1:]):
        t, d, *_ = seg(x0, z0, x1, z1, VX + (fbm(VX * 3, VZ * 3, 5) - .5) * .10, VZ)
        m = d < sd; sd = np.where(m, d, sd); sy = np.where(m, y0 + t * (y1 - y0), sy)
    low = np.where(VZ > .05, sy, .30)
    h = np.minimum(h, low + .02 + np.maximum(sd - .05, 0) * .24)
    # Ridges as roofs: a cliff below the crest, then a scree fan
    rock = np.zeros((N, N))
    k = 0
    for pts, depth, s1, s2 in RIDGES:
        run = 0
        for (x0, z0, y0), (x1, z1, y1) in zip(pts, pts[1:]):
            t, d, side, L, ang = seg(x0, z0, x1, z1, QX, QZ)
            u = (run + t * L) * 4.4 + ang * .50 + side * 7 + k * 13
            flute = .70 * jag(u, 100) + .22 * jag(u * 2.3, 200) + .08 * jag(u * 5.1, 300)
            crest = y0 + t * (y1 - y0) + (jag((run + t * L) * 7.5 + k * 5, 400) - .60) * .22 * np.minimum((run + t * L) * 5, 1)
            dd = d * (.62 + .95 * flute)
            # tall ridges stay rock most of the way down, so no summit wears a grass skirt
            cut = np.maximum(depth * (.72 + .60 * jag(u * .6 + 3, 500)), (crest - .30) * (.52 + .26 * jag(u * .6 + 3, 500)))
            out = np.maximum(d - cut / s1 / (.62 + .95 * flute), 0)          # past the cliff foot
            fan = .10 + .22 * jag(u * .8 + 11, 550)                            # scree, then turfed foothill
            drop = np.where(dd * s1 < cut, dd * s1, cut + np.minimum(out, fan) * s2 + np.maximum(out - fan, 0) * (.46 + .34 * jag(u * 1.1 + 5, 560)))
            y = crest - drop
            m = y > h
            rock = np.where(m, np.clip((cut - dd * s1) / .05, -1, 1), rock); h = np.maximum(h, y)
            run += L
        k += 1
    for i, (poly, top, depth) in enumerate(SHELVES):
        from PIL import ImageDraw
        im = Image.new("L", (N, N)); loc = [to_local(*q) for q in poly]
        ImageDraw.Draw(im).polygon([((x + HALF) / 5 * N, (z + HALF) / 5 * N) for x, z in loc], fill=1)
        d = distance_transform_edt(np.array(im) == 0) * 5 / N
        d = np.maximum(0, d - (jag(VX * 6.5 + VZ * 2.1 + i * 9, 600) * .10 + jag(VX * 15 + 4, 700) * .035))
        y = top + (fbm(VX * 1.7, VZ * 1.7, 41) - .5) * .10 - np.minimum(d * 5.5, depth + np.maximum(d - depth / 5.5, 0) * .8)
        m = y > h
        rock = np.where(m, np.where(d > 0, np.clip((depth - d * 5.5) / .05, -1, 1), 0), rock); h = np.maximum(h, y)
    # Stream bed and lake
    e = np.maximum(sd - .022, 0)
    wall = .20 + .20 * jag(VZ * 5.5 + VX * 1.3 + 40, 900) + .05 * jag(VZ * 14 + 9, 910)   # gorge walls break into buttresses
    cut = np.where(sy > .5, sy + e * .25 + np.maximum(sd - .10, 0) * 3,
                            sy + e * .30 + np.maximum(sd - wall, 0) * 3.4)
    rock = np.where((cut < h) & (sd > np.where(sy > .5, .10, wall)), 1, rock)
    h = np.minimum(h, cut)
    ang = np.arctan2(VZ - LAKE[1], VX - LAKE[0])
    lk = np.hypot((VX - LAKE[0]) / LAKE_R[0], (VZ - LAKE[1]) / LAKE_R[1]) - 1 + (jag(ang * 3.2 + 20, 800) - .5) * .16
    ld = lk * .42
    basin = np.where(ld < 0, LAKE_Y + ld * .7, LAKE_Y + ld * .16 + np.maximum(ld - .06, 0) * .40 + np.maximum(ld - .16 - .10 * jag(ang * 5 + 30, 920), 0) * 4)
    rock = np.where((basin < h) & (ld > .16), 1, rock)
    h = np.minimum(h, basin)
    water = np.clip(.5 - ld / .04, 0, 1)
    stream = np.clip(.5 + (.026 - sd) / .012, 0, 1) * (ld > -.03)
    return h, rock, np.maximum(water, stream), np.clip(.5 - (ld - .05) / .03, 0, 1)


def outline():
    """Broken edge of the block: straight fracture faces between jittered corners."""
    r = np.random.default_rng(12); n = 40; out = []
    for i in range(n):
        a = (i + r.uniform(-.32, .32)) / n * 2 * np.pi
        base = 2.40 / (abs(np.cos(a)) ** 5 + abs(np.sin(a)) ** 5) ** (1 / 5)
        q = base - r.uniform(0, .17)
        x, z = q * np.cos(a), q * np.sin(a)
        out.append([round(float(x), 4), round(float(z), 4)])
    return out


def build():
    from PIL import ImageDraw
    h, rock, water, sand = sculpt()
    pts = outline()
    im = Image.new("L", (N * 2, N * 2))
    ImageDraw.Draw(im).polygon([((x + HALF) / 5 * N * 2, (z + HALF) / 5 * N * 2) for x, z in pts], fill=1)
    inside = np.array(im.resize((N, N))) > 0
    sdf = (distance_transform_edt(inside) - distance_transform_edt(~inside)) * 5 / N
    h = gaussian_filter(h, .7)
    gz, gx = np.gradient(h, 5 / N)
    L = np.sqrt(1 + gx * gx + gz * gz)
    nx, nz = -gx / L, -gz / L
    fine, wide = gaussian_filter(h, 1.2), gaussian_filter(h, 4.5)
    curve = fine - wide                                       # + on crests, - in gullies
    enc = lambda v: np.clip(np.round(v * 255), 0, 255).astype(np.uint8)
    q = np.clip(np.round((h - H_MIN) / (H_MAX - H_MIN) * 65535), 0, 65535).astype(np.uint16)
    blob = {}
    for name, ch in {
        "height.webp": [(q >> 8).astype(np.uint8), (q & 255).astype(np.uint8), enc(np.clip(.5 + sdf / .4, 0, 1))],
        "normal.webp": [enc(nx * .5 + .5), enc(nz * .5 + .5), enc(np.clip(.5 + curve * 9, 0, 1))],
        "material.webp": [enc(rock * .5 + .5), enc(water), enc(sand)],
    }.items():
        b = io.BytesIO(); Image.fromarray(np.dstack(ch)).save(b, "WEBP", lossless=True, quality=100, method=6); blob[name] = b.getvalue()   # lossless WebP: the same pixels as PNG in a third fewer bytes, and a first visit waits on every one
    blob["outline.json"] = json.dumps(pts).encode()
    if len(blob) != 4 or min(map(len, blob.values())) < 100: sys.exit("suspicious build: a map is missing or empty")
    if not (2.2 < h.max() < H_MAX and .03 < (water > .5).mean() < .4):
        sys.exit(f"suspicious build: max height {h.max():.2f}, water {(water > .5).mean():.3f}")
    return blob


if __name__ == "__main__":
    blob = build()
    if "--check" in sys.argv:
        bad = [n for n, b in blob.items() if not (HERE / n).exists() or (HERE / n).read_bytes() != b]
        print("differs: " + ", ".join(bad) if bad else "range maps match the generator"); sys.exit(bool(bad))
    for n, b in blob.items():
        (HERE / n).write_bytes(b); print(n, len(b) // 1024, "KB")
