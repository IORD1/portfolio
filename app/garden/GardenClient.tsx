'use client';

import { useEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent } from 'react';
import PaperFlower from './PaperFlower';
import { CENTER_COLORS, CENTER_STYLES, DEFAULT_SPEC, LEAF_SHAPES, PETAL_COLORS, PETAL_SHAPES, RANGES, randomSpec, type FlowerSpec, type SpecKey } from './flower';
import { flowerView, leafPlacements } from './flower-geometry';
import { getMyFlowers, plantFlower } from './actions';
import type { GardenData } from './data';
import { NAME_MAX, PLATFORMS, bedSize, myFlowerIds, sanitizePlanting, saveMyFlowerIds, seasonOrder, type Planted, type PlatformId } from './garden';
import GardenWalk from './GardenWalk';
import PlatformIcon from './platform-icon';

const GROUPS: { title: string; sliders: { key: SpecKey; label: string }[] }[] = [
  {
    title: 'Petals',
    sliders: [
      { key: 'petals', label: 'Count' },
      { key: 'layers', label: 'Layers' },
      { key: 'petalLength', label: 'Length' },
      { key: 'petalWidth', label: 'Width' },
    ],
  },
  { title: 'Centre', sliders: [{ key: 'centerSize', label: 'Size' }] },
  {
    title: 'Stem and leaves',
    sliders: [
      { key: 'stem', label: 'Stem length' },
      { key: 'bend', label: 'Lean' },
      { key: 'leaves', label: 'Leaves' },
      { key: 'leafSize', label: 'Leaf size' },
    ],
  },
];

/** Sizes that have a control on the flower itself: their sliders stay out of the panel unless the advanced controls are shown. */
const ON_FLOWER = new Set<SpecKey>(['petalLength', 'petalWidth', 'centerSize', 'stem', 'bend', 'leaves', 'leafSize']);

/** Colour choices with no visible label: petal colours are shown as the chosen paper petal in each colour (`petalSrc`), centre colours as discs, so it is plain which is which. */
function Swatches({ label, colors, value, onChange, petalSrc }: { label: string; colors: { name: string; hex: string }[]; value: number; onChange: (i: number) => void; petalSrc?: string }) {
  return (
    <div className="gb-swatches" role="radiogroup" aria-label={label}>
      {colors.map((c, i) =>
        petalSrc ? (
          <button key={c.name} type="button" role="radio" aria-checked={i === value} aria-label={c.name} title={c.name} className={`gb-swatch-petal${i === value ? ' on' : ''}`} onClick={() => onChange(i)}>
            <span className="gb-petal-icon" style={{ '--petal': `url(${petalSrc})`, backgroundColor: c.hex } as CSSProperties} />
          </button>
        ) : (
          <button key={c.name} type="button" role="radio" aria-checked={i === value} aria-label={c.name} title={c.name} className={`gb-swatch${i === value ? ' on' : ''}`} style={{ background: c.hex }} onClick={() => onChange(i)} />
        ),
      )}
    </div>
  );
}

type View = ReturnType<typeof flowerView>;

const Chevron = ({ down }: { down?: boolean }) => (
  <svg viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={down ? 'm3 4.5 3 3 3-3' : 'm3 7.5 3-3 3 3'} />
  </svg>
);

/** Where a point in flower coordinates sits in the flower's box. */
const at = (view: View, x: number, y: number) => ({
  left: `${((x - view.x) / view.w) * 100}%`,
  top: `${((y - view.y) / view.h) * 100}%`,
});

/**
 * A frosted pill sitting on a part of the flower, with an arrowhead at each end: tap an end to step
 * that part's size, or drag along the pill. It is drawn upright and turned by `angle`, so its "up"
 * end always points the way the part grows.
 */
