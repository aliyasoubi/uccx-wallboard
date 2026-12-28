import { ChangeDetectionStrategy, Component } from '@angular/core';
import { Agent } from '../../core/models';
import { AvatarComponent, IconComponent } from '../../shared/components';
import { TopAgentBase } from './top-agent-base';

@Component({
  selector: 'app-top-outbound-agent',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [AvatarComponent, IconComponent],
  templateUrl: './top-agent-base.html',
  styleUrl: './top-agent-base.scss',
})
export class TopOutboundAgentComponent extends TopAgentBase {
  protected readonly storageKey = 'top-agent-tracker:outbound';
  readonly icon = 'ti-phone-outgoing';

  protected callsOf(agent: Agent): number {
    return agent.outboundCalls;
  }
}
