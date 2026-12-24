import { useCallback, useEffect, useRef, useState } from 'react';
import { GROUPS, MOMENTS } from '../data/content';
import { NAMED_GROUPS, run } from '../data/run';
import type { Box, GlobeScene, Label } from '../globe/scene';
import { num } from '../lib/format';
import {
  arrivedBy,
  bars,
  byCountry,
  clock,
  COUNTRIES,
  END,
  HOURS,
  INTRO,
  START,
  TURNED,
} from '../lib/timeline';
import { Swatch } from './ui';

const { totals, alerts, countries } = run;
/** Hours of the recording shown per second. */
const SPEED = 7.5;
/** Slower during the opening turn, which takes about 3 seconds. */
const INTRO_SPEED = 3.4;
const DAYS = Array.from({ length: 16 }, (_, i) => i);
const LEGEND = [...NAMED_GROUPS, 'other', 'unattributed'] as const;

const STATS: [string, string][] = [
  [num(totals.events), 'events recorded'],
  [num(totals.ingressIps), 'source IPs'],
  [num(alerts.total), 'alerts from 8 rules'],
  ['4', 'written investigations'],
];

const calm = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? true;

/** The chart without WebGL: the same bars, already complete. */
function PlainChart() {
  const { bars: all, peak } = bars(1);
  return (
    <svg
      data-testid="plain-chart"
      viewBox={`0 0 ${HOURS} ${peak}`}
      preserveAspectRatio="none"
      className="absolute inset-0 h-full w-full"
      aria-hidden="true"
    >
      {all.map((b) => (
        <rect
          key={`${b.bin}-${b.group}`}
          x={b.bin}
          y={peak - b.to}
          width={0.8}
          height={b.to - b.from}
          fill={`var(--g-${run.groups[b.group]!.id})`}
        />
      ))}
    </svg>
  );
}