function Handle({
  k,
  label,
  step,
  x,
  y,
  angle = 0,
  shift = 0,
  link,
  spec,
  view,
  set,
}: {
  k: SpecKey;
  label: string;
  step: number;
  x: number;
  y: number;
  angle?: number;
  shift?: number;
  link?: boolean;
  spec: FlowerSpec;
  view: View;
  set: (key: SpecKey, value: number) => void;
}) {
  const drag = useRef<{
    x: number;
    y: number;
    value: number;
    perUnit: number;
    moved: boolean;
    dir: number;
  } | null>(null);
  const { min, max } = RANGES[k];
  const value = spec[k];
  const to = (v: number) => set(k, Math.min(max, Math.max(min, Math.round(v))));
  const onKey = (e: KeyboardEvent) => {
    const d = e.key === 'ArrowUp' || e.key === 'ArrowRight' ? 1 : e.key === 'ArrowDown' || e.key === 'ArrowLeft' ? -1 : 0;
    if (!d) return;
    e.preventDefault();
    to(value + d);
  };
  return (
    <div
      role="slider"
      tabIndex={0}
      aria-label={label}
      aria-valuemin={min}
      aria-valuemax={max}
      aria-valuenow={value}
      title={label}
      className={`gb-handle${link ? ' gb-handle-link' : ''}`}
      style={{
        ...at(view, x, y),
        transform: `translate(-50%, -50%) rotate(${angle}rad) translateY(${shift}px)`,
      }}
      onKeyDown={onKey}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        const end = (e.target as Element).closest('[data-dir]');
        const width = e.currentTarget.parentElement?.clientWidth || view.w;
        drag.current = {
          x: e.clientX,
          y: e.clientY,
          value,
          perUnit: width / view.w,
          moved: false,
          dir: Number(end?.getAttribute('data-dir') ?? 0),
        };
      }}
      onPointerMove={(e) => {
        const d = drag.current;
        if (!d) return;
        const dx = e.clientX - d.x;
        const dy = e.clientY - d.y;
        if (!d.moved && Math.hypot(dx, dy) < 5) return;
        d.moved = true;
        to(d.value + (dx * Math.sin(angle) - dy * Math.cos(angle)) / d.perUnit); // movement along the pill's "up" direction
      }}
      onPointerUp={() => {
        const d = drag.current;
        drag.current = null;
        if (d && !d.moved && d.dir) to(value + d.dir * step);
      }}
      onPointerCancel={() => {
        drag.current = null;
      }}
    >
      {link && (
        // The bean: its rim, and a bowed line with an arrowhead at each end (the shape itself is the clip-path in CSS).
        <svg className="gb-bean" viewBox="0 0 30 64" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path className="gb-bean-rim" d="M11.3 3.72A44 44 0 0 0 11.3 60.28A10 10 0 0 0 26.6 47.43A24 24 0 0 1 26.6 16.57A10 10 0 0 0 11.3 3.72Z" />
          <path d="M15.56 15A34 34 0 0 0 15.56 49" strokeWidth="2" />
          <path d="M11.33 16.54 15.56 15l.78 4.43" strokeWidth="2" opacity={value >= max ? 0.28 : 1} />
          <path d="M11.33 47.46 15.56 49l.78-4.43" strokeWidth="2" opacity={value <= min ? 0.28 : 1} />
        </svg>
      )}
      <span data-dir="1" className={value >= max ? 'off' : ''}>
        {!link && <Chevron />}
      </span>
      <span data-dir="-1" className={value <= min ? 'off' : ''}>
        {!link && <Chevron down />}
      </span>
    </div>
  );
}

