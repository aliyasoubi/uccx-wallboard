import assert from 'node:assert/strict';
import { mkdir, mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { createServer, request } from 'node:http';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterEach, beforeEach, test } from 'node:test';
import { unzip } from '../testing/unzip.mjs';
import { createAdminServer } from './server.mjs';

const PAGE = `<html><head><meta http-equiv="Content-Security-Policy" content="connect-src 'self'"/></head></html>`;
const CONFIG = { title: 'Acme', apiBaseUrl: '/api' };
const NO_SERVER = { backend: '', domain: '' };

let root;
let servers;
let port;

const put = async (path, content) => {
  const file = join(root, path);
  await mkdir(dirname(file), { recursive: true });
  await writeFile(file, typeof content === 'object' ? JSON.stringify(content) : content);
};
const read = async (path) => JSON.parse(await readFile(join(root, path), 'utf8'));
const listen = async (server) => {
  servers.push(server);
  await new Promise((done) => server.listen(0, '127.0.0.1', done));
  return server.address().port;
};

/** A request with exactly these headers, and what comes back. */
const ask = (method, path, body, headers = {}) =>
  new Promise((resolve, reject) => {
    const content = typeof body === 'object' ? JSON.stringify(body) : (body ?? '');
    const usual = { 'Content-Type': 'application/json', 'Content-Length': content.length };
    const options = { method, path, port, host: '127.0.0.1', headers: { ...usual, ...headers } };
    const sent = request(options, async (response) => {
      const content = Buffer.concat(await response.toArray());
      const isJson = response.headers['content-type']?.includes('json');
      const { statusCode: status, headers } = response;
      resolve({ status, headers, content, body: isJson ? JSON.parse(content) : undefined });
    });
    sent.on('error', reject);
    sent.end(content);
  });
const acme = async () =>
  (await ask('GET', '/api/companies')).body.companies.find(({ name }) => name === 'acme');

beforeEach(async () => {
  root = await mkdtemp(join(tmpdir(), 'admin-'));
  servers = [];
  await put('package.json', { version: '2.1.0' });
  await put('companies/acme/config.json', CONFIG);
  await put('pages/admin/index.html', '<h1>Admin</h1>');
  await put('pages/preview/index.html', '<h1>Board</h1>');
  await put('built/index.html', PAGE);
  const server = createAdminServer({
    root,
    pages: { admin: join(root, 'pages/admin'), preview: join(root, 'pages/preview') },
    releases: { build: async () => join(root, 'built') },
  });
  port = await listen(server);
});
afterEach(async () => {
  for (const server of servers) {
    server.closeAllConnections();
    await new Promise((done) => server.close(done));
  }
  await rm(root, { recursive: true });
});

test('it lists the companies with their files, and the version of the code', async () => {
  await put('companies/broken/config.json', '{');
  const { body } = await ask('GET', '/api/companies');
  assert.equal(body.version, '2.1.0+unknown');
  const [first, broken] = body.companies;
  assert.deepEqual([first.name, first.config], ['acme', CONFIG]);
  assert.equal('server' in first || 'released' in first, false);
  assert.deepEqual([broken.name, broken.config], ['broken', null]);
});

test('it saves the settings, in the format of this repository', async () => {
  const { revision } = await acme();
  const config = { ...CONFIG, title: 'New' };
  const server = { ...NO_SERVER, backend: 'http://10.0.0.5' };
  const saved = await ask('PUT', '/api/companies/acme', { config, server, revision });
  assert.deepEqual([saved.status, saved.body.config], [200, config]);
  assert.notEqual(saved.body.revision, revision);
  assert.equal(
    await readFile(join(root, 'companies/acme/config.json'), 'utf8'),
    '{ "title": "New", "apiBaseUrl": "/api" }\n',
  );
  assert.deepEqual(await read('companies/acme/server.json'), server);

  // Nothing is left of a file with nothing in it.
  const next = { config, server: NO_SERVER, revision: saved.body.revision };
  assert.equal((await ask('PUT', '/api/companies/acme', next)).status, 200);
  assert.deepEqual(await readdir(join(root, 'companies/acme')), ['config.json']);
});

