import { Type } from '@angular/core';
import { createApplication } from '@angular/platform-browser';
import { appConfig } from './app/app.config';
import { BoardComponent } from './app/board/board.component';
import { AppConfigService } from './app/core/config/app-config.service';

// Two pages: the board, and the board editor at #editor. The editor is a file of
// its own that a wall display never downloads.
async function start(): Promise<void> {
  const app = await createApplication(appConfig); // resolves once config.json is read
  document.title = app.injector.get(AppConfigService).config().title;

  const page: Type<unknown> =
    location.hash === '#editor'
      ? (await import('./app/editor/editor.component')).EditorComponent
      : BoardComponent;
  app.bootstrap(page, 'app-root');
}

addEventListener('hashchange', () => location.reload());
start().catch((error) => console.error(error));
