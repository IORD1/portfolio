import type { Metadata } from 'next';
import { SiteHeader } from '../chrome';
import GardenClient from './GardenClient';
import { getGarden } from './data';

export const metadata: Metadata = {
  title: 'Garden — Prathmesh Ingole',
  description: 'Fold a paper flower and plant it in the garden for the next visitor to find.',
};

export default async function GardenPage() {
  const garden = await getGarden();
  return (
    <>
      <div className="site">
        <SiteHeader current="garden" />
      </div>

      <GardenClient {...garden} />
    </>
  );
}
