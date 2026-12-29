import { ChangeDetectionStrategy, Component, computed, input, model } from '@angular/core';
import { LimitName, LIMITS, Thresholds } from '../../app/core/policies/status-thresholds.policy';
import { numberOf } from './event-values';

const UNITS = { percent: '%', share: '%', seconds: 'sec', calls: 'calls', score: 'points' };

// From where one number is amber and red, in one line. For one card or for all of them.
@Component({
  selector: 'app-limit-fields',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <fieldset>
      <legend>{{ info().label }}</legend>
      @for (side of sides; track side.name) {
        <label class="check">
          <span class="dot" [class]="'dot--' + side.name"></span>
          {{ side.label }} {{ info().when }}
          <input
            type="number"
            min="0"
            step="any"
            [value]="round(value()[side.name] * info().scale)"
            [attr.aria-invalid]="!!problem()"
            (change)="set(side.name, $event)"
          />
          {{ info().unit }}
        </label>
      }
    </fieldset>
    <p class="problem" role="status">{{ problem() }}</p>
  `,
  styleUrl: './limit-fields.component.scss',
})
export class LimitFieldsComponent {
  readonly name = input.required<LimitName>();
  readonly value = model.required<Thresholds>();
  readonly problem = input('');

  protected readonly sides = [
    { name: 'warning', label: 'Amber' },
    { name: 'critical', label: 'Red' },
  ] as const;

  protected readonly info = computed(() => {
    const { label, unit, lowerIsWorse } = LIMITS[this.name()];
    return {
      label,
      unit: UNITS[unit],
      when: lowerIsWorse ? 'up to' : 'from',
      // A share is 0.05 in the file and 5% on the screen.
      scale: unit === 'share' ? 100 : 1,
    };
  });

  protected round(value: number): number {
    return Math.round(value * 100) / 100;
  }

  protected set(side: keyof Thresholds, event: Event): void {
    const value = numberOf(event) / this.info().scale;
    this.value.set({ ...this.value(), [side]: value });
  }
}
