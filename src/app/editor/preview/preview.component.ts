import {
  afterEveryRender,
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  inject,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { BoardComponent } from '../../board/board.component';
import { AppConfigService } from '../../core/config/app-config.service';
import { cardsOn } from '../../core/config/board';
import { CardName } from '../../core/config/modules';

// The real board, made smaller. `inert` keeps the keyboard and screen readers out of
// it: it is a picture here. A click on a card picks it. Without a mouse, the layout
// does the same.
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
    <div class="frame" [class.frame--small]="small()">
      <app-board inert />
    </div>
    <p class="hint" role="status">
      @if (cutOff(); as cards) {
        Too much for this screen, so it is cut off: {{ cards }}
      }
    </p>
    <p class="hint too-narrow">Make this window wider to see the board as it is on the wall.</p>
  `,
  styleUrls: ['../controls.scss', './preview.component.scss'],
  host: { '(click)': 'pick($event)' },
})
export class PreviewComponent {
  private readonly config = inject(AppConfigService).config;
  private readonly board = viewChild.required<unknown, ElementRef<HTMLElement>>(BoardComponent, {
    read: ElementRef,
  });

  readonly picked = output<CardName>();
  protected readonly small = signal(false);
  /** The headings of the cards that have more in them than fits. */
  protected readonly cutOff = signal('');

  constructor() {
    afterEveryRender({ read: () => this.cutOff.set(this.findCutOff()) });
  }

  private findCutOff(): string {
    const panels = [...this.board().nativeElement.querySelectorAll('.panel')];
    return panels
      .filter((panel) => panel.scrollHeight > panel.clientHeight + 1)
      .map((panel) => panel.querySelector('h2')!.textContent!.trim())
      .join(', ');
  }

  // `inert` hides the cards from the mouse as well, so this has to look where they are.
  protected pick({ clientX: x, clientY: y }: MouseEvent): void {
    const cards = [...this.board().nativeElement.querySelectorAll('.column > .row > *')];
    const index = cards.findIndex((card) => {
      const { left, right, top, bottom } = card.getBoundingClientRect();
      return left <= x && x <= right && top <= y && y <= bottom;
    });
    if (index >= 0) this.picked.emit(cardsOn(this.config().board)[index]);
  }
}
