import {
  combineStatus,
  FRESH_STATUS,
  LOADING_STATUS,
  ResourceStatus,
  toResourceStatus,
  worstMissing,
} from './freshness.policy';

describe('freshness.policy', () => {
  const earlier = new Date('2026-07-21T08:00:00Z');
  const later = new Date('2026-07-21T09:00:00Z');
  const stale = (lastUpdated: Date): ResourceStatus => ({ freshness: 'stale', lastUpdated });
  const FAILED: ResourceStatus = { freshness: 'stale', lastUpdated: null, missing: 'failed' };

  it('turns stale on the third missed poll, not before', () => {
    const after = (missedPolls: number) =>
      toResourceStatus({ missedPolls, lastUpdated: earlier }, false, 3).freshness;
    expect([0, 1, 2, 3, 4].map(after)).toEqual(['fresh', 'fresh', 'fresh', 'stale', 'stale']);
  });

  it('is stale while offline however recent the data is', () => {
    expect(toResourceStatus({ missedPolls: 0, lastUpdated: later }, true, 3)).toEqual(stale(later));
  });

  it('waits for what never loaded, and calls it failed after the third miss', () => {
    const after = (missedPolls: number, offline = false) =>
      toResourceStatus({ missedPolls, lastUpdated: null }, offline, 3);
    expect(after(2)).toEqual(LOADING_STATUS);
    expect(after(3)).toEqual(FAILED);
    expect(after(0, true)).toEqual(FAILED);
  });

  describe('combineStatus', () => {
    it('is fresh when everything is', () => {
      expect(combineStatus([FRESH_STATUS, FRESH_STATUS])).toEqual(FRESH_STATUS);
    });

    it('is stale when any source is, dated by the oldest', () => {
      expect(combineStatus([FRESH_STATUS, stale(later), stale(earlier)])).toEqual(stale(earlier));
    });

    it('does not let a source that never loaded mark a healthy one stale', () => {
      expect(combineStatus([FAILED, FRESH_STATUS]).freshness).toBe('fresh');
    });

    it('reports no data only when nothing has loaded', () => {
      expect(combineStatus([FAILED, FAILED])).toEqual(FAILED);
      expect(combineStatus([LOADING_STATUS, LOADING_STATUS])).toEqual(LOADING_STATUS);
    });

    it('still says that something is missing next to it', () => {
      expect(combineStatus([FAILED, FRESH_STATUS]).missing).toBe('failed');
      expect(combineStatus([LOADING_STATUS, stale(later)])).toEqual({
        ...stale(later),
        missing: 'waiting',
      });
    });
  });

  it('finds the worst of what is missing', () => {
    expect(worstMissing([])).toBeUndefined();
    expect(worstMissing([FRESH_STATUS, stale(later)])).toBeUndefined();
    expect(worstMissing([FRESH_STATUS, LOADING_STATUS])).toBe('waiting');
    expect(worstMissing([LOADING_STATUS, FAILED])).toBe('failed');
  });
});
