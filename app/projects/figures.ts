/**
 * What stands for each project on the site.
 *
 * - `figures`: the anatomy figures, one drawn machine per project, recorded to
 *   `public/projects/<base>-{dark,light}.{png,mp4}` by `anatomy/<name>/record.sh`. The site prints
 *   the light recording onto a flat colour (`ground`), see app/figure-tile.tsx.
 * - `covers`: what a project's tile on the homepage shows: a real screenshot, or its figure.
 * - `lines`: the one line under a project's name.
 */
export type Figure = {
  base: string;
  /** Short name when a project has more than one figure. */
  label?: string;
  /** The flat colour the figure is printed on. Light enough for the drawing to stay readable. */
  ground: string;
  /** Poster size in pixels. */
  w: number;
  h: number;
};

const P = { w: 1416, h: 1091 };

export const figures: Record<string, Figure[]> = {
  ness: [
    { base: 'ness-city-v3', label: 'Colour city', ground: '#ff9fc6', ...P },
    { base: 'ness-anatomy', label: 'Balance', ground: '#ffd23f', w: 1316, h: 961 },
    { base: 'ness-city', label: 'Model city', ground: '#9ad7ff', ...P },
  ],
  'smart-scheduler': [{ base: 'smart-scheduler', ground: '#ffb347', ...P }],
  'chat-lecs': [{ base: 'chat-lecs', ground: '#b9ee6a', ...P }],
  'sort-alyzer': [{ base: 'sort-alyzer', ground: '#ffd23f', ...P }],
  soundscrapper: [{ base: 'soundscrapper', ground: '#7fe3a1', ...P }],
  shootit: [{ base: 'shootit', ground: '#9ad7ff', ...P }],
  animephile: [{ base: 'animephile', ground: '#c9b6ff', ...P }],
  'genre-predictor': [{ base: 'genre-predictor', ground: '#ff6a4a', ...P }],
};

export function figuresOf(slug: string): Figure[] {
  return figures[slug] ?? [];
}

export type Cover =
  /** `cutout`: the picture has its own outline (transparent around it), so the tile adds no backing or corners. */
  | { kind: 'shot'; src: string; w: number; h: number; cutout?: boolean }
  /** An animated GIF or WebP, with the still frame shown to visitors who asked for less motion. */
  /** `scale`: the picture's width as a share of its column (default 1), for art that reads too big. */
  | { kind: 'gif'; src: string; still: string; w: number; h: number; cutout?: boolean; scale?: number }
  /** A short clip that plays in view, rests on its last frame and plays again (app/cover-video.tsx). */
  /** `still`: that last frame, shown before the clip loads and to visitors who asked for less motion. */
  | { kind: 'video'; src: string; still: string; w: number; h: number }
  /** The project's first figure on its colour. */
  | { kind: 'figure' };

/**
 * The homepage tile of each project. To swap a tile between its screenshot and its figure,
 * change its entry here. A project with no entry and no figure is listed as text only.
 */
export const covers: Record<string, Cover> = {
  // The phone stands out of the top of its card; the card's corners are in the picture.
  ness: { kind: 'shot', src: '/projects/ness-cover-2.webp', w: 2400, h: 1699, cutout: true },
  'smart-scheduler': { kind: 'shot', src: '/projects/schedule-2.png', w: 1920, h: 1920 },
  // Two phones on paper-cut shapes, with nothing behind them.
  'chat-lecs': { kind: 'gif', src: '/projects/chat-lecs-shield.webp', still: '/projects/chat-lecs-shield.png', w: 480, h: 480, cutout: true, scale: 0.5 },
  'sort-alyzer': { kind: 'figure' },
  soundscrapper: { kind: 'shot', src: '/projects/sound-scraper-1.png', w: 960, h: 540 },
  shootit: { kind: 'shot', src: '/projects/shootit-1.png', w: 1200, h: 800 },
  // A phone's lock screen waking to the "new episode" email, against a colour gradient. The earlier
  // cut (animephile-brag.gif: follow a show, the countdown, the email) is in public/projects, unused.
  animephile: { kind: 'video', src: '/projects/animephile-lockscreen.mp4', still: '/projects/animephile-lockscreen.jpg', w: 1280, h: 720 },
  'genre-predictor': { kind: 'figure' },
};

/** One line per project, shown under its name. */
export const lines: Record<string, string> = {
  ness: 'Neighborhood ranking from map, air and traffic data. Best GUI at CONVENE 2k24',
  'smart-scheduler': 'A planner that has Gemini lay out your day and writes it to Google Calendar',
  'chat-lecs': 'A chat app where every message carries an elliptic-curve signature',
  'sort-alyzer': 'A C++ benchmark of the classic sorts, on one thread and with OpenMP',
  soundscrapper: 'A Spotify playlist in, a folder of MP3s out. For research use only',
  shootit: 'A C++ space shooter whose window grows as you play',
  animephile: 'An anime tracker that emails you when a new episode airs',
  'genre-predictor': 'An SVM that names a film’s genre from its plot',
  'sleep-state': 'A gradient-boosted classifier that spots sleep onset from limb motion',
  'job-portal': 'A MERN job board with recruiter dashboards, built by a team of four',
  'git-kitty': 'A Chrome extension that reacts to your commit streak with moods',
  'traffic-light': 'An Arduino signal that changes its timing with live traffic',
  'cordova-weather': 'An Android weather app with a dashboard and a to-do list',
};
