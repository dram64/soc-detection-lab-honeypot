import { useState } from 'react';
import { GROUPS, investigation } from '../data/content';
import { run, type Group, type GroupId } from '../data/run';
import { day, num, pct } from '../lib/format';
import { External, Section, Swatch } from './ui';

const { days, groups, alerts, totals } = run;
const MAX_DAY = Math.max(...days.map((d) => d.total));
const AXIS_TOP = Math.ceil(MAX_DAY / 20000) * 20000;
const byId = (id: GroupId) => groups.find((g) => g.id === id)!;
const validator = byId('validator');
const redtail = byId('redtail');

function Timeline({ selected }: { selected: GroupId }) {
  const [active, setActive] = useState<number | null>(null);
  const shown = active === null ? null : days[active]!;
  return (
    <figure>
      <figcaption className="flex min-h-[3rem] flex-wrap items-baseline justify-between gap-x-6 text-sm">
        <span className="font-semibold">Events per day in May, by group</span>
        <span aria-live="polite" className="text-muted">
          {shown ? (
            <>
              <strong className="font-semibold text-ink">{day(shown.date)}</strong>:{' '}
              {num(shown.total)} events, {num(shown.groups[selected] ?? 0)} from{' '}
              {GROUPS[selected].name}
            </>
          ) : (
            'Select a day for its numbers'
          )}
        </span>
      </figcaption>
      <div className="flex gap-3">
        <div
          aria-hidden="true"
          className="flex h-64 flex-col justify-between text-right text-xs tabular-nums text-muted sm:h-80"
        >
          {[1, 0.75, 0.5, 0.25, 0].map((f) => (
            <span key={f} className="-my-2">
              {f === 0 ? '0' : `${(AXIS_TOP * f) / 1000}K`}
            </span>
          ))}
        </div>
        <div className="min-w-0 flex-1">
          <div className="relative h-64 sm:h-80">
            {[0, 25, 50, 75].map((top) => (
              <div
                key={top}
                aria-hidden="true"
                className="absolute inset-x-0 border-t border-line"
                style={{ top: `${top}%` }}
              />
            ))}
            <p className="absolute left-0 top-3 w-[48%] text-right text-xs leading-snug sm:text-sm">
              <strong className="font-semibold">May 14–15:</strong> two machines sent{' '}
              {num(validator.events)} events while testing root passwords
            </p>
            <div className="absolute inset-0 flex items-end gap-[3px] border-b border-muted sm:gap-1.5">
              {days.map((d, i) => (
                <button
                  key={d.date}
                  type="button"
                  aria-label={`${day(d.date)}: ${num(d.total)} events`}
                  onMouseEnter={() => setActive(i)}
                  onMouseLeave={() => setActive(null)}
                  onFocus={() => setActive(i)}
                  onBlur={() => setActive(null)}
                  onClick={() => setActive(i)}
                  className="group flex h-full min-w-0 flex-1 cursor-default flex-col justify-end"
                >
                  <span
                    className="mx-auto flex w-full max-w-[2rem] flex-col-reverse gap-[2px] overflow-hidden rounded-t group-hover:brightness-110"
                    style={{ height: `${(d.total / AXIS_TOP) * 100}%` }}
                  >
                    {groups.map((g) =>
                      d.groups[g.id] ? (
                        <span
                          key={g.id}
                          className="block w-full transition-opacity"
                          style={{
                            flex: `${d.groups[g.id]} 0 0`,
                            background: `var(--g-${g.id})`,
                            opacity: g.id === selected ? 1 : 0.35,
                          }}
                        />
                      ) : null,
                    )}
                  </span>
                </button>
              ))}
            </div>
          </div>
          <div aria-hidden="true" className="mt-2 flex gap-[3px] text-xs text-muted sm:gap-1.5">
            {days.map((d, i) => (
              <span key={d.date} className="min-w-0 flex-1 whitespace-nowrap">
                <span className={`flex justify-center ${i % 3 ? 'invisible sm:visible' : ''}`}>
                  {i % 3 === 0 && (
                    <span className="hidden sm:inline">{day(d.date).split(' ')[0]}&nbsp;</span>
                  )}
                  {Number(d.date.slice(8))}
                </span>
              </span>
            ))}
          </div>
        </div>
      </div>
    </figure>
  );
}

function ShareBar({ part, whole, group }: { part: number; whole: number; group: GroupId }) {
  return (
    <span className="flex items-center gap-2">
      <span className="hidden h-3 w-24 sm:block lg:w-40">
        <span
          className="block h-full min-w-[2px] rounded-r"
          style={{ width: `${(part / whole) * 100}%`, background: `var(--g-${group})` }}
        />
      </span>
      <span className="tabular-nums">{pct(part, whole)}</span>
    </span>
  );
}

