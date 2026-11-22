import { CENTER_COLORS, LEAF_SHAPES, PETAL_COLORS, PETAL_SHAPES, shade, type FlowerSpec } from './flower';

/**
 * Where everything in a flower goes, shared by the two renderers: `Flower.tsx` (plain SVG,
 * instant, works without JavaScript) and `paper.ts` (canvas, petals from paper photos).
 *
 * Coordinates: the head is centred on (0,0); the stem runs down to (0, spec.stem).
 */

const HEAD = 54; // head radius the view leaves room for (largest petal + margin)
const STEM = '#5c9c62';

export type Shape = { d: string; fill?: string; stroke?: string; width?: number };
export type Ring = { count: number; length: number; width: number; offset: number; color: string };

const f = (n: number) => (Math.round(n * 10) / 10).toString();

/** The box a flower is drawn in: x, y, width, height. */
export function flowerView(spec: FlowerSpec) {
  return { x: -HEAD, y: -HEAD, w: HEAD * 2, h: HEAD + spec.stem + 2 };
}

/** Half of a petal/leaf pointing up from (0,0): base -> widest point -> tip, closed down the fold. side = -1 left, 1 right. */
function halfPetal(len: number, width: number, tip: number, side: number): [number, number][] {
  const w = (width / 2) * side;
  const round = 1 - tip;
  return [
    [0, 0],
    [w * 0.4, -len * 0.1],
    [w, -len * 0.3],
    [w, -len * 0.55],
    [w, -len * (0.75 + 0.1 * round)],
    [w * (0.16 + 0.48 * round), -len * (0.94 + 0.06 * round)],
    [0, -len],
  ];
}

/** Path for one half-petal, rotated by `angle` (radians) about the origin, then moved to (ox, oy). */
function place(pts: [number, number][], angle: number, ox = 0, oy = 0): string {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  const p = pts.map(([x, y]) => `${f(ox + x * c - y * s)} ${f(oy + x * s + y * c)}`);
  return `M${p[0]}C${p[1]} ${p[2]} ${p[3]}C${p[4]} ${p[5]} ${p[6]}Z`;
}

const circle = (r: number, cx = 0, cy = 0) => `M${f(cx - r)} ${f(cy)}a${f(r)} ${f(r)} 0 1 0 ${f(r * 2)} 0a${f(r)} ${f(r)} 0 1 0 ${f(-r * 2)} 0`;

function spokes(count: number, r0: number, r1: number, offset: number) {
  let d = '';
  for (let i = 0; i < count; i++) {
    const a = offset + (i / count) * Math.PI * 2;
    d += `M${f(Math.cos(a) * r0)} ${f(Math.sin(a) * r0)}L${f(Math.cos(a) * r1)} ${f(Math.sin(a) * r1)}`;
  }
  return d;
}

/** Rings of petals, outer first: each inner ring is shorter, lighter and turned half a petal. */
export function petalRings(spec: FlowerSpec): Ring[] {
  const hex = PETAL_COLORS[spec.color]?.hex ?? PETAL_COLORS[0].hex;
  const rings: Ring[] = [];
  for (let i = 0; i < spec.layers; i++) {
    rings.push({
      count: spec.petals,
      length: spec.petalLength * (1 - i * 0.24),
      width: spec.petalWidth * (PETAL_SHAPES[spec.petalShape] ?? PETAL_SHAPES[0]).width * (1 - i * 0.14),
      offset: (i * Math.PI) / spec.petals,
      color: shade(hex, i * 0.2 - 0.06),
    });
  }
  return rings;
}

/** Drawn petals (SVG renderer): each petal is a lighter and a darker half either side of a fold; one path per shade per ring. */
export function petalShapes(spec: FlowerSpec): Shape[] {
  const tip = (PETAL_SHAPES[spec.petalShape] ?? PETAL_SHAPES[0]).tip;
  return petalRings(spec).flatMap((ring) => {
    const left = halfPetal(ring.length, ring.width, tip, -1);
    const right = halfPetal(ring.length, ring.width, tip, 1);
    let l = '';
    let r = '';
    for (let i = 0; i < ring.count; i++) {
      const a = ring.offset + (i / ring.count) * Math.PI * 2;
      l += place(left, a);
      r += place(right, a);
    }
    return [
      { d: l, fill: shade(ring.color, 0.16) },
      { d: r, fill: shade(ring.color, -0.1) },
    ];
  });
}