test('it does not write over what was changed outside the admin', async () => {
  const { revision } = await acme();
  await put('companies/acme/config.json', { title: 'By hand' });
  const change = { config: CONFIG, server: NO_SERVER, revision };
  const { status, body } = await ask('PUT', '/api/companies/acme', change);
  assert.deepEqual([status, /changed outside the admin/.test(body.error)], [409, true]);
  assert.deepEqual(await read('companies/acme/config.json'), { title: 'By hand' });
});

test('it adds a company, also with the pictures of another one', async () => {
  await put('companies/acme/logo.svg', '<svg />');
  await put('companies/acme/server.json', { backend: 'http://10.0.0.5' });
  const { status, body } = await ask('POST', '/api/companies/other', {
    config: CONFIG,
    from: 'acme',
  });
  assert.deepEqual([status, body.name], [200, 'other']);
  assert.deepEqual((await readdir(join(root, 'companies/other'))).sort(), [
    'config.json',
    'logo.svg',
  ]);
});

const NOT_ADDED = [
  ['a name that is taken', 'ACME', { config: CONFIG }, 409],
  ['a name that leads elsewhere', '..%2Fother', { config: CONFIG }, 404],
  ['a name with a space', 'a%20b', { config: CONFIG }, 400],
  ['no settings', 'other', {}, 400],
];
for (const [what, name, body, expected] of NOT_ADDED) {
  test(`it adds no company with ${what}`, async () => {
    assert.equal((await ask('POST', `/api/companies/${name}`, body)).status, expected);
    assert.deepEqual(await readdir(join(root, 'companies')), ['acme']);
  });
}

test('a company that is removed is still in dist/deleted', async () => {
  assert.equal((await ask('DELETE', '/api/companies/acme', {})).status, 200);
  assert.deepEqual(await readdir(join(root, 'companies')), []);
  const [kept] = await readdir(join(root, 'dist/deleted'));
  assert.match(kept, /^acme-\d{14}$/);
  assert.equal((await ask('DELETE', '/api/companies/acme', {})).status, 404);
});

test('it makes a release to download, and says why it could not', async () => {
  const { body } = await ask('POST', '/api/companies/acme/release', {});
  assert.equal(body.company.released.version, '2.1.0+unknown');
  const { status, headers, content } = await ask('GET', `/releases/${body.file}`);
  assert.deepEqual([status, headers['content-disposition']], [200, 'attachment']);
  assert.ok(unzip(content).size > 3);

  await put('companies/acme/config.json', { titel: 'Oops' });
  const failed = await ask('POST', '/api/companies/acme/release', {});
  assert.equal(failed.status, 500);
  assert.match(failed.body.error, /titel is not known/);
});

test('the preview shows the draft, and the saved settings without one', async () => {
  const path = '/preview/assets/boards/acme/config.json';
  assert.equal((await ask('GET', '/preview/?board=acme')).content.toString(), '<h1>Board</h1>');
  assert.deepEqual((await ask('GET', path)).body, CONFIG);
  await ask('PUT', '/api/preview/acme', { config: { title: 'Draft' } });
  assert.deepEqual((await ask('GET', path)).body, { title: 'Draft' });
  assert.deepEqual(await read('companies/acme/config.json'), CONFIG);

  await put('companies/acme/logo.svg', '<svg />');
  await put('companies/acme/server.json', { backend: 'http://10.0.0.5' });
  assert.equal((await ask('GET', '/preview/assets/boards/acme/logo.svg')).status, 200);
  assert.equal((await ask('GET', '/preview/assets/boards/acme/server.json')).status, 404);
});

