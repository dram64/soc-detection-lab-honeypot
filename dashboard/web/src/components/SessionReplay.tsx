import { useEffect, useState } from 'react';
import { explain, REPLAYS } from '../data/content';
import { run, type ReplayKey, type Step } from '../data/run';
import { day, offset } from '../lib/format';
import { Section } from './ui';

const MAX_GAP_MS = 1200;
const PROMPT: Record<Step['kind'], string> = {
  connect: 'connect from',
  client: 'client',
  failed: 'login failed',
  accepted: 'login accepted',
  command: '$',
  upload: 'upload',
  write: 'file changed',
  proxy: 'forward to',
  closed: 'session closed',
};
const TONE: Partial<Record<Step['kind'], string>> = {
  failed: 'text-[#ff9b9b]',
  accepted: 'text-[#7fdca4]',
  command: 'text-white',
};

const DOT: Partial<Record<Step['kind'], string>> = {
  failed: '#ff9b9b',
  accepted: '#7fdca4',
  command: '#ffffff',
  upload: '#ee7fac',
  write: '#f2a600',
  proxy: '#6fb1f5',
};
const KEY: [Step['kind'], string][] = [
  ['failed', 'Login failed'],
  ['accepted', 'Login accepted'],
  ['command', 'Command'],
  ['write', 'File changed'],
  ['upload', 'Upload'],
  ['proxy', 'Proxy request'],
];

/** The session drawn to scale: every step sits at the moment it happened. */
function Track({ steps, visible }: { steps: Step[]; visible: number }) {
  const end = steps[steps.length - 1]!.ms;
  const at = (ms: number) => (ms / end) * 100;
  const now = visible ? at(steps[visible - 1]!.ms) : 0;
  const used = new Set(steps.map((s) => s.kind));
  return (
    <div className="px-5 pb-5 pt-8 sm:px-8" aria-hidden="true">
      <div className="relative h-16">
        <div className="absolute inset-x-0 top-1/2 h-1 -translate-y-1/2 rounded bg-[#2a303b]" />
        <div
          className="absolute left-0 top-1/2 h-1 -translate-y-1/2 rounded bg-[#8d97a6] transition-[width] duration-300"
          style={{ width: `${now}%` }}
        />
        {steps.map((s, i) => (
          <span
            key={i}
            className="absolute top-1/2 w-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full ring-2 ring-[#0f131b] transition-opacity duration-300"
            style={{
              left: `${at(s.ms)}%`,
              height: DOT[s.kind] ? '3.25rem' : '1.25rem',
              background: DOT[s.kind] ?? '#8d97a6',
              opacity: i < visible ? 1 : 0.15,
            }}
          />
        ))}
      </div>
      <div className="mt-2 flex justify-between text-sm text-[#a9b2c0]">
        <span>Connects</span>
        <span>Leaves after {(end / 1000).toFixed(1)} seconds</span>
      </div>
      <ul className="mt-4 flex flex-wrap gap-x-5 gap-y-1.5 text-sm">
        {KEY.filter(([k]) => used.has(k)).map(([k, label]) => (
          <li key={k} className="flex items-center gap-2">
            <span className="h-3.5 w-1.5 rounded-full" style={{ background: DOT[k] }} />
            {label}
          </li>
        ))}
      </ul>
    </div>
  );
}

export function SessionReplay() {
  const [key, setKey] = useState<ReplayKey>('implant');
  const session = run.replays.find((r) => r.key === key)!;
  const total = session.steps.length;
  // The full log is shown until someone presses play, so nothing is hidden by default.
  const [visible, setVisible] = useState(total);
  const playing = visible < total;

  useEffect(() => {
    if (!playing) return;
    const gap = visible === 0 ? 0 : session.steps[visible]!.ms - session.steps[visible - 1]!.ms;
    const t = setTimeout(() => setVisible((v) => v + 1), Math.min(gap, MAX_GAP_MS));
    return () => clearTimeout(t);
  }, [playing, visible, session]);

  const choose = (next: ReplayKey) => {
    setKey(next);
    setVisible(run.replays.find((r) => r.key === next)!.steps.length);
  };

  return (
    <Section
      id="replay"
      title="Watch a break-in happen"
      visual={
        <>
          <div role="group" aria-label="Recorded sessions" className="flex flex-wrap gap-2">
            {run.replays.map((r) => (
              <button
                key={r.key}
                type="button"
                aria-pressed={r.key === key}
                onClick={() => choose(r.key)}
                className={`min-h-[2.5rem] rounded-md border px-3.5 text-sm font-medium ${
                  r.key === key ? 'border-ink bg-ink text-page' : 'border-line hover:bg-panel'
                }`}
              >
                {REPLAYS[r.key].tab}
              </button>
            ))}
          </div>
          <p className="mt-6 max-w-3xl text-lg">{REPLAYS[key].summary}</p>
          <div className="mt-5 overflow-hidden rounded-lg border border-line bg-[#0f131b] text-[#c3cad6]">
            <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 border-b border-[#2a303b] px-4 py-3 text-sm sm:px-5">
              <span>
                {session.ip}, {session.org}, {session.country}. {day(session.start)},{' '}
                {session.start.slice(11, 16)} UTC
              </span>
              <button
                type="button"
                onClick={() => setVisible(playing ? total : 0)}
                className="min-h-[2.25rem] rounded-md bg-white px-4 font-semibold text-[#0f131b] hover:bg-[#dfe5ee]"
              >
                {playing ? 'Show all' : 'Play'}
              </button>
            </div>
            <Track steps={session.steps} visible={visible} />
            <ol
              className="border-t border-[#2a303b] max-h-[36rem] min-h-[15rem] overflow-y-auto px-4 py-4 sm:px-5"
              data-testid="replay-log"
            >
              {session.steps.slice(0, visible).map((s, i) => (
                <li
                  key={`${key}-${i}`}
                  className="grid gap-x-5 gap-y-1 border-b border-[#1d2330] py-2.5 last:border-0 md:grid-cols-[4.5rem_minmax(0,1fr)_17rem]"
                >
                  <span className="font-mono text-xs leading-6 text-[#8d97a6]">{offset(s.ms)}</span>
                  <code
                    className={`break-words font-mono text-[13px] leading-6 ${TONE[s.kind] ?? ''}`}
                  >
                    <span className="text-[#8d97a6]">{PROMPT[s.kind]}</span> {s.text}
                  </code>
                  <span className="text-sm leading-6 text-[#a9b2c0]">{explain(s)}</span>
                </li>
              ))}
            </ol>
          </div>
        </>
      }
    >
      <p className="max-w-3xl text-sm leading-relaxed text-muted">
        These are six real sessions from the recording. Pauses longer than 1.2 seconds are shortened
        during playback; the times shown are real. Passwords outside a public attack list appear
        only as a length. Uploads are logged when the transfer closes, so they can appear after the
        command that uses them.
      </p>
    </Section>
  );
}
