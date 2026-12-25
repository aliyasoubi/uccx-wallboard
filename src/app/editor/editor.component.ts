import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  signal,
} from '@angular/core';
import { AppConfig, parseConfig, toConfigFile } from '../core/config/app-config';
import { AppConfigService } from '../core/config/app-config.service';
import { Brand } from '../core/config/brand';
import { settingsOf } from '../core/config/card-settings';
import { CardName } from '../core/config/modules';
import { BoardStore } from '../core/state/board-store.service';
import { BrandFormComponent } from './brand-form/brand-form.component';
import { LayoutEditorComponent } from './layout/layout-editor.component';
import { CardFormComponent } from './card-form/card-form.component';
import { PreviewComponent } from './preview/preview.component';

// Makes a config.json, at #editor. It has no server part: it starts from the settings
// of the board it runs on, or from a file, and the result is a download. So it needs
// no login, and nothing here can change what is on a wall.
@Component({
  selector: 'app-editor',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [BrandFormComponent, CardFormComponent, LayoutEditorComponent, PreviewComponent],
  templateUrl: './editor.component.html',
  styleUrls: ['./controls.scss', './editor.component.scss'],
  host: { '(window:beforeunload)': 'warnAboutChanges($event)' },
})
export class EditorComponent {
  private readonly appConfig = inject(AppConfigService);
  private readonly original = this.appConfig.config();
  protected readonly data = inject(BoardStore).data;

  /** The file on the server that a download has to replace. */
  protected readonly path = this.appConfig.path;
  /** The same address without #editor. It keeps the name of the board. */
  protected readonly boardAddress = location.pathname + location.search;

  readonly draft = signal<AppConfig>(this.original);
  readonly selected = signal<CardName | undefined>(undefined);
  /** Mistakes in the file that was opened. The draft no longer has them. */
  readonly problemsInFile = signal<string[]>([]);

  /** What the download contains. */
  readonly file = computed(() => JSON.stringify(toConfigFile(this.draft()), null, 2) + '\n');
  private readonly savedFile = signal(this.file());
  readonly changed = computed(() => this.file() !== this.savedFile());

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

  protected change(changes: Partial<AppConfig>): void {
    this.draft.update((draft) => ({ ...draft, ...changes }));
  }

  protected toggleAttention(): void {
    this.change({ attention: !this.draft().attention });
  }

  protected setBrand(brand: Brand): void {
    this.change({ brand });
  }

  protected setText(key: 'title' | 'apiBaseUrl', { target }: Event): void {
    this.change({ [key]: (target as HTMLInputElement).value });
  }

  protected setSeconds({ target }: Event): void {
    this.change({ pollIntervalMs: (target as HTMLInputElement).valueAsNumber * 1000 });
  }

  async open(input: HTMLInputElement): Promise<void> {
    const chosen = input.files?.[0];
    if (chosen && this.mayDiscard()) {
      try {
        const { config, problems } = read(await chosen.text());
        this.startFrom(config, problems);
      } catch {
        this.problemsInFile.set([`${chosen.name} is not a JSON file, so it was not opened`]);
      }
    }
    input.value = ''; // so that the same file can be chosen again
  }

  startOver(): void {
    if (this.mayDiscard()) this.startFrom(this.original);
  }

  download(): void {
    const url = URL.createObjectURL(new Blob([this.file()], { type: 'application/json' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'config.json';
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
    this.savedFile.set(this.file());
  }

  warnAboutChanges(event: Event): void {
    if (this.changed()) event.preventDefault();
  }

  private startFrom(config: AppConfig, problems: string[] = []): void {
    this.draft.set(config);
    this.selected.set(undefined);
    this.problemsInFile.set(problems);
    this.savedFile.set(this.file());
  }

  private mayDiscard(): boolean {
    return !this.changed() || confirm('Discard your changes?');
  }
}

function read(text: string): { config: AppConfig; problems: string[] } {
  const problems: string[] = [];
  const config = parseConfig(JSON.parse(text), (problem) => problems.push(problem));
  return { config, problems };
}
