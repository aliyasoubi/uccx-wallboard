import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { AgentStatus } from '../../../core/models';
import { AGENT_STATUS_VISUALS } from '../../status-visuals';

// An agent's state as an icon and a word, in its color.
@Component({
  selector: 'app-status-badge',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <i class="ti {{ visual().icon }}" aria-hidden="true"></i>
    <span class="word">{{ label() }}</span>
  `,
  styleUrl: './status-badge.component.scss',
  host: { '[style.color]': 'visual().colorVar' },
})
export class StatusBadgeComponent {
  readonly status = input.required<AgentStatus>();
  /** Why an agent is not ready, such as "Break". The backend's own word, so it changes
   * nothing but the text. */
  readonly reason = input<string | null>(null);

  protected readonly visual = computed(() => AGENT_STATUS_VISUALS[this.status()]);
  protected readonly label = computed(
    () => (this.status() === AgentStatus.NotReady && this.reason()) || this.visual().label,
  );
}
