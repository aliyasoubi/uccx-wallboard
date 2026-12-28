import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  Injector,
  input,
  model,
  output,
} from '@angular/core';
import { AppConfig } from '../../core/config/app-config';
import { cardsOn } from '../../core/config/board';
import { CardSettings, limitsIn, settingsOf } from '../../core/config/card-settings';
import { CardName, moduleInfo } from '../../core/config/modules';
import { BoardData } from '../../core/data-access/resources';
import { LimitName, LIMITS, Thresholds } from '../../core/policies/status-thresholds.policy';
import {
  addColumn,
  Direction,
  moveToNewRow,
  nameForAnother,
  placeOf,
  removeCard,
  step,
} from '../layout/layout';

const UNITS = { percent: '%', share: '%', seconds: 'seconds', calls: 'calls', score: 'points' };

// The settings of one card. Drawn from MODULES and LIMITS, so it knows nothing about any
// module and a new one works without a change here.
@Component({
  selector: 'app-card-form',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './card-form.component.html',
  styleUrls: ['../controls.scss', './card-form.component.scss'],
})
export class CardFormComponent {
  private readonly injector = inject(Injector);

  readonly name = input.required<CardName>();
  readonly draft = model.required<AppConfig>();
  /** The numbers on the board, for the names of the queues in them. */
  readonly data = input<Partial<BoardData>>({});
  /** A second card like this one, which is now on the board. */
  readonly added = output<CardName>();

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
  protected readonly settings = computed(() => settingsOf(this.draft().modules, this.name()));

  protected readonly choices = computed(() =>
    Object.entries(this.info().choices ?? {}).map(([name, { label, values }]) => ({
      name,
      label,
      values: Object.entries(values).map(([value, text]) => ({
        value,
        text,
        chosen: this.settings().choices[name] === value,
      })),
    })),
  );

  /** The queues there are, and the ones that were chosen but are gone at the moment. */
  protected readonly items = computed(() => {
    const { only } = this.settings();
    const names = (this.info().each?.of(this.data()) ?? []).map((item) => item.name);
    return [...new Set([...names, ...only])].map((name) => ({
      name,
      shown: only.length === 0 || only.includes(name),
    }));
  });
  // It has to stay: an empty list means all of them, so it would be back on the wall.
  protected readonly isLastItem = computed(
    () => this.items().filter((item) => item.shown).length === 1,
  );

  // The ones that show, in their order, and then the rest.
  protected readonly fields = computed(() => {
    const { fields, labels } = this.settings();
    const usual = this.info().fields;
    const hidden = Object.keys(usual).filter((name) => !fields.includes(name));
    return [...fields, ...hidden].map((name) => ({
      name,
      label: labels[name],
      usualLabel: usual[name].label,
      shown: fields.includes(name),
    }));
  });

  private readonly others = computed(() =>
    cardsOn(this.draft().board).filter((other) => other !== this.name()),
  );
  protected readonly limits = computed(() =>
    limitsIn(this.name()).map((name) => {
      const { label, unit, lowerIsWorse } = LIMITS[name];
      const own = this.settings().limits[name];
      return {
        name,
        label,
        unit: UNITS[unit],
        when: lowerIsWorse ? 'at or below' : 'from',
        // A share is 0.05 in the file and 5% on the screen.
        scale: unit === 'share' ? 100 : 1,
        value: own ?? this.draft().thresholds[name],
        isOwn: own !== undefined,
        alsoIn: this.others()
          .filter((other) => limitsIn(other).includes(name))
          .map((other) => settingsOf(this.draft().modules, other))
          .filter((settings) => !settings.limits[name])
          .map((settings) => settings.title),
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
    this.change({ board: removeCard(this.draft().board, this.name()) });
  }

  // With the same settings, in a row of its own under this one.
  protected addAnother(): void {
    const { board, modules } = this.draft();
    const { column, row } = this.place()!;
    const name = nameForAnother(this.name(), [...cardsOn(board), ...Object.keys(modules)]);
    this.change({
      board: moveToNewRow(board, name, { column, row: row + 1 }),
      modules: { ...modules, [name]: this.settings() },
    });
    this.added.emit(name);
  }

  protected setTitle({ target }: Event): void {
    this.changeSettings({ title: (target as HTMLInputElement).value });
  }

  protected choose(name: string, value: string): void {
    this.changeSettings({ choices: { ...this.settings().choices, [name]: value } });
  }

  // All of them is the same as no choice, which also shows a queue that is new tomorrow.
  protected toggleItem(name: string): void {
    const shown = this.items().filter((item) => item.shown !== (item.name === name));
    if (shown.length === 0) return;
    const all = shown.length === this.items().length;
    this.changeSettings({ only: all ? [] : shown.map((item) => item.name) });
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
    const { limits } = this.settings();
    const own = limits[name];
    if (own) this.changeSettings({ limits: { ...limits, [name]: { ...own, [side]: value } } });
    else {
      this.change({
        thresholds: { ...thresholds, [name]: { ...thresholds[name], [side]: value } },
      });
    }
  }

  /** Gives this card a limit of its own, or takes it away again. */
  protected toggleOwnLimit(name: LimitName): void {
    const { [name]: own, ...others } = this.settings().limits;
    const limits = own ? others : { ...others, [name]: this.draft().thresholds[name] };
    this.changeSettings({ limits });
  }

  private changeSettings(changes: Partial<CardSettings>): void {
    const { modules } = this.draft();
    this.change({ modules: { ...modules, [this.name()]: { ...this.settings(), ...changes } } });
  }

  private change(changes: Partial<AppConfig>): void {
    this.draft.set({ ...this.draft(), ...changes });
  }
}
