import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { Severity } from '../../../core/models/domain';
import { Thresholds } from '../../../core/policies/status-thresholds.policy';

export type GaugeDirection = 'higher-is-better' | 'lower-is-better';

interface GaugeZone {
  key: string;
  path: string;
  colorVar: string;
}

const CX = 100;
const CY = 92;
const RADIUS = 78;
const STROKE_WIDTH = 14;

function pointOnArc(cx: number, cy: number, r: number, angleDeg: number): { x: number; y: number } {
  const rad = (angleDeg * Math.PI) / 180;
  return { x: cx + r * Math.cos(rad), y: cy - r * Math.sin(rad) };
}

// Maps a 0-1 ratio to the gauge's sweep angle: 180deg at ratio 0 (leftmost
// point) down to 0deg at ratio 1 (rightmost point), passing through 90deg
// (top) at the midpoint.
function angleForRatio(ratio: number): number {
  return 180 - 180 * ratio;
}

function arcPath(startAngle: number, endAngle: number): string {
  const start = pointOnArc(CX, CY, RADIUS, startAngle);
  const end = pointOnArc(CX, CY, RADIUS, endAngle);
  // Every zone spans <= 180deg by construction, so the large-arc-flag is
  // always 0. Sweeping from the higher angle to the lower one traces the
  // gauge left-to-right (see angleForRatio), which is the SVG
  // "positive-angle"/clockwise-on-screen direction, hence sweep-flag 1.
  return `M ${start.x} ${start.y} A ${RADIUS} ${RADIUS} 0 0 1 ${end.x} ${end.y}`;
}

// A lightweight SVG semi-circular gauge with three fixed threshold zones
// (critical/warning/normal) plus a marker at the current value. Unlike a
// circular progress ring, the zones make clear this is a measurement
// against operational bounds, not a percentage-complete indicator.
//
// No SLA/CSAT-specific knowledge lives here: callers supply their own
// thresholds, direction, and pre-computed severity (see SlaGaugeComponent /
// CustomerSatisfactionGaugeComponent for the business-rule side).
@Component({
  selector: 'app-threshold-gauge',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './threshold-gauge.component.html',
  styleUrl: './threshold-gauge.component.scss',
})
export class ThresholdGaugeComponent {
  readonly label = input.required<string>();
  readonly icon = input<string>('');
  readonly iconColorVar = input<string>('var(--color-status-accent)');
  readonly value = input.required<number>();
  readonly displayValue = input<string>('');
  readonly min = input<number>(0);
  readonly max = input<number>(100);
  readonly thresholds = input.required<Thresholds>();
  readonly direction = input<GaugeDirection>('higher-is-better');
  readonly severity = input<Severity>('normal');
  /** False renders the marker/value muted and hides the status word, for a missing reading. */
  readonly hasData = input<boolean>(true);

  readonly viewBox = `0 0 ${CX * 2} 100`;
  readonly strokeWidth = STROKE_WIDTH;

  private readonly ratio = computed(() => {
    const lo = this.min();
    const hi = this.max();
    if (hi <= lo || !Number.isFinite(this.value())) return 0;
    return Math.min(1, Math.max(0, (this.value() - lo) / (hi - lo)));
  });

  private readonly thresholdRatios = computed(() => {
    const lo = this.min();
    const hi = this.max();
    const span = hi - lo || 1;
    const toRatio = (v: number) => Math.min(1, Math.max(0, (v - lo) / span));
    const t = this.thresholds();
    return { warning: toRatio(t.warning), critical: toRatio(t.critical) };
  });

  readonly zones = computed<GaugeZone[]>(() => {
    const { warning, critical } = this.thresholdRatios();
    const bounds =
      this.direction() === 'higher-is-better'
        ? [
            { key: 'critical', from: 0, to: critical, colorVar: 'var(--color-status-critical)' },
            {
              key: 'warning',
              from: critical,
              to: warning,
              colorVar: 'var(--color-status-warning)',
            },
            { key: 'normal', from: warning, to: 1, colorVar: 'var(--color-status-normal)' },
          ]
        : [
            { key: 'normal', from: 0, to: warning, colorVar: 'var(--color-status-normal)' },
            {
              key: 'warning',
              from: warning,
              to: critical,
              colorVar: 'var(--color-status-warning)',
            },
            { key: 'critical', from: critical, to: 1, colorVar: 'var(--color-status-critical)' },
          ];

    return bounds
      .filter((zone) => zone.to > zone.from)
      .map((zone) => ({
        key: zone.key,
        colorVar: zone.colorVar,
        path: arcPath(angleForRatio(zone.from), angleForRatio(zone.to)),
      }));
  });

  readonly markerPoint = computed(() => pointOnArc(CX, CY, RADIUS, angleForRatio(this.ratio())));

  readonly markerColor = computed(() =>
    this.hasData() ? statusColor(this.severity()) : 'var(--color-text-muted)',
  );

  readonly statusLabel = computed(() => {
    if (!this.hasData()) return '';
    switch (this.severity()) {
      case 'critical':
        return 'Critical';
      case 'warning':
        return 'Warning';
      default:
        return 'Good';
    }
  });

  readonly ariaValueText = computed(() => {
    const value = this.displayValue() || `${this.value()}`;
    return this.statusLabel() ? `${value}, ${this.statusLabel()}` : value;
  });
}

function statusColor(severity: Severity): string {
  switch (severity) {
    case 'critical':
      return 'var(--color-status-critical)';
    case 'warning':
      return 'var(--color-status-warning)';
    default:
      return 'var(--color-status-normal)';
  }
}
