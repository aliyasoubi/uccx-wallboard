import { CdkDrag, CdkDragDrop, CdkDropList, CdkDropListGroup } from '@angular/cdk/drag-drop';
import { ChangeDetectionStrategy, Component, computed, input, model } from '@angular/core';
import { Board, BoardColumn, cardsOn } from '../../core/config/board';
import { AllCardSettings, settingsOf } from '../../core/config/card-settings';
import { CardName, MODULE_NAMES, moduleInfo } from '../../core/config/modules';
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
// of its form.
@Component({
  selector: 'app-layout-editor',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CdkDrag, CdkDropList, CdkDropListGroup],
  templateUrl: './layout-editor.component.html',
  styleUrls: ['../controls.scss', './layout-editor.component.scss'],
})
export class LayoutEditorComponent {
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
    return !rows.flat().some((name) => moduleInfo(name).fill);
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

  protected setWidth(column: number, { target }: Event): void {
    const width = (target as HTMLInputElement).valueAsNumber;
    this.board.set(setColumnWidth(this.board(), column, width));
  }

  protected addColumn(): void {
    this.board.set(addColumn(this.board()));
  }

  protected removeColumn(column: number): void {
    this.board.set(removeColumn(this.board(), column));
  }
}
