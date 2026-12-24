/** Typed access to run.json. Regenerate it with `python -m soc_elastic.export_dashboard`. */
import raw from './run.json';

export type GroupId =
  | 'implant'
  | 'validator'
  | 'pfcloud'
  | 'unmanaged'
  | 'redtail'
  | 'other'
  | 'unattributed';
export type ByGroup = Partial<Record<GroupId, number>>;

export interface Count {
  value: string;
  count: number;
}
export interface Group {
  id: GroupId;
  sessions: number;
  events: number;
  ips: number;
  countries: number;
  loginFailed: number;
  loginAccepted: number;
  commands: number;
  uploads: number;
  first: string;
  last: string;
  networks: (Count & { ips: number })[];
  topCommands: Count[];
  topUsernames: Count[];
}
export interface Rule {
  id: string;
  name: string;
  severity: 'high' | 'medium' | 'low';
  attack: string[];
  alerts: number;
  ips: number;
  days: Record<string, number>;
  groups: ByGroup;
}
export interface Country {
  code: string;
  name: string;
  sessions: number;
  ips: number;
  groups: ByGroup;
}
export type StepKind =
  | 'connect'
  | 'client'
  | 'failed'
  | 'accepted'
  | 'command'
  | 'upload'
  | 'write'
  | 'proxy'
  | 'closed';
export interface Step {
  ms: number;
  kind: StepKind;
  text: string;
}
export type ReplayKey = 'implant' | 'takeover' | 'miner' | 'validator' | 'bruteforce' | 'proxy';
export interface Replay {
  key: ReplayKey;
  session: string;
  start: string;
  ip: string;
  org: string;
  country: string;
  steps: Step[];
}
export interface Run {
  totals: Record<
    | 'events'
    | 'sessions'
    | 'logins'
    | 'loginsAccepted'
    | 'commands'
    | 'ingressIps'
    | 'sessionIps'
    | 'attributedSessions',
    number
  >;
  days: { date: string; total: number; groups: ByGroup }[];
  /** Sessions started in each UTC hour from the first day, per group. */
  hours: Record<GroupId, number[]>;
  groups: Group[];
  countries: Country[];
  usernames: Count[];
  passwords: { attempts: number; redacted: number; top: Count[] };
  commands: Count[];
  alerts: { total: number; groups: ByGroup; rules: Rule[] };
  replays: Replay[];
}

export const run = raw as unknown as Run;

/** The five groups with a distinct identity, as opposed to "other" and "no IP". */
export const NAMED_GROUPS: GroupId[] = ['implant', 'validator', 'pfcloud', 'unmanaged', 'redtail'];

export const sumGroups = (by: ByGroup, ids: GroupId[] = NAMED_GROUPS): number =>
  ids.reduce((n, id) => n + (by[id] ?? 0), 0);
