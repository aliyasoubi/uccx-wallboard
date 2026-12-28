import { InjectionToken, Signal } from '@angular/core';
import { Observable } from 'rxjs';
import { Snapshot } from '../resources/resources';

/** 'connecting' until the first response, so a board without data never says "Live". */
export type ConnectionState = 'connecting' | 'live' | 'stale' | 'error';

// All the store knows about where data comes from. To get it over a WebSocket
// instead of by polling, provide another class for this token in app.config.ts.
export interface DataSource {
  readonly updates$: Observable<Snapshot>;
  readonly connectionState$: Observable<ConnectionState>;
  /** Which backend the numbers are from. With another one, everything from before belongs
   * to someone else, so the store starts again. */
  readonly source?: Signal<string>;
  /** True when the numbers are made up. The board then says so. */
  readonly isSample?: boolean;
}

export const DATA_SOURCE = new InjectionToken<DataSource>('DATA_SOURCE');
