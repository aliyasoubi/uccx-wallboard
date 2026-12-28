import { Report } from './parsing';

// Addresses end up in requests, in the security policy of the page and in the settings of the
// web server. So they have only the characters of an address, and nothing that could end one
// and start something else. A user name and a password are refused as well: everybody who can
// open the board can read its settings.
const HOST = String.raw`https?://(?:[\w.-]+|\[[\da-f:]+\])(?::\d+)?`;
const PATH = String.raw`(?:/[\w.~%-]+)+/?`;

const API = new RegExp(`^(?:${HOST}(?:${PATH}|/)?|${PATH})$`, 'i');
const SERVER = new RegExp(`^${HOST}(?:${PATH}|/)?$`, 'i');
const RESOURCE = new RegExp(String.raw`^${PATH}(?:\?[\w.~%&=+-]*)?$`, 'i');

/** Where the API is: on the server of the board (/api), or on another one (https://...). */
export function isApiAddress(address: string): boolean {
  return API.test(address);
}

/** An address with its server, such as http://10.0.0.5:8080/api. */
export function isServerAddress(address: string): boolean {
  return SERVER.test(address);
}

export function parseApiAddress(raw: unknown, usual: string, report: Report): string {
  if (typeof raw === 'string' && isApiAddress(raw.trim())) return raw.trim();
  if (raw !== undefined) {
    report(
      'apiBaseUrl has to be an address such as /api or https://api.example.com, ' +
        `so ${usual} is used`,
    );
  }
  return usual;
}

/** What comes after the address of the API, such as /agents. */
export function parsePath(raw: unknown, usual: string, path: string, report: Report): string {
  if (typeof raw === 'string' && RESOURCE.test(raw.trim())) return raw.trim();
  if (raw !== undefined) report(`${path} has to be a path such as ${usual}, so that is used`);
  return usual;
}

/** The server of the API, or undefined when it is the one of the board. */
export function serverOf(apiBaseUrl: string): string | undefined {
  return isServerAddress(apiBaseUrl) ? new URL(apiBaseUrl).origin : undefined;
}

export function withoutSlash(address: string): string {
  return address.replace(/\/$/, '');
}
