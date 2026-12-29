import { computed, signal, WritableSignal } from '@angular/core';

/** A pause this long ends a step while someone is typing, in ms. */
export const TYPING_PAUSE_MS = 1000;

const NOT_TYPING = { where: '', until: 0 };

// Every state someone went through, for undo and redo. It keeps the states themselves and
// not what was done, so a new way to change something can always be undone. They must
// never be changed in place.
export class History<State> {
  private readonly steps: WritableSignal<{ states: readonly State[]; at: number }>;
  private typing = NOT_TYPING;

  readonly now = computed(() => this.steps().states[this.steps().at]);
  readonly canUndo = computed(() => this.steps().at > 0);
  readonly canRedo = computed(() => this.steps().at < this.steps().states.length - 1);

  constructor(start: State) {
    this.steps = signal({ states: [start], at: 0 });
  }

  /** The next step. With `typedIn`, letters that are typed in the same place without a
   * pause are one step, not one for each letter. */
  add(next: State, typedIn = ''): void {
    const { where, until } = this.typing;
    const goesOn = typedIn !== '' && typedIn === where && Date.now() < until;
    this.typing = { where: typedIn, until: Date.now() + TYPING_PAUSE_MS };
    if (goesOn) this.replace(next);
    else {
      this.steps.update(({ states, at }) => ({
        states: [...states.slice(0, at + 1), next],
        at: at + 1,
      }));
    }
  }

  /** For a change that is not worth a step, such as what is selected. */
  replace(next: State): void {
    this.steps.update(({ states, at }) => ({
      states: states.map((state, index) => (index === at ? next : state)),
      at,
    }));
  }

  undo(): void {
    if (this.canUndo()) this.go(-1);
  }

  redo(): void {
    if (this.canRedo()) this.go(1);
  }

  private go(by: -1 | 1): void {
    this.typing = NOT_TYPING;
    this.steps.update(({ states, at }) => ({ states, at: at + by }));
  }
}

/** Where two files differ, when that is in a single text: "modules.kpi.title". */
export function changedText(
  before: unknown,
  after: unknown,
  path: readonly string[] = [],
): string | undefined {
  if (!isBlock(before) && !isBlock(after)) {
    return isText(before) && isText(after) ? path.join('.') : undefined;
  }
  // What is as usual is left out of a file, so all of a block can be new or gone.
  const a = isBlock(before) ? before : {};
  const b = isBlock(after) ? after : {};
  const [key, ...others] = Object.keys({ ...a, ...b }).filter(
    (name) => JSON.stringify(a[name]) !== JSON.stringify(b[name]),
  );
  if (key === undefined || others.length > 0) return undefined;
  return changedText(a[key], b[key], [...path, key]);
}

function isBlock(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isText(value: unknown): boolean {
  return value === undefined || typeof value === 'string';
}
