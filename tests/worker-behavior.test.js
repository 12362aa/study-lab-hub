import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFile, mkdtemp, mkdir, copyFile, cp, appendFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const scope = 'https://example.test/study-hub/';
const workerSource = () => readFile(join(root, 'sw.js'), 'utf8');

// Execute the real worker with a small CacheStorage implementation. Each cache
// stores independent Response copies, as the browser does, so a sibling cache
// containing the same URL can expose an accidental global caches.match call.
function createWorker(source, { workerScope = scope } = {}) {
  const listeners = new Map();
  const buckets = new Map();
  const networkCalls = [];
  let network = async (request) => {
    const url = new URL(typeof request === 'string' || request instanceof URL ? request : request.url);
    return new Response(`network:${url.pathname}`, {
      headers: { 'content-type': url.pathname.endsWith('.js') ? 'text/javascript' : 'text/html' },
    });
  };
  const keyFor = (request) => new URL(
    typeof request === 'string' || request instanceof URL ? request : request.url,
    workerScope,
  ).href;
  const fetch = async (request) => {
    networkCalls.push(keyFor(request));
    return network(request);
  };
  const cacheFor = (name) => {
    if (!buckets.has(name)) buckets.set(name, new Map());
    const entries = buckets.get(name);
    return {
      async addAll(requests) {
        for (const request of requests) {
          const response = await fetch(request);
          if (!response.ok) throw new Error('Precache request failed');
          entries.set(keyFor(request), response.clone());
        }
      },
      async match(request) { return entries.get(keyFor(request))?.clone(); },
      async put(request, response) { entries.set(keyFor(request), response.clone()); },
      async delete(request) { return entries.delete(keyFor(request)); },
      async keys() { return [...entries.keys()].map((url) => new Request(url)); },
    };
  };
  const caches = {
    async open(name) { return cacheFor(name); },
    async keys() { return [...buckets.keys()]; },
    async delete(name) { return buckets.delete(name); },
    async match(request) {
      for (const name of buckets.keys()) {
        const response = await cacheFor(name).match(request);
        if (response) return response;
      }
    },
  };
  const self = {
    registration: { scope: workerScope },
    location: new URL('sw.js', workerScope),
    clients: { async claim() {} },
    async skipWaiting() {},
    addEventListener(type, callback) {
      if (!listeners.has(type)) listeners.set(type, []);
      listeners.get(type).push(callback);
    },
  };
  vm.runInNewContext(source, { self, caches, fetch, URL, Request, Response, Headers, console }, { filename: 'sw.js' });
  return {
    caches,
    networkCalls,
    setNetwork(callback) { network = callback; },
    async lifecycle(type) {
      const work = [];
      for (const listener of listeners.get(type) ?? []) listener({ waitUntil(promise) { work.push(promise); } });
      await Promise.all(work);
    },
    async request(path, { method = 'GET', mode = 'cors' } = {}) {
      const request = { url: new URL(path, workerScope).href, method, mode, headers: new Headers() };
      const work = [];
      let response;
      let handled = false;
      for (const listener of listeners.get('fetch') ?? []) listener({
        request,
        respondWith(value) { assert.equal(handled, false, 'respondWith must be called only once'); handled = true; response = value; },
        waitUntil(promise) { work.push(promise); },
      });
      const result = handled ? await response : undefined;
      await Promise.all(work);
      return { handled, response: result };
    },
  };
}

async function installedWorker(source = undefined) {
  const worker = createWorker(source ?? await workerSource());
  await worker.lifecycle('install');
  const names = await worker.caches.keys();
  assert.equal(names.length, 1, 'install should populate one current cache');
  return { worker, currentName: names[0], current: await worker.caches.open(names[0]) };
}

