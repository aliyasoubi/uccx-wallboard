import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { cardsOn } from '../../../app/core/config/board';
import { limitsIn, settingsOf } from '../../../app/core/config/card-settings';
import {
  LIMIT_NAMES,
  LimitName,
  Thresholds,
} from '../../../app/core/policies/status-thresholds.policy';
import { CompanyDraft } from '../../companies/company-draft';
import { mistakeAt } from '../../companies/mistakes';
import { LimitFieldsComponent } from '../../controls/limit-fields.component';
import { addressOf } from '../../navigation';

// From where a number is amber or red, for all cards. The cards with a limit of their own are
// named, or it would seem that a change here does nothing.
@Component({
  selector: 'app-limits-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [LimitFieldsComponent],
  template: `
    @for (limit of limits(); track limit.name) {
      <div>
        <app-limit-fields
          [name]="limit.name"
          [value]="limit.value"
          [problem]="mistakeAt(company().mistakes(), 'thresholds.' + limit.name)"
          (valueChange)="set(limit.name, $event)"
        />
        @if (limit.exceptions.length > 0) {
          <p class="hint">
            Not for
            @for (card of limit.exceptions; track card.address; let isLast = $last) {
              <a [href]="card.address">{{ card.title }}</a
              >{{ isLast ? '' : ', ' }}
            }
          </p>
        }
      </div>
    }
  `,
  styles: `
    :host {
      display: grid;
      max-width: 48rem;
    }

    div {
      padding: var(--space-2) 0;
      border-bottom: var(--border-width) solid var(--color-border);
    }
  `,
})
export class LimitsComponent {
  readonly company = input.required<CompanyDraft>();

  protected readonly mistakeAt = mistakeAt;
  protected readonly limits = computed(() => {
    const { board, modules, thresholds } = this.company().config();
    return LIMIT_NAMES.map((name) => ({
      name,
      value: thresholds[name],
      exceptions: cardsOn(board)
        .filter((card) => limitsIn(card).includes(name) && settingsOf(modules, card).limits[name])
        .map((card) => ({
          title: settingsOf(modules, card).title,
          address: addressOf({ company: this.company().name, page: 'cards', card }),
        })),
    }));
  });

  protected set(name: LimitName, limit: Thresholds): void {
    const { thresholds } = this.company().config();
    this.company().change({ thresholds: { ...thresholds, [name]: limit } });
  }
}