test('it shows its pages, and no other file of this computer', async () => {
  assert.equal((await ask('GET', '/')).content.toString(), '<h1>Admin</h1>');
  await put('secret.txt', 'secret');
  for (const path of [
    '/../../secret.txt',
    '/..%2F..%2Fsecret.txt',
    '/preview/..%2F..%2F..%2Fsecret.txt',
    '/preview/assets/boards/..%2F..%2F..%2Fsecret/config.json',
    '/releases/..%2F..%2Fsecret.txt',
    '/%E0%A4%A',
  ]) {
    const { status, content } = await ask('GET', path);
    assert.ok([400, 404].includes(status), path);
    assert.doesNotMatch(content.toString(), /secret$/);
  }
});

const STRANGERS = [
  ['another website', 'POST', { Origin: 'https://evil.example' }, 403],
  ['another website, as the browser says', 'POST', { 'Sec-Fetch-Site': 'cross-site' }, 403],
  ['another website that only wants to look', 'GET', { 'Sec-Fetch-Site': 'cross-site' }, 403],
  ['a name that leads to this computer', 'GET', { Host: 'evil.example' }, 403],
  ['a form', 'POST', { 'Content-Type': 'text/plain' }, 415],
];
for (const [who, method, headers, expected] of STRANGERS) {
  test(`it refuses ${who}`, async () => {
    const path = method === 'GET' ? '/api/companies' : '/api/companies/other';
    assert.equal((await ask(method, path, { config: CONFIG }, headers)).status, expected);
    assert.deepEqual(await readdir(join(root, 'companies')), ['acme']);
  });
}

test('it refuses what is too large or no JSON', async () => {
  assert.equal((await ask('PUT', '/api/preview/acme', '{')).status, 400);
  assert.equal((await ask('PUT', '/api/preview/acme', ' '.repeat(3_000_000))).status, 413);
  assert.equal((await ask('GET', '/api/nothing')).status, 404);
  assert.equal((await ask('POST', '/', {})).status, 405);
});

test('it asks the API of a company for the data of its board', async () => {
  const asked = [];
  const api = await listen(
    createServer((incoming, response) => {
      asked.push(incoming.url);
      if (incoming.url === '/v1/csqs') return response.end('<html>');
      if (incoming.url === '/v1/people') return; // never answers
      response.setHeader('Access-Control-Allow-Origin', '*');
      response.end('[]');
    }),
  );
  const config = {
    ...CONFIG,
    requestTimeoutMs: 1000,
    paths: { agents: '/people', agentStateSummary: '/counts' },
  };
  const wanted = ['queues', 'agents', 'agentStateSummary', 'unknown'];
  const test = async (changes, server) =>
    (await ask('POST', '/api/connection', { config: { ...config, ...changes }, server, wanted }))
      .body;

  const answers = await test({}, { backend: `http://127.0.0.1:${api}/v1/` });
  const byKey = new Map(answers.map((answer) => [answer.key, answer]));
  assert.deepEqual(asked.sort(), ['/v1/counts', '/v1/csqs', '/v1/people']);
  assert.equal(byKey.get('queues').problem, 'The answer is not JSON');
  assert.equal(byKey.get('agents').problem, 'No answer within 1 seconds');
  const { status, body, url } = byKey.get('agentStateSummary');
  assert.deepEqual([status, body, url], [200, [], `http://127.0.0.1:${api}/v1/counts`]);

  // The screens ask it themselves here, so it has to allow that.
  const paths = { agents: '/counts', agentStateSummary: '/counts' };
  const direct = await test({ paths, apiBaseUrl: `http://127.0.0.1:${api}/v1` }, NO_SERVER);
  assert.deepEqual(direct.map(({ key, isOpen }) => [key, isOpen]).sort(), [
    ['agentStateSummary', true],
    ['agents', true],
    ['queues', false],
  ]);
  const [nobody] = await test({ apiBaseUrl: 'http://127.0.0.1:9' }, NO_SERVER);
  assert.match(nobody.problem, /Nothing answers|bad port/);
  assert.match((await test({}, NO_SERVER)).error, /address of the API/);
});
