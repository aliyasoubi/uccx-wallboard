import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { AppConfigService } from '../../core/config/app-config.service';
import { DEFAULT_MODULE_SETTINGS } from '../../core/config/modules';
import { ServiceMetrics } from '../../core/models';
import { FRESH_STATUS, ResourceStatus } from '../../core/policies/freshness.policy';
import { GaugePanelComponent } from '../../shared/components';

@Component({
  selector: 'app-csat',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [GaugePanelComponent],
  template: `
    <app-gauge-panel
      icon="ti-mood-smile"
      normalColorVar="var(--color-status-accent)"
      [max]="5"
      [heading]="settings().title"
      [value]="serviceMetrics()?.csatScore"
      [thresholds]="thresholds()"
      [severityLabels]="severityLabels"
      [status]="status()"
    />
  `,
  styleUrl: '../filling-module.scss',
})
export class CsatComponent {
  private readonly appConfig = inject(AppConfigService);

  readonly settings = input(DEFAULT_MODULE_SETTINGS.csat);
  readonly serviceMetrics = input<ServiceMetrics>();
  readonly status = input<ResourceStatus>(FRESH_STATUS);

  readonly thresholds = computed(() => this.appConfig.config().thresholds.csatScore);
  readonly severityLabels = { normal: 'Satisfied', warning: 'Slipping', critical: 'Poor' } as const;
}
