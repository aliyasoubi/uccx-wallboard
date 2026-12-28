import { ChangeDetectionStrategy, Component, computed, input, model, output } from '@angular/core';
import { AppConfig } from '../../core/config/app-config';
import { cardsOn } from '../../core/config/board';
import { settingsOf } from '../../core/config/card-settings';
import { CardName } from '../../core/config/modules';
import {
  addColumn,
  Direction,
  moveToNewRow,
  nameForAnother,
  placeOf,
  removeCard,
  step,
} from '../layout/layout';

const DIRECTIONS: readonly { name: Direction; arrow: string }[] = [
  { name: 'up', arrow: '↑' },
  { name: 'down', arrow: '↓' },
  { name: 'left', arrow: '←' },
  { name: 'right', arrow: '→' },
];

// Where a card is on the board, for those who don't drag it: buttons to move it, to put a
// second one beside it, and to take it off or put it on.
@Component({
  selector: 'app-card-place',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (place(); as place) {
      @for (direction of directions; track direction.name) {
        <button
          type="button"
          [attr.aria-label]="'Move ' + direction.name"
          (click)="move(direction.name)"
        >
          {{ direction.arrow }}
        </button>
      }
      <span class="place" role="status"
        >Column {{ place.column + 1 }}, row {{ place.row + 1 }}</span
      >
      <button type="button" class="end" (click)="addAnother()">Duplicate</button>
      <button type="button" (click)="remove()">Remove</button>
    } @else {
      <button type="button" (click)="add()">Add to the board</button>
    }
  `,
  styleUrls: ['../controls/controls.scss', './card-place.component.scss'],
})
export class CardPlaceComponent {
  readonly name = input.required<CardName>();
  readonly draft = model.required<AppConfig>();
  /** A second card like this one, which is now on the board. */
  readonly added = output<CardName>();

  protected readonly directions = DIRECTIONS;
  protected readonly place = computed(() => placeOf(this.draft().board, this.name()));

  protected move(direction: Direction): void {
    this.change({ board: step(this.draft().board, this.name(), direction) });
  }

  protected add(): void {
    const { board } = this.draft();
    const { columns } = board.columns.length > 0 ? board : addColumn(board);
    const column = columns.length - 1;
    const row = columns[column].rows.length;
    this.change({ board: moveToNewRow({ columns }, this.name(), { column, row }) });
  }

  protected remove(): void {
    this.change({ board: removeCard(this.draft().board, this.name()) });
  }

  // With the same settings, in a row of its own under this one.
  protected addAnother(): void {
    const { board, modules } = this.draft();
    const { column, row } = this.place()!;
    const name = nameForAnother(this.name(), [...cardsOn(board), ...Object.keys(modules)]);
    this.change({
      board: moveToNewRow(board, name, { column, row: row + 1 }),
      modules: { ...modules, [name]: settingsOf(modules, this.name()) },
    });
    this.added.emit(name);
  }

  private change(changes: Partial<AppConfig>): void {
    this.draft.set({ ...this.draft(), ...changes });
  }
}
