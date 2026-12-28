import { DatePipe } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  inject,
  input,
  signal,
} from '@angular/core';
import { DEFAULT_BRAND } from '../../core/config/brand';
import { ConnectionState } from '../../core/data-access/data-source.token';
import { Missing } from '../../core/policies/freshness.policy';
import { PulseDirective } from '../../shared/motion/pulse.directive';
import { SEVERITY_VISUALS } from '../../shared/severity-visuals';

const CLOCK_TICK_MS = 1000;
/** Older than this is worth saying. */
const FRESH_SECONDS = 10;

// The company, the time, and whether the numbers are live.
@Component({
  selector: 'app-header',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DatePipe, PulseDirective],
  templateUrl: './header.component.html',
  styleUrl: './header.component.scss',
})
export class HeaderComponent {
  readonly title = input.required<string>();
  readonly logo = input(DEFAULT_BRAND.logo);
  readonly connection = input<ConnectionState>('connecting');
  readonly lastUpdated = input<Date | null>(null);
  /** How often there should be an update. */
  readonly pollIntervalMs = input(0);
  /** True when some cards are out of date, although the others are not. */
  readonly hasOldNumbers = input(false);
  /** Set when some numbers never arrived, although others did. */
  readonly missing = input<Missing>();
  /** True for made-up numbers, which must never pass for real ones. */
  readonly isSample = input(false);

  // Which logo failed, not just that one did: the settings can bring a new one.
  private readonly failedLogo = signal('');
  protected readonly shownLogo = computed(() =>
    this.logo() === this.failedLogo() ? DEFAULT_BRAND.logo : this.logo(),
  );

  private readonly _now = signal(new Date());
  readonly now = this._now.asReadonly();

  /** Says when something is wrong, also on a board without the band under it. */
  readonly state = computed(() => {
    const { warning, critical } = SEVERITY_VISUALS;
    if (this.connection() === 'error') return { text: 'Connection lost', alert: critical };
    const updated = this.lastUpdated();
    if (!updated) return { text: 'Connecting…' };

    // Counts up every second: "Updated 47 s ago" looks like a problem at once, and a
    // fixed time doesn't.
    const seconds = Math.round((this._now().getTime() - updated.getTime()) / 1000);
    if (seconds > Math.max(FRESH_SECONDS, (2 * this.pollIntervalMs()) / 1000)) {
      const age = seconds < 60 ? `${seconds} s` : `${Math.floor(seconds / 60)} min`;
      return { text: `Updated ${age} ago`, alert: warning };
    }
    if (this.hasOldNumbers()) return { text: 'Partly out of date', alert: warning };
    // The first try can fail without anything being wrong.
    const missing = this.missing();
    if (missing) {
      return { text: 'Some numbers missing', alert: missing === 'failed' ? warning : undefined };
    }
    return { text: 'Live', isLive: true };
  });

  constructor() {
    const timerId = setInterval(() => this._now.set(new Date()), CLOCK_TICK_MS);
    inject(DestroyRef).onDestroy(() => clearInterval(timerId));
  }

  protected onLogoError(): void {
    this.failedLogo.set(this.logo());
  }
}
