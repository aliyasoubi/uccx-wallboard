import {
  booleanAttribute,
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
} from '@angular/core';
import { Flag } from '../../core/cards/attention';
import { IconComponent } from '../../shared/components';
import { SEVERITY_VISUALS } from '../../shared/visuals';

// One number in the band that is amber or red, and whose it is.
@Component({
  selector: 'app-flag',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IconComponent],
  template: `
    <span class="number" [style.color]="visual().colorVar">
      <app-icon [name]="visual().icon" [label]="visual().label" />
      {{ value() }}
    </span>
    <span class="words">
      <span class="place" dir="auto">{{ flag().place }}</span>
      <span class="what">{{ flag().measure.label }}</span>
    </span>
  `,
  styleUrl: './flag.component.scss',
  host: { '[class.small]': 'small()' },
})
export class FlagComponent {
  readonly flag = input.required<Flag>();
  /** For what went wrong earlier today. A share says more about a day than a count. */
  readonly small = input(false, { transform: booleanAttribute });

  protected readonly visual = computed(() => SEVERITY_VISUALS[this.flag().measure.severity]);
  protected readonly value = computed(() => {
    const { percent, value } = this.flag().measure;
    return (this.small() && percent) || value;
  });
}
