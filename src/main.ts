import { effect } from '@angular/core';
import { createApplication } from '@angular/platform-browser';
import { appConfig } from './app/app.config';
import { BoardComponent } from './app/board/board.component';
import { AppConfigService } from './app/core/config/app-config.service';
import { DATA_SOURCE } from './app/core/data-access/data-source.token';
import { PollingDataSource } from './app/core/data-access/polling-data-source';
import { environment } from './environments/environment';

// The wallboard, and all that a company gets. The admin that makes it is an app of its own,
// in src/admin/, and nothing here may know about it.
async function start(): Promise<void> {
  const app = await createApplication({
    // Resolves once the settings are read.
    providers: [...appConfig.providers, { provide: DATA_SOURCE, useClass: await dataSource() }],
  });
  const settings = app.injector.get(AppConfigService);
  effect(() => void (document.title = settings.config().title), { injector: app.injector });
  app.bootstrap(BoardComponent, 'app-root');
  settings.keepUpToDate();
}

async function dataSource() {
  const { useMockFixtures, loadSample } = environment;
  return (useMockFixtures && (await loadSample?.())) || PollingDataSource;
}

start().catch((error) => console.error(error));
