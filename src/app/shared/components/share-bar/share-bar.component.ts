import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { Severity } from '../../../core/models';
import { alertOf } from '../../visuals';

// How large a part of something is, as a bar. Say the same in words beside it: it is hidden
// from screen readers.
@Component({
  selector: 'app-share-bar',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<span
    class="fill"
    [style.color]="alert()?.colorVar"
    [style.transform]="'scaleX(' + share() + ')'"
  ></span>`,
  styleUrl: './share-bar.component.scss',
  host: { 'aria-hidden': 'true' },
})
export class ShareBarComponent {
  /** From 0 to 1. */
  readonly share = input.required<number>();
  readonly severity = input<Severity>('normal');

  protected readonly alert = computed(() => alertOf(this.severity()));
}
