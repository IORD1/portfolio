'use client';

import { useState } from 'react';
import FigureTile from '../../figure-tile';
import type { Figure } from '../figures';

/** The project's figure at the top of its page; a project with several lets the reader pick one. */
export default function FigureStage({ name, figs }: { name: string; figs: Figure[] }) {
  const [index, setIndex] = useState(0);
  const fig = figs[index];
  return (
    <div className="stage">
      <FigureTile fig={fig} sizes="100vw" replay label={`Replay the ${name} figure`} />
      <p className="stage-note">
        {figs.length > 1 && (
          <span className="stage-picks commas" role="group" aria-label={`${name} figures`}>
            {figs.map((f, i) => (
              <button key={f.base} type="button" aria-pressed={i === index} onClick={() => setIndex(i)}>
                {f.label}
              </button>
            ))}
          </span>
        )}
        {figs.length > 1 && ' · '}
        How it works, as a machine. Click it to play it again
      </p>
    </div>
  );
}
