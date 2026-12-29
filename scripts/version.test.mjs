import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, test } from 'node:test';
import { fullVersionOf, suffixFor } from './version.mjs';

let folder;
const git = (...command) =>
  execFileSync('git', ['-c', 'user.name=Test', '-c', 'user.email=test@example.com', ...command], {
    cwd: folder,
    encoding: 'utf8',
    stdio: 'pipe',
  }).trim();
const commit = () => git('-c', 'commit.gpgsign=false', 'commit', '--allow-empty', '-m', 'x');
const tag = (name) => git('-c', 'tag.gpgsign=false', 'tag', '-a', name, '-m', name);

before(async () => {
  folder = await mkdtemp(join(tmpdir(), 'version-'));
  await writeFile(join(folder, 'package.json'), '{ "version": "2.1.0" }');
});
after(() => rm(folder, { recursive: true }));

// In this order: each one goes on from the last.
test('a build says which version it is', async (t) => {
  await t.test('and that nobody knows, without git', () => {
    assert.equal(suffixFor(folder, '2.1.0'), '+unknown');
  });

  await t.test('and the commit, without a tag', () => {
    git('init', '-q');
    git('add', '.');
    commit();
    assert.equal(suffixFor(folder, '2.1.0'), `+${git('rev-parse', '--short', 'HEAD')}`);
  });

  await t.test('and the commit, with the tag of another version', () => {
    tag('v2.0.0');
    assert.match(suffixFor(folder, '2.1.0'), /^\+[0-9a-f]+$/);
  });

  await t.test('and nothing else, on its own tag', async () => {
    tag('v2.1.0');
    assert.equal(await fullVersionOf(folder), '2.1.0');
  });

  await t.test('and that something was changed after the tag', async () => {
    await writeFile(join(folder, 'new.json'), '{}');
    assert.match(suffixFor(folder, '2.1.0'), /^\+[0-9a-f]+\.changed$/);
    await rm(join(folder, 'new.json'));
  });

  await t.test('and nothing about the settings of a company, which are not the code', async () => {
    await mkdir(join(folder, 'companies/acme'), { recursive: true });
    await writeFile(join(folder, 'companies/acme/config.json'), '{}');
    assert.equal(suffixFor(folder, '2.1.0'), '');
    git('add', '.');
    commit();
    assert.equal(suffixFor(folder, '2.1.0'), '');
  });

  await t.test('and the commit again, once the code goes on', async () => {
    await writeFile(join(folder, 'new.json'), '{}');
    git('add', '.');
    commit();
    assert.match(suffixFor(folder, '2.1.0'), /^\+[0-9a-f]+$/);
  });
});
