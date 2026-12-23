import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
// Multi-language disabled for this release — see app.config.ts for how to
// re-enable. TranslocoModule import and setLang() removed from here too.
import { AppConfigService } from '../../core/config/app-config.service';
import { BOARD_MODULES, ModuleName } from '../../core/config/board';
import { ResourceStatus } from '../../core/models/domain';
import { DashboardStoreService } from '../../core/state/dashboard-store.service';
import { combineStatus } from '../../core/policies/freshness.policy';
import { PanelComponent } from '../../shared/components';
import { HeaderComponent } from './components/header/header.component';
import { FooterComponent } from './components/footer/footer.component';
import { CallSummaryDisplaysComponent } from './components/call-summary-displays/call-summary-displays.component';
import { KpiMetricsComponent } from './components/kpi-metrics/kpi-metrics.component';
import { SlaGaugeComponent } from './components/sla-gauge/sla-gauge.component';
import { CustomerSatisfactionGaugeComponent } from './components/customer-satisfaction-gauge/customer-satisfaction-gauge.component';
import { CallDirectionTotalsComponent } from './components/call-direction-totals/call-direction-totals.component';
import { AgentOfMonthComponent } from './components/agent-of-month/agent-of-month.component';
import { AgentStateComponent } from './components/agent-state/agent-state.component';
import { AgentSummaryComponent } from './components/agent-summary/agent-summary.component';
import { QueueListComponent } from './components/queue-list/queue-list.component';
import { TopAgentsComponent } from './components/top-agents/top-agents.component';

// The dashboard shell: reads the store, and draws the modules the board
// configuration asks for (core/config/board.ts). Owns no business logic of its
// own (no HTTP, no thresholds, no aggregation) — that all lives in core/. See
// dashboard.component.scss for the layout.
@Component({
  selector: 'app-dashboard',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    HeaderComponent,
    FooterComponent,
    CallSummaryDisplaysComponent,
    KpiMetricsComponent,
    SlaGaugeComponent,
    CustomerSatisfactionGaugeComponent,
    TopAgentsComponent,
    CallDirectionTotalsComponent,
    AgentOfMonthComponent,
    AgentStateComponent,
    AgentSummaryComponent,
    QueueListComponent,
    PanelComponent,
  ],
  templateUrl: './dashboard.component.html',
  styleUrl: './dashboard.component.scss',
})
export class DashboardComponent {
  readonly store = inject(DashboardStoreService);
  private readonly appConfig = inject(AppConfigService);

  readonly board = computed(() => this.appConfig.config().board);
  readonly settings = computed(() => this.appConfig.config().modules);
  readonly columnWidths = computed(() =>
    this.board()
      .columns.map((column) => `${column.width}fr`)
      .join(' '),
  );

  fills(row: ModuleName[]): boolean {
    return row.some((name) => BOARD_MODULES[name].fill);
  }

  statusOf(name: ModuleName): ResourceStatus {
    const status = this.store.resourceStatus();
    const [first, ...rest] = BOARD_MODULES[name].uses.map((key) => status[key]);
    return combineStatus(first, ...rest);
  }
}
