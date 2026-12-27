#!/usr/bin/env python3
"""The homepage land's maps at a third of the size, for the small turning land in the page header.
   python3 scripts/make_small_maps.py          write assets/terrain-small/ from assets/terrain
   python3 scripts/make_small_maps.py --check  compare without writing"""
import io, shutil, sys
from pathlib import Path
import numpy as np
from PIL import Image
here = Path(__file__).parent; src = here / '../assets/terrain'; out = here / '../assets/terrain-small'
load = lambda n: np.asarray(Image.open(src / n).convert('RGB')).astype(np.float64)
def third(a): n = a.shape[0] // 3; return a.reshape(n, 3, n, 3, -1).mean((1, 3))
blobs = {}
def put(name, a): b = io.BytesIO(); Image.fromarray(np.clip(np.round(a), 0, 255).astype(np.uint8)).save(b, 'WEBP', lossless=True, quality=100, method=6); blobs[name] = b.getvalue()
h = load('height.webp'); assert h.shape[0] == 768; high = np.round(third((h[..., 0] * 256 + h[..., 1])[..., None])[..., 0])   # the height is split over two channels, so join it before averaging
put('height.webp', np.dstack([high // 256, high % 256, third(h)[..., 2]])); put('normal.webp', third(load('normal.webp'))); put('material.webp', third(load('material.webp'))); blobs['outline.json'] = (src / 'outline.json').read_bytes()
if '--check' in sys.argv: bad = [n for n, b in blobs.items() if not (out / n).exists() or (out / n).read_bytes() != b]; print('small maps', 'differ: ' + ', '.join(bad) if bad else 'match'); sys.exit(bool(bad))
out.mkdir(exist_ok=True); [(out / n).write_bytes(b) for n, b in blobs.items()]; print({n: len(b) // 1024 for n, b in blobs.items()}, 'KB')
