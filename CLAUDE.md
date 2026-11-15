# Portfolio (Next.js 16, App Router)

Personal portfolio for Prathmesh Ingole. Plain CSS in `app/globals.css`, light/dark theme
via `data-theme` on `<html>`.

## Working rules
- The dev server is usually already running on port 3000. Check before starting another.
- Homepage visuals are judged by screenshot, not by reading code. Use `scripts/shot.mjs`
  (`timeout 120 node scripts/shot.mjs`, needs `puppeteer-core`; env vars documented at the top of
  the file) after every visual change and look at the PNG in `scripts/out/`.
- Do not commit unless asked. Visual work is iterated many times before it lands.
- `npx tsc --noEmit` and `npx next build` must stay clean: Vercel runs the build with type checking.
- Node: `engines.node` in `package.json` (24.x) is what Vercel uses; keep it on a supported major.

## Homepage hero
`.hero` in `app/page.tsx` is intentionally empty: it fills the rest of the first screen under the
nav (`.fold`). The former top-down desk scene (3D plant and lamp, cutting mat, CSS sun shadows)
was removed because it was GPU-bound on integrated graphics; see git history before this change
if any of it is wanted back.

## Loading screen
`app/loading-screen.tsx`: full-screen overlay (theme-aware) with the shining name logo and
paper flowers blooming frame by frame, one after another (`public/flower/<set>/step-NN.webp`,
sets listed in `FLOWERS` in `app/loader-config.ts`). `PageLoadingGate` shows it (opaque from
the first paint, no fade-in) for a short minimum time and until flower `FLOWER.gateFlower` (3)
is at full bloom; the nav ◌ button previews it.
Dev tuner for it (flower size/position/timing, logo scale, shine): `app/loader-tuner.tsx`,
opt-in via `?tune=1` in the URL in dev builds, panel bottom-left. Hard-code pasted configs into
`--flower<n>-*` / `--loader-*` on `:root` in `app/globals.css` and `FLOWER` in `app/loader-config.ts`
(the tuner's "Copy config" JSON keys map 1:1 onto those names).
