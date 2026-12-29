import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { cardsOn } from '../../../app/core/config/board';
import { settingsOf } from '../../../app/core/config/card-settings';
import { CardName, MODULE_NAMES, moduleInfo } from '../../../app/core/config/modules';
import { IconComponent } from '../../../app/shared/components';
import { CompanyDraft } from '../../companies/company-draft';
import { addressOf, Navigation } from '../../navigation';
import { CardFormComponent } from './card-form.component';

// All cards, or the settings of the one that is open.
@Component({
  selector: 'app-cards-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CardFormComponent, IconComponent],
  template: `
    @if (card(); as card) {
      <div class="line">
        <a [href]="list()">All cards</a>
        <span class="hint">/</span>
        <h2>{{ titleOf(card) }}</h2>
        @if (!isOnBoard(card)) {
          <span class="hint">Not on the board</span>
        }
      </div>
      @for (open of [{ card }]; track open.card) {
        <app-card-form
          [name]="open.card"
          [draft]="company().config()"
          [data]="company().tested()"
          [mistakes]="company().mistakes()"
          (draftChange)="company().change($event)"
        />
      }
    } @else {
      <table>
        <thead>
          <tr>
            <th scope="col">Card</th>
            <th scope="col">Shows</th>
            <th scope="col">Place</th>
          </tr>
        </thead>
        <tbody>
          @for (row of rows(); track row.card) {
            <tr>
              <td>
                <a class="line" [href]="row.address">
                  <app-icon [name]="row.icon" />
                  {{ row.title }}
                </a>
              </td>
              <td class="hint">{{ row.shows }}</td>
              <td class="hint">{{ row.place }}</td>
            </tr>
          }
        </tbody>
      </table>
    }
  `,
  styles: `
    :host {
      display: grid;
      gap: var(--space-4);
    }
  `,
})
export class CardsComponent {
  private readonly navigation = inject(Navigation);
  readonly company = input.required<CompanyDraft>();

  protected readonly card = computed(() => this.navigation.place()?.card);
  protected readonly list = computed(() =>
    addressOf({ company: this.company().name, page: 'cards' }),
  );

  protected readonly rows = computed(() => {
    const placed = cardsOn(this.company().config().board);
    const others = MODULE_NAMES.filter((name) => !placed.includes(name));
    return [...placed, ...others].map((card) => ({
      card,
      icon: moduleInfo(card).icon,
      title: this.titleOf(card),
      address: addressOf({ company: this.company().name, page: 'cards', card }),
      shows: this.fieldsOf(card),
      place: this.placeOf(card),
    }));
  });

  protected titleOf(card: CardName): string {
    return settingsOf(this.company().config().modules, card).title;
  }

  protected isOnBoard(card: CardName): boolean {
    return cardsOn(this.company().config().board).includes(card);
  }

  private fieldsOf(card: CardName): string {
    const { fields, labels } = settingsOf(this.company().config().modules, card);
    return fields.map((field) => labels[field]).join(', ');
  }

  private placeOf(card: CardName): string {
    const { columns } = this.company().config().board;
    const column = columns.findIndex(({ rows }) => rows.flat().includes(card));
    return column < 0 ? 'Not on the board' : `Column ${column + 1}`;
  }
}
