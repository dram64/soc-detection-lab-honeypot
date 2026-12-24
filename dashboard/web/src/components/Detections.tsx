import { RULE_CONTENT, TACTICS, investigation } from '../data/content';
import { run, type Rule } from '../data/run';
import { day, num } from '../lib/format';
import { External, Section } from './ui';

const { alerts, days } = run;
const MAX = Math.max(...alerts.rules.map((r) => r.alerts));
const ALERTS_BY_TECHNIQUE = new Map(
  TACTICS.flatMap((t) => t.techniques).map((t) => [
    t.id,
    alerts.rules.filter((r) => r.attack.includes(t.id)).reduce((n, r) => n + r.alerts, 0),
  ]),
);
const SEVERITY = { high: 'High', medium: 'Medium', low: 'Low' } as const;
const DOTS = { high: 3, medium: 2, low: 1 } as const;

function Severity({ level }: { level: Rule['severity'] }) {
  return (
    <span className="inline-flex items-center gap-2">
      <span aria-hidden="true" className="flex gap-0.5">
        {[1, 2, 3].map((n) => (
          <span
            key={n}
            className={`h-3 w-1 rounded-sm ${n <= DOTS[level] ? 'bg-ink' : 'bg-line'}`}
          />
        ))}
      </span>
      {SEVERITY[level]}
    </span>
  );
}

function Spark({ rule }: { rule: Rule }) {
  const max = Math.max(...Object.values(rule.days));
  const [peak] = Object.entries(rule.days).sort((a, b) => b[1] - a[1])[0]!;
  return (
    <div>
      <div
        role="img"
        aria-label={`Alerts per day, highest on ${day(peak)} with ${num(max)}`}
        className="flex h-14 items-end gap-[3px] border-b border-muted"
      >
        {days.map((d) => (
          <span
            key={d.date}
            title={`${day(d.date)}: ${num(rule.days[d.date] ?? 0)}`}
            className="flex h-full flex-1 items-end"
          >
            <span
              className="block w-full rounded-t-sm bg-mark"
              style={{ height: `${((rule.days[d.date] ?? 0) / max) * 100}%` }}
            />
          </span>
        ))}
      </div>
      <p className="mt-1.5 text-sm text-muted">
        Alerts per day, May 6–21. Highest: {num(max)} on {day(peak)}.
      </p>
    </div>
  );
}

function RuleRow({ rule }: { rule: Rule }) {
  const text = RULE_CONTENT[rule.id]!;
  return (
    <details className="group border-b border-line">
      <summary className="grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-2 py-3.5 hover:bg-panel md:grid-cols-[13rem_1fr_7rem_1.5rem] md:px-2 [&::-webkit-details-marker]:hidden">
        <span className="font-semibold">{text.short}</span>
        <span className="col-span-2 row-start-2 flex items-center gap-3 md:col-span-1 md:row-start-auto">
          <span className="h-3 flex-1">
            <span
              className="block h-full min-w-[2px] rounded-r bg-mark"
              style={{ width: `${(rule.alerts / MAX) * 100}%` }}
            />
          </span>
          <span className="w-12 text-right text-sm tabular-nums">{num(rule.alerts)}</span>
        </span>
        <span className="text-sm">
          <Severity level={rule.severity} />
        </span>
        <span aria-hidden="true" className="hidden text-center text-muted md:block">
          <span className="group-open:hidden">+</span>
          <span className="hidden group-open:inline">−</span>
        </span>
      </summary>
      <div className="grid gap-8 pb-8 pt-3 md:grid-cols-2 md:px-2">
        <dl className="space-y-4 leading-relaxed">
          <div>
            <dt className="text-sm text-muted">What it looks for</dt>
            <dd>{text.looksFor}</dd>
          </div>
          <div>
            <dt className="text-sm text-muted">Known weakness</dt>
            <dd>{text.weakness}</dd>
          </div>
        </dl>
        <div>
          <Spark rule={rule} />
          <p className="mt-4 text-sm">
            {num(rule.ips)} source IPs. ATT&CK {rule.attack.join(', ')}.
          </p>
          <p className="mt-2 flex flex-wrap gap-x-5 gap-y-2 text-sm">
            <External href={text.file}>Sigma rule</External>
            <External href={investigation(text.investigation).url}>
              Investigation {text.investigation}
            </External>
          </p>
        </div>
      </div>
    </details>
  );
}

export function Detections() {
  return (
    <Section
      id="detections"
      title={`Eight rules, ${num(alerts.total)} alerts`}
      lede="I wrote the rules in Sigma, a format that works across security tools, and ran them in Elastic over the full recording. That was in September 2026, after the honeypot was shut down, so these are not live detections. Open a rule to see its logic and where it falls short."
    >
      <div className="border-t border-line">
        {alerts.rules.map((r) => (
          <RuleRow key={r.id} rule={r} />
        ))}
      </div>

      <h3 className="mt-14 font-display text-xl font-extrabold">Coverage in MITRE ATT&CK</h3>
      <p className="mt-2 max-w-2xl text-muted">
        Which attacker techniques the rules cover, and how many alerts touched each. One alert can
        count toward two techniques.
      </p>
      <dl className="mt-6 grid gap-x-6 gap-y-7 sm:grid-cols-2 lg:grid-cols-4">
        {TACTICS.map((t) => (
          <div key={t.tactic} className="border-t-2 border-ink pt-3">
            <dt className="font-semibold">{t.tactic}</dt>
            {t.techniques.map((q) => (
              <dd key={q.id} className="mt-2 flex items-baseline justify-between gap-3 text-sm">
                <External href={`https://attack.mitre.org/techniques/${q.id.replace('.', '/')}/`}>
                  {q.name}
                </External>
                <span className="tabular-nums">{num(ALERTS_BY_TECHNIQUE.get(q.id)!)}</span>
              </dd>
            ))}
          </div>
        ))}
      </dl>
    </Section>
  );
}
