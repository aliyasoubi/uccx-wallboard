import { ChangeDetectionStrategy, Component, computed, input, model } from '@angular/core';
import { AppConfig } from '../../../app/core/config/app-config';
import { cardsOn } from '../../../app/core/config/board';
import {
  CardSettings,
  limitsIn,
  settingsOf,
  withChanges,
} from '../../../app/core/config/card-settings';
import { CardName } from '../../../app/core/config/modules';
import { LimitName, Thresholds } from '../../../app/core/policies/status-thresholds.policy';
import { Mistake, mistakeAt } from '../../companies/mistakes';
import { LimitFieldsComponent } from '../../controls/limit-fields.component';

// The limits of the numbers on a card. They are those of all cards, until this one gets
// its own.
@Component({
  selector: 'app-card-limits',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [LimitFieldsComponent],
  template: `
    @for (limit of limits(); track limit.name) {
      <div class="limit">
        <app-limit-fields
          [name]="limit.name"
          [value]="limit.value"
          [problem]="limit.problem"
          (valueChange)="set(limit.name, $event)"
        />
        <div class="line">
          <label class="check">
            <input type="checkbox" [checked]="limit.isOwn" (change)="toggleOwn(limit.name)" />
            Only on this card
          </label>
          @if (limit.alsoIn.length > 0 && !limit.isOwn) {
            <span class="hint">Also changes {{ limit.alsoIn.join(', ') }}</span>
          }
        </div>
      </div>
    }
  `,
  styles: `
    .limit {
      display: grid;
      gap: var(--space-2);
      padding: var(--space-3) 0;
      border-bottom: var(--border-width) solid var(--color-border);
    }

    .line {
      gap: var(--space-4);
    }
  `,
})
export class CardLimitsComponent {
  readonly name = input.required<CardName>();
  readonly draft = model.required<AppConfig>();
  readonly mistakes = input<readonly Mistake[]>([]);

  private readonly settings = computed(() => settingsOf(this.draft().modules, this.name()));
  private readonly others = computed(() =>
    cardsOn(this.draft().board).filter((other) => other !== this.name()),
  );
  protected readonly limits = computed(() =>
    limitsIn(this.name()).map((name) => {
      const own = this.settings().limits[name];
      return {
        name,
        value: own ?? this.draft().thresholds[name],
        isOwn: own !== undefined,
        problem: mistakeAt(
          this.mistakes(),
          own ? `modules.${this.name()}.limits.${name}` : `thresholds.${name}`,
        ),
        alsoIn: this.others()
          .filter((other) => limitsIn(other).includes(name))
          .map((other) => settingsOf(this.draft().modules, other))
          .filter((settings) => !settings.limits[name])
          .map((settings) => settings.title),
      };
    }),
  );

  protected set(name: LimitName, limit: Thresholds): void {
    const { thresholds } = this.draft();
    const { limits } = this.settings();
    if (limits[name]) this.changeOwn({ ...limits, [name]: limit });
    else this.draft.set({ ...this.draft(), thresholds: { ...thresholds, [name]: limit } });
  }

  /** Gives this card a limit of its own, or takes it away again. */
  protected toggleOwn(name: LimitName): void {
    const { [name]: own, ...others } = this.settings().limits;
    this.changeOwn(own ? others : { ...others, [name]: this.draft().thresholds[name] });
  }

  private changeOwn(limits: CardSettings['limits']): void {
    const modules = withChanges(this.draft().modules, this.name(), { limits });
    this.draft.set({ ...this.draft(), modules });
  }
}
