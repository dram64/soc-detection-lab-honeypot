import { describe, expect, it } from 'vitest';
import { GROUPS, MOMENTS } from '../data/content';
import { mapLonLat } from '../data/map';
import { run } from '../data/run';
import raw from '../data/timeline.json';
import {
  airborne,
  arrivedBy,
  bars,
  byCountry,
  clock,
  COUNTRIES,
  END,
  facing,
  FLIGHT,
  HOURS,
  INTRO,
  inView,
  PEAK,
  ROWS,
  sparks,
  START,
  toSphere,
  TURNED,
} from './timeline';

const sum = (rows: typeof ROWS) => rows.reduce((n, r) => n + r[3], 0);

describe('timeline data', () => {
  it('holds every session once and agrees with run.json', () => {
    expect(sum(ROWS)).toBe(run.totals.sessions);
    expect(arrivedBy(HOURS)).toBe(run.totals.sessions);
    expect(raw.groups).toEqual(run.groups.map((g) => g.id));
    raw.groups.forEach((id, g) => {
      expect(sum(ROWS.filter((r) => r[2] === g))).toBe(run.groups[g]!.sessions);
      expect(id in GROUPS).toBe(true);
    });
    const totals = byCountry(0, HOURS);
    for (const c of run.countries) expect(totals[COUNTRIES.indexOf(c.code)]).toBe(c.sessions);
  });

  it('starts and ends with the recording, and places every country', () => {
    expect(arrivedBy(START)).toBe(0);
    expect(arrivedBy(END)).toBe(run.totals.sessions);
    expect(COUNTRIES.every((c) => mapLonLat[c])).toBe(true);
  });

  it('draws one spark for each session with a country, landing in its own hour', () => {
    const s = sparks();
    expect(s.total).toBe(run.countries.reduce((n, c) => n + c.sessions, 0));
    expect(Math.max(...s.land.slice(-50))).toBeLessThan(END);
  });

  it('keeps every session when bars get wider', () => {
    expect(bars(1).peak).toBe(PEAK);
    for (const size of [1, 3, 4]) {
      expect(bars(size).bars.reduce((n, b) => n + b.to - b.from, 0)).toBe(run.totals.sessions);
    }
  });
});

describe('story captions', () => {
  const inHours = (group: string, from: number, to: number) =>
    sum(ROWS.filter((r) => raw.groups[r[2]] === group && r[0] >= from && r[0] < to));

  it('quotes numbers that are in the data', () => {
    const text = MOMENTS.map((m) => m.text).join(' ');
    const peak = Math.max(
      ...Array.from({ length: 24 }, (_, h) => inHours('pfcloud', 128 + h, 129 + h)),
    );
    expect(text).toContain(`${peak.toLocaleString('en-US')} visits in an hour`);
    expect(text).toContain(`${inHours('validator', 206, 228).toLocaleString('en-US')} visits`);
    expect(text).toContain(
      `${inHours('pfcloud', 288, 312).toLocaleString('en-US')} visits in one day`,
    );
    expect(text).toContain(`only ${inHours('redtail', 336, 360)} visits`);
    const implant = run.groups.find((g) => g.id === 'implant')!;
    expect(text).toContain(`${implant.ips} IPs in ${implant.countries} countries`);
  });

  it('never overlaps', () => {
    MOMENTS.slice(1).forEach((m, i) => expect(m.from).toBeGreaterThanOrEqual(MOMENTS[i]!.to));
  });
});

describe('geometry', () => {
  it('maps longitude and latitude the way three.js wraps a sphere', () => {
    expect(toSphere([0, 0])).toEqual([1, 0, -0]);
    expect(toSphere([90, 0])[2]).toBeCloseTo(-1);
    expect(toSphere([0, 90])[1]).toBeCloseTo(1);
  });

  it('turns the globe smoothly', () => {
    const f = facing();
    for (let h = TURNED + 1; h < f.length; h++)
      expect(Math.abs(f[h]![0] - f[h - 1]![0])).toBeLessThan(6);
  });

  it('faces the side most attacks are leaving from', () => {
    const f = facing();
    let [all, shown, hidden] = [0, 0, 0];
    for (let h = START; h < END - 8; h++) {
      const counts = airborne(h);
      const n = counts.reduce((a, b) => a + b, 0);
      const seen = counts.reduce((a, b, c) => a + (inView(f[h]!, c) > 0.2 ? b : 0), 0);
      all += n;
      shown += seen;
      if (seen < n / 2) hidden++;
    }
    expect(shown / all).toBeGreaterThan(0.9);
    // One burst from the US on May 12 and 13 leaves from behind.
    expect(hidden).toBeLessThanOrEqual(3);
  });

  it('opens on the far side of the world and turns before the first attack leaves', () => {
    const f = facing();
    expect(f[INTRO]![0] - f[START]![0]).toBeGreaterThan(150);
    expect(byCountry(0, TURNED + FLIGHT).every((n) => n === 0)).toBe(true);
  });

  it('formats hours as dates', () => expect(clock(207.4)).toBe('May 14, 15:00'));
});
