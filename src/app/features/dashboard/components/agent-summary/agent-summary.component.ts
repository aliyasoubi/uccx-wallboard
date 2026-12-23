import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  ElementRef,
  input,
  signal,
  viewChild,
} from '@angular/core';
import { Agent, ResourceStatus } from '../../../../core/models/domain';
import { FRESH_STATUS } from '../../../../core/policies/freshness.policy';
import {
  AvatarComponent,
  PanelComponent,
  StatusBadgeComponent,
} from '../../../../shared/components';
import { FormatDurationPipe } from '../../../../shared/pipes/format-duration.pipe';
import { AGENT_STATUS_VISUALS, StatusVisual } from '../../../../shared/status-visuals';

// In rem, like every size on the board (see _typography.scss). The stylesheet
// reads both from the host style below, so the two can't drift apart.
const HEADER_ROW_REM = 1.5;
const MIN_ROW_REM = 2.625;

// Below this width the board stacks and scrolls (dashboard.component.scss), so
// there is no fixed height to fit into and one column is always right.
const STACKED_LAYOUT = '(max-width: 1000px)';

/** How many rows fit under the header at their smallest readable height. */
function rowsThatFit(roster: HTMLElement): number {
  const height = roster.clientHeight;
  // Zero height means not on screen yet (the panel is showing a message).
  if (height === 0 || matchMedia(STACKED_LAYOUT).matches) return Infinity;
  const rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
  return Math.max(1, Math.floor((height / rem - HEADER_ROW_REM) / MIN_ROW_REM));
}

// Module 4, "Agent Summary".
//
// A wall display can't be scrolled, so a team too big for one column gets more
// columns with a shorter, two-line row. Rows never shrink below a readable
// height and no agent is left out.
@Component({
  selector: 'app-agent-summary',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [AvatarComponent, PanelComponent, StatusBadgeComponent, FormatDurationPipe],
  templateUrl: './agent-summary.component.html',
  styleUrl: './agent-summary.component.scss',
  host: { style: `--header-row: ${HEADER_ROW_REM}rem; --min-row: ${MIN_ROW_REM}rem` },
})
export class AgentSummaryComponent {
  readonly agents = input<Agent[]>([]);
  readonly status = input<ResourceStatus>(FRESH_STATUS);

  private readonly roster = viewChild.required<ElementRef<HTMLElement>>('roster');
  private readonly maxRows = signal(Infinity);

  readonly columns = computed(() => Math.max(1, Math.ceil(this.agents().length / this.maxRows())));
  readonly isCompact = computed(() => this.columns() > 1);
  // Shared out evenly, so 30 agents are 15 and 15 rather than 18 and 12.
  readonly rows = computed(() => Math.ceil(this.agents().length / this.columns()));

  constructor() {
    // Measured rather than assumed: how many rows fit depends on the screen's
    // shape, not only its size.
    effect((onCleanup) => {
      const roster = this.roster().nativeElement;
      const observer = new ResizeObserver(() => this.maxRows.set(rowsThatFit(roster)));
      observer.observe(roster);
      onCleanup(() => observer.disconnect());
    });
  }

  // Avatar tint reuses the exact same status->color mapping the badge
  // uses (single source of truth in shared/status-visuals.ts), so an
  // agent's avatar and their status badge always agree with each other.
  visualOf(agent: Agent): StatusVisual {
    return AGENT_STATUS_VISUALS[agent.status];
  }

  totalCalls(agent: Agent): number {
    return agent.inboundCalls + agent.outboundCalls;
  }
}
