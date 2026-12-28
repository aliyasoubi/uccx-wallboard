import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { inject, Injectable, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { AppConfig } from '../../core/config/app-config';
import { APP_VERSION } from '../../core/version';
import {
  allowApis,
  installText,
  NO_SERVER,
  nginxConf,
  parseServer,
  ServerSettings,
} from './server';
import { Files, zip } from './zip';

/** A company, and all that its release needs. */
export interface Company {
  name: string;
  server: ServerSettings;
}

/** A zip file. */
export interface Download {
  name: string;
  content: Uint8Array<ArrayBuffer>;
}

// Makes the release of one company in the browser. A website has all its files on the
// server, and a list of them that scripts/release.mjs writes. So the editor on it can pack them
// again with other settings, without a build.
//
// `npm start` has no finished website. There it makes the folder for companies/ instead, and
// `npm run release` does the rest.
@Injectable({ providedIn: 'root' })
export class ReleaseService {
  private readonly http = inject(HttpClient);
  private readonly _files = signal<readonly string[]>([]);

  /** The files of this website without its boards. Empty while there is no finished one. */
  readonly files = this._files.asReadonly();

  async load(): Promise<void> {
    try {
      const list = await firstValueFrom(this.http.get<{ files: string[] }>('assets/release.json'));
      this._files.set(list.files);
    } catch {
      // There is none with `npm start`.
    }
  }

  /** What is in companies/<name>/server.json. A website doesn't have it. */
  async serverOf(name: string): Promise<ServerSettings> {
    try {
      const path = `assets/boards/${name}/server.json`;
      return parseServer(await firstValueFrom(this.http.get(path)), () => undefined);
    } catch {
      return NO_SERVER;
    }
  }

  /** Fails with a sentence that says why. */
  async make(company: Company, config: AppConfig, file: string): Promise<Download> {
    return this.files().length > 0
      ? this.websiteOf(company, config, file)
      : folderOf(company, file);
  }

  private async websiteOf(
    { name, server }: Company,
    config: AppConfig,
    file: string,
  ): Promise<Download> {
    const paths = [...this.files(), ...logoOf(config, this.files())];
    const website = new Map(
      await Promise.all(paths.map(async (path) => [path, await this.read(path)] as const)),
    );
    const sites = [{ name, config, server }];
    const page = new TextDecoder().decode(website.get('index.html'));
    website.set('index.html', encode(allowApis(page, sites)));
    website.set('assets/config.json', encode(file));
    website.set(`assets/boards/${name}/config.json`, encode(file));

    const root = `wallboard-${name}-${APP_VERSION}`;
    const release: Files = new Map([
      ...[...website].map(([path, content]) => [`${root}/website/${path}`, content] as const),
      [`${root}/nginx.conf`, encode(nginxConf(sites))],
      [`${root}/INSTALL.txt`, encode(installText(sites, APP_VERSION, true))],
    ]);
    return { name: `${root}.zip`, content: zip(release) };
  }

  private async read(path: string): Promise<Uint8Array> {
    try {
      const options = { responseType: 'arraybuffer', cache: 'no-cache' } as const;
      return new Uint8Array(await firstValueFrom(this.http.get(path, options)));
    } catch (error) {
      const { status } = error as HttpErrorResponse;
      throw new Error(`${path} could not be read (${status || 'no answer'})`, { cause: error });
    }
  }
}

// For companies/. server.json is only in it when there is something in that.
function folderOf({ name, server }: Company, file: string): Download {
  const folder = new Map([[`${name}/config.json`, encode(file)]]);
  if (server.backend || server.domain) {
    folder.set(`${name}/server.json`, encode(JSON.stringify(server, null, 2) + '\n'));
  }
  return { name: `${name}.zip`, content: zip(folder) };
}

// A logo that is a file of this website, and not a part of the settings.
function logoOf({ brand }: AppConfig, files: readonly string[]): string[] {
  const path = brand.logo.replace(/^\//, '');
  const isFile = /^[\w-][\w./-]*$/.test(path) && !path.split('/').includes('..');
  return isFile && !files.includes(path) ? [path] : [];
}

function encode(text: string): Uint8Array {
  return new TextEncoder().encode(text);
}
