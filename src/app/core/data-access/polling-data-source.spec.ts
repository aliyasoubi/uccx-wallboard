import { signal, WritableSignal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { NEVER, Observable, of, Subject } from 'rxjs';
import { AppConfig, DEFAULT_CONFIG } from '../config/app-config';
import { AppConfigService } from '../config/app-config.service';
import { Snapshot } from '../resources/resources';
import { BffClientService } from './bff-client.service';
import { ConnectionState } from './data-source.token';
import { PollingDataSource } from './polling-data-source';

const INTERVAL_MS = 1000;

const fetchedAt = new Date();
const loaded = (outboundCalls: number): Snapshot => ({
  data: { outboundCalls, queues: null },
  fetchedAt,
});
const FAILED: Snapshot = { data: { outboundCalls: null, queues: null }, fetchedAt };

describe('PollingDataSource', () => {
  let config: WritableSignal<AppConfig>;
  let fetchSnapshot: jasmine.Spy<() => Observable<Snapshot>>;
  let states: ConnectionState[];
  let snapshots: Snapshot[];
  let dataSource: PollingDataSource;

  beforeEach(() => {
    jasmine.clock().install();
    config = signal({ ...DEFAULT_CONFIG, apiBaseUrl: '/a', pollIntervalMs: INTERVAL_MS });
    fetchSnapshot = jasmine.createSpy('fetchSnapshot').and.callFake(() => of(loaded(1)));
    TestBed.configureTestingModule({
      providers: [
        PollingDataSource,
        { provide: BffClientService, useValue: { fetchSnapshot } },
        { provide: AppConfigService, useValue: { config } },
      ],
    });
    dataSource = TestBed.inject(PollingDataSource);
    states = [];
    snapshots = [];
    dataSource.connectionState$.subscribe((state) => states.push(state));
    dataSource.updates$.subscribe((snapshot) => snapshots.push(snapshot));
  });

  afterEach(() => jasmine.clock().uninstall());

  // The address is a signal, and what follows it hears of a change with the next tick.
  const start = () => {
    TestBed.tick();
    jasmine.clock().tick(0);
  };
  const change = (changes: Partial<AppConfig>) =>
    config.update((current) => ({ ...current, ...changes }));
  const nextPolls = (count = 1) => {
    for (let i = 0; i < count; i++) jasmine.clock().tick(INTERVAL_MS);
  };

  it('asks at once, and not only after the first interval', () => {
    start();
    expect(fetchSnapshot).toHaveBeenCalledTimes(1);
    expect(snapshots).toEqual([loaded(1)]);
  });

  it('asks again after each interval', () => {
    start();
    nextPolls(2);
    expect(fetchSnapshot).toHaveBeenCalledTimes(3);
  });

  it('goes on with another interval when the settings change', () => {
    start();
    change({ pollIntervalMs: 5000 });
    TestBed.tick();
    jasmine.clock().tick(1000); // was planned before the change
    expect(fetchSnapshot).toHaveBeenCalledTimes(2);

    jasmine.clock().tick(4999);
    expect(fetchSnapshot).toHaveBeenCalledTimes(2);
    jasmine.clock().tick(1);
    expect(fetchSnapshot).toHaveBeenCalledTimes(3);
  });

  describe('connection', () => {
    it('says so after as many failures as the settings allow', () => {
      change({ missedPollsBeforeStale: 1 });
      fetchSnapshot.and.callFake(() => of(FAILED));
      start();
      expect(states).toEqual(['connecting', 'error']);
    });

    it('is "connecting" and not "live" until the first answer', () => {
      expect(states).toEqual(['connecting']);
      start();
      expect(states).toEqual(['connecting', 'live']);
    });

    it('is stale after a poll without any answer, and lost after the third in a row', () => {
      fetchSnapshot.and.returnValue(of(FAILED));
      start();
      nextPolls();
      expect(states).toEqual(['connecting', 'stale']);
      nextPolls(2);
      expect(states).toEqual(['connecting', 'stale', 'error']);
    });

    it('is live again with the first answer', () => {
      fetchSnapshot.and.returnValue(of(FAILED));
      start();
      nextPolls(2);
      fetchSnapshot.and.returnValue(of(loaded(2)));
      nextPolls();
      expect(states).toEqual(['connecting', 'stale', 'error', 'live']);
      expect(snapshots.at(-1)?.data.outboundCalls).toBe(2);
    });
  });

  // The store counts what each kind of data has missed, also when all of it did.
  it('passes on a poll without any answer', () => {
    fetchSnapshot.and.returnValue(of(FAILED));
    start();
    expect(snapshots).toEqual([FAILED]);
  });

  // switchMap once cancelled and restarted every fetch slower than the interval, forever.
  // It never failed, so the board said "Live" and never got a number.
  it('waits for a slow fetch instead of starting it again', () => {
    const slow = new Subject<Snapshot>();
    fetchSnapshot.and.returnValue(slow);
    start();
    nextPolls(2);
    expect(fetchSnapshot).toHaveBeenCalledTimes(1);

    slow.next(loaded(3));
    slow.complete();
    expect(snapshots.map(({ data }) => data.outboundCalls)).toEqual([3]);
    nextPolls();
    expect(fetchSnapshot).toHaveBeenCalledTimes(2);
  });

  describe('with another address for the data', () => {
    it('cancels the old request, and asks the new address at once', () => {
      const old = new Subject<Snapshot>();
      fetchSnapshot.and.returnValue(old);
      start();
      expect(old.observed).toBeTrue();

      fetchSnapshot.and.returnValue(of(loaded(5)));
      change({ apiBaseUrl: '/b' });
      start();
      expect(old.observed).toBeFalse();
      expect(snapshots.map(({ data }) => data.outboundCalls)).toEqual([5]);
    });

    it('takes no answer from the old one, not even before it is cancelled', () => {
      const old = new Subject<Snapshot>();
      fetchSnapshot.and.returnValue(old);
      start();
      change({ apiBaseUrl: '/b' });
      old.next(loaded(4));
      expect(snapshots).toEqual([]);
      expect(states).toEqual(['connecting']);
    });

    it('connects again, and does not count the failures of the old one', () => {
      fetchSnapshot.and.returnValue(of(FAILED));
      start();
      nextPolls();
      change({ apiBaseUrl: '/b' });
      start();
      expect(states).toEqual(['connecting', 'stale', 'connecting', 'stale']);
    });

    it('has only one round of polls going', () => {
      start();
      change({ apiBaseUrl: '/b' });
      start();
      fetchSnapshot.calls.reset();
      nextPolls(3);
      expect(fetchSnapshot).toHaveBeenCalledTimes(3);
    });

    it('goes on as before when something else in the settings changes', () => {
      fetchSnapshot.and.returnValue(NEVER);
      start();
      change({ title: 'Another title' });
      start();
      expect(fetchSnapshot).toHaveBeenCalledTimes(1);
    });
  });
});
