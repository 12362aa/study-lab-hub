import { cp, mkdir, rm, copyFile, readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
const out = new URL('../dist/', import.meta.url);
await rm(out, { recursive: true, force: true }); await mkdir(out, { recursive: true });
for (const file of ['index.html', 'styles.css', 'favicon.svg', 'manifest.webmanifest', 'sw.js']) await copyFile(new URL(`../${file}`, import.meta.url), new URL(file, out));
await cp(new URL('../src/', import.meta.url), new URL('src/', out), { recursive: true });
const hash = createHash('sha256');
for (const file of ['index.html', 'styles.css', 'favicon.svg', 'manifest.webmanifest', 'sw.js', 'src/app.js', 'src/data.js', 'src/storage.js', 'src/review-session.js']) {
  hash.update(file);
  hash.update(await readFile(new URL(file, out)));
}
const version = hash.digest('hex').slice(0, 16);
const workerFile = new URL('sw.js', out);
const worker = await readFile(workerFile, 'utf8');
await writeFile(workerFile, worker.replace('__BUILD_VERSION__', version));
console.log(`Built static site in dist/ (offline version ${version}).`);
