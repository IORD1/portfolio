'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useReducedMotion } from '../../use-motion';
import { DotArrow, DotCross } from './dot-icons';

/**
 * A picture, or with `video` a clip: `src` is then its still, shown until the clip plays.
 * With `loop` as well the clip is a silent animation that goes round and round, like a GIF.
 */
type Screen = { src: string; alt: string; video?: string; loop?: boolean };

const SLIDE_MS = 420; // keep in sync with --lb-slide in globals.css
const LOW_VOLUME = 0.2; // a clip that starts by itself is quiet
const ARRIVE_MS = 1500; // a clip started by a click on its way to the middle has this long to get there

/**
 * A clip in the strip (a launch video). The first time it is the centred card and on screen it plays
 * once, quietly. It stops when it leaves the middle and goes on when it is back. Once it has played to
 * its end, or the visitor opened it full size, it no longer starts by itself: the button on it plays it.
 *
 * Browsers refuse sound that nobody clicked for. A click on an arrow or on the card counts, so the clip
 * is started right in that click (`register`); reached any other way it may have to play silently, and
 * the button turns the sound on. Visitors who asked for less motion get the still and the button.
 */
function StripClip({
  screen,
  index,
  label,
  active,
  held,
  onPress,
  register,
}: {
  screen: Screen;
  index: number;
  label: string;
  active: boolean;
  held: boolean; // the full-size view is open
  onPress: (at: number) => void; // `at`: where the clip has got to, for the full-size view to go on from
  register: (index: number, start: (() => void) | null) => void;
}) {
  const cardRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const lessMotion = useReducedMotion();
  const [onScreen, setOnScreen] = useState(false);
  const [phase, setPhase] = useState<'still' | 'playing' | 'paused' | 'ended'>('still');
  const [muted, setMuted] = useState(false);
  const [spent, setSpent] = useState(false); // played through once, or taken over by the visitor
  const choice = useRef<boolean | null>(null); // the visitor's own choice of muted, once they made one
  const focused = active && onScreen && !held;
  const focusedRef = useRef(false);
  const selfStarting = !spent && !lessMotion;

  const play = useCallback(async () => {
    const v = videoRef.current;
    if (!v) return;
    v.volume = LOW_VOLUME;
    // Where a page cannot set the volume (iOS) the sound would come at full volume: only when asked for.
    v.muted = choice.current ?? v.volume > LOW_VOLUME + 0.01;
    try {
      await v.play();
    } catch (e) {
      if ((e as DOMException | undefined)?.name !== 'NotAllowedError' || v.muted) return;
      v.muted = true;
      v.play().catch(() => {});
    }
  }, []);

  useEffect(() => {
    const el = cardRef.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setOnScreen(e.intersectionRatio >= 0.5), { threshold: [0, 0.5] });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    focusedRef.current = focused;
    if (!focused) videoRef.current?.pause();
    else if (selfStarting) void play();
  }, [focused, selfStarting, play]);

  useEffect(() => {
    register(index, () => {
      if (!selfStarting) return;
      void play();
      window.setTimeout(() => {
        if (!focusedRef.current) videoRef.current?.pause();
      }, ARRIVE_MS);
    });
    return () => register(index, null);
  }, [register, index, selfStarting, play]);

  // The button: sound on or off while it plays, otherwise play (again). A click, so sound is allowed.
  const press = () => {
    const v = videoRef.current;
    if (!v) return;
    if (phase === 'playing') {
      choice.current = !v.muted;
      v.muted = choice.current;
      return;
    }
    choice.current = false;
    if (v.ended) v.currentTime = 0;
    void play();
  };
  const word = phase === 'playing' ? (muted ? 'Unmute' : 'Mute') : phase === 'ended' ? 'Play again' : 'Play';

  return (
    <div ref={cardRef} className="screen-card screen-clip" data-active={active || undefined}>
      <button
        type="button"
        className="screen-open"
        onClick={() => {
          const v = videoRef.current;
          if (active) setSpent(true);
          onPress(v && !v.ended ? v.currentTime : 0);
        }}
        aria-label={label}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={screen.src} alt={screen.alt} loading="lazy" />
        <video
          ref={videoRef}
          src={screen.video}
          preload="none"
          playsInline
          tabIndex={-1}
          aria-hidden="true"
          data-on={phase !== 'still' || undefined}
          onPlaying={() => setPhase('playing')}
          onPause={() => setPhase((p) => (p === 'playing' ? 'paused' : p))}
          onEnded={() => {
            setSpent(true);
            setPhase('ended');
          }}
          onVolumeChange={(e) => setMuted(e.currentTarget.muted)}
        />
      </button>
      {active && !held && (phase !== 'still' || !selfStarting) && (
        <button type="button" className="screen-sound" onClick={press}>
          {word}
        </button>
      )}
    </div>
  );
}

/**
 * A silent animation in the strip, shown the way a GIF would be: while it is the centred card and on
 * screen it plays round and round, anywhere else it rests. It has no sound, so no button. Visitors
 * who asked for less motion get the still; the full-size view gives them the controls to play it.
 */
