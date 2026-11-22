/**
 * The garden's paper flowers: a flower is a handful of numbers (`FlowerSpec`), drawn as plain
 * SVG paths by `Flower.tsx` (no filters, no blur: a garden of hundreds has to stay cheap).
 * Every field is a number with a range in `RANGES`, so a spec coming from anywhere (the
 * builder, storage, a request body) is made safe by `sanitizeSpec`.
 */
export type FlowerSpec = {
  petals: number; // petals per layer
  layers: number; // rings of petals, outer to inner
  petalLength: number;
  petalWidth: number;
  petalShape: number; // index into PETAL_SHAPES
  centerSize: number;
  centerStyle: number; // index into CENTER_STYLES
  color: number; // index into PETAL_COLORS
  centerColor: number; // index into CENTER_COLORS
  stem: number; // stem length
  bend: number; // how far the stem bows sideways (negative = left)
  leaves: number;
  leafSize: number;
  leafShape: number; // index into LEAF_SHAPES
};

export type SpecKey = keyof FlowerSpec;

export const PETAL_COLORS = [
  { name: 'Pink', hex: '#ea7fa3' },
  { name: 'Coral', hex: '#f0875a' },
  { name: 'Yellow', hex: '#f3c22f' },
  { name: 'Teal', hex: '#56bda6' },
  { name: 'Blue', hex: '#5d9fe3' },
  { name: 'Lavender', hex: '#9d8bdb' },
  { name: 'Red', hex: '#dc5650' },
  { name: 'Cream', hex: '#efe6d0' },
];

export const CENTER_COLORS = [
  { name: 'Yellow', hex: '#f5c63c' },
  { name: 'Orange', hex: '#ee8f3b' },
  { name: 'Brown', hex: '#3a2c26' },
  { name: 'Cream', hex: '#f4ecd6' },
];

/** Centre types. With `src` (a white paper photo in public/garden) the paper renderer uses the photo; without, it draws the centre as the SVG does. */
export const CENTER_STYLES: { name: string; src?: string }[] = [
  { name: 'Fringe', src: '/garden/center-fringe.webp' },
  { name: 'Seeds', src: '/garden/center-seeds.webp' },
  { name: 'Rolled', src: '/garden/center-rolled.webp' },
];

/** Petal types: `src` is the white paper petal photo (paper renderer), `tip` how pointed the drawn stand-in is (0 round .. 1 sharp), `width` how wide this type is drawn relative to the petal width setting. */
export const PETAL_SHAPES = [
  { name: 'Round', src: '/garden/petal-round.webp', tip: 0.15, width: 1 },
  { name: 'Pointed', src: '/garden/petal-pointed.webp', tip: 0.95, width: 1 },
  { name: 'Narrow', src: '/garden/petal-narrow.webp', tip: 0.4, width: 0.5 },
  { name: 'Heart', src: '/garden/petal-heart.webp', tip: 0.05, width: 1.05 },
  { name: 'Fan', src: '/garden/petal-fan.webp', tip: 0, width: 1.15 },
];

/** Leaf types: `src` is the white paper leaf photo (base at the bottom centre, tip at the top), `aspect` its width / length. */
export const LEAF_SHAPES = [
  { name: 'Classic', src: '/garden/leaf.webp', aspect: 0.54 },
  { name: 'Serrated', src: '/garden/leaf-serrated.webp', aspect: 0.51 },
  { name: 'Round', src: '/garden/leaf-round.webp', aspect: 0.8 },
  { name: 'Blade', src: '/garden/leaf-blade.webp', aspect: 0.3 },
];

export const RANGES: Record<SpecKey, { min: number; max: number }> = {
  petals: { min: 5, max: 16 },
  layers: { min: 1, max: 3 },
  petalLength: { min: 22, max: 44 },
  petalWidth: { min: 10, max: 30 },
  petalShape: { min: 0, max: PETAL_SHAPES.length - 1 },
  centerSize: { min: 5, max: 18 },
  centerStyle: { min: 0, max: CENTER_STYLES.length - 1 },
  color: { min: 0, max: PETAL_COLORS.length - 1 },
  centerColor: { min: 0, max: CENTER_COLORS.length - 1 },
  stem: { min: 40, max: 150 },
  bend: { min: -24, max: 24 },
  leaves: { min: 0, max: 4 },
  leafSize: { min: 12, max: 30 },
  leafShape: { min: 0, max: LEAF_SHAPES.length - 1 },
};

export const DEFAULT_SPEC: FlowerSpec = {
  petals: 9,
  layers: 2,
  petalLength: 36,
  petalWidth: 22,
  petalShape: 0,
  centerSize: 11,
  centerStyle: 0,
  color: 0,
  centerColor: 0,
  stem: 100,
  bend: 8,
  leaves: 2,
  leafSize: 22,
  leafShape: 0,
};

/** Clamp every field into its range (whole numbers); anything missing or not a number gets the default. */
export function sanitizeSpec(input: unknown): FlowerSpec {
  const src = (input && typeof input === 'object' ? input : {}) as Record<string, unknown>;
  const out = { ...DEFAULT_SPEC };
  (Object.keys(RANGES) as SpecKey[]).forEach((k) => {
    const v = src[k];
    if (typeof v !== 'number' || !Number.isFinite(v)) return;
    out[k] = Math.min(RANGES[k].max, Math.max(RANGES[k].min, Math.round(v)));
  });
  return out;
}

export function randomSpec(rand: () => number = Math.random): FlowerSpec {
  const pick = (k: SpecKey, lo = RANGES[k].min, hi = RANGES[k].max) => Math.round(lo + rand() * (hi - lo));
  return {
    petals: pick('petals', 6, 14),
    layers: pick('layers'),
    petalLength: pick('petalLength', 28, 44),
    petalWidth: pick('petalWidth', 14, 28),
    petalShape: pick('petalShape'),
    centerSize: pick('centerSize', 7, 15),
    centerStyle: pick('centerStyle'),
    color: pick('color'),
    centerColor: pick('centerColor'),
    stem: pick('stem', 70, 140),
    bend: pick('bend', -16, 16),
    leaves: pick('leaves', 1, 3),
    leafSize: pick('leafSize', 16, 28),
    leafShape: pick('leafShape'),
  };
}

/** Mix a #rrggbb colour toward white (amount > 0) or black (amount < 0); amount in -1..1. */
export function shade(hex: string, amount: number): string {
  const n = parseInt(hex.slice(1), 16);
  const target = amount > 0 ? 255 : 0;
  const a = Math.abs(amount);
  const ch = (v: number) => Math.round(v + (target - v) * a);
  const r = ch((n >> 16) & 255);
  const g = ch((n >> 8) & 255);
  const b = ch(n & 255);
  return `#${((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1)}`;
}
