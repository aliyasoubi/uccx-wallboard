import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { AgentOfMonth, ResourceStatus } from '../../../../core/models/domain';
import { FRESH_STATUS } from '../../../../core/policies/freshness.policy';
import { AvatarComponent, PanelComponent } from '../../../../shared/components';

// Module 5, "Agent of the Month".
@Component({
  selector: 'app-agent-of-month',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [AvatarComponent, PanelComponent],
  templateUrl: './agent-of-month.component.html',
  styleUrl: './agent-of-month.component.scss',
})
export class AgentOfMonthComponent {
  readonly agent = input<AgentOfMonth | null>(null);
  readonly status = input<ResourceStatus>(FRESH_STATUS);
}
