import { ChangeDetectionStrategy, Component, input, model } from '@angular/core';
import { textOf } from './event-values';

// A line of text with its name above it.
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
        (input)="value.set(textOf($event))"
      />
    </label>
  `,
  styleUrl: './controls.scss',
})
export class TextFieldComponent {
  readonly label = input.required<string>();
  readonly value = model.required<string>();
  readonly placeholder = input('');

  protected readonly textOf = textOf;
}
