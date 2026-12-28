import { computed, inject, Injectable } from '@angular/core';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import {
  BehaviorSubject,
  defer,
  distinctUntilChanged,
  exhaustMap,
  expand,
  filter,
  Observable,
  switchMap,
  tap,
  timer,
} from 'rxjs';
import { AppConfigService } from '../config/app-config.service';
import { MISSED_POLLS_BEFORE_STALE } from '../policies/freshness.policy';
import { BffClientService } from './bff-client.service';
import { ConnectionState, DataSource } from './data-source.token';
import { Snapshot } from '../resources/resources';

@Injectable()
export class PollingDataSource implements DataSource {
  private readonly bffClient = inject(BffClientService);
  private readonly appConfig = inject(AppConfigService);
  private readonly connectionState = new BehaviorSubject<ConnectionState>('connecting');

  readonly connectionState$ = this.connectionState.pipe(distinctUntilChanged());
  readonly source = computed(() => this.appConfig.config().apiBaseUrl);

  // switchMap: with another backend, the requests to the old one are cancelled.
  readonly updates$: Observable<Snapshot> = toObservable(this.source).pipe(
    switchMap((source) => this.poll(source)),
    takeUntilDestroyed(),
  );

  private poll(source: string): Observable<Snapshot> {
    return defer(() => {
      let failures = 0;
      this.connectionState.next('connecting');

      return timer(0).pipe(
        // Asks for the interval each time, because the settings can change meanwhile.
        expand(() => timer(this.appConfig.config().pollIntervalMs)),
        // exhaustMap, not switchMap: with a backend slower than the interval, switchMap
        // would cancel and restart every request forever, without ever failing, and the
        // board would say "Live" over old numbers.
        exhaustMap(() => this.bffClient.fetchSnapshot()),
        // An answer can still arrive between a change of the settings and the switchMap
        // above, which hears of it a moment later.
        filter(() => this.source() === source),
        tap(({ data }) => {
          // When nothing at all came back, the connection is what failed. The store gets to
          // know as well: it counts what each kind of data has missed.
          const failed = Object.values(data).every((value) => value === null);
          failures = failed ? failures + 1 : 0;
          const lost = failures >= MISSED_POLLS_BEFORE_STALE;
          this.connectionState.next(lost ? 'error' : failed ? 'stale' : 'live');
        }),
      );
    });
  }
}
