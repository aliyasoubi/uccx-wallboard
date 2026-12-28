import { ChangeDetectionStrategy, Component, computed, input, model } from '@angular/core';
import { LimitName, LIMITS, Thresholds } from '../../core/policies/status-thresholds.policy';
import { numberOf } from '../controls/event-values';

const UNITS = { percent: '%', share: '%', seconds: 'seconds', calls: 'calls', score: 'points' };

// From where one number is amber and red, for one card or for all of them.
@Component({
  selector: 'app-limit-form',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @for (side of sides; track side.name) {
      <label class="check">
        <span class="dot" [class]="'dot--' + side.name"></span>
        {{ side.label }} {{ info().when }}
        <input
          type="number"
          min="0"
          step="any"
          [value]="round(value()[side.name] * info().scale)"
          (change)="set(side.name, $event)"
        />
        {{ info().unit }}
      </label>
    }
  `,
  styleUrls: ['../controls/controls.scss', './limit-form.component.scss'],
})
export class LimitFormComponent {
  readonly name = input.required<LimitName>();
  readonly value = model.required<Thresholds>();

  protected readonly sides = [
    { name: 'warning', label: 'Amber' },
    { name: 'critical', label: 'Red' },
  ] as const;

  protected readonly info = computed(() => {
    const { unit, lowerIsWorse } = LIMITS[this.name()];
    return {
      unit: UNITS[unit],
      when: lowerIsWorse ? 'at or below' : 'from',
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
