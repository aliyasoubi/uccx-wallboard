import { HttpClient } from '@angular/common/http';
import { inject, Injectable, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { AppConfig, DEFAULT_CONFIG, parseConfig } from './app-config';

// Reads assets/config.json before the board starts (see app.config.ts). It is a
// file on the server and not part of the build, so one build serves every company
// and a change needs only an edit and a refresh.
@Injectable({ providedIn: 'root' })
export class AppConfigService {
  private readonly http = inject(HttpClient);
  private readonly _config = signal<AppConfig>(DEFAULT_CONFIG);

  readonly config = this._config.asReadonly();

  async load(): Promise<void> {
    try {
      const file = await firstValueFrom(this.http.get('assets/config.json'));
      this._config.set(parseConfig(file, (problem) => console.warn(`[config.json] ${problem}`)));
    } catch (error) {
      console.error('[config.json] Could not be loaded, so the default settings are used', error);
    }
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
