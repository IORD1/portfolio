'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { DotArrow, DotCross } from './dot-icons';

type Screen = { src: string; alt: string };

const SLIDE_MS = 420; // keep in sync with --lb-slide in globals.css

export default function ScreensGallery({ screens }: { screens: Screen[] }) {
  // Lightbox view: open index, direction of the last step (+1 next, -1 prev) and the
  // image on its way out, kept for the length of the slide so both can animate.
  type View = { i: number | null; dir: 1 | -1; leaving: { screen: Screen; id: number } | null; seq: number };
  const [view, setView] = useState<View>({ i: null, dir: 1, leaving: null, seq: 0 });
  const { i: open, dir, leaving } = view;
  const count = screens.length;

  const openAt = (i: number) => setView((v) => ({ ...v, i, leaving: null }));
  const close = useCallback(() => setView((v) => ({ ...v, i: null, leaving: null })), []);
  const step = useCallback(
    (d: 1 | -1) =>
      setView((v) =>
        v.i === null
          ? v
          : {
              i: (v.i + d + count) % count,
              dir: d,
              leaving: { screen: screens[v.i], id: v.seq + 1 },
              seq: v.seq + 1,
            }
      ),
    [count, screens]
  );

  useEffect(() => {
    if (!leaving) return;
    const t = setTimeout(() => setView((v) => ({ ...v, leaving: null })), SLIDE_MS);
    return () => clearTimeout(t);
  }, [leaving]);

  useEffect(() => {
    if (open === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close();
      else if (e.key === 'ArrowRight') step(1);
      else if (e.key === 'ArrowLeft') step(-1);
    };
    window.addEventListener('keydown', onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    document.documentElement.setAttribute('data-lightbox', '');
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = prevOverflow;
      document.documentElement.removeAttribute('data-lightbox');
    };
  }, [open, close, step]);

  // Preload the neighbours so stepping is instant.
  useEffect(() => {
    if (open === null || count < 2) return;
    [(open + 1) % count, (open - 1 + count) % count].forEach((i) => {
      const img = new Image();
      img.src = screens[i].src;
    });
  }, [open, count, screens]);

  // Strip: a centred carousel. The card nearest the middle is "active"; clicking it opens
  // the lightbox, clicking a neighbour scrolls that one into the middle instead.
  const trackRef = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);
  const activeRef = useRef(0); // mirror for the resize handler, set from the scroll handler
  const cardCenter = (track: HTMLDivElement, card: HTMLElement) =>
    card.offsetLeft + card.offsetWidth / 2 - track.clientWidth / 2;
  const scrollToCard = useCallback((i: number, behavior: ScrollBehavior = 'smooth') => {
    const track = trackRef.current;
    const card = track?.children[i] as HTMLElement | undefined;
    if (!track || !card) return;
    track.scrollTo({ left: cardCenter(track, card), behavior });
  }, []);
  useEffect(() => {
    const track = trackRef.current;
    if (!track) return;
    const measure = () => {
      const mid = track.scrollLeft + track.clientWidth / 2;
      let best = 0;
      let bestDist = Infinity;
      Array.from(track.children).forEach((el, i) => {
        const c = el as HTMLElement;
        const d = Math.abs(c.offsetLeft + c.offsetWidth / 2 - mid);
        if (d < bestDist) {
          bestDist = d;
          best = i;
        }
      });
      activeRef.current = best;
      setActive(best);
      // Tell the arrows how wide the centred card is so they can sit on its edges.
      const activeCard = track.children[best] as HTMLElement | undefined;
      track.parentElement?.style.setProperty('--active-w', `${activeCard?.offsetWidth ?? 0}px`);
    };
    // Start with the first card in the middle (the padding makes that reachable).
    scrollToCard(0, 'instant');
    measure();
    track.addEventListener('scroll', measure, { passive: true });
    const ro = new ResizeObserver(() => {
      scrollToCard(activeRef.current, 'instant');
      measure();
    });
    ro.observe(track);
    return () => {
      track.removeEventListener('scroll', measure);
      ro.disconnect();
    };
  }, [scrollToCard]);

  const current = open === null ? null : screens[open];

  return (
    <>
      <div className="screens-track" ref={trackRef}>
        {screens.map((s, i) => (
          <button
            key={i}
            type="button"
            className="screen-card"
            data-active={i === active || undefined}
            onClick={() => (i === active ? openAt(i) : scrollToCard(i))}
            aria-label={i === active ? `Open screenshot ${i + 1} of ${count}` : `Show screenshot ${i + 1} of ${count}`}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={s.src} alt={s.alt} loading="lazy" />
          </button>
        ))}
      </div>
      {count > 1 && (
        <>
          <button type="button" className="dot-btn screens-arrow screens-prev" onClick={() => scrollToCard(active - 1)} disabled={active === 0} aria-label="Previous screenshot">
            <DotArrow dir="left" />
          </button>
          <button type="button" className="dot-btn screens-arrow screens-next" onClick={() => scrollToCard(active + 1)} disabled={active === count - 1} aria-label="Next screenshot">
            <DotArrow dir="right" />
          </button>
        </>
      )}

      {current &&
        createPortal(
          <div
            className="lightbox"
            role="dialog"
            aria-modal="true"
            aria-label={current.alt}
            onClick={close}
          >
            <button
              type="button"
              className="dot-btn lb-btn lb-close"
              onClick={close}
              aria-label="Close"
            >
              <DotCross />
            </button>

            {count > 1 && (
              <button
                type="button"
                className="dot-btn lb-btn lb-prev"
                onClick={(e) => {
                  e.stopPropagation();
                  step(-1);
                }}
                aria-label="Previous screenshot"
              >
                <DotArrow dir="left" />
              </button>
            )}

            <figure className="lb-figure" data-dir={dir} onClick={(e) => e.stopPropagation()}>
              {leaving && (
                // eslint-disable-next-line @next/next/no-img-element
                <img key={`out-${leaving.id}`} className="lb-img lb-img-out" src={leaving.screen.src} alt="" aria-hidden="true" />
              )}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img key={`in-${open}`} className={`lb-img${leaving ? ' lb-img-in' : ''}`} src={current.src} alt={current.alt} />
            </figure>

            {count > 1 && (
              <button
                type="button"
                className="dot-btn lb-btn lb-next"
                onClick={(e) => {
                  e.stopPropagation();
                  step(1);
                }}
                aria-label="Next screenshot"
              >
                <DotArrow dir="right" />
              </button>
            )}

            <div className="lb-counter" aria-hidden="true" data-dir={dir}>
              <span className="lb-counter-n" key={open!}>{String(open! + 1).padStart(2, '0')}</span>
              <span className="lb-counter-dots" />
              <span>{String(count).padStart(2, '0')}</span>
            </div>
          </div>,
          document.body
        )}
    </>
  );
}
