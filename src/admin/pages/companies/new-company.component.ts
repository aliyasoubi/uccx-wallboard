import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { isBoardName } from '../../../app/core/config/board-name';
import { Companies } from '../../companies/companies';
import { CompanyDraft } from '../../companies/company-draft';
import { textOf } from '../../controls/event-values';
import { TextFieldComponent } from '../../controls/text-field.component';

// A name, and whether to start like another company. All the rest has pages of its own.
@Component({
  selector: 'app-new-company',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TextFieldComponent],
  template: `
    <app-text-field label="Name" placeholder="acme" [(value)]="name" [problem]="problem()" />
    <label class="field">
      Start from
      <select (change)="like.set(textOf($event))">
        <option value="">The standard board</option>
        @for (company of companies(); track company.name) {
          <option [value]="company.name">{{ company.config().title }}</option>
        }
      </select>
    </label>
    <div class="line">
      <button
        type="button"
        class="primary"
        [disabled]="!name().trim() || problem() || all.isBusy()"
        (click)="add()"
      >
        Add
      </button>
      <button type="button" (click)="closed.emit()">Cancel</button>
    </div>
  `,
  host: { class: 'stack' },
})
export class NewCompanyComponent {
  protected readonly all = inject(Companies);
  /** To start from, and because no two can have the same name. */
  readonly companies = input.required<readonly CompanyDraft[]>();
  readonly closed = output();

  protected readonly name = signal('');
  protected readonly like = signal('');
  protected readonly textOf = textOf;

  protected readonly problem = computed(() => {
    const name = this.name().trim();
    if (!name) return '';
    if (!isBoardName(name)) return 'Only letters, digits, - and _, because it is a folder';
    // Not every computer tells small letters from capital ones.
    const isTaken = this.companies().some(
      (other) => other.name.toLowerCase() === name.toLowerCase(),
    );
    return isTaken ? 'There is one with this name' : '';
  });

  protected add(): Promise<void> {
    const like = this.companies().find(({ name }) => name === this.like());
    return this.all.add(this.name().trim(), like);
  }
}
