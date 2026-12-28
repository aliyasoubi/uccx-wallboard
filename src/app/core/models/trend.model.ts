/** What a number was at one moment. */
export interface TrendPoint {
  /** Milliseconds, as from Date.now(). */
  at: number;
  value: number;
}

/** The last hour of each number, by its name in CALLS. */
export type Trends = Readonly<Record<string, readonly TrendPoint[]>>;

export const TREND_SPAN_MS = 60 * 60_000;
