'use client';

import Image from 'next/image';
import { useEffect, useRef, useState } from 'react';
import type { Figure } from './projects/figures';
import { useReducedMotion } from './use-motion';

/**
 * An anatomy figure printed on a flat colour: the light recording multiplied onto `fig.ground`,
 * so its white card takes the colour and the drawing stays as ink.
 *
 * The still poster shows first. Once the tile is half on screen its recording loads and loops;
 * off screen it pauses, so only the tiles in view decode. With `replay` a click starts it again.
 */
export default function FigureTile({
  fig,
  sizes,
  replay = false,
  label,
}: {
  fig: Figure;
  sizes: string;
  replay?: boolean;
  /** Accessible name of the replay button. */
  label?: string;
}) {
  const host = useRef<HTMLSpanElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const still = useReducedMotion();
  // Whether the tile has been on screen (the video is mounted from then on).
  const [reached, setReached] = useState(false);
  // The recording that has started playing, so the poster is covered only once there are frames.
  const [rolling, setRolling] = useState<string | null>(null);

  useEffect(() => {
    const el = host.current;
    if (!el || still) return;
    const io = new IntersectionObserver(
      ([e]) => {
        const on = e.intersectionRatio >= 0.5;
        if (on) setReached(true);
        const v = video.current;
        if (!v) return;
        if (on) v.play().catch(() => {});
        else v.pause();
      },
      { threshold: [0, 0.5] }
    );
    io.observe(el);
    return () => io.disconnect();
  }, [still]);

  const again = () => {
    setReached(true);
    const v = video.current;
    if (!v) return;
    v.currentTime = 0;
    v.play().catch(() => {});
  };

  const ink = (
    <span className="figure-ink">
      <Image src={`/projects/${fig.base}-light.png`} alt="" width={fig.w} height={fig.h} sizes={sizes} />
      {reached && (!still || replay) && (
        <video
          key={fig.base}
          ref={video}
          src={`/projects/${fig.base}-light.mp4`}
          muted
          playsInline
          autoPlay
          loop={!still}
          data-on={rolling === fig.base ? '' : undefined}
          onPlaying={() => setRolling(fig.base)}
        />
      )}
    </span>
  );

  return (
    <span
      ref={host}
      className="figure"
      style={{ aspectRatio: `${fig.w} / ${fig.h}`, backgroundColor: fig.ground }}
    >
      {replay ? (
        <button type="button" className="figure-again" onClick={again} aria-label={label ?? 'Replay the figure'}>
          {ink}
        </button>
      ) : (
        ink
      )}
    </span>
  );
}
