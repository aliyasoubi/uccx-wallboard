// Builds the website with the boards.
//
//   npm run release              every company, into dist/all/
//                                each board is at /?board=<company>
//   npm run release -- dotone    only that company, into dist/dotone/
//                                its board is at / as well
//
// The code is the same for every company: only the files from companies/ differ.
import { spawnSync } from 'node:child_process';
import { copyFile, cp, readdir } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const company = process.argv[2];
const folders = await readdir(join(root, 'companies'), { withFileTypes: true });
const companies = folders.filter((entry) => entry.isDirectory()).map((entry) => entry.name);

if (company && !companies.includes(company)) {
  console.error(`There is no company "${company}". Known: ${companies.join(', ')}`);
  process.exit(1);
}
// The board drops other characters from the name in the address (board-name.ts).
const unreachable = companies.filter((name) => /[^\w-]/.test(name));
if (unreachable.length > 0) {
  console.error(`Use only letters, digits, - and _ in a folder name: ${unreachable.join(', ')}`);
  process.exit(1);
}

const run = (...command) => {
  const { status } = spawnSync(process.execPath, command, { cwd: root, stdio: 'inherit' });
  if (status !== 0) process.exit(status ?? 1);
};
const output = join('dist', company ?? 'all');
const assets = join(root, output, 'browser/assets');

run('node_modules/@angular/cli/bin/ng.js', 'build', '--output-path', output);
run('scripts/check-security.mjs', join(output, 'browser/index.html'));

for (const name of company ? [company] : companies) {
  await cp(join(root, 'companies', name), join(assets, 'boards', name), { recursive: true });
}
if (company) {
  await copyFile(join(root, 'companies', company, 'config.json'), join(assets, 'config.json'));
}

console.log(`Ready: copy the content of ${output}/browser to the web server.`);
console.log(
  `Boards: ${(company ? [company] : companies).map((name) => `/?board=${name}`).join(' ')}`,
);
