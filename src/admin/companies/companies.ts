import { computed, inject, Injectable, linkedSignal, signal } from '@angular/core';
import { DEFAULT_CONFIG } from '../../app/core/config/app-config';
import { AdminApi, SavedCompany } from '../admin-api';
import { addressOf, HOME, Navigation } from '../navigation';
import { CompanyDraft } from './company-draft';
import { NO_SERVER } from './server-settings';
import { toFiles } from './settings';

// All companies on this computer. Each one keeps its draft while others are open, so nobody
// has to save before they look at another one.
@Injectable({ providedIn: 'root' })
export class Companies {
  private readonly api = inject(AdminApi);
  private readonly navigation = inject(Navigation);

  private readonly _all = signal<readonly CompanyDraft[] | undefined>(undefined);
  /** Undefined until they are loaded. */
  readonly all = this._all.asReadonly();
  readonly version = signal('');
  /** The one that is open. */
  readonly current = computed(() => {
    const place = this.navigation.place();
    return this._all()?.find(({ name, isReadable }) => name === place?.company && isReadable());
  });
  readonly isChanged = computed(() => !!this._all()?.some((company) => company.isChanged()));

  /** Why the last thing that was asked for did not happen. Gone on the next page. */
  readonly failure = linkedSignal({ source: this.navigation.place, computation: () => '' });
  readonly isBusy = signal(false);

  load(): Promise<void> {
    return this.run(async () => {
      const { version, companies } = await this.api.load();
      this.version.set(version);
      this._all.set(companies.map((saved) => this.draftOf(saved)));
    });
  }

  save(company: CompanyDraft): Promise<void> {
    return this.run(async () => {
      const { name, files, revision } = company;
      company.markAsSaved(await this.api.save(name, { ...files(), revision: revision() }));
    });
  }

  /** Saves the settings, makes the release and gives the name of its file. */
  async release(company: CompanyDraft): Promise<string> {
    if (company.isChanged()) await this.save(company);
    if (company.isChanged()) return ''; // it could not be saved
    let made = '';
    await this.run(async () => {
      const { file, company: saved } = await this.api.release(company.name);
      company.markAsSaved(saved);
      made = file;
    });
    return made;
  }

  /** A new company, as usual or like another one. */
  add(name: string, like?: CompanyDraft): Promise<void> {
    return this.run(async () => {
      const usual = { ...DEFAULT_CONFIG, title: name };
      const config = like
        ? {
            ...like.config(),
            title: name,
            brand: withLogoOf(name, like),
            // Never the API of another company, or its numbers would be on this one's wall.
            apiBaseUrl: DEFAULT_CONFIG.apiBaseUrl,
          }
        : usual;
      const saved = await this.api.add(name, {
        config: toFiles({ config, server: NO_SERVER }).config,
        from: like?.name,
      });
      this._all.update((all = []) =>
        [...all, this.draftOf(saved)].sort((a, b) => a.name.localeCompare(b.name)),
      );
      this.navigation.go(addressOf({ company: name, page: 'general' }));
    });
  }

  remove(company: CompanyDraft): Promise<void> {
    return this.run(async () => {
      await this.api.remove(company.name);
      this._all.update((all) => all?.filter((other) => other !== company));
      this.navigation.go(HOME);
    });
  }

  private draftOf(saved: SavedCompany): CompanyDraft {
    return new CompanyDraft(saved, () => {
      const place = this.navigation.place();
      return place ? addressOf(place) : HOME;
    });
  }

  private async run(action: () => Promise<void>): Promise<void> {
    if (this.isBusy()) return;
    this.isBusy.set(true);
    this.failure.set('');
    try {
      await action();
    } catch (error) {
      this.failure.set((error as Error).message);
    } finally {
      this.isBusy.set(false);
    }
  }
}

/** A picture in the folder of the other company is copied, and has another address then. */
function withLogoOf(name: string, like: CompanyDraft) {
  const { brand } = like.config();
  return { ...brand, logo: brand.logo.replace(`boards/${like.name}/`, `boards/${name}/`) };
}
