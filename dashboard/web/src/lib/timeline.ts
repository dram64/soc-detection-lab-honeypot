/** Turns timeline.json into what the globe draws: sparks, chart bars and camera moves. */
import { mapLonLat } from '../data/map';
import raw from '../data/timeline.json';

export const HOURS = 16 * 24;
/** The recording's first and last hour, counted from May 6, 00:00 UTC. */
export const START = 19;
export const END = 374;
export const GROUP_COUNT = raw.groups.length;
export const COUNTRIES = raw.countries;

type Row = [hour: number, country: number, group: number, sessions: number];
export const ROWS = raw.rows as Row[];

export type Vec3 = [number, number, number];

/** Longitude and latitude in degrees to a point on a unit sphere, as three.js maps it. */
export function toSphere([lon, lat]: [number, number]): Vec3 {
  const l = (lon * Math.PI) / 180;
  const p = (lat * Math.PI) / 180;
  return [Math.cos(p) * Math.cos(l), Math.sin(p), -Math.cos(p) * Math.sin(l)];
}
export const COUNTRY_POINTS: Vec3[] = COUNTRIES.map((c) => toSphere(mapLonLat[c]!));

/** Running totals: sessions[h] is every attack that arrived before hour h. */
const perHour = new Array<number>(HOURS).fill(0);
for (const [h, , , n] of ROWS) perHour[h]! += n;
const running = [0];
for (const n of perHour) running.push(running[running.length - 1]! + n);
export const PEAK = Math.max(...perHour);
export function arrivedBy(hour: number): number {
  const h = Math.max(0, Math.min(HOURS, hour));
  const i = Math.floor(h);
  return Math.round(running[i]! + (h - i) * (perHour[i] ?? 0));
}

export interface Bar {
  bin: number;
  group: number;
  from: number;
  to: number;
}
/** Stacked bars, `size` hours wide. Phones use wider bars so each one stays visible. */
export function bars(size: number): { bars: Bar[]; peak: number } {
  const bins = Math.ceil(HOURS / size);
  const sums = Array.from({ length: bins }, () => new Array<number>(GROUP_COUNT).fill(0));
  for (const [h, , g, n] of ROWS) sums[Math.floor(h / size)]![g]! += n;
  const out: Bar[] = [];
  let peak = 0;
  sums.forEach((groups, bin) => {
    let y = 0;
    groups.forEach((n, group) => {
      if (n) out.push({ bin, group, from: y, to: y + n });
      y += n;
    });
    peak = Math.max(peak, y);
  });
  return { bars: out, peak };
}

/** Small repeatable random numbers, so every visit draws the same picture. */
export function random(seed: number): () => number {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** One spark per session that has a country: when it lands, from where, its group, and
 * how many others left the same place in the same hour (`crowd`). */
export function sparks() {
  const next = random(36440);
  const total = ROWS.reduce((n, r) => n + (r[1] < 0 ? 0 : r[3]), 0);
  const land = new Float32Array(total);
  const from = new Float32Array(total * 3);
  const group = new Float32Array(total);
  const seed = new Float32Array(total * 2);
  const crowd = new Float32Array(total);
  let i = 0;
  for (const [h, c, g, n] of ROWS) {
    if (c < 0) continue;
    for (let k = 0; k < n; k++, i++) {
      land[i] = h + (k + next()) / n;
      from.set(COUNTRY_POINTS[c]!, i * 3);
      group[i] = g;
      crowd[i] = n;
      seed[i * 2] = next();
      seed[i * 2 + 1] = next();
    }
  }
  return { total, land, from, group, seed, crowd };
}

/** How long a spark is in the air, in hours of the recording. */
export const FLIGHT = 14;
/** Playback starts here, before the first spark lifts off, so the globe can turn first. */
export const INTRO = START - FLIGHT;
/** The opening turn is over by this hour, when the first attack leaves. */
export const TURNED = INTRO + 10;

/** How squarely a view shows a place: 1 in the middle, 0 at the edge, negative behind. */
export function inView([lon, lat]: [number, number], country: number): number {
  const [a, b] = [toSphere([lon, lat]), COUNTRY_POINTS[country]!];
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}

/** Attacks in the air at an hour, per country. */
export const airborne = (hour: number) => byCountry(hour, hour + FLIGHT);

/**
 * Where the globe faces each hour: a smoothed average of where attacks come from. Playback
 * opens on the opposite side of the world and turns before the first attack leaves.
 */
export function facing(sigma = 15): [lon: number, lat: number][] {
  const sum: Vec3[] = Array.from({ length: HOURS }, () => [0, 0, 0]);
  for (const [h, c, , n] of ROWS) {
    if (c < 0) continue;
    const p = COUNTRY_POINTS[c]!;
    const w = Math.sqrt(n);
    for (let a = 0; a < 3; a++) sum[h]![a]! += p[a]! * w;
  }
  let last = 0;
  return sum.map((_, h) => {
    const v: Vec3 = [0, 0, 0];
    for (let j = Math.max(0, h - 45); j < Math.min(HOURS, h + 46); j++) {
      const w = Math.exp(-((j - h) ** 2) / (2 * sigma * sigma));
      for (let a = 0; a < 3; a++) v[a]! += sum[j]![a]! * w;
    }
    let lon = (Math.atan2(-v[2], v[0]) * 180) / Math.PI;
    while (lon - last > 180) lon -= 360;
    while (last - lon > 180) lon += 360;
    last = lon;
    const lat = (Math.atan2(v[1], Math.hypot(v[0], v[2])) * 180) / Math.PI;
    const t = Math.max(0, Math.min(1, (h - INTRO) / (TURNED - INTRO)));
    const away = 180 * (1 - t * t * (3 - 2 * t));
    return [lon + away, Math.max(-12, Math.min(26, lat * 0.6))];
  });
}

/** Attacks per country that landed between two hours. */
export function byCountry(from: number, to: number): number[] {
  const out = new Array<number>(COUNTRIES.length).fill(0);
  for (const [h, c, , n] of ROWS) if (c >= 0 && h >= from && h < to) out[c]! += n;
  return out;
}

/** Hours since May 6, 00:00 UTC, as "May 14, 15:00". */
export function clock(hour: number): string {
  const h = Math.floor(hour);
  return `May ${6 + Math.floor(h / 24)}, ${String(h % 24).padStart(2, '0')}:00`;
}
