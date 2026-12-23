import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { AppConfigService } from '../../core/config/app-config.service';
import { DEFAULT_MODULE_SETTINGS, FieldOf, MODULES } from '../../core/config/modules';
import { Queue, Severity } from '../../core/models';
import { FRESH_STATUS, ResourceStatus } from '../../core/policies/freshness.policy';
import {
  getInverseSeverity,
  getRatioSeverity,
  getSeverity,
} from '../../core/policies/status-thresholds.policy';
import { PanelComponent } from '../../shared/components';
import { formatDuration } from '../../shared/pipes/format-duration.pipe';
import { SEVERITY_VISUALS, SeverityVisual } from '../../shared/severity-visuals';

type QueueField = FieldOf<'queues'>;

interface Reading {
  value: string;
  severity?: Severity;
  /** 0 to 1, for a value that is a share of something: drawn as a bar under it. */
  share?: number;
}

interface Stat extends Reading {
  field: QueueField;
  label: string;
}

/** Shown for a percentage that has no meaning, such as 0 of 0 calls. */
const NO_PERCENT = '--%';

// What someone can act on right now, so these two are large and at the top.
const HEADLINES: readonly QueueField[] = ['in-queue', 'current-wait'];

// Undefined without data, so no bar shows: an empty one would claim a real 0%. Both
// parts are checked, because a missing one can still divide to 0 (null / 100).
function toShare(part: number, whole: number): number | undefined {
  if (!Number.isFinite(part) || !(whole > 0)) return undefined;
  return Math.min(1, Math.max(0, part / whole));
}

// One queue. The board draws one of these for each, side by side.
@Component({
  selector: 'app-queue-card',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [PanelComponent],
  templateUrl: './queue-card.component.html',
  styleUrls: ['../filling-module.scss', './queue-card.component.scss'],
})
export class QueueCardComponent {
  private readonly appConfig = inject(AppConfigService);

  readonly settings = input(DEFAULT_MODULE_SETTINGS.queues);
  readonly queue = input.required<Queue>();
  readonly status = input<ResourceStatus>(FRESH_STATUS);

  readonly stats = computed(() =>
    this.settings().fields.map((field): Stat => ({
      field,
      label: MODULES.queues.fields[field],
      ...this.read(field),
    })),
  );
  readonly headline = computed(() => this.stats().filter((s) => HEADLINES.includes(s.field)));
  readonly details = computed(() => this.stats().filter((s) => !HEADLINES.includes(s.field)));

  /** The severity's look, or null for a value with nothing to flag. */
  alertOf({ severity = 'normal' }: Stat): SeverityVisual | null {
    return severity === 'normal' ? null : SEVERITY_VISUALS[severity];
  }

  private read(field: QueueField): Reading {
    const q = this.queue();
    const limits = this.appConfig.config().thresholds;
    switch (field) {
      case 'in-queue':
        return {
          value: `${q.callsWaiting}`,
          severity: getSeverity(q.callsWaiting, limits.callsWaiting),
        };
      case 'current-wait':
        return {
          value: formatDuration(q.currentWaitSeconds),
          severity: getSeverity(q.currentWaitSeconds, limits.currentWaitSeconds),
        };
      case 'inbound':
        return { value: `${q.totalCalls}` };
      case 'handled': {
        // Before the first call of the day this is 0 of 0, which is no percentage.
        const share = toShare(q.handledCalls, q.totalCalls);
        const percent = q.totalCalls
          ? `${Math.round((100 * q.handledCalls) / q.totalCalls)}%`
          : NO_PERCENT;
        return { value: `${q.handledCalls} (${percent})`, share };
      }
      case 'abandons':
        return {
          value: `${q.abandonedCalls}`,
          severity: getRatioSeverity(q.abandonedCalls, q.totalCalls, limits.abandonedRatio),
        };
      case 'longest-wait':
        return { value: formatDuration(q.maxWaitSeconds) };
      case 'talk-time':
        return { value: formatDuration(q.avgTalkSeconds) };
      case 'ready':
        return { value: `${q.agentStates.ready}` };
      case 'sla':
        return {
          value: Number.isFinite(q.slaPercent) ? `${q.slaPercent.toFixed(1)}%` : NO_PERCENT,
          severity: getInverseSeverity(q.slaPercent, limits.slaPercent),
          share: toShare(q.slaPercent, 100),
        };
    }
  }
}
