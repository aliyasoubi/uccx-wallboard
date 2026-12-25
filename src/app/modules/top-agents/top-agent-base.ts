import { Directive, effect, inject, input, signal } from '@angular/core';
import { BOARD_NAME } from '../../core/config/board-name';
import { Agent } from '../../core/models';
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
  abstract readonly colorVar: string;
  protected abstract callsOf(agent: Agent): number;

  readonly label = input.required<string>();
  readonly agents = input<Agent[]>([]);

  // Written by the effect, and not a computed() that asks the tracker: a computed()
  // may not change anything, and one that reads `tracker?.top` before there is a
  // tracker depends on no signal, so it would never run again.
  private readonly _top = signal<TopAgent | null>(null);
  readonly top = this._top.asReadonly();

  private readonly boardName = inject(BOARD_NAME);
  private tracker?: TopAgentTracker;

  constructor() {
    effect(() => {
      // Not in the constructor, where a subclass's storageKey is not set yet.
      this.tracker ??= new TopAgentTracker(this.keyOfThisBoard());
      const calls = this.agents().map((agent) => ({
        id: agent.id,
        name: agent.name,
        value: this.callsOf(agent),
      }));
      this._top.set(this.tracker.evaluate(calls));
    });
  }

  // The browser keeps one storage for the whole website, and the best agent of one
  // company must not show up on the board of another.
  private keyOfThisBoard(): string {
    return this.boardName ? `${this.storageKey}:${this.boardName}` : this.storageKey;
  }
}
