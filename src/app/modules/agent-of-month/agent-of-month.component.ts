import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { DEFAULT_MODULE_SETTINGS } from '../../core/config/modules';
import { AgentOfMonth } from '../../core/models';
import { FRESH_STATUS, ResourceStatus } from '../../core/policies/freshness.policy';
import { AvatarComponent, PanelComponent } from '../../shared/components';

/** The podium has three places, and the card is no taller than its neighbour. */
const PLACES = 3;

const DEFAULTS = DEFAULT_MODULE_SETTINGS['agent-of-month'];

// One winner beside their photo, or up to three on a podium.
@Component({
  selector: 'app-agent-of-month',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [AvatarComponent, PanelComponent],
  templateUrl: './agent-of-month.component.html',
  styleUrls: ['../filling-module.scss', './agent-of-month.component.scss'],
})
export class AgentOfMonthComponent {
  readonly settings = input(DEFAULTS);
  /** Best first. */
  readonly agents = input<AgentOfMonth[]>([]);
  readonly status = input<ResourceStatus>(FRESH_STATUS);

  readonly winners = computed(() => this.agents().slice(0, PLACES));
  // A title that the company wrote itself stays as it is.
  readonly heading = computed(() => {
    const { title } = this.settings();
    return title === DEFAULTS.title && this.winners().length > 1 ? 'Agents of the Month' : title;
  });
}
