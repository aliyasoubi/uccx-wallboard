import { ChangeDetectionStrategy, Component } from '@angular/core';
import { Agent } from '../../core/models';
import { TopAgentBase } from './top-agent-base';

@Component({
  selector: 'app-top-outbound-agent',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './top-agent-base.html',
  styleUrl: './top-agent-base.scss',
})
export class TopOutboundAgentComponent extends TopAgentBase {
  protected readonly storageKey = 'top-agent-tracker:outbound';
  readonly icon = 'ti-phone-outgoing';
  readonly colorVar = 'var(--color-direction-outbound)';

  protected callsOf(agent: Agent): number {
    return agent.outboundCalls;
  }
}
