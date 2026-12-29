import { ChangeDetectionStrategy, Component, input, model } from '@angular/core';

export interface Option<Value> {
  value: Value;
  label: string;
}

// A row of buttons, of which one is pressed.
@Component({
  selector: 'app-toggle-group',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @for (option of options(); track option.value) {
      <button
        type="button"
        [attr.aria-pressed]="option.value === value()"
        (click)="value.set(option.value)"
      >
        {{ option.label }}
      </button>
    }
  `,
  styleUrl: './toggle-group.component.scss',
  host: { role: 'group', '[attr.aria-label]': 'label()' },
})
export class ToggleGroupComponent<Value extends string> {
  /** Only for screen readers. */
  readonly label = input.required<string>();
  readonly options = input.required<readonly Option<Value>[]>();
  readonly value = model.required<Value>();
}
