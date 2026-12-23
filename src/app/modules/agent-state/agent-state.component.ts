import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { DEFAULT_MODULE_SETTINGS } from '../../core/config/modules';
import { AgentStateSummary } from '../../core/models';
import { FRESH_STATUS, ResourceStatus } from '../../core/policies/freshness.policy';
import { AgentStateDonutComponent, PanelComponent } from '../../shared/components';

@Component({
  selector: 'app-agent-state',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [AgentStateDonutComponent, PanelComponent],
  template: `
    <app-panel icon="ti-users-group" [heading]="settings().title" [status]="status()">
      <app-agent-state-donut [summary]="summary()" />
    </app-panel>
  `,
  styleUrl: '../filling-module.scss',
  styles: `
    app-agent-state-donut {
      margin-block: auto;
    }
  `,
})
export class AgentStateComponent {
  readonly settings = input(DEFAULT_MODULE_SETTINGS['agent-state']);
  readonly summary = input<AgentStateSummary>();
  readonly status = input<ResourceStatus>(FRESH_STATUS);
}
