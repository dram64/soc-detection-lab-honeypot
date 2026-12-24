import { lazy, Suspense, useState } from 'react';
import { run } from '../data/run';
import { num } from '../lib/format';
import { BarList, Section } from './ui';

const WorldMap = lazy(() => import('./WorldMap'));
export type Measure = 'sessions' | 'ips';

const { countries, totals } = run;
const rank = (m: Measure) => [...countries].sort((a, b) => b[m] - a[m]);
const top = rank('sessions')[0]!;
const topByIps = rank('ips')[0]!;
const topIpsSessionRank = rank('sessions').findIndex((c) => c.code === topByIps.code) + 1;

export function Origins() {
  const [measure, setMeasure] = useState<Measure>('sessions');
  return (
    <Section
      id="origins"
      title="The top country was one computer"
      lede={
        <>
          By sessions, {top.name} is first with {num(top.sessions)}. All of them came from{' '}
          {top.ips === 1 ? 'a single IP' : `${top.ips} IPs`}. Count IPs instead and{' '}
          {topByIps.code === 'US' ? 'the United States' : topByIps.name} moves from number{' '}
          {topIpsSessionRank} to first, with {num(topByIps.ips)}. Switch between the two to see how
          much the picture changes.
        </>
      }
    >
      <div
        role="group"
        aria-label="Measure"
        className="inline-flex rounded-md border border-line p-1"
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
      <div className="mt-6 grid items-center gap-10 lg:grid-cols-[3fr_2fr]">
        <Suspense fallback={<div className="aspect-[2/1] w-full rounded-lg bg-panel" />}>
          <WorldMap measure={measure} />
        </Suspense>
        <BarList
          caption={`Top countries by ${measure === 'ips' ? 'source IPs' : 'sessions'}`}
          rows={rank(measure)
            .slice(0, 10)
            .map((c) => ({ label: c.name, value: c[measure] }))}
        />
      </div>
      <p className="mt-6 max-w-3xl text-sm leading-relaxed text-muted">
        Based on the {num(totals.attributedSessions)} sessions with a recovered source IP, which
        cover {countries.length} countries. The often-quoted figure of 83 countries also counts
        connections that never became a session, using a different location database. Location shows
        where an IP is registered, not where a person is.
      </p>
    </Section>
  );
}
