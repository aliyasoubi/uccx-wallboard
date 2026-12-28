import {
  ChangeDetectionStrategy,
  Component,
  computed,
  ElementRef,
  inject,
  input,
  signal,
} from '@angular/core';
import { Card, measuresOf } from '../../core/config/card';
import { Queue } from '../../core/models';
import { PanelComponent } from '../../shared/components';
import { elementSize, isStacked } from '../../shared/element-size';
import { QueueCardComponent } from './queue-card.component';
import { QueueTableComponent } from './queue-table.component';

/** In rem. In a narrower card, a name like "Technical support" is cut off. */
const NARROWEST_CARD = 11;
/** Between two cards, --board-gap in board.component.scss. */
const GAP = 0.75;
/** How high the parts of a queue's card are, in rem: its edges and heading, a line of large
 * numbers with the space under it, and a row that has only just room for its value. */
const HEIGHTS = { frame: 4.5, headline: 5.6, row: 1.5 };
/** In rem. In a card up to this width, the large numbers are below each other
 * (queue-card.component.scss). */
const WIDEST_STACKED_CARD = 16;

// Every queue on a card of its own while there is room for that, and otherwise one table
// for all. A company can also choose one of the two.
@Component({
  selector: 'app-queues',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [PanelComponent, QueueCardComponent, QueueTableComponent],
  templateUrl: './queues.component.html',
  styleUrl: './queues.component.scss',
  // In a row with other modules, each queue's card is as wide as the others.
  host: {
    '[style.grid-column]': "asTable() ? null : 'span ' + queues().length",
    '[style.--detail-height.rem]': 'detailHeight()',
  },
})
export class QueuesComponent {
  readonly card = input.required<Card>();
  readonly queues = input.required<Queue[]>();

  private readonly size = elementSize(signal(inject<ElementRef<HTMLElement>>(ElementRef)));

  private readonly cardWidth = computed(
    () => (this.size().width + GAP) / this.queues().length - GAP,
  );

  /** What each row of a card gets, in rem. Null when there is no height to share. The text in
   * it is made to fit, down to the size that HEIGHTS.row has room for. */
  protected readonly detailHeight = computed(() => {
    const { height } = this.size();
    const [queue] = this.queues();
    if (height === 0 || !queue || isStacked()) return null;
    const measures = measuresOf(this.card(), queue);
    const large = measures.filter((measure) => measure.now).length;
    if (measures.length === large) return null;
    const lines = this.cardWidth() > WIDEST_STACKED_CARD ? Math.min(1, large) : large;
    const room = height - HEIGHTS.frame - lines * HEIGHTS.headline;
    return Math.max(0, room / (measures.length - large));
  });

  readonly asTable = computed(() => {
    const { view } = this.card().settings.choices;
    if (view !== 'auto') return view === 'table';
    if (this.size().width === 0) return false;
    const isTooLow = (this.detailHeight() ?? Infinity) < HEIGHTS.row;
    return this.cardWidth() < NARROWEST_CARD || isTooLow;
  });
}
