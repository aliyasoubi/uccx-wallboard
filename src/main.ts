import { effect } from '@angular/core';
import { createApplication } from '@angular/platform-browser';
import { appConfig } from './app/app.config';
import { BoardComponent } from './app/board/board.component';
import { AppConfigService } from './app/core/config/app-config.service';

// Two pages: the board, and the board editor at #editor. The editor is a file of
// its own that a wall display never downloads.
async function start(): Promise<void> {
  const app = await createApplication(appConfig); // resolves once the settings are read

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

addEventListener('hashchange', () => location.reload());
start().catch((error) => console.error(error));
