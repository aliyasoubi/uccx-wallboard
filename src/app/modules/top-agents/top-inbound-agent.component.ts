import { ChangeDetectionStrategy, Component } from '@angular/core';
import { Agent } from '../../core/models';
import { TopAgentBase } from './top-agent-base';

@Component({
  selector: 'app-top-inbound-agent',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './top-agent-base.html',
  styleUrl: './top-agent-base.scss',
})
export class TopInboundAgentComponent extends TopAgentBase {
  protected readonly storageKey = 'top-agent-tracker:inbound';
  readonly icon = 'ti-phone-incoming';
  readonly colorVar = 'var(--color-direction-inbound)';

  protected callsOf(agent: Agent): number {
    return agent.inboundCalls;
  }
}
