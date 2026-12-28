import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { Measure } from '../../../core/metrics/metric';
import { PulseDirective } from '../../motion/pulse.directive';
import { alertOf } from '../../visuals';
import { IconComponent } from '../icon/icon.component';
import { ShareBarComponent } from '../share-bar/share-bar.component';

// One number with its name, and a bar when it is a part of something, such as the
// answered calls of all calls.
@Component({
  selector: 'app-metric-tile',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IconComponent, PulseDirective, ShareBarComponent],
  templateUrl: './metric-tile.component.html',
  styleUrl: './metric-tile.component.scss',
})
export class MetricTileComponent {
  readonly measure = input.required<Measure>();
  /** How many characters have to fit. Give the same to tiles side by side, or a long
   * number would be smaller than its neighbours. */
  readonly characters = input<number>();

  protected readonly alert = computed(() => alertOf(this.measure().severity));

  /** Lights up when it changes. Only for calls, which are events: a waiting time goes up
   * every second, and that is no news. */
  protected readonly count = computed(() =>
    this.measure().kind === 'count' ? this.measure().reading : undefined,
  );

  protected readonly room = computed(() => this.characters() ?? charactersOf([this.measure()]));
}

/** How wide the widest of these is. An alert icon takes about one character. */
export function charactersOf(measures: readonly Measure[]): number {
  return Math.max(
    1,
    ...measures.map(({ value, severity }) => value.length + (severity === 'normal' ? 0 : 1.2)),
  );
}
