import { ChangeDetectionStrategy, Component, computed, input, signal } from '@angular/core';

// First and last initial, so "Mary Jane Watson" is MW everywhere. Tolerates
// blank and single-word names: one bad record must not break a list.
export function initialsOf(name: string | null | undefined): string {
  const parts = (name ?? '').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  const last = parts.length > 1 ? parts[parts.length - 1].charAt(0) : '';
  return (parts[0].charAt(0) + last).toUpperCase();
}

// Decorative: always shown beside the person's name, so it is hidden from
// assistive technology rather than announced twice.
@Component({
  selector: 'app-avatar',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './avatar.component.html',
  styleUrl: './avatar.component.scss',
  host: { 'aria-hidden': 'true' },
})
export class AvatarComponent {
  readonly name = input<string | null | undefined>(null);
  readonly photoUrl = input<string | null | undefined>(null);
  readonly size = input<'md' | 'lg'>('md');
  readonly colorVar = input<string>('var(--color-status-accent)');
  readonly bgVar = input<string>('var(--color-status-accent-bg)');

  readonly initials = computed(() => initialsOf(this.name()));

  // Remembers which URL failed, not just that one did. A poll can swap in a
  // different person at any time, and their working photo must not be
  // suppressed by the previous person's broken one.
  private readonly failedPhotoUrl = signal<string | null>(null);

  readonly showPhoto = computed(() => {
    const url = this.photoUrl();
    return !!url && url !== this.failedPhotoUrl();
  });

  onPhotoError(): void {
    this.failedPhotoUrl.set(this.photoUrl() ?? null);
  }
}
