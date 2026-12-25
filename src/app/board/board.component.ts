import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { AppConfigService } from '../core/config/app-config.service';
import { readableOnCard } from '../core/config/brand';
import { moduleInfo, ModuleName } from '../core/config/modules';
import { ResourceStatus } from '../core/policies/freshness.policy';
import { BoardStore } from '../core/state/board-store.service';
import { AgentOfMonthComponent } from '../modules/agent-of-month/agent-of-month.component';
import { AgentStateComponent } from '../modules/agent-state/agent-state.component';
import { AgentSummaryComponent } from '../modules/agent-summary/agent-summary.component';
import { CallTotalsComponent } from '../modules/call-totals/call-totals.component';
import { CallsSummaryComponent } from '../modules/calls-summary/calls-summary.component';
import { CsatComponent } from '../modules/csat/csat.component';
import { KpiComponent } from '../modules/kpi/kpi.component';
import { QueueCardComponent } from '../modules/queues/queue-card.component';
import { SlaComponent } from '../modules/sla/sla.component';
import { TopAgentsComponent } from '../modules/top-agents/top-agents.component';
import { PanelComponent } from '../shared/components';
import { FooterComponent } from './footer/footer.component';
import { HeaderComponent } from './header/header.component';

// Draws the modules that the config asks for, and hands each one its data and its
// settings. The only component that reads the store.
@Component({
  selector: 'app-board',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    AgentOfMonthComponent,
    AgentStateComponent,
    AgentSummaryComponent,
    CallTotalsComponent,
    CallsSummaryComponent,
    CsatComponent,
    FooterComponent,
    HeaderComponent,
    KpiComponent,
    PanelComponent,
    QueueCardComponent,
    SlaComponent,
    TopAgentsComponent,
  ],
  templateUrl: './board.component.html',
  styleUrl: './board.component.scss',
  host: { class: 'own-accent', '[style.--color-status-accent]': 'accent()' },
})
export class BoardComponent {
  protected readonly store = inject(BoardStore);
  protected readonly config = inject(AppConfigService).config;

  protected readonly data = this.store.data;
  protected readonly accent = computed(() => readableOnCard(this.config().brand.color));
  protected readonly settings = computed(() => this.config().modules);
  protected readonly columns = computed(() => this.config().board.columns);
  protected readonly columnWidths = computed(() =>
    this.columns()
      .map((column) => `${column.width}fr`)
      .join(' '),
  );

  protected fills(row: ModuleName[]): boolean {
    return row.some((name) => moduleInfo(name).fill);
  }

  protected statusOf(name: ModuleName): ResourceStatus {
    return this.store.statusOf(moduleInfo(name).uses);
  }
}
