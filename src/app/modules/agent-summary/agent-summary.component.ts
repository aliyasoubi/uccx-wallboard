import {
  ChangeDetectionStrategy,
  Component,
  computed,
  ElementRef,
  input,
  viewChild,
} from '@angular/core';
import { Card } from '../../core/config/card';
import { Agent, AgentStatus } from '../../core/models';
import { AvatarComponent, PanelComponent, StatusBadgeComponent } from '../../shared/components';
import { elementSize, isStacked } from '../../shared/element-size';
import { GlideDirective } from '../../shared/motion/glide.directive';
import { FormatDurationPipe } from '../../shared/pipes/format-duration.pipe';
import { AGENT_STATUS_VISUALS } from '../../shared/status-visuals';

const ORDER = [AgentStatus.Ready, AgentStatus.Talking, AgentStatus.NotReady];

// How an agent can be shown, the best way first. The lowest row and the narrowest column
// are in rem. A row says less each time, but it always has room for the name: nothing else
// in it means anything when nobody can read whose it is.
const LOOKS = [
  // The picture, the name and for how long, and below them the state and the calls.
  { name: 'full', picture: true, row: 3, column: 17.5 },
  // The name has a line of its own, and for how long is below it instead of the calls.
  { name: 'picture', picture: true, row: 3, column: 12.5 },
  { name: 'words', picture: false, row: 2.75, column: 9.5 },
  // All on one line, with an icon for the state. The last one leaves out for how long.
  { name: 'line', picture: false, row: 1.75, column: 12 },
  { name: 'names', picture: false, row: 1.75, column: 0 },
] as const;

/** In rem. A team of three shouldn't look like a poster. */
const HIGHEST_ROW = 5.5;

// The team, those who are ready first. In each state, whoever is in it the longest comes
// first, so an agent only moves when their state changes: to the end of the next group.
//
// A wall display can't be scrolled, so a team too big for one column gets several, and
// then simpler rows. They never shrink below a readable height, and no agent is left out.
@Component({
  selector: 'app-agent-summary',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    AvatarComponent,
    FormatDurationPipe,
    GlideDirective,
    PanelComponent,
    StatusBadgeComponent,
  ],
  templateUrl: './agent-summary.component.html',
  styleUrls: ['../filling-module.scss', './agent-summary.component.scss'],
})
export class AgentSummaryComponent {
  readonly card = input.required<Card>();
  readonly agents = input<Agent[]>([]);

  // Measured rather than assumed: how many rows fit depends on the screen's shape, not
  // only its size.
  private readonly spaceElement = viewChild.required<ElementRef<HTMLElement>>('space');
  private readonly space = elementSize(this.spaceElement);

  readonly sorted = computed(() => {
    if (this.card().settings.choices['order'] === 'given') return this.agents();
    return [...this.agents()].sort(
      (a, b) =>
        ORDER.indexOf(a.status) - ORDER.indexOf(b.status) ||
        b.statusDurationSeconds - a.statusDurationSeconds,
    );
  });
  protected readonly order = computed(() =>
    this.sorted()
      .map((agent) => agent.id)
      .join('\n'),
  );

  readonly layout = computed(() => {
    const { width, height } = this.space();
    const count = this.agents().length;
    const options = LOOKS.map(({ name, picture, row, column }) => {
      const fitting = height === 0 || isStacked() ? count : Math.max(1, Math.floor(height / row));
      const columns = Math.max(1, Math.ceil(count / fitting));
      // Shared out evenly, so 30 agents are 15 and 15 rather than 18 and 12.
      const rows = Math.ceil(count / columns);
      const rowHeight = Math.min(HIGHEST_ROW, Math.max(row, height / rows));
      const fits = width === 0 || width / columns >= column;
      return { look: name, picture, columns, rows, rowHeight, fits };
    });
    return options.find((option) => option.fits) ?? options[options.length - 1];
  });

  protected colorOf(agent: Agent): string {
    return AGENT_STATUS_VISUALS[agent.status].colorVar;
  }

  protected totalCalls(agent: Agent): number {
    return agent.inboundCalls + agent.outboundCalls;
  }
}
