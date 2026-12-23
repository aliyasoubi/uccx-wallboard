import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { ResourceStatus, ServiceMetrics, Severity } from '../../../../core/models/domain';
import { AppConfigService } from '../../../../core/config/app-config.service';
import { FRESH_STATUS } from '../../../../core/policies/freshness.policy';
import { GaugePanelComponent } from '../../../../shared/components';

// Module 8, "Customer Satisfaction" gauge. Says what is specific to CSAT;
// GaugePanelComponent does the rest (see SlaGaugeComponent, its sibling).
@Component({
  selector: 'app-customer-satisfaction-gauge',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [GaugePanelComponent],
  templateUrl: './customer-satisfaction-gauge.component.html',
  styleUrl: './customer-satisfaction-gauge.component.scss',
})
export class CustomerSatisfactionGaugeComponent {
  private readonly appConfig = inject(AppConfigService);

  readonly metrics = input<ServiceMetrics | null>(null);
  readonly status = input<ResourceStatus>(FRESH_STATUS);

  // The source system reports CSAT on a fixed 0-5 scale (see ServiceMetrics).
  readonly maxScore = 5;
  readonly thresholds = computed(() => this.appConfig.config().thresholds.csatScore);
  readonly severityLabels: Record<Severity, string> = {
    normal: 'Satisfied',
    warning: 'Slipping',
    critical: 'Poor',
  };
}
