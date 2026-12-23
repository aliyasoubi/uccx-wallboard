import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { BoardComponent } from '../../board/board.component';

// The real board, made smaller. `inert` keeps the keyboard and screen readers out of
// it: it is a picture here.
@Component({
  selector: 'app-preview',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [BoardComponent],
  template: `
    <div class="sizes" role="group" aria-label="Screen size">
      <button type="button" [attr.aria-pressed]="!small()" (click)="small.set(false)">
        1920 × 1080
      </button>
      <button type="button" [attr.aria-pressed]="small()" (click)="small.set(true)">
        1366 × 768
      </button>
    </div>
    <div class="frame" [class.frame--small]="small()" inert>
      <app-board />
    </div>
    <p class="hint too-narrow">Make this window wider to see the board as it is on the wall.</p>
  `,
  styleUrls: ['../controls.scss', './preview.component.scss'],
})
export class PreviewComponent {
  protected readonly small = signal(false);
}
