import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { catchError, forkJoin, map, Observable, of, timeout } from 'rxjs';
import { resourcesOn } from '../cards/card';
import { withoutSlash } from '../config/address';
import { AppConfigService } from '../config/app-config.service';
import { ResourceKey, RESOURCES, Snapshot } from '../resources/resources';

// The only place that makes requests. It talks to a backend made for this board
// (a BFF), never to the telephony system itself.
@Injectable({ providedIn: 'root' })
export class BffClientService {
  private readonly http = inject(HttpClient);
  private readonly appConfig = inject(AppConfigService);

  // Requests only what the cards on the board show, so a company can leave out what its
  // backend doesn't have. Never fails: one failed request costs only its own cards.
  fetchSnapshot(): Observable<Snapshot> {
    const wanted = resourcesOn(this.appConfig.config());
    // An older response has only the winners' IDs. The agent list has their names.
    if (wanted.has('agentsOfMonth')) wanted.add('agents');

    const requests = Object.fromEntries([...wanted].map((key) => [key, this.load(key)]));
    return forkJoin(requests).pipe(map((data) => ({ data, fetchedAt: new Date() }) as Snapshot));
  }

  private load(key: ResourceKey): Observable<unknown> {
    const { apiBaseUrl, paths, requestTimeoutMs } = this.appConfig.config();

    return this.http.get(withoutSlash(apiBaseUrl) + paths[key]).pipe(
      // For each request and not for the whole poll, where one that hangs would take the
      // answers of all the others with it.
      timeout(requestTimeoutMs),
      // Inside the catchError, so a response of the wrong shape counts as failed too.
      map((response) => RESOURCES[key].map(response)),
      catchError((error) => {
        console.error(`[BffClientService] Could not load "${key}"`, error);
        return of(null);
      }),
    );
  }
}
