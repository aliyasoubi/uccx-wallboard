import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { AppConfigService } from '../../core/config/app-config.service';
import { DEFAULT_MODULE_SETTINGS, FieldOf, MODULES } from '../../core/config/modules';
import { CallSummary } from '../../core/models';
import { FRESH_STATUS, ResourceStatus } from '../../core/policies/freshness.policy';
import { getRatioSeverity } from '../../core/policies/status-thresholds.policy';
import { Tile, TilePanelComponent } from '../../shared/components';

@Component({
  selector: 'app-calls-summary',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TilePanelComponent],
  template: `
    <app-tile-panel
      icon="ti-phone-call"
      [heading]="settings().title"
      [status]="status()"
      [tiles]="tiles()"
    />
  `,
  styleUrl: '../compact-module.scss',
})
export class CallsSummaryComponent {
  private readonly appConfig = inject(AppConfigService);

  readonly settings = input(DEFAULT_MODULE_SETTINGS['calls-summary']);
  readonly callSummary = input<CallSummary>();
  readonly outboundCalls = input<number>();
  readonly status = input<ResourceStatus>(FRESH_STATUS);

  readonly tiles = computed(() => this.settings().fields.map((field) => this.tile(field)));

  private tile(field: FieldOf<'calls-summary'>): Tile {
    const label = MODULES['calls-summary'].fields[field];
    const calls = this.callSummary();
    switch (field) {
      case 'incoming':
        return {
          label,
          value: calls?.totalCalls ?? '—',
          icon: 'ti-phone-incoming',
          iconColorVar: 'var(--color-direction-inbound)',
        };
      case 'outbound':
        return {
          label,
          value: this.outboundCalls() ?? '—',
          icon: 'ti-phone-outgoing',
          iconColorVar: 'var(--color-direction-outbound)',
        };
      case 'answered':
        return {
          label,
          value: calls?.handledCalls ?? '—',
          icon: 'ti-phone-check',
          iconColorVar: 'var(--color-text-secondary)',
        };
      case 'abandoned':
        return {
          label,
          value: calls?.abandonedCalls ?? '—',
          severity: getRatioSeverity(
            calls?.abandonedCalls,
            calls?.totalCalls,
            this.appConfig.config().thresholds.abandonedRatio,
          ),
          icon: 'ti-phone-x',
          iconColorVar: 'var(--color-text-secondary)',
        };
    }
  }
}
