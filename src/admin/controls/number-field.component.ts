import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { numberOf } from './event-values';

// A number with its name above it, and under it what is wrong with it. It counts when it is
// finished, and not with every digit.
@Component({
  selector: 'app-number-field',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <label class="field">
      {{ label() }}
      <input
        type="number"
        [min]="min()"
        [max]="max()"
        [step]="step()"
        [value]="value()"
        [attr.aria-invalid]="!!problem()"
        (change)="valueChange.emit(numberOf($event))"
      />
    </label>
    <p class="problem" role="status">{{ problem() }}</p>
  `,
  styleUrl: './field.scss',
})
export class NumberFieldComponent {
  readonly label = input.required<string>();
  readonly value = input.required<number>();
  /** NaN for a field that is empty. */
  readonly valueChange = output<number>();
  readonly min = input(0);
  readonly max = input<number>();
  readonly step = input<number | 'any'>('any');
  readonly problem = input('');

  protected readonly numberOf = numberOf;
}
