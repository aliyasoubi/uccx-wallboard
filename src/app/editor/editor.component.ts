import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  signal,
} from '@angular/core';
import {
  AppConfig,
  MAX_POLL_INTERVAL_MS,
  MIN_POLL_INTERVAL_MS,
  parseConfig,
  toConfigFile,
} from '../core/config/app-config';
import { AppConfigService } from '../core/config/app-config.service';
import { settingsOf } from '../core/config/card-settings';
import { CardName } from '../core/config/modules';
import { BoardStore } from '../core/state/board-store.service';
import { BrandFormComponent } from './brand-form/brand-form.component';
import { changedText, History } from './history';
import { LayoutEditorComponent } from './layout/layout-editor.component';
import { CardFormComponent } from './card-form/card-form.component';
import { PreviewComponent } from './preview/preview.component';
import { TemplatePickerComponent } from './templates/template-picker.component';

/** All that undo brings back. */
interface State {
  draft: AppConfig;
  selected?: CardName;
  /** Mistakes in the file that was opened. The draft no longer has them. */
  problemsInFile: readonly string[];
}

// Makes a config.json, at #editor. It has no server part: it starts from the settings
// of the board it runs on, or from a file, and the result is a download. So it needs
// no login, and nothing here can change what is on a wall.
@Component({
  selector: 'app-editor',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    BrandFormComponent,
    CardFormComponent,
    LayoutEditorComponent,
    PreviewComponent,
    TemplatePickerComponent,
  ],
  templateUrl: './editor.component.html',
  styleUrls: ['./controls.scss', './editor.component.scss'],
  host: {
    '(window:beforeunload)': 'warnAboutChanges($event)',
    '(window:keydown)': 'useShortcut($event)',
    '(input)': 'unfinished = $event.target',
    '(change)': 'unfinished = null',
    '(focusout)': 'unfinished = null',
  },
})
export class EditorComponent {
  private readonly appConfig = inject(AppConfigService);
  protected readonly original = this.appConfig.config();
  protected readonly data = inject(BoardStore).data;

  /** The file on the server that a download has to replace. */
  protected readonly path = this.appConfig.path;
  /** The same address without #editor. It keeps the name of the board. */
  protected readonly boardAddress = location.pathname + location.search;

  protected readonly history = new History<State>({ draft: this.original, problemsInFile: [] });
  readonly draft = computed(() => this.history.now().draft);
  readonly selected = computed(() => this.history.now().selected);
  protected readonly problemsInFile = computed(() => this.history.now().problemsInFile);

  protected readonly seconds = {
    min: MIN_POLL_INTERVAL_MS / 1000,
    max: Math.floor(MAX_POLL_INTERVAL_MS / 1000),
  };

  /** The field that someone is typing in. */
  protected unfinished: EventTarget | null = null;

  /** What the download contains. */
  readonly file = computed(() => toText(this.draft()));
  /** Every file that exists: the one of the board, and those opened or downloaded here. */
  private readonly saved = signal<readonly string[]>([this.file()]);
  readonly changed = computed(() => !this.saved().includes(this.file()));

  // Read back the way a board reads it, so the preview shows, and the list of
  // problems names, exactly what would happen on the wall.
  private readonly onTheWall = computed(() => read(this.file()));
  readonly problems = computed(() => this.onTheWall().problems);

  protected readonly selectedTitle = computed(() => {
    const name = this.selected();
    return name && settingsOf(this.draft().modules, name).title;
  });

  constructor() {
    document.title = 'Board editor';
    effect(() => this.appConfig.preview(this.onTheWall().config));
  }

  change(changes: Partial<AppConfig>): void {
    const now = this.history.now();
    const draft = { ...now.draft, ...changes };
    // An arrow button can have nowhere to go. Undo would then seem to do nothing.
    if (JSON.stringify(draft) === JSON.stringify(now.draft)) return;
    const typedIn = changedText(toConfigFile(now.draft), toConfigFile(draft));
    this.history.add({ ...now, draft }, typedIn);
  }

  protected select(selected: CardName | undefined): void {
    this.history.replace({ ...this.history.now(), selected });
  }

  protected toggleAttention(): void {
    this.change({ attention: !this.draft().attention });
  }

  protected setText(key: 'title' | 'apiBaseUrl', { target }: Event): void {
    this.change({ [key]: (target as HTMLInputElement).value });
  }

  protected setSeconds({ target }: Event): void {
    const seconds = (target as HTMLInputElement).valueAsNumber;
    this.change({ pollIntervalMs: Math.round(seconds * 1000) });
  }

  async open(input: HTMLInputElement): Promise<void> {
    const chosen = input.files?.[0];
    if (chosen) {
      try {
        const { config, problems } = read(await chosen.text());
        this.startFrom(config, problems);
      } catch {
        const problemsInFile = [`${chosen.name} is not a JSON file, so it was not opened`];
        this.history.replace({ ...this.history.now(), problemsInFile });
      }
    }
    input.value = ''; // so that the same file can be chosen again
  }

  protected startOver(): void {
    this.startFrom(this.original);
  }

  download(): void {
    const url = URL.createObjectURL(new Blob([this.file()], { type: 'application/json' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'config.json';
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
    this.markAsSaved();
  }

  warnAboutChanges(event: Event): void {
    if (this.changed()) event.preventDefault();
  }

  /** Undo and redo with the keyboard, as everywhere else. */
  protected useShortcut(event: KeyboardEvent): void {
    if (event.altKey || !(event.ctrlKey || event.metaKey)) return;
    const letter = letterOf(event);
    const undoes = letter === 'z' && !event.shiftKey;
    const redoes = (letter === 'z' && event.shiftKey) || (letter === 'y' && event.ctrlKey);
    if (!undoes && !redoes) return;
    // A number only counts when it is finished. Until then the browser undoes the typing.
    const field = event.target as HTMLInputElement;
    if (field === this.unfinished && field.type === 'number') return;

    event.preventDefault();
    if (undoes) this.history.undo();
    else this.history.redo();
  }

  private startFrom(draft: AppConfig, problemsInFile: readonly string[] = []): void {
    this.history.add({ draft, problemsInFile });
    this.markAsSaved();
  }

  private markAsSaved(): void {
    this.saved.update((files) => [...files, this.file()]);
  }
}

function toText(config: AppConfig): string {
  return JSON.stringify(toConfigFile(config), null, 2) + '\n';
}

// With a keyboard set to Persian, for example, `key` is no Latin letter. Then the place of
// the key says which one it is. Not always: on a German one, Y and Z have changed places.
function letterOf({ key, code }: KeyboardEvent): string {
  return (/^[a-z]$/i.test(key) ? key : code.replace('Key', '')).toLowerCase();
}

function read(text: string): { config: AppConfig; problems: string[] } {
  const problems: string[] = [];
  const config = parseConfig(JSON.parse(text), (problem) => problems.push(problem));
  return { config, problems };
}
