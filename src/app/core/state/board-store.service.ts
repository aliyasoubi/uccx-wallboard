import { computed, inject, Injectable, signal } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { AppConfigService } from '../config/app-config.service';
import { resourcesOn } from '../config/board';
import { DATA_SOURCE } from '../data-access/data-source.token';
import { BoardData, ResourceKey, Snapshot } from '../data-access/resources';
import { withNamesFrom } from '../data-access/resources/agents-of-month';
import {
  combineStatus,
  NEVER_LOADED,
  ResourceHealth,
  ResourceStatus,
  toResourceStatus,
} from '../policies/freshness.policy';

// All live data of the board. Only BoardComponent reads it, and hands each module
// what it needs.
@Injectable({ providedIn: 'root' })
export class BoardStore {
  private readonly dataSource = inject(DATA_SOURCE);
  private readonly appConfig = inject(AppConfigService);

  private readonly received = signal<Partial<BoardData>>({});
  private readonly health = signal<Partial<Record<ResourceKey, ResourceHealth>>>({});
  private readonly _lastUpdated = signal<Date | null>(null);

  readonly lastUpdated = this._lastUpdated.asReadonly();
  readonly connectionState = toSignal(this.dataSource.connectionState$, {
    initialValue: 'connecting',
  });

  /** The last good value of everything. What has never loaded is missing. */
  readonly data = computed((): Partial<BoardData> => {
    const data = this.received();
    if (!data.agentsOfMonth) return data;
    return { ...data, agentsOfMonth: withNamesFrom(data.agents ?? [], data.agentsOfMonth) };
  });

  readonly hasStaleData = computed(() =>
    [...resourcesOn(this.appConfig.config().board)].some(
      (key) => this.statusOf([key]).freshness === 'stale',
    ),
  );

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
    const loaded = Object.entries(data).filter(([, value]) => value !== null);

    this.received.update((current) => ({ ...current, ...Object.fromEntries(loaded) }));
    this.health.set(health);
    this._lastUpdated.set(fetchedAt);
  }
}
