import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { BoardComponent } from './board/board.component';
import { AppConfigService } from './core/config/app-config.service';

@Component({
  selector: 'app-root',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [BoardComponent],
  template: '<app-board />',
})
export class AppComponent {
  constructor() {
    inject(Title).setTitle(inject(AppConfigService).config().title);
  }
}
