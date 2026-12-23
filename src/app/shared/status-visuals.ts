import { AgentStatus } from '../core/models/domain';

export interface StatusVisual {
  label: string;
  colorVar: string;
  bgVar: string;
  /** Tabler icon class — a second, non-color signal alongside the label text, same "never color-only" a11y guarantee as before. */
  icon: string;
}

// Single source of truth for how each agent status is represented visually —
// shared by StatusBadgeComponent, AgentSummaryComponent's avatars and
// AgentStateDonutComponent so they always agree. Status meaning is never color-only: label text always
// accompanies the color (a11y requirement).
//
// Not Ready is neutral, never critical red: a break or a meeting is not an
// alarm, and red has to keep meaning that something needs attention.
export const AGENT_STATUS_VISUALS: Record<AgentStatus, StatusVisual> = {
  [AgentStatus.Ready]: {
    label: 'Ready',
    colorVar: 'var(--color-status-normal)',
    bgVar: 'var(--color-status-normal-bg)',
    icon: 'ti-circle-check',
  },
  [AgentStatus.Talking]: {
    label: 'Talking',
    colorVar: 'var(--color-status-accent)',
    bgVar: 'var(--color-status-accent-bg)',
    icon: 'ti-phone',
  },
  [AgentStatus.NotReady]: {
    label: 'Not ready',
    colorVar: 'var(--color-status-neutral)',
    bgVar: 'var(--color-status-neutral-bg)',
    icon: 'ti-player-pause',
  },
};
