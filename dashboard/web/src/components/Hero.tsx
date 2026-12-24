import { NAMED_GROUPS, run, sumGroups } from '../data/run';
import { num, pct } from '../lib/format';

const { totals, alerts, groups } = run;
const namedSessions = groups
  .filter((g) => NAMED_GROUPS.includes(g.id))
  .reduce((n, g) => n + g.sessions, 0);

const STATS: [string, string][] = [
  [num(totals.events), 'events recorded'],
  [num(totals.sessions), 'attack sessions'],
  [num(totals.ingressIps), 'source IPs'],
  [num(alerts.total), 'alerts from 8 rules'],
  ['4', 'written investigations'],
];

export function Hero() {
  return (
    <div id="top" className="pb-14 pt-12 sm:pb-16 sm:pt-20">
      <h1 className="max-w-4xl text-balance font-display text-4xl font-extrabold leading-[1.05] tracking-tight sm:text-6xl">
        Five groups did most of the attacking.
      </h1>
      <p className="mt-6 max-w-2xl text-lg leading-relaxed text-muted">
        In May 2026 I left a decoy SSH server open to the internet for 14 days and recorded everyone
        who tried to break in. Five groups account for {pct(namedSessions, totals.sessions)} of the
        sessions and {pct(sumGroups(alerts.groups), alerts.total)} of the alerts. This is who they
        were, what they did, and how I detected them.
      </p>
      <dl className="mt-10 grid grid-cols-2 gap-x-6 gap-y-6 sm:grid-cols-3 lg:grid-cols-5">
        {STATS.map(([value, label]) => (
          <div key={label} className="flex flex-col-reverse justify-end">
            <dt className="mt-1 text-sm text-muted">{label}</dt>
            <dd className="text-2xl font-semibold tracking-tight sm:text-3xl">{value}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
