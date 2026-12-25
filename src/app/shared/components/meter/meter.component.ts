import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

let nextId = 0;

// A semicircular dial, with a number and a word in it.
//
// The value arc is always a full half-circle, turned into place, with the unused
// part cut off below the baseline. It is a separate <svg> because a graphics
// card can turn a whole element by itself; turning a shape INSIDE a drawing
// makes the browser lay that drawing out again on every frame.
//
// The text is SVG text in the same scale as the arc, not HTML. Overlaid, the
// two scaled by different rules (one by width, one by height), and on a short
// panel the number outgrew the dial and covered it.
@Component({
  selector: 'app-meter',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './meter.component.html',
  styleUrl: './meter.component.scss',
  host: {
    role: 'meter',
    'aria-valuemin': '0',
    '[attr.aria-label]': 'label()',
    '[attr.aria-valuemax]': 'max()',
    '[attr.aria-valuenow]': 'value() ?? 0',
    '[attr.aria-valuetext]': 'spokenValue()',
  },
})
export class MeterComponent {
  readonly label = input.required<string>();
  /** From 0 to max. Undefined while there is no reading. */
  readonly value = input.required<number | undefined>();
  readonly max = input<number>(100);
  readonly displayValue = input.required<string>();
  /** One or two words under the number: what it means. */
  readonly caption = input<string>('');
  readonly colorVar = input<string>('var(--color-status-normal)');
  /** Where the number turns amber and red, as small marks on the scale. */
  readonly marks = input<readonly number[]>([]);

  protected readonly spokenValue = computed(() =>
    this.value() === undefined ? 'No data' : `${this.displayValue()}, ${this.caption()}`,
  );

  // The arc gets brighter towards its end, like the bars. A gradient is found by its id.
  protected readonly fadeId = `meter-fade-${nextId++}`;

  readonly filled = computed(() => this.toPercent(this.value()));
  // 100% is the arc as drawn; every percent less turns it back by 1.8 degrees.
  readonly sweepTransform = computed(
    () => `rotate(${((this.filled() - 100) * 1.8).toFixed(2)}deg)`,
  );
  readonly markTransforms = computed(() =>
    this.marks().map((mark) => `rotate(${(this.toPercent(mark) * 1.8).toFixed(2)} 50 50)`),
  );

  // Non-finite input becomes 0, or the arc would just stop drawing.
  private toPercent(value: number | undefined): number {
    const max = this.max();
    if (value === undefined || !Number.isFinite(value) || !(max > 0)) return 0;
    return Math.min(100, Math.max(0, (value / max) * 100));
  }
}
