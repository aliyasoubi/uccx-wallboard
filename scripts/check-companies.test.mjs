import assert from 'node:assert/strict';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, mock, test } from 'node:test';
import { checkCompanies, findCompanies, problemsOf } from './check-companies.mjs';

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

test('finds every company by itself, and fails for all when one is broken', async (t) => {
  const error = mock.method(console, 'error', () => undefined);
  t.after(() => error.mock.restore());
  const names = await findCompanies(folder);
  assert.deepEqual(names.sort(), CASES.map(([name]) => name).sort());
  assert.equal(await checkCompanies(folder, ['fine']), true);
  assert.equal(await checkCompanies(folder, names), false);
  assert.match(error.mock.calls[0].arguments[0], /^companies\//);
});
