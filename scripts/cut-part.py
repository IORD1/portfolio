"""Cut a generated paper part (white paper on a solid green background) out for the garden.

  python3 -I scripts/cut-part.py garden-parts/raw/petal-round.png public/garden/petal-round.webp [height] [contrast]

(contrast > 1 deepens the fold shading of a part that came out too flat; default 1.)

Keys out the green, keeps only the main object (drops watermarks and specks), removes green spill,
turns the paper into neutral grey with its highlights at white (so a colour multiplied over it
comes out at full strength), crops to the object and saves a WebP with transparency.
"""
import sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

src, dst = sys.argv[1], sys.argv[2]
height = int(sys.argv[3]) if len(sys.argv) > 3 else 512
contrast = float(sys.argv[4]) if len(sys.argv) > 4 else 1.0

rgb = np.asarray(Image.open(src).convert('RGB')).astype(np.float32)
r, g, b = rgb[..., 0], rgb[..., 1], rgb[..., 2]
greenness = g - np.maximum(r, b)  # ~0 on white/grey paper, large on the background
alpha = np.clip((70 - greenness) / 50, 0, 1)

# Keep the object connected to the middle of the mask; everything else (watermark, specks) goes.
solid = Image.fromarray((alpha > 0.5).astype(np.uint8) * 255).copy()  # copy: fromarray images are read-only
ys, xs = np.nonzero(alpha > 0.5)
seed = (int(np.median(xs)), int(np.median(ys)))
ImageDraw.floodfill(solid, seed, 128)
keep = np.asarray(Image.fromarray((np.asarray(solid) == 128).astype(np.uint8) * 255).filter(ImageFilter.MaxFilter(9))) > 0
alpha = alpha * keep
# Pull the edge in a little: the outermost pixels are paper mixed with background and would show as a light rim once tinted.
alpha = np.asarray(Image.fromarray((alpha * 255).astype(np.uint8)).filter(ImageFilter.MinFilter(5))).astype(np.float32) / 255

# Neutral paper: drop the green spill at the edges, then luminance with highlights pushed to white.
g = np.minimum(g, np.maximum(r, b))
lum = 0.299 * r + 0.587 * g + 0.114 * b
white = np.percentile(lum[alpha > 0.95], 97)
lum = np.clip(lum / white, 0, 1) ** contrast * 255

ys, xs = np.nonzero(alpha > 0.02)
box = (xs.min(), ys.min(), xs.max() + 1, ys.max() + 1)
out = Image.merge('LA', (Image.fromarray(lum.astype(np.uint8)), Image.fromarray((alpha * 255).astype(np.uint8)))).crop(box).convert('RGBA')
out = out.resize((round(out.width * height / out.height), height), Image.LANCZOS)
out.save(dst, 'WEBP', quality=92, method=6)
print(f'{dst}: {out.width}x{out.height}, paper white at {white:.0f}/255')