export default function GardenClient({ season, flowers, taken }: GardenData) {
  const [spec, setSpec] = useState<FlowerSpec>(DEFAULT_SPEC);
  const [name, setName] = useState('');
  const [platform, setPlatform] = useState<PlatformId | ''>('');
  const [username, setUsername] = useState('');
  const [error, setError] = useState('');

  const [mine, setMine] = useState<Planted[]>([]); // this visitor's flowers that aren't public yet
  const [placing, setPlacing] = useState(false); // choosing a spot in the garden for the finished flower
  const [plantedId, setPlantedId] = useState('');
  const [busy, setBusy] = useState(false);
  const [undo, setUndo] = useState<FlowerSpec[]>([]); // the flowers replaced by Shuffle, latest last
  const [leafStep, setLeafStep] = useState(1); // which way the leaf button is counting: up to the most leaves, then back down one at a time
  const [advanced, setAdvanced] = useState(false); // also show the sliders for what the on-flower controls already cover
  const [handles, setHandles] = useState(true); // the size controls drawn on the flower
  const gardenRef = useRef<HTMLElement>(null);

  // Client-only start: a random flower, and this visitor's own flowers that are still waiting for approval.
  useEffect(() => {
    let live = true;
    const ids = myFlowerIds();
    Promise.resolve(ids.length ? getMyFlowers(ids) : []).then((found) => {
      if (!live) return;
      setSpec(randomSpec());
      setMine(found.filter((f) => f.pending));
      if (ids.length) saveMyFlowerIds(found.map((f) => f.id)); // forget any that were removed
    });
    return () => {
      live = false;
    };
  }, []);

  const set = (key: SpecKey, value: number) => setSpec((s) => ({ ...s, [key]: value }));

  // Everything this visitor sees: the public garden plus their own pending flowers.
  const garden = useMemo(() => {
    const known = new Set(flowers.map((f) => f.id));
    return [...flowers, ...mine.filter((f) => !known.has(f.id))];
  }, [flowers, mine]);

  // Slots in this season's bed that can't be offered (includes other visitors' pending flowers).
  const takenNow = useMemo(() => [...new Set([...taken, ...garden.filter((f) => f.season === season).map((f) => f.slot)])], [taken, garden, season]);

  const beds = useMemo(() => {
    const ids = new Set(garden.map((f) => f.season));
    ids.add(season);
    return [...ids]
      .sort((a, b) => seasonOrder(b) - seasonOrder(a))
      .map((id) => {
        const inBed = garden.filter((f) => f.season === id);
        return {
          id,
          flowers: inBed,
          size: bedSize(id === season ? takenNow : inBed.map((f) => f.slot)),
          bySlot: new Map(inBed.map((f) => [f.slot, f])),
        };
      });
  }, [garden, season, takenNow]);

  const chooseSpot = () => {
    const check = sanitizePlanting({
      spec,
      name,
      platform: platform || undefined,
      username,
      slot: 0,
    });
    if (!check.ok) {
      setError(check.error);
      return;
    }
    setError('');
    setPlantedId('');
    setPlacing(true);
    requestAnimationFrame(() => gardenRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
  };

  const plantAt = async (slot: number) => {
    if (busy) return;
    setBusy(true);
    const res = await plantFlower({
      spec,
      name,
      platform: platform || undefined,
      username,
      slot,
    }).catch(() => ({
      ok: false as const,
      error: 'Could not reach the garden. Try again in a moment.',
    }));
    setBusy(false);
    setPlacing(false);
    if (!res.ok) {
      setError(res.error);
      return;
    }
    setError('');
    setMine((m) => [...m, res.flower]);
    setPlantedId(res.flower.id);
    saveMyFlowerIds([...myFlowerIds(), res.flower.id]);
  };

  const currentPlatform = PLATFORMS.find((p) => p.id === platform);

  // Where the on-flower controls sit (flower coordinates: head at 0,0, stem foot at 0,stem).
  const view = flowerView(spec);
  const side = (Math.round(spec.petals / 4) / spec.petals) * Math.PI * 2; // direction of the petal nearest to pointing right
  const leaf = leafPlacements(spec)[0];
  const leanFits = spec.stem >= 60 && spec.stem / 2 >= spec.petalLength - 4; // on a short stem the lean control would sit on the petals or the stem pill
  const leafDir = spec.leaves >= RANGES.leaves.max ? -1 : spec.leaves <= 0 ? 1 : leafStep;
  const leafLabel = leafDir < 0 ? 'Remove a leaf' : spec.leaves ? 'Add another leaf' : 'Add a leaf';

  return (
    <>
      <section className="gb">
        <div className="wrap">
          <div className="section-head">
            <div>
              <p className="gb-wip">This part of the portfolio is yet to bloom.</p>
              <h1>Fold a paper flower and plant it here.</h1>
            </div>
          </div>

          <div className="gb-grid">
            <div className="gb-left">
              <div className="gb-stage">
                <div className="gb-flower" style={{ '--aspect': view.h / view.w } as CSSProperties}>
                  <PaperFlower spec={spec} title="Your flower" />
                  {handles && (
                    <>
                      <Handle k="petalLength" label="Petal length" step={3} x={0} y={-spec.petalLength} shift={4} spec={spec} view={view} set={set} />
                      <Handle k="petalWidth" label="Petal width" step={3} x={Math.sin(side) * spec.petalLength * 0.62} y={-Math.cos(side) * spec.petalLength * 0.62} angle={side - Math.PI / 2} spec={spec} view={view} set={set} />
                      <Handle k="centerSize" label="Centre size" step={2} x={0} y={0} angle={Math.PI / 2} spec={spec} view={view} set={set} />
                      {leaf && <Handle k="leafSize" label="Leaf size" step={3} x={leaf[0] + Math.sin(leaf[2]) * spec.leafSize} y={leaf[1] - Math.cos(leaf[2]) * spec.leafSize} angle={leaf[2]} shift={-12} spec={spec} view={view} set={set} />}
                      {leanFits && <Handle k="bend" label="Lean" step={6} link x={spec.bend} y={spec.stem / 2} angle={Math.PI / 2} spec={spec} view={view} set={set} />}
                      <Handle k="stem" label="Stem length" step={10} x={0} y={spec.stem} shift={-26} spec={spec} view={view} set={set} />
                      <button
                        type="button"
                        className="gb-leaf-add"
                        style={at(view, 0, spec.stem)}
                        onClick={() => {
                          setLeafStep(leafDir);
                          set('leaves', spec.leaves + leafDir);
                        }}
                        aria-label={leafLabel}
                        title={leafLabel}
                      >
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                          <path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.48 19 2c1 2 2 4.18 2 8 0 5.5-4.78 10-10 10Z" />
                          <path d="M2 21c0-3 1.85-5.36 5.08-6C9.5 14.52 12 13 13 12" />
                        </svg>
                        <svg viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                          <path d={leafDir < 0 ? 'M2.5 6h7' : 'M6 2.5v7M2.5 6h7'} />
                        </svg>
                      </button>
                    </>
                  )}
                </div>
                <div className="gb-ground" />
                <div className="gb-stage-actions">
                  <button
                    type="button"
                    className="gb-icon-btn"
                    aria-label="Undo shuffle"
                    title="Undo shuffle"
                    disabled={!undo.length}
                    onClick={() => {
                      setSpec(undo[undo.length - 1]);
                      setUndo(undo.slice(0, -1));
                    }}
                  >
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M9 14 4 9l5-5" />
                      <path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11" />
                    </svg>
                  </button>
                  <button
                    type="button"
                    className="gb-icon-btn"
                    aria-label="Shuffle"
                    title="Shuffle"
                    onClick={() => {
                      setUndo([...undo.slice(-19), spec]);
                      setSpec(randomSpec());
                    }}
                  >
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M16 3h5v5" />
                      <path d="M4 20 21 3" />
                      <path d="M21 16v5h-5" />
                      <path d="m15 15 6 6" />
                      <path d="m4 4 5 5" />
                    </svg>
                  </button>
                  <button type="button" className="gb-icon-btn" aria-label={handles ? 'Hide controls' : 'Show controls'} title={handles ? 'Hide controls' : 'Show controls'} aria-pressed={!handles} onClick={() => setHandles((h) => !h)}>
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0" />
                      <circle cx="12" cy="12" r="3" />
                      {handles && <path d="m3 3 18 18" />}
                    </svg>
                  </button>
                </div>
              </div>
              <button type="button" className="gb-advanced" aria-expanded={advanced} onClick={() => setAdvanced((a) => !a)}>
                {advanced ? 'Hide advanced controls' : 'Show advanced controls'}
              </button>
            </div>

            <div className="gb-controls">
              <div className="gb-group">
                <Swatches label="Petal colour" colors={PETAL_COLORS} value={spec.color} onChange={(i) => set('color', i)} petalSrc={(PETAL_SHAPES[spec.petalShape] ?? PETAL_SHAPES[0]).src} />
                <Swatches label="Centre colour" colors={CENTER_COLORS} value={spec.centerColor} onChange={(i) => set('centerColor', i)} />
              </div>

              {GROUPS.map((g) => (
                // The advanced rows stay in the page, folded away, so they can open and close smoothly.
                <div className="gb-group" key={g.title}>
                  <h2>{g.title === 'Stem and leaves' && !advanced ? 'Leaves' : g.title}</h2>
                  {g.title === 'Petals' && (
                    <div className="gb-row">
                      <div className="gb-seg" role="radiogroup" aria-label="Petal shape">
                        {PETAL_SHAPES.map((s, i) => (
                          <button key={s.name} type="button" role="radio" aria-checked={spec.petalShape === i} aria-label={s.name} title={s.name} className={spec.petalShape === i ? 'on' : ''} onClick={() => set('petalShape', i)}>
                            <span className="gb-petal-icon gb-petal-mono" style={{ '--petal': `url(${s.src})` } as CSSProperties} />
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                  {g.title === 'Stem and leaves' && (
                    <div className="gb-row">
                      <div className="gb-seg" role="radiogroup" aria-label="Leaf shape">
                        {LEAF_SHAPES.map((l, i) => (
                          <button key={l.name} type="button" role="radio" aria-checked={spec.leafShape === i} aria-label={l.name} title={l.name} className={spec.leafShape === i ? 'on' : ''} onClick={() => set('leafShape', i)}>
                            <span className="gb-petal-icon gb-petal-mono" style={{ '--petal': `url(${l.src})` } as CSSProperties} />
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                  {g.sliders.map(({ key, label }) => (
                    <label className={`gb-row${!advanced && ON_FLOWER.has(key) ? ' gb-folded' : ''}`} key={key}>
                      <span className="gb-row-label">
                        {label}
                        <output>{spec[key]}</output>
                      </span>
                      <input type="range" min={RANGES[key].min} max={RANGES[key].max} step={1} value={spec[key]} disabled={!advanced && ON_FLOWER.has(key)} onChange={(e) => set(key, Number(e.target.value))} />
                    </label>
                  ))}
                  {g.title === 'Centre' && (
                    <div className="gb-row">
                      <span className="gb-row-label">Style</span>
                      <div className="gb-seg" role="radiogroup" aria-label="Centre style">
                        {CENTER_STYLES.map((s, i) => (
                          <button key={s.name} type="button" role="radio" aria-checked={spec.centerStyle === i} className={spec.centerStyle === i ? 'on' : ''} onClick={() => set('centerStyle', i)}>
                            {s.name}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              ))}

              <div className="gb-group gb-sign">
                <h2>Sign it</h2>
                <label className="gb-row">
                  <span className="gb-row-label">Name</span>
                  <input type="text" className="gb-input" value={name} maxLength={NAME_MAX} placeholder="Shown under your flower" onChange={(e) => setName(e.target.value)} />
                </label>
                <div className="gb-row">
                  <span className="gb-row-label">Link</span>
                  <div className="gb-platforms" role="radiogroup" aria-label="Link your flower to a profile (optional)">
                    <button type="button" role="radio" aria-checked={platform === ''} className={`gb-platform gb-platform-none${platform === '' ? ' on' : ''}`} onClick={() => setPlatform('')}>
                      None
                    </button>
                    {PLATFORMS.map((p) => (
                      <button key={p.id} type="button" role="radio" aria-checked={platform === p.id} aria-label={p.label} title={p.label} className={`gb-platform${platform === p.id ? ' on' : ''}`} onClick={() => setPlatform(p.id)}>
                        <PlatformIcon id={p.id} />
                      </button>
                    ))}
                  </div>
                </div>
                {currentPlatform && (
                  <label className="gb-row">
                    <span className="gb-row-label">Username</span>
                    <span className="gb-input gb-input-at">
                      <span aria-hidden="true">@</span>
                      <input type="text" value={username} maxLength={100} placeholder={`on ${currentPlatform.label}`} autoCapitalize="none" autoCorrect="off" spellCheck={false} onChange={(e) => setUsername(e.target.value)} />
                    </span>
                  </label>
                )}
                {error && (
                  <p className="gb-error" role="alert">
                    {error}
                  </p>
                )}
                <button type="button" className="btn btn-primary gb-plant" onClick={chooseSpot} disabled={busy}>
                  Choose a spot
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M12 5v14" />
                    <path d="m6 13 6 6 6-6" />
                  </svg>
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="garden" ref={gardenRef}>
        <GardenWalk beds={beds} season={season} placing={placing} spec={spec} busy={busy} plantedId={plantedId} onPlant={plantAt}>
          {placing && (
            <p className="garden-note" role="status">
              Walk through the garden and pick any open spot for your flower.{' '}
              <button type="button" onClick={() => setPlacing(false)}>
                Cancel
              </button>
            </p>
          )}
          {plantedId && (
            <p className="garden-note" role="status">
              Planted. Only you can see your flower until it is approved, then it is here for everyone.
            </p>
          )}
          {error && !placing && !plantedId && (
            <p className="garden-note gb-error" role="alert">
              {error}
            </p>
          )}
        </GardenWalk>
      </section>
    </>
  );
}
