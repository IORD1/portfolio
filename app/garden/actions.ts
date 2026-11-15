'use server';

import { createHash } from 'node:crypto';
import { updateTag } from 'next/cache';
import { headers } from 'next/headers';
import { COLUMNS, GARDEN_TAG, db, gardenConfigured, hashSalt, toPlanted } from './db';
import { sanitizePlanting, seasonOf, type PlantInput, type PlantResult, type Planted } from './garden';

const PER_HOUR = process.env.NODE_ENV === 'development' ? 50 : 3; // flowers one visitor address may plant per hour (loose in dev for testing)
const MAX_PENDING = 300; // unapproved flowers the garden will hold before it stops taking more

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Plant a flower. It is saved unapproved: public once `approved` is set in the database. */
export async function plantFlower(input: PlantInput): Promise<PlantResult> {
  if (!gardenConfigured) return { ok: false, error: "The garden isn't open yet. Try again later." };
  const clean = sanitizePlanting(input);
  if (!clean.ok) return clean;

  try {
    // Only a salted hash of the address is stored, and only to limit how fast one visitor can plant.
    const address = (await headers()).get('x-forwarded-for')?.split(',')[0].trim() || 'unknown';
    const ipHash = createHash('sha256').update(`${address}:${hashSalt}`).digest('hex');
    const hourAgo = new Date(Date.now() - 3600_000).toISOString();

    const [recent, pending] = await Promise.all([
      db(`?select=id&ip_hash=eq.${ipHash}&created_at=gte.${encodeURIComponent(hourAgo)}&limit=${PER_HOUR}`, { cache: 'no-store' }),
      db(`?select=id&approved=eq.false&limit=1&offset=${MAX_PENDING}`, { cache: 'no-store' }),
    ]);
    if (!recent.ok || !pending.ok) throw new Error(`garden check failed: ${recent.status} ${pending.status}`);
    if ((await recent.json()).length >= PER_HOUR) return { ok: false, error: "You've planted a few already. Come back in an hour." };
    if ((await pending.json()).length > 0) return { ok: false, error: 'The garden is full for now. Try again in a few days.' };

    const { spec, name, platform, username, slot } = clean.value;
    const res = await db(`?select=${COLUMNS}`, {
      method: 'POST',
      cache: 'no-store',
      headers: { Prefer: 'return=representation' },
      body: JSON.stringify({ spec, name, platform: platform ?? null, username: username ?? null, slot, season: seasonOf(new Date()), ip_hash: ipHash }),
    });
    if (res.status === 409) return { ok: false, error: 'That spot was just taken. Pick another.' };
    if (!res.ok) throw new Error(`garden insert failed: ${res.status} ${await res.text()}`);

    updateTag(GARDEN_TAG);
    return { ok: true, flower: toPlanted((await res.json())[0]) };
  } catch (e) {
    console.error(e);
    return { ok: false, error: 'Could not plant your flower. Try again in a moment.' };
  }
}

/** The visitor's own flowers by id (ids are unguessable), so they see theirs while it waits for approval. */
export async function getMyFlowers(ids: string[]): Promise<Planted[]> {
  const valid = Array.isArray(ids) ? ids.filter((id) => typeof id === 'string' && UUID.test(id)).slice(0, 20) : [];
  if (!gardenConfigured || !valid.length) return [];
  try {
    const res = await db(`?select=${COLUMNS}&id=in.(${valid.join(',')})`, { cache: 'no-store' });
    if (!res.ok) throw new Error(`garden read failed: ${res.status}`);
    return (await res.json()).map(toPlanted);
  } catch (e) {
    console.error(e);
    return [];
  }
}
