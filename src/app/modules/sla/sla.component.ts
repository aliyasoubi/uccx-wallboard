import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { AppConfigService } from '../../core/config/app-config.service';
import { DEFAULT_MODULE_SETTINGS } from '../../core/config/modules';
import { ServiceMetrics } from '../../core/models';
import { FRESH_STATUS, ResourceStatus } from '../../core/policies/freshness.policy';
import { GaugePanelComponent } from '../../shared/components';

@Component({
  selector: 'app-sla',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [GaugePanelComponent],
  template: `
    <app-gauge-panel
      icon="ti-shield-check"
      unit="%"
      [max]="100"
      [heading]="settings().title"
      [value]="serviceMetrics()?.slaPercent"
      [thresholds]="thresholds()"
      [severityLabels]="severityLabels"
      [status]="status()"
    />
  `,
  styleUrl: '../filling-module.scss',
})
export class SlaComponent {
  private readonly appConfig = inject(AppConfigService);

  readonly settings = input(DEFAULT_MODULE_SETTINGS.sla);
  readonly serviceMetrics = input<ServiceMetrics>();
  readonly status = input<ResourceStatus>(FRESH_STATUS);

  readonly thresholds = computed(() => this.appConfig.config().thresholds.slaPercent);
  readonly severityLabels = {
    normal: 'On Target',
    warning: 'At Risk',
    critical: 'Breached',
  } as const;
}
