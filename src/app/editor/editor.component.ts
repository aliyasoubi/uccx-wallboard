import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  signal,
} from '@angular/core';
import { AppConfigService } from '../core/config/app-config.service';
import { settingsOf } from '../core/config/card-settings';
import { BoardStore } from '../core/state/board-store.service';
import { APP_VERSION } from '../core/version';
import { BrandFormComponent } from './brand-form/brand-form.component';
import { CardFormComponent } from './card-form/card-form.component';
import { ProblemListComponent } from './controls/problem-list.component';
import { ToggleGroupComponent } from './controls/toggle-group.component';
import { EditorStore, TABS } from './editor-store';
import { LayoutEditorComponent } from './layout/layout-editor.component';
import { PreviewComponent } from './preview/preview.component';
import { ReleaseFormComponent } from './release/release-form.component';
import { saveFile } from './save-file';
import { SettingsFormComponent } from './settings-form/settings-form.component';
import { TemplatePickerComponent } from './templates/template-picker.component';
import { UndoShortcutsDirective } from './undo-shortcuts.directive';

// Makes the settings of a board, and its release, at #editor. It has no server part: it
// starts from the settings of the board it runs on, or from a file, and the result is a
// download. So it needs no login, and nothing here can change what is on a wall.
@Component({
  selector: 'app-editor',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    BrandFormComponent,
    CardFormComponent,
    LayoutEditorComponent,
    PreviewComponent,
    ProblemListComponent,
    ReleaseFormComponent,
    SettingsFormComponent,
    TemplatePickerComponent,
    ToggleGroupComponent,
    UndoShortcutsDirective,
  ],
  providers: [EditorStore],
  templateUrl: './editor.component.html',
  styleUrls: ['./controls/controls.scss', './editor.component.scss'],
  host: { '(window:beforeunload)': 'warnAboutChanges($event)' },
})
export class EditorComponent {
  private readonly appConfig = inject(AppConfigService);
  protected readonly store = inject(EditorStore);
  protected readonly data = inject(BoardStore).data;

  /** Here and not on the board, where it would mean nothing to those who watch it. */
  protected readonly version = APP_VERSION;
  /** The file on the server that a download has to replace. */
  protected readonly path = this.appConfig.path;
  /** The same address without #editor. It keeps the name of the board. */
  protected readonly boardAddress = location.pathname + location.search;
  protected readonly tabs = TABS;

  /** What was downloaded last. */
  protected readonly downloaded = signal('');
  protected readonly selectedTitle = computed(() => {
    const name = this.store.selected();
    return name && settingsOf(this.store.draft().modules, name).title;
  });

  constructor() {
    document.title = 'Board editor';
    effect(() => this.appConfig.preview(this.store.config()));
    void this.store.loadCompany();
  }

  async openFile(input: HTMLInputElement): Promise<void> {
    const file = input.files?.[0];
    if (file) await this.store.open(file);
    input.value = ''; // so that the same file can be chosen again
  }

  download(): void {
    saveFile('config.json', this.store.file(), 'application/json');
    this.downloaded.set(this.store.file());
    this.store.markAsSaved();
  }

  warnAboutChanges(event: Event): void {
    if (this.store.changed()) event.preventDefault();
  }
}
