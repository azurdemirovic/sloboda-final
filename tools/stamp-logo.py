"""
Rubber-stamp versions of the logo: as if inked on a stamp and pressed on
paper. Uneven pressure (some parts fainter), specks where the ink did not
take, rough edges and a few stray ink specks round it. Also a round stamp:
the logo inside two rings, with words round it.

Reads  assets/logo/exports/sloboda-logo-white-2000.png
Writes assets/logo/exports/sloboda-logo-stamp-*.png, and for the site
       assets/logo/stamp/stamp.webp: one big press of the logo, ink only
       (see-through round it, cropped to the logo), for the page to colour.

    python tools/stamp-logo.py [seed]
"""
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

ROOT = Path(__file__).resolve().parent.parent
SITE = ROOT / 'assets/logo/stamp'
PRESS_WIDTH = 1400   # px, the press for the site
SOURCE = ROOT / 'assets/logo/exports/sloboda-logo-white-2000.png'
OUT = ROOT / 'assets/logo/exports'
SEED = int(sys.argv[1]) if len(sys.argv) > 1 else 7
rng = np.random.default_rng(SEED)

PAPER = (250, 248, 242)
INKS = {
    'black': (24, 22, 20),
    'red': (196, 40, 42),
}
# Round stamp: the words round the top and the bottom, and their typeface.
ROUND_TOP = 'CAFE BAR SLOBODA'
ROUND_BOTTOM = 'SOLNI TRG 10 \u00b7 TUZLA'
ROUND_FONT = 'C:/Windows/Fonts/courbd.ttf'
# How worn the stamp is: 1 = as tuned, higher = more ink missing.
WEAR = 1.25

# The logo's own colours, each as its own stamp.
LOGO_INKS = {
    'cup':   ((204, 41, 42), (196, 40, 42)),
    'steam': ((133, 193, 36), (118, 170, 44)),
    'text':  ((4, 1, 0), (24, 22, 20)),
}


