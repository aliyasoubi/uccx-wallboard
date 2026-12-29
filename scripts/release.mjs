// Makes the release of one company: its website, and all that a server needs to show it. The
// admin does the same with a click (npm run admin).
//
//   npm run release -- dotone
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { findCompanies } from './check-companies.mjs';
import { makeRelease } from './release/make-release.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const name = process.argv[2];
const companies = await findCompanies(join(root, 'companies'));

if (!companies.includes(name)) {
  console.error(`Say for which company: npm run release -- <company>`);
  console.error(`Known: ${companies.join(', ')}`);
  process.exit(1);
}
try {
  const { version, file } = await makeRelease(root, name);
  if (version.includes('+')) console.log(`${version} is not a released version of the code.`);
  console.log(`Ready: dist/${file}. INSTALL.txt in it says how to put it on a server.`);
} catch (error) {
  console.error(`companies/${name}: ${error.message}`);
  process.exit(1);
}
