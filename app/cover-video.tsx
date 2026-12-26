'use client';

import { useEffect, useRef } from 'react';
import { useReducedMotion } from './use-motion';

/** How long a clip rests on its last frame before it plays again. */
const REST_MS = 8000;

/**
 * A short recording as a project's homepage tile (`kind: 'video'` in app/projects/figures.ts).
 *
 * The still shows first. Once the tile is half on screen (and the page-load gate has gone) the
 * clip loads and plays, rests on its last frame for `REST_MS`, then plays again; off screen it
 * pauses. Visitors who asked for less motion keep the still: the clip is never loaded for them.
 */
export default function CoverVideo({ src, still, w, h }: { src: string; still: string; w: number; h: number }) {
  const video = useRef<HTMLVideoElement>(null);
  const reduced = useReducedMotion();

  useEffect(() => {
    const v = video.current;
    if (!v) return;
    if (reduced) {
      // The setting changed while the clip was playing: back to the still.
      if (v.currentTime > 0) v.load();
      return;
    }
    let onScreen = false;
    let rest: number | undefined;
    // play() on a clip that has ended starts it from the beginning.
    const play = () => {
      v.muted = true;
      v.play().catch(() => {});
    };
    const onEnded = () => {
      rest = window.setTimeout(() => {
        rest = undefined;
        if (onScreen) play();
      }, REST_MS);
    };
    // The page-load gate (app/loading-screen.tsx) covers the tile at first: the clip waits for it to go,
    // so its first run is seen.
    const gate = document.querySelector('.loader');
    let covered = !!gate?.parentNode;
    const gone = new MutationObserver(() => {
      if (gate?.isConnected) return;
      gone.disconnect();
      covered = false;
      if (onScreen && rest === undefined) play();
    });
    if (gate?.parentNode) gone.observe(gate.parentNode, { childList: true });
    const io = new IntersectionObserver(
      ([e]) => {
        onScreen = e.intersectionRatio >= 0.5;
        if (!onScreen) v.pause();
        else if (!covered && rest === undefined) play();
      },
      { threshold: [0, 0.5] }
    );
    v.addEventListener('ended', onEnded);
    io.observe(v);
    return () => {
      gone.disconnect();
      io.disconnect();
      v.removeEventListener('ended', onEnded);
      window.clearTimeout(rest);
    };
  }, [reduced]);

  return <video ref={video} src={src} poster={still} width={w} height={h} muted playsInline preload="none" />;
}
