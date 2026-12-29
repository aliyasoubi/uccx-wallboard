// Reads the settings of every company the way a board does, and fails on anything that a
// board would have to leave out or replace. On a wall, only the browser console would say so.
//
//   npm run companies:check              every folder in companies/
//   npm run companies:check -- dotone    only that one
//
// A release does the same before it builds.
import { readdir, readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { importSource } from './import-source.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
// The parsers of the wallboard and the admin, and not a copy of their rules.
const { parseConfig } = await importSource('app/core/config/app-config.ts');
const { parseServer } = await importSource('admin/companies/server-settings.ts');

/** The names of all companies: the folders in companies/. */
export async function findCompanies(folder) {
  const entries = await readdir(folder, { withFileTypes: true });
  return entries.filter((entry) => entry.isDirectory()).map((entry) => entry.name);
}

/** Whether a company can have this name. The board refuses any other in its address
 * (isBoardName() in board-name.ts), and no such name leads out of the folder. */
export function isCompanyName(name) {
  return typeof name === 'string' && /^[\w-]+$/.test(name);
}

/** What a release needs to know about a company: the settings of its board and of its web
 * server (server.json, which it doesn't need to have), and what is wrong with them. */
export async function readCompany(folder, name) {
  if (!isCompanyName(name)) {
    return { problems: ['use only letters, digits, - and _ in a folder name'] };
  }
  const problems = [];
  const read = async (file, parse, isOptional) => {
    let content;
    try {
      content = JSON.parse(await readFile(join(folder, name, file), 'utf8'));
    } catch (error) {
      if (error.code === 'ENOENT' && isOptional) return parse({}, () => undefined);
      const isMissing = error.code === 'ENOENT';
      problems.push(isMissing ? `there is no ${file}` : `${file} can't be read: ${error.message}`);
      return undefined;
    }
    return parse(content, (problem) => problems.push(problem));
  };
  const config = await read('config.json', parseConfig);
  const server = await read('server.json', parseServer, true);
  return { name, config, server, problems };
}

/** What is wrong with one company, a sentence each. */
export async function problemsOf(folder, name) {
  return (await readCompany(folder, name)).problems;
}

/** Whether all of these companies are fine. Says what is wrong with the others. */
export async function checkCompanies(folder, names) {
  let isFine = true;
  for (const name of names) {
    for (const problem of await problemsOf(folder, name)) {
      console.error(`companies/${name}: ${problem}`);
      isFine = false;
    }
  }
  return isFine;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const folder = join(root, 'companies');
  const all = await findCompanies(folder);
  const names = process.argv[2] ? [process.argv[2]] : all;
  if (!(await checkCompanies(folder, names))) process.exit(1);
  console.log(`The settings of ${names.join(', ')} are fine.`);
}
