import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { AgentOfMonth, ResourceStatus } from '../../../../core/models/domain';
import { FRESH_STATUS } from '../../../../core/policies/freshness.policy';
import { AvatarComponent, PanelComponent } from '../../../../shared/components';

/** The podium has three places, and the card is no taller than its neighbour. */
const PLACES = 3;

// Module 5, "Agent of the Month": one winner beside their photo, or up to three
// on a podium.
@Component({
  selector: 'app-agent-of-month',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [AvatarComponent, PanelComponent],
  templateUrl: './agent-of-month.component.html',
  styleUrl: './agent-of-month.component.scss',
})
export class AgentOfMonthComponent {
  /** Best first. */
  readonly agents = input<AgentOfMonth[]>([]);
  readonly status = input<ResourceStatus>(FRESH_STATUS);

  readonly winners = computed(() => this.agents().slice(0, PLACES));
}
