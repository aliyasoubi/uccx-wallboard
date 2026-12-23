import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { catchError, forkJoin, map, Observable, of } from 'rxjs';
import { environment } from '../../../environments/environment';
import { AppConfigService } from '../config/app-config.service';
import { resourcesOn } from '../config/board';
import { ResourceKey, RESOURCES, Snapshot } from './resources';

// The only place that makes requests. It talks to a backend made for this board
// (a BFF), never to the telephony system itself.
@Injectable({ providedIn: 'root' })
export class BffClientService {
  private readonly http = inject(HttpClient);
  private readonly appConfig = inject(AppConfigService);

  // Requests only what the modules on the board use, so a company can leave out a
  // module whose data its backend doesn't have.
  fetchSnapshot(): Observable<Snapshot> {
    const wanted = resourcesOn(this.appConfig.config().board);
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
    const { path, fixture, map: toModel } = RESOURCES[key];
    const url = environment.useMockFixtures
      ? `assets/fixtures/${fixture}`
      : `${this.appConfig.config().apiBaseUrl}${path}`;

    return this.http.get(url).pipe(
      // Inside the catchError, so a response of the wrong shape counts as failed too.
      map((response) => toModel(response)),
      catchError((error) => {
        console.error(`[BffClientService] Could not load "${key}"`, error);
        return of(null);
      }),
    );
  }
}
