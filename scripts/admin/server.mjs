// The server behind the admin, for this computer only: it reads and writes companies/, makes
// releases, and shows the pages of the admin and of its preview.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize, sep } from 'node:path';
import { fullVersionOf } from '../version.mjs';
import { Companies, PICTURES } from './companies.mjs';
import { askApi } from './connection.mjs';
import { Refused } from './refused.mjs';

const TYPES = {
  ...PICTURES,
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.woff2': 'font/woff2',
  '.zip': 'application/zip',
};
/** The settings of a company with a logo in them, and a lot to spare. */
const MAX_BODY_BYTES = 2 * 1024 * 1024;

/** `pages` are the folders with the built admin and preview. `releases` goes to makeRelease(). */
export function createAdminServer({ root, pages, releases }) {
  const companies = new Companies(root);
  /** What the preview shows instead of the saved settings, by company. */
  const drafts = new Map();

  const ROUTES = [
    [
      ...['GET', /^\/api\/companies$/],
      async () => ({ version: await fullVersionOf(root), companies: await companies.all() }),
    ],
    ['POST', /^\/api\/companies\/([^/]+)$/, (body, name) => companies.add(name, body)],
    ['PUT', /^\/api\/companies\/([^/]+)$/, (body, name) => companies.save(name, body)],
    ['DELETE', /^\/api\/companies\/([^/]+)$/, (_, name) => companies.remove(name)],
    [
      ...['POST', /^\/api\/companies\/([^/]+)\/release$/],
      (_, name) => companies.release(name, releases),
    ],
    ['PUT', /^\/api\/preview\/([^/]+)$/, ({ config }, name) => void drafts.set(name, config)],
    ['POST', /^\/api\/connection$/, askApi],
  ];

  async function answerApi(request, path) {
    for (const [method, pattern, answer] of ROUTES) {
      const found = request.method === method && path.match(pattern);
      if (found) return (await answer(await bodyOf(request), ...found.slice(1))) ?? {};
    }
    throw new Refused(404, 'There is no such address');
  }

  /** The place of a file, or its content. */
  function fileAt(path) {
    const release = path.match(/^\/releases\/(wallboard-[\w.+-]+\.zip)$/);
    if (release) return { file: join(root, 'dist', release[1]), isDownload: true };

    const ofBoard = path.match(/^\/preview\/assets\/boards\/([^/]+)\/([^/]+)$/);
    if (ofBoard) {
      const [, name, file] = ofBoard;
      if (file !== 'config.json') return { file: companies.pictureOf(name, file) };
      if (drafts.has(name)) return { content: JSON.stringify(drafts.get(name)), type: '.json' };
      return { file: companies.settingsOf(name) };
    }
    if (path.startsWith('/preview/')) {
      return { file: inside(pages.preview, path.slice('/preview'.length)) };
    }
    return { file: inside(pages.admin, path) };
  }

  const server = createServer(async (request, response) => {
    const send = (status, type, content, headers = {}) => {
      response.writeHead(status, {
        'Content-Type': TYPES[type],
        'Cache-Control': 'no-store',
        'X-Content-Type-Options': 'nosniff',
        // No other website may look into the admin, or put it in a frame.
        'Cross-Origin-Resource-Policy': 'same-origin',
        'Content-Security-Policy': "frame-ancestors 'self'",
        ...headers,
      });
      response.end(content);
    };
    try {
      refuseStrangers(request, server.address().port);
      const path = pathOf(request.url);
      if (path.startsWith('/api/')) {
        return send(200, '.json', JSON.stringify(await answerApi(request, path)));
      }
      if (request.method !== 'GET') throw new Refused(405, 'This can only be read');
      const { file, content, type, isDownload } = fileAt(path);
      if (content !== undefined) return send(200, type, content);
      const found = file && (await readFile(file).catch(() => undefined));
      if (!found || !(extname(file) in TYPES)) throw new Refused(404, 'There is no such file');
      send(200, extname(file), found, isDownload ? { 'Content-Disposition': 'attachment' } : {});
    } catch (error) {
      const status = error instanceof Refused ? error.status : 500;
      send(status, '.json', JSON.stringify({ error: error.message }));
    }
  });
  return server;
}

// Every website that is open in the browser can send requests to this computer. They come with
// the name of that website, or without the content type that the admin uses.
function refuseStrangers({ method, headers }, port) {
  const own = [`localhost:${port}`, `127.0.0.1:${port}`];
  const { host, origin, 'sec-fetch-site': from = 'same-origin' } = headers;
  const isKnown = own.includes(host) && (!origin || own.includes(origin.replace('http://', '')));
  const isRead = method === 'GET';
  const isOwn = isKnown && (from === 'same-origin' || (isRead && from === 'none'));
  // A link from elsewhere to a page of the admin is fine: it only opens it.
  const isLink = isRead && own.includes(host) && headers['sec-fetch-mode'] === 'navigate';
  if (!isOwn && !isLink) throw new Refused(403, 'Only for the admin on this computer');
  if (!isRead && headers['content-type'] !== 'application/json') {
    throw new Refused(415, 'Only JSON');
  }
}

function pathOf(url) {
  try {
    const path = decodeURIComponent(url.split('?')[0]);
    return path.endsWith('/') ? `${path}index.html` : path;
  } catch {
    throw new Refused(400, 'This is no address');
  }
}

/** The file with this path in a folder, or undefined when it leads out of it. */
function inside(folder, path) {
  const file = normalize(join(folder, path));
  return file.startsWith(folder + sep) ? file : undefined;
}

async function bodyOf(request) {
  const parts = [];
  let length = 0;
  for await (const part of request) {
    length += part.length;
    if (length <= MAX_BODY_BYTES) parts.push(part);
  }
  // Only now: whoever is still sending would not hear why.
  if (length > MAX_BODY_BYTES) throw new Refused(413, 'This is too large');
  if (length === 0) return {};
  try {
    return JSON.parse(Buffer.concat(parts));
  } catch {
    throw new Refused(400, 'This is no JSON');
  }
}
