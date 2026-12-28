import { signal, WritableSignal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Subject } from 'rxjs';
import { boardData, buildAgent, provideConfig, testConfig } from '../../testing';
import { AppConfig } from '../config/app-config';
import { ConnectionState, DATA_SOURCE } from '../data-access/data-source.token';
import { Snapshot } from '../resources/resources';
import { BoardStore } from './board-store.service';

const FIRST = new Date('2026-07-21T08:00:00Z');
const LATER = new Date('2026-07-21T08:05:00Z');

describe('BoardStore', () => {
  let updates$: Subject<Snapshot>;
  let connectionState$: Subject<ConnectionState>;
  let source: WritableSignal<string>;
  let store: BoardStore;
  let config: WritableSignal<AppConfig>;

  beforeEach(() => {
    localStorage.clear();
    updates$ = new Subject();
    connectionState$ = new Subject();
    source = signal('/a');
    TestBed.configureTestingModule({
      providers: [
        provideConfig((config = testConfig())),
        { provide: DATA_SOURCE, useValue: { updates$, connectionState$, source } },
      ],
    });
    store = TestBed.inject(BoardStore);
  });

  afterEach(() => localStorage.clear());

  const poll = (changes: Snapshot['data'] = {}, times = 1, fetchedAt = FIRST) => {
    for (let i = 0; i < times; i++)
      updates$.next({ data: { ...boardData, ...changes }, fetchedAt });
  };

  const failAll = (times: number) => {
    const data = Object.fromEntries(Object.keys(boardData).map((key) => [key, null]));
    for (let i = 0; i < times; i++) updates$.next({ data, fetchedAt: LATER });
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

  it('has no new numbers when nothing loaded', () => {
    poll();
    failAll(1);
    expect(store.data()).toEqual(boardData);
    expect(store.lastUpdated()).toEqual(FIRST);
    expect(store.trends()['sla'].length).toBe(1);
  });

  // Another address for the data means other people and other numbers.
  it('starts again when the numbers come from somewhere else', () => {
    poll();
    source.set('/b');
    expect(store.data()).toEqual({});
    expect(store.lastUpdated()).toBeNull();
    expect(store.trends()).toEqual({});
    expect(store.statusOf(['queues']).freshness).toBe('loading');

    poll({ serviceMetrics: { ...boardData.serviceMetrics, slaPercent: 80 } }, 1, LATER);
    expect(store.trends()['sla'].map(({ value }) => value)).toEqual([80]);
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
    poll({ agents: null, agentsOfMonth });
    expect(store.data().agentsOfMonth?.[0].name).toBeNull();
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
    });

    it('is stale from the third failure in a row, dated by the last good load', () => {
      poll();
      poll({ queues: null }, 2, LATER);
      expect(queues().freshness).toBe('fresh');
      poll({ queues: null }, 1, LATER);
      expect(queues()).toEqual({ freshness: 'stale', lastUpdated: FIRST });
      expect(store.statusOf(['agents']).freshness).toBe('fresh');
    });

    it('is fresh again as soon as the data loads', () => {
      poll();
      poll({ queues: null }, 5);
      poll();
      expect(queues().freshness).toBe('fresh');
    });

    // No polls arrive then, so no failures can be counted.
    it('is stale after as many failures as the settings allow', () => {
      config.update((current) => ({ ...current, missedPollsBeforeStale: 1 }));
      poll();
      poll({ queues: null });
      expect(queues()).toEqual({ freshness: 'stale', lastUpdated: FIRST });
    });

    it('is stale for everything while the connection is lost', () => {
      poll();
      connectionState$.next('error');
      expect(store.statusOf(['agents'])).toEqual({ freshness: 'stale', lastUpdated: FIRST });
      connectionState$.next('live');
      expect(store.statusOf(['agents']).freshness).toBe('fresh');
    });

    it('has no date for data that never loaded', () => {
      poll({ queues: null }, 3);
      expect(queues()).toEqual({ freshness: 'stale', lastUpdated: null, missing: 'failed' });
    });

    // Failed polls were once not counted while nothing at all loaded. The first request to
    // succeed then made the others look current, with numbers from before the failure.
    it('stays stale for what still fails when the connection comes back in part', () => {
      poll();
      failAll(3);
      connectionState$.next('error');
      connectionState$.next('live');
      poll({ queues: null }, 1, LATER);
      expect(queues()).toEqual({ freshness: 'stale', lastUpdated: FIRST });
      expect(store.statusOf(['agents']).freshness).toBe('fresh');
    });

    // Its old numbers were still there, and passed for current ones.
    it('is loading for a card that is back on the board after a while', () => {
      poll();
      updates$.next({ data: { agents: boardData.agents }, fetchedAt: LATER });
      expect(store.data().queues).toBeUndefined();

      poll({ queues: null }, 1, LATER);
      expect(store.data().queues).toBeUndefined();
      expect(queues()).toEqual({ freshness: 'loading', lastUpdated: null, missing: 'waiting' });
      poll();
      expect(queues().freshness).toBe('fresh');
    });
  });

  it('remembers how the numbers with a trend changed, and only those', () => {
    const { serviceMetrics } = boardData;
    poll();
    poll({ serviceMetrics: { ...serviceMetrics, slaPercent: 80 } }, 1, LATER);
    expect(store.trends()['sla'].map(({ value }) => value)).toEqual([94.6, 80]);
    expect(Object.keys(store.trends())).toEqual(['sla', 'csat', 'fcr']);
  });

  // It would draw a line to a number that nobody has measured.
  it('adds nothing to a trend while its request fails', () => {
    poll();
    poll({ serviceMetrics: null }, 1, LATER);
    expect(store.trends()['sla'].length).toBe(1);
  });

  it('says that the numbers are made up only when they are', () => {
    expect(store.isSample).toBeFalse();
  });
});
