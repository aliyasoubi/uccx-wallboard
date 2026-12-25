import { ResourceKey } from '../data-access/resources';
import { Severity } from '../models';
import {
  isNumber,
  LimitName,
  LIMITS,
  Reading,
  severityOf,
  StatusThresholds,
  Thresholds,
} from '../policies/status-thresholds.policy';
import { formatCount, formatDuration, formatHours, formatOneDecimal, MISSING } from './format';

// How each kind of number is written. A reading that is missing is a dash for all.
const FORMATS = {
  count: formatCount,
  duration: formatDuration,
  hours: formatHours,
  score: formatOneDecimal,
  percent: (value: number) => `${formatOneDecimal(value)}%`,
} satisfies Record<string, (value: number) => string>;

/** One number that a board can show, and all there is to know about it. */
export interface Metric<Source> {
  /** What it is called, unless a company gives it another name. */
  label: string;
  kind: keyof typeof FORMATS;
  read: (source: Source) => Reading;
  /** For a count that is a part of something, such as all calls: what it is a part of. */
  of?: (source: Source) => Reading;
  /** What can turn it amber or red. */
  limit?: LimitName;
  /** True when someone can act on it this minute. The other ones are results of the day. */
  now?: boolean;
  /** Tabler icon class. */
  icon?: string;
  /** The data it comes from, when that is not one queue. */
  uses?: ResourceKey;
  /** True to remember it for an hour, see TrendLog. */
  trend?: boolean;
}

/** A metric as it shows on the board at this moment. */
export interface Measure {
  field: string;
  label: string;
  kind: keyof typeof FORMATS;
  /** The number itself. Undefined while there is none. */
  reading?: number;
  /** The number as text. */
  value: string;
  /** Beside a count: which part of the whole it is. */
  percent?: string;
  /** The same from 0 to 1, for a bar. */
  share?: number;
  /** Whether it is a part of something, also while there is no data. Keeps the space. */
  isPart: boolean;
  severity: Severity;
  /** For sorting. 0 is fine, 1 is amber, 2 is red, and one more for every time that a red
   * number reaches its limit again: 12 callers where 6 are too many make 3. In steps, so
   * that nothing changes places with every second that someone waits. */
  urgency: number;
  limit?: LimitName;
  now: boolean;
  icon: string;
}

export function measure<Source>(
  field: string,
  metric: Metric<Source>,
  source: Source,
  label: string,
  limits: StatusThresholds,
): Measure {
  const { limit } = metric;
  const raw = metric.read(source);
  const reading = isNumber(raw) ? raw : undefined;
  const share = shareOf(metric, reading, metric.of?.(source));
  // "5% abandoned" is a limit for the share. All others are for the number itself.
  const judged = limit && LIMITS[limit].unit === 'share' ? share : reading;
  const severity = limit ? severityOf(limit, judged, limits[limit]) : 'normal';

  return {
    field,
    label,
    kind: metric.kind,
    reading,
    value: reading === undefined ? MISSING : FORMATS[metric.kind](reading),
    percent: metric.of && share !== undefined ? `${Math.round(share * 100)}%` : undefined,
    share,
    isPart: metric.of !== undefined,
    severity,
    urgency: urgencyOf(severity, judged, limit && !LIMITS[limit].lowerIsWorse && limits[limit]),
    limit,
    now: metric.now ?? false,
    icon: metric.icon ?? '',
  };
}

// Undefined without data, so that no bar shows: an empty one would claim a real 0%.
// Before the first call of the day this is 0 of 0, which is no share either.
function shareOf(
  { kind }: Pick<Metric<never>, 'kind'>,
  reading: number | undefined,
  whole: Reading,
): number | undefined {
  const all = kind === 'percent' ? 100 : whole;
  if (reading === undefined || !isNumber(all) || all <= 0) return undefined;
  return Math.min(1, Math.max(0, reading / all));
}

function urgencyOf(
  severity: Severity,
  value: number | undefined,
  limits: Thresholds | false | undefined,
): number {
  if (severity === 'normal') return 0;
  if (severity === 'warning') return 1;
  const times = limits && limits.critical > 0 ? Math.floor((value ?? 0) / limits.critical) : 1;
  return 1 + Math.max(1, times);
}

/** For sorting: what needs attention most comes first. */
export function byUrgency(a: { urgency: number }, b: { urgency: number }): number {
  return b.urgency - a.urgency;
}

/** The worst that someone can still do something about. Only this lights up a card: the
 * results of a bad morning would keep the light on all day, and then it says nothing. */
export function worstNow(measures: readonly Measure[]): { severity: Severity; urgency: number } {
  const [worst] = measures.filter((measure) => measure.now).sort(byUrgency);
  return worst ?? { severity: 'normal', urgency: 0 };
}
