// Reads the settings of every company the way a board does, and fails on anything that a
// board would have to leave out or replace. On a wall, only the browser console would say so.
//
//   npm run companies:check              every folder in companies/
//   npm run companies:check -- dotone    only that one
//
// npm run release does the same before it builds.
import { existsSync, readFileSync } from 'node:fs';
import { readdir, readFile } from 'node:fs/promises';
import { registerHooks } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import ts from 'typescript';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

// The parser of the board itself, and not a copy of its rules. Node can't read the app's
// TypeScript by itself: its imports have no file extension.
registerHooks({
  resolve(specifier, context, next) {
    if (specifier.startsWith('.') && context.parentURL?.endsWith('.ts')) {
      const found = ['.ts', '/index.ts']
        .map((end) => new URL(specifier + end, context.parentURL))
        .find((url) => existsSync(url));
      if (found) return { url: found.href, shortCircuit: true };
    }
    return next(specifier, context);
  },
  load(url, context, next) {
    if (!url.endsWith('.ts')) return next(url, context);
    const { outputText } = ts.transpileModule(readFileSync(new URL(url), 'utf8'), {
      compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
    });
    return { format: 'module', source: outputText, shortCircuit: true };
  },
});
const { parseConfig } = await import(
  pathToFileURL(join(root, 'src/app/core/config/app-config.ts')).href
);

/** The names of all companies: the folders in companies/. */
export async function findCompanies(folder) {
  const entries = await readdir(folder, { withFileTypes: true });
  return entries.filter((entry) => entry.isDirectory()).map((entry) => entry.name);
}

/** What is wrong with one company, a sentence each. */
export async function problemsOf(folder, name) {
  // The board refuses any other name in its address (isBoardName() in board-name.ts).
  if (!/^[\w-]+$/.test(name)) return ['use only letters, digits, - and _ in a folder name'];

  let file;
  try {
    file = JSON.parse(await readFile(join(folder, name, 'config.json'), 'utf8'));
  } catch (error) {
    if (error.code === 'ENOENT') return ['there is no config.json'];
    return [`config.json can't be read: ${error.message}`];
  }
  const problems = [];
  parseConfig(file, (problem) => problems.push(problem));
  return problems;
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
