import { isServerAddress, serverOf, withoutSlash } from '../../core/config/address';
import { AppConfig } from '../../core/config/app-config';
import { Report, reportUnknown, toObject } from '../../core/config/parsing';

// What the web server has to know about a company, and nobody else: companies/<name>/server.json.
// It is not a part of config.json, because everybody who can open the board can read that.
export interface ServerSettings {
  /** Where the web server gets the answers of the API, such as http://10.0.0.5:8080/api. */
  backend: string;
  /** Such as wallboard.example.com. Empty for every name that the server has. */
  domain: string;
}

export const NO_SERVER: ServerSettings = { backend: '', domain: '' };

/** A board on a website. */
export interface Site {
  /** The name of the company, as in ?board=<name>. */
  name: string;
  config: Pick<AppConfig, 'apiBaseUrl'>;
  server: ServerSettings;
}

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

/** The page of the website, with leave to ask these APIs and no others. */
export function allowApis(page: string, sites: readonly Site[]): string {
  const servers = sites.map(({ config }) => serverOf(config.apiBaseUrl));
  const policy = ["connect-src 'self'", ...unique(servers)].join(' ');
  const changed = page.replace(/connect-src 'self'[^;"]*/, policy);
  if (!changed.includes(policy)) throw new Error('index.html has no security policy');
  return changed;
}

/** The settings of nginx for a website with these boards. */
export function nginxConf(sites: readonly Site[]): string {
  const domains = unique(sites.map(({ server }) => server.domain));
  return `# Files with a hash in their name never change. The browser asks for all others each time,
# so that new settings and a new release arrive.
map $uri $wallboard_cache {
  default "no-cache";
  "~-[A-Z0-9]{8}\\.(js|css|woff2)$" "public, max-age=31536000, immutable";
}

server {
  # For HTTPS, add your certificate, and then a header Strict-Transport-Security.
  listen 80;
  server_name ${domains.join(' ') || '_'};
  root /var/www/wallboard;

  add_header Cache-Control $wallboard_cache;
  add_header Content-Security-Policy "frame-ancestors 'none'" always;
  add_header X-Content-Type-Options nosniff always;

  gzip on;
  gzip_types text/css text/javascript application/javascript application/json image/svg+xml;
${apisBehind(sites).map(locationOf).join('')}}
`;
}

/** How to put the website on a server, for whoever does that. The board of a company that is
 * alone on its website is at / as well. */
export function installText(sites: readonly Site[], version: string, isAlone: boolean): string {
  const missing = apisBehind(sites).filter(({ backend }) => !backend);
  // Of several sites, nginx shows the first one to whoever asks for a name it doesn't know.
  const hasDomain = sites.some(({ server }) => server.domain);
  const other = hasDomain ? '' : ', and remove its default site';
  const gap = `
First: nginx.conf doesn't know where the backend is. Fill it in after
"proxy_pass" for ${missing.map(({ path }) => path).join(', ')}, and take away the # there.
`;
  return `Wallboard ${version}: ${sites.map(({ name }) => name).join(', ')}
${missing.length > 0 ? gap : ''}
With nginx
  1. Copy the content of website/ to /var/www/wallboard
  2. Copy nginx.conf to /etc/nginx/conf.d/wallboard.conf${other}
  3. sudo nginx -t && sudo nginx -s reload

With Docker, in this folder
  docker run -d --restart unless-stopped -p 80:80 \\
    -v "$PWD/website:/var/www/wallboard:ro" \\
    -v "$PWD/nginx.conf:/etc/nginx/conf.d/default.conf:ro" nginx:alpine

Boards
${sites.map(({ name }) => `  /?board=${name}`).join('\n')}${isAlone ? ', or just /' : ''}

For an update, replace the content of website/ and refresh the screens.
For other settings only, replace website/assets/boards/<name>/config.json${
    isAlone ? '\nand website/assets/config.json' : ''
  }. Every screen follows within a minute.
`;
}

interface Api {
  path: string;
  backend: string;
}

/** The APIs that the web server has to pass on, because the board asks its own server. */
function apisBehind(sites: readonly Site[]): Api[] {
  const apis = new Map<string, Api & { name: string }>();
  for (const { name, config, server } of sites) {
    if (serverOf(config.apiBaseUrl)) continue;
    const path = withoutSlash(config.apiBaseUrl);
    const backend = withoutSlash(server.backend);
    const other = apis.get(path);
    if (other?.backend && backend && other.backend !== backend) {
      throw new Error(
        `${other.name} and ${name} have the same apiBaseUrl ${path}, but not the same backend. ` +
          'Give each its own apiBaseUrl',
      );
    }
    if (!other?.backend) apis.set(path, { name, path, backend });
  }
  return [...apis.values()];
}

function locationOf({ path, backend }: Api): string {
  if (!backend) {
    return `
  # location ${path}/ {
  #   proxy_pass http://ADDRESS-OF-THE-BACKEND${path}/;
  # }
`;
  }
  // Without this, a backend with several certificates behind one address refuses.
  const name = backend.startsWith('https:') ? '\n    proxy_ssl_server_name on;' : '';
  return `
  location ${path}/ {
    proxy_pass ${backend}/;${name}
  }
`;
}

function unique(texts: readonly (string | undefined)[]): string[] {
  return [...new Set(texts.filter((text): text is string => !!text))];
}
