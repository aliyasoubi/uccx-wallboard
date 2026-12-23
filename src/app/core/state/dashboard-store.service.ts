import { Injectable, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  Agent,
  AgentOfMonth,
  AgentStateSummary,
  CallDirectionStats,
  CallSummary,
  Queue,
  ResourceKey,
  ResourceStatus,
  ServiceMetrics,
  TotalCallSummary,
} from '../models/domain';
import { AppConfigService } from '../config/app-config.service';
import { resourcesOn } from '../config/board';
import { ConnectionState, DATA_SOURCE } from '../data-access/data-source.token';
import { ResourceHealth, toResourceStatus } from '../policies/freshness.policy';

const NEVER_LOADED: ResourceHealth = { missedPolls: 0, lastUpdated: null };

function mapResources<A, B>(
  source: Record<ResourceKey, A>,
  project: (value: A, key: ResourceKey) => B,
): Record<ResourceKey, B> {
  const keys = Object.keys(source) as ResourceKey[];
  return Object.fromEntries(keys.map((key) => [key, project(source[key], key)])) as Record<
    ResourceKey,
    B
  >;
}

// Single source of truth for dashboard data. Components read signals from
// here — no component ever calls HTTP or the DataSource directly.
@Injectable({ providedIn: 'root' })
export class DashboardStoreService {
  private readonly dataSource = inject(DATA_SOURCE);
  private readonly appConfig = inject(AppConfigService);

  private readonly _callSummary = signal<CallSummary | null>(null);
  private readonly _serviceMetrics = signal<ServiceMetrics | null>(null);
  private readonly _agentStateSummary = signal<AgentStateSummary | null>(null);
  private readonly _agents = signal<Agent[]>([]);
  private readonly _queues = signal<Queue[]>([]);
  private readonly _agentsOfMonth = signal<AgentOfMonth[]>([]);
  private readonly _inboundStats = signal<CallDirectionStats | null>(null);
  private readonly _outboundStats = signal<CallDirectionStats | null>(null);
  private readonly _totalCallSummary = signal<TotalCallSummary | null>(null);
  private readonly _lastUpdated = signal<Date | null>(null);
  private readonly _connectionState = signal<ConnectionState>('connecting');

  private readonly _health = signal<Record<ResourceKey, ResourceHealth>>({
    callSummary: NEVER_LOADED,
    serviceMetrics: NEVER_LOADED,
    agentStateSummary: NEVER_LOADED,
    agents: NEVER_LOADED,
    queues: NEVER_LOADED,
    agentsOfMonth: NEVER_LOADED,
    inboundStats: NEVER_LOADED,
    outboundStats: NEVER_LOADED,
    totalCallSummary: NEVER_LOADED,
  });

  readonly callSummary = this._callSummary.asReadonly();
  readonly serviceMetrics = this._serviceMetrics.asReadonly();
  readonly agentStateSummary = this._agentStateSummary.asReadonly();
  readonly agents = this._agents.asReadonly();
  readonly queues = this._queues.asReadonly();
  readonly agentsOfMonth = this._agentsOfMonth.asReadonly();
  readonly inboundStats = this._inboundStats.asReadonly();
  readonly outboundStats = this._outboundStats.asReadonly();
  readonly totalCallSummary = this._totalCallSummary.asReadonly();
  readonly lastUpdated = this._lastUpdated.asReadonly();
  readonly connectionState = this._connectionState.asReadonly();

  // The signals above hold their last good value when an endpoint fails, which
  // keeps the board populated but would otherwise pass old numbers off as live.
  // This says which of them are still current, so each panel can show it.
  readonly resourceStatus = computed<Record<ResourceKey, ResourceStatus>>(() => {
    const offline = this.connectionState() === 'error';
    return mapResources(this._health(), (health) => toResourceStatus(health, offline));
  });

  // Only what the board shows. The rest is never requested, so it always looks stale.
  readonly hasStaleData = computed(() =>
    [...resourcesOn(this.appConfig.config().board)].some(
      (key) => this.resourceStatus()[key].freshness === 'stale',
    ),
  );

  constructor() {
    this.dataSource.updates$.pipe(takeUntilDestroyed()).subscribe((snapshot) => {
      // Every field but fetchedAt can be null on a partial poll (see
      // DashboardSnapshot) — null means "this resource failed to load THIS
      // tick", not "the real value is empty". Skipping the .set() call for
      // a null field leaves that signal at whatever it already held, so one
      // bad endpoint dims only its own widgets (see resourceStatus) instead
      // of blanking the whole board. A signal only ever regresses to empty/null when its
      // OWN field genuinely reports empty data, never as a side effect of
      // an unrelated field failing.
      if (snapshot.callSummary !== null) this._callSummary.set(snapshot.callSummary);
      if (snapshot.serviceMetrics !== null) this._serviceMetrics.set(snapshot.serviceMetrics);
      if (snapshot.agentStateSummary !== null) {
        this._agentStateSummary.set(snapshot.agentStateSummary);
      }
      if (snapshot.agents !== null) this._agents.set(snapshot.agents);
      if (snapshot.queues !== null) this._queues.set(snapshot.queues);
      if (snapshot.agentsOfMonth !== null) this._agentsOfMonth.set(snapshot.agentsOfMonth);
      if (snapshot.inboundStats !== null) this._inboundStats.set(snapshot.inboundStats);
      if (snapshot.outboundStats !== null) this._outboundStats.set(snapshot.outboundStats);
      if (snapshot.totalCallSummary !== null) {
        this._totalCallSummary.set(snapshot.totalCallSummary);
      }
      // fetchedAt always advances, even on a partial poll — see FooterComponent's
      // staleness display, which is about "did we hear from the BFF at all
      // recently", not "is every widget's data fresh".
      const fetchedAt = new Date(snapshot.fetchedAt);
      this._lastUpdated.set(fetchedAt);
      this._health.update((health) =>
        mapResources(health, (previous, key) =>
          snapshot[key] === null
            ? { ...previous, missedPolls: previous.missedPolls + 1 }
            : { missedPolls: 0, lastUpdated: fetchedAt },
        ),
      );
    });

    this.dataSource.connectionState$.pipe(takeUntilDestroyed()).subscribe((state) => {
      this._connectionState.set(state);
    });
  }
}
