import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { Card } from '../../core/config/card';
import { MODULES } from '../../core/config/modules';
import { AgentOfMonth } from '../../core/models';
import { AvatarComponent, PanelComponent } from '../../shared/components';

/** The podium has three places, and the card is no taller than its neighbour. */
const PLACES = 3;

const USUAL_TITLE = MODULES['agent-of-month'].title;

// One winner beside their photo, or up to three on a podium.
@Component({
  selector: 'app-agent-of-month',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [AvatarComponent, PanelComponent],
  templateUrl: './agent-of-month.component.html',
  styleUrls: ['../filling-module.scss', './agent-of-month.component.scss'],
})
export class AgentOfMonthComponent {
  readonly card = input.required<Card>();
  /** Best first. */
  readonly agents = input<AgentOfMonth[]>([]);

  readonly winners = computed(() => this.agents().slice(0, PLACES));
  // A title that the company wrote itself stays as it is.
  readonly heading = computed(() => {
    const { title } = this.card().settings;
    return title === USUAL_TITLE && this.winners().length > 1 ? 'Agents of the Month' : title;
  });
}
