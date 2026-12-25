import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { catchError, forkJoin, map, Observable, of } from 'rxjs';
import { AppConfigService } from '../config/app-config.service';
import { resourcesOn } from '../config/card';
import { ResourceKey, RESOURCES, Snapshot } from './resources';

// The only place that makes requests. It talks to a backend made for this board
// (a BFF), never to the telephony system itself.
@Injectable({ providedIn: 'root' })
export class BffClientService {
  private readonly http = inject(HttpClient);
  private readonly appConfig = inject(AppConfigService);

  // Requests only what the cards on the board show, so a company can leave out what its
  // backend doesn't have.
  fetchSnapshot(): Observable<Snapshot> {
    const wanted = resourcesOn(this.appConfig.config());
    // An older response has only the winners' IDs. The agent list has their names.
    if (wanted.has('agentsOfMonth')) wanted.add('agents');

    const requests = Object.fromEntries([...wanted].map((key) => [key, this.load(key)]));
    return forkJoin(requests).pipe(
      map((data) => {
        // One failed request costs only its own cards. When nothing at all came
        // back, the connection is what failed, and PollingDataSource has to know.
        if (Object.values(data).every((value) => value === null)) {
          throw new Error('Every request of this poll failed');
        }
        return { data, fetchedAt: new Date() } as Snapshot;
      }),
    );
  }

  private load(key: ResourceKey): Observable<unknown> {
    const { path, map: toModel } = RESOURCES[key];

    return this.http.get(`${this.appConfig.config().apiBaseUrl}${path}`).pipe(
      // Inside the catchError, so a response of the wrong shape counts as failed too.
      map((response) => toModel(response)),
      catchError((error) => {
        console.error(`[BffClientService] Could not load "${key}"`, error);
        return of(null);
      }),
    );
  }
}
