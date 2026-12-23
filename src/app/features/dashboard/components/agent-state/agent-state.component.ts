import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { AgentStateSummary, ResourceStatus } from '../../../../core/models/domain';
import { FRESH_STATUS } from '../../../../core/policies/freshness.policy';
import { AgentStateDonutComponent, PanelComponent } from '../../../../shared/components';

// Module 6, "Agent State": the card around the shared AgentStateDonutComponent.
@Component({
  selector: 'app-agent-state',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [AgentStateDonutComponent, PanelComponent],
  templateUrl: './agent-state.component.html',
  styleUrl: './agent-state.component.scss',
})
export class AgentStateComponent {
  readonly summary = input<AgentStateSummary | null>(null);
  readonly status = input<ResourceStatus>(FRESH_STATUS);
}
