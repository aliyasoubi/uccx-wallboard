import { inject, InjectionToken } from '@angular/core';
import { BOARD_NAME } from '../config/board-name';
import { DATA_SOURCE } from '../data-access/data-source.token';

// What a board remembers in the browser, such as the best agent of the day, so that a
// refresh doesn't lose it. This gives the key to keep it under.
//
// Each board has keys of its own: all boards of a website share one storage, and an agent
// of one company must not show up on the board of another. Sample numbers have no key and
// are never kept, or a made-up name could show up on a real board later.
export const BOARD_MEMORY = new InjectionToken<(name: string) => string | undefined>(
  'BOARD_MEMORY',
  {
    providedIn: 'root',
    factory: () => {
      const boardName = inject(BOARD_NAME);
      const isSample = inject(DATA_SOURCE, { optional: true })?.isSample ?? false;
      return (name) => {
        if (isSample) return undefined;
        return boardName ? `${name}:${boardName}` : name;
      };
    },
  },
);

/** Without a key, or without storage (private browsing, no space), it is only forgotten at
 * the next refresh. */
export function remember(key: string | undefined, value: unknown): void {
  if (!key) return;
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Nothing to do.
  }
}

/** Undefined when there is nothing, or nothing that can be read. Anyone can change what is
 * in there, so check it. */
export function recall(key: string | undefined): unknown {
  if (!key) return undefined;
  try {
    return JSON.parse(localStorage.getItem(key) ?? 'null') ?? undefined;
  } catch {
    return undefined;
  }
}
