import { AgentStatus, Severity } from '../core/models';

/** How something looks on the board. Never only a color: not everybody can tell them apart. */
export interface Visual {
  label: string;
  colorVar: string;
  /** Tabler icon class. */
  icon: string;
}

export const SEVERITY_VISUALS: Record<Severity, Visual> = {
  normal: {
    label: 'Normal',
    colorVar: 'var(--color-status-normal)',
    icon: 'ti-circle-check',
  },
  warning: {
    label: 'Warning',
    colorVar: 'var(--color-status-warning)',
    icon: 'ti-alert-triangle',
  },
  critical: {
    label: 'Critical',
    colorVar: 'var(--color-status-critical)',
    icon: 'ti-alert-octagon',
  },
};

/** The look of a number that needs attention, or null for one with nothing to flag. */
export function alertOf(severity: Severity): Visual | null {
  return severity === 'normal' ? null : SEVERITY_VISUALS[severity];
}

// Not ready is neutral and never red: a break or a meeting is not an alarm, and red has to
// keep meaning that something needs attention.
export const AGENT_STATUS_VISUALS: Record<AgentStatus, Visual> = {
  [AgentStatus.Ready]: {
    label: 'Ready',
    colorVar: 'var(--color-status-normal)',
    icon: 'ti-circle-check',
  },
  [AgentStatus.Talking]: {
    label: 'Talking',
    colorVar: 'var(--color-status-accent)',
    icon: 'ti-phone',
  },
  [AgentStatus.NotReady]: {
    label: 'Not ready',
    colorVar: 'var(--color-status-neutral)',
    icon: 'ti-player-pause',
  },
};
