import { inject, Injectable } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  BehaviorSubject,
  catchError,
  EMPTY,
  exhaustMap,
  expand,
  Observable,
  tap,
  timeout,
  timer,
} from 'rxjs';
import { AppConfigService } from '../config/app-config.service';
import { MISSED_POLLS_BEFORE_STALE } from '../policies/freshness.policy';
import { BffClientService } from './bff-client.service';
import { ConnectionState, DataSource } from './data-source.token';
import { Snapshot } from './resources';

// Long enough for one slow response, short enough that a connection that hangs
// shows up on the board within a few polls.
const FETCH_TIMEOUT_MS = 8000;

@Injectable()
export class PollingDataSource implements DataSource {
  private readonly bffClient = inject(BffClientService);
  private readonly appConfig = inject(AppConfigService);
  private readonly connectionState = new BehaviorSubject<ConnectionState>('connecting');
  private failures = 0;

  readonly connectionState$ = this.connectionState.asObservable();

  // exhaustMap, not switchMap: with a backend slower than the interval, switchMap
  // would cancel and restart every request forever, without ever failing, and the
  // board would say "Live" over old numbers.
  readonly updates$: Observable<Snapshot> = timer(0).pipe(
    // Asks for the interval each time, because the settings can change meanwhile.
    expand(() => timer(this.appConfig.config().pollIntervalMs)),
    exhaustMap(() =>
      this.bffClient.fetchSnapshot().pipe(
        timeout(FETCH_TIMEOUT_MS),
        tap(() => {
          this.failures = 0;
          this.connectionState.next('live');
        }),
        // Nothing to pass on: the store keeps the last good data on screen.
        catchError((error) => {
          this.failures++;
          this.connectionState.next(this.failures >= MISSED_POLLS_BEFORE_STALE ? 'error' : 'stale');
          console.error('[PollingDataSource] Poll failed', error);
          return EMPTY;
        }),
      ),
    ),
    takeUntilDestroyed(),
  );
}
