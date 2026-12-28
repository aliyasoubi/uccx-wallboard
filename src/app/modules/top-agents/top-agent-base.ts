import { computed, Directive, effect, inject, input, signal } from '@angular/core';
import { Faces } from '../../core/config/brand';
import { Agent } from '../../core/models';
import { BOARD_MEMORY } from '../../core/memory/board-memory';
import { TopAgent, TopAgentTracker } from './top-agent-tracker';

// What Top Inbound Agent and Top Outbound Agent have in common: each remembers the
// best agent of the day for its own direction.
//
// @Directive() is needed. Without it Angular doesn't know the inputs of a base class,
// and the build fails with "Can't bind to 'agents'".
@Directive()
export abstract class TopAgentBase {
  protected abstract readonly storageKey: string;
  abstract readonly icon: string;
  protected abstract callsOf(agent: Agent): number;

  readonly label = input.required<string>();
  readonly agents = input<Agent[]>([]);
  readonly faces = input<Faces>('animals');

  // Written by the effect, and not a computed() that asks the tracker: a computed()
  // may not change anything, and one that reads `tracker?.top` before there is a
  // tracker depends on no signal, so it would never run again.
  private readonly _top = signal<TopAgent | null>(null);
  readonly top = this._top.asReadonly();
  protected readonly leaders = computed(() => [this.top() ?? []].flat());

  private readonly keyFor = inject(BOARD_MEMORY);
  private tracker?: TopAgentTracker;
  private trackerKey?: string;

  constructor() {
    effect(() => {
      // Not in the constructor, where a subclass's storageKey is not set yet.
      const key = this.keyFor(this.storageKey);
      // Another key means that the numbers come from somewhere else. The best agent of
      // another team is no record to beat here.
      if (!this.tracker || key !== this.trackerKey) {
        this.tracker = new TopAgentTracker(key);
        this.trackerKey = key;
      }
      const calls = this.agents().map((agent) => ({
        id: agent.id,
        name: agent.name,
        value: this.callsOf(agent),
      }));
      this._top.set(this.tracker.evaluate(calls));
    });
  }
}