function GroupTable({
  selected,
  onSelect,
}: {
  selected: GroupId;
  onSelect: (id: GroupId) => void;
}) {
  return (
    <table className="w-full border-collapse text-left text-sm">
      <caption className="sr-only">Sessions, events and alerts by group</caption>
      <thead className="text-muted">
        <tr className="border-b border-line [&>th]:py-2 [&>th]:pr-3 [&>th]:font-medium">
          <th scope="col">Group</th>
          <th scope="col" className="hidden text-right md:table-cell">
            Sessions
          </th>
          <th scope="col" className="hidden text-right md:table-cell">
            IPs
          </th>
          <th scope="col" className="sm:pl-6">
            Share of events
          </th>
          <th scope="col">Share of alerts</th>
        </tr>
      </thead>
      <tbody>
        {groups.map((g) => (
          <tr
            key={g.id}
            className={`border-b border-line [&>*]:py-1 [&>*]:pr-3 ${g.id === selected ? 'bg-panel' : ''}`}
          >
            <th scope="row" className="font-medium">
              <button
                type="button"
                aria-pressed={g.id === selected}
                onClick={() => onSelect(g.id)}
                className="flex min-h-[2.5rem] w-full items-center gap-2.5 pl-2 text-left hover:underline"
              >
                <Swatch group={g.id} />
                {GROUPS[g.id].name}
              </button>
            </th>
            <td className="hidden text-right tabular-nums md:table-cell">{num(g.sessions)}</td>
            <td className="hidden text-right tabular-nums md:table-cell">
              {g.ips ? num(g.ips) : 'unknown'}
            </td>
            <td className="sm:pl-6">
              <ShareBar part={g.events} whole={totals.events} group={g.id} />
            </td>
            <td>
              <ShareBar part={alerts.groups[g.id] ?? 0} whole={alerts.total} group={g.id} />
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function Profile({ group }: { group: Group }) {
  const text = GROUPS[group.id];
  const facts: [string, string][] = [
    ['Seen', `${day(group.first)} to ${day(group.last)}`],
    ['Sessions', num(group.sessions)],
    ['Source IPs', group.ips ? num(group.ips) : 'unknown'],
    ['Logins accepted', num(group.loginAccepted)],
    ['Commands run', num(group.commands)],
    ['Alerts', num(alerts.groups[group.id] ?? 0)],
  ];
  return (
    <div
      data-testid="group-profile"
      className="mt-8 grid gap-8 rounded-lg bg-panel p-5 sm:p-8 lg:grid-cols-[3fr_2fr]"
    >
      <div>
        <h3 className="flex items-center gap-3 font-display text-xl font-extrabold">
          <Swatch group={group.id} />
          {text.name}
        </h3>
        <p className="mt-3 leading-relaxed">{text.what}</p>
        <p className="mt-3 leading-relaxed">
          <strong className="font-semibold">What it means:</strong> {text.so}
        </p>
        {text.investigation && (
          <p className="mt-4 text-sm">
            <External href={investigation(text.investigation).url}>
              Read the investigation ({text.investigation})
            </External>
          </p>
        )}
        {group.networks.length > 0 && (
          <p className="mt-5 text-sm leading-relaxed text-muted">
            Main networks:{' '}
            {group.networks
              .slice(0, 3)
              .map((n) => `${n.value} (${num(n.ips)} IP${n.ips === 1 ? '' : 's'})`)
              .join('; ')}
          </p>
        )}
      </div>
      <dl className="grid grid-cols-2 content-start gap-x-6 gap-y-5">
        {facts.map(([k, v]) => (
          <div key={k}>
            <dt className="text-sm text-muted">{k}</dt>
            <dd className="mt-0.5 font-semibold">{v}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

export function Attackers() {
  const [selected, setSelected] = useState<GroupId>('validator');
  return (
    <Section
      id="attackers"
      title="The loudest attackers were not the most dangerous"
      lede={
        <>
          The credential checkers made {pct(validator.events, totals.events)} of all events and only{' '}
          {alerts.groups.validator} alerts. The cryptominer crew made{' '}
          {pct(redtail.events, totals.events)} of events and {alerts.groups.redtail} alerts. Choose
          a group to see it on the timeline.
        </>
      }
    >
      <Timeline selected={selected} />
      <div className="mt-10">
        <GroupTable selected={selected} onSelect={setSelected} />
      </div>
      <Profile group={byId(selected)} />
      <p className="mt-4 max-w-3xl text-sm leading-relaxed text-muted">
        Groups are my own labels for traffic that shares tools or a network. They are not confirmed
        actors.
      </p>
    </Section>
  );
}
