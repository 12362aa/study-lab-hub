import test from 'node:test';
import assert from 'node:assert/strict';
import { highlights, courseScene } from '../src/posters.js';
import { cinema, courses } from '../src/data.js';

test('published film titles, timings and one-based lesson routes agree', () => {
  const count = { biology: 7, physics: 8, chemistry: 5, arabic: 7, english: 29 };
  const routes = new Set();
  for (const { id, url } of courses) {
    const films = cinema.filter((f) => f.course === id);
    assert.equal(films.length, count[id]);
    for (const [index, film] of films.entries()) {
      assert.equal(film.n, index + 1);
      assert.ok(film.title.trim());
      if (id === 'english') assert.ok(film.en.trim());
      assert.equal(film.chapters[0][0], 0);
      let previous = -1;
      for (const [i, [start, title]] of film.chapters.entries()) {
        assert.ok(title.trim());
        assert.ok(Number.isSafeInteger(start) && start > previous && start < film.d);
        const href = new URL('#film-' + film.n + '-' + (i + 1), url);
        assert.equal(href.origin, 'https://12362aa.github.io');
        routes.add(href.href);
        previous = start;
      }
    }
  }
  assert.equal(cinema.length, 56);
  assert.equal(cinema.reduce((seconds, f) => seconds + f.d, 0), 129166);
  assert.equal(routes.size, 374);
});

test('story cuts carry the full chapter starts and final chapter', () => {
  const days = cinema.find(f => f.course === 'arabic' && f.n === 7);
  const count = cinema.find(f => f.course === 'english' && f.n === 29);
  assert.equal(days.title, 'الأيام');
  assert.equal(days.d, 2903);
  assert.equal(days.chapters.length, 22);
  assert.deepEqual(days.chapters.at(-1), [2721, 'إقبال الصبي على الأدب']);
  assert.equal(count.en, 'The Count of Monte Cristo');
  assert.equal(count.d, 875);
  assert.equal(count.chapters.length, 12);
  assert.deepEqual(count.chapters.at(-1), [803, 'فجر جديد واختيار يحرر المستقبل']);
});

test('every highlight belongs to a published chapter with a distinct local SVG and no external dependencies', () => {
  const ids = new Set();
  for (const { id } of courses) {
    const { n, chapter, at, shot, story } = highlights[id];
    const film = cinema.find(f => f.course === id && f.n === n);
    const [start] = film.chapters[chapter - 1];
    if (story) assert.equal(start, 0);
    if (shot) assert.ok(start <= at && at < (film.chapters[chapter]?.[0] ?? film.d));
    const svg = courseScene(id);
    assert.match(svg, /class="scene-motion /);
    assert.doesNotMatch(svg, /https?:|<image|<script|<video|<audio/);
    for (const [, key] of svg.matchAll(/ id="([^"]+)"/g)) {
      assert.ok(!ids.has(key), key + ' occurs twice');
      ids.add(key);
    }
    for (const [, key] of svg.matchAll(/(?:href="#|url\(#)([\w-]+)/g)) {
      assert.ok(svg.includes(' id="' + key + '"'), key + ' must be defined within the same poster');
    }
  }
});
