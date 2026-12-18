"""Hero glow frames for the ScholarSky overview (public/images/scholarsky/sky/sky-glow-YYYY.webp).

Each frame is the plain sky frame (sky-YYYY.webp, drawn from map.json: brighter = more papers that year) plus a
soft white glow around every star. The glow strength rises with the year (0.2 in 2000 to 0.9 in 2025), so the
sky visibly lights up as the year slider plays. Brightest stars glow most because the glow is a blur of the
stars themselves; a soft tone curve keeps dense areas from burning out. Stays monochrome.

    python3 scripts/scholarsky-sky-glow.py
"""
from pathlib import Path
import numpy as np
from PIL import Image, ImageFilter

SKY = Path(__file__).resolve().parent.parent / 'public/images/scholarsky/sky'
YEARS = [2000, 2005, 2010, 2015, 2020, 2025]
BG = 10.0

for i, y in enumerate(YEARS):
    a = np.asarray(Image.open(SKY / f'sky-{y}.webp').convert('L')).astype(np.float32)
    star = np.clip(a - BG, 0, None)
    k = 0.2 + 0.7 * i / (len(YEARS) - 1)
    s = Image.fromarray(star.astype(np.uint8))
    near = np.asarray(s.filter(ImageFilter.GaussianBlur(3))).astype(np.float32)
    wide = np.asarray(s.filter(ImageFilter.GaussianBlur(10))).astype(np.float32)
    out = BG + 245 * (1 - np.exp(-(star + k * (1.8 * near + 0.9 * wide)) / 200))
    Image.fromarray(np.clip(out, 0, 255).astype(np.uint8)).convert('RGB').save(SKY / f'sky-glow-{y}.webp', quality=90, method=6)
    print(y, round(k, 2))
