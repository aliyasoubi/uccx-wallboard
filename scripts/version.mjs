// The version is in package.json, and a release is a git tag with the same number: v2.1.0
// for 2.1.0. `npm version` changes both at once.
//
//   node scripts/version.mjs v2.1.0    fails unless this commit is that release
import { execFileSync } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

export async function versionOf(folder) {
  return JSON.parse(await readFile(join(folder, 'package.json'), 'utf8')).version;
}

// The version is that of the code. The settings of the companies change all the time, and are
// in the release of their own company anyway (released.json).
const CODE = ['--', '.', ':(exclude)companies'];

/** What a build of this folder puts behind the version. Nothing for exactly the code of the
 * version's tag, and otherwise the commit, so that it can't pass for that version. */
export function suffixFor(folder, version) {
  const git = (...command) =>
    execFileSync('git', command, { cwd: folder, encoding: 'utf8', stdio: 'pipe' }).trim();
  try {
    const isChanged = git('status', '--porcelain', ...CODE) !== '';
    const tag = `v${version}`;
    const isTagged =
      git('tag', '--list', tag) === tag && git('diff', '--name-only', tag, 'HEAD', ...CODE) === '';
    if (isTagged && !isChanged) return '';
    return `+${git('rev-parse', '--short', 'HEAD')}${isChanged ? '.changed' : ''}`;
  } catch {
    return '+unknown'; // no git, or a copy without its history
  }
}

/** The version with that suffix, such as 2.1.0 or 2.1.0+1a2b3c4. */
export async function fullVersionOf(folder) {
  const version = await versionOf(folder);
  return version + suffixFor(folder, version);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const root = join(dirname(fileURLToPath(import.meta.url)), '..');
  const tag = process.argv[2];
  const built = `v${await fullVersionOf(root)}`;
  if (tag !== built) {
    console.error(
      `This is ${built}, and not the release ${tag}. Make releases with "npm version".`,
    );
    process.exit(1);
  }
  console.log(`This is the release ${tag}.`);
}
