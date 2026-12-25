import { computed, inject, Injectable, signal } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { DATA_SOURCE } from '../data-access/data-source.token';
import { BoardData, ResourceKey, Snapshot } from '../data-access/resources';
import { withNamesFrom } from '../data-access/resources/agents-of-month';
import { CALLS } from '../metrics/call-metrics';
import { Metric } from '../metrics/metric';
import {
  combineStatus,
  NEVER_LOADED,
  ResourceHealth,
  ResourceStatus,
  toResourceStatus,
} from '../policies/freshness.policy';
import { BOARD_MEMORY } from './board-memory';
import { TrendLog, Trends } from './trend-log';

type CallMetric = Metric<Partial<BoardData>>;
const TREND_METRICS = Object.entries<CallMetric>(CALLS).filter(([, metric]) => metric.trend);

// All live data of the board. Only BoardComponent and the board editor read it, and
// hand each card what it needs.
@Injectable({ providedIn: 'root' })
export class BoardStore {
  private readonly dataSource = inject(DATA_SOURCE);

  private readonly received = signal<Partial<BoardData>>({});
  private readonly health = signal<Partial<Record<ResourceKey, ResourceHealth>>>({});
  private readonly _lastUpdated = signal<Date | null>(null);
  private readonly _trends = signal<Trends>({});
  private readonly trendLog = new TrendLog(inject(BOARD_MEMORY)('trends'));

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
    return combineStatus(keys.map((key) => toResourceStatus(health[key] ?? NEVER_LOADED, offline)));
  }

  // A failed request changes nothing on screen: the old value stays, and after a
  // few misses statusOf() says that it is old.
  private receive({ data, fetchedAt }: Snapshot): void {
    const health = { ...this.health() };
    for (const key of Object.keys(data) as ResourceKey[]) {
      const previous = health[key] ?? NEVER_LOADED;
      health[key] =
        data[key] === null
          ? { ...previous, missedPolls: previous.missedPolls + 1 }
          : { missedPolls: 0, lastUpdated: fetchedAt };
    }
    const loaded: Partial<BoardData> = Object.fromEntries(
      Object.entries(data).filter(([, value]) => value !== null),
    );
    const numbers = TREND_METRICS.map(([name, metric]) => [name, metric.read(loaded)]);

    this.received.update((current) => ({ ...current, ...loaded }));
    this.health.set(health);
    this._lastUpdated.set(fetchedAt);
    this._trends.set(this.trendLog.add(Object.fromEntries(numbers), fetchedAt.getTime()));
  }
}
