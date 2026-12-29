// The companies on this computer: a folder each in companies/, with config.json, and for the web
// server server.json. released.json says what went to the company last.
import { createHash } from 'node:crypto';
import { cp, mkdir, readdir, readFile, rename, rm } from 'node:fs/promises';
import { extname, join } from 'node:path';
import { findCompanies, isCompanyName } from '../check-companies.mjs';
import { makeRelease } from '../release/make-release.mjs';
import { writeJson } from '../write-json.mjs';
import { Refused } from './refused.mjs';

const FILES = ['config.json', 'server.json', 'released.json'];
export const PICTURES = {
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
};

export class Companies {
  constructor(root) {
    this.root = root;
    this.folder = join(root, 'companies');
  }

  async all() {
    const names = (await findCompanies(this.folder)).filter(isCompanyName).sort();
    return Promise.all(names.map((name) => this.read(name)));
  }

  /** The files as they are. The admin itself knows what is wrong in them. */
  async read(name) {
    const texts = await Promise.all(FILES.map((file) => this.#textOf(name, file)));
    const [config, server, released] = texts.map(parsed);
    if (config === undefined && !(await this.#exists(name))) {
      throw new Refused(404, `There is no company ${name}`);
    }
    // Only what the admin changes. A release alone is no reason to refuse to save.
    const revision = createHash('sha256')
      .update(JSON.stringify(texts.slice(0, 2)))
      .digest('hex');
    return { name, config, server, released, revision };
  }

  /** `revision` is that of the files that these settings were made from. */
  async save(name, { config, server, revision }) {
    if (!isObject(config) || !isObject(server)) throw new Refused(400, 'There are no settings');
    if (revision !== (await this.read(name)).revision) {
      throw new Refused(
        409,
        `The files of ${name} were changed outside the admin. Reload the page to see them`,
      );
    }
    await writeJson(join(this.folder, name, 'config.json'), config);
    const path = join(this.folder, name, 'server.json');
    // Most companies need none, so an empty one would only be in the way.
    if (Object.values(server).some(Boolean)) await writeJson(path, server);
    else await rm(path, { force: true });
    return this.read(name);
  }

  /** A new company, with these settings and the pictures of another one. */
  async add(name, { config, from }) {
    if (!isCompanyName(name)) throw new Refused(400, 'Use only letters, digits, - and _');
    if (!isObject(config)) throw new Refused(400, 'There are no settings');
    // Not every computer tells small letters from capital ones.
    const taken = (await findCompanies(this.folder)).map((other) => other.toLowerCase());
    if (taken.includes(name.toLowerCase())) throw new Refused(409, `There is a ${name} already`);

    const folder = join(this.folder, name);
    await mkdir(folder);
    if (from !== undefined) {
      if (!(await this.#exists(from))) throw new Refused(404, `There is no company ${from}`);
      for (const entry of await readdir(join(this.folder, from))) {
        if (extname(entry).toLowerCase() in PICTURES) {
          await cp(join(this.folder, from, entry), join(folder, entry));
        }
      }
    }
    await writeJson(join(folder, 'config.json'), config);
    return this.read(name);
  }

  /** Out of the way, but not gone: someone may have meant another one. */
  async remove(name) {
    await this.read(name);
    const deleted = join(this.root, 'dist/deleted');
    await mkdir(deleted, { recursive: true });
    const now = new Date().toISOString().replace(/\D/g, '').slice(0, 14);
    await rename(join(this.folder, name), join(deleted, `${name}-${now}`));
  }

  async release(name, options) {
    await this.read(name);
    const { file } = await makeRelease(this.root, name, options);
    return { file, company: await this.read(name) };
  }

  /** The place of a picture, or undefined for anything else. */
  pictureOf(name, file) {
    const isPicture = /^[\w-][\w.-]*$/.test(file) && extname(file).toLowerCase() in PICTURES;
    return isCompanyName(name) && isPicture ? join(this.folder, name, file) : undefined;
  }

  /** The place of its config.json. */
  settingsOf(name) {
    return isCompanyName(name) ? join(this.folder, name, 'config.json') : undefined;
  }

  async #textOf(name, file) {
    if (!isCompanyName(name)) throw new Refused(404, 'There is no such company');
    try {
      return await readFile(join(this.folder, name, file), 'utf8');
    } catch (error) {
      if (error.code === 'ENOENT') return undefined;
      throw error;
    }
  }

  async #exists(name) {
    return isCompanyName(name) && (await findCompanies(this.folder)).includes(name);
  }
}

/** Not JSON is the same as no settings: the admin says that they can't be read. */
function parsed(text) {
  try {
    return text === undefined ? undefined : JSON.parse(text);
  } catch {
    return null;
  }
}

function isObject(value) {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
