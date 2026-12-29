// Runs `ng build`, for the admin's server and for a release.
import { spawn } from 'node:child_process';
import { readdir, stat } from 'node:fs/promises';
import { join } from 'node:path';

/** What can be built, with its options and the folder that it ends up in (angular.json). */
const BUILDS = {
  wallboard: { options: ['wallboard'], output: 'dist/wallboard' },
  // The wallboard with sample numbers.
  preview: { options: ['wallboard', '--configuration', 'preview'], output: 'dist/preview' },
  admin: { options: ['admin'], output: 'dist/admin' },
};
// Everything that a build is made of.
const SOURCES = ['src', 'angular.json', 'package-lock.json', 'tsconfig.json', 'tsconfig.app.json'];

/** Builds it and gives the folder with the result. Fails with what the build had to say. */
export async function buildApp(root, name) {
  const { options, output } = BUILDS[name];
  const ng = join(root, 'node_modules/@angular/cli/bin/ng.js');
  const child = spawn(process.execPath, [ng, 'build', ...options], { cwd: root });
  const said = [];
  child.stdout.on('data', (text) => said.push(text));
  child.stderr.on('data', (text) => said.push(text));
  const code = await new Promise((resolve, reject) => {
    child.on('error', reject);
    child.on('close', resolve);
  });
  if (code !== 0) throw new Error(`The build failed.\n${Buffer.concat(said)}`);
  return join(root, output);
}

/** The same, but only when something has changed since the last build. */
export async function buildIfNeeded(root, name) {
  const folder = join(root, BUILDS[name].output);
  const page = join(folder, 'index.html');
  const [built, changed] = await Promise.all([
    stat(page).then(
      ({ mtimeMs }) => mtimeMs,
      () => 0,
    ),
    newestIn(SOURCES.map((path) => join(root, path))),
  ]);
  return built > changed ? folder : buildApp(root, name);
}

/** When any of these was changed last. The time of a folder tells when a file in it came or
 * went. */
async function newestIn(paths) {
  const times = await Promise.all(
    paths.map(async (path) => {
      const about = await stat(path);
      if (!about.isDirectory()) return about.mtimeMs;
      const entries = await readdir(path, { recursive: true });
      const inside = await Promise.all(entries.map((entry) => stat(join(path, entry))));
      return Math.max(about.mtimeMs, ...inside.map(({ mtimeMs }) => mtimeMs));
    }),
  );
  return Math.max(...times);
}
