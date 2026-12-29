// Asks the API of a company what its board would ask. From here and not from the browser, which
// may only talk to its own server.
import { importSource } from '../import-source.mjs';
import { Refused } from './refused.mjs';

const { serverOf, withoutSlash } = await importSource('app/core/config/address.ts');
const { parseConfig } = await importSource('app/core/config/app-config.ts');
const { parseServer } = await importSource('admin/companies/server-settings.ts');

const ignore = () => undefined;
const REASONS = {
  ECONNREFUSED: 'Nothing answers at this address',
  ECONNRESET: 'The connection was closed',
  EHOSTUNREACH: 'This computer has no way to this server',
  ENETUNREACH: 'This computer has no way to this server',
  ENOTFOUND: 'There is no server with this name',
  EAI_AGAIN: 'There is no server with this name',
  UND_ERR_CONNECT_TIMEOUT: 'No answer',
};

/** What the API answers to each request for these kinds of data (`wanted`, the keys of
 * RESOURCES): its status and its content, or why there was no answer. */
export async function askApi({ config: rawConfig, server: rawServer, wanted = [] }) {
  const config = parseConfig(rawConfig, ignore);
  const { backend, domain } = parseServer(rawServer, ignore);
  const isDirect = !!serverOf(config.apiBaseUrl);
  const base = isDirect ? config.apiBaseUrl : backend;
  if (!base) throw new Refused(400, 'Fill in the address of the API first');

  const ask = async (key) => {
    const url = withoutSlash(base) + config.paths[key];
    try {
      const response = await fetch(url, {
        signal: AbortSignal.timeout(config.requestTimeoutMs),
        // Without it, most servers don't say whether other websites may ask.
        headers: isDirect ? { Origin: `https://${domain || 'wallboard.example'}` } : {},
      });
      const text = await response.text();
      return {
        key,
        url,
        status: response.status,
        ...contentOf(text),
        // Whether the screens may ask it themselves. Behind a web server it doesn't matter.
        ...(isDirect && { isOpen: response.headers.has('access-control-allow-origin') }),
      };
    } catch (error) {
      return { key, url, problem: reasonOf(error, config.requestTimeoutMs) };
    }
  };
  return Promise.all(wanted.filter((key) => key in config.paths).map(ask));
}

function contentOf(text) {
  try {
    return { body: JSON.parse(text) };
  } catch {
    return { problem: 'The answer is not JSON' };
  }
}

function reasonOf(error, timeoutMs) {
  if (error.name === 'TimeoutError') return `No answer within ${timeoutMs / 1000} seconds`;
  const { code = '', message } = error.cause ?? error;
  if (/CERT|SIGNATURE/.test(code)) return 'This computer does not trust its certificate';
  return REASONS[code] ?? message;
}
