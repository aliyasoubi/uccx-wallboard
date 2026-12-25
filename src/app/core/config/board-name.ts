import { InjectionToken } from '@angular/core';

// Which board this page shows: `dotone` for an address that ends in ?board=dotone, and
// empty without one. Other characters are dropped, so that the name can never point
// outside the folder with the boards.
export function boardNameIn(query: string): string {
  return (new URLSearchParams(query).get('board') ?? '').replace(/[^\w-]/g, '');
}

export const BOARD_NAME = new InjectionToken<string>('BOARD_NAME', {
  providedIn: 'root',
  factory: () => boardNameIn(location.search),
});
