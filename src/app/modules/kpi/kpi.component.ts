import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { AppConfigService } from '../../core/config/app-config.service';
import { DEFAULT_MODULE_SETTINGS, FieldOf, MODULES } from '../../core/config/modules';
import { CallSummary, ServiceMetrics } from '../../core/models';
import { FRESH_STATUS, ResourceStatus } from '../../core/policies/freshness.policy';
import { getInverseSeverity, getSeverity } from '../../core/policies/status-thresholds.policy';
import { Tile, TilePanelComponent } from '../../shared/components';
import { formatDuration } from '../../shared/pipes/format-duration.pipe';

type Measure = Pick<Tile, 'value' | 'severity'>;

@Component({
  selector: 'app-kpi',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TilePanelComponent],
  template: `
    <app-tile-panel
      icon="ti-chart-bar"
      [heading]="settings().title"
      [status]="status()"
      [tiles]="tiles()"
    />
  `,
  styleUrl: '../compact-module.scss',
})
export class KpiComponent {
  private readonly appConfig = inject(AppConfigService);

  readonly settings = input(DEFAULT_MODULE_SETTINGS.kpi);
  readonly callSummary = input<CallSummary>();
  readonly serviceMetrics = input<ServiceMetrics>();
  readonly status = input<ResourceStatus>(FRESH_STATUS);

  readonly tiles = computed(() =>
    this.settings().fields.map((field): Tile => ({
      label: MODULES.kpi.fields[field],
      ...this.measure(field),
    })),
  );

  private measure(field: FieldOf<'kpi'>): Measure {
    const limits = this.appConfig.config().thresholds;
    const calls = this.callSummary();
    switch (field) {
      case 'fcr': {
        const fcr = this.serviceMetrics()?.fcrPercent;
        return {
          value: Number.isFinite(fcr) ? `${fcr}%` : '—',
          severity: getInverseSeverity(fcr, limits.fcrPercent),
        };
      }
      case 'awd':
        return {
          value: formatDuration(calls?.avgWaitSeconds),
          severity: getSeverity(calls?.avgWaitSeconds, limits.avgWaitSeconds),
        };
      case 'aht':
        return {
          value: formatDuration(calls?.avgTalkSeconds),
          severity: getSeverity(calls?.avgTalkSeconds, limits.avgTalkSeconds),
        };
      case 'calls-in-queue':
        return {
          value: calls?.callsWaiting ?? '—',
          severity: getSeverity(calls?.callsWaiting, limits.callsWaiting),
        };
    }
  }
}
