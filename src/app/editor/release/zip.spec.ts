import { zip } from './zip';

describe('zip', () => {
  const at = new Date(2026, 11, 28, 13, 37, 42);
  const encode = (text: string) => new TextEncoder().encode(text);
  const view = (bytes: Uint8Array) => new DataView(bytes.buffer);

  /** Reads a file the way an unpacker does: from the end, over the directory. */
  const unzip = (bytes: Uint8Array) => {
    const data = view(bytes);
    const end = bytes.length - 22;
    expect(data.getUint32(end, true)).toBe(0x06054b50);
    let entry = data.getUint32(end + 16, true);
    expect(entry + data.getUint32(end + 12, true)).toBe(end);

    return Array.from({ length: data.getUint16(end + 10, true) }, () => {
      expect(data.getUint32(entry, true)).toBe(0x02014b50);
      const [crc, size] = [data.getUint32(entry + 16, true), data.getUint32(entry + 24, true)];
      const nameLength = data.getUint16(entry + 28, true);
      const header = data.getUint32(entry + 42, true);
      expect(data.getUint32(header, true)).toBe(0x04034b50);
      const start = header + 30 + data.getUint16(header + 26, true);
      const read = (from: number, length: number) =>
        new TextDecoder().decode(bytes.subarray(from, from + length));
      const found = { name: read(entry + 46, nameLength), content: read(start, size), crc };
      entry += 46 + nameLength;
      return found;
    });
  };

  it('holds every file with its path, its content and its checksum', () => {
    const files = new Map([
      ['website/index.html', encode('123456789')],
      ['website/دات‌وان.txt', encode('')],
      ['nginx.conf', encode('server {}')],
    ]);
    const unpacked = unzip(zip(files, at));
    expect(unpacked.map(({ name }) => name)).toEqual([...files.keys()]);
    expect(unpacked.map(({ content }) => content)).toEqual(['123456789', '', 'server {}']);
    // The check value of CRC-32 is the one of "123456789".
    expect(unpacked[0].crc).toBe(0xcbf43926);
    expect(unpacked[1].crc).toBe(0);
  });

  it('says when it was made', () => {
    const data = view(zip(new Map([['a', encode('a')]]), at));
    const [time, date] = [data.getUint16(10, true), data.getUint16(12, true)];
    expect([time >> 11, (time >> 5) & 63, (time & 31) * 2]).toEqual([13, 37, 42]);
    expect([(date >> 9) + 1980, (date >> 5) & 15, date & 31]).toEqual([2026, 12, 28]);
  });

  it('can be empty', () => {
    expect(unzip(zip(new Map()))).toEqual([]);
  });
});
