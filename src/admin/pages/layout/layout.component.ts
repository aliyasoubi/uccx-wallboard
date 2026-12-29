import { ChangeDetectionStrategy, Component, computed, input, signal } from '@angular/core';
import { settingsOf } from '../../../app/core/config/card-settings';
import { CardName } from '../../../app/core/config/modules';
import { CompanyDraft } from '../../companies/company-draft';
import { mistakeAt } from '../../companies/mistakes';
import { addressOf } from '../../navigation';
import { CardPlaceComponent } from './card-place.component';
import { PlanComponent } from './plan.component';
import { TemplatePickerComponent } from './template-picker.component';

// Which cards are on the board, and where.
@Component({
  selector: 'app-layout-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CardPlaceComponent, PlanComponent, TemplatePickerComponent],
  template: `
    <h2>Start from a template</h2>
    <app-template-picker
      [board]="company().config().board"
      (boardChange)="company().change({ board: $event })"
    />
    <!-- As high with buttons in it as without, or the plan would jump away under the mouse. -->
    <div class="line tools">
      <h2>{{ title() || 'Cards' }}</h2>
      @if (selected(); as card) {
        <app-card-place
          [name]="card"
          [draft]="company().config()"
          (draftChange)="company().change($event)"
          (added)="selected.set($event)"
        />
        <a class="button" [href]="settingsAddress()">Settings</a>
      } @else {
        <p class="hint">Drag a card to move it. Click it for more.</p>
      }
      <span class="problem" role="status">{{ mistakeAt(company().mistakes(), 'board') }}</span>
    </div>
    <app-plan
      [board]="company().config().board"
      [settings]="company().config().modules"
      [(selected)]="selected"
      (boardChange)="company().change({ board: $event })"
    />
  `,
  styles: `
    :host {
      display: grid;
      gap: var(--space-3);
    }

    .tools {
      min-height: var(--size-control);
      margin-top: var(--space-2);
    }

    h2 {
      margin-right: var(--space-2);
    }
  `,
})
export class LayoutComponent {
  readonly company = input.required<CompanyDraft>();
  protected readonly selected = signal<CardName | undefined>(undefined);

  protected readonly mistakeAt = mistakeAt;
  protected readonly title = computed(() => {
    const card = this.selected();
    return card && settingsOf(this.company().config().modules, card).title;
  });
  protected readonly settingsAddress = computed(() =>
    addressOf({ company: this.company().name, page: 'cards', card: this.selected() }),
  );
}
