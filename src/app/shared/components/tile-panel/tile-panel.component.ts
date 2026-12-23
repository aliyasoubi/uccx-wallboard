import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { Severity } from '../../../core/models';
import { FRESH_STATUS, ResourceStatus } from '../../../core/policies/freshness.policy';
import { MetricTileComponent } from '../metric-tile/metric-tile.component';
import { PanelComponent } from '../panel/panel.component';

export interface Tile {
  label: string;
  value: string | number;
  severity?: Severity;
  /** Tabler icon class, e.g. 'ti-phone-incoming'. */
  icon?: string;
  iconColorVar?: string;
}

// A card with a row of numbers. A module that is only that says which numbers.
@Component({
  selector: 'app-tile-panel',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MetricTileComponent, PanelComponent],
  template: `
    <app-panel [heading]="heading()" [icon]="icon()" [fill]="false" [status]="status()">
      <div class="tiles">
        @for (tile of tiles(); track tile.label) {
          <app-metric-tile
            [label]="tile.label"
            [value]="tile.value"
            [severity]="tile.severity ?? 'normal'"
            [icon]="tile.icon ?? ''"
            [iconColorVar]="tile.iconColorVar ?? ''"
          />
        }
      </div>
    </app-panel>
  `,
  styleUrl: './tile-panel.component.scss',
})
export class TilePanelComponent {
  readonly heading = input.required<string>();
  readonly icon = input.required<string>();
  readonly tiles = input.required<Tile[]>();
  readonly status = input<ResourceStatus>(FRESH_STATUS);
}
