import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { Companies } from '../../companies/companies';
import { CompanyDraft } from '../../companies/company-draft';
import { addressOf } from '../../navigation';
import { NewCompanyComponent } from './new-company.component';

// All companies, with what is still to do for each.
@Component({
  selector: 'app-companies-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DatePipe, NewCompanyComponent],
  template: `
    @if (companies.all(); as all) {
      @if (isAdding()) {
        <app-new-company [companies]="all" (closed)="isAdding.set(false)" />
      } @else {
        <button type="button" (click)="isAdding.set(true)">New company</button>
      }
      <table>
        <thead>
          <tr>
            <th scope="col">Company</th>
            <th scope="col">Last release</th>
            <th scope="col">State</th>
          </tr>
        </thead>
        <tbody>
          @for (row of rows(); track row.name) {
            <tr>
              <td>
                @if (row.address) {
                  <a [href]="row.address">{{ row.title }}</a>
                }
                <span class="hint">{{ row.name }}</span>
              </td>
              <td>
                @if (row.released; as released) {
                  {{ released.version }}
                  <span class="hint">{{ released.date | date: 'd MMM y' }}</span>
                }
              </td>
              <td>{{ row.state }}</td>
            </tr>
          } @empty {
            <tr>
              <td colspan="3">There are no companies yet.</td>
            </tr>
          }
        </tbody>
      </table>
    }
  `,
  styles: `
    :host {
      display: grid;
      justify-items: start;
      gap: var(--space-4);
    }

    td .hint {
      margin-left: var(--space-2);
    }
  `,
})
export class CompaniesComponent {
  protected readonly companies = inject(Companies);
  protected readonly isAdding = signal(false);

  protected readonly rows = computed(() =>
    (this.companies.all() ?? []).map((company) => ({
      name: company.name,
      title: company.config().title,
      address: company.isReadable() ? addressOf({ company: company.name, page: 'layout' }) : '',
      released: company.released(),
      state: stateOf(company),
    })),
  );
}

/** What has to happen next, and nothing about what comes after that. */
function stateOf(company: CompanyDraft): string {
  if (!company.isReadable()) return 'Its config.json can’t be read';
  const mistakes = company.mistakes().length;
  if (mistakes > 0) return counted(mistakes, 'mistake');
  if (company.isChanged()) return 'Not saved';
  if (!company.released()) return 'Not released';
  const changes = company.notReleased().length;
  return changes > 0 ? `${counted(changes, 'change')} not released` : 'Released';
}

function counted(count: number, what: string): string {
  return `${count} ${what}${count === 1 ? '' : 's'}`;
}
