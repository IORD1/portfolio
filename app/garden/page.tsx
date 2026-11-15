import type { Metadata } from 'next';
import Link from 'next/link';
import ThemeToggle from '../theme-toggle';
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
      <nav className="nav">
        <Link href="/" className="nav-name">
          Prathmesh Ingole
        </Link>
        <div className="nav-links">
          <Link href="/#work">Projects</Link>
          <Link href="/#stack">Toolbox</Link>
          <Link href="/#journey">Quest log</Link>
          <Link href="/garden" aria-current="page">
            Garden
          </Link>
        </div>
        <div className="nav-cta">
          <ThemeToggle />
          <a href="mailto:pratham111ingole@gmail.com" className="btn btn-primary">
            Email me
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
              <path d="M7 17 17 7" />
              <path d="M8 7h9v9" />
            </svg>
          </a>
        </div>
      </nav>

      <GardenClient {...garden} />
    </>
  );
}
