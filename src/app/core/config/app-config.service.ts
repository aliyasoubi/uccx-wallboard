import { HttpClient } from '@angular/common/http';
import { DestroyRef, inject, Injectable, signal } from '@angular/core';
import { firstValueFrom, timeout } from 'rxjs';
import { AppConfig, DEFAULT_CONFIG, parseConfig, whyUnusable } from './app-config';
import { BOARD_NAME, isBoardName } from './board-name';

export const CHECK_INTERVAL_MS = 60_000;
/** The board only starts after its settings, so a server that hangs may not hold it up. */
export const CONFIG_TIMEOUT_MS = 8000;

// Reads the settings of a board before it starts (see app.config.ts). They are a file
// on the server and not part of the build, so one website shows the boards of every
// company: the address says which file (board-name.ts).
@Injectable({ providedIn: 'root' })
export class AppConfigService {
  private readonly http = inject(HttpClient);
  private readonly destroyRef = inject(DestroyRef);
  private readonly boardName = inject(BOARD_NAME);
  private readonly _config = signal<AppConfig>(DEFAULT_CONFIG);
  private lastFile = '';
  private loading?: Promise<void>;

  readonly config = this._config.asReadonly();

  readonly path = this.boardName
    ? `assets/boards/${this.boardName}/config.json`
    : 'assets/config.json';

  // One request at a time. Of two, the older one could arrive last and bring back settings
  // that are no longer true.
  load(): Promise<void> {
    this.loading ??= this.read().finally(() => (this.loading = undefined));
    return this.loading;
  }

  private async read(): Promise<void> {
    try {
      if (this.boardName && !isBoardName(this.boardName)) {
        throw new Error('A board has only letters, digits, - and _ in its name');
      }
      // no-cache: the browser asks the server whether its copy is still the latest.
      // Otherwise it may go on using an old one for days.
      const file = await firstValueFrom(
        this.http.get(this.path, { cache: 'no-cache' }).pipe(timeout(CONFIG_TIMEOUT_MS)),
      );
      const content = JSON.stringify(file);
      if (content === this.lastFile) return;
      const problem = whyUnusable(file);
      if (problem) throw new Error(problem);
      this.lastFile = content;
      this._config.set(parseConfig(file, (problem) => console.warn(`[${this.path}] ${problem}`)));
    } catch (error) {
      console.error(`[${this.path}] Could not be used, so the settings stay as they are`, error);
      // Never the default board under a name that is misspelled in the address, or whose
      // file is broken: its numbers would be taken for those of the company.
      if (this.boardName && !this.lastFile) {
        const title = `The board "${this.boardName}" could not be loaded`;
        this._config.set({ ...DEFAULT_CONFIG, title, attention: false, board: { columns: [] } });
      }
    }
  }

  // Reads the file again every minute, so a change reaches every screen by itself. The
  // page is not reloaded: while a server is being updated, that could end in an error
  // page that no one is there to refresh.
  keepUpToDate(): void {
    const timerId = setInterval(() => this.load(), CHECK_INTERVAL_MS);
    this.destroyRef.onDestroy(() => clearInterval(timerId));
  }

  /** Shows other settings on the board of this page, for the board editor. The data
   * keeps coming from where it does now: the new address may not work from here. */
  preview(config: AppConfig): void {
    this._config.update(
      ({ apiBaseUrl, paths, pollIntervalMs, requestTimeoutMs, missedPollsBeforeStale }) => ({
        ...config,
        ...{ apiBaseUrl, paths, pollIntervalMs, requestTimeoutMs, missedPollsBeforeStale },
      }),
    );
  }
}
