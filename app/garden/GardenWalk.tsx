'use client';

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import Flower from './Flower';
import PaperFlower from './PaperFlower';
import { randomSpec, type FlowerSpec } from './flower';
import { PLATFORMS, profileUrl, seasonLabel, type Planted } from './garden';
import PlatformIcon from './platform-icon';

/**
 * The garden as a walk. The ground is a small planet and the visitor sees the top of it:
 * scrolling turns the planet under them, so flowers rise over the far edge small,
 * grow to full size as they reach the front, then break up into pixels as the visitor walks past.
 *
 * Nothing here is real 3D. Each flower is a flat element placed by `project` (a point on a sphere
 * seen from a camera above and in front of it) with one transform per frame, set straight on the
 * element so scrolling never re-renders React. Each item is a stage-sized box that doesn't move (so its
 * dissolve mask stays fixed to the screen) holding a pin that does. Only the stretch of garden near the camera is mounted.
 *
 * A bed's numbered slots (see `garden.ts`) map onto the ground as rows of `LANES`, split by a path.
 */

export type Bed = { id: string; flowers: Planted[]; size: number; bySlot: Map<number, Planted> };

const LANES = 6; // slots per row: three each side of the path
const R = 2000; // the planet's radius, in px at full size
const CAM_BACK = 600; // camera distance in front of the full-size point
const CAM_UP = 800; // camera height above the top of the planet
const ROW_ANGLE = 255 / R; // angle between two rows (255px of ground)
const ROW_SCROLL = 240; // px of page scroll to walk one row
const LEAD = 1.6; // rows between the camera and the first row when the walk starts
const FAR = 1.05; // angle past which nothing is drawn (it is behind the planet by then)
const FADE = 60 / R; // angle at which a flower starts to dissolve, just as it reaches full size
const GONE = -135 / R; // angle (past the full-size point) at which it has fully dissolved
const ROWS_AHEAD = Math.ceil(FAR / ROW_ANGLE) + 1;

const CAM_DIST = Math.hypot(R + CAM_UP, CAM_BACK); // camera to the planet's centre
const CAP = Math.acos(R / CAM_DIST); // angular radius of the part of the planet the camera can see
const TILT = Math.atan2(CAM_BACK, R + CAM_UP); // how far towards the visitor the middle of that part is
const HORIZON = CAP - TILT; // the angle of the horizon straight ahead

/**
 * Where a point on the planet lands on screen. `a` is its angle ahead of the full-size point (the planet
 * turns under the camera as the visitor walks), `x` its distance sideways along the ground.
 * Gives the screen offset from the full-size point, the scale, which way "up" leans there, and
 * `facing`: above 0 while the camera can see that bit of ground, below once it is over the horizon.
 */
function project(a: number, x: number) {
  const b = x / R;
  const nx = Math.sin(b);
  const ny = Math.cos(b) * Math.cos(a);
  const nz = Math.cos(b) * Math.sin(a);
  const depth = R * nz + CAM_BACK;
  const scale = CAM_BACK / depth;
  return {
    x: R * nx * scale,
    y: (CAM_UP + R - R * ny) * scale - CAM_UP,
    scale,
    depth,
    lean: Math.atan2(nx, ny),
    facing: (nx * -R * nx + ny * (CAM_UP + R - R * ny) + nz * -depth) / R,
  };
}

const hash = (n: number, salt: number) => ((((n + salt * 7919) * 2654435761) >>> 0) % 1000) / 1000; // fixed 0..1 per slot

/** Where a slot stands: its row along the walk (within its bed) and its sideways position. Jittered so it isn't a grid. */
function spot(slot: number) {
  const lane = slot % LANES;
  const side = lane < LANES / 2 ? -1 : 1;
  const out = side < 0 ? LANES / 2 - 1 - lane : lane - LANES / 2;
  return {
    row: Math.floor(slot / LANES) + (hash(slot, 1) - 0.5) * 0.56,
    x: side * (165 + out * 235) + (hash(slot, 2) - 0.5) * 56,
  };
}

