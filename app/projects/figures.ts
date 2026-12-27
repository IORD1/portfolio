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
  // NESS has no figure at the top of its page. Of its three (Colour city on '#ff9fc6', Balance on
  // '#ffd23f', Model city on '#9ad7ff') the owner kept Colour city, untinted, as the last entry of
  // the page's picture strip (ness-city-v3-light.* in data/projects.json).
  // Smart Scheduler and Chat-LECS have no figure: their pages show the phone pictures only. The
  // recordings they had (public/projects/smart-scheduler-light.* on '#ffb347', chat-lecs-light.* on
  // '#b9ee6a') were taken off at the owner's request.
  'sort-alyzer': [{ base: 'sort-alyzer', ground: '#ffd23f', ...P }],
  // SoundScrapper has no figure at the top of its page either. The owner moved its recording (it was on
  // '#7fe3a1') to the end of the page's picture strip, untinted, as with NESS (soundscrapper-light.*).
  // ShootIt++ has no figure at the top of its page either: the owner had its recording (it was on
  // '#9ad7ff') put second in the page's picture strip, untinted (shootit-light.*).
  // Animephile has no figure either: its page was made after the owner had taken the figures off the
  // other pages with real pictures. Its recording (animephile-light.*, on '#c9b6ff') is still on disk.
  'genre-predictor': [{ base: 'genre-predictor', ground: '#ff6a4a', ...P }],
};

export function figuresOf(slug: string): Figure[] {
  return figures[slug] ?? [];
}

export type Cover =
  /** `cutout`: the picture has its own outline (transparent around it), so the tile adds no backing or corners. */
  /** `dark`: the picture shown instead while the site is in its dark theme. */
  /** `scale`: the picture's width as a share of its column (default 1), for a picture that reads too big. */
  /** `scaleNarrow`: that share where the tiles stand one or two to a row (default: `scale`). */
  | { kind: 'shot'; src: string; w: number; h: number; cutout?: boolean; scale?: number; scaleNarrow?: number; dark?: { src: string; w: number; h: number } }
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
  // The app's title card: its mark, "Brain dump. AI plans the day." The phone screenshots are on its page.
  // The card is dark on the light site and light on the dark one, so it stands out of either.
  'smart-scheduler': {
    kind: 'shot', src: '/projects/smart-scheduler-cover.png', w: 1351, h: 869,
    dark: { src: '/projects/smart-scheduler-cover-light.png', w: 1352, h: 869 },
  },
  // Two phones on paper-cut shapes, with nothing behind them.
  'chat-lecs': { kind: 'gif', src: '/projects/chat-lecs-shield.webp', still: '/projects/chat-lecs-shield.png', w: 480, h: 480, cutout: true, scale: 0.5 },
  // A pixel-art versus screen: slow, sleepy Bubble against quick Radix. Its anatomy figure is on its page.
  // The owner asked for it 30% smaller than a full five-column tile. Its tile then gave a column to
  // SoundScrapper (the owner wanted that one bigger), so 0.88 of four columns is the same width as
  // before, and 0.7 where the tiles stand one or two to a row, as before.
  'sort-alyzer': { kind: 'shot', src: '/projects/sort-alyzer-cover.webp', w: 1533, h: 888, scale: 0.88, scaleNarrow: 0.7 },
  // The plain screenshot, which is also the first picture on its page. The owner tried a tablet-in-hands
  // picture here (sound-scraper-cover-2.webp, 1808x1562, still on disk) and went back to this one.
  soundscrapper: { kind: 'shot', src: '/projects/sound-scraper-1.png', w: 960, h: 540 },
  // The game window on its own, nothing behind it (the owner's picture, its clear margin trimmed). It
  // stood at 0.6 of its column (it is only 444 px wide); the owner then asked for half that. The picture it replaced
  // (shootit-1.png, the window on a gradient) is still the first picture on its page.
  shootit: { kind: 'shot', src: '/projects/shootit-cover.png', w: 444, h: 490, cutout: true, scale: 0.3 },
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
