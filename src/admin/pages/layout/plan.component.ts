import { CdkDrag, CdkDragDrop, CdkDropList, CdkDropListGroup } from '@angular/cdk/drag-drop';
import { ChangeDetectionStrategy, Component, computed, input, model } from '@angular/core';
import { Board, BoardColumn, cardsOn, fills } from '../../../app/core/config/board';
import { AllCardSettings, settingsOf } from '../../../app/core/config/card-settings';
import { CardName, MODULE_NAMES, moduleInfo } from '../../../app/core/config/modules';
import { IconComponent } from '../../../app/shared/components';
import { numberOf } from '../../controls/event-values';
import {
  addColumn,
  moveToNewRow,
  moveToRow,
  removeColumn,
  removeCard,
  setColumnWidth,
} from './layout';

type Drop = CdkDragDrop<unknown, unknown, CardName>;

// The board as a plan: drag a card onto a row to share it, or between two rows to
// give it a row of its own. Without a mouse, pick a card and use the arrow buttons
// above it (CardPlaceComponent).
@Component({
  selector: 'app-plan',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CdkDrag, CdkDropList, CdkDropListGroup, IconComponent],
  templateUrl: './plan.component.html',
  styleUrl: './plan.component.scss',
})
export class PlanComponent {
  readonly board = model.required<Board>();
  readonly selected = model<CardName>();
  /** For the titles. */
  readonly settings = input.required<AllCardSettings>();

  protected readonly notOnBoard = computed(() => {
    const placed = cardsOn(this.board());
    return MODULE_NAMES.filter((name) => !placed.includes(name));
  });
  protected readonly fillers = MODULE_NAMES.filter((name) => moduleInfo(name).fill)
    .map((name) => moduleInfo(name).title)
    .join(', ');

  protected titleOf(name: CardName): string {
    return settingsOf(this.settings(), name).title;
  }

  protected leavesSpace({ rows }: BoardColumn): boolean {
    return !rows.some(fills);
  }

  protected dropOnRow({ item, currentIndex }: Drop, column: number, row: number): void {
    this.board.set(moveToRow(this.board(), item.data, { column, row, index: currentIndex }));
    this.selected.set(item.data);
  }

  protected dropBetweenRows({ item }: Drop, column: number, row: number): void {
    this.board.set(moveToNewRow(this.board(), item.data, { column, row }));
    this.selected.set(item.data);
  }

  protected takeOff({ item }: Drop): void {
    this.board.set(removeCard(this.board(), item.data));
  }

  protected setWidth(column: number, event: Event): void {
    this.board.set(setColumnWidth(this.board(), column, numberOf(event)));
  }

  protected addColumn(): void {
    this.board.set(addColumn(this.board()));
  }

  protected removeColumn(column: number): void {
    this.board.set(removeColumn(this.board(), column));
  }
}
