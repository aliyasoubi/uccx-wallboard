import { computed, inject, Injectable, signal } from '@angular/core';
import { AppConfig, parseConfig, toConfigFile } from '../core/config/app-config';
import { AppConfigService } from '../core/config/app-config.service';
import { BOARD_NAME, isBoardName } from '../core/config/board-name';
import { CardName } from '../core/config/modules';
import { changedText, History } from './history';
import { Company, ReleaseService } from './release/release.service';
import { NO_SERVER } from './release/server';

export const TABS = ['Layout', 'Look', 'Settings', 'Release'] as const;
export type Tab = (typeof TABS)[number];

const NO_COMPANY: Company = { name: '', server: NO_SERVER };

/** All that undo brings back. */
interface State {
  draft: AppConfig;
  company: Company;
  tab: Tab;
  selected?: CardName;
  /** Mistakes in the file that was opened. The draft no longer has them. */
  problemsInFile: readonly string[];
}

// What someone is working on in the editor, with every step on the way there. Every change
// goes through change() or changeCompany(), or undo misses it.
@Injectable()
export class EditorStore {
  private readonly release = inject(ReleaseService);
  private readonly boardName = inject(BOARD_NAME);
  /** The settings of this board, and the company whose board it is. */
  private readonly original = inject(AppConfigService).config();
  private originalCompany = isBoardName(this.boardName)
    ? { ...NO_COMPANY, name: this.boardName }
    : NO_COMPANY;

  readonly history = new History<State>({
    draft: this.original,
    company: this.originalCompany,
    tab: 'Layout',
    problemsInFile: [],
  });
  readonly draft = computed(() => this.history.now().draft);
  readonly company = computed(() => this.history.now().company);
  readonly tab = computed(() => this.history.now().tab);
  readonly selected = computed(() => this.history.now().selected);
  readonly problemsInFile = computed(() => this.history.now().problemsInFile);
  readonly isOriginal = computed(() => this.draft() === this.original);

  /** The draft as config.json. */
  readonly file = computed(() => toText(this.draft()));
  // Read back the way a board reads it, so the preview shows, and the list of problems
  // names, exactly what would happen on the wall.
  private readonly onTheWall = computed(() => read(this.file()));
  readonly config = computed(() => this.onTheWall().config);
  readonly problems = computed(() => this.onTheWall().problems);

  /** Every file that exists: the one of the board, and those opened or downloaded here. */
  private readonly saved = signal<readonly string[]>([this.file()]);
  readonly changed = computed(() => !this.saved().includes(this.file()));

  change(changes: Partial<AppConfig>): void {
    this.addStep({ draft: { ...this.draft(), ...changes } });
  }

  changeCompany(company: Company): void {
    this.addStep({ company });
  }

  /** Not a step of its own. But undo goes back to where something was changed. */
  show(tab: Tab): void {
    this.replace({ tab });
  }

  select(selected: CardName | undefined): void {
    this.replace({ selected });
  }

  async open(file: File): Promise<void> {
    try {
      const { config, problems } = read(await file.text());
      // Not with the name and the backend of the company before: its release would show the
      // numbers of somebody else.
      this.startFrom(config, NO_COMPANY, problems);
    } catch {
      this.replace({ problemsInFile: [`${file.name} is not a JSON file, so it was not opened`] });
    }
  }

  startOver(): void {
    this.startFrom(this.original, this.originalCompany);
  }

  markAsSaved(): void {
    this.saved.update((files) => [...files, this.file()]);
  }

  // The settings for the web server are only there with `npm start`: they are for nobody who
  // opens a website.
  async loadCompany(): Promise<void> {
    await this.release.load();
    const { name } = this.originalCompany;
    if (this.release.files().length > 0 || !name) return;
    const company = { name, server: await this.release.serverOf(name) };
    if (this.company() === this.originalCompany) this.replace({ company });
    this.originalCompany = company;
  }

  private addStep(changes: Partial<State>): void {
    const now = this.history.now();
    const next = { ...now, ...changes };
    // An arrow button can have nowhere to go. Undo would then seem to do nothing.
    if (JSON.stringify(next) === JSON.stringify(now)) return;
    this.history.add(next, changedText(filesOf(now), filesOf(next)));
  }

  private replace(changes: Partial<State>): void {
    this.history.replace({ ...this.history.now(), ...changes });
  }

  private startFrom(
    draft: AppConfig,
    company: Company,
    problemsInFile: readonly string[] = [],
  ): void {
    this.history.add({ draft, company, tab: this.tab(), problemsInFile });
    this.markAsSaved();
  }
}

function filesOf({ draft, company }: State): object {
  return { settings: toConfigFile(draft), company };
}

function toText(config: AppConfig): string {
  return JSON.stringify(toConfigFile(config), null, 2) + '\n';
}

function read(text: string): { config: AppConfig; problems: string[] } {
  const problems: string[] = [];
  const config = parseConfig(JSON.parse(text), (problem) => problems.push(problem));
  return { config, problems };
}