function StripLoop({
  screen,
  label,
  active,
  held,
  onPress,
}: {
  screen: Screen;
  label: string;
  active: boolean;
  held: boolean; // the full-size view is open
  onPress: () => void;
}) {
  const cardRef = useRef<HTMLButtonElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const lessMotion = useReducedMotion();
  const [onScreen, setOnScreen] = useState(false);
  const [rolling, setRolling] = useState(false); // it has shown a frame, so it may cover the still
  const focused = active && onScreen && !held && !lessMotion;

  useEffect(() => {
    const el = cardRef.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setOnScreen(e.intersectionRatio >= 0.5), { threshold: [0, 0.5] });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    const v = videoRef.current;
    if (!v) return;
    if (!focused) return v.pause();
    v.muted = true; // set here too: a page drawn on the server does not carry the attribute over
    v.play().catch(() => {});
  }, [focused]);

  return (
    <button
      ref={cardRef}
      type="button"
      className="screen-card screen-clip"
      data-active={active || undefined}
      onClick={onPress}
      aria-label={label}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={screen.src} alt={screen.alt} loading="lazy" />
      <video
        ref={videoRef}
        src={screen.video}
        preload="none"
        muted
        loop
        playsInline
        tabIndex={-1}
        aria-hidden="true"
        data-on={rolling || undefined}
        onPlaying={() => setRolling(true)}
      />
    </button>
  );
}

export default function ScreensGallery({ screens }: { screens: Screen[] }) {
  const lessMotion = useReducedMotion();
  // Lightbox view: open index, direction of the last step (+1 next, -1 prev) and the
  // image on its way out, kept for the length of the slide so both can animate.
  type View = { i: number | null; dir: 1 | -1; leaving: { screen: Screen; id: number } | null; seq: number };
  const [view, setView] = useState<View>({ i: null, dir: 1, leaving: null, seq: 0 });
  const { i: open, dir, leaving } = view;
  const count = screens.length;

  // Where a clip had got to in the strip when it was opened: the full-size view goes on from there.
  const clipAt = useRef(0);
  const openAt = (i: number, at = 0) => {
    clipAt.current = at;
    setView((v) => ({ ...v, i, leaving: null }));
  };
  const fullClip = useCallback((v: HTMLVideoElement | null) => {
    if (!v) return;
    v.volume = LOW_VOLUME;
    if (clipAt.current) v.currentTime = clipAt.current;
  }, []);
  const close = useCallback(() => setView((v) => ({ ...v, i: null, leaving: null })), []);
  const step = useCallback(
    (d: 1 | -1) => {
      clipAt.current = 0;
      setView((v) =>
        v.i === null
          ? v
          : {
              i: (v.i + d + count) % count,
              dir: d,
              leaving: { screen: screens[v.i], id: v.seq + 1 },
              seq: v.seq + 1,
            }
      );
    },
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

  // Clips in the strip hand over a way to start them. Going to a card by a click starts a clip there
  // in that same click, which is what lets it play with sound.
  const clipStarts = useRef<Record<number, () => void>>({});
  const register = useCallback((i: number, start: (() => void) | null) => {
    if (start) clipStarts.current[i] = start;
    else delete clipStarts.current[i];
  }, []);
  const goTo = (i: number) => {
    clipStarts.current[i]?.();
    scrollToCard(i);
  };

  const current = open === null ? null : screens[open];

  return (
    <>
      <div className="screens-track" ref={trackRef}>
        {screens.map((s, i) => {
          const label = i === active ? `Open screenshot ${i + 1} of ${count}` : `Show screenshot ${i + 1} of ${count}`;
          return s.video && s.loop ? (
            <StripLoop
              key={i}
              screen={s}
              label={label.replace('screenshot', 'animation')}
              active={i === active}
              held={open !== null}
              onPress={() => (i === active ? openAt(i) : goTo(i))}
            />
          ) : s.video ? (
            <StripClip
              key={i}
              screen={s}
              index={i}
              label={label.replace('screenshot', 'video')}
              active={i === active}
              held={open !== null}
              onPress={(at) => (i === active ? openAt(i, at) : goTo(i))}
              register={register}
            />
          ) : (
            <button
              key={i}
              type="button"
              className="screen-card"
              data-active={i === active || undefined}
              onClick={() => (i === active ? openAt(i) : goTo(i))}
              aria-label={label}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={s.src} alt={s.alt} loading="lazy" />
            </button>
          );
        })}
      </div>
      {count > 1 && (
        <>
          <button type="button" className="dot-btn screens-arrow screens-prev" onClick={() => goTo(active - 1)} disabled={active === 0} aria-label="Previous screenshot">
            <DotArrow dir="left" />
          </button>
          <button type="button" className="dot-btn screens-arrow screens-next" onClick={() => goTo(active + 1)} disabled={active === count - 1} aria-label="Next screenshot">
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
              {current.video && current.loop ? (
                <video
                  key={`in-${open}`}
                  className={`lb-img${leaving ? ' lb-img-in' : ''}`}
                  src={current.video}
                  poster={current.src}
                  aria-label={current.alt}
                  muted
                  loop
                  playsInline
                  autoPlay={!lessMotion}
                  controls={lessMotion}
                />
              ) : current.video ? (
                <video
                  key={`in-${open}`}
                  ref={fullClip}
                  className={`lb-img${leaving ? ' lb-img-in' : ''}`}
                  src={current.video}
                  poster={current.src}
                  aria-label={current.alt}
                  controls
                  autoPlay
                  playsInline
                />
              ) : (
                // eslint-disable-next-line @next/next/no-img-element
                <img key={`in-${open}`} className={`lb-img${leaving ? ' lb-img-in' : ''}`} src={current.src} alt={current.alt} />
              )}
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
