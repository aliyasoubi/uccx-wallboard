import { ResourceStatus } from '../models/domain';
import { combineStatus, FRESH_STATUS, LOADING_STATUS, toResourceStatus } from './freshness.policy';

describe('freshness.policy', () => {
  const earlier = new Date('2026-07-21T08:00:00Z');
  const later = new Date('2026-07-21T09:00:00Z');
  const stale = (lastUpdated: Date | null): ResourceStatus => ({ freshness: 'stale', lastUpdated });

  it('turns stale on the third missed poll, not before', () => {
    const after = (missedPolls: number) =>
      toResourceStatus({ missedPolls, lastUpdated: earlier }, false).freshness;
    expect([0, 1, 2, 3, 4].map(after)).toEqual(['fresh', 'fresh', 'fresh', 'stale', 'stale']);
  });

  it('is stale while offline however recent the data is', () => {
    expect(toResourceStatus({ missedPolls: 0, lastUpdated: later }, true)).toEqual(stale(later));
  });

  describe('combineStatus', () => {
    it('is fresh when everything is', () => {
      expect(combineStatus(FRESH_STATUS, FRESH_STATUS)).toEqual(FRESH_STATUS);
    });

    it('is stale when any source is, dated by the oldest', () => {
      expect(combineStatus(FRESH_STATUS, stale(later), stale(earlier))).toEqual(stale(earlier));
    });

    it('does not let a source that never loaded mark a healthy one stale', () => {
      expect(combineStatus(stale(null), FRESH_STATUS)).toEqual(FRESH_STATUS);
    });

    it('reports no data only when nothing has loaded', () => {
      expect(combineStatus(stale(null), stale(null))).toEqual(stale(null));
      expect(combineStatus(LOADING_STATUS, LOADING_STATUS)).toEqual(LOADING_STATUS);
    });
  });
});
