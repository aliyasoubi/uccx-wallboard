import { HttpClient } from '@angular/common/http';
import { DestroyRef, inject, Injectable, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { AppConfig, DEFAULT_CONFIG, parseConfig } from './app-config';
import { BOARD_NAME } from './board-name';

export const CHECK_INTERVAL_MS = 60_000;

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

  readonly config = this._config.asReadonly();

  readonly path = this.boardName
    ? `assets/boards/${this.boardName}/config.json`
    : 'assets/config.json';

  async load(): Promise<void> {
    try {
      // no-cache: the browser asks the server whether its copy is still the latest.
      // Otherwise it may go on using an old one for days.
      const file = await firstValueFrom(this.http.get(this.path, { cache: 'no-cache' }));
      const content = JSON.stringify(file);
      if (content === this.lastFile) return;
      this.lastFile = content;
      this._config.set(parseConfig(file, (problem) => console.warn(`[${this.path}] ${problem}`)));
    } catch (error) {
      console.error(`[${this.path}] Could not be loaded, so the settings stay as they are`, error);
      // Never the default board under a name that is misspelled in the address: its
      // numbers would be taken for those of the company.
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
    this._config.update(({ apiBaseUrl, pollIntervalMs }) => ({
      ...config,
      apiBaseUrl,
      pollIntervalMs,
    }));
  }
}
