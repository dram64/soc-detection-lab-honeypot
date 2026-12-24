import { run, type GroupId } from '../data/run';

const CELL = 10;

/** One square per hour of the run: a row per day, midnight to midnight UTC. */
export function Fingerprint({ group }: { group: GroupId }) {
  const hours = run.hours[group];
  const max = Math.max(...hours);
  return (
    <svg
      viewBox={`0 0 ${24 * CELL} ${(hours.length / 24) * CELL}`}
      className="block h-auto w-full"
      aria-hidden="true"
    >
      {hours.map((n, i) => (
        <rect
          key={i}
          x={(i % 24) * CELL + 0.75}
          y={Math.floor(i / 24) * CELL + 0.75}
          width={CELL - 1.5}
          height={CELL - 1.5}
          rx={1.5}
          fill={n ? `var(--g-${group})` : 'var(--land)'}
          fillOpacity={n ? 0.3 + 0.7 * Math.sqrt(n / max) : 0.6}
        />
      ))}
    </svg>
  );
}
