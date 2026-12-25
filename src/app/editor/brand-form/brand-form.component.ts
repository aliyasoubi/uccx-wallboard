import { ChangeDetectionStrategy, Component, computed, model, signal } from '@angular/core';
import { Brand, DEFAULT_BRAND, readableOnCard } from '../../core/config/brand';

// The picture becomes part of config.json, and every screen reads that once a minute.
export const MAX_LOGO_KB = 100;

// The logo and the color of a company.
@Component({
  selector: 'app-brand-form',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './brand-form.component.html',
  styleUrls: ['../controls.scss', './brand-form.component.scss'],
})
export class BrandFormComponent {
  readonly brand = model.required<Brand>();

  protected readonly logoProblem = signal('');
  protected readonly isDefault = computed(
    () =>
      this.brand().logo === DEFAULT_BRAND.logo &&
      this.brand().color.toLowerCase() === DEFAULT_BRAND.color,
  );
  protected readonly isLightened = computed(
    () => readableOnCard(this.brand().color) !== this.brand().color.toLowerCase(),
  );

  protected setColor({ target }: Event): void {
    this.change({ color: (target as HTMLInputElement).value });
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

  protected reset(): void {
    this.logoProblem.set('');
    this.brand.set(DEFAULT_BRAND);
  }

  private change(changes: Partial<Brand>): void {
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
