import Image from 'next/image';
import Link from 'next/link';
import type { CSSProperties, ReactNode } from 'react';
import { SiteFooter, SiteHeader } from './chrome';
import CoverVideo from './cover-video';
import FigureTile from './figure-tile';
import { PageLoadingGate } from './loading-screen';
import { covers, figuresOf, lines } from './projects/figures';
import { selectedWork, sideQuests, type Project } from './projects/projects-data';

/** Repos a visitor cannot open (see anatomy/projects.md). */
const PRIVATE_REPOS = new Set(['shootit']);
/** Projects whose `links.github` is only the profile, not a repo of their own. */
const isProfileLink = (href?: string) => !href || /github\.com\/[^/]+\/?$/.test(href);

const short = (p: Project) => p.navTitle ?? p.name;

/**
 * The first section, row by row: which project stands where and how many of the twelve columns it
 * takes. A row is the tiles that add up to twelve: 5 + 4 + 3, then 4 + 4 + 4, then 6 and the
 * closing note. Projects come from either list in data/projects.json, in this order and not the
 * data's, so that every row has a dark screenshot next to a tile of flat colour. Only the ones
 * with a page of their own link to it; the others open their repository.
 */
const FRONT: [slug: string, span: number][] = [
  ['ness', 5],
  ['animephile', 4],
  ['chat-lecs', 3],
  ['smart-scheduler', 4],
  ['sort-alyzer', 4],
  ['soundscrapper', 4],
  ['shootit', 6],
];
/** Width of a pictured project in the second section. */
const QUEST_SPAN = 4;
const SPAN = new Map(FRONT);
/**
 * Tiles that start part-way down the picture of a tile in their row instead of level with it:
 * `at` is how far down that picture (0.5 is its middle; 0.156 is where the Ness card begins
 * under its phone).
 */
const DROP: Record<string, { beside: string; at: number }> = {
  animephile: { beside: 'ness', at: 0.156 },
  'chat-lecs': { beside: 'ness', at: 0.156 },
};
/** When the tiles go two to a row: the second tile of each row, with the one it stands beside. */
const PAIRED = new Map<string, string>();
{
  let first: string | undefined;
  for (const [slug, span] of FRONT) {
    if (span >= 6) first = undefined; // a wide tile takes a row to itself
    else if (first) {
      PAIRED.set(slug, first);
      first = undefined;
    } else first = slug;
  }
}

/**
 * The top margin that starts a tile part-way down its neighbour's picture: `--drop` for the
 * twelve-column rows, `--drop-even` for two tiles to a row (app/site.css), where it applies only
 * if the two still share a row. A percentage in a margin is of the tile's own width, so the
 * neighbour's width is worked out from that: `other / span` of it, plus the share of a gap the
 * two differ by.
 */
function dropOf(slug: string, span: number) {
  const d = DROP[slug];
  if (!d) return undefined;
  const c = covers[d.beside];
  if (!c || c.kind === 'figure') return undefined;
  const other = SPAN.get(d.beside) ?? QUEST_SPAN;
  const part = (d.at * c.h) / c.w; // the drop as a share of the neighbour's width
  return {
    '--drop': `calc(${((part * other * 100) / span).toFixed(3)}% + ${((part * (other - span)) / span).toFixed(4)} * var(--gap))`,
    '--drop-even': PAIRED.get(slug) === d.beside ? `${(part * 100).toFixed(3)}%` : '0px',
  };
}

const everything = [...selectedWork, ...sideQuests];
// The front rows, then any selected work the table above does not name yet.
const front = [
  ...FRONT.map(([slug]) => everything.find((p) => p.slug === slug)).filter((p): p is Project => !!p),
  ...selectedWork.filter((p) => !SPAN.has(p.slug)),
];
const quests = sideQuests.filter((p) => !SPAN.has(p.slug));

