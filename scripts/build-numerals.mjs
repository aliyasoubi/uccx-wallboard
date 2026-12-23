// Builds the typeface the board's numbers are set in: Barlow Semi Condensed,
// cut down to digits and the marks that appear beside them (23 KB to 6 KB).
// Words use the system font, so any language works without a larger download.
//
//   npm run numerals       write src/app/shared/fonts/board-numerals.woff2
//
// Only needs running again if NUMERALS changes. Keep it in step with the
// unicode-range in shared/styles/_typography.scss.
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import subsetFont from 'subset-font';

const NUMERALS = '0123456789 %()+,-./:—hm';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const source = join(
  root,
  'node_modules/@fontsource/barlow-semi-condensed/files/barlow-semi-condensed-latin-600-normal.woff2',
);
const outDir = join(root, 'src/app/shared/fonts');

const subset = await subsetFont(await readFile(source), NUMERALS, { targetFormat: 'woff2' });
await mkdir(outDir, { recursive: true });
await writeFile(join(outDir, 'board-numerals.woff2'), subset);
console.log(`${NUMERALS.length} characters, ${(subset.length / 1024).toFixed(1)} KB`);
