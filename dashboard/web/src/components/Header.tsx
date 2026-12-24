import { useState } from 'react';
import { REPO } from '../data/content';
import { currentTheme, toggleTheme } from '../lib/theme';
import { External } from './ui';

const LINKS = [
  ['attackers', 'Attackers'],
  ['replay', 'Replays'],
  ['detections', 'Detections'],
  ['investigations', 'Investigations'],
  ['origins', 'Origins'],
  ['method', 'Method'],
] as const;

export function Header() {
  const [theme, setTheme] = useState(currentTheme);
  return (
    <header className="sticky top-0 z-20 border-b border-line bg-page">
      <div className="mx-auto flex h-14 max-w-6xl items-center gap-6 px-4 text-sm sm:px-6">
        <a href="#top" className="font-display text-base font-extrabold text-ink no-underline">
          SOC Detection Lab
        </a>
        <nav aria-label="Sections" className="hidden gap-5 lg:flex">
          {LINKS.map(([id, label]) => (
            <a key={id} href={`#${id}`} className="text-muted no-underline hover:text-ink">
              {label}
            </a>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-4">
          <External href={REPO}>GitHub</External>
          <span className="hidden sm:inline">
            <a href="https://desiramirez.com">desiramirez.com</a>
          </span>
          <button
            type="button"
            onClick={() => setTheme(toggleTheme())}
            className="rounded-md border border-line px-2.5 py-1.5 hover:bg-panel"
          >
            {theme === 'dark' ? 'Light' : 'Dark'}
            <span className="sr-only"> theme</span>
          </button>
        </div>
      </div>
    </header>
  );
}
