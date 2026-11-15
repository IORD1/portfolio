import { COLUMNS, GARDEN_TAG, db, gardenConfigured, toPlanted } from './db';
import { seasonOf, type Planted } from './garden';

export type GardenData = {
  season: string; // the bed new flowers go into
  flowers: Planted[]; // approved flowers, oldest first
  taken: number[]; // slots in this season's bed that are taken, including flowers waiting for approval
};

/**
 * The public garden. Cached for five minutes and refreshed when someone plants (GARDEN_TAG),
 * so visitors read the page without each of them querying the database.
 */
export async function getGarden(): Promise<GardenData> {
  const season = seasonOf(new Date());
  if (!gardenConfigured) return { season, flowers: [], taken: [] };
  const next = { revalidate: 300, tags: [GARDEN_TAG] };
  try {
    const [flowers, taken] = await Promise.all([
      db(`?select=${COLUMNS}&approved=eq.true&order=created_at.asc&limit=2000`, { next }),
      db(`?select=slot&season=eq.${season}&limit=10000`, { next }),
    ]);
    if (!flowers.ok || !taken.ok) throw new Error(`garden read failed: ${flowers.status} ${taken.status}`);
    return {
      season,
      flowers: (await flowers.json()).map(toPlanted),
      taken: (await taken.json()).map((r: { slot: number }) => r.slot),
    };
  } catch (e) {
    console.error(e);
    return { season, flowers: [], taken: [] };
  }
}
