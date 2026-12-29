import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  ElementRef,
  inject,
  viewChild,
} from '@angular/core';
import { IconComponent } from '../app/shared/components';
import { Companies } from './companies/companies';
import { addressOf, HOME, labelOf, MENU, Navigation, PageName } from './navigation';
import { AppearanceComponent } from './pages/appearance/appearance.component';
import { CardsComponent } from './pages/cards/cards.component';
import { CompaniesComponent } from './pages/companies/companies.component';
import { DataSourceComponent } from './pages/data-source/data-source.component';
import { GeneralComponent } from './pages/general/general.component';
import { LayoutComponent } from './pages/layout/layout.component';
import { LimitsComponent } from './pages/limits/limits.component';
import { PreviewComponent } from './pages/preview/preview.component';
import { ReleaseComponent } from './pages/release/release.component';
import { Shortcuts, ShortcutsDirective } from './shortcuts.directive';

// The frame around every page: what is open, the menu, undo and save. It runs only on the
// computer of whoever makes the wallboards (scripts/admin.mjs), and nothing of it is in a
// release. So it needs no login.
@Component({
  selector: 'app-admin',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    AppearanceComponent,
    CardsComponent,
    CompaniesComponent,
    DataSourceComponent,
    GeneralComponent,
    IconComponent,
    LayoutComponent,
    LimitsComponent,
    PreviewComponent,
    ReleaseComponent,
    ShortcutsDirective,
  ],
  templateUrl: './admin.component.html',
  styleUrl: './admin.component.scss',
  host: { '(window:beforeunload)': 'warnAboutChanges($event)' },
})
export class AdminComponent implements Shortcuts {
  private readonly navigation = inject(Navigation);
  protected readonly companies = inject(Companies);
  private readonly heading = viewChild<ElementRef<HTMLElement>>('heading');

  protected readonly home = HOME;
  protected readonly company = this.companies.current;
  /** Undefined for the list of all companies, also when the address has one that is gone. */
  protected readonly page = computed(() => this.company() && this.navigation.place()?.page);
  protected readonly title = computed(() => {
    const page = this.page();
    return page ? labelOf(page) : 'Companies';
  });

  protected readonly menu = computed(() => {
    const company = this.company();
    if (!company) return [];
    return MENU.map(({ label, pages }) => ({
      label,
      pages: pages.map((page) => ({
        ...page,
        address: addressOf({ company: company.name, page: page.name }),
        mistakes: company.mistakes().filter((mistake) => mistake.page === page.name).length,
      })),
    }));
  });

  constructor() {
    void this.companies.load();
    effect(() => {
      const name = this.company()?.config().title;
      document.title = [this.title(), name, 'Wallboard admin'].filter(Boolean).join(' · ');
    });
    // As a new page would do it. Without this, the keyboard stays in the menu.
    let last: PageName | undefined;
    effect(() => {
      const page = this.page();
      if (page !== last) this.heading()?.nativeElement.focus();
      last = page;
    });
  }

  undo(): void {
    const company = this.company();
    if (company?.canUndo()) this.navigation.go(company.undo());
  }

  redo(): void {
    const company = this.company();
    if (company?.canRedo()) this.navigation.go(company.redo());
  }

  save(): void {
    const company = this.company();
    if (company?.isChanged() && company.mistakes().length === 0) void this.companies.save(company);
  }

  protected warnAboutChanges(event: Event): void {
    if (this.companies.isChanged()) event.preventDefault();
  }
}