/* ---------- the dissolve: an ordered dither fixed to the screen, as games fade what the camera walks into ---------- */

const CELL = 3; // px per dither pixel
const LEVELS = 64;
let tiles: string[] | null = null;

/** The 8x8 Bayer matrix: each cell's turn (0..63) to drop out, spread as evenly as possible. */
function bayer8(): number[][] {
  let m = [[0]];
  for (let n = 1; n < 8; n *= 2) {
    const next = Array.from({ length: n * 2 }, () => new Array<number>(n * 2).fill(0));
    for (let y = 0; y < n; y++)
      for (let x = 0; x < n; x++) {
        const v = m[y][x] * 4;
        next[y][x] = v;
        next[y][x + n] = v + 2;
        next[y + n][x] = v + 3;
        next[y + n][x + n] = v + 1;
      }
    m = next;
  }
  return m;
}

/** One mask tile per level: level 1 hides one cell in 64, level 63 leaves one. */
function dissolveTiles(): string[] {
  if (tiles) return tiles;
  const order = bayer8();
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 8 * CELL;
  const ctx = canvas.getContext('2d');
  tiles = [];
  if (!ctx) return tiles;
  for (let level = 1; level < LEVELS; level++) {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) if (order[y][x] >= level) ctx.fillRect(x * CELL, y * CELL, CELL, CELL);
    tiles.push(`url(${canvas.toDataURL()})`);
  }
  return tiles;
}

/* ---------- component ---------- */

type Item = { key: string; row: number; x: number; kind: 'flower' | 'spot'; flower?: Planted; slot?: number };

type Props = {
  beds: Bed[];
  season: string;
  placing: boolean;
  spec: FlowerSpec; // the visitor's flower, shown on open spots while placing
  busy: boolean;
  plantedId: string;
  onPlant: (slot: number) => void;
  children?: ReactNode; // status notes, shown over the walk
};

