import { ResourceStatus } from '../models/domain';

// Consecutive missed polls before data stops being presented as current. One
// number for both a single dead endpoint (DashboardStoreService) and a full
// outage (PollingDataSource): a missed beat or two is a blip, not an outage.
export const MISSED_POLLS_BEFORE_STALE = 3;

export const FRESH_STATUS: ResourceStatus = { freshness: 'fresh', lastUpdated: null };
export const LOADING_STATUS: ResourceStatus = { freshness: 'loading', lastUpdated: null };

export interface ResourceHealth {
  missedPolls: number;
  lastUpdated: Date | null;
}

export function toResourceStatus(health: ResourceHealth, offline: boolean): ResourceStatus {
  if (offline || health.missedPolls >= MISSED_POLLS_BEFORE_STALE) {
    return { freshness: 'stale', lastUpdated: health.lastUpdated };
  }
  return health.lastUpdated ? FRESH_STATUS : LOADING_STATUS;
}

// For a panel fed by several resources. Any outdated value on screen makes the
// panel stale, dated by the oldest one. A resource that never loaded already
// shows as "—" in its own cell, so it doesn't mark its healthy neighbours stale.
export function combineStatus(first: ResourceStatus, ...rest: ResourceStatus[]): ResourceStatus {
  const all = [first, ...rest];
  const outdated = all
    .filter((s) => s.freshness === 'stale' && s.lastUpdated)
    .sort((a, b) => a.lastUpdated!.getTime() - b.lastUpdated!.getTime());
  return (
    outdated[0] ??
    all.find((s) => s.freshness === 'fresh') ??
    all.find((s) => s.freshness === 'stale') ??
    first
  );
}
