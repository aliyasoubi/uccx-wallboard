import { computed, signal, WritableSignal } from '@angular/core';
import { AppConfig } from '../../app/core/config/app-config';
import { BoardData } from '../../app/core/resources/resources';
import { Released, SavedCompany, Settings } from '../admin-api';
import { changesBetween } from './changes';
import { changedText, History } from './history';
import { mistakeFrom } from './mistakes';
import { ServerSettings } from './server-settings';
import { CompanySettings, readFiles, toFiles } from './settings';

interface Step extends CompanySettings {
  /** The page on which it was changed, to show it when the change is undone. */
  address: string;
}

// The settings of one company while someone works on them, with every step on the way. Every
// change goes through change() or changeServer(), or undo misses it. Nothing is in a file
// before it is saved.
export class CompanyDraft {
  readonly name: string;
  private readonly saved: WritableSignal<SavedCompany>;
  private readonly history: History<Step>;

  constructor(
    saved: SavedCompany,
    /** The address of the page that is open. */
    private readonly here: () => string = () => '',
  ) {
    this.name = saved.name;
    this.saved = signal(saved);
    const { config, server } = readFiles(saved);
    this.history = new History({ config, server, address: '' });
  }

  readonly config = computed(() => this.history.now().config);
  readonly server = computed(() => this.history.now().server);
  readonly canUndo = computed(() => this.history.canUndo());
  readonly canRedo = computed(() => this.history.canRedo());

  /** The settings, ready to be saved. */
  readonly files = computed(() => toFiles(this.history.now()));
  /** What the last test of the connection brought, for the names in it. */
  readonly tested = signal<Partial<BoardData>>({});

  // Read back as a board would do it, so that every mistake is found, and by the same rules.
  readonly mistakes = computed(() => {
    const { modules } = this.config();
    return readFiles(this.files()).problems.map((problem) => mistakeFrom(problem, modules));
  });

  /** False when config.json is missing or no JSON. Saving would end what is in it. */
  readonly isReadable = computed(() => !!this.saved().config);
  /** Mistakes in the files, which are no longer in the draft. */
  readonly mistakesInFiles = computed(() => readFiles(this.saved()).problems);
  private readonly savedFiles = computed(() => toFiles(readFiles(this.saved())));
  readonly isChanged = computed(() => !isEqual(this.files(), this.savedFiles()));

  readonly released = computed((): Released | undefined => this.saved().released ?? undefined);
  /** What is different from the last release, also what isn't saved yet. */
  readonly notReleased = computed(() => {
    const released = this.released();
    if (!released) return [];
    return changesBetween(toFiles(readFiles(released)), this.files(), this.config().modules);
  });

  /** For the server, which refuses when the files are not the same any more. */
  readonly revision = computed(() => this.saved().revision);

  change(changes: Partial<AppConfig>): void {
    this.add({ config: { ...this.config(), ...changes } });
  }

  changeServer(changes: Partial<ServerSettings>): void {
    this.add({ server: { ...this.server(), ...changes } });
  }

  /** Both at once, as one step. */
  changeAll(settings: CompanySettings): void {
    this.add(settings);
  }

  /** Takes the last change back, and says on which page it was made. */
  undo(): string {
    const { address } = this.history.now();
    this.history.undo();
    return address;
  }

  redo(): string {
    this.history.redo();
    return this.history.now().address;
  }

  /** The draft is in these files now. */
  markAsSaved(saved: SavedCompany): void {
    this.saved.set(saved);
  }

  private add(changes: Partial<CompanySettings>): void {
    const now = this.history.now();
    const next = { ...now, ...changes, address: this.here() };
    const [before, after] = [toFiles(now), toFiles(next)];
    // An arrow button can have nowhere to go. Undo would then seem to do nothing. An empty
    // column is no change for the file, but someone wants to put a card in it.
    if (isEqual([now.config.board, before], [next.config.board, after])) return;
    this.history.add(next, changedText(before, after));
  }
}

function isEqual(a: Settings | unknown[], b: Settings | unknown[]): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}
