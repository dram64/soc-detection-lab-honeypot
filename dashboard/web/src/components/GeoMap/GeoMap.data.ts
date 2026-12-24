/**
 * Top attacker source countries from the completed 14-day collection run
 * (May 6-21, 2026), aggregated from the raw S3 HAProxy archive and GeoIP-
 * resolved to alpha-2 codes. Counts are HAProxy connections, not Cowrie events.
 *
 * Static for the same reason TopPasswordsChart + TopUsernamesChart are: the
 * live API window emptied post-decommission.
 */
import type { TopListItem } from '../../api/types';

/** Distinct source countries across the full run (see the README footnote). */
export const RUN_COUNTRY_TOTAL = 83;

export const RUN_COUNTRIES: TopListItem[] = [
  { value: 'NL', count: 12539 },
  { value: 'UZ', count: 6274 },
  { value: 'US', count: 2519 },
  { value: 'MU', count: 2457 },
  { value: 'HK', count: 1333 },
  { value: 'DE', count: 1321 },
  { value: 'IN', count: 1186 },
  { value: 'SG', count: 1160 },
  { value: 'ID', count: 895 },
  { value: 'VN', count: 854 },
  { value: 'PL', count: 764 },
  { value: 'GB', count: 737 },
  { value: 'CN', count: 665 },
  { value: 'BR', count: 530 },
  { value: 'KR', count: 394 },
  { value: 'MN', count: 346 },
  { value: 'RU', count: 240 },
  { value: 'BE', count: 205 },
  { value: 'FR', count: 175 },
  { value: 'ES', count: 145 },
];

/**
 * [longitude, latitude] for places too small to have a shape in the 110m
 * world atlas. They are drawn as dots; without one they would be invisible.
 */
export const MARKER_COORDINATES: Record<string, [number, number]> = {
  HK: [114.17, 22.32],
  MU: [57.55, -20.35],
  SG: [103.82, 1.35],
};
