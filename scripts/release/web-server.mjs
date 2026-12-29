// What stands beside the website in a release, so that a company only has to unpack it: the
// settings of the web server, with and without Docker, and how to start it.
import { importSource } from '../import-source.mjs';

const { serverOf, withoutSlash } = await importSource('app/core/config/address.ts');

/** Whether the board asks its own web server, which then has to know the backend. */
export function needsBackend({ config }) {
  return !serverOf(config.apiBaseUrl);
}

export function nginxConf({ config, server }) {
  return `# Files with a hash in their name never change. The browser asks for all others each time,
# so that new settings and a new release arrive.
map $uri $wallboard_cache {
  default "no-cache";
  "~-[A-Z0-9]{8}\\.(js|css|woff2)$" "public, max-age=31536000, immutable";
}

server {
  # For HTTPS, add your certificate, and then a header Strict-Transport-Security.
  listen 80;
  server_name ${server.domain || '_'};
  root /var/www/wallboard;

  add_header Cache-Control $wallboard_cache;
  add_header Content-Security-Policy "frame-ancestors 'none'" always;
  add_header X-Content-Type-Options nosniff always;

  gzip on;
  gzip_types text/css text/javascript application/javascript application/json image/svg+xml;
${needsBackend({ config }) ? locationOf(withoutSlash(config.apiBaseUrl), withoutSlash(server.backend)) : ''}}
`;
}

function locationOf(path, backend) {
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

// With a name of its own, a new release takes the place of the one before, whatever folder it
// is in. Docker allows only small letters there.
export function dockerCompose({ name }) {
  return `name: wallboard-${name.toLowerCase()}
services:
  wallboard:
    image: nginx:alpine
    restart: unless-stopped
    ports:
      - '80:80'
    volumes:
      - ./website:/var/www/wallboard:ro
      - ./nginx.conf:/etc/nginx/conf.d/default.conf:ro
`;
}

/** For whoever puts the website on a server. */
export function installText({ config, server }, version) {
  const isIncomplete = needsBackend({ config }) && !server.backend;
  const gap = `
First: nginx.conf doesn't know where the backend is. Fill it in after "proxy_pass", and take
away the # there.
`;
  // nginx shows the site without a name to whoever asks for a name that it doesn't know.
  const other = server.domain ? '' : ',\n     and remove its default site';
  return `Wallboard ${version}
${isIncomplete ? gap : ''}
With Docker, in this folder
  docker compose up -d

With nginx
  1. Copy the content of website/ to /var/www/wallboard
  2. Copy nginx.conf to /etc/nginx/conf.d/wallboard.conf${other}
  3. sudo nginx -t && sudo nginx -s reload

Then open the address of this server on the screen.

For an update, unpack the new release and do the same again. Refresh the screens after it.
For other settings only, replace website/assets/config.json. Every screen follows within a
minute.
`;
}
