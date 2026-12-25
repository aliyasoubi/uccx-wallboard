import { ChangeDetectionStrategy, Component, computed, model, signal } from '@angular/core';
import { Brand, DEFAULT_BRAND, Faces, readableOnCard } from '../../core/config/brand';
import { AgentStatus } from '../../core/models';
import { AvatarComponent } from '../../shared/components';

// The picture becomes part of config.json, and every screen reads that once a minute.
export const MAX_LOGO_KB = 100;

// What makes a board look like its company's: logo, color and the pictures of people.
@Component({
  selector: 'app-brand-form',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [AvatarComponent],
  templateUrl: './brand-form.component.html',
  styleUrls: ['../controls.scss', './brand-form.component.scss'],
})
export class BrandFormComponent {
  readonly brand = model.required<Brand>();

  protected readonly faces: { value: Faces; label: string }[] = [
    { value: 'animals', label: 'Animals' },
    { value: 'initials', label: 'Initials' },
  ];
  /** One of each state, to show what the choice means. */
  protected readonly examples = [
    { id: 'example-1', name: 'Emily Davis', status: AgentStatus.Ready },
    { id: 'example-2', name: 'John Smith', status: AgentStatus.Talking },
    { id: 'example-3', name: 'Sarah Johnson', status: AgentStatus.NotReady },
  ];

  protected readonly logoProblem = signal('');
  protected readonly isDefault = computed(() => {
    const { logo, color, faces } = this.brand();
    const usual = DEFAULT_BRAND;
    return logo === usual.logo && color.toLowerCase() === usual.color && faces === usual.faces;
  });
  protected readonly isLightened = computed(
    () => readableOnCard(this.brand().color) !== this.brand().color.toLowerCase(),
  );

  protected setFaces(faces: Faces): void {
    this.change({ faces });
  }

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
