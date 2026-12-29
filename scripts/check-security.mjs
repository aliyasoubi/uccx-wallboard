// Checks the built page against its own Content-Security-Policy, which allows
// no inline scripts and nothing from other servers. The browser would only
// block such a thing at runtime, leaving a blank or unstyled board.
//
//   npm run build && npm run security:check
//
// A release checks its own page as well (release/website.mjs).
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

/** What is wrong with a built page. */
export function problemsIn(page) {
  const html = page.replace(/<!--[\s\S]*?-->/g, '');
  const tags = (name) => html.match(new RegExp(`<${name}\\b[^>]*>`, 'g')) ?? [];
  const policy = tags('meta').find((tag) => tag.includes('Content-Security-Policy')) ?? '';

  return [
    [!policy, 'there is no Content-Security-Policy'],
    [/script-src[^;]*'unsafe-/.test(policy), 'the policy allows unsafe scripts'],
    [tags('script').some((tag) => !/\ssrc=/.test(tag)), 'there is an inline script'],
    [tags('script').some((tag) => !/\sintegrity=/.test(tag)), 'a script has no integrity hash'],
    [/<[^>]+\son\w+=/.test(html), 'there is an inline event handler'],
    [/(?:src|href)="(?:https?:)?\/\//.test(html), 'something loads from another server'],
  ].flatMap(([failed, message]) => (failed ? [message] : []));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const paths = ['dist/wallboard/index.html', 'dist/admin/index.html'];
  for (const path of paths) {
    const problems = problemsIn(await readFile(path, 'utf8'));
    if (problems.length > 0) {
      console.error(`${path}: ${problems.join('; ')}.`);
      process.exit(1);
    }
  }
  console.log('The built pages follow their security policy.');
}
