import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

export interface SparklinePoint {
  at: number;
  value: number;
}

const WIDTH = 100;
const HEIGHT = 24;

// How a number moved, without a scale: which way it goes, not how much. It is hidden
// from screen readers, so say the same in words beside it.
@Component({
  selector: 'app-sparkline',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="plot">
      <svg class="line" [attr.viewBox]="viewBox" preserveAspectRatio="none">
        <path class="area" [attr.d]="area()" />
        <path class="stroke" [attr.d]="line()" />
      </svg>
      <span class="end" [style.top.%]="endFromTop()"></span>
    </div>
  `,
  styleUrl: './sparkline.component.scss',
  host: { 'aria-hidden': 'true' },
})
export class SparklineComponent {
  /** The oldest first. */
  readonly points = input.required<readonly SparklinePoint[]>();
  /** The smallest difference that fills the height. Without it, noise looks like drama. */
  readonly smallestRange = input.required<number>();

  protected readonly viewBox = `0 0 ${WIDTH} ${HEIGHT}`;

  private readonly places = computed(() => {
    const points = this.points();
    const values = points.map((point) => point.value);
    const low = Math.min(...values);
    const range = Math.max(Math.max(...values) - low, this.smallestRange());
    const bottom = (low + Math.max(...values)) / 2 - range / 2;
    const [start, end] = [points[0]?.at ?? 0, points.at(-1)?.at ?? 0];
    return points.map(({ at, value }) => ({
      x: end > start ? ((at - start) / (end - start)) * WIDTH : WIDTH,
      y: HEIGHT - ((value - bottom) / range) * HEIGHT,
    }));
  });

  protected readonly line = computed(() =>
    this.places()
      .map(({ x, y }, index) => `${index === 0 ? 'M' : 'L'}${x.toFixed(2)},${y.toFixed(2)}`)
      .join(''),
  );
  protected readonly area = computed(() => `${this.line()}L${WIDTH},${HEIGHT}L0,${HEIGHT}Z`);
  protected readonly endFromTop = computed(() => ((this.places().at(-1)?.y ?? 0) / HEIGHT) * 100);
}
