import { effect } from '@angular/core';
import { createApplication } from '@angular/platform-browser';
import { appConfig } from './app/app.config';
import { BoardComponent } from './app/board/board.component';
import { AppConfigService } from './app/core/config/app-config.service';
import { DATA_SOURCE } from './app/core/data-access/data-source.token';
import { PollingDataSource } from './app/core/data-access/polling-data-source';
import { environment } from './environments/environment';

// Two pages: the board, and the board editor at #editor. The editor and the sample data
// are files of their own that a wall display never downloads.
async function start(): Promise<void> {
  const app = await createApplication({
    // Resolves once the settings are read.
    providers: [...appConfig.providers, { provide: DATA_SOURCE, useClass: await dataSource() }],
  });

  if (location.hash === '#editor') {
    const { EditorComponent } = await import('./app/editor/editor.component');
    app.bootstrap(EditorComponent, 'app-root');
    return;
  }

  const settings = app.injector.get(AppConfigService);
  effect(() => void (document.title = settings.config().title), { injector: app.injector });
  app.bootstrap(BoardComponent, 'app-root');
  // Not in the editor, where it would replace the settings that someone is working on.
  settings.keepUpToDate();
}

async function dataSource() {
  const wantsSample = new URLSearchParams(location.search).has('sample');
  if (!environment.useMockFixtures && !wantsSample) return PollingDataSource;
  return (await import('./app/core/data-access/sample/sample-data-source')).SampleDataSource;
}

addEventListener('hashchange', () => location.reload());
start().catch((error) => console.error(error));
