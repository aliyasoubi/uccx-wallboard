import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { Card, measuresOf } from '../../core/cards/card';
import { worstNow } from '../../core/metrics/metric';
import { Queue } from '../../core/models';
import {
  IconComponent,
  MetricTileComponent,
  PanelComponent,
  ShareBarComponent,
} from '../../shared/components';
import { alertOf } from '../../shared/visuals';

// One queue on a card of its own. What someone can act on right now is large and at the
// top, and the rest is a list.
@Component({
  selector: 'app-queue-card',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IconComponent, MetricTileComponent, PanelComponent, ShareBarComponent],
  templateUrl: './queue-card.component.html',
  styleUrls: ['../filling-module.scss', './queue-card.component.scss'],
})
export class QueueCardComponent {
  readonly card = input.required<Card>();
  readonly queue = input.required<Queue>();

  readonly measures = computed(() => measuresOf(this.card(), this.queue()));
  protected readonly headline = computed(() => this.measures().filter((measure) => measure.now));
  protected readonly details = computed(() => this.measures().filter((measure) => !measure.now));
  protected readonly severity = computed(() => worstNow(this.measures()).severity);

  protected readonly alertOf = alertOf;
}
