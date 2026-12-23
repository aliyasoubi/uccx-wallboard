import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { Queue, ResourceStatus, Severity } from '../../../../core/models/domain';
import { FRESH_STATUS } from '../../../../core/policies/freshness.policy';
import {
  getInverseSeverity,
  getRatioSeverity,
  getSeverity,
  StatusThresholds,
} from '../../../../core/policies/status-thresholds.policy';
import { AppConfigService } from '../../../../core/config/app-config.service';
import { PanelComponent } from '../../../../shared/components';
import { formatDurationSeconds } from '../../../../shared/pipes/format-duration.pipe';
import { SEVERITY_VISUALS, SeverityVisual } from '../../../../shared/severity-visuals';

/** Shown in place of a percentage that has no meaningful value (0 of 0 calls). */
const PERCENT_PLACEHOLDER = '--%';

interface QueueStat {
  label: string;
  value: string;
  severity: Severity;
  /** 0-1, for a value that is a share of something: drawn as a bar under the row. */
  share?: number;
}

// What a supervisor acts on right now, so these two lead the card.
const HEADLINE_LABELS = ['In queue', 'Current wait'];

// Undefined (no bar) without data: an empty bar would claim a real 0%. Both
// parts are checked, because a missing one can still divide to 0 (null / 100).
function toShare(part: number, whole: number): number | undefined {
  if (!Number.isFinite(part) || !(whole > 0)) return undefined;
  return Math.min(1, Math.max(0, part / whole));
}

@Component({
  selector: 'app-queue-list',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [PanelComponent],
  templateUrl: './queue-list.component.html',
  styleUrl: './queue-list.component.scss',
})
export class QueueListComponent {
  private readonly appConfig = inject(AppConfigService);

  readonly queue = input<Queue | undefined>(undefined);
  readonly status = input<ResourceStatus>(FRESH_STATUS);

  readonly title = computed(() => this.queue()?.name ?? '');

  readonly hasData = computed(() => this.queue() !== undefined);

  readonly stats = computed<QueueStat[]>(() => {
    const q = this.queue();
    if (q) {
      return this.aggregate(q, this.appConfig.config().thresholds);
    }
    return [];
  });

  readonly headline = computed(() =>
    this.stats().filter((stat) => HEADLINE_LABELS.includes(stat.label)),
  );
  readonly details = computed(() =>
    this.stats().filter((stat) => !HEADLINE_LABELS.includes(stat.label)),
  );

  /** The severity's look, or null for a value with nothing to flag. */
  alertOf(stat: QueueStat): SeverityVisual | null {
    return stat.severity === 'normal' ? null : SEVERITY_VISUALS[stat.severity];
  }

  // Percentage of handled calls, or the placeholder when the queue has taken
  // no calls at all — 0/0 is NaN, which used to reach the wallboard as
  // "0 (NaN%)" for any idle CSQ (start of day, or a queue with no traffic yet).
  private handledPercent(q: Queue): string {
    if (!q.totalCalls) return `${q.handledCalls} (${PERCENT_PLACEHOLDER})`;
    return `${q.handledCalls} (${Math.round((100 * q.handledCalls) / q.totalCalls)}%)`;
  }

  private aggregate(q: Queue, thresholds: StatusThresholds): QueueStat[] {
    const abandonedSeverity = getRatioSeverity(
      q.abandonedCalls,
      q.totalCalls,
      thresholds.abandonedRatio,
    );
    const currentWaitSeverity = getSeverity(q.currentWaitSeconds, thresholds.currentWaitSeconds);
    const slaSeverity = getInverseSeverity(q.slaPercent, thresholds.slaPercent);

    return [
      { label: 'Inbound', value: `${q.totalCalls}`, severity: 'normal' },
      {
        label: 'Handled',
        value: this.handledPercent(q),
        severity: 'normal',
        share: toShare(q.handledCalls, q.totalCalls),
      },
      {
        label: 'In queue',
        value: `${q.callsWaiting}`,
        severity: getSeverity(q.callsWaiting, thresholds.callsWaiting),
      },
      { label: 'Abandons', value: `${q.abandonedCalls}`, severity: abandonedSeverity },
      // Display labels only, renamed from CWD/MWD for readability — the
      // underlying field meanings are still provisional (see Queue domain
      // model / queue.mapper.ts).
      {
        label: 'Current wait',
        value: formatDurationSeconds(q.currentWaitSeconds),
        severity: currentWaitSeverity,
      },
      { label: 'Longest wait', value: formatDurationSeconds(q.maxWaitSeconds), severity: 'normal' },
      {
        label: 'AVG Talk Time',
        value: formatDurationSeconds(q.avgTalkSeconds),
        severity: 'normal',
      },
      { label: 'Ready', value: `${q.agentStates.ready}`, severity: 'normal' },
      // toFixed on a missing/null slaPercent throws rather than rendering
      // badly, which would take the whole panel down — same guard as
      // GaugePanelComponent.reading.
      {
        label: 'SLA',
        value: Number.isFinite(q.slaPercent) ? `${q.slaPercent.toFixed(1)}%` : PERCENT_PLACEHOLDER,
        severity: slaSeverity,
        share: toShare(q.slaPercent, 100),
      },
    ];
  }
}
