// Opens the admin in the browser: every company with its board, and their releases.
//
//   npm run admin                   http://localhost:4300, until Ctrl+C
//   PORT=4400 npm run admin         at another address
//   npm run admin -- --no-open      without opening the browser
//
// Only this computer can reach it, so it needs no login. Nothing of it is in a release.
import { spawn } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createAdminServer } from './admin/server.mjs';
import { buildIfNeeded } from './build-app.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const port = Number(process.env.PORT) || 4300;
const address = `http://localhost:${port}`;

if (await isRunning()) {
  console.log(`The admin is running already: ${address}`);
  open();
} else {
  console.log('Getting the admin ready…');
  try {
    const [admin, preview] = await Promise.all([
      buildIfNeeded(root, 'admin'),
      buildIfNeeded(root, 'preview'),
    ]);
    const server = createAdminServer({ root, pages: { admin, preview } });
    server.on('error', (error) => {
      const isTaken = error.code === 'EADDRINUSE';
      console.error(isTaken ? `Port ${port} is taken. Use PORT=… npm run admin` : error.message);
      process.exit(1);
    });
    // Not every computer in the network, only this one.
    server.listen(port, '127.0.0.1', () => {
      console.log(`The admin is at ${address}. Stop it with Ctrl+C.`);
      open();
    });
  } catch (error) {
    console.error(error.message);
    process.exit(1);
  }
}

async function isRunning() {
  const found = await fetch(`${address}/api/companies`).catch(() => undefined);
  const answer = found?.ok && (await found.json().catch(() => undefined));
  return Array.isArray(answer?.companies);
}

function open() {
  if (process.argv.includes('--no-open')) return;
  const [command, ...options] = {
    darwin: ['open'],
    win32: ['cmd', '/c', 'start', ''],
  }[process.platform] ?? ['xdg-open'];
  // Without a browser, the address above is enough.
  spawn(command, [...options, address], { stdio: 'ignore' }).on('error', () => undefined);
}
