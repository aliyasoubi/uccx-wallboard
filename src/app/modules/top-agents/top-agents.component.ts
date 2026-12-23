import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { DEFAULT_MODULE_SETTINGS, MODULES } from '../../core/config/modules';
import { Agent } from '../../core/models';
import { FRESH_STATUS, ResourceStatus } from '../../core/policies/freshness.policy';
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
  readonly settings = input(DEFAULT_MODULE_SETTINGS['top-agents']);
  readonly agents = input<Agent[]>([]);
  readonly status = input<ResourceStatus>(FRESH_STATUS);

  protected readonly labels = MODULES['top-agents'].fields;
}
