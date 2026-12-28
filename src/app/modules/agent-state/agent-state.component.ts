import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { Card } from '../../core/cards/card';
import { AgentStateSummary, AgentStatus } from '../../core/models';
import { IconComponent, PanelComponent } from '../../shared/components';
import { AGENT_STATUS_VISUALS } from '../../shared/visuals';

const STATES = [
  { key: 'ready', visual: AGENT_STATUS_VISUALS[AgentStatus.Ready] },
  { key: 'talking', visual: AGENT_STATUS_VISUALS[AgentStatus.Talking] },
  { key: 'notReady', visual: AGENT_STATUS_VISUALS[AgentStatus.NotReady] },
] as const;

// How many agents are ready, talking and not ready, and one bar that shows their shares.
@Component({
  selector: 'app-agent-state',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IconComponent, PanelComponent],
  templateUrl: './agent-state.component.html',
  styleUrls: ['../compact-module.scss', './agent-state.component.scss'],
})
export class AgentStateComponent {
  readonly card = input.required<Card>();
  readonly summary = input<AgentStateSummary>();

  // The parts in the bar always add up to the numbers above it, whatever the backend
  // gives as the total.
  readonly states = computed(() => {
    const summary = this.summary();
    const total = STATES.reduce((sum, { key }) => sum + (summary?.[key] ?? 0), 0);
    let end = 0;
    return STATES.map(({ key, visual }) => {
      const value = summary?.[key];
      end += value ?? 0;
      // Each part reaches from the left end up to its own end, and lies under the ones
      // before it. So only one number changes for each, and it can slide.
      return { key, visual, value: value ?? '—', end: total > 0 ? end / total : 0 };
    });
  });
}
