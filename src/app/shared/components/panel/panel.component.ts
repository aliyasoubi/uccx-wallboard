import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { Severity } from '../../../core/models';
import { FRESH_STATUS, ResourceStatus } from '../../../core/policies/freshness.policy';

// The card every dashboard module renders inside: surface, heading row, and
// the loading / empty / stale states, so no module styles or words its own.
//
// Content goes in the default slot. An element marked `panelAside` sits at the
// end of the heading row (a count, a status chip) and gives way to the stale
// chip, because a live-looking "On Target" beside old data is the exact
// misreading the stale state exists to prevent.
//
// The input is `heading`, not `title`: a static `title="..."` attribute would
// also reach the DOM and give the whole card a native tooltip.
@Component({
  selector: 'app-panel',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DatePipe],
  templateUrl: './panel.component.html',
  styleUrl: './panel.component.scss',
  host: { '[class.fill]': 'fill()' },
})
export class PanelComponent {
  readonly heading = input.required<string>();
  /** Tabler icon class, e.g. 'ti-users'. */
  readonly icon = input<string>('');
  /** False for bands sized by their own content; they must not take height: 100%. */
  readonly fill = input<boolean>(true);
  readonly status = input<ResourceStatus>(FRESH_STATUS);
  /** The worst thing in the card. Lights its upper edge. */
  readonly severity = input<Severity>('normal');
  /** Set when there is nothing to show; replaces the content with a message. */
  readonly emptyText = input<string>('');

  readonly isStale = computed(() => this.status().freshness === 'stale');
  readonly isLoading = computed(() => this.status().freshness === 'loading');

  // "No activity" is a claim about the call center. While loading, or when the
  // data never arrived, the board doesn't know that yet and must not say it.
  readonly message = computed(() => {
    if (!this.emptyText()) return '';
    if (this.isLoading()) return 'Loading…';
    return this.isStale() && !this.status().lastUpdated ? 'Unavailable' : this.emptyText();
  });
}
