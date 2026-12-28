import { ChangeDetectionStrategy, Component, input } from '@angular/core';

// An icon of the icon font. Beside a text that says the same it is only decoration, and
// hidden from screen readers. One that says something by itself needs a `label`.
@Component({
  selector: 'app-icon',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: '',
  host: {
    class: 'ti',
    '[class]': 'name()',
    '[attr.role]': "label() ? 'img' : null",
    '[attr.aria-label]': 'label() || null',
    '[attr.aria-hidden]': "label() ? null : 'true'",
  },
})
export class IconComponent {
  /** Its complete class, such as 'ti-users': scripts/build-icons.mjs looks for these. */
  readonly name = input.required<string>();
  readonly label = input('');
}
