import { ChangeDetectionStrategy, Component, input, model } from '@angular/core';

// A row of buttons, of which one is pressed.
@Component({
  selector: 'app-toggle-group',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @for (option of options(); track option) {
      <button type="button" [attr.aria-pressed]="option === value()" (click)="value.set(option)">
        {{ option }}
      </button>
    }
  `,
  styleUrls: ['./controls.scss', './toggle-group.component.scss'],
  host: { role: 'group', '[attr.aria-label]': 'label()' },
})
export class ToggleGroupComponent<Option extends string> {
  /** Only for screen readers. */
  readonly label = input.required<string>();
  readonly options = input.required<readonly Option[]>();
  readonly value = model.required<Option>();
}
