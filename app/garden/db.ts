import { sanitizeSpec } from './flower';
import type { Planted, PlatformId } from './garden';

/**
 * Server-only access to the `garden_flowers` table (Supabase, over its REST API: no client
 * library needed). The table has row level security on and no policies, so only the secret
 * key can read or write it: it must never reach the browser.
 *
 * Env: SUPABASE_URL, SUPABASE_SECRET_KEY (.env.local in dev, project settings on Vercel).
 */
const URL_ = process.env.SUPABASE_URL?.replace(/\/$/, '');
const KEY = process.env.SUPABASE_SECRET_KEY;

export const gardenConfigured = Boolean(URL_ && KEY);
export const GARDEN_TAG = 'garden';
export const COLUMNS = 'id,spec,name,platform,username,season,slot,approved,created_at';

/** Value that salts the visitor-address hash (never leaves the server). */
export const hashSalt = KEY ?? '';

export function db(query: string, init: RequestInit & { next?: { revalidate?: number; tags?: string[] } } = {}) {
  return fetch(`${URL_}/rest/v1/garden_flowers${query}`, {
    ...init,
    headers: { apikey: KEY!, Authorization: `Bearer ${KEY}`, 'Content-Type': 'application/json', ...init.headers },
  });
}

type Row = { id: string; spec: unknown; name: string; platform: PlatformId | null; username: string | null; season: string; slot: number; approved: boolean; created_at: string };

export function toPlanted(row: Row): Planted {
  return {
    id: row.id,
    spec: sanitizeSpec(row.spec),
    name: row.name,
    platform: row.platform ?? undefined,
    username: row.username ?? undefined,
    season: row.season,
    slot: row.slot,
    createdAt: row.created_at,
    ...(row.approved ? {} : { pending: true }),
  };
}
