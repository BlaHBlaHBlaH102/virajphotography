"""Cut the patch of the opening photo that shows through the iris, at full resolution.

    python3 scripts/hero-detail.py IMG_8879.JPG 0.49 0.45 [sharpen]

The site's largest copies are 2200 px wide, too few for the pushed-in opening scene. The patch is
centered on the given point (fractions of the frame), sharpened a little, and fades out at its rim
so that it melts into the photo under it. DETAIL in src/components/Hero.tsx holds its half width.
"""
import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter, ImageOps

HALF = 0.15  # of the photo's width
source, x, y = sys.argv[1], float(sys.argv[2]), float(sys.argv[3])
amount = float(sys.argv[4]) if len(sys.argv) > 4 else 1  # less for a photo already sharpened in editing
out = Path(__file__).parent.parent / "public/photos/hero-detail.webp"

im = ImageOps.exif_transpose(Image.open(source)).convert("RGB")
half = round(HALF * im.width)
cx, cy = round(x * im.width), round(y * im.height)
box = (cx - half, cy - half, cx + half, cy + half)
patch = im.crop(box)  # anything past the frame comes out black, and is masked below
patch = patch.filter(ImageFilter.UnsharpMask(radius=5, percent=round(45 * amount), threshold=2)).filter(ImageFilter.UnsharpMask(radius=1.6, percent=round(110 * amount), threshold=2))

mask = Image.new("L", patch.size, 0)
rim = half * 0.14
ImageDraw.Draw(mask).ellipse((rim, rim, 2 * half - rim, 2 * half - rim), fill=255)
mask = mask.filter(ImageFilter.GaussianBlur(rim / 2.6))
inside = Image.new("L", patch.size, 0)
ImageDraw.Draw(inside).rectangle((-box[0], -box[1], im.width - box[0] - 1, im.height - box[1] - 1), fill=255)
patch.putalpha(Image.composite(mask, Image.new("L", patch.size, 0), inside))
patch.save(out, quality=80, method=6)
print(out, patch.size, f"{out.stat().st_size // 1024} KB")
