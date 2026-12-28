import { ChangeDetectionStrategy, Component, model, signal } from '@angular/core';
import { accentOf, Brand, DEFAULT_BRAND, Faces } from '../../core/config/brand';
import { THEME_NAMES, ThemeName, THEMES } from '../../core/config/themes';
import { AgentStatus } from '../../core/models';
import { AvatarComponent } from '../../shared/components';
import { textOf } from '../controls/event-values';

// The picture becomes part of config.json, and every screen reads that once a minute.
export const MAX_LOGO_KB = 100;

// What makes a board look like its company's: theme, color, logo and the pictures of people.
@Component({
  selector: 'app-brand-form',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [AvatarComponent],
  templateUrl: './brand-form.component.html',
  styleUrls: ['../controls/controls.scss', './brand-form.component.scss'],
})
export class BrandFormComponent {
  readonly brand = model.required<Brand>();

  protected readonly themes = THEME_NAMES.map((name) => ({ name, label: THEMES[name].label }));
  protected readonly faces: { value: Faces; label: string }[] = [
    { value: 'animals', label: 'Animals' },
    { value: 'initials', label: 'Initials' },
  ];
  protected readonly example = { id: 'example-1', name: 'Emily Davis', status: AgentStatus.Ready };

  protected readonly textOf = textOf;
  protected readonly usualLogo = DEFAULT_BRAND.logo;
  protected readonly logoProblem = signal('');

  protected accentIn(theme: ThemeName): string {
    return accentOf({ ...this.brand(), theme });
  }

  async setLogo(input: HTMLInputElement): Promise<void> {
    const chosen = input.files?.[0];
    input.value = ''; // so that the same file can be chosen again
    if (!chosen) return;

    if (!chosen.type.startsWith('image/')) {
      this.logoProblem.set(`${chosen.name} is not a picture`);
    } else if (chosen.size > MAX_LOGO_KB * 1024) {
      this.logoProblem.set(`${chosen.name} is larger than ${MAX_LOGO_KB} KB`);
    } else {
      this.logoProblem.set('');
      this.change({ logo: await toDataUrl(chosen) });
    }
  }

  protected removeLogo(): void {
    this.logoProblem.set('');
    this.change({ logo: this.usualLogo });
  }

  protected change(changes: Partial<Brand>): void {
    this.brand.set({ ...this.brand(), ...changes });
  }
}

function toDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}
