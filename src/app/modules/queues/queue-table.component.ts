import {
  ChangeDetectionStrategy,
  Component,
  computed,
  ElementRef,
  input,
  viewChild,
} from '@angular/core';
import { Card, measuresOf } from '../../core/config/card';
import { byUrgency, Measure, worstNow } from '../../core/metrics/metric';
import { Queue } from '../../core/models';
import { PanelComponent } from '../../shared/components';
import { elementSize, isStacked } from '../../shared/element-size';
import { GlideDirective } from '../../shared/motion/glide.directive';
import { SEVERITY_VISUALS } from '../../shared/severity-visuals';

// All in rem. The stylesheet gets them from the component, so the two can't drift apart.
const NAME_WIDTH = 8;
const GAP = 0.5;
const HEAD_HEIGHT = 2.75;
const ROW_HEIGHT = { min: 2.5, max: 5.5 };
const VALUE_SIZE = { min: 1.125, max: 2 };
/** The width of an icon and "73.6%", compared with their height. With some space before
 * them, or the icon seems to belong to the number on its left. */
const VALUE_WIDTH = 3.6;
/** The name gets as much room as this many numbers, when that is more than it needs. */
const NAME_SHARE = 1.8;

// All queues below each other, the ones that need attention first. A queue only moves
// when it gets better or worse, and not with every second that someone waits.
//
// A wall display can't be scrolled, so what doesn't fit is left out: numbers from the
// end, which is why the important ones come first, and queues that are fine. The last
// line says how many, and whether one of them has a problem after all.
@Component({
  selector: 'app-queue-table',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [GlideDirective, PanelComponent],
  templateUrl: './queue-table.component.html',
  styleUrls: ['../filling-module.scss', './queue-table.component.scss'],
  host: {
    style: `
      --name-width: minmax(${NAME_WIDTH}rem, ${NAME_SHARE}fr);
      --gap: ${GAP}rem;
      --head-height: ${HEAD_HEIGHT}rem;
    `,
  },
})
export class QueueTableComponent {
  readonly card = input.required<Card>();
  readonly queues = input.required<Queue[]>();

  private readonly spaceElement = viewChild.required<ElementRef<HTMLElement>>('space');
  private readonly space = elementSize(this.spaceElement);

  readonly sorted = computed(() =>
    this.queues()
      .map((queue) => {
        const measures = measuresOf(this.card(), queue);
        const isFlagged = measures.some((measure) => measure.severity !== 'normal');
        return { name: queue.name, measures, isFlagged, ...worstNow(measures) };
      })
      .sort(byUrgency),
  );

  private readonly columnCount = computed(() => {
    const { width } = this.space();
    if (width === 0) return Infinity;
    const narrowest = VALUE_SIZE.min * VALUE_WIDTH + GAP;
    return Math.max(1, Math.floor((width - NAME_WIDTH) / narrowest));
  });
  private readonly rowCount = computed(() => {
    const { height } = this.space();
    const all = this.queues().length;
    if (height === 0 || isStacked()) return all;
    const fitting = Math.max(1, Math.floor((height - HEAD_HEIGHT) / ROW_HEIGHT.min));
    return all <= fitting ? all : Math.max(1, fitting - 1); // a line less, for the text below
  });

  readonly rows = computed(() =>
    this.sorted()
      .slice(0, this.rowCount())
      .map((row) => ({ ...row, measures: row.measures.slice(0, this.columnCount()) })),
  );
  protected readonly labels = computed(() => this.rows()[0].measures);
  protected readonly order = computed(() =>
    this.rows()
      .map((row) => row.name)
      .join('\n'),
  );

  readonly rest = computed(() => {
    const hidden = this.sorted().slice(this.rowCount());
    if (hidden.length === 0) return '';
    const flagged = hidden.filter((row) => row.isFlagged).length;
    if (flagged === 0) return `And ${hidden.length} more, all within their limits`;
    // Not "needs attention": that is what the band at the top says, and only about now.
    const limits = flagged === 1 ? 'its limits' : 'their limits';
    return `And ${hidden.length} more, ${flagged} of them outside ${limits}`;
  });

  /** As large as the rows and the columns allow. */
  protected readonly sizes = computed(() => {
    const { width, height } = this.space();
    const lines = this.rows().length + (this.rest() ? 1 : 0);
    const row = clamp((height - HEAD_HEIGHT) / lines, ROW_HEIGHT);
    const columns = this.labels().length;
    const room = width - columns * GAP;
    const column = Math.min((room - NAME_WIDTH) / columns, room / (columns + NAME_SHARE));
    return { row, value: clamp(Math.min(row / 2, column / VALUE_WIDTH), VALUE_SIZE) };
  });

  protected alertOf({ severity }: Measure) {
    return severity === 'normal' ? null : SEVERITY_VISUALS[severity];
  }
}

function clamp(value: number, { min, max }: { min: number; max: number }): number {
  return Math.min(max, Math.max(min, value));
}
