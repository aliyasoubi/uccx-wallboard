/** How current the data behind a card is. */
export interface ResourceStatus {
  freshness: 'loading' | 'fresh' | 'stale';
  /** For stale data, when it was last right. Null if it never loaded. */
  lastUpdated: Date | null;
}

export interface ResourceHealth {
  missedPolls: number;
  lastUpdated: Date | null;
}

// How many polls in a row have to fail before old numbers stop passing for current
// ones. The same for one failing request and for a lost connection.
export const MISSED_POLLS_BEFORE_STALE = 3;

export const NEVER_LOADED: ResourceHealth = { missedPolls: 0, lastUpdated: null };
export const FRESH_STATUS: ResourceStatus = { freshness: 'fresh', lastUpdated: null };
export const LOADING_STATUS: ResourceStatus = { freshness: 'loading', lastUpdated: null };

export function toResourceStatus(health: ResourceHealth, offline: boolean): ResourceStatus {
  if (offline || health.missedPolls >= MISSED_POLLS_BEFORE_STALE) {
    return { freshness: 'stale', lastUpdated: health.lastUpdated };
  }
  return health.lastUpdated ? FRESH_STATUS : LOADING_STATUS;
}

// For a card with data from several requests. One outdated value makes it stale,
// dated by the oldest. Data that never loaded shows as "—" in its own place and
// doesn't make the numbers next to it stale.
export function combineStatus(statuses: ResourceStatus[]): ResourceStatus {
  const outdated = statuses
    .filter((status) => status.freshness === 'stale' && status.lastUpdated)
    .sort((a, b) => a.lastUpdated!.getTime() - b.lastUpdated!.getTime());
  return (
    outdated[0] ??
    statuses.find((status) => status.freshness === 'fresh') ??
    statuses.find((status) => status.freshness === 'stale') ??
    LOADING_STATUS
  );
}
