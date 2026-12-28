/** How current the data behind a card is. */
export interface ResourceStatus {
  freshness: 'loading' | 'fresh' | 'stale';
  /** For stale data, when it was last right. Null if it never loaded. */
  lastUpdated: Date | null;
  /** Set while some of the data never arrived, also when the rest is fresh. */
  missing?: Missing;
}

/** 'waiting' at first, and 'failed' after as many misses as make old numbers stale. */
export type Missing = 'waiting' | 'failed';

export interface ResourceHealth {
  missedPolls: number;
  lastUpdated: Date | null;
}

// How many polls in a row have to fail before old numbers stop passing for current
// ones. The same for one failing request and for a lost connection.
export const MISSED_POLLS_BEFORE_STALE = 3;

export const NEVER_LOADED: ResourceHealth = { missedPolls: 0, lastUpdated: null };
export const FRESH_STATUS: ResourceStatus = { freshness: 'fresh', lastUpdated: null };
export const LOADING_STATUS: ResourceStatus = {
  freshness: 'loading',
  lastUpdated: null,
  missing: 'waiting',
};

export function toResourceStatus(health: ResourceHealth, offline: boolean): ResourceStatus {
  if (offline || health.missedPolls >= MISSED_POLLS_BEFORE_STALE) {
    const { lastUpdated } = health;
    if (!lastUpdated) return { freshness: 'stale', lastUpdated, missing: 'failed' };
    return { freshness: 'stale', lastUpdated };
  }
  return health.lastUpdated ? FRESH_STATUS : LOADING_STATUS;
}

// For a card with data from several requests. One outdated value makes it stale,
// dated by the oldest. Data that never loaded shows as "—" in its own place and
// doesn't make the numbers next to it stale. But it is missing, and the board says so:
// nobody can tell that all is well without it.
export function combineStatus(statuses: ResourceStatus[]): ResourceStatus {
  const outdated = statuses
    .filter((status) => status.freshness === 'stale' && status.lastUpdated)
    .sort((a, b) => a.lastUpdated!.getTime() - b.lastUpdated!.getTime());
  const status =
    outdated[0] ??
    statuses.find((status) => status.freshness === 'fresh') ??
    statuses.find((status) => status.freshness === 'stale') ??
    LOADING_STATUS;
  const missing = worstMissing(statuses);
  return missing ? { ...status, missing } : status;
}

export function worstMissing(statuses: readonly ResourceStatus[]): Missing | undefined {
  const missing = statuses.map((status) => status.missing);
  return missing.find((state) => state === 'failed') ?? missing.find((state) => state);
}
