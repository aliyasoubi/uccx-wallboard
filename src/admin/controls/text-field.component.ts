import { ChangeDetectionStrategy, Component, input, model } from '@angular/core';
import { textOf } from './event-values';

// A line of text with its name above it, and under it what is wrong with it.
@Component({
  selector: 'app-text-field',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <label class="field">
      {{ label() }}
      <input
        type="text"
        [placeholder]="placeholder()"
        [value]="value()"
        [attr.aria-invalid]="!!problem()"
        (input)="value.set(textOf($event))"
      />
    </label>
    <p class="problem" role="status">{{ problem() }}</p>
  `,
  styleUrl: './field.scss',
})
export class TextFieldComponent {
  readonly label = input.required<string>();
  readonly value = model.required<string>();
  readonly placeholder = input('');
  readonly problem = input('');

  protected readonly textOf = textOf;
}
