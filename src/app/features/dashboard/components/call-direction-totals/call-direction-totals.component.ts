import { DecimalPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { ResourceStatus, TotalCallSummary } from '../../../../core/models/domain';
import { FRESH_STATUS } from '../../../../core/policies/freshness.policy';
import { FormatHoursPipe } from '../../../../shared/pipes/format-hours.pipe';
import { MetricTileComponent, PanelComponent } from '../../../../shared/components';

// Total calls and talk time of the whole call center, by direction. They come
// from their own endpoint: a sum over the roster would leave out every agent who
// has logged out.
@Component({
  selector: 'app-call-direction-totals',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DecimalPipe, FormatHoursPipe, MetricTileComponent, PanelComponent],
  templateUrl: './call-direction-totals.component.html',
  styleUrl: './call-direction-totals.component.scss',
})
export class CallDirectionTotalsComponent {
  readonly summary = input<TotalCallSummary | null>(null);
  readonly status = input<ResourceStatus>(FRESH_STATUS);
}
