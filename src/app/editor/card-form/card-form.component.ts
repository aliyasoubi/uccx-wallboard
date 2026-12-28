import { ChangeDetectionStrategy, Component, computed, input, model, output } from '@angular/core';
import { AppConfig } from '../../core/config/app-config';
import { CardSettings, limitsIn, settingsOf, withChanges } from '../../core/config/card-settings';
import { CardName, moduleInfo } from '../../core/config/modules';
import { BoardData } from '../../core/resources/resources';
import { TextFieldComponent } from '../controls/text-field.component';
import { CardFieldsComponent } from './card-fields.component';
import { CardItemsComponent } from './card-items.component';
import { CardLimitsComponent } from './card-limits.component';
import { CardPlaceComponent } from './card-place.component';

// The settings of one card. Drawn from MODULES and LIMITS, so it knows nothing about any
// module and a new one works without a change here.
@Component({
  selector: 'app-card-form',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    CardFieldsComponent,
    CardItemsComponent,
    CardLimitsComponent,
    CardPlaceComponent,
    TextFieldComponent,
  ],
  templateUrl: './card-form.component.html',
  styleUrls: ['../controls/controls.scss', './card-form.component.scss'],
})
export class CardFormComponent {
  readonly name = input.required<CardName>();
  readonly draft = model.required<AppConfig>();
  /** The numbers on the board, for the names of the queues in them. */
  readonly data = input<Partial<BoardData>>({});
  /** A second card like this one, which is now on the board. */
  readonly added = output<CardName>();

  protected readonly info = computed(() => moduleInfo(this.name()));
  protected readonly settings = computed(() => settingsOf(this.draft().modules, this.name()));
  protected readonly hasChoiceOfFields = computed(() => Object.keys(this.info().fields).length > 1);
  protected readonly hasLimits = computed(() => limitsIn(this.name()).length > 0);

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

  protected choose(name: string, value: string): void {
    this.changeSettings({ choices: { ...this.settings().choices, [name]: value } });
  }

  protected changeSettings(changes: Partial<CardSettings>): void {
    const modules = withChanges(this.draft().modules, this.name(), changes);
    this.draft.set({ ...this.draft(), modules });
  }
}
