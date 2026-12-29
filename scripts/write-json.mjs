import { rename, writeFile } from 'node:fs/promises';
import { format, resolveConfig } from 'prettier';

/** Writes a file the way `npm run format` would, so that saving in the admin leaves nothing to
 * format. All of it or nothing: the file before stays until the new one is complete. */
export async function writeJson(path, content) {
  const options = { ...(await resolveConfig(import.meta.filename)), parser: 'json' };
  await writeFile(`${path}.new`, await format(JSON.stringify(content), options));
  await rename(`${path}.new`, path);
}
