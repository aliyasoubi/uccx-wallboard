// Checks the built page against its own Content-Security-Policy, which allows
// no inline scripts and nothing from other servers. The browser would only
// block such a thing at runtime, leaving a blank or unstyled board.
//
//   npm run build && npm run security:check
import { readFile } from 'node:fs/promises';

const path = process.argv[2] ?? 'dist/cccx-dashboard/browser/index.html';
const html = (await readFile(path, 'utf8')).replace(/<!--[\s\S]*?-->/g, '');

const tags = (name) => html.match(new RegExp(`<${name}\\b[^>]*>`, 'g')) ?? [];
const policy = tags('meta').find((tag) => tag.includes('Content-Security-Policy')) ?? '';

const problems = [
  [!policy, 'there is no Content-Security-Policy'],
  [/script-src[^;]*'unsafe-/.test(policy), 'the policy allows unsafe scripts'],
  [tags('script').some((tag) => !/\ssrc=/.test(tag)), 'there is an inline script'],
  [tags('script').some((tag) => !/\sintegrity=/.test(tag)), 'a script has no integrity hash'],
  [/<[^>]+\son\w+=/.test(html), 'there is an inline event handler'],
  [/(?:src|href)="(?:https?:)?\/\//.test(html), 'something loads from another server'],
].flatMap(([failed, message]) => (failed ? [message] : []));

if (problems.length > 0) {
  console.error(`${path}: ${problems.join('; ')}.`);
  process.exit(1);
}
console.log('The built page follows its security policy.');
