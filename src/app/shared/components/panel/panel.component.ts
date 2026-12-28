import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { Severity } from '../../../core/models';
import { ResourceStatus } from '../../../core/policies/freshness.policy';
import { IconComponent } from '../icon/icon.component';

/** What a panel has to know about a card. */
export interface PanelCard {
  info: { icon: string; fill: boolean };
  settings: { title: string };
  status: ResourceStatus;
}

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
  imports: [DatePipe, IconComponent],
  templateUrl: './panel.component.html',
  styleUrl: './panel.component.scss',
  // Not for a card that is as tall as its content: it must not take height: 100%.
  host: { '[class.fill]': 'card().info.fill' },
})
export class PanelComponent {
  readonly card = input.required<PanelCard>();
  /** Instead of the title of the card. */
  readonly heading = input<string>();
  /** The worst thing in the card. Lights its upper edge. */
  readonly severity = input<Severity>('normal');
  /** Set when there is nothing to show; replaces the content with a message. */
  readonly emptyText = input<string>('');

  protected readonly status = computed(() => this.card().status);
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
