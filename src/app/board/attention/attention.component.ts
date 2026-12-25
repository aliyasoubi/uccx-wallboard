import { DatePipe } from '@angular/common';
import {
  afterRenderEffect,
  ChangeDetectionStrategy,
  Component,
  computed,
  ElementRef,
  input,
  signal,
  viewChild,
} from '@angular/core';
import { Card } from '../../core/config/card';
import { ConnectionState } from '../../core/data-access/data-source.token';
import { Attention, Flag } from '../../core/metrics/attention';
import { Severity } from '../../core/models';
import { elementSize } from '../../shared/element-size';
import { GlideDirective } from '../../shared/motion/glide.directive';
import { PulseDirective } from '../../shared/motion/pulse.directive';
import { SEVERITY_VISUALS } from '../../shared/severity-visuals';

/** More than these are only counted. What is wrong now gets the room first. */
const MOST = { now: 6, today: 3, todayBesideNow: 2, titles: 2 };

// The band under the header: what needs attention, in the largest type on the board. Its
// light is the state of the call center right now, to be seen before anything can be
// read. What went wrong earlier today is listed, but doesn't light it: the share of
// abandoned calls stays bad all day after a bad morning, and a light that is always on
// says nothing.
@Component({
  selector: 'app-attention',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DatePipe, GlideDirective, PulseDirective],
  templateUrl: './attention.component.html',
  styleUrl: './attention.component.scss',
})
export class AttentionComponent {
  readonly attention = input.required<Attention>();
  readonly connection = input.required<ConnectionState>();
  readonly lastUpdated = input<Date | null>(null);
  /** The cards whose numbers are old, although the others are up to date. */
  readonly outdated = input<readonly Card[]>([]);

  protected readonly offline = computed(() => this.connection() === 'error');
  readonly tone = computed((): Severity => {
    if (this.offline()) return 'critical';
    // The worst comes first.
    const worst = this.attention().now[0]?.measure.severity ?? 'normal';
    return worst === 'normal' && this.outdated().length > 0 ? 'warning' : worst;
  });

  protected readonly now = computed(() => this.attention().now.slice(0, MOST.now));
  protected readonly today = computed(() => {
    const { now, today } = this.attention();
    return today.slice(0, now.length > 0 ? MOST.todayBesideNow : MOST.today);
  });
  protected readonly order = computed(() => this.now().map(keyOf).join('\n'));

  // The ones that don't fit are on a second line, which is hidden.
  private readonly list = viewChild<ElementRef<HTMLElement>>('list');
  private readonly size = elementSize(this.list);
  private readonly cutOff = signal(0);
  readonly more = computed(() => this.attention().now.length - this.now().length + this.cutOff());
  protected readonly moreToday = computed(
    () => this.attention().today.length - this.today().length,
  );

  protected readonly outdatedTitles = computed(() => {
    const titles = this.outdated().map((card) => card.settings.title);
    const rest = titles.length - MOST.titles;
    return titles.slice(0, MOST.titles).join(', ') + (rest > 0 ? ` and ${rest} more` : '');
  });

  /** For screen readers. Changes with what is wrong, and not with every second. */
  readonly announcement = computed(() => {
    if (this.offline()) return 'Connection lost';
    if (this.connection() === 'connecting') return '';
    const flags = this.now().map(({ place, measure }) => `${place}, ${measure.label}`);
    return flags.length > 0 ? `Needs attention: ${flags.join('; ')}` : 'Nothing needs attention';
  });

  constructor() {
    afterRenderEffect({
      read: () => {
        this.now();
        this.size();
        const list = this.list()?.nativeElement;
        const flags = Array.from(list?.children ?? []) as HTMLElement[];
        this.cutOff.set(flags.filter((flag) => flag.offsetTop >= list!.clientHeight).length);
      },
    });
  }

  protected readonly keyOf = keyOf;
  protected lookOf({ measure }: Flag) {
    return SEVERITY_VISUALS[measure.severity];
  }
}

function keyOf({ place, measure }: Flag): string {
  return `${place}\t${measure.field}`;
}
