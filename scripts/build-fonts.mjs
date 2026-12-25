// Builds the typeface of the board: Barlow Semi Condensed. It is modelled on road signs,
// made to be read from far away, and narrow enough for large letters in small cards.
//
//   npm run fonts          write src/app/shared/fonts/
//
// Each weight is cut into three files. A browser downloads one only when a character in
// it shows up (unicode-range in shared/styles/_typography.scss), so an English board
// needs just the first. Other scripts, such as Persian, use the fonts of the system.
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import subsetFont from 'subset-font';

const range = (first, last) =>
  Array.from({ length: last - first + 1 }, (_, i) => String.fromCodePoint(first + i)).join('');

// Keep these in step with the unicode-ranges in _typography.scss.
const FILES = {
  basic: { source: 'latin', characters: range(0x20, 0x7e) + '–—‘’“”…·×' },
  latin: { source: 'latin', characters: range(0xa0, 0xb6) + range(0xb8, 0xd6) + range(0xd8, 0xff) },
  extended: { source: 'latin-ext', characters: range(0x100, 0x17f) },
};
const WEIGHTS = [500, 600];

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const sources = join(root, 'node_modules/@fontsource/barlow-semi-condensed/files');
const outDir = join(root, 'src/app/shared/fonts');
await mkdir(outDir, { recursive: true });

for (const [name, { source, characters }] of Object.entries(FILES)) {
  for (const weight of WEIGHTS) {
    const file = `barlow-semi-condensed-${source}-${weight}-normal.woff2`;
    const font = await readFile(join(sources, file));
    const subset = await subsetFont(font, characters, { targetFormat: 'woff2' });
    await writeFile(join(outDir, `board-${name}-${weight}.woff2`), subset);
    console.log(`board-${name}-${weight}: ${(subset.length / 1024).toFixed(1)} KB`);
  }
}
