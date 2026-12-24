export const num = (n: number): string => n.toLocaleString('en-US');

/** Share of a whole: one decimal under 10%, whole numbers above, never a false zero. */
export function pct(part: number, whole: number): string {
  const p = (part / whole) * 100;
  if (p > 0 && p < 0.1) return '<0.1%';
  return `${p < 9.95 ? p.toFixed(1) : Math.round(p)}%`;
}

/** "May 14" from an ISO date or timestamp, always in UTC. */
export function day(iso: string): string {
  return new Date(iso).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  });
}

/** Seconds into a session, e.g. "+1.17s". */
export const offset = (ms: number): string => `+${(ms / 1000).toFixed(2)}s`;
