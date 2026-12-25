import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { Card, measuresOf } from '../../core/config/card';
import { Measure, worstNow } from '../../core/metrics/metric';
import { Queue } from '../../core/models';
import { MetricTileComponent, PanelComponent } from '../../shared/components';
import { SEVERITY_VISUALS } from '../../shared/severity-visuals';

// One queue on a card of its own. What someone can act on right now is large and at the
// top, and the rest is a list.
@Component({
  selector: 'app-queue-card',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MetricTileComponent, PanelComponent],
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

  /** The severity's look, or null for a number with nothing to flag. */
  protected alertOf({ severity }: Measure) {
    return severity === 'normal' ? null : SEVERITY_VISUALS[severity];
  }
}
