import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { resolve, extname } from 'node:path';
import { chromium } from 'playwright-core';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const executablePath = process.env.HUB_BROWSER || [
  'C:/Program Files/BraveSoftware/Brave-Browser/Application/brave.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser',
  '/Applications/Brave Browser.app/Contents/MacOS/Brave Browser',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
].find(existsSync);
assert.ok(executablePath, 'Set HUB_BROWSER to a Chromium-based browser executable.');

const release = JSON.parse(await readFile(resolve(root, 'dist', 'release.json'), 'utf8'));
assert.equal(release.schemaVersion, 1, 'Build the site before checking its browser release.');
assert.ok(Array.isArray(release.files) && release.files.length, 'The release manifest needs payload files.');
const files = new Set(['release.json', ...release.files.map(({ path }) => {
  assert.ok(typeof path === 'string' && !path.startsWith('/') && !path.includes('\\') && !path.split('/').some((part) => part === '..' || part === ''), 'Invalid release path: ' + path);
  return path;
})]);
const types = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json', '.ttf': 'font/ttf', '.txt': 'text/plain; charset=utf-8', '.json': 'application/json; charset=utf-8' };
const server = createServer(async (req, res) => {
  const path = new URL(req.url, 'http://localhost').pathname;
  if (path === '/favicon.ico') { res.writeHead(204).end(); return; }
  if (path === '/existing-course/') {
    res.writeHead(200, { 'Content-Type': 'text/html' });
    res.end('<title>Existing course test page</title>');
    return;
  }
  const filename = path === '/hub/' ? 'index.html' : path.slice('/hub/'.length);
  if (!path.startsWith('/hub/') || !files.has(filename)) {
    res.writeHead(404).end();
    return;
  }
  try {
    const bytes = await readFile(resolve(root, 'dist', filename));
    res.writeHead(200, { 'Content-Type': types[extname(filename)] || 'application/octet-stream' }).end(bytes);
  } catch {
    res.writeHead(404).end();
  }
});
await new Promise((done) => server.listen(0, '127.0.0.1', done));
const origin = 'http://127.0.0.1:' + server.address().port;
// Use localhost so the app registers its worker on the same host it uses for local preview.
const base = origin.replace('127.0.0.1', 'localhost');
const url = base + '/hub/';
const stateKey = 'study-lab-hub:v1';
const errors = [];
const found = [];
let browser;
function check(test, detail) { if (!test) found.push(detail); }
try {
  browser = await chromium.launch({
    executablePath,
    headless: true,
  });
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, reducedMotion: 'reduce', acceptDownloads: true, timezoneId: 'Africa/Cairo' });
  const page = await ctx.newPage();
  page.on('pageerror', (err) => errors.push(err.message));
  page.on('console', (msg) => { if (msg.type() === 'error') console.error('Browser:', msg.text()); });
  page.setDefaultTimeout(15000);
  await page.goto(base + '/existing-course/');
  await page.evaluate(async () => {
    const courseCache = await caches.open('existing-course-v1');
    await courseCache.put('/existing-course/fixture', new Response('existing course cache'));
  });
  await page.goto(url);
  await page.waitForFunction(() => document.querySelectorAll('.course-card').length === 5);
  assert.equal(await page.locator('.review-card').count(), 15);
  assert.equal(await page.locator('.course-card svg.course-scene').count(), 5, 'Each course needs its own original SVG scene.');
  for (const id of ['physics', 'chemistry', 'biology', 'arabic', 'english']) {
    assert.equal(await page.locator('.course-card .scene-' + id).count(), 1, id + ' scene is missing or duplicated');
  }
  await page.evaluate(() => document.fonts.ready);
  const fontState = await page.evaluate(() => ({
    family: getComputedStyle(document.body).fontFamily,
    faces: [...document.fonts].filter((face) => face.family.replace(/["']/g, '') === 'Tajawal').map((face) => ({ weight: face.weight, status: face.status })),
  }));
  check(fontState.family.includes('Tajawal') && ['400', '700'].every((weight) => fontState.faces.some((face) => face.weight === weight && face.status === 'loaded')), 'Local regular/bold Tajawal fonts did not load: ' + JSON.stringify(fontState));
  async function checkReviewPercent(target = page) {
    const result = await target.evaluate((key) => {
      const state = JSON.parse(localStorage.getItem(key) || '{}');
      const ids = [...new Set([...document.querySelectorAll('#reviewList [data-review]')].map((button) => button.dataset.review))];
      const reviewed = ids.filter((id) => Object.hasOwn(state.reviews || {}, id)).length;
      return { actual: document.querySelector('#heroPercent').textContent, expected: `${ids.length ? Math.round(reviewed / ids.length * 100) : 0}%` };
    }, stateKey);
    check(result.actual === result.expected, 'Review percent must reflect distinct attempted cards: ' + JSON.stringify(result));
  }
  await checkReviewPercent();
  await page.waitForFunction(() => Boolean(navigator.serviceWorker.controller)).catch(async (error) => {
    console.error(await page.evaluate(async () => {
      try {
        const reg = await navigator.serviceWorker.register('./sw.js');
        return { scope: reg.scope, active: reg.active?.state, installing: reg.installing?.state, caches: await caches.keys() };
      } catch (err) { return String(err); }
    }));
    throw error;
  });
  check(await page.evaluate(async () => (await caches.keys()).includes('existing-course-v1')), 'Worker activation removed the sibling course cache');
  console.log('Pages-style subpath and service worker loaded');

  await page.keyboard.press('Tab');
  assert.equal(await page.locator(':focus').getAttribute('href'), '#main-content');
  await page.keyboard.press('Enter');
  check(await page.evaluate(() => document.activeElement.id === 'main-content'), 'Skip link did not move focus to main content');
  const search = page.locator('#searchInput');
  assert.equal(await page.locator('.hall-link[href$="#films"]').count(), 5);
  const features = {
    physics: ['#film-1-2', '03:09'], chemistry: ['#film-1-4-100', '18:16'], biology: ['#film-3-7', '19:22'],
    arabic: ['#film-7-1', '48:23'], english: ['#film-29-1', '14:35'],
  };
  assert.equal(await page.locator('#filmCount').innerText(), '٥٦');
  for (const [id, [hash, time]] of Object.entries(features)) {
    const link = page.locator('.feature-link[data-course="' + id + '"]');
    const course = await page.locator('.course-link[data-course="' + id + '"]').getAttribute('href');
    assert.equal(await link.getAttribute('href'), course + hash);
    assert.equal(await link.locator('bdi').textContent(), time);
    assert.ok(await link.locator('.scene-motion').count() > 0);
  }
  assert.equal(await page.locator('.scene-motion').evaluateAll(els => els.every(el => getComputedStyle(el).animationName === 'none')), true);
  assert.equal(await page.locator('.course-card audio, .course-card video').count(), 0);
  for (const [term, hash, time] of [
    ['الكسّارة', '#film-1-4-100', '18:16'], ['قصة طه حسين', '#film-7', '48:23'],
    ['الأيام الجزء الثاني', '#film-7-12', '22:44'], ['قصة الكونت', '#film-29', '14:35'],
    ['كَسّارة', '#film-1-4-100', '18:16'],
    ['الأيام', '#film-7', '48:23'], ['إقبال الصبي على الأدب', '#film-7-22', '45:21'],
    ['THE COUNT OF MONTE CRISTO', '#film-29', '14:35'], ['فجر جديد واختيار يحرر المستقبل', '#film-29-12', '13:23']
  ]) {
    await search.fill(term);
    const hit = page.locator('.film-hit[href$="' + hash + '"]');
    assert.equal(await hit.count(), 1, term);
    assert.equal(await hit.locator('bdi[dir="ltr"]').innerText(), time);
  }
  await search.fill('الفُوجير');
  const fern = page.locator('.film-hit');
  assert.equal(await fern.count(), 1);
  assert.match(await fern.getAttribute('href'), /biological-geological-laboratory\/#film-3-7$/);
  assert.equal(await fern.locator('.hit-time bdi').textContent(), '19:22');
  await page.locator('#typeFilter').selectOption('study');
  assert.equal(await page.locator('.film-hit').count(), 0);
  await search.fill('CHATEAU');
  assert.match(await page.locator('.film-hit').getAttribute('href'), /pace-english\/#film-16$/);
  await page.locator('#typeFilter').selectOption('all');
  await search.fill('الكهربي');
  assert.equal(await page.locator('.film-hit').count(), 6);
  assert.equal(await page.locator('#moreFilms').isVisible(), false);
  await search.fill('التيار');
  assert.equal(await page.locator('.film-hit').count(), 6);
  await page.locator('#moreFilms').tap();
  assert.ok(await page.locator('.film-hit').count() > 6);
  assert.equal(await page.locator('.film-hit').nth(6).evaluate(el => el === document.activeElement), true);
  await page.locator('#searchInput').fill('كيمياء');
  assert.equal(await page.locator('.course-card').count(), 1);
  await page.locator('#searchInput').fill('لا توجد نتيجة');
  assert.equal(await page.locator('.course-card').count(), 0);
  assert.equal(await page.locator('#emptyCourses').isVisible(), true);
  await page.locator('#searchInput').fill('');
  await page.locator('#typeFilter').selectOption('study');
  assert.equal(await page.locator('.course-card').count(), 2);
  await page.locator('#typeFilter').selectOption('all');
  await page.locator('#themeToggle').tap();
  await page.locator('[data-minutes="30"]').tap();
  assert.equal(await page.locator('[data-minutes="30"]').getAttribute('aria-pressed'), 'true');
  await page.locator('#startSession').tap();
  await page.locator('#sessionItems [data-understood="false"]').tap();
  await checkReviewPercent();
  assert.equal(await page.locator('#sessionItems progress').getAttribute('max'), '7');
  await page.waitForTimeout(300);
  await page.locator('#sessionItems summary').tap();
  assert.equal(await page.locator('#sessionItems details').getAttribute('open'), '');
  await page.locator('#sessionItems [data-understood="true"]').tap();
  await checkReviewPercent();
  await page.clock.setSystemTime(new Date(await page.evaluate(() => Date.now()) + 90000));
  await page.locator('#startSession').tap();
  assert.equal(await page.locator('.session-result').isVisible(), true);
  assert.equal(await page.locator('#minutesMetric').textContent(), '1');
  await page.locator('[data-minutes="15"]').tap();
  assert.equal(await page.locator('#sessionItems').isVisible(), false, 'a new duration must hide the previous session result');
  console.log('Search, filtering, keyboard skip, theme, timed session, retry and completion checked');

  for (const theme of ['light', 'dark']) {
    if (!(await page.locator('body').evaluate((el, t) => el.classList.contains('light') === (t === 'light'), theme))) {
      await page.locator('#themeToggle').tap();
    }
    await page.locator('#startSession').tap();
    await page.locator('#sessionItems summary').tap();
    for (const width of [320, 375, 390, 461, 610, 768, 1061, 1440]) {
      await page.setViewportSize({ width, height: 844 });
      await page.evaluate(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done))));
      const layout = await page.evaluate(() => ({
        viewport: document.documentElement.clientWidth,
        document: document.documentElement.scrollWidth,
        overflow: [...document.querySelectorAll('body *')].filter(el => { const r=el.getBoundingClientRect(); return el.getClientRects().length && (r.left < -1 || r.right > innerWidth + 1); }).slice(0,12).map(el => ({ tag: el.tagName, name: el.id || el.className, left: Math.round(el.getBoundingClientRect().left), right: Math.round(el.getBoundingClientRect().right) })),
        clipped: [...document.querySelectorAll('.course-card a,.course-top,.feature-caption,.course-card h3')]
          .filter(el => el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1).map(el => el.className),
        targets: [...document.querySelectorAll('#themeToggle, #startSession, [data-minutes], [data-session-card], #exportButton, #importButton, #searchInput, #typeFilter, .course-link, .feature-link, .hall-link, .hero-actions > *, .topbar nav a, summary')]
          .filter((el) => el.getClientRects().length && getComputedStyle(el).visibility === 'visible')
          .map((el) => {
            const {x, right, width, height} = el.getBoundingClientRect();
            const label = el.id || el.className || el.tagName;
            return {x, right, width, height, label};
          }),
      }));
      check(!layout.clipped.length, theme + ' ' + width + ' clipped course content: ' + layout.clipped.join(', '));
      check(layout.viewport === width && layout.document <= width, theme + ' ' + width + ' has horizontal overflow: ' + JSON.stringify(layout));
      const out = [...new Set(layout.targets.filter(({x, right}) => x < -1 || right > width + 1).map(({label}) => label))];
      const small = [...new Set(layout.targets.filter((target) => target.width < 44 || target.height < 44).map(({label, width, height}) => label + ' ' + Math.round(width) + 'x' + Math.round(height)))];
      check(!out.length, theme + ' ' + width + ' controls outside viewport: ' + JSON.stringify(layout.targets.filter(({x, right}) => x < -1 || right > width + 1)));
      check(!small.length, theme + ' ' + width + ' controls under 44px: ' + small.join(', '));
    }
    await page.locator('#startSession').tap();
  }
  await page.setViewportSize({ width: 390, height: 844 });
  const stored = await page.evaluate((key) => JSON.parse(localStorage.getItem(key)), stateKey);
  const [download] = await Promise.all([page.waitForEvent('download'), page.locator('#exportButton').tap()]);
  assert.match(download.suggestedFilename(), /^study-lab-progress-\d{4}-\d\d-\d\d\.json$/);
  const savedFile = await download.path();
  const payload = JSON.parse(await readFile(savedFile, 'utf8'));
  assert.deepEqual(payload.data, stored);
  const otherCtx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, reducedMotion: 'reduce', timezoneId: 'Africa/Cairo' });
  const other = await otherCtx.newPage();
  other.on('pageerror', (err) => errors.push(err.message));
  other.setDefaultTimeout(4800);
  await other.goto(url);
  await other.waitForFunction(() => document.querySelectorAll('.course-card').length === 5);
  assert.equal(await other.locator('#minutesMetric').textContent(), '0');
  async function choose(file) {
    await other.locator('#importButton').scrollIntoViewIfNeeded();
    await other.locator('#importButton').focus();
    assert.equal(await other.locator(':focus').getAttribute('id'), 'importButton');
    const [chooser] = await Promise.all([other.waitForEvent('filechooser'), other.keyboard.press('Enter')]).catch(async (error) => {
      console.error('File chooser diagnostic:', await other.evaluate(() => ({ focused: document.activeElement?.outerHTML, importButton: document.querySelector('#importButton').outerHTML, toast: document.querySelector('#toast').textContent, errors: [] })));
      throw error;
    });
    await chooser.setFiles(file);
    await other.waitForFunction(() => document.querySelector('#importInput').value === '');
  }
  await choose(savedFile);
  assert.match(await other.locator('#toast').textContent(), /استعدنا/);
  assert.equal(await other.locator('#minutesMetric').textContent(), String(stored.minutes));
  await other.reload();
  assert.deepEqual(await other.evaluate((key) => JSON.parse(localStorage.getItem(key)), stateKey), stored);
  assert.equal(await other.locator('#minutesMetric').textContent(), String(stored.minutes));
  await other.locator('#startSession').tap();
  await choose({ name: 'during-session.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify({ ...payload, data: { ...stored, minutes: 9999 } })) });
  assert.match(await other.locator('#toast').textContent(), /أنه الجلسة/);
  assert.equal(await other.locator('#minutesMetric').textContent(), String(stored.minutes));
  await other.locator('#startSession').tap();
  const invalid = [
    ['malformed', '{invalid'],
    ['different-app', JSON.stringify({ ...payload, app: 'other-app' })],
    ['array-data', JSON.stringify({ ...payload, data: [] })],
    ['empty-data', JSON.stringify({ ...payload, data: {} })],
  ];
  for (const [name, raw] of invalid) {
    await choose({ name: name + '.json', mimeType: 'application/json', buffer: Buffer.from(raw) });
    const message = await other.locator('#toast').textContent();
    check(/[\u0600-\u06ff]/.test(message) && !message.includes('استعدنا'), 'Invalid ' + name + ' message is not a readable Arabic rejection: ' + message);
    assert.deepEqual(await other.evaluate((key) => JSON.parse(localStorage.getItem(key)), stateKey), stored);
    assert.equal(await other.locator('#minutesMetric').textContent(), String(stored.minutes));
  }
  await other.evaluate(() => {
    Storage.prototype.setItem = function () { throw new DOMException('Test quota exhausted', 'QuotaExceededError'); };
  });
  const unusable = { ...payload, data: { ...stored, minutes: 9999 } };
  await choose({ name: 'quota-test.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(unusable)) });
  assert.match(await other.locator('#toast').textContent(), /تعذر حفظ البيانات/);
  assert.deepEqual(await other.evaluate((key) => JSON.parse(localStorage.getItem(key)), stateKey), stored);
  assert.equal(await other.locator('#minutesMetric').textContent(), String(stored.minutes));
  await other.locator('#reviewList [data-understood="true"]').first().tap();
  assert.equal(await other.locator('#storageWarning').isVisible(), true, 'normal save failure must show a persistent warning');
  const [memoryDownload] = await Promise.all([other.waitForEvent('download'), other.locator('#exportButton').tap()]);
  const memoryPayload = JSON.parse(await readFile(await memoryDownload.path(), 'utf8'));
  assert.ok(Object.keys(memoryPayload.data.reviews).length >= Object.keys(stored.reviews).length, 'export must remain usable when storage is denied');
  await other.waitForFunction(() => Boolean(navigator.serviceWorker.controller));
  await otherCtx.setOffline(true);
  await other.reload();
  await other.waitForFunction(() => document.querySelectorAll('.course-card').length === 5);
  assert.equal(await other.locator('#minutesMetric').textContent(), String(stored.minutes));
  await other.locator('#startSession').tap();
  assert.equal(await other.locator('#sessionItems summary').isVisible(), true);
  console.log('Actual JSON download, keyboard-driven import into fresh profile, reload, rejection, quota failure and offline session checked');

  assert.equal(await other.locator('.feature-link .scene-motion').count() >= 5, true);
  await other.emulateMedia({ reducedMotion: 'no-preference' });
  await other.locator('.feature-link[data-course="english"]').scrollIntoViewIfNeeded();
  await other.waitForFunction(() => {
    const ship = getComputedStyle(document.querySelector('.vessel'));
    return ship.animationName === 'sail' && ship.animationPlayState === 'running' &&
      getComputedStyle(document.querySelector('.meter-arm')).animationPlayState === 'paused';
  });
  const pos = await other.locator('.vessel').evaluate(el => getComputedStyle(el).transform);
  await other.waitForFunction(before => getComputedStyle(document.querySelector('.vessel')).transform !== before, pos);
  await other.locator('#motionToggle').evaluate(button => button.click());
  assert.equal(await other.locator('.vessel').evaluate(el => getComputedStyle(el).animationPlayState), 'paused');
  await other.reload();
  await other.waitForSelector('.motion-paused .feature-link');
  await other.evaluate(() => {
    window.open = href => { window.lastPopup = href; };
    document.addEventListener('click', e => { if (e.target.closest('a[data-course]')) e.preventDefault(); });
  });
  for (const [id, [hash]] of Object.entries(features)) {
    const cover = other.locator('.feature-link[data-course="' + id + '"]');
    await cover.focus();
    await other.keyboard.press('Enter');
    await other.locator('#continueButton').evaluate(button => button.click());
    const opened = await other.evaluate(() => window.lastPopup);
    assert.equal(opened, await cover.getAttribute('href'));
    assert.ok(opened.endsWith(hash));
  }
  console.log('Five animated covers, reduced motion, manual pause, keyboard and offline resume checked');
  const clockCtx = await browser.newContext({ reducedMotion: 'reduce', timezoneId: 'Africa/Cairo' });
  const clockPage = await clockCtx.newPage();
  clockPage.on('pageerror', (err) => errors.push(err.message));
  await clockPage.clock.install({ time: new Date('2026-12-07T10:00:00Z') });
  await clockPage.goto(url);
  await clockPage.waitForFunction(() => document.querySelectorAll('.course-card').length === 5);
  await clockPage.locator('#startSession').click();
  await clockPage.clock.fastForward(2 * 60 * 60 * 1000);
  assert.equal(await clockPage.locator('#minutesMetric').textContent(), '15', 'a delayed timer must not overcount');
  assert.equal(await clockPage.locator('.session-result').isVisible(), true);
  await clockPage.locator('[data-minutes="30"]').click();
  assert.equal(await clockPage.locator('#sessionItems').isVisible(), false);
  await clockPage.locator('#startSession').click();
  await clockPage.clock.fastForward(2 * 60 * 60 * 1000);
  assert.equal(await clockPage.locator('#minutesMetric').textContent(), '45');
  await clockPage.locator('#startSession').click();
  await clockPage.locator('#startSession').click();
  assert.equal(await clockPage.locator('#minutesMetric').textContent(), '45', 'ending before one minute must not add fictitious time');
  console.log('Two-hour sleep/wake callbacks capped to 15/30 minutes; short sessions add no fictitious time');
  assert.deepEqual(errors, []);
  if (found.length) {
    console.error(found.join('\n'));
    process.exitCode = 1;
  } else {
    console.log('All browser checks passed (320, 375, 390, 461, 610, 768, 1061, 1440; dark and light).');
  }
} finally {
  await browser?.close();
  await new Promise((done) => server.close(done));
}
