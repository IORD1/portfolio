# Portfolio (Next.js 16, App Router)

Personal portfolio for Prathmesh Ingole. Plain CSS: tokens, loader, garden and project-page base in
`app/globals.css`, the site's look in `app/site.css`. Light/dark theme via `data-theme` on `<html>`.

## Working rules
- The dev server is usually already running on port 3000. Check before starting another.
- Homepage visuals are judged by screenshot, not by reading code. Use `scripts/shot.mjs`
  (`timeout 120 node scripts/shot.mjs`, needs `puppeteer-core`; env vars documented at the top of
  the file) after every visual change and look at the PNG in `scripts/out/`.
- Do not commit unless asked. Visual work is iterated many times before it lands.
- `npx tsc --noEmit` and `npx next build` must stay clean: Vercel runs the build with type checking.
- Node: `engines.node` in `package.json` (24.x) is what Vercel uses; keep it on a supported major.

## Look
One ink on one paper, after jumyounglee.com: everything written is one colour (`--fg`) on one tinted
ground (`--bg`), in one bold face (Anek Latin) at three sizes (`--small`, `--mid`, `--big` in `app/site.css`).
All other tones are mixed from those two in `app/globals.css`, so the loader and the garden follow.
The colour on a page comes only from the project tiles. No toolbox and no school/job timeline: the user
asked for both to be left out.
- `app/chrome.tsx`: `SiteHeader` (name mark, the sections as one comma-separated line, the email) and
  `SiteFooter`. The theme toggle is the word "Dark"/"Light" in that line; the loader preview is in the footer.
- Homepage (`app/page.tsx`): the introduction at statement size, then "Selected work" and "More projects" as
  loose rows on a twelve-column grid. `SPAN` there sets each tile's width and the layout order. `DROP` starts
  a tile part-way down its neighbour's picture: Animephile and Chat-LECS start where the Ness card begins.
- `app/projects/figures.ts`: per project, its anatomy figures with the flat colour each is printed on
  (`ground`), what its homepage tile shows (`covers`: a real screenshot, a short clip or the figure) and its
  one line (`lines`). A project with neither screenshot nor figure is listed as text only. A screenshot can
  name a second picture for the dark theme (`dark`: Smart Scheduler's card is dark on the light site and light
  on the dark one) and a `scale` to stand narrower than its column, with `scaleNarrow` for the one- and two-to-a-row layouts
  (Sort-Alyzer's versus card: the user asked for it 30% smaller, then for SoundScrapper bigger, so the row is
  4 + 4 + 4 and Sort-Alyzer is 0.88 of four columns, the same width as 0.7 of five). Smart Scheduler, Chat-LECS, NESS and Animephile have no figure at the top of
  their pages: the user had the first three taken off, and Animephile's page was made after that. NESS keeps one of its three (Colour city), untinted, as the last
  entry of its picture strip, and the figures of SoundScrapper (last in its strip) and ShootIt++ (second) were moved into their strips the same way.
  ShootIt++'s tile is the game window alone (`cutout`, at 0.3 of its column: the user asked for half of the 0.6 it first had).
- `app/cover-video.tsx`: a clip as a tile (Animephile). It plays once the page-load gate has gone and the tile
  is half on screen, rests on its last frame for `REST_MS` (8 s), then plays again; off screen it pauses.
  Visitors who asked for less motion get the still (the last frame) and the clip is never loaded.
- `app/figure-tile.tsx`: an anatomy figure (`anatomy/`, recordings in `public/projects/<base>-light.{png,mp4}`)
  multiplied onto its `ground`, so the white card takes the colour. The recording loads and loops once the
  tile is half on screen and pauses off screen. Only the light recordings are used; the dark ones stay on disk.
- `app/projects/[slug]/ScreensGallery.tsx`: the picture strip on a project page and its full-size view. The
  arrows stay at the two ends of the strip whatever picture is in the middle, and the pictures cannot be
  selected (the selection colour tinted them): the user asked for both. An entry with `video` in
  `data/projects.json` is a clip and `src` its still (the launch videos of Smart Scheduler, Chat-LECS, NESS and SoundScrapper; NESS's is the first card, so it starts when the strip comes on screen). With `loop` too it
  is a silent animation that goes round like a GIF while it is the centred card (NESS's Colour city, the machines of SoundScrapper and ShootIt++). A clip
  without `loop` plays once, quietly
  (`LOW_VOLUME`), the first time it is the centred card and on screen; the button on it is for sound and replay.
- Tab icon: `app/icon.svg` is the logo on its light ground, and on the dark one where the browser runs a
  dark scheme (a media query inside the file). `app/favicon.ico` is the light logo, for browsers that do not
  take the SVG; Next refuses an `.ico` whose PNG entries have no alpha channel.
- The earlier looks (the top-down desk scene, then the grey "page as a plate" frame with a hero wall) are gone;
  the desk scene is in git history, the plate theme was never committed.

## Loading screen
`app/loading-screen.tsx`: full-screen overlay (theme-aware) with the shining name logo and
paper flowers blooming frame by frame, one after another (`public/flower/<set>/step-NN.webp`,
sets listed in `FLOWERS` in `app/loader-config.ts`). `PageLoadingGate` shows it (opaque from
the first paint, no fade-in) for a short minimum time and until flower `FLOWER.gateFlower` (3)
is at full bloom; the ◌ button in the homepage footer previews it.
Dev tuner for it (flower size/position/timing, logo scale, shine): `app/loader-tuner.tsx`,
opt-in via `?tune=1` in the URL in dev builds, panel bottom-left. Hard-code pasted configs into
`--flower<n>-*` / `--loader-*` on `:root` in `app/globals.css` and `FLOWER` in `app/loader-config.ts`
(the tuner's "Copy config" JSON keys map 1:1 onto those names).

## Garden
`/garden`: the flower builder (`app/garden/GardenClient.tsx`) and, below it, the planted flowers
as a scroll-driven walk (`app/garden/GardenWalk.tsx`): flowers stand on the top of a big wheel,
come over its far edge small, reach full size (200px) at the front and dissolve into pixels as
the visitor passes. Flat elements with one transform per frame, no WebGL; camera and dissolve
constants are at the top of the file. Dev only: `/garden?demo=70` fills it with random flowers.
