import { Severity } from '../models';

/** Where a number turns amber, and where it turns red. */
export interface Thresholds {
  warning: number;
  critical: number;
}

interface Limit {
  /** For the board editor. */
  label: string;
  unit: 'percent' | 'share' | 'seconds' | 'calls' | 'score';
  /** True when a low value is the problem, as for SLA. */
  lowerIsWorse: boolean;
  default: Thresholds;
}

// Every number on the board that can turn amber or red. A company changes the values in
// its config.json, for all cards or for one. A component gets them from outside and
// never has a number of its own.
export const LIMITS = {
  abandonedRatio: {
    label: 'Abandoned calls',
    unit: 'share',
    lowerIsWorse: false,
    default: { warning: 0.05, critical: 0.1 },
  },
  avgWaitSeconds: {
    label: 'Average wait',
    unit: 'seconds',
    lowerIsWorse: false,
    default: { warning: 30, critical: 60 },
  },
  avgTalkSeconds: {
    label: 'Average handle time',
    unit: 'seconds',
    lowerIsWorse: false,
    default: { warning: 120, critical: 180 },
  },
  callsWaiting: {
    label: 'Calls in queue',
    unit: 'calls',
    lowerIsWorse: false,
    default: { warning: 3, critical: 6 },
  },
  currentWaitSeconds: {
    label: 'Current wait',
    unit: 'seconds',
    lowerIsWorse: false,
    default: { warning: 45, critical: 90 },
  },
  slaPercent: {
    label: 'SLA',
    unit: 'percent',
    lowerIsWorse: true,
    default: { warning: 80, critical: 50 },
  },
  fcrPercent: {
    label: 'FCR',
    unit: 'percent',
    lowerIsWorse: true,
    default: { warning: 75, critical: 60 },
  },
  csatScore: {
    label: 'CSAT',
    unit: 'score',
    lowerIsWorse: true,
    default: { warning: 4, critical: 3.5 },
  },
} satisfies Record<string, Limit>;

export type LimitName = keyof typeof LIMITS;
export type StatusThresholds = Record<LimitName, Thresholds>;

export const LIMIT_NAMES = Object.keys(LIMITS) as LimitName[];

export const DEFAULT_STATUS_THRESHOLDS = Object.fromEntries(
  LIMIT_NAMES.map((name) => [name, LIMITS[name].default]),
) as StatusThresholds;

/** Whether critical is on the bad side of warning. Equal means there is no amber. */
export function inOrder(name: LimitName, { warning, critical }: Thresholds): boolean {
  return LIMITS[name].lowerIsWorse ? critical <= warning : critical >= warning;
}

/** A number from the backend, which can always be missing. */
export type Reading = number | null | undefined;

export function isNumber(value: Reading): value is number {
  return Number.isFinite(value);
}

const oneDecimal = (value: number) => Number(value.toFixed(1));

// A limit counts for a number as it shows on the board (metrics/format.ts). Otherwise an
// amber "5%" could be right above a "5%" that is fine: one is 5.2% and the other one 4.6%.
const AS_SHOWN: Record<Limit['unit'], (value: number) => number> = {
  percent: oneDecimal,
  share: (value) => Math.round(value * 100) / 100,
  seconds: Math.floor,
  calls: Math.round,
  score: oneDecimal,
};

// A missing reading is unknown, not bad, so it is 'normal'. Checked here because
// JavaScript would say otherwise: `null <= 50` is true, which once painted a missing
// SLA red.
export function severityOf(
  name: LimitName,
  value: Reading,
  { warning, critical }: Thresholds,
): Severity {
  if (!isNumber(value)) return 'normal';
  const { unit, lowerIsWorse } = LIMITS[name];
  const shown = AS_SHOWN[unit](value);
  const reaches = (limit: number) => (lowerIsWorse ? shown <= limit : shown >= limit);
  if (reaches(critical)) return 'critical';
  return reaches(warning) ? 'warning' : 'normal';
}
