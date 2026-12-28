import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { Card, measuresOf } from '../../core/cards/card';
import { worstNow } from '../../core/metrics/metric';
import { BoardData } from '../../core/resources/resources';
import { charactersOf, MetricTileComponent, PanelComponent } from '../../shared/components';

// A card with numbers side by side. Calls Summary, KPI Metrics, Total Calls and Our
// Numbers are all this, and differ only in what MODULES says about them.
@Component({
  selector: 'app-numbers',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MetricTileComponent, PanelComponent],
  template: `
    <app-panel [card]="card()" [severity]="severity()">
      <div class="tiles">
        @for (measure of measures(); track measure.field) {
          <app-metric-tile [measure]="measure" [characters]="characters()" />
        }
      </div>
    </app-panel>
  `,
  styleUrls: ['../compact-module.scss', './numbers.component.scss'],
})
export class NumbersComponent {
  readonly card = input.required<Card>();
  readonly data = input.required<Partial<BoardData>>();

  readonly measures = computed(() => measuresOf(this.card(), this.data()));
  protected readonly characters = computed(() => charactersOf(this.measures()));
  protected readonly severity = computed(() => worstNow(this.measures()).severity);
}
