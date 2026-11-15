import { sanitizeSpec, type FlowerSpec } from './flower';

/**
 * The garden: planted flowers, grouped into one bed per season, each in a numbered slot.
 * Shared by the client and the server: types, seasons, validation (`sanitizePlanting`) and slots.
 * Reading and writing the database is in `data.ts` (cached read) and `actions.ts` (server actions).
 */

export type PlatformId = 'github' | 'x' | 'instagram' | 'threads' | 'linkedin';

export const PLATFORMS: { id: PlatformId; label: string; pattern: RegExp; url: (u: string) => string }[] = [
  { id: 'github', label: 'GitHub', pattern: /^[a-z\d](?:[a-z\d]|-(?=[a-z\d])){0,38}$/i, url: (u) => `https://github.com/${u}` },
  { id: 'x', label: 'X', pattern: /^[a-z\d_]{1,15}$/i, url: (u) => `https://x.com/${u}` },
  { id: 'instagram', label: 'Instagram', pattern: /^[a-z\d._]{1,30}$/i, url: (u) => `https://www.instagram.com/${u}` },
  { id: 'threads', label: 'Threads', pattern: /^[a-z\d._]{1,30}$/i, url: (u) => `https://www.threads.net/@${u}` },
  { id: 'linkedin', label: 'LinkedIn', pattern: /^[a-z\d-]{3,100}$/i, url: (u) => `https://www.linkedin.com/in/${u}` },
];

export type Planted = {
  id: string;
  spec: FlowerSpec;
  name: string;
  platform?: PlatformId;
  username?: string;
  season: string; // e.g. "2026-autumn"
  slot: number; // position in the season's bed
  createdAt: string; // ISO date
  pending?: boolean; // planted but not approved yet: only its planter sees it
};

export type PlantResult = { ok: true; flower: Planted } | { ok: false; error: string };

export type PlantInput = Pick<Planted, 'spec' | 'name' | 'platform' | 'username' | 'slot'>;

export const NAME_MAX = 24;

const SEASONS = ['spring', 'summer', 'autumn', 'winter'];

/** Season of a date (northern, by month). December to February is one winter, named for the December's year. */
export function seasonOf(date: Date): string {
  const m = date.getMonth();
  const winter = m === 11 || m <= 1;
  const name = winter ? 'winter' : m <= 4 ? 'spring' : m <= 7 ? 'summer' : 'autumn';
  return `${m <= 1 ? date.getFullYear() - 1 : date.getFullYear()}-${name}`;
}

export function seasonLabel(season: string): string {
  const [year, name] = season.split('-');
  return `${name[0].toUpperCase()}${name.slice(1)} ${year}`;
}

/** Sort key: later seasons are larger. */
export function seasonOrder(season: string): number {
  const [year, name] = season.split('-');
  return Number(year) * 4 + SEASONS.indexOf(name);
}

/** The profile link for a planted flower, or null. Built only from a known platform and a username that fits its pattern. */
export function profileUrl(p: Pick<Planted, 'platform' | 'username'>): string | null {
  const platform = PLATFORMS.find((x) => x.id === p.platform);
  if (!platform || !p.username || !platform.pattern.test(p.username)) return null;
  return platform.url(p.username);
}

/** Validate what a visitor submits. Returns the cleaned input, or a message saying what is wrong. */
export function sanitizePlanting(input: PlantInput): { ok: true; value: PlantInput } | { ok: false; error: string } {
  const name = String(input.name ?? '').replace(/[\u0000-\u001f\u007f]/g, '').replace(/\s+/g, ' ').trim();
  if (!name) return { ok: false, error: 'Add a name for your flower.' };
  if (name.length > NAME_MAX) return { ok: false, error: `Keep the name to ${NAME_MAX} characters.` };

  const username = String(input.username ?? '').trim().replace(/^@/, '');
  let platform: PlatformId | undefined;
  if (input.platform && username) {
    const p = PLATFORMS.find((x) => x.id === input.platform);
    if (!p) return { ok: false, error: 'Pick a platform from the list.' };
    if (!p.pattern.test(username)) return { ok: false, error: `That doesn't look like a ${p.label} username.` };
    platform = p.id;
  } else if (input.platform && !username) {
    return { ok: false, error: 'Add your username, or switch the link off.' };
  }

  if (!Number.isInteger(input.slot) || input.slot < 0 || input.slot > 9999) return { ok: false, error: 'Pick a spot in the garden.' };

  return { ok: true, value: { spec: sanitizeSpec(input.spec), name, platform, username: platform ? username : undefined, slot: input.slot } };
}

/* ---------- beds and slots ---------- */

const BED_STEP = 12; // a bed grows by this many slots at a time

/** How many slots a bed shows, given its taken slots: always at least one free stretch beyond the furthest one. */
export function bedSize(taken: number[]): number {
  const furthest = taken.reduce((m, slot) => Math.max(m, slot), -1);
  return Math.max(BED_STEP * 2, Math.ceil((furthest + 1 + BED_STEP) / BED_STEP) * BED_STEP);
}

/** Up to `count` free slots to offer a visitor, picked at random from the bed. */
export function offerSlots(taken: number[], count = 3, rand: () => number = Math.random): number[] {
  const used = new Set(taken);
  const free: number[] = [];
  for (let i = 0; i < bedSize(taken); i++) if (!used.has(i)) free.push(i);
  const out: number[] = [];
  while (out.length < count && free.length) out.push(free.splice(Math.floor(rand() * free.length), 1)[0]);
  return out.sort((x, y) => x - y);
}

/* ---------- this visitor's own flowers ---------- */

const MINE_KEY = 'garden:mine';

/** Ids of the flowers planted from this browser, so the visitor still sees theirs while it waits for approval. */
export function myFlowerIds(): string[] {
  try {
    const raw = JSON.parse(localStorage.getItem(MINE_KEY) ?? '[]');
    return Array.isArray(raw) ? raw.filter((x) => typeof x === 'string').slice(-20) : [];
  } catch {
    return [];
  }
}

export function saveMyFlowerIds(ids: string[]) {
  try {
    localStorage.setItem(MINE_KEY, JSON.stringify(ids.slice(-20)));
  } catch {
    /* storage unavailable: the flower is still planted, the visitor just won't see it until it is approved */
  }
}
