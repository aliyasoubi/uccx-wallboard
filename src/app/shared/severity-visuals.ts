import { Severity } from '../core/models/domain';

export interface SeverityVisual {
  label: string;
  colorVar: string;
  bgVar: string;
  /** Tabler icon class: the non-color signal that has to accompany the color. */
  icon: string;
}

// Single source of truth for how a severity looks. The counterpart to
// AGENT_STATUS_VISUALS, which does the same for agent status.
export const SEVERITY_VISUALS: Record<Severity, SeverityVisual> = {
  normal: {
    label: 'Normal',
    colorVar: 'var(--color-status-normal)',
    bgVar: 'var(--color-status-normal-bg)',
    icon: 'ti-circle-check',
  },
  warning: {
    label: 'Warning',
    colorVar: 'var(--color-status-warning)',
    bgVar: 'var(--color-status-warning-bg)',
    icon: 'ti-alert-triangle',
  },
  critical: {
    label: 'Critical',
    colorVar: 'var(--color-status-critical)',
    bgVar: 'var(--color-status-critical-bg)',
    icon: 'ti-alert-octagon',
  },
};
