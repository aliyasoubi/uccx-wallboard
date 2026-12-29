import { ChangeDetectionStrategy, Component, computed, input, model, output } from '@angular/core';
import { AppConfig } from '../../../app/core/config/app-config';
import { cardsOn } from '../../../app/core/config/board';
import { settingsOf } from '../../../app/core/config/card-settings';
import { CardName } from '../../../app/core/config/modules';
import { IconComponent } from '../../../app/shared/components';
import {
  addColumn,
  Direction,
  moveToNewRow,
  nameForAnother,
  placeOf,
  removeCard,
  step,
} from './layout';

const DIRECTIONS: readonly { name: Direction; icon: string }[] = [
  { name: 'up', icon: 'ti-arrow-up' },
  { name: 'down', icon: 'ti-arrow-down' },
  { name: 'left', icon: 'ti-arrow-left' },
  { name: 'right', icon: 'ti-arrow-right' },
];

// Where a card is on the board, for those who don't drag it: buttons to move it, to put a
// second one beside it, and to take it off or put it on.
@Component({
  selector: 'app-card-place',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IconComponent],
  template: `
    @if (place(); as place) {
      @for (direction of directions; track direction.name) {
        <button
          type="button"
          class="square"
          [attr.aria-label]="'Move ' + direction.name"
          (click)="move(direction.name)"
        >
          <app-icon [name]="direction.icon" />
        </button>
      }
      <span class="place" role="status"
        >Column {{ place.column + 1 }}, row {{ place.row + 1 }}</span
      >
      <button type="button" (click)="addAnother()">Duplicate</button>
      <button type="button" (click)="remove()">Remove</button>
    } @else {
      <button type="button" (click)="add()">Add to the board</button>
    }
  `,
  styleUrl: './card-place.component.scss',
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