def noise(shape, blur):
    """Smooth random field, 0..1, with blobs about `blur` px across."""
    h, w = shape
    small = max(1, int(blur / 2))
    field = rng.random((max(2, h // small), max(2, w // small))).astype(np.float32)
    img = Image.fromarray((field * 255).astype(np.uint8)).resize((w, h), Image.BICUBIC)
    img = img.filter(ImageFilter.GaussianBlur(blur / 3))
    a = np.asarray(img, dtype=np.float32)
    return (a - a.min()) / max(1e-6, a.max() - a.min())


def blur(mask, radius):
    img = Image.fromarray((mask * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(radius))
    return np.asarray(img, dtype=np.float32) / 255


def stamp(mask):
    """Ink coverage (0..1) for a shape mask (0..1), as pressed by a stamp."""
    shape = mask.shape
    # Rough, bitten edges: the soft shape pushed in and out by grain.
    grain = noise(shape, 3) * 0.6 + noise(shape, 10) * 0.4
    edge = blur(mask, 3) + (grain - 0.5) * 0.75 * WEAR
    ink = (edge > 0.5).astype(np.float32)

    # Pressure: broad patches where the stamp pressed less.
    pressure = noise(shape, 260) * 0.65 + noise(shape, 70) * 0.35
    # Specks where the ink did not take: more where the pressure was low.
    specks = noise(shape, 2.2) * 0.55 + noise(shape, 7) * 0.45
    missing = specks < (0.18 + (1 - pressure) * 0.42) * WEAR
    ink[missing] = 0

    # Fine scratches across it, like worn rubber.
    scratches = noise((shape[0], shape[1] // 6), 4)
    scratches = np.asarray(Image.fromarray((scratches * 255).astype(np.uint8)).resize((shape[1], shape[0])), dtype=np.float32) / 255
    ink[scratches > 0.86 - 0.04 * (WEAR - 1)] = 0

    # A little bleed into the paper, then hard again (ink, not a blur).
    ink = (blur(ink, 0.8) > 0.42).astype(np.float32)

    # Stray specks of ink round the stamp, near its edge.
    near = blur(mask, 40) > 0.02
    stray = (noise(shape, 2) > 0.985) & near & (mask < 0.5)
    ink[stray] = 1

    # Ink is not even: the colour comes through a touch lighter in places.
    return ink * (0.82 + 0.18 * pressure)


def paper(shape):
    """Off-white paper with faint fibre."""
    fibre = noise(shape, 2) * 0.5 + noise(shape, 30) * 0.5
    base = np.array(PAPER, dtype=np.float32)
    return base[None, None, :] * (0.97 + 0.03 * fibre[..., None])


def lay(canvas, ink, colour):
    """Lays ink of a colour on the canvas (multiplied, like ink on paper)."""
    c = np.array(colour, dtype=np.float32) / 255
    return canvas * (1 - ink[..., None] * (1 - c[None, None, :]))


def save(rgb, name):
    Image.fromarray(np.clip(rgb, 0, 255).astype(np.uint8)).save(OUT / name)
    print('wrote', name)


def round_mask(logo):
    """The logo inside two rings, with words round it, as a mask (0..1)."""
    size = 2400
    c = size / 2
    img = Image.new('L', (size, size), 0)
    d = ImageDraw.Draw(img)
    outer, inner = 1120, 790
    for r, w in ((outer, 64), (inner, 34)):
        d.ellipse((c - r, c - r, c + r, c + r), outline=255, width=w)

    # The logo, fitted inside the inner ring.
    ys, xs = np.nonzero(logo > 0.5)
    crop = Image.fromarray((logo[ys.min():ys.max() + 1, xs.min():xs.max() + 1] * 255).astype(np.uint8))
    fit = 2 * (inner - 120) / np.hypot(*crop.size)
    crop = crop.resize((int(crop.width * fit), int(crop.height * fit)), Image.LANCZOS)
    img.paste(crop, (int(c - crop.width / 2), int(c - crop.height / 2)), crop)

    # The words round the ring, between the two circles.
    font = ImageFont.truetype(ROUND_FONT, 150)
    middle = (outer - 32 + inner + 17) / 2

    def letters(text, top):
        widths = [font.getlength(ch) * 1.08 for ch in text]
        span = sum(widths) / middle   # radians
        a = (-np.pi / 2 - span / 2) if top else (np.pi / 2 + span / 2)
        for ch, w in zip(text, widths):
            step = w / middle
            mid = a + step / 2 if top else a - step / 2
            tile = Image.new('L', (220, 220), 0)
            ImageDraw.Draw(tile).text((110, 110), ch, fill=255, font=font, anchor='mm')
            turn = -np.degrees(mid) - 90 if top else -np.degrees(mid) + 90
            tile = tile.rotate(turn, resample=Image.BICUBIC)
            x, y = c + middle * np.cos(mid), c + middle * np.sin(mid)
            img.paste(255, (int(x - 110), int(y - 110)), tile)
            a = a + step if top else a - step

    letters(ROUND_TOP, True)
    letters(ROUND_BOTTOM, False)
    # A dot either side, between the words.
    for side in (-1, 1):
        x = c + side * middle
        d.ellipse((x - 22, c - 22, x + 22, c + 22), fill=255)
    return np.asarray(img, dtype=np.float32) / 255


def main():
    src = np.asarray(Image.open(SOURCE).convert('RGB'), dtype=np.float32)
    r, g, b = src[..., 0], src[..., 1], src[..., 2]
    # Everything that is not white or the light grey shadow is ink.
    dark = 255 - src.max(axis=2)
    spread = src.max(axis=2) - src.min(axis=2)
    whole = ((dark > 60) | (spread > 60)).astype(np.float32)
    shape = whole.shape
    base = paper(shape)

    # One ink, the whole logo.
    one = stamp(whole)
    for name, colour in INKS.items():
        save(lay(base, one, colour), f'sloboda-logo-stamp-{name}.png')

    # Three inks, each its own stamp, each pressed a little off.
    near = lambda c: (np.abs(src - np.array(c, dtype=np.float32)).sum(axis=2) < 90).astype(np.float32)
    canvas = base.copy()
    for part, (match, colour) in LOGO_INKS.items():
        m = near(match)
        dx, dy = rng.integers(-6, 7, size=2)
        m = np.roll(np.roll(m, dy, axis=0), dx, axis=1)
        canvas = lay(canvas, stamp(m), colour)
    save(canvas, 'sloboda-logo-stamp-colour.png')

    # Round stamp, black and red.
    ring = round_mask(whole)
    ink = stamp(ring)
    rbase = paper(ring.shape)
    for name in ('black', 'red'):
        save(lay(rbase, ink, INKS[name]), f'sloboda-logo-stamp-round-{name}.png')

    # For the site: one big press, ink only.
    SITE.mkdir(exist_ok=True)
    ys, xs = np.nonzero(whole > 0.5)
    pad = 40
    box = (max(0, xs.min() - pad), max(0, ys.min() - pad), min(shape[1], xs.max() + pad), min(shape[0], ys.max() + pad))
    for name in ('stamp',):
        a = Image.fromarray((np.clip(stamp(whole), 0, 1) * 255).astype(np.uint8)).crop(box)
        a = a.resize((PRESS_WIDTH, round(a.height * PRESS_WIDTH / a.width)), Image.LANCZOS)
        rgba = Image.new('RGBA', a.size, (0, 0, 0, 0))
        rgba.putalpha(a)
        rgba.save(SITE / f'{name}.webp', quality=88)
        print(f'wrote stamp/{name}.webp', a.size)

    # See-through: black ink only, for laying over anything.
    alpha = (np.clip(one, 0, 1) * 255).astype(np.uint8)
    rgba = np.zeros((*shape, 4), dtype=np.uint8)
    rgba[..., :3] = INKS['black']
    rgba[..., 3] = alpha
    Image.fromarray(rgba).save(OUT / 'sloboda-logo-stamp-black-transparent.png')
    print('wrote sloboda-logo-stamp-black-transparent.png')


main()