export const STEM_COLOR = STEM;
export const STEM_WIDTH = 2.6;

/** The stem's centre line: a quadratic from the head (t = 0) to the ground (t = 1), bowed sideways by `bend`. Returns x, y and the direction of travel (radians, 0 = straight down). */
export function stemAt(spec: FlowerSpec, t: number): [number, number, number] {
  const cx = spec.bend * 2;
  return [2 * (1 - t) * t * cx, t * spec.stem, -Math.atan2(2 * cx * (1 - 2 * t), spec.stem)];
}

/** Where each leaf joins the stem: [x, y, angle], the leaf pointing up from there before it is turned by `angle`. Leaves alternate sides. */
export function leafPlacements(spec: FlowerSpec): [number, number, number][] {
  const cx = spec.bend * 2;
  const out: [number, number, number][] = [];
  for (let i = 0; i < spec.leaves; i++) {
    const t = spec.leaves === 1 ? 0.62 : 0.42 + (i / (spec.leaves - 1)) * 0.42;
    out.push([2 * (1 - t) * t * cx, t * spec.stem, (i % 2 === 0 ? 1 : -1) * 1.05]);
  }
  return out;
}

/** The leaf type's width / length. */
export const leafAspect = (spec: FlowerSpec) => (LEAF_SHAPES[spec.leafShape] ?? LEAF_SHAPES[0]).aspect;

export function leafShapes(spec: FlowerSpec): Shape[] {
  let leafL = '';
  let leafR = '';
  const width = spec.leafSize * leafAspect(spec) * 0.9; // the drawn stand-in is a little slimmer than the photo
  for (const [x, y, angle] of leafPlacements(spec)) {
    leafL += place(halfPetal(spec.leafSize, width, 0.85, -1), angle, x, y);
    leafR += place(halfPetal(spec.leafSize, width, 0.85, 1), angle, x, y);
  }
  return leafL ? [{ d: leafL, fill: shade(STEM, 0.2) }, { d: leafR, fill: shade(STEM, -0.12) }] : [];
}

/** Drawn stem and leaves (SVG renderer). */
export function stemShapes(spec: FlowerSpec): Shape[] {
  return [{ d: `M0 0Q${f(spec.bend * 2)} ${f(spec.stem / 2)} 0 ${f(spec.stem)}`, stroke: STEM, width: STEM_WIDTH }, ...leafShapes(spec)];
}

export function centerShapes(spec: FlowerSpec): Shape[] {
  const hex = CENTER_COLORS[spec.centerColor]?.hex ?? CENTER_COLORS[0].hex;
  const r = spec.centerSize;
  const dark = shade(hex, -0.22);
  const light = shade(hex, 0.3);
  if (spec.centerStyle === 0) {
    // Fringe: two rings of cut paper strips around a small core
    return [
      { d: circle(r * 0.8), fill: dark },
      { d: spokes(22, r * 0.45, r, 0), stroke: hex, width: r * 0.2 },
      { d: spokes(14, r * 0.15, r * 0.62, 0.2), stroke: light, width: r * 0.2 },
    ];
  }
  if (spec.centerStyle === 1) {
    // Seeds: a flat disc with rings of dots
    let dots = '';
    [
      { n: 10, rad: r * 0.66 },
      { n: 5, rad: r * 0.32 },
    ].forEach(({ n, rad }) => {
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2;
        dots += circle(r * 0.11, Math.cos(a) * rad, Math.sin(a) * rad);
      }
    });
    return [
      { d: circle(r), fill: dark },
      { d: circle(r * 0.88), fill: hex },
      { d: dots, fill: dark },
    ];
  }
  // Button: stacked paper discs
  return [
    { d: circle(r), fill: dark },
    { d: circle(r * 0.72), fill: hex },
    { d: circle(r * 0.36), fill: light },
  ];
}
