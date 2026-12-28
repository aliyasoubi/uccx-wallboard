import {
  ChangeDetectionStrategy,
  Component,
  computed,
  ElementRef,
  input,
  viewChild,
} from '@angular/core';
import { Card, measuresOf } from '../../core/cards/card';
import { BoardData } from '../../core/resources/resources';
import { TREND_SPAN_MS, TrendPoint } from '../../core/models';
import {
  IconComponent,
  MeterComponent,
  PanelComponent,
  SparklineComponent,
} from '../../shared/components';
import { elementSize } from '../../shared/element-size';
import { SEVERITY_VISUALS } from '../../shared/visuals';

/** Fewer than these say nothing about a direction. */
const FEWEST_POINTS = 5;
/** The height of the dial for its width, see meter.component.scss. */
const DIAL_RATIO = 0.6;
/** In rem, with the gap above it. */
const LOWEST_LINE = 3;

// One number on a dial, with where it came from during the last hour. SLA and CSAT are
// both this, and differ only in what MODULES says about them.
@Component({
  selector: 'app-gauge',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IconComponent, MeterComponent, PanelComponent, SparklineComponent],
  templateUrl: './gauge.component.html',
  styleUrls: ['../filling-module.scss', './gauge.component.scss'],
})
export class GaugeComponent {
  readonly card = input.required<Card>();
  readonly data = input.required<Partial<BoardData>>();
  /** The last hour, the oldest first. */
  readonly trend = input<readonly TrendPoint[]>([]);

  readonly measure = computed(() => measuresOf(this.card(), this.data())[0]);
  protected readonly scale = computed(() => this.card().info.gauge!);

  private readonly hasReading = computed(() => this.measure().reading !== undefined);
  readonly caption = computed(() =>
    this.hasReading() ? this.scale().words[this.measure().severity] : 'No data',
  );
  readonly colorVar = computed(() =>
    this.hasReading()
      ? SEVERITY_VISUALS[this.measure().severity].colorVar
      : 'var(--color-text-secondary)',
  );
  /** Where the number turns red and amber. */
  protected readonly marks = computed(() => {
    const { limit } = this.measure();
    if (!limit) return [];
    const { critical, warning } = this.card().limits[limit];
    return [critical, warning];
  });

  /** What it says beside the title, such as "0.4 in an hour" after an arrow. */
  readonly change = computed(() => {
    const trend = this.trend();
    if (trend.length < FEWEST_POINTS) return null;
    const [first, last] = [trend[0], trend.at(-1)!];
    const passed = last.at - first.at;
    const time = passed > 0.9 * TREND_SPAN_MS ? 'an hour' : `${Math.round(passed / 60_000)} min`;
    const difference = last.value - first.value;
    const amount = Math.abs(difference).toFixed(1);
    if (amount === '0.0') return { icon: '', text: `Same for ${time}` };
    return difference > 0
      ? { icon: 'ti-trending-up', text: `+${amount} in ${time}` }
      : { icon: 'ti-trending-down', text: `−${amount} in ${time}` };
  });

  private readonly spaceElement = viewChild.required<ElementRef<HTMLElement>>('space');
  private readonly space = elementSize(this.spaceElement);
  /** The dial is never made smaller for the line: the number matters more. */
  protected readonly hasRoomForLine = computed(() => {
    const { width, height } = this.space();
    return this.trend().length >= FEWEST_POINTS && height - width * DIAL_RATIO > LOWEST_LINE;
  });
}
