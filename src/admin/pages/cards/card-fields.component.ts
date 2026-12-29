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
import { CardSettings } from '../../../app/core/config/card-settings';
import { Field } from '../../../app/core/config/modules';
import { IconComponent } from '../../../app/shared/components';
import { textOf } from '../../controls/event-values';

// What a card shows, in which order, and what each is called.
@Component({
  selector: 'app-card-fields',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IconComponent],
  templateUrl: './card-fields.component.html',
  styleUrl: './card-fields.component.scss',
})
export class CardFieldsComponent {
  private readonly injector = inject(Injector);

  /** All that the module can show. */
  readonly usual = input.required<Readonly<Record<string, Field>>>();
  readonly settings = model.required<CardSettings>();

  // The ones that show, in their order, and then the rest.
  protected readonly fields = computed(() => {
    const { fields, labels } = this.settings();
    const usual = this.usual();
    const hidden = Object.keys(usual).filter((name) => !fields.includes(name));
    return [...fields, ...hidden].map((name) => ({
      name,
      label: labels[name],
      usualLabel: usual[name].label,
      shown: fields.includes(name),
    }));
  });

  protected rename(field: string, event: Event): void {
    this.change({ labels: { ...this.settings().labels, [field]: textOf(event) } });
  }

  // A field that is ticked goes to the end of the ones that show.
  protected toggle(field: string, event: Event): void {
    const { fields } = this.settings();
    this.change({
      fields: fields.includes(field) ? fields.filter((name) => name !== field) : [...fields, field],
    });
    this.keepFocus(event);
  }

  /** One place towards the start (-1) or the end (1). */
  protected move(field: string, by: -1 | 1, event: Event): void {
    const fields = [...this.settings().fields];
    const from = fields.indexOf(field);
    const to = from + by;
    if (to < 0 || to >= fields.length) return;
    [fields[from], fields[to]] = [fields[to], fields[from]];
    this.change({ fields });
    this.keepFocus(event);
  }

  // A row that moves in the page loses the focus, and someone who works with the
  // keyboard would have to start again from the top.
  private keepFocus({ target }: Event): void {
    afterNextRender(() => (target as HTMLElement).focus(), { injector: this.injector });
  }

  private change(changes: Partial<CardSettings>): void {
    this.settings.set({ ...this.settings(), ...changes });
  }
}
