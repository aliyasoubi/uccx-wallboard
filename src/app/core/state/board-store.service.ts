import { computed, inject, Injectable, linkedSignal, WritableSignal } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { AppConfigService } from '../config/app-config.service';
import { DATA_SOURCE } from '../data-access/data-source.token';
import { BOARD_MEMORY } from '../memory/board-memory';
import { CALLS } from '../metrics/call-metrics';
import { Metric } from '../metrics/metric';
import { Trends } from '../models';
import {
  combineStatus,
  NEVER_LOADED,
  ResourceHealth,
  ResourceStatus,
  toResourceStatus,
} from '../policies/freshness.policy';
import { withNamesFrom } from '../resources/agents-of-month';
import { BoardData, ResourceKey, Snapshot } from '../resources/resources';
import { TrendLog } from './trend-log';

type CallMetric = Metric<Partial<BoardData>>;
const TREND_METRICS = Object.entries<CallMetric>(CALLS).filter(([, metric]) => metric.trend);

// All live data of the board. Only BoardComponent and the board editor read it, and
// hand each card what it needs.
@Injectable({ providedIn: 'root' })
export class BoardStore {
  private readonly dataSource = inject(DATA_SOURCE);
  private readonly config = inject(AppConfigService).config;
  private readonly keyFor = inject(BOARD_MEMORY);
  private readonly source = computed(() => this.dataSource.source?.() ?? '');

  private readonly received = this.perSource<Partial<BoardData>>({});
  private readonly health = this.perSource<Partial<Record<ResourceKey, ResourceHealth>>>({});
  private readonly _lastUpdated = this.perSource<Date | null>(null);
  private readonly _trends = this.perSource<Trends>({});
  // The key is another one for another source, so this is a new log then.
  private readonly trendLog = computed(() => new TrendLog(this.keyFor('trends')));

  /** True for made-up numbers, which must never pass for real ones. */
  readonly isSample = this.dataSource.isSample ?? false;
  readonly lastUpdated = this._lastUpdated.asReadonly();
  readonly trends = this._trends.asReadonly();
  readonly connectionState = toSignal(this.dataSource.connectionState$, {
    initialValue: 'connecting',
  });

  /** The last good value of everything. What has never loaded is missing. */
  readonly data = computed((): Partial<BoardData> => {
    const data = this.received();
    if (!data.agentsOfMonth) return data;
    return { ...data, agentsOfMonth: withNamesFrom(data.agents ?? [], data.agentsOfMonth) };
  });

  constructor() {
    this.dataSource.updates$
      .pipe(takeUntilDestroyed())
      .subscribe((snapshot) => this.receive(snapshot));
  }

  /** How current a card with this data is. */
  statusOf(keys: readonly ResourceKey[]): ResourceStatus {
    const offline = this.connectionState() === 'error';
    const health = this.health();
    const { missedPollsBeforeStale } = this.config();
    return combineStatus(
      keys.map((key) =>
        toResourceStatus(health[key] ?? NEVER_LOADED, offline, missedPollsBeforeStale),
      ),
    );
  }

  // A failed request changes nothing on screen: the old value stays, and after a
  // few misses statusOf() says that it is old.
  //
  // What was not requested is forgotten, because no card shows it. If one does again later,
  // it has to wait for a new answer: the old one may be from hours ago.
  private receive({ data, fetchedAt }: Snapshot): void {
    const requested = Object.keys(data) as ResourceKey[];
    const before = this.health();
    const health = requested.map((key): [ResourceKey, ResourceHealth] => {
      const { missedPolls, lastUpdated } = before[key] ?? NEVER_LOADED;
      return data[key] === null
        ? [key, { missedPolls: missedPolls + 1, lastUpdated }]
        : [key, { missedPolls: 0, lastUpdated: fetchedAt }];
    });
    const loaded: Partial<BoardData> = Object.fromEntries(
      Object.entries(data).filter(([, value]) => value !== null),
    );
    const kept = Object.entries(this.received()).filter(([key]) => key in data);

    this.received.set({ ...Object.fromEntries(kept), ...loaded });
    this.health.set(Object.fromEntries(health));
    if (Object.keys(loaded).length === 0) return;

    const numbers = TREND_METRICS.map(([name, metric]) => [name, metric.read(loaded)]);
    this._lastUpdated.set(fetchedAt);
    this._trends.set(this.trendLog().add(Object.fromEntries(numbers), fetchedAt.getTime()));
  }

  // Back to the start with another source. At once, and not with its first answer: until
  // then, the numbers of one team would show under the name of another.
  private perSource<T>(start: T): WritableSignal<T> {
    return linkedSignal({ source: this.source, computation: () => start });
  }
}
