import { ChangeDetectionStrategy, Component, computed, input, signal } from '@angular/core';
import { Faces } from '../../../core/config/brand';
import { AgentStatus } from '../../../core/models';
import { AGENT_STATUS_VISUALS } from '../../status-visuals';
import { lookOf } from './animals';

// First and last initial, so "Mary Jane Watson" is MW everywhere. Tolerates
// blank and single-word names: one bad record must not break a list.
export function initialsOf(name: string | null | undefined): string {
  const parts = (name ?? '').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  const last = parts.length > 1 ? parts[parts.length - 1].charAt(0) : '';
  return (parts[0].charAt(0) + last).toUpperCase();
}

// The picture of a person: a photo if there is one, and otherwise an animal, or initials
// if the company prefers those. With a state it has the state's color, and the animal
// says the same without color: it wears a headset while on duty, and the microphone comes
// down for a call. Without a state it is white paper on the company's color, for winners.
//
// Decorative: always shown beside the person's name, so it is hidden from
// assistive technology rather than announced twice.
@Component({
  selector: 'app-avatar',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './avatar.component.html',
  styleUrl: './avatar.component.scss',
  host: {
    'aria-hidden': 'true',
    '[class.trophy]': 'status() === undefined',
    '[class.light]': "look().coat === 'light'",
    '[class.dark]': "look().coat === 'dark'",
    '[style.--tone]': 'tone()',
  },
})
export class AvatarComponent {
  /** Decides which animal it is, so the same person has the same one everywhere. */
  readonly personId = input.required<string>();
  readonly name = input<string | null>(null);
  readonly photoUrl = input<string | null>(null);
  readonly faces = input<Faces>('animals');
  readonly status = input<AgentStatus>();

  protected readonly look = computed(() => lookOf(this.personId()));
  protected readonly initials = computed(() => initialsOf(this.name()));
  protected readonly tone = computed(() => {
    const status = this.status();
    return status && AGENT_STATUS_VISUALS[status].colorVar;
  });
  protected readonly isTalking = computed(() => this.status() === AgentStatus.Talking);
  protected readonly wearsHeadset = computed(
    () => this.isTalking() || this.status() === AgentStatus.Ready,
  );

  // Remembers which URL failed, not just that one did. A poll can swap in a
  // different person at any time, and their working photo must not be
  // suppressed by the previous person's broken one.
  private readonly failedPhotoUrl = signal<string | null>(null);

  protected readonly showsPhoto = computed(() => {
    const url = this.photoUrl();
    return !!url && url !== this.failedPhotoUrl();
  });

  protected onPhotoError(): void {
    this.failedPhotoUrl.set(this.photoUrl());
  }
}
