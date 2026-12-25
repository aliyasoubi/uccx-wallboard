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

const CLOCK_TICK_MS = 1000;

@Component({
  selector: 'app-header',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DatePipe],
  templateUrl: './header.component.html',
  styleUrl: './header.component.scss',
})
export class HeaderComponent {
  readonly title = input.required<string>();
  readonly logo = input(DEFAULT_BRAND.logo);

  // Which logo failed, not just that one did: the settings can bring a new one.
  private readonly failedLogo = signal('');
  protected readonly shownLogo = computed(() =>
    this.logo() === this.failedLogo() ? DEFAULT_BRAND.logo : this.logo(),
  );

  private readonly destroyRef = inject(DestroyRef);
  private readonly _now = signal(new Date());
  readonly now = this._now.asReadonly();

  protected onLogoError(): void {
    this.failedLogo.set(this.logo());
  }

  constructor() {
    const timerId = setInterval(() => this._now.set(new Date()), CLOCK_TICK_MS);
    this.destroyRef.onDestroy(() => clearInterval(timerId));
  }
}
