import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { Severity } from '../../../core/models/domain';
import { SEVERITY_VISUALS } from '../../severity-visuals';

@Component({
  selector: 'app-metric-tile',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './metric-tile.component.html',
  styleUrl: './metric-tile.component.scss',
})
export class MetricTileComponent {
  readonly label = input.required<string>();
  readonly value = input.required<string | number>();
  /** Drives color from the shared severity map, nothing hardcoded per call site. */
  readonly severity = input<Severity>('normal');
  readonly size = input<'md' | 'lg'>('md');
  /** Optional Tabler icon class (e.g. 'ti-phone-incoming'). */
  readonly icon = input<string>('');
  /** Icon color while severity is normal. Not a severity token: those mean "needs attention". */
  readonly iconColorVar = input<string>('var(--color-status-accent)');

  /** The severity's look, or null when normal: a tile with nothing to flag stays neutral. */
  readonly alert = computed(() =>
    this.severity() === 'normal' ? null : SEVERITY_VISUALS[this.severity()],
  );

  readonly colorVar = computed(() => this.alert()?.colorVar ?? 'var(--color-text-primary)');
  readonly iconColor = computed(() => this.alert()?.colorVar ?? this.iconColorVar());

  // surface-2, not surface-1: tiles sit inside a surface-1 card and have to
  // be one elevation step above it to read as cells.
  readonly bgVar = computed(() => this.alert()?.bgVar ?? 'var(--color-surface-2)');

  // How many characters wide the value row is, so the stylesheet can shrink
  // long values to fit the tile. The alert icon takes about two characters.
  readonly valueChars = computed(() => String(this.value()).length + (this.alert() ? 2 : 0));
}
