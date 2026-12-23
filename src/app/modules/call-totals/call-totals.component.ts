import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { DEFAULT_MODULE_SETTINGS, FieldOf, MODULES } from '../../core/config/modules';
import { CallTotals } from '../../core/models';
import { FRESH_STATUS, ResourceStatus } from '../../core/policies/freshness.policy';
import { Tile, TilePanelComponent } from '../../shared/components';
import { formatCount, formatHours } from '../../shared/format-number';

// Calls and talk time of the whole call center, by direction.
@Component({
  selector: 'app-call-totals',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TilePanelComponent],
  template: `
    <app-tile-panel
      icon="ti-sum"
      [heading]="settings().title"
      [status]="status()"
      [tiles]="tiles()"
    />
  `,
  styleUrl: '../compact-module.scss',
})
export class CallTotalsComponent {
  readonly settings = input(DEFAULT_MODULE_SETTINGS['call-totals']);
  readonly callTotals = input<CallTotals>();
  readonly status = input<ResourceStatus>(FRESH_STATUS);

  readonly tiles = computed(() =>
    this.settings().fields.map((field): Tile => ({
      label: MODULES['call-totals'].fields[field],
      ...this.measure(field),
    })),
  );

  private measure(field: FieldOf<'call-totals'>): Omit<Tile, 'label'> {
    const totals = this.callTotals();
    const inbound = 'var(--color-direction-inbound)';
    const outbound = 'var(--color-direction-outbound)';
    switch (field) {
      case 'inbound':
        return {
          value: formatCount(totals?.inboundCalls),
          icon: 'ti-phone-incoming',
          iconColorVar: inbound,
        };
      case 'outbound':
        return {
          value: formatCount(totals?.outboundCalls),
          icon: 'ti-phone-outgoing',
          iconColorVar: outbound,
        };
      case 'talk-in':
        return {
          value: formatHours(totals?.inboundTalkSeconds),
          icon: 'ti-clock-play',
          iconColorVar: inbound,
        };
      case 'talk-out':
        return {
          value: formatHours(totals?.outboundTalkSeconds),
          icon: 'ti-clock-play',
          iconColorVar: outbound,
        };
    }
  }
}
