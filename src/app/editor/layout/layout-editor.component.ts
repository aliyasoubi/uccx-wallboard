import { CdkDrag, CdkDragDrop, CdkDropList, CdkDropListGroup } from '@angular/cdk/drag-drop';
import { ChangeDetectionStrategy, Component, computed, model } from '@angular/core';
import { Board, BoardColumn, modulesOn } from '../../core/config/board';
import { MODULE_NAMES, moduleInfo, ModuleName } from '../../core/config/modules';
import {
  addColumn,
  moveToNewRow,
  moveToRow,
  removeColumn,
  removeModule,
  setColumnWidth,
} from './layout';

type Drop = CdkDragDrop<unknown, unknown, ModuleName>;

// The board as a plan: drag a module onto a row to share it, or between two rows to
// give it a row of its own. Without a mouse, pick a module and use the arrow buttons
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
  readonly selected = model<ModuleName>();

  protected readonly notOnBoard = computed(() => {
    const placed = modulesOn(this.board());
    return MODULE_NAMES.filter((name) => !placed.includes(name));
  });
  protected readonly fillers = MODULE_NAMES.filter((name) => moduleInfo(name).fill)
    .map((name) => moduleInfo(name).title)
    .join(', ');

  protected titleOf(name: ModuleName): string {
    return moduleInfo(name).title;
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
    this.board.set(removeModule(this.board(), item.data));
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
