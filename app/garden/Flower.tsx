import type { FlowerSpec } from './flower';
import { centerShapes, flowerView, petalShapes, stemShapes } from './flower-geometry';

/**
 * One flower as plain SVG, about a dozen paths. No hooks, so it renders on the server and in
 * client components. `PaperFlower` shows this first and then paints the paper version over it.
 */
export default function Flower({ spec, className, title }: { spec: FlowerSpec; className?: string; title?: string }) {
  const v = flowerView(spec);
  return (
    <svg className={className} viewBox={`${v.x} ${v.y} ${v.w} ${v.h}`} role={title ? 'img' : undefined} aria-label={title} aria-hidden={title ? undefined : true}>
      {[...stemShapes(spec), ...petalShapes(spec), ...centerShapes(spec)].map((s, i) =>
        s.stroke ? <path key={i} d={s.d} fill="none" stroke={s.stroke} strokeWidth={s.width} strokeLinecap="round" /> : <path key={i} d={s.d} fill={s.fill} />
      )}
    </svg>
  );
}
