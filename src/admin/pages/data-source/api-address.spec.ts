import { DEFAULT_CONFIG } from '../../../app/core/config/app-config';
import { NO_SERVER } from '../../companies/server-settings';
import { addressIn, wayOf, withAddress, withWay } from './api-address';

describe('the address of the API', () => {
  const api = 'https://api.example/v1';
  const start = { config: DEFAULT_CONFIG, server: NO_SERVER };

  it('belongs to the web server, and a board only has a path', () => {
    const settings = withAddress(start, api);
    expect([wayOf(settings), addressIn(settings)]).toEqual(['server', api]);
    expect(settings.config).toBe(DEFAULT_CONFIG);
    expect(settings.server.backend).toBe(api);
  });

  it('is the same one when it is asked directly, and the web server knows nothing of it', () => {
    const direct = withWay(withAddress(start, api), 'direct');
    expect([wayOf(direct), addressIn(direct)]).toEqual(['direct', api]);
    expect([direct.config.apiBaseUrl, direct.server.backend]).toEqual([api, '']);
    expect(withWay(direct, 'server')).toEqual(withAddress(start, api));
    expect(withWay(direct, 'direct')).toBe(direct);
  });

  // The way would change under whoever is typing.
  it('stays direct while it is empty or half typed', () => {
    const direct = withWay(start, 'direct');
    for (const typed of ['', 'h', '/', '//api.example']) {
      expect(wayOf(withAddress(direct, typed)))
        .withContext(typed)
        .toBe('direct');
    }
  });
});
