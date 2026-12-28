import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  model,
  output,
  signal,
} from '@angular/core';
import { serverOf } from '../../core/config/address';
import { AppConfig } from '../../core/config/app-config';
import { isBoardName } from '../../core/config/board-name';
import { TextFieldComponent } from '../controls/text-field.component';
import { saveFile } from '../save-file';
import { Company, ReleaseService } from './release.service';
import { parseServer, ServerSettings } from './server';

// Everything between the settings of a board and its website on a server.
@Component({
  selector: 'app-release-form',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TextFieldComponent],
  templateUrl: './release-form.component.html',
  styleUrls: ['../controls/controls.scss', './release-form.component.scss'],
})
export class ReleaseFormComponent {
  private readonly release = inject(ReleaseService);

  readonly company = model.required<Company>();
  /** The settings as a board reads them, and the file that they are in. */
  readonly config = input.required<AppConfig>();
  readonly file = input.required<string>();
  /** True while something in the settings has to be corrected first. */
  readonly blocked = input(false);
  /** The settings are in a file now. */
  readonly made = output();

  protected readonly isWebsite = computed(() => this.release.files().length > 0);
  protected readonly needsBackend = computed(() => !serverOf(this.config().apiBaseUrl));
  protected readonly isNamed = computed(() => isBoardName(this.company().name));
  protected readonly problems = computed(() => {
    const problems: string[] = [];
    const { name, server } = this.company();
    if (name && !this.isNamed()) problems.push('Use only letters, digits, - and _ in the name');
    // Without a field for it, nobody could correct the backend. It isn't used then either.
    const used = this.needsBackend() ? server : { ...server, backend: '' };
    parseServer(used, (problem) => problems.push(problem));
    return problems;
  });

  protected readonly isBusy = signal(false);
  protected readonly failure = signal('');
  /** What the last file was made of. Its advice goes away with the next change. */
  private readonly madeOf = signal('');
  private readonly madeFrom = computed(() => JSON.stringify([this.company(), this.file()]));
  protected readonly isMade = computed(() => this.madeOf() === this.madeFrom());

  protected change(changes: Partial<Company>): void {
    this.company.set({ ...this.company(), ...changes });
  }

  protected changeServer(changes: Partial<ServerSettings>): void {
    this.change({ server: { ...this.company().server, ...changes } });
  }

  async make(): Promise<void> {
    const madeFrom = this.madeFrom();
    this.isBusy.set(true);
    this.failure.set('');
    try {
      const { name, content } = await this.release.make(this.company(), this.config(), this.file());
      saveFile(name, content, 'application/zip');
      this.madeOf.set(madeFrom);
      this.made.emit();
    } catch (error) {
      this.failure.set((error as Error).message);
    } finally {
      this.isBusy.set(false);
    }
  }
}
