/** What a zip file contains, by path. */
export type Files = ReadonlyMap<string, Uint8Array>;

// A zip file without compression: a website is small, and its fonts and pictures are already
// compressed. That needs no library, and works in a browser and in Node.
// https://pkware.cachefly.net/webdocs/casestudies/APPNOTE.TXT, chapters 4.3.7 to 4.3.16
export function zip(files: Files, at = new Date()): Uint8Array<ArrayBuffer> {
  const parts: Uint8Array[] = [];
  const directory: Uint8Array[] = [];
  let offset = 0;
  for (const [path, content] of files) {
    const name = new TextEncoder().encode(path);
    const about = [
      ...[u16(10), u16(UTF_8), u16(STORED), u16(timeOf(at)), u16(dateOf(at))],
      ...[u32(crc32(content)), u32(content.length), u32(content.length)],
      ...[u16(name.length), u16(0)],
    ];
    const header = join([u32(0x04034b50), ...about, name]);
    parts.push(header, content);
    // Comment, disk, and two kinds of attributes: none.
    const rest = [u16(0), u16(0), u16(0), u32(0), u32(offset)];
    directory.push(join([u32(0x02014b50), u16(10), ...about, ...rest, name]));
    offset += header.length + content.length;
  }
  const index = join(directory);
  const count = u16(files.size);
  const end = [u32(0x06054b50), u16(0), u16(0), count, count, u32(index.length), u32(offset)];
  return join([...parts, index, ...end, u16(0)]);
}

const STORED = 0;
/** Says that the names are in UTF-8. */
const UTF_8 = 0x0800;

const u16 = (value: number) => new Uint8Array([value, value >>> 8]);
const u32 = (value: number) => new Uint8Array([value, value >>> 8, value >>> 16, value >>> 24]);

const timeOf = (at: Date) =>
  (at.getHours() << 11) | (at.getMinutes() << 5) | (at.getSeconds() >> 1);
const dateOf = (at: Date) =>
  ((at.getFullYear() - 1980) << 9) | ((at.getMonth() + 1) << 5) | at.getDate();

function join(parts: readonly Uint8Array[]): Uint8Array<ArrayBuffer> {
  const all = new Uint8Array(parts.reduce((length, part) => length + part.length, 0));
  let offset = 0;
  for (const part of parts) {
    all.set(part, offset);
    offset += part.length;
  }
  return all;
}

const CRC_TABLE = Uint32Array.from({ length: 256 }, (_, byte) => {
  let value = byte;
  for (let bit = 0; bit < 8; bit++) value = value & 1 ? (value >>> 1) ^ 0xedb88320 : value >>> 1;
  return value;
});

function crc32(content: Uint8Array): number {
  let crc = 0xffffffff;
  for (const byte of content) crc = CRC_TABLE[(crc ^ byte) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}
