import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  Injector,
  input,
  model,
} from '@angular/core';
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
  private readonly injector = inject(Injector);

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

  // The ones that show, in their order, and then the rest.
  protected readonly fields = computed(() => {
    const { fields, labels } = this.settings();
    const usual = this.info().fields;
    const hidden = Object.keys(usual).filter((name) => !fields.includes(name));
    return [...fields, ...hidden].map((name) => ({
      name,
      label: labels[name],
      usualLabel: usual[name],
      shown: fields.includes(name),
    }));
  });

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

  protected setLabel(field: string, { target }: Event): void {
    const label = (target as HTMLInputElement).value;
    this.changeSettings({ labels: { ...this.settings().labels, [field]: label } });
  }

  // A field that is ticked goes to the end of the ones that show.
  protected toggle(field: string, event: Event): void {
    const { fields } = this.settings();
    this.changeSettings({
      fields: fields.includes(field) ? fields.filter((name) => name !== field) : [...fields, field],
    });
    this.keepFocus(event);
  }

  /** One place towards the start (-1) or the end (1). */
  protected moveField(field: string, by: -1 | 1, event: Event): void {
    const fields = [...this.settings().fields];
    const from = fields.indexOf(field);
    const to = from + by;
    if (to < 0 || to >= fields.length) return;
    [fields[from], fields[to]] = [fields[to], fields[from]];
    this.changeSettings({ fields });
    this.keepFocus(event);
  }

  // A row that moves in the page loses the focus, and someone who works with the
  // keyboard would have to start again from the top.
  private keepFocus({ target }: Event): void {
    afterNextRender(() => (target as HTMLElement).focus(), { injector: this.injector });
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
