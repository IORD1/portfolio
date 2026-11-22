import Link from 'next/link';
import LoadingScreenButton from './loading-screen';
import ThemeToggle from './theme-toggle';

export const EMAIL = 'pratham111ingole@gmail.com';

/**
 * The top of every page: the name mark on the left, the sections as one comma-separated line,
 * and the email on the right. It scrolls away with the page.
 */
export function SiteHeader({ current }: { current?: 'garden' }) {
  return (
    <header className="head">
      <Link href="/" className="head-mark" aria-label="Prathmesh Ingole, home" />
      <nav className="head-nav commas" aria-label="Sections">
        <Link href="/#work">Work</Link>
        <Link href="/#more">More projects</Link>
        {/* The garden is not announced yet: its link shows in development only. The page itself is at /garden. */}
        {process.env.NODE_ENV !== 'production' && (
          <Link href="/garden" aria-current={current === 'garden' ? 'page' : undefined}>
            Garden
          </Link>
        )}
        <a href="/Prathmesh_Ingole_Resume.pdf" download>
          Résumé
        </a>
        <ThemeToggle />
      </nav>
      <p className="head-mail">
        My email
        <br />
        <a href={`mailto:${EMAIL}`}>
          <span aria-hidden="true">↳ </span>
          {EMAIL}
        </a>
      </p>
    </header>
  );
}

/** The bottom of every page: the email again, the profiles, and the loading-screen preview. */
export function SiteFooter({ home = false }: { home?: boolean }) {
  return (
    <footer className="foot">
      <p className="say">
        My email{' '}
        <a href={`mailto:${EMAIL}`}>
          <span aria-hidden="true">↳&nbsp;</span>
          {EMAIL}
        </a>
      </p>
      <div className="foot-row">
        <nav className="commas" aria-label="Elsewhere">
          <a href="https://github.com/IORD1" target="_blank" rel="noopener noreferrer">
            GitHub
          </a>
          <a href="https://linkedin.com/in/prathmeshingole" target="_blank" rel="noopener noreferrer">
            LinkedIn
          </a>
          <a href="https://leetcode.com/u/prathmeshingole" target="_blank" rel="noopener noreferrer">
            LeetCode
          </a>
        </nav>
        <p className="foot-note">
          {home && <LoadingScreenButton />}
          <span>© 2026 Prathmesh Ingole, Pune</span>
        </p>
      </div>
    </footer>
  );
}
