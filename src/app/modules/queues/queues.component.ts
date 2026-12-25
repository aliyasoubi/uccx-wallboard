import {
  ChangeDetectionStrategy,
  Component,
  computed,
  ElementRef,
  inject,
  input,
  signal,
} from '@angular/core';
import { Card } from '../../core/config/card';
import { Queue } from '../../core/models';
import { PanelComponent } from '../../shared/components';
import { elementSize } from '../../shared/element-size';
import { QueueCardComponent } from './queue-card.component';
import { QueueTableComponent } from './queue-table.component';

/** In rem. In a narrower card, a name like "Technical support" is cut off. */
const NARROWEST_CARD = 11;
/** Between two cards, --board-gap in board.component.scss. */
const GAP = 0.75;

// Every queue on a card of its own while there is room for that, and otherwise one table
// for all. A company can also choose one of the two.
@Component({
  selector: 'app-queues',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [PanelComponent, QueueCardComponent, QueueTableComponent],
  templateUrl: './queues.component.html',
  styleUrl: './queues.component.scss',
  // In a row with other modules, each queue's card is as wide as the others.
  host: { '[style.grid-column]': "asTable() ? null : 'span ' + queues().length" },
})
export class QueuesComponent {
  readonly card = input.required<Card>();
  readonly queues = input.required<Queue[]>();

  private readonly size = elementSize(signal(inject<ElementRef<HTMLElement>>(ElementRef)));

  readonly asTable = computed(() => {
    const { view } = this.card().settings.choices;
    if (view !== 'auto') return view === 'table';
    const { width } = this.size();
    const count = this.queues().length;
    return width > 0 && (width + GAP) / count - GAP < NARROWEST_CARD;
  });
}
