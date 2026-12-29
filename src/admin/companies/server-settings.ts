import { isServerAddress } from '../../app/core/config/address';
import { Report, reportUnknown, toObject } from '../../app/core/config/parsing';

// What the web server has to know about a company, and nobody else: companies/<name>/server.json.
// It is not a part of config.json, because everybody who can open the board can read that.
export interface ServerSettings {
  /** Where the web server gets the answers of the API, such as http://10.0.0.5:8080/api. */
  backend: string;
  /** Such as wallboard.example.com. Empty for every name that the server has. */
  domain: string;
}

export const NO_SERVER: ServerSettings = { backend: '', domain: '' };

export function parseServer(raw: unknown, report: Report): ServerSettings {
  const file = toObject(raw, 'server.json', report);
  reportUnknown(file, Object.keys(NO_SERVER), '', report);
  const read = (key: keyof ServerSettings, isFine: (text: string) => boolean, example: string) => {
    const value = file[key];
    if (value === undefined || value === '') return '';
    if (typeof value === 'string' && isFine(value.trim())) return value.trim();
    report(`${key} has to be like ${example}`);
    return '';
  };
  return {
    backend: read('backend', isServerAddress, 'http://10.0.0.5:8080/api'),
    domain: read('domain', (text) => /^[\w-]+(\.[\w-]+)*$/.test(text), 'wallboard.example.com'),
  };
}
