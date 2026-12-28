import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { findAttention } from '../core/cards/attention';
import { Card, cardFor, itemsOf } from '../core/cards/card';
import { AppConfigService } from '../core/config/app-config.service';
import { cardsOn, columnWidths, fills } from '../core/config/board';
import { accentOf } from '../core/config/brand';
import { CardName } from '../core/config/modules';
import { worstMissing } from '../core/policies/freshness.policy';
import { BoardStore } from '../core/state/board-store.service';
import { AgentOfMonthComponent } from '../modules/agent-of-month/agent-of-month.component';
import { AgentStateComponent } from '../modules/agent-state/agent-state.component';
import { AgentSummaryComponent } from '../modules/agent-summary/agent-summary.component';
import { GaugeComponent } from '../modules/gauge/gauge.component';
import { NumbersComponent } from '../modules/numbers/numbers.component';
import { QueuesComponent } from '../modules/queues/queues.component';
import { TopAgentsComponent } from '../modules/top-agents/top-agents.component';
import { AttentionComponent } from './attention/attention.component';
import { HeaderComponent } from './header/header.component';

// Draws the cards that the config asks for, and hands each one its data and its
// settings. The only component on a wall that reads the store.
@Component({
  selector: 'app-board',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    AgentOfMonthComponent,
    AgentStateComponent,
    AgentSummaryComponent,
    AttentionComponent,
    GaugeComponent,
    HeaderComponent,
    NumbersComponent,
    QueuesComponent,
    TopAgentsComponent,
  ],
  templateUrl: './board.component.html',
  styleUrl: './board.component.scss',
  host: { '[attr.data-theme]': 'brand().theme', '[style.--color-status-accent]': 'accent()' },
})
export class BoardComponent {
  protected readonly store = inject(BoardStore);
  protected readonly config = inject(AppConfigService).config;

  protected readonly data = this.store.data;
  protected readonly brand = computed(() => this.config().brand);
  protected readonly accent = computed(() => accentOf(this.brand()));
  protected readonly columns = computed(() => this.config().board.columns);
  protected readonly columnWidths = computed(() => columnWidths(this.config().board));

  private readonly cards = computed(() =>
    cardsOn(this.config().board).map((name) =>
      cardFor(name, this.config(), (data) => this.store.statusOf(data)),
    ),
  );
  private readonly cardsByName = computed(
    () => new Map(this.cards().map((card) => [card.name, card])),
  );
  protected readonly attention = computed(() => findAttention(this.cards(), this.data()));
  protected readonly outdated = computed(() =>
    this.cards().filter(({ status }) => status.freshness === 'stale' && status.lastUpdated),
  );
  protected readonly missing = computed(() => this.cards().filter((card) => card.status.missing));
  protected readonly worstMissing = computed(() =>
    worstMissing(this.missing().map((card) => card.status)),
  );

  protected readonly fills = fills;
  protected readonly itemsOf = itemsOf;
  protected cardOf(name: CardName): Card {
    return this.cardsByName().get(name)!;
  }
}
