import { useState } from 'react';
import { map } from '../data/map';
import { run } from '../data/run';
import { num } from '../lib/format';
import { BarList, Section } from './ui';

type Measure = 'sessions' | 'ips';

const { countries, totals } = run;
const rank = (m: Measure) => [...countries].sort((a, b) => b[m] - a[m]);
const top = rank('sessions')[0]!;
const topByIps = rank('ips')[0]!;
const topIpsSessionRank = rank('sessions').findIndex((c) => c.code === topByIps.code) + 1;

function BubbleMap({ measure }: { measure: Measure }) {
  const [hover, setHover] = useState<string | null>(null);
  const ranked = rank(measure);
  const max = ranked[0]![measure];
  const radius = (n: number) => Math.max(2.5, 46 * Math.sqrt(n / max));
  const unit = measure === 'ips' ? 'source IPs' : 'sessions';
  return (
    <div>
      <svg
        viewBox={`0 -20 ${map.width} ${map.height + 30}`}
        className="h-auto w-full"
        role="img"
        aria-label={`World map of ${unit} by country. The ranked list has the top values.`}
      >
        <path d={map.land} fill="none" stroke="var(--land)" strokeWidth={5} strokeLinecap="round" />
        {ranked.map((c) => {
          const [x, y] = map.centers[c.code]!;
          return (
            <circle
              key={c.code}
              data-testid={`bubble-${c.code}`}
              cx={x}
              cy={y}
              fill="var(--mark)"
              fillOpacity={0.6}
              stroke="var(--page)"
              strokeWidth={1}
              r={radius(c[measure])}
              style={{ transition: 'r 500ms ease-out' }}
              onMouseEnter={() =>
                setHover(`${c.name}: ${num(c.sessions)} sessions, ${num(c.ips)} IPs`)
              }
              onMouseLeave={() => setHover(null)}
            />
          );
        })}
      </svg>
      <p aria-live="polite" className="mt-3 min-h-[1.5rem] text-sm text-muted">
        {hover ?? `Bigger circles mean more ${unit}.`}
      </p>
    </div>
  );
}

export function Origins() {
  const [measure, setMeasure] = useState<Measure>('sessions');
  return (
    <Section
      id="origins"
      title="The top country was one computer"
      visual={
        <>
          <div
            role="group"
            aria-label="Measure"
            className="mb-4 inline-flex rounded-md border border-line p-1"
          >
            {(
              [
                ['sessions', 'Sessions'],
                ['ips', 'Source IPs'],
              ] as const
            ).map(([m, label]) => (
              <button
                key={m}
                type="button"
                aria-pressed={measure === m}
                onClick={() => setMeasure(m)}
                className={`min-h-[2.25rem] rounded px-4 text-sm font-medium ${
                  measure === m ? 'bg-ink text-page' : 'hover:bg-panel'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
          <BubbleMap measure={measure} />
        </>
      }
    >
      <div className="grid gap-10 lg:grid-cols-2">
        <div className="leading-relaxed">
          <p className="text-lg leading-relaxed">
            By sessions, {top.name} is first with {num(top.sessions)}. All of them came from{' '}
            {top.ips === 1 ? 'a single IP' : `${top.ips} IPs`}. Count IPs instead and{' '}
            {topByIps.code === 'US' ? 'the United States' : topByIps.name} moves from number{' '}
            {topIpsSessionRank} to first, with {num(topByIps.ips)}.
          </p>
          <p className="mt-5 text-sm leading-relaxed text-muted">
            Based on the {num(totals.attributedSessions)} sessions with a recovered source IP, which
            cover {countries.length} countries. The often-quoted figure of 83 countries also counts
            connections that never became a session, using a different location database. Location
            shows where an IP is registered, not where a person is.
          </p>
        </div>
        <BarList
          caption={`Top countries by ${measure === 'ips' ? 'source IPs' : 'sessions'}`}
          rows={rank(measure)
            .slice(0, 8)
            .map((c) => ({ label: c.name, value: c[measure] }))}
        />
      </div>
    </Section>
  );
}
