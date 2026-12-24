import { describe, expect, it } from 'vitest';
import topology from 'world-atlas/countries-110m.json';
import { DOTS, NUMERIC } from '../lib/country-codes';
import { explain, GROUPS, REPLAYS, RULE_CONTENT, TACTICS } from './content';
import { run } from './run';

const sum = (ns: number[]) => ns.reduce((a, b) => a + b, 0);

describe('run.json', () => {
  it('matches the totals published in the README', () => {
    expect(run.totals).toMatchObject({
      events: 231930,
      sessions: 36440,
      logins: 36405,
      commands: 16180,
      ingressIps: 1322,
    });
    expect(run.alerts.total).toBe(4905);
  });

  it('adds up, whichever way it is split', () => {
    expect(sum(run.days.map((d) => d.total))).toBe(run.totals.events);
    expect(sum(run.groups.map((g) => g.events))).toBe(run.totals.events);
    expect(sum(run.groups.map((g) => g.sessions))).toBe(run.totals.sessions);
    expect(sum(run.countries.map((c) => c.sessions))).toBeLessThanOrEqual(
      run.totals.attributedSessions,
    );
    expect(sum(run.alerts.rules.map((r) => r.alerts))).toBe(run.alerts.total);
    expect(sum(Object.values(run.alerts.groups))).toBe(run.alerts.total);
    for (const r of run.alerts.rules) expect(sum(Object.values(r.days))).toBe(r.alerts);
  });

  it('contains no attacker-set password', () => {
    expect(JSON.stringify(run)).not.toMatch(/root:(?!<redacted>)[^"\\]+\\?"\s*\|\s*chpasswd/);
  });

  it('can place every country on the map', () => {
    const shapes = new Set(
      (
        topology as unknown as { objects: { countries: { geometries: { id?: string }[] } } }
      ).objects.countries.geometries.map((g) => String(g.id).padStart(3, '0')),
    );
    const missing = run.countries.filter(
      ({ code }) => !shapes.has(NUMERIC[code] ?? '') && !DOTS[code],
    );
    expect(missing).toEqual([]);
  });
});

describe('written analysis', () => {
  it('covers every group, rule, technique and replay in the data', () => {
    for (const g of run.groups) expect(GROUPS[g.id]).toBeDefined();
    for (const r of run.alerts.rules) expect(RULE_CONTENT[r.id]).toBeDefined();
    for (const r of run.replays) expect(REPLAYS[r.key]).toBeDefined();
    const listed = TACTICS.flatMap((t) => t.techniques.map((q) => q.id)).sort();
    const used = [...new Set(run.alerts.rules.flatMap((r) => r.attack))].sort();
    expect(listed).toEqual(used);
  });

  it('explains every replay line', () => {
    const blank = run.replays.flatMap((r) => r.steps.filter((s) => !explain(s)));
    expect(blank).toEqual([]);
  });

  it('keeps figures quoted in prose in step with the data', () => {
    const group = (id: string) => run.groups.find((g) => g.id === id)!;
    const brute = run.alerts.rules.find((r) => r.name.startsWith('SSH Brute Force'))!;
    expect(run.countries.find((c) => c.code === 'UZ')!.sessions).toBe(5937);
    expect(group('validator').loginAccepted).toBeGreaterThan(8000);
    expect(Math.floor((group('unmanaged').sessions / run.totals.sessions) * 100)).toBe(6);
    expect(Math.round((brute.groups.unmanaged! / brute.alerts) * 100)).toBe(43);
  });
});
