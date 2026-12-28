import { ChangeDetectionStrategy, Component, computed, input, model } from '@angular/core';
import { CardSettings } from '../../core/config/card-settings';
import { Each } from '../../core/config/modules';
import { BoardData } from '../../core/resources/resources';

// Which ones a card shows of what there can be many of, such as the queues.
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
      <p class="hint">
        {{ settings().only.length === 0 ? 'New ones show too.' : 'New ones stay hidden.' }}
      </p>
    </fieldset>
  `,
  styleUrl: '../controls/controls.scss',
})
export class CardItemsComponent {
  readonly each = input.required<Each>();
  readonly settings = model.required<CardSettings>();
  /** The numbers on the board, for the names in them. */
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

  // All of them is the same as no choice, which also shows one that is new tomorrow.
  protected toggle(name: string): void {
    const shown = this.items().filter((item) => item.shown !== (item.name === name));
    if (shown.length === 0) return;
    const all = shown.length === this.items().length;
    this.settings.set({ ...this.settings(), only: all ? [] : shown.map((item) => item.name) });
  }
}
