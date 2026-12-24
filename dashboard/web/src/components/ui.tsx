import type { ReactNode } from 'react';
import type { GroupId } from '../data/run';
import { num } from '../lib/format';

/** Every section reads in the same order: title, picture, then explanation and detail. */
export function Section({
  id,
  title,
  visual,
  children,
}: {
  id: string;
  title: string;
  visual: ReactNode;
  children: ReactNode;
}) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="border-t border-line">
      <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 sm:py-20">
        <h2
          id={`${id}-title`}
          className="max-w-4xl text-balance font-display text-3xl font-extrabold leading-tight tracking-tight sm:text-5xl sm:leading-[1.05]"
        >
          {title}
        </h2>
        <div className="mt-8 sm:mt-10">{visual}</div>
        <div className="mt-10">{children}</div>
      </div>
    </section>
  );
}

export function External({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noreferrer">
      {children}
    </a>
  );
}

export function Swatch({ group, round = false }: { group: GroupId; round?: boolean }) {
  return (
    <span
      aria-hidden="true"
      className={`inline-block h-3 w-3 shrink-0 ${round ? 'rounded-full' : 'rounded-[3px]'}`}
      style={{ background: `var(--g-${group})` }}
    />
  );
}

/** Ranked bars: label, bar and value on one row, so nothing depends on hover. */
export function BarList({
  rows,
  mono = false,
  caption,
}: {
  rows: { label: string; value: number }[];
  mono?: boolean;
  caption: string;
}) {
  const max = Math.max(...rows.map((r) => r.value));
  return (
    <ol aria-label={caption} className="space-y-2">
      {rows.map((r) => (
        <li
          key={r.label}
          className="grid grid-cols-[8.5rem_1fr_3.75rem] items-center gap-3 text-sm sm:grid-cols-[9.5rem_1fr_4rem]"
        >
          <span className={`truncate ${mono ? 'font-mono' : ''}`} title={r.label}>
            {r.label}
          </span>
          <span className="h-3">
            <span
              className="block h-full min-w-[2px] rounded-r bg-mark"
              style={{ width: `${(r.value / max) * 100}%` }}
            />
          </span>
          <span className="text-right tabular-nums">{num(r.value)}</span>
        </li>
      ))}
    </ol>
  );
}
