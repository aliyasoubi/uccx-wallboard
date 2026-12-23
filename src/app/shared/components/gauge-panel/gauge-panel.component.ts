import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { ResourceStatus, Severity } from '../../../core/models/domain';
import { FRESH_STATUS } from '../../../core/policies/freshness.policy';
import { getInverseSeverity, Thresholds } from '../../../core/policies/status-thresholds.policy';
import { SEVERITY_VISUALS } from '../../severity-visuals';
import { MeterComponent } from '../meter/meter.component';
import { PanelComponent } from '../panel/panel.component';

// A card holding one "lower is worse" score: dial, severity color, and a chip
// that says the severity in words. A metric is described entirely by inputs,
// so a new gauge is a set of values rather than another copy of this logic.
@Component({
  selector: 'app-gauge-panel',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MeterComponent, PanelComponent],
  templateUrl: './gauge-panel.component.html',
  styleUrl: './gauge-panel.component.scss',
})
export class GaugePanelComponent {
  readonly heading = input.required<string>();
  readonly icon = input<string>('');
  readonly value = input<number | null | undefined>(null);
  readonly max = input.required<number>();
  readonly unit = input<string>('');
  readonly thresholds = input.required<Thresholds>();
  /** What each severity is called for this metric, e.g. critical: 'Breached'. */
  readonly severityLabels = input.required<Record<Severity, string>>();
  readonly normalColorVar = input<string>(SEVERITY_VISUALS.normal.colorVar);
  readonly status = input<ResourceStatus>(FRESH_STATUS);

  // Requires a real number, not merely non-null: a missing reading has to show
  // as missing, never as a fabricated 0 or a crash in toFixed().
  readonly reading = computed(() => {
    const value = this.value();
    return typeof value === 'number' && Number.isFinite(value) ? value : null;
  });
  readonly hasData = computed(() => this.reading() !== null);

  readonly displayValue = computed(() => {
    const reading = this.reading();
    return reading === null ? '—' : `${reading.toFixed(1)}${this.unit()}`;
  });

  readonly severity = computed<Severity>(() => {
    const reading = this.reading();
    return reading === null ? 'normal' : getInverseSeverity(reading, this.thresholds());
  });

  readonly statusLabel = computed(() =>
    this.hasData() ? this.severityLabels()[this.severity()] : 'No data',
  );

  readonly statusIcon = computed(() =>
    this.hasData() ? SEVERITY_VISUALS[this.severity()].icon : '',
  );

  readonly colorVar = computed(() => {
    if (!this.hasData()) return 'var(--color-text-muted)';
    return this.severity() === 'normal'
      ? this.normalColorVar()
      : SEVERITY_VISUALS[this.severity()].colorVar;
  });
}
