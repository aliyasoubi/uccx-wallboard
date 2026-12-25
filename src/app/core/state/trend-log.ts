import { isNumber, Reading } from '../policies/status-thresholds.policy';
import { recall, remember } from './board-memory';

export interface TrendPoint {
  /** Milliseconds, as from Date.now(). */
  at: number;
  value: number;
}

/** The last hour of each number, by its name in CALLS. */
export type Trends = Readonly<Record<string, readonly TrendPoint[]>>;

const STEP_MS = 60_000;
export const TREND_SPAN_MS = 60 * STEP_MS;

// Remembers what a few numbers were during the last hour, because the backend only says
// what they are. One point a minute, and the last one is always the latest number. Kept
// in the browser, so that a refresh doesn't lose the hour. Without a key it isn't kept.
export class TrendLog {
  private trends: Trends;

  constructor(private readonly storageKey?: string) {
    this.trends = this.restore();
  }

  add(numbers: Readonly<Record<string, Reading>>, at: number): Trends {
    const oldest = at - TREND_SPAN_MS;
    let minuteIsOver = false;
    const updated = Object.entries(numbers).flatMap(([name, value]) => {
      if (!isNumber(value)) return [];
      const points = (this.trends[name] ?? []).filter((point) => point.at >= oldest);
      const [before, last] = points.slice(-2);
      // The last point moves along until it is a minute away from the one before.
      if (last && last.at - before.at < STEP_MS) points.pop();
      else minuteIsOver = true;
      return [[name, [...points, { at, value }]]];
    });

    this.trends = { ...this.trends, ...Object.fromEntries(updated) };
    if (minuteIsOver) remember(this.storageKey, this.trends);
    return this.trends;
  }

  private restore(): Trends {
    const saved = recall(this.storageKey);
    if (typeof saved !== 'object' || saved === null) return {};
    const isPoint = (point: Partial<TrendPoint> | null) =>
      isNumber(point?.at) && isNumber(point?.value);
    return Object.fromEntries(
      Object.entries(saved).map(([name, points]) => [
        name,
        Array.isArray(points) ? points.filter(isPoint) : [],
      ]),
    );
  }
}
