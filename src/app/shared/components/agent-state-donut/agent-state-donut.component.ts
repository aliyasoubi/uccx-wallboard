import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { AgentStateSummary, AgentStatus } from '../../../core/models/domain';
import { AGENT_STATUS_VISUALS } from '../../status-visuals';

interface Segment {
  key: 'ready' | 'talking' | 'notReady';
  value: number;
  colorVar: string;
  dashArray: string;
  dashOffset: string;
}

const CIRCUMFERENCE = 2 * Math.PI * 15.9;

const STATES = [
  { key: 'ready', visual: AGENT_STATUS_VISUALS[AgentStatus.Ready] },
  { key: 'talking', visual: AGENT_STATUS_VISUALS[AgentStatus.Talking] },
  { key: 'notReady', visual: AGENT_STATUS_VISUALS[AgentStatus.NotReady] },
] as const;

// The center total is always the literal sum of the visible segments —
// this is the direct fix for the old design showing a center number that
// didn't match Ready + Talking + Not ready.
@Component({
  selector: 'app-agent-state-donut',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './agent-state-donut.component.html',
  styleUrl: './agent-state-donut.component.scss',
})
export class AgentStateDonutComponent {
  readonly summary = input<AgentStateSummary | null>(null);

  readonly total = computed(() => {
    const s = this.summary();
    if (!s) return 0;
    return s.ready + s.talking + s.notReady;
  });

  readonly legend = computed(() =>
    STATES.map(({ key, visual }) => ({ key, visual, value: this.summary()?.[key] ?? 0 })),
  );

  readonly segments = computed<Segment[]>(() => {
    const total = this.total();
    if (total === 0) return [];

    let offsetSoFar = 0;
    return this.legend().map(({ key, visual, value }) => {
      const length = (value / total) * CIRCUMFERENCE;
      const dashArray = `${length} ${CIRCUMFERENCE - length}`;
      const dashOffset = `${-offsetSoFar}`;
      offsetSoFar += length;
      return { key, value, colorVar: visual.colorVar, dashArray, dashOffset };
    });
  });
}
