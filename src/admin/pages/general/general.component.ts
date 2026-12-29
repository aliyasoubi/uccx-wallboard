import { ChangeDetectionStrategy, Component, inject, input, signal } from '@angular/core';
import { Companies } from '../../companies/companies';
import { CompanyDraft } from '../../companies/company-draft';
import { mistakeAt } from '../../companies/mistakes';
import { TextFieldComponent } from '../../controls/text-field.component';

// What the board is called, and what is on it besides the cards.
@Component({
  selector: 'app-general-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TextFieldComponent],
  template: `
    <app-text-field
      label="Title"
      [value]="company().config().title"
      [problem]="mistakeAt(company().mistakes(), 'title')"
      (valueChange)="company().change({ title: $event })"
    />
    <label class="check">
      <input
        type="checkbox"
        [checked]="company().config().attention"
        (change)="company().change({ attention: !company().config().attention })"
      />
      Show what needs attention at the top of the board
    </label>

    <h2>Delete this company</h2>
    @if (isAsking()) {
      <p>Its settings go to dist/deleted on this computer.</p>
      <div class="line">
        <button
          type="button"
          class="danger"
          [disabled]="companies.isBusy()"
          (click)="companies.remove(company())"
        >
          Delete {{ company().name }}
        </button>
        <button type="button" (click)="isAsking.set(false)">Cancel</button>
      </div>
    } @else {
      <button type="button" class="danger" (click)="isAsking.set(true)">Delete…</button>
    }
  `,
  styles: `
    h2 {
      margin-top: var(--space-5);
    }
  `,
  host: { class: 'stack' },
})
export class GeneralComponent {
  protected readonly companies = inject(Companies);
  readonly company = input.required<CompanyDraft>();

  protected readonly isAsking = signal(false);
  protected readonly mistakeAt = mistakeAt;
}
