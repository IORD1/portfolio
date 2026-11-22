'use client';

const STORAGE_KEY = 'theme';

/** A word in the header line: it names the theme a click switches to. */
export default function ThemeToggle() {
  const toggle = () => {
    const root = document.documentElement;
    const next = root.getAttribute('data-theme') === 'light' ? 'dark' : 'light';
    root.setAttribute('data-theme', next);
    try {
      localStorage.setItem(STORAGE_KEY, next);
    } catch {
      /* storage unavailable */
    }
  };

  return (
    <button type="button" className="theme-toggle" onClick={toggle} aria-label="Toggle light / dark theme">
      <span className="only-light">Dark</span>
      <span className="only-dark">Light</span>
    </button>
  );
}
