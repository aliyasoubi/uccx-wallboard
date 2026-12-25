import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { Card } from '../../core/config/card';
import { Agent } from '../../core/models';
import { PanelComponent } from '../../shared/components';
import { TopInboundAgentComponent } from './top-inbound-agent.component';
import { TopOutboundAgentComponent } from './top-outbound-agent.component';

// The card around Top Inbound Agent and Top Outbound Agent. They are two components
// in one card: each keeps its own record of the day (see TopAgentBase).
@Component({
  selector: 'app-top-agents',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [PanelComponent, TopInboundAgentComponent, TopOutboundAgentComponent],
  templateUrl: './top-agents.component.html',
  styleUrls: ['../compact-module.scss', './top-agents.component.scss'],
})
export class TopAgentsComponent {
  readonly card = input.required<Card>();
  readonly agents = input<Agent[]>([]);
}
