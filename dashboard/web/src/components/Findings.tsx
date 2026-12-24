import { GROUPS, investigation } from '../data/content';
import { run, sumGroups, NAMED_GROUPS, type GroupId } from '../data/run';
import { day, num, pct } from '../lib/format';
import { Fingerprint } from './Fingerprint';
import { External, Section, Swatch } from './ui';

const { groups, alerts, totals } = run;
const ORDER: GroupId[] = ['validator', 'implant', 'redtail', 'pfcloud', 'unmanaged'];
const named = groups.filter((g) => NAMED_GROUPS.includes(g.id)).reduce((n, g) => n + g.sessions, 0);

function Finding({ id, onShow }: { id: GroupId; onShow: (hour: number) => void }) {
  const group = groups.find((g) => g.id === id)!;
  const text = GROUPS[id];
  const facts: [string, string][] = [
    ['Attacks', num(group.sessions)],
    ['Source IPs', num(group.ips)],
    ['Alerts', num(alerts.groups[id] ?? 0)],
  ];
  return (
    <article
      aria-labelledby={`finding-${id}`}
      className="grid gap-x-16 gap-y-8 border-t border-line py-12 lg:grid-cols-[3fr_2fr]"
    >
      <div>
        <p className="flex items-center gap-2.5 text-sm font-medium">
          <Swatch group={id} round />
          {text.name}
        </p>
        <h3
          id={`finding-${id}`}
          className="mt-3 text-balance font-display text-2xl font-extrabold leading-tight tracking-tight sm:text-3xl"
        >
          {text.finding}
        </h3>
        <p className="mt-4 max-w-[38rem] text-lg leading-relaxed">{text.what}</p>
        <p className="mt-3 max-w-[38rem] leading-relaxed text-muted">{text.so}</p>
        <p className="mt-5 flex flex-wrap gap-x-6 gap-y-2">
          <button
            type="button"
            onClick={() => onShow(text.moment!)}
            className="font-medium underline underline-offset-4"
          >
            See it on the globe
          </button>
          {text.investigation && (
            <External href={investigation(text.investigation).url}>
              Read the investigation ({text.investigation})
            </External>
          )}
        </p>
      </div>
      <div>
        <dl className="grid grid-cols-3 gap-4">
          {facts.map(([k, v]) => (
            <div key={k} className="flex flex-col-reverse justify-end">
              <dt className="text-sm text-muted">{k}</dt>
              <dd className="font-display text-2xl font-extrabold tabular-nums">{v}</dd>
            </div>
          ))}
        </dl>
        <div className="mt-6">
          <Fingerprint group={id} />
        </div>
        <p className="mt-2 text-sm text-muted">
          {day(group.first)} to {day(group.last)}. Each square is an hour, each row a day.
        </p>
      </div>
    </article>
  );
}

export function Findings({ onShow }: { onShow: (hour: number) => void }) {
  return (
    <Section
      id="findings"
      title="What I found"
      visual={
        <p className="max-w-3xl text-lg leading-relaxed sm:text-xl sm:leading-relaxed">
          I sorted {num(totals.sessions)} attacks by the tools and networks behind them. Five groups
          made {pct(named, totals.sessions)} of the attacks and set off{' '}
          {pct(sumGroups(alerts.groups), alerts.total)} of the {num(alerts.total)} alerts.
        </p>
      }
    >
      {ORDER.map((id) => (
        <Finding key={id} id={id} onShow={onShow} />
      ))}
      <p className="max-w-3xl border-t border-line pt-6 text-sm leading-relaxed text-muted">
        Groups are my own labels for traffic that shares tools or a network. They are not confirmed
        actors.
      </p>
    </Section>
  );
}