export default function GardenWalk({ beds: realBeds, season, placing, spec, busy, plantedId, onPlant, children }: Props) {
  const track = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const ground = useRef<SVGPathElement>(null);
  const els = useRef(new Map<string, HTMLElement>());
  const lines = useRef<(SVGPathElement | null)[]>([]);
  const [win, setWin] = useState(0); // the camera's row, whole: decides what is mounted
  const [demo, setDemo] = useState<Bed[] | null>(null);

  // Dev only: /garden?demo=80 fills the garden with random flowers to judge the walk.
  useEffect(() => {
    if (process.env.NODE_ENV !== 'development') return;
    const n = Number(new URLSearchParams(location.search).get('demo'));
    if (!n) return;
    const make = (id: string, count: number, slots: number): Bed => {
      const bySlot = new Map<number, Planted>();
      while (bySlot.size < count) {
        const slot = Math.floor(Math.random() * slots);
        if (!bySlot.has(slot)) bySlot.set(slot, { id: `${id}-${slot}`, spec: randomSpec(), name: `Visitor ${slot}`, platform: slot % 3 ? undefined : 'github', username: slot % 3 ? undefined : 'octocat', season: id, slot, createdAt: '' });
      }
      return { id, flowers: [...bySlot.values()], size: slots, bySlot };
    };
    const slots = Math.ceil((n * 1.5) / 12) * 12;
    setDemo([make(season, n, slots), make('2026-summer', Math.ceil(n / 2), Math.ceil(slots / 24) * 12)]);
  }, [season]);

  const beds = demo ?? realBeds;

  // Lay the beds end to end along the walk, latest season first, with a short gap between them.
  const { items, rows } = useMemo(() => {
    const items: Item[] = [];
    let start = 0;
    for (const bed of beds) {
      for (let slot = 0; slot < bed.size; slot++) {
        const flower = bed.bySlot.get(slot);
        const open = !flower && placing && bed.id === season;
        if (!flower && !open) continue;
        const at = spot(slot);
        items.push({ key: `${bed.id}:${slot}`, row: start + at.row, x: at.x, kind: flower ? 'flower' : 'spot', flower, slot });
      }
      start += Math.ceil(bed.size / LANES) + 1.5;
    }
    return { items, rows: start - 1.5 };
  }, [beds, placing, season]);

  const shown = useMemo(() => items.filter((it) => it.row > win - 2.5 && it.row < win + ROWS_AHEAD + 1.5), [items, win]);

  const total = useMemo(() => beds.reduce((n, bed) => n + bed.flowers.length, 0), [beds]);

  /** Put everything where the camera now sees it. Reads the scroll position, writes styles; no React state unless the camera crossed a row. */
  const frame = useCallback(() => {
    const t = track.current;
    const s = stage.current;
    if (!t || !s) return;
    const w = s.clientWidth;
    const h = s.clientHeight;
    const unit = Math.max(0.5, Math.min(1, w / 1280, h / 760)); // the whole scene shrinks on small screens
    const cam = Math.max(0, -t.getBoundingClientRect().top) / ROW_SCROLL - LEAD;
    const cx = w / 2;
    const nearY = h - 150 * unit;
    const masks = dissolveTiles();

    for (const it of shown) {
      const el = els.current.get(it.key);
      const pin = el?.firstElementChild as HTMLElement | null;
      if (!el || !pin) continue;
      const a = (it.row - cam) * ROW_ANGLE;
      const p = project(a, it.x);
      if (a > FAR || a <= GONE || (it.kind !== 'flower' && p.facing <= 0)) {
        el.style.visibility = 'hidden';
        continue;
      }
      el.style.visibility = 'visible';
      pin.style.transform = `translate3d(${(cx + p.x * unit).toFixed(1)}px,${(nearY + p.y * unit).toFixed(1)}px,0) scale(${(p.scale * unit).toFixed(4)}) rotate(${p.lean.toFixed(4)}rad)`;
      el.style.zIndex = String(p.facing <= 0 ? 400 - Math.round(a * 200) : 3000 - Math.round(a * 2000));
      el.style.setProperty('--near', Math.max(0, Math.min(1, (p.scale - 0.4) / 0.25)).toFixed(2));
      // Walking past: more and more pixels drop out.
      const level = a < FADE ? Math.min(LEVELS - 1, Math.ceil(((FADE - a) / (FADE - GONE)) * (LEVELS - 1))) : 0;
      if (el.dataset.level !== String(level)) {
        el.dataset.level = String(level);
        const mask = level ? (masks[level - 1] ?? 'none') : 'none';
        el.style.setProperty('--dissolve', mask);
        pin.style.pointerEvents = level ? 'none' : '';
      }
    }

    // Lines around the planet, one between each two rows: they are what makes the ground read as moving.
    const first = Math.floor(cam) - 1;
    lines.current.forEach((line, i) => {
      if (!line) return;
      const a = (first + i + 0.5 - cam) * ROW_ANGLE;
      const pts: string[] = [];
      if (a < HORIZON && a > GONE)
        for (let x = -R * 0.8; x <= R * 0.8; x += R * 0.04) {
          const p = project(a, x);
          if (p.facing > 0) pts.push(`${(cx + p.x * unit).toFixed(1)} ${(nearY + p.y * unit).toFixed(1)}`);
        }
      line.setAttribute('d', pts.length > 1 ? `M${pts.join('L')}` : '');
      line.style.opacity = Math.min(1, (HORIZON - a) / 0.12).toFixed(2);
    });

    // The planet's outline never moves, only its size changes with the stage: the far half of the circle
    // where the camera's view just grazes the sphere.
    if (ground.current && ground.current.dataset.size !== `${w}x${h}`) {
      ground.current.dataset.size = `${w}x${h}`;
      const pts: [number, number][] = [];
      const ring = R * Math.sin(CAP);
      const mid = R * Math.cos(CAP);
      for (let i = 0; i <= 120; i++) {
        const t = (i / 120) * Math.PI; // left to right over the far side
        // A point on that circle: around the camera's line to the centre, in world space (origin at the top of the planet).
        const side = -ring * Math.cos(t);
        const away = ring * Math.sin(t);
        const px = side;
        const py = mid * Math.cos(TILT) + away * Math.sin(TILT) - R;
        const pz = -mid * Math.sin(TILT) + away * Math.cos(TILT);
        const depth = pz + CAM_BACK;
        if (depth < 120) continue;
        const sc = CAM_BACK / depth;
        pts.push([cx + px * sc * unit, nearY + ((CAM_UP - py) * sc - CAM_UP) * unit]);
      }
      const d = pts.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join('L');
      ground.current.setAttribute('d', pts.length ? `M${pts[0][0].toFixed(1)} ${h + 4000}L${d}L${pts[pts.length - 1][0].toFixed(1)} ${h + 4000}Z` : '');
    }

    const row = Math.floor(cam);
    setWin((v) => (v === row ? v : row));
  }, [shown]);

  useLayoutEffect(frame, [frame]);

  useEffect(() => {
    let raf = 0;
    const tick = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(frame);
    };
    window.addEventListener('scroll', tick, { passive: true });
    window.addEventListener('resize', tick);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('scroll', tick);
      window.removeEventListener('resize', tick);
    };
  }, [frame]);

  const hold = (key: string) => (el: HTMLElement | null) => {
    if (el) els.current.set(key, el);
    else els.current.delete(key);
  };

  return (
    <div className="walk-track" ref={track} style={{ height: `calc(100svh + ${Math.round((rows + LEAD + 0.6) * ROW_SCROLL)}px)` }}>
      <div className={`walk${placing ? ' walk-placing' : ''}`} ref={stage}>
        <svg className="walk-ground" aria-hidden="true">
          <path ref={ground} />
          {Array.from({ length: ROWS_AHEAD + 2 }, (_, i) => (
            <path
              className="walk-line"
              key={i}
              ref={(el) => {
                lines.current[i] = el;
              }}
            />
          ))}
        </svg>

        {shown.map((it) => {
          if (it.kind === 'spot')
            return (
              <div className="walk-item" key={it.key} ref={hold(it.key)}>
                <div className="walk-pin">
                  <button type="button" className="walk-spot" onClick={() => onPlant(it.slot ?? 0)} disabled={busy} aria-label="Plant your flower here">
                    <Flower spec={spec} />
                    <span>Plant here</span>
                  </button>
                </div>
              </div>
            );
          const flower = it.flower;
          if (!flower) return null;
          const url = profileUrl(flower);
          return (
            <div className={`walk-item${flower.id === plantedId ? ' walk-new' : ''}`} key={it.key} ref={hold(it.key)}>
              <div className="walk-pin">
                <div className="walk-flower">
                  <PaperFlower spec={flower.spec} title={`${flower.name}'s flower`} />
                </div>
                <div className="walk-label">
                  {url ? (
                    <a href={url} target="_blank" rel="noopener noreferrer nofollow ugc" title={`${flower.name} on ${PLATFORMS.find((p) => p.id === flower.platform)?.label}`}>
                      {flower.platform && <PlatformIcon id={flower.platform} />}
                      <span>{flower.name}</span>
                    </a>
                  ) : (
                    <span>{flower.name}</span>
                  )}
                  <em>{seasonLabel(flower.season)}</em>
                  {flower.pending && <em>Waiting for approval</em>}
                </div>
              </div>
            </div>
          );
        })}

        <div className="walk-hud">
          <div className="wrap">
            <div className="walk-head">
              <span>
                {total} {total === 1 ? 'flower' : 'flowers'}
              </span>
            </div>
            {children}
          </div>
        </div>
      </div>
    </div>
  );
}
