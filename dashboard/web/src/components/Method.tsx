import { REPO } from '../data/content';
import { run } from '../data/run';
import { num, pct } from '../lib/format';
import { External, Section } from './ui';

const { totals } = run;

const STEPS: [string, string][] = [
  [
    'Catch',
    'A small cloud server accepted SSH connections from the internet and passed them through a private tunnel to a decoy (Cowrie) on a Raspberry Pi. No ports were opened at home.',
  ],
  [
    'Collect',
    'Both machines shipped their logs to AWS, where Lambda and DynamoDB processed them. All of it is defined in Terraform.',
  ],
  [
    'Recover',
    `The tunnel hid every attacker’s IP. Matching the two logs by time, within half a second, recovered it for ${pct(totals.attributedSessions, totals.sessions)} of sessions.`,
  ],
  [
    'Detect',
    'After the run, the full recording was loaded into Elastic, where the eight Sigma rules ran over it once.',
  ],
  ['Publish', 'One tested script builds this page’s data from the recording.'],
];

const LIMITS = [
  'The decoy accepts many bad passwords on purpose, so “login accepted” does not mean a real account was broken into.',
  'The rules have only been tested on attack traffic. I have not measured false positives on a normal server.',
  'Malware names come from file names and public reports. No malware was kept or analyzed.',
  `Of ${num(totals.ingressIps)} IPs that connected, ${num(totals.sessionIps)} could be tied to a session.`,
];

export function Method() {
  return (
    <Section
      id="method"
      title="How it was built, and what it can’t tell you"
      visual={
        <ol className="grid gap-x-8 gap-y-10 sm:grid-cols-2 lg:grid-cols-5">
          {STEPS.map(([name, text]) => (
            <li key={name} className="border-t-2 border-ink pt-4">
              <h3 className="font-display text-2xl font-extrabold">{name}</h3>
              <p className="mt-3 leading-relaxed text-muted">{text}</p>
            </li>
          ))}
        </ol>
      }
    >
      <p className="max-w-3xl text-lg leading-relaxed">
        The sensor ran May 6–21, 2026 and has since been shut down. This page is the finished
        analysis, not a live feed.
      </p>
      <h3 className="mt-14 font-display text-xl font-extrabold">Limits</h3>
      <ul className="mt-4 max-w-3xl list-disc space-y-2 pl-5 leading-relaxed">
        {LIMITS.map((l) => (
          <li key={l}>{l}</li>
        ))}
      </ul>
      <p className="mt-10 flex flex-wrap gap-x-6 gap-y-2">
        <External href={REPO}>Code and full documentation</External>
        <a href="https://desiramirez.com">More about Desi Ramirez</a>
      </p>
      <p className="mt-6 text-sm text-muted">
        Earth images:{' '}
        <External href="https://www.solarsystemscope.com/textures/">Solar System Scope</External>,
        resized, <External href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</External>.
      </p>
    </Section>
  );
}
