import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  effect,
  ElementRef,
  inject,
  input,
  signal,
  viewChild,
} from '@angular/core';
import { cardsOn } from '../../../app/core/config/board';
import { elementSize } from '../../../app/shared/element-size';
import { AdminApi } from '../../admin-api';
import { CompanyDraft } from '../../companies/company-draft';
import { Option, ToggleGroupComponent } from '../../controls/toggle-group.component';
import { addressOf, Navigation } from '../../navigation';

const SCREENS: Record<string, { width: number; height: number }> = {
  large: { width: 1920, height: 1080 },
  small: { width: 1366, height: 768 },
};
/** How often to look whether something is cut off. The numbers on the board change, too. */
const LOOK_INTERVAL_MS = 1000;

// The wallboard itself, with the settings as they are here and with sample numbers. It is a
// page of its own in a frame, as large as a real screen and only drawn smaller, so everything
// is where it will be on the wall. A click on a card opens its settings.
@Component({
  selector: 'app-preview-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ToggleGroupComponent],
  template: `
    <div class="line">
      <app-toggle-group label="Screen size" [options]="screens" [(value)]="screen" />
      <app-toggle-group label="Size of the call center" [options]="samples" [(value)]="sample" />
      <a class="button" [href]="address()" target="_blank">Open full size</a>
      <span class="problem" role="status">{{ failure() || cutOffText() }}</span>
      <span class="hint">Click a card for its settings.</span>
    </div>
    <!-- inert: it is a picture here, and the keyboard should not get lost in it. -->
    <div class="place" #place>
      <iframe
        #frame
        inert
        title="Preview of the board"
        [style.width.px]="size().width"
        [style.height.px]="size().height"
        [style.transform]="'scale(' + scale() + ')'"
      ></iframe>
    </div>
  `,
  styleUrl: './preview.component.scss',
  host: { '(click)': 'pick($event)' },
})
export class PreviewComponent {
  private readonly api = inject(AdminApi);
  private readonly navigation = inject(Navigation);
  private readonly frame = viewChild.required<ElementRef<HTMLIFrameElement>>('frame');
  private readonly place = viewChild.required<ElementRef<HTMLElement>>('place');
  readonly company = input.required<CompanyDraft>();

  protected readonly screens: Option<string>[] = Object.entries(SCREENS).map(
    ([value, { width, height }]) => ({ value, label: `${width} × ${height}` }),
  );
  protected readonly screen = signal('large');
  protected readonly size = computed(() => SCREENS[this.screen()]);
  protected readonly samples: Option<string>[] = [
    { value: '', label: 'Small call center' },
    { value: 'large', label: 'Large call center' },
  ];
  protected readonly sample = signal('');

  protected readonly address = computed(() => {
    const sample = this.sample() && `&sample=${this.sample()}`;
    return `preview/?board=${this.company().name}${sample}`;
  });
  private readonly room = elementSize(this.place);
  protected readonly scale = computed(() => {
    const rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
    const [room, size] = [this.room(), this.size()];
    return Math.min(1, (room.width * rem) / size.width, (room.height * rem) / size.height);
  });

  protected readonly failure = signal('');
  /** The headings of the cards that have more in them than fits. */
  protected readonly cutOff = signal('');
  protected readonly cutOffText = computed(
    () => this.cutOff() && `Cut off on this screen: ${this.cutOff()}`,
  );

  constructor() {
    effect(() => void this.show(this.company().files().config, this.address()));
    const timer = setInterval(() => this.cutOff.set(this.findCutOff()), LOOK_INTERVAL_MS);
    inject(DestroyRef).onDestroy(() => clearInterval(timer));
  }

  private async show(config: object, address: string): Promise<void> {
    try {
      await this.api.preview(this.company().name, config);
      this.failure.set('');
      // Not its src, which would add a step to the browser's back button every time.
      this.frame().nativeElement.contentWindow?.location.replace(address);
    } catch (error) {
      this.failure.set((error as Error).message);
    }
  }

  private find(selector: string): HTMLElement[] {
    const board = this.frame().nativeElement.contentDocument;
    return [...(board?.querySelectorAll<HTMLElement>(selector) ?? [])];
  }

  private findCutOff(): string {
    return this.find('.panel')
      .filter((panel) => panel.scrollHeight > panel.clientHeight + 1)
      .map((panel) => panel.querySelector('h2')?.textContent?.trim())
      .join(', ');
  }

  // `inert` hides the cards from the mouse as well, so this has to look where they are.
  protected pick({ clientX, clientY }: MouseEvent): void {
    const { left, top } = this.frame().nativeElement.getBoundingClientRect();
    const [x, y] = [(clientX - left) / this.scale(), (clientY - top) / this.scale()];
    const index = this.find('.column > .row > *').findIndex((card) => {
      const place = card.getBoundingClientRect();
      return place.left <= x && x <= place.right && place.top <= y && y <= place.bottom;
    });
    const { name: company, config } = this.company();
    const card = cardsOn(config().board)[index];
    if (card) this.navigation.go(addressOf({ company, page: 'cards', card }));
  }
}
