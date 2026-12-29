import assert from 'node:assert/strict';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterEach, beforeEach, test } from 'node:test';
import { unzip } from '../testing/unzip.mjs';
import { makeRelease } from './make-release.mjs';

const PAGE = `<html><head><meta http-equiv="Content-Security-Policy"
  content="script-src 'self'; connect-src 'self'; base-uri 'self'" /></head>
  <body><script src="main.js" integrity="sha384-x"></script></body></html>`;
const at = new Date('2026-12-28T10:00:00Z');

let root;
const put = async (path, content) => {
  await mkdir(dirname(join(root, path)), { recursive: true });
  await writeFile(
    join(root, path),
    typeof content === 'string' ? content : JSON.stringify(content),
  );
};
const build = async () => join(root, 'dist/wallboard');
const make = (name = 'acme') => makeRelease(root, name, { build, at });
const contentOf = async (file) => {
  const files = unzip(await readFile(join(root, 'dist', file)));
  const top = file.replace('.zip', '/');
  assert.ok([...files.keys()].every((path) => path.startsWith(top)));
  return new Map(
    [...files].map(([path, { content }]) => [path.replace(top, ''), content.toString()]),
  );
};

beforeEach(async () => {
  root = await mkdtemp(join(tmpdir(), 'release-'));
  await put('package.json', { version: '2.1.0' });
  await put('dist/wallboard/index.html', PAGE);
  await put('dist/wallboard/main.js', 'start()');
  await put('dist/wallboard/assets/config.json', { title: 'Not a company' });
  await put('companies/acme/config.json', { title: 'Acme', apiBaseUrl: '/api' });
});
afterEach(() => rm(root, { recursive: true }));

test('a release has the wallboard of its company, ready to start', async () => {
  await put('companies/acme/server.json', { backend: 'http://10.0.0.5:8080/v1' });
  await put('companies/acme/pictures/logo.svg', '<svg />');
  const { version, file } = await make();

  assert.equal(version, '2.1.0+unknown'); // there is no git here
  assert.equal(file, 'wallboard-acme-2.1.0+unknown.zip');
  const files = await contentOf(file);
  assert.deepEqual([...files.keys()].sort(), [
    'INSTALL.txt',
    'docker-compose.yml',
    'nginx.conf',
    'website/assets/boards/acme/pictures/logo.svg',
    'website/assets/config.json',
    'website/index.html',
    'website/main.js',
  ]);
  assert.equal(JSON.parse(files.get('website/assets/config.json')).title, 'Acme');
  assert.match(files.get('nginx.conf'), /proxy_pass http:\/\/10\.0\.0\.5:8080\/v1\//);
  assert.match(files.get('website/index.html'), /<meta name="version" content="2\.1\.0\+unknown">/);
});

// The company would see that there is more than a wallboard, or read what it shouldn't.
test('nothing else of the company is on its website', async () => {
  await put('companies/acme/server.json', { backend: 'http://10.0.0.5:8080' });
  await put('companies/acme/notes.txt', 'Call them back');
  const { file } = await make();
  await make(); // now with released.json from the one before
  const website = [...(await contentOf(file))].filter(([path]) => path.startsWith('website/'));
  assert.equal(website.length, 3);
  assert.doesNotMatch(JSON.stringify(website), /10\.0\.0\.5|Call them back/);
});

test('it is noted what was released', async () => {
  await make();
  const note = JSON.parse(await readFile(join(root, 'companies/acme/released.json'), 'utf8'));
  assert.deepEqual(note, {
    version: '2.1.0+unknown',
    date: at.toISOString(),
    config: { title: 'Acme', apiBaseUrl: '/api' },
    server: { backend: '', domain: '' },
  });
});

test('the page may only ask the API of this company', async () => {
  await put('companies/acme/config.json', { apiBaseUrl: 'https://api.acme.example/v1' });
  const page = (await contentOf((await make()).file)).get('website/index.html');
  assert.match(page, /connect-src 'self' https:\/\/api\.acme\.example; base-uri/);
});

const REFUSED = [
  ['samples', 'dist/wallboard/assets/fixtures/Agents.json', '[]', /has assets\/fixtures/],
  ['the admin', 'dist/wallboard/chunk.js', 'selectors:[["app-admin"]]', /code of the admin/],
  ['another company', 'dist/wallboard/assets/boards/other/config.json', '{}', /boards\/other/],
  ['an unsafe page', 'dist/wallboard/index.html', '<script>1</script>', /security policy/],
];
for (const [what, path, content, expected] of REFUSED) {
  test(`there is no release with ${what} in it`, async () => {
    await put(path, content);
    await assert.rejects(make(), expected);
    await assert.rejects(readFile(join(root, 'companies/acme/released.json')));
  });
}

test('there is no release with a mistake in the settings', async () => {
  await put('companies/acme/config.json', { titel: 'Acme' });
  await assert.rejects(make(), /titel is not known/);
  await assert.rejects(make('unknown'), /no config\.json/);
});
