import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { Companies } from '../../companies/companies';
import { CompanyDraft } from '../../companies/company-draft';
import { mistakeAt } from '../../companies/mistakes';
import { Subject } from '../../companies/subject';
import { TextFieldComponent } from '../../controls/text-field.component';
import { addressOf, labelOf } from '../../navigation';

// The last look before a company gets its wallboard: what is wrong, what is missing and what
// is new, and then the file for its server.
@Component({
  selector: 'app-release-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DatePipe, TextFieldComponent],
  templateUrl: './release.component.html',
  styleUrl: './release.component.scss',
})
export class ReleaseComponent {
  protected readonly companies = inject(Companies);
  readonly company = input.required<CompanyDraft>();

  protected readonly mistakeAt = mistakeAt;
  protected readonly mistakes = computed(() =>
    this.company()
      .mistakes()
      .map((mistake) => ({ ...mistake, address: this.addressOf(mistake) })),
  );
  protected readonly changes = computed(() =>
    this.company()
      .notReleased()
      .map((change) => ({
        ...change,
        address: this.addressOf(change),
        page: labelOf(change.page),
        // One of them alone would say nothing.
        values: change.before && change.after ? `${change.before} → ${change.after}` : '',
      })),
  );
  /** The web server has to know it, but whoever installs it can also fill it in. */
  protected readonly isAddressMissing = computed(() => {
    const { config, server } = this.company();
    return config().apiBaseUrl.startsWith('/') && !server().backend;
  });
  protected readonly dataAddress = computed(() => this.addressOf({ page: 'data' }));

  protected readonly isMaking = signal(false);
  /** The file, and the settings that are in it: with the next change it is an old one. */
  private readonly made = signal({ file: '', settings: '' });
  protected readonly file = computed(() => {
    const { file, settings } = this.made();
    return settings === JSON.stringify(this.company().files()) ? file : '';
  });

  protected async make(): Promise<void> {
    this.isMaking.set(true);
    const file = await this.companies.release(this.company());
    this.made.set({ file, settings: JSON.stringify(this.company().files()) });
    this.isMaking.set(false);
  }

  private addressOf({ page, card }: Pick<Subject, 'page' | 'card'>): string {
    return addressOf({ company: this.company().name, page, card });
  }
}
