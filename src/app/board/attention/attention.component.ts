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
import { worstMissing } from '../../core/policies/freshness.policy';
import { elementSize } from '../../shared/element-size';
import { GlideDirective } from '../../shared/motion/glide.directive';
import { PulseDirective } from '../../shared/motion/pulse.directive';
import { SEVERITY_VISUALS } from '../../shared/severity-visuals';

/** What the band says while no number needs attention. */
interface Message {
  text: string;
  icon: string;
  tone: Tone;
}

/** 'unknown' when a part of the numbers isn't there yet. No light then: a calm one would
 * say that all is well. */
type Tone = Severity | 'unknown';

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
  /** The cards with numbers that never arrived. */
  readonly missing = input<readonly Card[]>([]);

  protected readonly offline = computed(() => this.connection() === 'error');
  readonly tone = computed((): Tone => {
    if (this.offline()) return 'critical';
    // The worst comes first.
    return this.attention().now[0]?.measure.severity ?? this.message().tone;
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

  // "Nothing needs attention" is a claim about every card, so all of them have to have their
  // numbers first.
  protected readonly message = computed((): Message => {
    if (this.outdated().length > 0) {
      const text = `Old numbers: ${titlesOf(this.outdated())}`;
      return { text, icon: 'ti-clock-exclamation', tone: 'warning' };
    }
    if (this.missing().length > 0) {
      const text = `No numbers yet: ${titlesOf(this.missing())}`;
      const failed = worstMissing(this.missing().map((card) => card.status)) === 'failed';
      return { text, icon: 'ti-hourglass', tone: failed ? 'warning' : 'unknown' };
    }
    return { text: 'Nothing needs attention right now', icon: 'ti-circle-check', tone: 'normal' };
  });

  /** For screen readers, the same as what shows. Changes with what is wrong, and not with
   * every second. */
  readonly announcement = computed(() => {
    if (this.offline()) return 'Connection lost';
    if (!this.lastUpdated()) return '';
    const flags = this.now().map(({ place, measure }) => `${place}, ${measure.label}`);
    return flags.length > 0 ? `Needs attention: ${flags.join('; ')}` : this.message().text;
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

function titlesOf(cards: readonly Card[]): string {
  const titles = cards.map((card) => card.settings.title);
  const rest = titles.length - MOST.titles;
  return titles.slice(0, MOST.titles).join(', ') + (rest > 0 ? ` and ${rest} more` : '');
}

function keyOf({ place, measure }: Flag): string {
  return `${place}\t${measure.field}`;
}