test('worker activation preserves unrelated course caches and another hub scope', async () => {
  const { worker } = await installedWorker();
  const kept = ['fizia-lab-v9', 'chemical-lab-v3', 'study-lab-hub:/other-hub/:older-version'];
  for (const name of kept) {
    const cache = await worker.caches.open(name);
    await cache.put('https://example.test/fixture.js', new Response(name));
  }
  await worker.lifecycle('activate');
  for (const name of kept) {
    assert.ok((await worker.caches.keys()).includes(name), `activation must retain ${name}`);
    assert.equal(await (await (await worker.caches.open(name)).match('https://example.test/fixture.js')).text(), name);
  }
});

test('worker activation removes outdated caches for its scope and recognized legacy hub versions', async () => {
  const { worker, currentName } = await installedWorker();
  const outdated = ['study-lab-hub:/study-hub/:older-version', 'study-lab-hub-v1', 'study-lab-hub-v2']
    .filter((name) => name !== currentName);
  for (const name of outdated) await worker.caches.open(name);
  await worker.lifecycle('activate');
  assert.deepEqual(await worker.caches.keys(), [currentName]);
});

test('worker leaves sibling paths, foreign origins, unknown assets, and non-GET requests alone', async () => {
  const { worker } = await installedWorker();
  worker.networkCalls.length = 0;
  const ignored = [
    ['https://example.test/fizia-lab/index.html', { mode: 'navigate' }],
    ['https://example.test/study-hub-extra/index.html', { mode: 'navigate' }],
    ['https://elsewhere.test/study-hub/styles.css', {}],
    ['./private-export.json', {}],
    ['./src/app.js', { method: 'POST' }],
  ];
  for (const [url, options] of ignored) {
    assert.equal((await worker.request(url, options)).handled, false, `worker should ignore ${options.method ?? 'GET'} ${url}`);
  }
  assert.deepEqual(worker.networkCalls, [], 'ignored requests must remain with the browser');
  const navigation = await worker.request('./lesson/saved', { mode: 'navigate' });
  assert.equal(navigation.handled, true, 'a navigation within this scope should be handled');
  assert.equal(await navigation.response.text(), 'network:/study-hub/lesson/saved');
});

test('worker fetches a fresh shell resource and refreshes only its current cache', async () => {
  const { worker, current, currentName } = await installedWorker();
  const oldBody = await (await current.match(new URL('./src/app.js', scope))).text();
  const sibling = await worker.caches.open('fizia-lab-v9');
  await sibling.put(new URL('./src/app.js', scope), new Response('sibling response'));
  worker.setNetwork(async () => new Response('updated application', { headers: { 'content-type': 'text/javascript' } }));
  worker.networkCalls.length = 0;
  const result = await worker.request('./src/app.js');
  assert.equal(result.handled, true);
  assert.notEqual(oldBody, 'updated application');
  assert.equal(await result.response.text(), 'updated application', 'an existing cache entry must not hide the fresh response');
  assert.equal(worker.networkCalls.length, 1);
  assert.equal(await (await current.match(new URL('./src/app.js', scope))).text(), 'updated application');
  assert.equal(await (await sibling.match(new URL('./src/app.js', scope))).text(), 'sibling response');
  assert.ok((await worker.caches.keys()).includes(currentName));
});

test('offline worker returns its cached shell and uses HTML fallback only for navigation', async () => {
  const { worker, current } = await installedWorker();
  await current.put(new URL('./index.html', scope), new Response('<!doctype html><title>Current hub</title>', { headers: { 'content-type': 'text/html' } }));
  worker.setNetwork(async () => { throw new TypeError('Network unavailable'); });
  const script = await worker.request('./src/app.js');
  assert.equal(await script.response.text(), 'network:/study-hub/src/app.js');
  const navigation = await worker.request('./lesson/saved', { mode: 'navigate' });
  assert.equal(await navigation.response.text(), '<!doctype html><title>Current hub</title>');
  await current.delete(new URL('./styles.css', scope));
  const missingAsset = await worker.request('./styles.css');
  assert.equal(missingAsset.handled, true);
  assert.equal(missingAsset.response?.type, 'error', 'a missing stylesheet must not receive the HTML document');
});

