"""
Turns the raster logo into an SVG, one filled shape per colour.

  python tools/trace-logo.py tools/sources/logo.png assets/logo/sloboda-logo.svg

Needs: pip install potracer numpy pillow opencv-python
"""
import sys
import numpy as np
from PIL import Image
import potrace

src, out = sys.argv[1], sys.argv[2]
im = np.asarray(Image.open(src).convert('RGBA')).astype(np.float32) / 255
rgb, a = im[..., :3], im[..., 3]
H, W = a.shape
S = 8  # upscale before tracing so edges come out smooth

# Colour layers, back to front.
LAYERS = [
    ('shadow', '#dfdfdd', np.array([223, 223, 221]) / 255),
    ('cup',    '#cc292a', np.array([204, 41, 42]) / 255),
    ('steam',  '#85c124', np.array([133, 193, 36]) / 255),
    ('text',   '#040100', np.array([4, 1, 0]) / 255),
]
refs = np.stack([l[2] for l in LAYERS])
# Nearest colour per pixel (edge pixels are pre-blended toward transparent,
# so compare un-premultiplied colour where alpha allows).
d = ((rgb[:, :, None, :] - refs[None, None]) ** 2).sum(-1)
nearest = d.argmin(-1)

import cv2
opaque = a > 0.5
cupIdx = 1  # index of 'cup' in LAYERS
near_cup = cv2.dilate((nearest == cupIdx).astype(np.uint8) * opaque, np.ones((5, 5), np.uint8)) > 0

paths = []
for k, (name, hexcol, _) in enumerate(LAYERS):
    cover = np.where(nearest == k, a, 0.0)
    if name == 'shadow':
        # The shadow runs on under the cup, so the mixed pixels where the two
        # meet are covered by the cup drawn on top instead of leaving a gap.
        cover = np.where(near_cup & opaque, np.maximum(cover, a), cover)
    if name == 'cup':
        # Pixels blended from red into grey or white count by how red they are.
        grey = LAYERS[0][2]; red = LAYERS[1][2]
        t = np.clip(((rgb - grey) * (red - grey)).sum(-1) / ((red - grey) ** 2).sum(), 0, 1)
        cover = np.where(near_cup, np.maximum(cover, a * t), cover)
    if name in ('steam', 'text'):
        # Edge pixels between red and grey can land here: drop them.
        cover = np.where(near_cup & (np.asarray(nearest) != k) | (near_cup & (name == 'steam')), 0.0, cover) if name == 'steam' else cover
    big = Image.fromarray((cover * 255).astype(np.uint8)).resize((W * S, H * S), Image.LANCZOS)
    big = np.asarray(big).astype(np.float32)
    if name in ('cup', 'shadow'):
        # Plain shapes: soften the pixel steps before cutting the outline.
        big = cv2.GaussianBlur(big, (0, 0), 6)
    mask = big > 127
    if mask.sum() < 50:
        continue
    bmp = potrace.Bitmap(~mask)  # the tracer fills the False pixels
    plist = bmp.trace(turdsize=300, alphamax=1.0, opticurve=True, opttolerance=0.2)
    parts = []
    for curve in plist:
        f = lambda p: f'{p.x / S:.2f} {p.y / S:.2f}'
        seg = [f'M{f(curve.start_point)}']
        for s in curve.segments:
            if s.is_corner:
                seg.append(f'L{f(s.c)}L{f(s.end_point)}')
            else:
                seg.append(f'C{f(s.c1)} {f(s.c2)} {f(s.end_point)}')
        parts.append(''.join(seg) + 'Z')
    paths.append(f'  <path id="{name}" fill="{hexcol}" fill-rule="evenodd" d="{"".join(parts)}"/>')

svg = (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" width="{W}" height="{H}">\n'
       f'  <title>Sloboda</title>\n' + '\n'.join(paths) + '\n</svg>\n')
open(out, 'w', encoding='utf-8', newline='\n').write(svg)
print(out, len(svg), 'bytes', len(paths), 'layers')
