import test from 'node:test';
import assert from 'node:assert/strict';
import { cinema, courses } from '../src/data.js';

test('published film titles, timings and one-based lesson routes agree', () => {
  const count = { biology: 7, physics: 8, chemistry: 5, arabic: 6, english: 28 };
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
  assert.equal(cinema.length, 54);
  assert.equal(cinema.reduce((seconds, f) => seconds + f.d, 0), 125388);
  assert.equal(routes.size, 340);
});
