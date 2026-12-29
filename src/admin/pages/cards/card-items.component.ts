import { ChangeDetectionStrategy, Component, computed, input, model, signal } from '@angular/core';
import { CardSettings } from '../../../app/core/config/card-settings';
import { Each } from '../../../app/core/config/modules';
import { BoardData } from '../../../app/core/resources/resources';
import { textOf } from '../../controls/event-values';

// Which ones a card shows of what there can be many of, such as the queues. Their names come
// from the last test of the connection, or from whoever knows them.
@Component({
  selector: 'app-card-items',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <fieldset>
      <legend>{{ each().label }}</legend>
      @for (item of items(); track item.name) {
        <label class="check">
          <input
            type="checkbox"
            [checked]="item.shown"
            [disabled]="item.shown && isLast()"
            (change)="toggle(item.name)"
          />
          <span dir="auto">{{ item.name }}</span>
        </label>
      }
    </fieldset>
    <p class="hint">
      @if (settings().only.length === 0) {
        All of them show, also new ones.
      } @else {
        Only the ticked ones show. New ones stay hidden.
      }
    </p>
    <div class="line">
      <input
        type="text"
        placeholder="Name"
        [attr.aria-label]="'Name in ' + each().label"
        [value]="added()"
        (input)="added.set(textOf($event))"
      />
      <button type="button" [disabled]="!canAdd()" (click)="add()">
        {{ settings().only.length === 0 ? 'Show only this one' : 'Show this one too' }}
      </button>
    </div>
  `,
  styles: `
    :host {
      display: grid;
      gap: var(--space-2);
    }
  `,
})
export class CardItemsComponent {
  readonly each = input.required<Each>();
  readonly settings = model.required<CardSettings>();
  /** What the API answered, for the names in it. */
  readonly data = input.required<Partial<BoardData>>();

  /** The ones there are, and those that were chosen but are gone at the moment. */
  protected readonly items = computed(() => {
    const { only } = this.settings();
    const names = (this.each().of(this.data()) ?? []).map((item) => item.name);
    return [...new Set([...names, ...only])].map((name) => ({
      name,
      shown: only.length === 0 || only.includes(name),
    }));
  });
  // It has to stay: an empty list means all of them, so it would be back on the wall.
  protected readonly isLast = computed(
    () => this.items().filter((item) => item.shown).length === 1,
  );

  protected readonly textOf = textOf;
  protected readonly added = signal('');
  protected readonly canAdd = computed(() => {
    const name = this.added().trim();
    return name !== '' && !this.settings().only.includes(name);
  });

  // All of them is the same as no choice, which also shows one that is new tomorrow.
  protected toggle(name: string): void {
    const shown = this.items().filter((item) => item.shown !== (item.name === name));
    if (shown.length === 0) return;
    const all = shown.length === this.items().length;
    this.change(all ? [] : shown.map((item) => item.name));
  }

  /** The first one that is added is the only one: before, all of them showed. */
  protected add(): void {
    this.change([...this.settings().only, this.added().trim()]);
    this.added.set('');
  }

  private change(only: readonly string[]): void {
    this.settings.set({ ...this.settings(), only });
  }
}