test('offline worker never serves a same-URL asset from a sibling cache', async () => {
  const { worker, current } = await installedWorker();
  const url = new URL('./src/app.js', scope);
  await current.delete(url);
  const sibling = await worker.caches.open('chemical-lab-v3');
  await sibling.put(url, new Response('incorrect sibling application'));
  worker.setNetwork(async () => { throw new TypeError('Network unavailable'); });
  const result = await worker.request('./src/app.js');
  assert.equal(result.response?.type, 'error', 'a missing current asset must not be resolved through CacheStorage.match');
  assert.equal(await (await sibling.match(url)).text(), 'incorrect sibling application');
});

test('offline navigation never takes its HTML fallback from a sibling cache', async () => {
  const { worker, current } = await installedWorker();
  const url = new URL('./index.html', scope);
  await current.delete(url);
  await (await worker.caches.open('study-lab-hub:/other-hub/:version')).put(url, new Response('incorrect sibling document'));
  worker.setNetwork(async () => { throw new TypeError('Network unavailable'); });
  const result = await worker.request('./lesson/saved', { mode: 'navigate' });
  assert.equal(result.response?.type, 'error', 'an unavailable current document must not use a different cache');
});

test('HTTP errors do not overwrite an already cached working shell asset', async () => {
  const { worker, current } = await installedWorker();
  worker.setNetwork(async () => new Response('Temporarily unavailable', { status: 503 }));
  const result = await worker.request('./src/app.js');
  assert.equal(result.response.status, 503, 'an HTTP response is not an offline network failure');
  assert.equal(await (await current.match(new URL('./src/app.js', scope))).text(), 'network:/study-hub/src/app.js');
});

test('building unchanged files keeps the worker version, while an application edit changes it', async () => {
  const fixture = await mkdtemp(join(tmpdir(), 'study-hub-worker-build-'));
  try {
    await mkdir(join(fixture, 'scripts'));
    await copyFile(join(root, 'scripts/build.mjs'), join(fixture, 'scripts/build.mjs'));
    for (const file of ['index.html', 'styles.css', 'favicon.svg', 'manifest.webmanifest', 'sw.js']) {
      await copyFile(join(root, file), join(fixture, file));
    }
    await cp(join(root, 'src'), join(fixture, 'src'), { recursive: true });
    const build = async () => {
      execFileSync(process.execPath, [join(fixture, 'scripts/build.mjs')], { cwd: fixture, stdio: 'pipe', timeout: 15000 });
      const source = await readFile(join(fixture, 'dist/sw.js'), 'utf8');
      return installedWorker(source);
    };
    const first = await build();
    const repeated = await build();
    assert.equal(first.currentName, repeated.currentName, 'unchanged content should produce a stable worker cache version');
    await appendFile(join(fixture, 'src/app.js'), '\n// Changed application fixture for the next deployment.\n');
    const updated = await build();
    assert.notEqual(updated.currentName, first.currentName, 'a changed app must activate a new cache version');
    await appendFile(join(fixture, 'src/assets/fonts/Tajawal-Regular.ttf'), 'font fixture change');
    const fontUpdate = await build();
    assert.notEqual(fontUpdate.currentName, updated.currentName, 'font edits must invalidate the offline version');
    const {createHash}=await import('node:crypto');
    const manifest=JSON.parse(await readFile(join(fixture,'dist/release.json'),'utf8'));
    for(const file of manifest.files){const bytes=await readFile(join(fixture,'dist',file.path));assert.equal(bytes.length,file.bytes);assert.equal(createHash('sha256').update(bytes).digest('hex'),file.sha256);}
  } finally {
    await rm(fixture, { recursive: true, force: true });
  }
});

test('offline shell includes the local Arabic fonts',async()=>{
  const {worker,current}=await installedWorker();
  worker.setNetwork(async()=>{throw new TypeError('offline');});
  for(const name of ['Tajawal-Regular.ttf','Tajawal-Bold.ttf']){
    const path='./src/assets/fonts/'+name;
    assert.ok(await current.match(new URL(path,scope)),'font is precached');
    const result=await worker.request(path);
    assert.equal(result.handled,true);assert.equal(result.response.status,200);
  }
});
