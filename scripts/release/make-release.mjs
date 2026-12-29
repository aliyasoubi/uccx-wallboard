import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { buildApp } from '../build-app.mjs';
import { readCompany } from '../check-companies.mjs';
import { fullVersionOf } from '../version.mjs';
import { writeJson } from '../write-json.mjs';
import { dockerCompose, installText, nginxConf } from './web-server.mjs';
import { websiteOf } from './website.mjs';
import { zip } from './zip.mjs';

/**
 * Makes dist/wallboard-<company>-<version>.zip: the website of one company with all that its
 * server needs. Notes in companies/<company>/released.json what is in it.
 *
 * `build` makes the wallboard and says in which folder it is.
 */
export async function makeRelease(root, name, { build = buildWebsite, at = new Date() } = {}) {
  const company = await readCompany(join(root, 'companies'), name);
  // Before the build, so that a release that is not to be used is not even there.
  if (company.problems.length > 0) throw new Error(company.problems.join('\n'));

  const version = await fullVersionOf(root);
  const folders = { built: await build(root), company: join(root, 'companies', name) };
  const website = await websiteOf(company, folders, version);

  const top = `wallboard-${name}-${version}`;
  const files = new Map([
    [`${top}/INSTALL.txt`, Buffer.from(installText(company, version))],
    [`${top}/docker-compose.yml`, Buffer.from(dockerCompose(company))],
    [`${top}/nginx.conf`, Buffer.from(nginxConf(company))],
  ]);
  for (const [path, content] of website) files.set(`${top}/website/${path}`, content);

  const file = `${top}.zip`;
  await mkdir(join(root, 'dist'), { recursive: true });
  await writeFile(join(root, 'dist', file), zip(files, at));
  await writeJson(join(folders.company, 'released.json'), {
    version,
    date: at.toISOString(),
    config: JSON.parse(website.get('assets/config.json')),
    server: company.server,
  });
  return { version, file };
}

// Always anew, and never one that may be older than the code: this one goes to a company.
function buildWebsite(root) {
  return buildApp(root, 'wallboard');
}
