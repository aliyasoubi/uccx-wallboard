import { DatePipe } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  inject,
  input,
  signal,
} from '@angular/core';
import { ConnectionState } from '../../core/data-access/data-source.token';

const AGE_TICK_MS = 1000;

// Whether the data is live, and when it last changed.
@Component({
  selector: 'app-footer',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DatePipe],
  templateUrl: './footer.component.html',
  styleUrl: './footer.component.scss',
})
export class FooterComponent {
  readonly connectionState = input<ConnectionState>('connecting');
  readonly lastUpdated = input<Date | null>(null);
  readonly hasStaleData = input<boolean>(false);

  // Connected, but at least one resource keeps failing. Plain "Live" would
  // vouch for numbers that are no longer being updated.
  readonly isPartial = computed(() => this.connectionState() === 'live' && this.hasStaleData());

  private readonly destroyRef = inject(DestroyRef);
  private readonly _now = signal(new Date());

  // Counts up every second: "Updated 47s ago" looks like a problem at once, and a
  // fixed time doesn't.
  readonly ageSeconds = computed(() => {
    const updated = this.lastUpdated();
    if (!updated) return null;
    return Math.max(0, Math.round((this._now().getTime() - updated.getTime()) / 1000));
  });

  readonly ageText = computed(() => {
    const seconds = this.ageSeconds();
    if (seconds === null) return null;
    if (seconds < 5) return 'just now';
    if (seconds < 60) return `${seconds}s ago`;
    const minutes = Math.floor(seconds / 60);
    return `${minutes}m ago`;
  });

  constructor() {
    const timerId = setInterval(() => this._now.set(new Date()), AGE_TICK_MS);
    this.destroyRef.onDestroy(() => clearInterval(timerId));
  }
}
