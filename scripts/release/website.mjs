// Turns the wallboard as it was built into the website of one company.
import { readdir, readFile } from 'node:fs/promises';
import { join, relative, sep } from 'node:path';
import { problemsIn } from '../check-security.mjs';
import { importSource } from '../import-source.mjs';

const { serverOf } = await importSource('app/core/config/address.ts');

const PICTURE = /\.(svg|png|jpe?g|webp|gif)$/i;

/** Every file of the website by its path. Of the company's own files only its settings and
 * its pictures are in it: the others are nobody's business. */
export async function websiteOf({ name, config }, { built, company }, version) {
  const files = await filesIn(built);
  const page = files.get('index.html').toString();
  files.set('index.html', Buffer.from(allowApi(withVersion(page, version), config.apiBaseUrl)));

  for (const [path, content] of await filesIn(company)) {
    if (path === 'config.json') files.set('assets/config.json', content);
    else if (PICTURE.test(path)) files.set(`assets/boards/${name}/${path}`, content);
  }
  const problems = problemsOfWebsite(files, name);
  if (problems.length > 0)
    throw new Error(`The website is not fit for use: ${problems.join('; ')}`);
  return files;
}

/** Nothing on the board says it, but whoever helps a company has to be able to find out. */
function withVersion(page, version) {
  return page.replace('</head>', `<meta name="version" content="${version}">\n</head>`);
}

/** The page of the website, with leave to ask this API and no other server. */
export function allowApi(page, apiBaseUrl) {
  const policy = ["connect-src 'self'", serverOf(apiBaseUrl)].filter(Boolean).join(' ');
  const changed = page.replace(/connect-src 'self'[^;"]*/, policy);
  if (!changed.includes(policy)) throw new Error('index.html has no security policy');
  return changed;
}

// A company gets its wallboard and nothing else: not the admin that made it, no sample
// numbers, and nothing of another company.
export function problemsOfWebsite(files, name) {
  const problems = problemsIn(files.get('index.html').toString());
  for (const [path, content] of files) {
    const isForeign =
      /(^|\/)(fixtures\/|server\.json|released\.json)/.test(path) ||
      (path.startsWith('assets/boards/') && !path.startsWith(`assets/boards/${name}/`));
    if (isForeign) problems.push(`it has ${path}`);
    if (/\.js$/.test(path) && /app-admin|assets\/fixtures/.test(content)) {
      problems.push(`${path} has code of the admin or the samples`);
    }
  }
  return problems;
}

/** With / between the folders, also on Windows. */
async function filesIn(folder) {
  const entries = await readdir(folder, { recursive: true, withFileTypes: true });
  const paths = entries
    .filter((entry) => entry.isFile())
    .map((entry) => relative(folder, join(entry.parentPath, entry.name)))
    .sort();
  const files = new Map();
  for (const path of paths) {
    files.set(path.split(sep).join('/'), await readFile(join(folder, path)));
  }
  return files;
}
