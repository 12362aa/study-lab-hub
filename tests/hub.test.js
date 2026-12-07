import test from 'node:test';
import assert from 'node:assert/strict';
import { courses, reviewItems } from '../src/data.js';
import { calculateStreak, dueReviews, exportPayload, importAndSavePayload, importPayload, loadState, normalizeState, registerStudy, reviewState, saveState } from '../src/storage.js';

test('hub maps all five independently published study sites', () => {
  assert.equal(courses.length, 5); assert.equal(new Set(courses.map((course) => course.id)).size, 5);
  assert.ok(courses.every((course) => course.url.startsWith('https://')));
});
test('review set provides three original cards per subject', () => {
  assert.equal(reviewItems.length, 15);
  for (const course of courses) assert.equal(reviewItems.filter((item) => item.courseId === course.id).length, 3);
});
test('state loads safely and persists a normalized shape', () => {
  const map = new Map(); const storage = { getItem: (key) => map.get(key) ?? null, setItem: (key, value) => map.set(key, value) };
  assert.equal(loadState(storage).minutes, 0);
  saveState({ minutes: -4, studyDates: ['2026-12-07', 'bad'], theme: 'light' }, storage);
  const restored = loadState(storage); assert.equal(restored.minutes, 0); assert.deepEqual(restored.studyDates, ['2026-12-07']); assert.equal(restored.theme, 'light');
});
test('storage denial does not interrupt study interactions', () => {
  const unavailable = { getItem() { throw new Error('blocked'); }, setItem() { throw new Error('quota'); } };
  assert.equal(loadState(unavailable).minutes, 0);
  assert.equal(saveState(normalizeState({ minutes: 3 }), unavailable), false);
});
test('spaced review moves successful cards out and missed cards remain due', () => {
  const now = new Date('2026-12-07T12:00:00Z'); const base = normalizeState({});
  const learned = reviewState(base, 'p-ohm', true, now); assert.equal(dueReviews(learned, reviewItems, now).some((item) => item.id === 'p-ohm'), false);
  const retried = reviewState(learned, 'p-ohm', false, now); assert.equal(dueReviews(retried, reviewItems, now).some((item) => item.id === 'p-ohm'), true);
});
test('export and import preserve progress while rejecting unrelated files', () => {
  const state = registerStudy({ ...normalizeState({}), progress: { physics: { visited: true } } }, 12, '2026-12-07');
  const payload = exportPayload(state, '2026-12-07T12:00:00Z'); assert.deepEqual(importPayload(payload), state);
  assert.throws(() => importPayload({ app: 'other', schema: 1, data: {} }), /غير صالح/);
  assert.throws(() => importPayload({ app: 'study-lab-hub', schema: 1, data: {} }), /غير صالح/);
  assert.throws(() => importPayload({ app: 'study-lab-hub', schema: 1, data: [] }), /غير صالح/);
  assert.throws(() => importPayload({ ...payload, data: { ...payload.data, progress: [] } }), /غير صالح/);
});
test('failed import persistence is rejected before the caller replaces current state', () => {
  const payload = exportPayload(registerStudy(normalizeState({}), 7, '2026-12-07'));
  const storage = { setItem() { throw new Error('quota'); } };
  assert.throws(() => importAndSavePayload(payload, storage), /تعذر حفظ البيانات/);
});
test('due cards include new items and respect future dates', () => {
  const now = new Date('2026-12-07T12:00:00Z');
  const state = normalizeState({ reviews: { 'p-ohm': { repetitions: 1, dueAt: '2026-12-10T12:00:00.000Z' } } });
  assert.equal(dueReviews(state, reviewItems, now).length, 14);
});
test('malformed review schedules normalize safely and remain reviewable', () => {
  const now = new Date('2026-12-07T12:00:00Z');
  const state = normalizeState({ reviews: { 'p-ohm': { repetitions: 'bad', dueAt: 'not-a-date' }, extra: { repetitions: 99, dueAt: 0 } } }, now);
  assert.deepEqual(state.reviews['p-ohm'], { repetitions: 0, dueAt: '2026-12-07T12:00:00.000Z' });
  assert.deepEqual(state.reviews.extra, { repetitions: 5, dueAt: '2026-12-07T12:00:00.000Z' });
  assert.equal(dueReviews(state, reviewItems, now).some((item) => item.id === 'p-ohm'), true);
  assert.doesNotThrow(() => reviewState(state, 'p-ohm', true, now));
  assert.equal(reviewState(state, 'p-ohm', true, now).reviews['p-ohm'].repetitions, 1);
});
test('local study dates and streaks agree across UTC day boundaries', () => {
  const now = new Date('2026-12-07T00:30:00-05:00');
  const local = new Date(now.getTime());
  const key = `${local.getFullYear()}-${String(local.getMonth() + 1).padStart(2, '0')}-${String(local.getDate()).padStart(2, '0')}`;
  const state = registerStudy(normalizeState({}), 5, key);
  assert.equal(state.studyDates.at(-1), key);
  assert.equal(calculateStreak(state.studyDates, now), 1);
});
