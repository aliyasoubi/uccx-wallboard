import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  linkedSignal,
  model,
} from '@angular/core';
import { AppConfig } from '../../../app/core/config/app-config';
import {
  CardSettings,
  limitsIn,
  settingsOf,
  withChanges,
} from '../../../app/core/config/card-settings';
import { CardName, moduleInfo } from '../../../app/core/config/modules';
import { BoardData } from '../../../app/core/resources/resources';
import { Mistake, mistakeAt } from '../../companies/mistakes';
import { TextFieldComponent } from '../../controls/text-field.component';
import { Option, ToggleGroupComponent } from '../../controls/toggle-group.component';
import { CardFieldsComponent } from './card-fields.component';
import { CardItemsComponent } from './card-items.component';
import { CardLimitsComponent } from './card-limits.component';

type Part = 'general' | 'fields' | 'limits';

// The settings of one card. Drawn from MODULES and LIMITS, so it knows nothing about any
// module and a new one works without a change here.
@Component({
  selector: 'app-card-form',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    CardFieldsComponent,
    CardItemsComponent,
    CardLimitsComponent,
    TextFieldComponent,
    ToggleGroupComponent,
  ],
  templateUrl: './card-form.component.html',
  styles: `
    :host {
      display: grid;
      justify-items: start;
      gap: var(--space-4);
    }

    app-card-limits {
      width: 100%;
      max-width: 48rem;
    }
  `,
})
export class CardFormComponent {
  readonly name = input.required<CardName>();
  readonly draft = model.required<AppConfig>();
  /** What the API answered last, for the names of the queues in it. */
  readonly data = input<Partial<BoardData>>({});
  readonly mistakes = input<readonly Mistake[]>([]);

  protected readonly info = computed(() => moduleInfo(this.name()));
  protected readonly settings = computed(() => settingsOf(this.draft().modules, this.name()));

  /** Only the ones with something in them. */
  protected readonly parts = computed(() => {
    const parts: Option<Part>[] = [{ value: 'general', label: 'General' }];
    if (Object.keys(this.info().fields).length > 1) {
      parts.push({ value: 'fields', label: 'What it shows' });
    }
    if (limitsIn(this.name()).length > 0) parts.push({ value: 'limits', label: 'Limits' });
    return parts;
  });
  protected readonly part = linkedSignal<CardName, Part>({
    source: this.name,
    computation: () => 'general',
  });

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

  protected problemOf(setting: string): string {
    return mistakeAt(this.mistakes(), `modules.${this.name()}.${setting}`);
  }

  protected choose(name: string, value: string): void {
    this.changeSettings({ choices: { ...this.settings().choices, [name]: value } });
  }

  protected changeSettings(changes: Partial<CardSettings>): void {
    const modules = withChanges(this.draft().modules, this.name(), changes);
    this.draft.set({ ...this.draft(), modules });
  }
}
