import assert from 'node:assert/strict';
import { test } from 'node:test';
import { unzip } from '../testing/unzip.mjs';
import { zip } from './zip.mjs';

const at = new Date(2026, 11, 28, 13, 37, 42);

test('a zip holds every file with its path, its content and its checksum', () => {
  const files = new Map([
    ['website/index.html', Buffer.from('123456789')],
    ['website/دات‌وان.txt', Buffer.from('')],
    ['nginx.conf', Buffer.from('server {}')],
  ]);
  const unpacked = unzip(zip(files, at));
  assert.deepEqual([...unpacked.keys()], [...files.keys()]);
  assert.deepEqual(
    [...unpacked.values()].map(({ content }) => content.toString()),
    ['123456789', '', 'server {}'],
  );
  // The check value of CRC-32 is the one of "123456789".
  assert.equal(unpacked.get('website/index.html').crc, 0xcbf43926);
});

test('a zip says when it was made', () => {
  const bytes = zip(new Map([['a', Buffer.from('a')]]), at);
  const [time, date] = [bytes.readUInt16LE(10), bytes.readUInt16LE(12)];
  assert.deepEqual([time >> 11, (time >> 5) & 63, (time & 31) * 2], [13, 37, 42]);
  assert.deepEqual([(date >> 9) + 1980, (date >> 5) & 15, date & 31], [2026, 12, 28]);
});

test('a zip can be empty', () => {
  assert.equal(unzip(zip(new Map())).size, 0);
});
