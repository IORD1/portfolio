// Dot-matrix glyphs (Nothing OS style): every stroke is a row of evenly spaced dots.
// Plain SVG, usable from server and client components.
const R = 1.25; // dot radius on the 24-unit grid
const STEP = 3.2; // dot pitch
const D = STEP / Math.SQRT2; // pitch along a 45-degree diagonal

function Dots({ points }: { points: [number, number][] }) {
  return (
    <>
      {points.map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r={R} />
      ))}
    </>
  );
}

const ARROW: [number, number][] = [
  // shaft, tip at x = 20
  ...[0, 1, 2, 3, 4, 5].map((i): [number, number] => [20 - i * STEP, 12]),
  // head
  [20 - D, 12 - D],
  [20 - 2 * D, 12 - 2 * D],
  [20 - D, 12 + D],
  [20 - 2 * D, 12 + 2 * D],
];
const CROSS: [number, number][] = [-2, -1, 0, 1, 2].flatMap((i): [number, number][] => [
  [12 + i * D, 12 + i * D],
  [12 + i * D, 12 - i * D],
]);

export function DotArrow({ dir = 'right' }: { dir?: 'left' | 'right' }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
      style={dir === 'left' ? { transform: 'scaleX(-1)' } : undefined}
    >
      <Dots points={ARROW} />
    </svg>
  );
}

export function DotCross() {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <Dots points={CROSS} />
    </svg>
  );
}
