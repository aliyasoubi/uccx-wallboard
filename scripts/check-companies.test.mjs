import assert from 'node:assert/strict';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, mock, test } from 'node:test';
import { checkCompanies, findCompanies, problemsOf, readCompany } from './check-companies.mjs';

let folder;
before(async () => (folder = await mkdtemp(join(tmpdir(), 'companies-'))));
after(() => rm(folder, { recursive: true }));

async function add(name, content) {
  await mkdir(join(folder, name), { recursive: true });
  if (content !== undefined) await writeFile(join(folder, name, 'config.json'), content);
}

const CASES = [
  ['fine', '{ "title": "Fine", "board": { "columns": [{ "rows": ["sla"] }] } }', null],
  ['empty', undefined, /no config\.json/],
  ['cut-off', '{ "title": ', /can't be read/],
  ['a-list', '[]', /object in braces/],
  ['no-cards', '{ "board": { "columns": [{ "rows": ["slaa"] }] } }', /no modules to show/],
  ['misspelled', '{ "titel": "Oops" }', /titel is not known/],
  ['too-slow', '{ "pollIntervalMs": 2147483648 }', /pollIntervalMs/],
  ['dot.one', '{}', /folder name/],
];

for (const [name, content, expected] of CASES) {
  test(`${expected ? 'refuses' : 'accepts'} the company "${name}"`, async () => {
    await add(name, content);
    const problems = await problemsOf(folder, name);
    if (expected) assert.match(problems.join('\n'), expected);
    else assert.deepEqual(problems, []);
  });
}

test('reads what the web server has to know, and finds the mistakes in it', async () => {
  await add('fine', '{}');
  const write = (content) => writeFile(join(folder, 'fine', 'server.json'), content);
  try {
    assert.equal((await readCompany(folder, 'fine')).server.backend, '');
    await write('{ "backend": "http://10.0.0.5:8080/api" }');
    const { server, problems } = await readCompany(folder, 'fine');
    assert.deepEqual([server.backend, problems], ['http://10.0.0.5:8080/api', []]);
    await write('{ "backend": "10.0.0.5; }" }');
    assert.match((await problemsOf(folder, 'fine')).join(), /backend has to be like/);
    await write('{');
    assert.match((await problemsOf(folder, 'fine')).join(), /server\.json can't be read/);
  } finally {
    await rm(join(folder, 'fine', 'server.json'), { force: true });
  }
});

test('finds every company by itself, and fails for all when one is broken', async (t) => {
  const error = mock.method(console, 'error', () => undefined);
  t.after(() => error.mock.restore());
  const names = await findCompanies(folder);
  assert.deepEqual(names.sort(), CASES.map(([name]) => name).sort());
  assert.equal(await checkCompanies(folder, ['fine']), true);
  assert.equal(await checkCompanies(folder, names), false);
  assert.match(error.mock.calls[0].arguments[0], /^companies\//);
});
