// Lets a script use the code of the wallboard and the admin, so that there is no second copy
// of a rule. Node can't read their TypeScript by itself: its imports have no file extension.
import { existsSync, readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import ts from 'typescript';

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

/** Only for files without Angular in them. The path starts in src/. */
export function importSource(path) {
  return import(new URL(`../src/${path}`, import.meta.url).href);
}
