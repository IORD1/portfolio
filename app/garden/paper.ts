import { CENTER_COLORS, CENTER_STYLES, PETAL_SHAPES, shade, type FlowerSpec } from './flower';
import { LEAF_ASPECT, STEM_COLOR, STEM_WIDTH, centerShapes, flowerView, leafPlacements, petalRings, stemAt, type Shape } from './flower-geometry';

/**
 * Canvas renderer: the same flower as `Flower.tsx`, but each petal is a photo of a folded
 * white paper petal (PETAL_SHAPES[].src in public/garden, cut out by scripts/cut-part.py), multiplied with
 * the petal colour so the folds and paper grain survive in any colour.
 *
 * A flower is painted once into its canvas and then just sits there as a bitmap, so a full
 * garden costs nothing per frame.
 */

const STEM_SRC = '/garden/stem.webp'; // a straight folded paper strip, running the full height of the image
const LEAF_SRC = '/garden/leaf.webp'; // a creased paper leaf, base at the bottom centre, tip at the top
const LEAF_COLOR = shade(STEM_COLOR, 0.1);

const images = new Map<string, Promise<HTMLImageElement>>();
const tints = new Map<string, HTMLCanvasElement>(); // by image + colour
const halos = new Map<string, HTMLCanvasElement>(); // by image
const HALO_PAD = 0.12; // the halo sprite is this much larger than the petal on every side

function load(src: string) {
  let image = images.get(src);
  if (!image) {
    image = new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => {
        images.delete(src);
        reject(new Error(`could not load ${src}`));
      };
      img.src = src;
    });
    images.set(src, image);
  }
  return image;
}

function sprite(w: number, h: number) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')!] as const;
}

/** The white paper petal multiplied by a colour (cached per colour). */
function tinted(img: HTMLImageElement, hex: string) {
  const key = `${img.src}|${hex}`;
  let c = tints.get(key);
  if (!c) {
    const [canvas, ctx] = sprite(img.width, img.height);
    ctx.drawImage(img, 0, 0);
    ctx.globalCompositeOperation = 'multiply';
    ctx.fillStyle = hex;
    ctx.fillRect(0, 0, img.width, img.height);
    ctx.globalCompositeOperation = 'destination-in'; // multiply painted the transparent area too: cut back to the petal
    ctx.drawImage(img, 0, 0);
    tints.set(key, (c = canvas));
  }
  return c;
}

/** A soft dark silhouette of the petal, drawn under each petal as its contact shadow (blurred once, here). */
function haloSprite(img: HTMLImageElement) {
  let halo = halos.get(img.src);
  if (!halo) {
    const px = Math.round(img.width * HALO_PAD);
    const py = Math.round(img.height * HALO_PAD);
    const [canvas, ctx] = sprite(img.width + px * 2, img.height + py * 2);
    // Draw the petal far off-canvas and keep only its blurred shadow.
    ctx.shadowColor = '#000';
    ctx.shadowBlur = img.width * 0.07;
    ctx.shadowOffsetX = canvas.width * 2;
    ctx.drawImage(img, px - canvas.width * 2, py);
    halos.set(img.src, (halo = canvas));
  }
  return halo;
}

function drawShapes(ctx: CanvasRenderingContext2D, shapes: Shape[]) {
  ctx.lineCap = 'round';
  for (const s of shapes) {
    const path = new Path2D(s.d);
    if (s.stroke) {
      ctx.strokeStyle = s.stroke;
      ctx.lineWidth = s.width ?? 1;
      ctx.stroke(path);
    } else if (s.fill) {
      ctx.fillStyle = s.fill;
      ctx.fill(path);
    }
  }
}

/**
 * The stem: the straight paper strip drawn in short slices along the stem's curve. A longer stem
 * uses more of the strip's length (stretched a little: it is uniform along its length, so that doesn't show).
 */
function drawStem(ctx: CanvasRenderingContext2D, strip: HTMLCanvasElement, spec: FlowerSpec) {
  const slices = Math.max(8, Math.round(spec.stem / 4));
  const w = STEM_WIDTH * 1.5; // the strip shows its fold, so it can be a little wider than the drawn line
  const used = strip.height * Math.min(1, 0.4 + spec.stem / 250);
  for (let i = 0; i < slices; i++) {
    const [x, y, angle] = stemAt(spec, (i + 0.5) / slices);
    const len = spec.stem / slices / Math.cos(angle); // a slice covers an equal share of the height, so it is longer where the stem leans
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    // Each slice overlaps the next slightly so no gaps open on the outside of the bend.
    ctx.drawImage(strip, 0, (i / slices) * used, strip.width, used / slices, -w / 2, -len / 2 - 0.15, w, len + 0.3);
    ctx.restore();
  }
}

