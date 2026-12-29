// A zip file without compression: a website is small, and its fonts and pictures are already
// compressed. That needs no library.
// https://pkware.cachefly.net/webdocs/casestudies/APPNOTE.TXT, chapters 4.3.7 to 4.3.16
import { crc32 } from 'node:zlib';

const STORED = 0;
/** Says that the names are in UTF-8. */
const UTF_8 = 0x0800;

/** @param {Map<string, Buffer>} files What it contains, by path. */
export function zip(files, at = new Date()) {
  const parts = [];
  const directory = [];
  let offset = 0;
  for (const [path, content] of files) {
    const name = Buffer.from(path);
    const about = [
      ...[u16(10), u16(UTF_8), u16(STORED), u16(timeOf(at)), u16(dateOf(at))],
      ...[u32(crc32(content)), u32(content.length), u32(content.length)],
      ...[u16(name.length), u16(0)],
    ];
    const header = Buffer.concat([u32(0x04034b50), ...about, name]);
    parts.push(header, content);
    // Comment, disk, and two kinds of attributes: none.
    const rest = [u16(0), u16(0), u16(0), u32(0), u32(offset)];
    directory.push(u32(0x02014b50), u16(10), ...about, ...rest, name);
    offset += header.length + content.length;
  }
  const index = Buffer.concat(directory);
  const count = u16(files.size);
  const end = [u32(0x06054b50), u16(0), u16(0), count, count, u32(index.length), u32(offset)];
  return Buffer.concat([...parts, index, ...end, u16(0)]);
}

function u16(value) {
  const bytes = Buffer.alloc(2);
  bytes.writeUInt16LE(value);
  return bytes;
}

function u32(value) {
  const bytes = Buffer.alloc(4);
  bytes.writeUInt32LE(value);
  return bytes;
}

const timeOf = (at) => (at.getHours() << 11) | (at.getMinutes() << 5) | (at.getSeconds() >> 1);
const dateOf = (at) => ((at.getFullYear() - 1980) << 9) | ((at.getMonth() + 1) << 5) | at.getDate();
