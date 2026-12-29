import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { firstValueFrom, Observable } from 'rxjs';
import { ResourceKey } from '../app/core/resources/resources';

/** A company as its files are. Nobody has checked yet what is in them. */
export interface SavedCompany {
  name: string;
  /** Null when it can't be read. */
  config?: unknown;
  server?: unknown;
  released?: Released | null;
  /** Changes with the files, so that nothing is written over that was not seen here. */
  revision: string;
}

/** What went to the company last. */
export interface Released {
  version: string;
  date: string;
  config: unknown;
  server?: unknown;
}

/** The settings of a company, ready for its files. */
export interface Settings {
  config: object;
  server: object;
}

/** What an API said to one request. */
export interface Answer {
  key: ResourceKey;
  url: string;
  status?: number;
  body?: unknown;
  /** Why there is no content. */
  problem?: string;
  /** Whether a board may ask it from another server. Only when it has to. */
  isOpen?: boolean;
}

// The only place that asks the server behind the admin (scripts/admin/server.mjs). A request
// that fails throws an Error with a sentence for the page.
@Injectable({ providedIn: 'root' })
export class AdminApi {
  private readonly http = inject(HttpClient);

  load(): Promise<{ version: string; companies: SavedCompany[] }> {
    return result(this.http.get<{ version: string; companies: SavedCompany[] }>('api/companies'));
  }

  save(name: string, settings: Settings & { revision: string }): Promise<SavedCompany> {
    return result(this.http.put<SavedCompany>(`api/companies/${name}`, settings));
  }

  /** `from` is the company to take the pictures from. */
  add(name: string, settings: { config: object; from?: string }): Promise<SavedCompany> {
    return result(this.http.post<SavedCompany>(`api/companies/${name}`, settings));
  }

  remove(name: string): Promise<unknown> {
    return result(this.http.delete(`api/companies/${name}`, { body: {} }));
  }

  /** `file` is the name of the release in `releases/`. */
  release(name: string): Promise<{ file: string; company: SavedCompany }> {
    return result(
      this.http.post<{ file: string; company: SavedCompany }>(`api/companies/${name}/release`, {}),
    );
  }

  /** What the preview shows from now on. */
  preview(name: string, config: object): Promise<unknown> {
    return result(this.http.put(`api/preview/${name}`, { config }));
  }

  ask(settings: Settings & { wanted: readonly ResourceKey[] }): Promise<Answer[]> {
    return result(this.http.post<Answer[]>('api/connection', settings));
  }
}

async function result<T>(answer: Observable<T>): Promise<T> {
  try {
    return await firstValueFrom(answer);
  } catch (error) {
    const { status, error: said } = error as HttpErrorResponse;
    if (status === 0) throw new Error('The admin has stopped. Start it again: npm run admin');
    throw new Error(said?.error ?? `The admin answers with ${status}`);
  }
}
