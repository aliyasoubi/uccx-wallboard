import { HttpClient } from '@angular/common/http';
import { inject, Injectable, InjectionToken } from '@angular/core';
import { concatMap, expand, forkJoin, from, map, Observable, of, switchMap, timer } from 'rxjs';
import { AppConfigService } from '../../config/app-config.service';
import { Agent } from '../../models';
import { TREND_SPAN_MS } from '../../state/trend-log';
import { ConnectionState, DataSource } from '../data-source.token';
import { BoardData, ResourceKey, RESOURCES, Snapshot } from '../resources';
import { SampleCallCenter } from './sample-call-center';

/** What stands after ?sample= in the address: `large`, or nothing. */
export const SAMPLE_SIZE = new InjectionToken<string>('SAMPLE_SIZE', {
  providedIn: 'root',
  factory: () => new URLSearchParams(location.search).get('sample') ?? '',
});

const LARGE = { queues: 9, agents: 28 };
// Some of them are long, like real ones, so that a card without room for them shows it here
// and not on the wall.
const MORE_QUEUES = [
  ...['Customer service', 'Technical support', 'VIP', 'Complaints and returns'],
  ...['Partners', 'Night line'],
];
const MORE_AGENTS = [
  ...['Olivia Martin', 'Christopher Williams', 'Ava Lewis', 'Liam Walker', 'Mia Hall'],
  ...['Alexandra Rodriguez', 'Zoe Young', 'Ethan King', 'Elizabeth Campbell', 'Mason Scott'],
  ...['Chloe Green', 'Logan Baker', 'Maximilian Schmidt', 'Jacob Nelson', 'Grace Carter'],
  ...['Owen Mitchell', 'Nora Perez', 'Leo Roberts', 'Ruby Turner'],
];

// Stands in for the backend while developing, and on any board with ?sample in its
// address. A wall display doesn't download it. The numbers change at the pace of real
// ones, and the board says that they are made up.
@Injectable()
export class SampleDataSource implements DataSource {
  private readonly http = inject(HttpClient);
  private readonly appConfig = inject(AppConfigService);
  private readonly size = inject(SAMPLE_SIZE);

  readonly isSample = true;
  readonly connectionState$: Observable<ConnectionState> = of('live');

  readonly updates$: Observable<Snapshot> = this.responses().pipe(
    map((start) => new SampleCallCenter(this.size === 'large' ? enlarge(start) : start)),
    switchMap((center) => {
      // An hour that is over already, so that the trends have something to show.
      const now = Date.now();
      const minutes = Array.from({ length: TREND_SPAN_MS / 60_000 }, (_, i) => i);
      const past = from(minutes).pipe(
        map((minute) => snapshot(center.pass(60), now - TREND_SPAN_MS + minute * 60_000)),
      );
      const interval = () => Math.max(1000, this.appConfig.config().pollIntervalMs);
      const present = timer(0).pipe(
        expand(() => timer(interval())),
        map(() => snapshot(center.pass(Math.round(interval() / 1000)), Date.now())),
      );
      return from([past, present]).pipe(concatMap((snapshots) => snapshots));
    }),
  );

  private responses(): Observable<BoardData> {
    const requests = Object.fromEntries(
      (Object.keys(RESOURCES) as ResourceKey[]).map((key) => {
        const { fixture, map: toModel } = RESOURCES[key];
        const response = this.http.get(`assets/fixtures/${fixture}`);
        return [key, response.pipe(map((body): unknown => toModel(body)))];
      }),
    );
    return forkJoin(requests) as unknown as Observable<BoardData>;
  }
}

function snapshot(data: BoardData, at: number): Snapshot {
  return { data, fetchedAt: new Date(at) };
}

/** The same call center with more queues and more agents, to see how a board copes. */
function enlarge(start: BoardData): BoardData {
  const repeat = <T>(items: T[], count: number, change: (item: T, index: number) => T): T[] =>
    Array.from({ length: count }, (_, i) =>
      i < items.length ? items[i] : change(items[i % items.length], i - items.length),
    );
  return {
    ...start,
    queues: repeat(start.queues, LARGE.queues, (queue, i) => ({ ...queue, name: MORE_QUEUES[i] })),
    agents: repeat(start.agents, LARGE.agents, (agent, i): Agent => ({
      ...agent,
      id: `S${i}`,
      name: MORE_AGENTS[i],
    })),
  };
}
