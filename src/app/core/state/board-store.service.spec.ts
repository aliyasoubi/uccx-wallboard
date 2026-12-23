import { TestBed } from '@angular/core/testing';
import { Subject } from 'rxjs';
import { boardData, buildAgent, provideConfig } from '../../testing';
import { ConnectionState, DATA_SOURCE } from '../data-access/data-source.token';
import { Snapshot } from '../data-access/resources';
import { BoardStore } from './board-store.service';

const FIRST = new Date('2026-07-21T08:00:00Z');
const LATER = new Date('2026-07-21T08:05:00Z');

describe('BoardStore', () => {
  let updates$: Subject<Snapshot>;
  let connectionState$: Subject<ConnectionState>;
  let store: BoardStore;

  beforeEach(() => {
    updates$ = new Subject();
    connectionState$ = new Subject();
    TestBed.configureTestingModule({
      providers: [
        provideConfig(),
        { provide: DATA_SOURCE, useValue: { updates$, connectionState$ } },
      ],
    });
    store = TestBed.inject(BoardStore);
  });

  const poll = (changes: Snapshot['data'] = {}, times = 1, fetchedAt = FIRST) => {
    for (let i = 0; i < times; i++)
      updates$.next({ data: { ...boardData, ...changes }, fetchedAt });
  };

  it('has no data before the first poll', () => {
    expect(store.data()).toEqual({});
    expect(store.lastUpdated()).toBeNull();
    expect(store.connectionState()).toBe('connecting');
  });

  it('holds what the last poll brought', () => {
    poll({ outboundCalls: 1 });
    poll();
    expect(store.data()).toEqual(boardData);
    expect(store.lastUpdated()).toEqual(FIRST);
  });

  it('follows the connection', () => {
    connectionState$.next('stale');
    expect(store.connectionState()).toBe('stale');
  });

  it('keeps the old value of a request that failed, and takes the others', () => {
    poll();
    poll({ queues: null, outboundCalls: 81 }, 1, LATER);
    expect(store.data().queues).toEqual(boardData.queues);
    expect(store.data().outboundCalls).toBe(81);
    expect(store.lastUpdated()).toEqual(LATER);
  });

  // Nobody logged in is news. A failed request is not.
  it('takes an empty list for what it is', () => {
    poll();
    poll({ agents: [] });
    expect(store.data().agents).toEqual([]);
  });

  it('names an agent of the month from the agent list, also while that list fails', () => {
    const agentsOfMonth = [{ agentId: 'A1', name: null, photoUrl: null }];
    poll({ agents: [buildAgent({ id: 'A1', name: 'Sarah' })], agentsOfMonth });
    expect(store.data().agentsOfMonth?.[0].name).toBe('Sarah');
    poll({ agents: null, agentsOfMonth });
    expect(store.data().agentsOfMonth?.[0].name).toBe('Sarah');
  });

  describe('statusOf', () => {
    const queues = () => store.statusOf(['queues']);

    it('is loading until the first poll, then fresh', () => {
      expect(queues().freshness).toBe('loading');
      poll();
      expect(queues().freshness).toBe('fresh');
      expect(store.hasStaleData()).toBeFalse();
    });

    it('is stale from the third failure in a row, dated by the last good load', () => {
      poll();
      poll({ queues: null }, 2, LATER);
      expect(queues().freshness).toBe('fresh');
      poll({ queues: null }, 1, LATER);
      expect(queues()).toEqual({ freshness: 'stale', lastUpdated: FIRST });
      expect(store.statusOf(['agents']).freshness).toBe('fresh');
      expect(store.hasStaleData()).toBeTrue();
    });

    it('is fresh again as soon as the data loads', () => {
      poll();
      poll({ queues: null }, 5);
      poll();
      expect(queues().freshness).toBe('fresh');
      expect(store.hasStaleData()).toBeFalse();
    });

    // No polls arrive then, so no failures can be counted.
    it('is stale for everything while the connection is lost', () => {
      poll();
      connectionState$.next('error');
      expect(store.statusOf(['agents'])).toEqual({ freshness: 'stale', lastUpdated: FIRST });
      connectionState$.next('live');
      expect(store.hasStaleData()).toBeFalse();
    });

    it('has no date for data that never loaded', () => {
      poll({ queues: null }, 3);
      expect(queues()).toEqual({ freshness: 'stale', lastUpdated: null });
    });
  });
});
