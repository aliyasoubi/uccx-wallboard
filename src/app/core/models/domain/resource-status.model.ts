// How current one backend resource is, as the board should present it.
// 'stale' with a null lastUpdated means the resource keeps failing and never
// loaded at all, so there is no old value on screen to date.
export interface ResourceStatus {
  freshness: 'loading' | 'fresh' | 'stale';
  lastUpdated: Date | null;
}