export function Hero({ jump }: { jump: { hour: number } | null }) {
  const stage = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const globeBox = useRef<HTMLDivElement>(null);
  const chartBox = useRef<HTMLDivElement>(null);
  const scene = useRef<GlobeScene | null>(null);
  const hour = useRef(END);
  const drift = useRef(0);
  const [status, setStatus] = useState<'loading' | 'ready' | 'plain'>('loading');
  const [playing, setPlaying] = useState(false);
  const [shown, setShown] = useState(END);
  const [labels, setLabels] = useState<Label[]>([]);

  const draw = useCallback(() => {
    if (!scene.current) return;
    setLabels(scene.current.draw(hour.current, drift.current));
    // The clock waits at the first hour during the opening turn.
    setShown(Math.max(START, hour.current));
  }, []);
  const seek = useCallback(
    (h: number) => {
      hour.current = h;
      setShown(Math.max(START, h));
      draw();
    },
    [draw],
  );

  // Load the 3D scene after the page itself.
  useEffect(() => {
    let gone = false;
    let made: GlobeScene | null = null;
    const watch = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(() => layout());
    const layout = () => {
      const root = stage.current;
      if (!made || !root || !globeBox.current || !chartBox.current) return;
      const base = root.getBoundingClientRect();
      const box = (el: HTMLElement): Box => {
        const r = el.getBoundingClientRect();
        return { x: r.left - base.left, y: r.top - base.top, width: r.width, height: r.height };
      };
      made.layout(
        { width: root.clientWidth, height: root.clientHeight },
        box(globeBox.current),
        box(chartBox.current),
      );
      draw();
    };
    (async () => {
      const { createScene } = await import('../globe/scene');
      if (gone || !canvas.current) return;
      const css = getComputedStyle(canvas.current);
      const colors = run.groups.map((g) => css.getPropertyValue(`--g-${g.id}`).trim());
      const built = await createScene(canvas.current, colors);
      if (gone) return built.dispose();
      made = built;
      scene.current = built;
      if (!calm()) hour.current = INTRO;
      layout();
      watch?.observe(stage.current!);
      setStatus('ready');
      if (!calm()) setPlaying(true);
    })().catch(() => {
      if (!gone) setStatus('plain');
    });
    return () => {
      gone = true;
      watch?.disconnect();
      made?.dispose();
      scene.current = null;
    };
  }, [draw]);

  // Play until the last hour, resting while the graphic is off screen.
  useEffect(() => {
    if (!playing) return;
    let frame = 0;
    let last = 0;
    let visible = true;
    const eye =
      typeof IntersectionObserver === 'undefined'
        ? null
        : new IntersectionObserver(([e]) => (visible = e?.isIntersecting ?? true));
    eye?.observe(stage.current!);
    const tick = (now: number) => {
      const dt = last ? Math.min(0.1, (now - last) / 1000) : 0;
      last = now;
      if (visible) {
        const speed = hour.current < TURNED ? INTRO_SPEED : SPEED;
        hour.current = Math.min(END, hour.current + dt * speed);
        draw();
        if (hour.current >= END) return setPlaying(false);
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      eye?.disconnect();
    };
  }, [playing, draw]);

  useEffect(() => {
    if (!jump) return;
    seek(jump.hour);
    setPlaying(!calm() && scene.current !== null);
  }, [jump, seek]);

  const done = shown >= END;
  const toggle = () => {
    if (!playing && hour.current >= END) seek(INTRO);
    setPlaying(!playing);
  };
  const moment = MOMENTS.find((m) => shown >= m.from && shown < m.to);
  const soFar = labels.length ? byCountry(0, Math.floor(shown) + 1) : [];

  return (
    <>
      <div id="top" ref={stage} className="night relative isolate overflow-hidden">
        <canvas
          ref={canvas}
          role="img"
          aria-label="The night side of Earth. Sparks of light, one for each attack, leave their countries and land on a chart of the 14 days below. The tallest bars are on May 15."
          className={`absolute inset-0 -z-10 h-full w-full transition-opacity duration-1000 ${
            status === 'ready' ? 'opacity-100' : 'opacity-0'
          }`}
        />
        <div className="flex flex-col px-4 sm:px-8 lg:h-[calc(100svh-3.5rem)] lg:max-h-[68rem] lg:min-h-[42rem] lg:px-[4vw]">
          <div className="relative lg:min-h-0 lg:flex-1">
            <div className="pt-8 lg:absolute lg:inset-y-0 lg:left-0 lg:flex lg:w-[42%] lg:flex-col lg:justify-center lg:pt-0">
              <h1 className="font-display text-[12.4vw] font-extrabold leading-[0.95] tracking-tight sm:text-7xl lg:text-[min(5.4vw,9.6vh)]">
                <span className="block">14 days. </span>
                <span className="block">{num(totals.sessions)} </span>
                <span className="block">attacks.</span>
              </h1>
              <p className="mt-4 max-w-[27rem] leading-relaxed text-muted sm:text-lg lg:text-base xl:text-lg">
                I put a decoy server on the internet. Each spark is one real attack, falling from
                its country onto the hour it arrived.
              </p>
            </div>
            <div
              ref={globeBox}
              aria-hidden="true"
              className="mx-auto mt-4 aspect-square w-[80%] max-w-[34rem] lg:absolute lg:right-[2%] lg:top-[4%] lg:mt-0 lg:h-[112%] lg:w-auto lg:max-w-none"
            />
          </div>

          <div className="relative mt-6 flex flex-wrap items-end justify-between gap-x-8 gap-y-2 lg:mt-0">
            <div>
              <p className="font-display text-xl font-extrabold tabular-nums sm:text-2xl">
                {clock(Math.min(shown, END - 1))}
                <span className="ml-4 font-sans text-base font-normal text-muted">
                  {num(done ? totals.sessions : arrivedBy(shown))} attacks
                </span>
              </p>
              <p className="mt-1 min-h-[3.25rem] max-w-[34rem] sm:min-h-[1.75rem]">
                {moment?.text}
              </p>
            </div>
          </div>

          <div ref={chartBox} className="relative mt-3 h-36 border-b border-line lg:h-[21vh]">
            {status === 'plain' && <PlainChart />}
            <input
              type="range"
              min={START}
              max={END}
              step={1}
              value={Math.round(shown)}
              onChange={(e) => {
                setPlaying(false);
                seek(Number(e.target.value));
              }}
              aria-label="Time in the recording"
              aria-valuetext={`${clock(shown)}, ${num(arrivedBy(shown))} attacks so far`}
              className="scrub absolute inset-y-0 h-full"
              style={{
                left: `${(START / HOURS) * 100}%`,
                width: `${((END - START) / HOURS) * 100}%`,
              }}
            />
          </div>
          <ol aria-hidden="true" className="mt-2 flex text-xs text-muted">
            {DAYS.map((d) => (
              <li key={d} className="min-w-0 flex-1 whitespace-nowrap">
                <span className={d % 3 ? 'hidden sm:inline' : ''}>{d === 0 ? 'May 6' : 6 + d}</span>
              </li>
            ))}
          </ol>

          <div className="flex flex-wrap items-center gap-x-8 gap-y-4 pb-8 pt-5 lg:pb-6">
            {status !== 'plain' && (
              <button
                type="button"
                onClick={toggle}
                className="min-h-[2.75rem] rounded-full bg-ink px-6 font-semibold text-page hover:bg-white"
              >
                {playing ? 'Pause' : done ? 'Play again' : 'Play'}
              </button>
            )}
            <ul className="flex flex-wrap gap-x-5 gap-y-1.5 text-xs xl:text-sm">
              {LEGEND.map((id) => (
                <li key={id} className="flex items-center gap-2">
                  <Swatch group={id} round />
                  {GROUPS[id].name}
                </li>
              ))}
            </ul>
          </div>
        </div>
        <ul aria-hidden="true" className="pointer-events-none">
          {labels.map((l) => (
            <li
              key={l.code}
              className="absolute left-0 top-0 whitespace-nowrap text-xs font-medium leading-tight sm:text-sm"
              style={{
                transform: l.flip
                  ? `translate(${l.x - 16}px, ${l.y}px) translate(-100%, -50%)`
                  : `translate(${l.x + 20}px, ${l.y}px) translateY(-50%)`,
                textAlign: l.flip ? 'right' : 'left',
                textShadow: '0 0 8px #04060c, 0 0 3px #04060c',
              }}
            >
              {countries.find((c) => c.code === l.code)?.name}
              {soFar[COUNTRIES.indexOf(l.code)]! > 0 && (
                <span className="block tabular-nums">{num(soFar[COUNTRIES.indexOf(l.code)]!)}</span>
              )}
            </li>
          ))}
        </ul>
      </div>
      <dl className="mx-auto grid max-w-6xl grid-cols-2 gap-x-6 gap-y-8 px-4 py-14 sm:px-6 lg:grid-cols-4">
        {STATS.map(([value, label]) => (
          <div key={label} className="flex flex-col-reverse justify-end">
            <dt className="mt-1 text-muted">{label}</dt>
            <dd className="font-display text-3xl font-extrabold tracking-tight sm:text-4xl">
              {value}
            </dd>
          </div>
        ))}
      </dl>
    </>
  );
}
