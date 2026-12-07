import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');

test('offline shell includes every module imported by the app', async () => {
  const [app, serviceWorker] = await Promise.all([
    readFile(resolve(root, 'src/app.js'), 'utf8'),
    readFile(resolve(root, 'sw.js'), 'utf8'),
  ]);
  const imports = [...app.matchAll(/from\s+['"](\.\/[^'"]+\.js)['"]/g)].map((match) => match[1]);
  for (const importPath of imports) {
    const shellPath = `./src/${importPath.slice(2)}`;
    assert.match(serviceWorker, new RegExp(`['"]${shellPath.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}['"]`), `missing offline shell entry for ${shellPath}`);
  }
});

test('offline fallback is reserved for document navigations', async () => {
  const serviceWorker = await readFile(resolve(root, 'sw.js'), 'utf8');
  assert.match(serviceWorker, /request\.mode\s*===\s*['"]navigate['"]/);
  assert.match(serviceWorker, /:\s*Response\.error\(\)/);
});
