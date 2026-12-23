import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { Severity } from '../../../core/models/domain';

// A semicircular dial. Every arc uses SVG `pathLength="100"`, so dash lengths
// and offsets are plain 0-100 percentages with no circumference math.
//
// The value is SVG text inside the same viewBox as the arc, not an HTML
// overlay. Overlaid, the two scaled by different rules (one by width, one by
// height), and on a short panel the number outgrew the dial and covered it.
//
// The thin outer ring draws the warning/critical zones and assumes "lower is
// worse": the critical zone is at the LOW end, as for SLA and CSAT. A "higher
// is worse" metric would need its own zone ordering, not swapped inputs.
//
// The gap in every dash array is a full 100, never `100 - length`. A pattern
// that adds up to exactly 100 starts over at the very end of the path, and
// the round line cap paints that empty restart as a stray dot.
@Component({
  selector: 'app-meter',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './meter.component.html',
  styleUrl: './meter.component.scss',
  host: {
    role: 'meter',
    'aria-valuemin': '0',
    '[attr.aria-label]': 'label()',
    '[attr.aria-valuemax]': 'max()',
    '[attr.aria-valuenow]': 'value() ?? 0',
    '[attr.aria-valuetext]': 'valueText() || displayValue() || value()',
  },
})
export class MeterComponent {
  readonly label = input.required<string>();
  readonly value = input.required<number>(); // 0-max
  readonly max = input<number>(100);
  readonly displayValue = input<string>('');
  /** What a screen reader says, when displayValue alone (e.g. a dash) isn't clear. */
  readonly valueText = input<string>('');
  readonly colorVar = input<string>('var(--color-status-normal)');
  readonly severity = input<Severity>('normal');
  /** Zone boundaries on the same 0-max scale as `value`. Both are needed to draw the ring. */
  readonly warningValue = input<number | null>(null);
  readonly criticalValue = input<number | null>(null);

  readonly filled = computed(() => this.toPercent(this.value()));
  readonly valueDashArray = computed(() => `${this.filled()} 100`);

  readonly zones = computed(() => {
    if (this.warningValue() == null || this.criticalValue() == null || !(this.max() > 0)) return [];
    const critical = this.toPercent(this.criticalValue());
    const warning = Math.max(critical, this.toPercent(this.warningValue()));
    return [
      { severity: 'critical', start: 0, end: critical },
      { severity: 'warning', start: critical, end: warning },
      { severity: 'normal', start: warning, end: 100 },
    ].map(({ severity, start, end }) => ({
      severity,
      dashArray: `${end - start} 100`,
      dashOffset: `${-start}`,
    }));
  });

  // Non-finite input becomes 0: "NaN NaN" in stroke-dasharray is rejected
  // silently and the arc just stops drawing.
  private toPercent(value: number | null): number {
    const max = this.max();
    if (value == null || !Number.isFinite(value) || !(max > 0)) return 0;
    return Math.min(100, Math.max(0, (value / max) * 100));
  }
}
