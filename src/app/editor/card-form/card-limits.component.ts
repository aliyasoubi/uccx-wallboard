import { ChangeDetectionStrategy, Component, computed, input, model } from '@angular/core';
import { AppConfig } from '../../core/config/app-config';
import { cardsOn } from '../../core/config/board';
import { CardSettings, limitsIn, settingsOf, withChanges } from '../../core/config/card-settings';
import { CardName } from '../../core/config/modules';
import { LimitName, LIMITS, Thresholds } from '../../core/policies/status-thresholds.policy';
import { LimitFormComponent } from '../limit-form/limit-form.component';

// The limits of the numbers on a card. They are those of all cards, until this one gets
// its own.
@Component({
  selector: 'app-card-limits',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [LimitFormComponent],
  template: `
    <details>
      <summary>When it turns amber or red</summary>
      @for (limit of limits(); track limit.name) {
        <fieldset>
          <legend>{{ limit.label }}</legend>
          <app-limit-form
            [name]="limit.name"
            [value]="limit.value"
            (valueChange)="set(limit.name, $event)"
          />
          <label class="check">
            <input type="checkbox" [checked]="limit.isOwn" (change)="toggleOwn(limit.name)" />
            Only on this card
          </label>
          @if (limit.alsoIn.length > 0 && !limit.isOwn) {
            <p class="hint">Also changes {{ limit.alsoIn.join(', ') }}.</p>
          }
        </fieldset>
      }
    </details>
  `,
  styleUrl: '../controls/controls.scss',
})
export class CardLimitsComponent {
  readonly name = input.required<CardName>();
  readonly draft = model.required<AppConfig>();

  private readonly settings = computed(() => settingsOf(this.draft().modules, this.name()));
  private readonly others = computed(() =>
    cardsOn(this.draft().board).filter((other) => other !== this.name()),
  );
  protected readonly limits = computed(() =>
    limitsIn(this.name()).map((name) => {
      const own = this.settings().limits[name];
      return {
        name,
        label: LIMITS[name].label,
        value: own ?? this.draft().thresholds[name],
        isOwn: own !== undefined,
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
