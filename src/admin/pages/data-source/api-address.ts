import { DEFAULT_CONFIG } from '../../../app/core/config/app-config';
import { NO_SERVER } from '../../companies/server-settings';
import { CompanySettings } from '../../companies/settings';

/** How the numbers get to a screen: through the web server of the board, which passes the
 * questions on, or from the API itself, which then has to allow it. */
export type Way = 'server' | 'direct';

/** On its own server, a board has a path to ask. Anything else is another server, also while
 * someone is still typing its address. */
export function wayOf({ config }: CompanySettings): Way {
  return config.apiBaseUrl.startsWith('/') ? 'server' : 'direct';
}

/** Where the API is. In one way the web server has to know it, and in the other one the board. */
export function addressIn(settings: CompanySettings): string {
  return wayOf(settings) === 'server' ? settings.server.backend : settings.config.apiBaseUrl;
}

export function withAddress(settings: CompanySettings, address: string): CompanySettings {
  const { config, server } = settings;
  return wayOf(settings) === 'server'
    ? { config, server: { ...server, backend: address } }
    : { config: { ...config, apiBaseUrl: address.replace(/^\/+/, '') }, server };
}

/** The same API, asked in another way. */
export function withWay(settings: CompanySettings, way: Way): CompanySettings {
  if (way === wayOf(settings)) return settings;
  const { config, server } = settings;
  const address = addressIn(settings);
  return way === 'server'
    ? {
        config: { ...config, apiBaseUrl: DEFAULT_CONFIG.apiBaseUrl },
        server: { ...server, backend: address },
      }
    : {
        config: { ...config, apiBaseUrl: address },
        server: { ...server, backend: NO_SERVER.backend },
      };
}
