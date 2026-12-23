import { provideHttpClient } from '@angular/common/http';
import {
  ApplicationConfig,
  inject,
  provideAppInitializer,
  provideBrowserGlobalErrorListeners,
} from '@angular/core';
import { AppConfigService } from './core/config/app-config.service';
import { DATA_SOURCE } from './core/data-access/data-source.token';
import { PollingDataSource } from './core/data-access/polling-data-source';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideHttpClient(),
    provideAppInitializer(() => inject(AppConfigService).load()),
    { provide: DATA_SOURCE, useClass: PollingDataSource },
  ],
};
