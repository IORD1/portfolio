'use client';

import { useEffect, useRef, useState, type CSSProperties } from 'react';
import Flower from './Flower';
import type { FlowerSpec } from './flower';
import { flowerView } from './flower-geometry';
import { paintFlower } from './paper';

/**
 * A flower with paper-photo petals. Shows the plain SVG flower straight away, then paints the
 * paper version into a canvas over it the first time it comes near the viewport (and again
 * whenever the spec changes). If the paper parts fail to load, the SVG simply stays.
 */
export default function PaperFlower({ spec, className, title }: { spec: FlowerSpec; className?: string; title?: string }) {
  const box = useRef<HTMLSpanElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [near, setNear] = useState(false);
  const [painted, setPainted] = useState(false);

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setNear(true);
          io.disconnect();
        }
      },
      { rootMargin: '400px' }
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    const c = canvas.current;
    if (!near || !c) return;
    let live = true;
    const pixels = (c.clientWidth || 100) * Math.min(window.devicePixelRatio || 1, 2);
    paintFlower(c, spec, pixels).then(
      () => live && setPainted(true),
      () => {}
    );
    return () => {
      live = false;
    };
  }, [near, spec]);

  const v = flowerView(spec);
  return (
    <span ref={box} className={`paper-flower${painted ? ' painted' : ''}${className ? ` ${className}` : ''}`} style={{ '--aspect': v.h / v.w } as CSSProperties}>
      <Flower spec={spec} title={title} />
      <canvas ref={canvas} aria-hidden="true" />
    </span>
  );
}
