// Builds the board of one company, with its own settings, into dist/<company>/.
//
//   npm run release -- dotone
//
// The code is the same for every company: only assets/config.json differs.
import { spawnSync } from 'node:child_process';
import { copyFile, readdir } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const company = process.argv[2];
const companies = await readdir(join(root, 'companies'));

if (!companies.includes(company)) {
  console.error(`Which company? npm run release -- <company>\nKnown: ${companies.join(', ')}`);
  process.exit(1);
}

const run = (...command) => {
  const { status } = spawnSync(process.execPath, command, { cwd: root, stdio: 'inherit' });
  if (status !== 0) process.exit(status ?? 1);
};
const output = join('dist', company);

run('node_modules/@angular/cli/bin/ng.js', 'build', '--output-path', output);
run('scripts/check-security.mjs', join(output, 'browser/index.html'));
await copyFile(
  join(root, 'companies', company, 'config.json'),
  join(root, output, 'browser/assets/config.json'),
);
console.log(`Ready: copy the content of ${output}/browser to the web server of ${company}.`);
