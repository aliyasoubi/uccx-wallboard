// Builds the website with the boards, ready for a server.
//
//   npm run release              every company, each at /?board=<company>
//   npm run release -- dotone    only that company. Its board is at / as well
//
// Makes dist/wallboard-<company>-<version>.zip with the website, the settings of nginx and
// INSTALL.txt. The code is the same for every company: only the files from companies/ differ.
//
// The board editor makes the same file from a website that is already there
// (src/app/editor/release/).
import { spawnSync } from 'node:child_process';
import { copyFile, cp, readdir, readFile, writeFile } from 'node:fs/promises';
import { basename, dirname, join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { checkCompanies, findCompanies, readCompany } from './check-companies.mjs';
import { importFromApp } from './import-from-app.mjs';
import { suffixFor, versionOf } from './version.mjs';

const { allowApis, installText, nginxConf } = await importFromApp('editor/release/server.ts');
const { zip } = await importFromApp('editor/release/zip.ts');

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const folder = join(root, 'companies');
const company = process.argv[2];
const companies = await findCompanies(folder);

if (company && !companies.includes(company)) {
  console.error(`There is no company "${company}". Known: ${companies.join(', ')}`);
  process.exit(1);
}
const released = company ? [company] : companies;

// All that can be wrong comes before the build, so that a release that is not to be used is
// not even there.
if (!(await checkCompanies(folder, released))) process.exit(1);
const sites = await Promise.all(released.map((name) => readCompany(folder, name)));
let nginx;
try {
  nginx = nginxConf(sites);
} catch (error) {
  console.error(`companies/: ${error.message}`);
  process.exit(1);
}

const run = (...command) => {
  const { status } = spawnSync(process.execPath, command, { cwd: root, stdio: 'inherit' });
  if (status !== 0) process.exit(status ?? 1);
};
const output = join('dist', company ?? 'all');
const website = join(root, output, 'browser');

const number = await versionOf(root);
const suffix = suffixFor(root, number);
const version = number + suffix;
const define = `VERSION_SUFFIX='${suffix}'`;
run('node_modules/@angular/cli/bin/ng.js', 'build', '--output-path', output, '--define', define);

// For the editor: what a website of another company needs from this one. So before there is
// anything of a company in it.
const list = 'assets/release.json';
const files = [...(await filesIn(website)), list].filter((path) => path !== 'assets/config.json');
await writeFile(join(website, list), JSON.stringify({ files }, null, 2) + '\n');

const page = join(website, 'index.html');
await writeFile(page, allowApis(await readFile(page, 'utf8'), sites));
run('scripts/check-security.mjs', page);

for (const name of released) {
  await cp(join(folder, name), join(website, 'assets/boards', name), {
    recursive: true,
    // It says where the backend is, which is nobody's business but the web server's.
    filter: (path) => basename(path) !== 'server.json',
  });
}
if (company) {
  await copyFile(join(folder, company, 'config.json'), join(website, 'assets/config.json'));
}

const name = ['wallboard', company, version].filter(Boolean).join('-');
const content = new Map([
  [`${name}/nginx.conf`, Buffer.from(nginx)],
  [`${name}/INSTALL.txt`, Buffer.from(installText(sites, version, !!company))],
]);
for (const path of await filesIn(website)) {
  content.set(`${name}/website/${path}`, await readFile(join(website, path)));
}
await writeFile(join(root, 'dist', `${name}.zip`), zip(content));

if (suffix) console.log(`${version} is not a released version.`);
console.log(`Ready: dist/${name}.zip. INSTALL.txt in it says how to put it on a server.`);

/** With / between the folders, also on Windows. */
async function filesIn(directory) {
  const entries = await readdir(directory, { recursive: true, withFileTypes: true });
  return entries
    .filter((entry) => entry.isFile())
    .map((entry) => relative(directory, join(entry.parentPath, entry.name)))
    .map((path) => path.split(sep).join('/'))
    .sort();
}
