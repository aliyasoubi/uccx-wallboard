import assert from 'node:assert/strict';

/** Reads a zip file the way an unpacker does: from the end, over the directory. */
export function unzip(bytes) {
  const end = bytes.length - 22;
  assert.equal(bytes.readUInt32LE(end), 0x06054b50);
  let entry = bytes.readUInt32LE(end + 16);
  assert.equal(entry + bytes.readUInt32LE(end + 12), end);

  const files = new Map();
  for (let left = bytes.readUInt16LE(end + 10); left > 0; left--) {
    assert.equal(bytes.readUInt32LE(entry), 0x02014b50);
    const crc = bytes.readUInt32LE(entry + 16);
    const size = bytes.readUInt32LE(entry + 24);
    const nameLength = bytes.readUInt16LE(entry + 28);
    const header = bytes.readUInt32LE(entry + 42);
    assert.equal(bytes.readUInt32LE(header), 0x04034b50);
    const start = header + 30 + bytes.readUInt16LE(header + 26);
    const name = bytes.toString('utf8', entry + 46, entry + 46 + nameLength);
    files.set(name, { crc, content: bytes.subarray(start, start + size) });
    entry += 46 + nameLength;
  }
  return files;
}
