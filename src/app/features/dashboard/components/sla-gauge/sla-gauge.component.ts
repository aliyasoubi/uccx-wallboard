import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { ResourceStatus, ServiceMetrics, Severity } from '../../../../core/models/domain';
import { AppConfigService } from '../../../../core/config/app-config.service';
import { FRESH_STATUS } from '../../../../core/policies/freshness.policy';
import { GaugePanelComponent } from '../../../../shared/components';

// Module 7, "SLA Gauge". Says what is specific to SLA (which metric, which
// threshold, what the severities are called); GaugePanelComponent does the rest.
@Component({
  selector: 'app-sla-gauge',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [GaugePanelComponent],
  templateUrl: './sla-gauge.component.html',
  styleUrl: './sla-gauge.component.scss',
})
export class SlaGaugeComponent {
  private readonly appConfig = inject(AppConfigService);

  readonly metrics = input<ServiceMetrics | null>(null);
  readonly status = input<ResourceStatus>(FRESH_STATUS);

  readonly maxPercent = 100;
  readonly thresholds = computed(() => this.appConfig.config().thresholds.slaPercent);
  readonly severityLabels: Record<Severity, string> = {
    normal: 'On Target',
    warning: 'At Risk',
    critical: 'Breached',
  };
}