/** A project as the site mentions it: its picture if it has one, its name, and one line. */
function Work({ p, href }: { p: Project; href?: string }) {
  const span = SPAN.get(p.slug) ?? QUEST_SPAN;
  const cover = covers[p.slug];
  // A screenshot can be shown narrower than its column (`scale` in app/projects/figures.ts), and by
  // another share where the tiles stand one or two to a row (`scaleNarrow`; the widths are in app/site.css).
  const shrink = cover?.kind === 'shot' ? (cover.scale ?? 1) : 1;
  const shrinkNarrow = cover?.kind === 'shot' ? (cover.scaleNarrow ?? shrink) : 1;
  const vw = (share: number, by: number) => `${Math.round(share * by)}vw`;
  const sizes = `(max-width: 700px) ${vw(100, shrinkNarrow)}, (max-width: 1000px) ${vw(50, shrinkNarrow)}, ${vw((span / 12) * 100, shrink)}`;
  const fig = figuresOf(p.slug)[0];

  let art: ReactNode = null;
  if (cover?.kind === 'shot') {
    // With a picture for the dark theme, both are in the page and the theme shows one (`only-light`,
    // `only-dark` in app/site.css). They load lazily, so the hidden one is not fetched.
    art = cover.dark ? (
      <>
        <Image className="only-light" src={cover.src} alt="" width={cover.w} height={cover.h} sizes={sizes} />
        <Image className="only-dark" src={cover.dark.src} alt="" width={cover.dark.w} height={cover.dark.h} sizes={sizes} />
      </>
    ) : (
      <Image src={cover.src} alt="" width={cover.w} height={cover.h} sizes={sizes} />
    );
  } else if (cover?.kind === 'gif') {
    // An animated GIF is served as it is. Visitors who asked for less motion get its still frame.
    art = (
      <picture style={cover.scale ? { width: `${cover.scale * 100}%` } : undefined}>
        <source srcSet={cover.still} media="(prefers-reduced-motion: reduce)" />
        <img src={cover.src} alt="" width={cover.w} height={cover.h} loading="lazy" decoding="async" />
      </picture>
    );
  } else if (cover?.kind === 'video') {
    art = <CoverVideo src={cover.src} still={cover.still} w={cover.w} h={cover.h} />;
  } else if (fig) {
    art = <FigureTile fig={fig} sizes={sizes} />;
  }

  const body = (
    <>
      {art && (
        <span
          className={`work-art${(cover?.kind === 'shot' || cover?.kind === 'gif') && cover.cutout ? ' is-cutout' : ''}`}
          style={
            shrink < 1 || shrinkNarrow < 1
              ? ({ '--art': `${shrink * 100}%`, '--art-narrow': `${shrinkNarrow * 100}%` } as CSSProperties)
              : undefined
          }
        >
          {art}
        </span>
      )}
      <span className="work-name">{short(p)}</span>
      <span className="work-line">{lines[p.slug] ?? p.card.description}</span>
    </>
  );
  const drop = dropOf(p.slug, span);
  const props = {
    className: `work${art ? '' : ' is-text'}${span >= 6 ? ' is-wide' : ''}${drop ? ' is-dropped' : ''}`,
    style: { '--span': span, ...drop } as CSSProperties,
  };

  if (!href) return <div {...props}>{body}</div>;
  if (href.startsWith('/')) {
    return (
      <Link href={href} {...props}>
        {body}
      </Link>
    );
  }
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" {...props}>
      {body}
    </a>
  );
}

export default function Home() {
  const pictured = quests.filter((p) => covers[p.slug] || figuresOf(p.slug).length > 0);
  const textOnly = quests.filter((p) => !pictured.includes(p));
  const repoOf = (p: Project) =>
    PRIVATE_REPOS.has(p.slug) || isProfileLink(p.links?.github) ? undefined : p.links?.github;
  const linkOf = (p: Project) => (p.page ? `/projects/${p.slug}` : repoOf(p));

  return (
    <>
      {/* Covers the page while it loads */}
      <PageLoadingGate />

      <div className="site">
        <SiteHeader />

        <main>
          <div className="intro">
            <h1 className="say">
              Hi! I&apos;m Prathmesh Ingole, a software engineer in Pune. Developing products at SuretyNow.
            </h1>
            <p className="say">
              I build whatever sounds fun: neighborhood ranking, a 2D shooter, encryption, servers, and a lot of tools
              for myself which I self-host.
            </p>
          </div>

          {/* SELECTED WORK: the pictured projects, laid out by FRONT */}
          <section id="work" className="block">
            <h2 className="tabs commas">
              <span>Selected work</span>
              <a href="#more">More projects</a>
            </h2>
            <div className="works">
              {front.map((p) => (
                <Work key={p.slug} p={p} href={linkOf(p)} />
              ))}
              <a
                href="https://github.com/IORD1?tab=repositories"
                target="_blank"
                rel="noopener noreferrer"
                className="work is-text is-last"
              >
                <span className="work-name">Everything else</span>
                <span className="work-line">
                  The rest of the repositories are on GitHub <span aria-hidden="true">↗</span>
                </span>
              </a>
            </div>
          </section>

          {/* MORE PROJECTS: smaller builds (`sideQuests` in the data); the ones with no picture yet are a plain list */}
          <section id="more" className="block">
            <h2 className="tabs commas">
              <a href="#work">Selected work</a>
              <span>More projects</span>
            </h2>
            <div className="works">
              {pictured.map((p) => (
                <Work key={p.slug} p={p} href={linkOf(p)} />
              ))}
              <div className="others">
                {textOnly.map((p) => (
                  <Work key={p.slug} p={p} href={linkOf(p)} />
                ))}
              </div>
            </div>
          </section>
        </main>

        <SiteFooter home />
      </div>
    </>
  );
}
