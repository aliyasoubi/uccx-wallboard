import { InjectionToken } from '@angular/core';

// Which board this page shows: `dotone` for an address that ends in ?board=dotone, and
// empty without one. Just as it is written there: made to fit, `dot.one` would show the
// board of somebody else. So check it with isBoardName() before using it.
export function boardNameIn(query: string): string {
  return new URLSearchParams(query).get('board') ?? '';
}

/** Whether there can be a board with this name. Such a name can't point outside the folder
 * with the boards. */
export function isBoardName(name: string): boolean {
  return /^[\w-]+$/.test(name);
}

export const BOARD_NAME = new InjectionToken<string>('BOARD_NAME', {
  providedIn: 'root',
  factory: () => boardNameIn(location.search),
});