/** Paint `spec` into `canvas`, `pixels` wide (the canvas is resized to fit the flower's box). */
export async function paintFlower(canvas: HTMLCanvasElement, spec: FlowerSpec, pixels: number) {
  const centerSrc = CENTER_STYLES[spec.centerStyle]?.src;
  const [img, stemImg, leafImg, centerImg] = await Promise.all([
    load((PETAL_SHAPES[spec.petalShape] ?? PETAL_SHAPES[0]).src),
    load(STEM_SRC),
    load(LEAF_SRC),
    centerSrc ? load(centerSrc) : null,
  ]);
  const v = flowerView(spec);
  const scale = pixels / v.w;
  canvas.width = Math.round(pixels);
  canvas.height = Math.round(v.h * scale);
  const ctx = canvas.getContext('2d')!;
  ctx.setTransform(scale, 0, 0, scale, -v.x * scale, -v.y * scale);

  drawStem(ctx, tinted(stemImg, STEM_COLOR), spec);
  // Leaves: each a paper leaf with its base on the stem, its shadow falling on the stem (and any leaf under it).
  const leaf = tinted(leafImg, LEAF_COLOR);
  const leafShadow = haloSprite(leafImg);
  const lw = spec.leafSize * LEAF_ASPECT * 1.12; // the photo is a little fuller than the drawn leaf
  const ll = spec.leafSize;
  for (const [x, y, angle] of leafPlacements(spec)) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.globalCompositeOperation = 'source-atop';
    ctx.globalAlpha = 0.34;
    ctx.drawImage(leafShadow, (-lw / 2) * (1 + HALO_PAD * 2), -ll * (1 + HALO_PAD), lw * (1 + HALO_PAD * 2), ll * (1 + HALO_PAD * 2));
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
    ctx.drawImage(leaf, -lw / 2, -ll, lw, ll);
    ctx.restore();
  }

  const shadow = haloSprite(img);
  for (const ring of petalRings(spec)) {
    const petal = tinted(img, ring.color);
    const w = ring.width;
    const len = ring.length;
    const one = (i: number) => {
      ctx.rotate(ring.offset + (i / ring.count) * Math.PI * 2);
      // The shadow only darkens what is already painted (petals underneath, the stem): none of it lands on the page.
      ctx.globalCompositeOperation = 'source-atop';
      ctx.globalAlpha = 0.34;
      ctx.drawImage(shadow, (-w / 2) * (1 + HALO_PAD * 2), -len * (1 + HALO_PAD), w * (1 + HALO_PAD * 2), len * (1 + HALO_PAD * 2));
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;
      ctx.drawImage(petal, -w / 2, -len, w, len);
    };
    for (let i = 0; i < ring.count; i++) {
      ctx.save();
      one(i);
      ctx.restore();
    }
    // Close the ring: the first petal should sit over the last one, as every other petal sits over the one before it.
    ctx.save();
    ctx.rotate(ring.offset);
    ctx.beginPath();
    ctx.rect(-w, -len * 1.2, w, len * 1.4);
    ctx.clip();
    ctx.rotate(-ring.offset);
    one(0);
    ctx.restore();
  }

  if (centerImg) {
    // A paper centre: its shadow on the petals first, then the photo in the centre colour. The photo's ragged rim reaches a little past the nominal radius.
    const d = spec.centerSize * 2 * 1.18;
    const pad = d * HALO_PAD;
    ctx.globalCompositeOperation = 'source-atop';
    ctx.globalAlpha = 0.4;
    ctx.drawImage(haloSprite(centerImg), -d / 2 - pad, -d / 2 - pad, d + pad * 2, d + pad * 2);
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
    ctx.drawImage(tinted(centerImg, CENTER_COLORS[spec.centerColor]?.hex ?? CENTER_COLORS[0].hex), -d / 2, -d / 2, d, d);
  } else {
    drawShapes(ctx, centerShapes(spec));
  }
}
