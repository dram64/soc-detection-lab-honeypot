import type { ReactNode } from 'react';
import type { GroupId } from '../data/run';
import { num } from '../lib/format';

export function Section({
  id,
  title,
  lede,
  children,
}: {
  id: string;
  title: string;
  lede: ReactNode;
  children: ReactNode;
}) {
  return (
    <section
      id={id}
      aria-labelledby={`${id}-title`}
      className="border-t border-line py-14 sm:py-20"
    >
      <h2
        id={`${id}-title`}
        className="max-w-3xl text-balance font-display text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl"
      >
        {title}
      </h2>
      <p className="mt-4 max-w-2xl leading-relaxed text-muted">{lede}</p>
      <div className="mt-8 sm:mt-10">{children}</div>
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

export function Swatch({ group }: { group: GroupId }) {
  return (
    <span
      aria-hidden="true"
      className="inline-block h-3 w-3 shrink-0 rounded-[3px]"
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
