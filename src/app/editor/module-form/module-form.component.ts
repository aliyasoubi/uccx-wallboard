import { ChangeDetectionStrategy, Component, computed, input, model } from '@angular/core';
import { AppConfig } from '../../core/config/app-config';
import { MODULE_NAMES, moduleInfo, ModuleName, ModuleSettings } from '../../core/config/modules';
import { LimitName, LIMITS, Thresholds } from '../../core/policies/status-thresholds.policy';
import { addColumn, Direction, moveToNewRow, placeOf, removeModule, step } from '../layout/layout';

const UNITS = { percent: '%', share: '%', seconds: 'seconds', calls: 'calls', score: 'points' };

// The settings of one module. Drawn from MODULES and LIMITS, so it knows nothing
// about any module and a new one works without a change here.
@Component({
  selector: 'app-module-form',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './module-form.component.html',
  styleUrls: ['../controls.scss', './module-form.component.scss'],
})
export class ModuleFormComponent {
  readonly name = input.required<ModuleName>();
  readonly draft = model.required<AppConfig>();

  protected readonly directions: { name: Direction; arrow: string }[] = [
    { name: 'up', arrow: '↑' },
    { name: 'down', arrow: '↓' },
    { name: 'left', arrow: '←' },
    { name: 'right', arrow: '→' },
  ];

  protected readonly sides = [
    { name: 'warning', label: 'Amber' },
    { name: 'critical', label: 'Red' },
  ] as const;

  protected readonly info = computed(() => moduleInfo(this.name()));
  protected readonly place = computed(() => placeOf(this.draft().board, this.name()));
  protected readonly settings = computed<ModuleSettings>(() => this.draft().modules[this.name()]);

  protected readonly fields = computed(() =>
    Object.entries(this.info().fields).map(([name, label]) => ({
      name,
      label,
      shown: this.settings().fields.includes(name),
    })),
  );

  protected readonly limits = computed(() =>
    this.info().limits.map((name) => {
      const { label, unit, lowerIsWorse } = LIMITS[name];
      return {
        name,
        label,
        unit: UNITS[unit],
        when: lowerIsWorse ? 'at or below' : 'from',
        // A share is 0.05 in the file and 5% on the screen.
        scale: unit === 'share' ? 100 : 1,
        value: this.draft().thresholds[name],
        alsoIn: MODULE_NAMES.filter(
          (other) => other !== this.name() && moduleInfo(other).limits.includes(name),
        ).map((other) => moduleInfo(other).title),
      };
    }),
  );

  protected round(value: number): number {
    return Math.round(value * 100) / 100;
  }

  protected move(direction: Direction): void {
    this.change({ board: step(this.draft().board, this.name(), direction) });
  }

  protected add(): void {
    const { board } = this.draft();
    const { columns } = board.columns.length > 0 ? board : addColumn(board);
    const column = columns.length - 1;
    const row = columns[column].rows.length;
    this.change({ board: moveToNewRow({ columns }, this.name(), { column, row }) });
  }

  protected remove(): void {
    this.change({ board: removeModule(this.draft().board, this.name()) });
  }

  protected setTitle({ target }: Event): void {
    this.changeSettings({ title: (target as HTMLInputElement).value });
  }

  // A field that is ticked goes to the end, which is also how to change the order.
  protected toggle(field: string): void {
    const { fields } = this.settings();
    this.changeSettings({
      fields: fields.includes(field) ? fields.filter((name) => name !== field) : [...fields, field],
    });
  }

  protected setLimit(name: LimitName, side: keyof Thresholds, scale: number, event: Event): void {
    const value = (event.target as HTMLInputElement).valueAsNumber / scale;
    const { thresholds } = this.draft();
    this.change({ thresholds: { ...thresholds, [name]: { ...thresholds[name], [side]: value } } });
  }

  private changeSettings(changes: Partial<ModuleSettings>): void {
    const { modules } = this.draft();
    this.change({ modules: { ...modules, [this.name()]: { ...this.settings(), ...changes } } });
  }

  private change(changes: Partial<AppConfig>): void {
    this.draft.set({ ...this.draft(), ...changes });
  }
}
