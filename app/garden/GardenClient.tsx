'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import PaperFlower from './PaperFlower';
import { CENTER_COLORS, CENTER_STYLES, DEFAULT_SPEC, PETAL_COLORS, PETAL_SHAPES, RANGES, randomSpec, type FlowerSpec, type SpecKey } from './flower';
import { getMyFlowers, plantFlower } from './actions';
import type { GardenData } from './data';
import { NAME_MAX, PLATFORMS, bedSize, myFlowerIds, offerSlots, profileUrl, sanitizePlanting, saveMyFlowerIds, seasonLabel, seasonOrder, type Planted, type PlatformId } from './garden';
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

/** Small fixed sideways nudge per slot so a bed doesn't look like a spreadsheet. */
function nudge(slot: number) {
  return (((slot * 2654435761) >>> 0) % 13) - 6;
}

function Swatches({ label, colors, value, onChange }: { label: string; colors: { name: string; hex: string }[]; value: number; onChange: (i: number) => void }) {
  return (
    <div className="gb-row">
      <span className="gb-row-label">{label}</span>
      <div className="gb-swatches" role="radiogroup" aria-label={label}>
        {colors.map((c, i) => (
          <button
            key={c.name}
            type="button"
            role="radio"
            aria-checked={i === value}
            aria-label={c.name}
            title={c.name}
            className={`gb-swatch${i === value ? ' on' : ''}`}
            style={{ background: c.hex }}
            onClick={() => onChange(i)}
          />
        ))}
      </div>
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
  const [offers, setOffers] = useState<number[]>([]); // spots on offer while placing
  const [plantedId, setPlantedId] = useState('');
  const [busy, setBusy] = useState(false);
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
        return { id, flowers: inBed, size: bedSize(id === season ? takenNow : inBed.map((f) => f.slot)), bySlot: new Map(inBed.map((f) => [f.slot, f])) };
      });
  }, [garden, season, takenNow]);

  const placing = offers.length > 0;

  const chooseSpot = () => {
    const check = sanitizePlanting({ spec, name, platform: platform || undefined, username, slot: 0 });
    if (!check.ok) {
      setError(check.error);
      return;
    }
    setError('');
    setPlantedId('');
    setOffers(offerSlots(takenNow));
    requestAnimationFrame(() => gardenRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
  };

  const plantAt = async (slot: number) => {
    if (busy) return;
    setBusy(true);
    const res = await plantFlower({ spec, name, platform: platform || undefined, username, slot }).catch(() => ({ ok: false as const, error: 'Could not reach the garden. Try again in a moment.' }));
    setBusy(false);
    setOffers([]);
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

  return (
    <>
      <section className="gb">
        <div className="wrap">
          <div className="section-head">
            <div>
              <div className="label">The garden</div>
              <h1>Fold a paper flower and plant it here.</h1>
            </div>
            <p className="desc">Shape it, sign it, pick a spot. It stays in the garden for everyone who visits after you.</p>
          </div>

          <div className="gb-grid">
            <div className="gb-stage">
              <PaperFlower spec={spec} className="gb-flower" title="Your flower" />
              <div className="gb-ground" />
              <div className="gb-stage-actions">
                <button type="button" className="btn btn-ghost" onClick={() => setSpec(randomSpec())}>
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M16 3h5v5" />
                    <path d="M4 20 21 3" />
                    <path d="M21 16v5h-5" />
                    <path d="m15 15 6 6" />
                    <path d="m4 4 5 5" />
                  </svg>
                  Shuffle
                </button>
              </div>
            </div>

            <div className="gb-controls">
              <div className="gb-group">
                <h2>Colours</h2>
                <Swatches label="Petals" colors={PETAL_COLORS} value={spec.color} onChange={(i) => set('color', i)} />
                <Swatches label="Centre" colors={CENTER_COLORS} value={spec.centerColor} onChange={(i) => set('centerColor', i)} />
              </div>

              {GROUPS.map((g) => (
                <div className="gb-group" key={g.title}>
                  <h2>{g.title}</h2>
                  {g.title === 'Petals' && (
                    <div className="gb-row">
                      <span className="gb-row-label">Shape</span>
                      <div className="gb-seg" role="radiogroup" aria-label="Petal shape">
                        {PETAL_SHAPES.map((s, i) => (
                          <button key={s.name} type="button" role="radio" aria-checked={spec.petalShape === i} className={spec.petalShape === i ? 'on' : ''} onClick={() => set('petalShape', i)}>
                            {s.name}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                  {g.sliders.map(({ key, label }) => (
                    <label className="gb-row" key={key}>
                      <span className="gb-row-label">{label}</span>
                      <input type="range" min={RANGES[key].min} max={RANGES[key].max} step={1} value={spec[key]} onChange={(e) => set(key, Number(e.target.value))} />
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
        <div className="wrap">
          {placing && (
            <p className="garden-note" role="status">
              Pick one of the {offers.length} open spots for your flower.{' '}
              <button type="button" onClick={() => setOffers([])}>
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

          {beds.map((bed) => (
            <div className="bed" key={bed.id}>
              <div className="bed-head">
                <h2>{seasonLabel(bed.id)}</h2>
                <span>
                  {bed.flowers.length} {bed.flowers.length === 1 ? 'flower' : 'flowers'}
                </span>
              </div>
              <div className="bed-plots">
                {Array.from({ length: bed.size }, (_, slot) => {
                  const flower = bed.bySlot.get(slot);
                  const offered = placing && bed.id === season && offers.includes(slot);
                  const url = flower ? profileUrl(flower) : null;
                  return (
                    <div className={`plot${flower?.id === plantedId ? ' plot-new' : ''}${flower?.pending ? ' plot-pending' : ''}`} key={slot}>
                      <div className="plot-flower" style={{ transform: `translateX(${nudge(slot)}px)` }}>
                        {flower && <PaperFlower spec={flower.spec} title={`${flower.name}'s flower`} />}
                        {offered && (
                          <button type="button" className="plot-offer" onClick={() => plantAt(slot)} disabled={busy} aria-label="Plant your flower here">
                            <PaperFlower spec={spec} />
                            <span>Plant here</span>
                          </button>
                        )}
                      </div>
                      <div className="plot-label">
                        {flower &&
                          (url ? (
                            <a href={url} target="_blank" rel="noopener noreferrer nofollow ugc" title={`${flower.name} on ${PLATFORMS.find((p) => p.id === flower.platform)?.label}`}>
                              {flower.platform && <PlatformIcon id={flower.platform} />}
                              <span>{flower.name}</span>
                            </a>
                          ) : (
                            <span>{flower.name}</span>
                          ))}
                        {flower?.pending && <em>Waiting for approval</em>}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </section>
    </>
  );
}
