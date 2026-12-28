import { ChangeDetectionStrategy, Component, computed, model } from '@angular/core';
import { serverOf } from '../../core/config/address';
import { AppConfig, DEFAULT_PATHS, RANGES } from '../../core/config/app-config';
import {
  LIMIT_NAMES,
  LimitName,
  LIMITS,
  Thresholds,
} from '../../core/policies/status-thresholds.policy';
import { ResourceKey, RESOURCES } from '../../core/resources/resources';
import { numberOf, textOf } from '../controls/event-values';
import { TextFieldComponent } from '../controls/text-field.component';
import { LimitFormComponent } from '../limit-form/limit-form.component';

// The settings of the whole board: its title, where its data comes from, and its limits.
// The addresses and the limits are drawn from RESOURCES and LIMITS.
@Component({
  selector: 'app-settings-form',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [LimitFormComponent, TextFieldComponent],
  templateUrl: './settings-form.component.html',
  styleUrls: ['../controls/controls.scss', './settings-form.component.scss'],
})
export class SettingsFormComponent {
  readonly draft = model.required<AppConfig>();

  protected readonly textOf = textOf;
  protected readonly otherServer = computed(() => serverOf(this.draft().apiBaseUrl));

  /** A second is 1000 in the file. */
  protected readonly numbers = [
    { key: 'pollIntervalMs', label: 'Seconds between updates', scale: 1000, step: 0.5 },
    { key: 'requestTimeoutMs', label: 'Seconds to wait for an answer', scale: 1000, step: 1 },
    { key: 'missedPollsBeforeStale', label: 'Failed updates until old', scale: 1, step: 1 },
  ].map((number) => {
    const key = number.key as keyof typeof RANGES;
    const { min, max } = RANGES[key];
    return { ...number, key, min: min / number.scale, max: Math.floor(max / number.scale) };
  });

  protected readonly resources = Object.entries(RESOURCES).map(([key, { label, path }]) => ({
    key: key as ResourceKey,
    label,
    path,
  }));

  protected readonly limits = LIMIT_NAMES.map((name) => ({ name, label: LIMITS[name].label }));

  protected setNumber(key: keyof typeof RANGES, scale: number, event: Event): void {
    this.change({ [key]: Math.round(numberOf(event) * scale) });
  }

  protected setPath(key: ResourceKey, path: string): void {
    this.change({ paths: { ...this.draft().paths, [key]: path } });
  }

  /** An empty one goes back to the usual one, but not before someone has finished typing. */
  protected finishPath(key: ResourceKey, event: Event): void {
    if (textOf(event).trim() === '') this.setPath(key, DEFAULT_PATHS[key]);
  }

  protected setLimit(name: LimitName, limit: Thresholds): void {
    this.change({ thresholds: { ...this.draft().thresholds, [name]: limit } });
  }

  protected change(changes: Partial<AppConfig>): void {
    this.draft.set({ ...this.draft(), ...changes });
  }
}
