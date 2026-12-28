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

/** What a build of this folder puts behind the version. Nothing for exactly the files of the
 * release's tag, and otherwise the commit, so that it can't pass for the release. */
export function suffixFor(folder, version) {
  const git = (...command) =>
    execFileSync('git', command, { cwd: folder, encoding: 'utf8', stdio: 'pipe' }).trim();
  try {
    const isChanged = git('status', '--porcelain') !== '';
    const isTagged = git('tag', '--points-at', 'HEAD').split('\n').includes(`v${version}`);
    if (isTagged && !isChanged) return '';
    return `+${git('rev-parse', '--short', 'HEAD')}${isChanged ? '.changed' : ''}`;
  } catch {
    return '+unknown'; // no git, or a copy without its history
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const root = join(dirname(fileURLToPath(import.meta.url)), '..');
  const tag = process.argv[2];
  const version = await versionOf(root);
  const built = `v${version}${suffixFor(root, version)}`;
  if (tag !== built) {
    console.error(
      `This is ${built}, and not the release ${tag}. Make releases with "npm version".`,
    );
    process.exit(1);
  }
  console.log(`This is the release ${tag}.`);
}
