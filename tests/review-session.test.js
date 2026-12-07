import test from 'node:test';
import assert from 'node:assert/strict';
import { answerCurrent, createReviewSession, currentSessionCard, elapsedSessionMinutes, sessionProgress } from '../src/review-session.js';

const cards = [{ id: 'a' }, { id: 'b' }, { id: 'c' }];

test('session time counts completed minutes and caps a late callback at the chosen duration', () => {
  const startedAt = Date.parse('2026-12-07T10:00:00Z');
  assert.equal(elapsedSessionMinutes(startedAt, startedAt + 90000, 15), 1);
  assert.equal(elapsedSessionMinutes(startedAt, startedAt + 7200000, 15), 15);
  assert.equal(elapsedSessionMinutes(startedAt, startedAt + 7200000, 30), 30);
  assert.equal(elapsedSessionMinutes(startedAt, startedAt + 59000, 15), 0);
  assert.equal(elapsedSessionMinutes(startedAt, startedAt - 60000, 15), 0);
});

test('session queue is unique, ordered, and capped at the chosen size', () => {
  const session = createReviewSession([{ id: 'a' }, { id: 'a' }, { id: 'b' }, { id: 'c' }], 2);
  assert.deepEqual(session.queue, [{ id: 'a', attempt: 0 }, { id: 'b', attempt: 0 }]);
  assert.equal(sessionProgress(session).currentNumber, 1);
});

test('a missed card returns once after all cards already in the session', () => {
  let session = createReviewSession(cards, 3);
  const first = currentSessionCard(session);
  session = answerCurrent(session, first, false);
  assert.equal(currentSessionCard(session).id, 'b');
  assert.deepEqual(session.queue.map((card) => card.id), ['a', 'b', 'c', 'a']);
  assert.deepEqual(sessionProgress(session), { total: 4, position: 1, currentNumber: 2, complete: false });
});

test('a stale or duplicate answer cannot skip the current card or add another retry', () => {
  let session = createReviewSession(cards, 3);
  const first = currentSessionCard(session);
  session = answerCurrent(session, first, false);
  const next = currentSessionCard(session);
  assert.equal(answerCurrent(session, first, false), session);
  session = answerCurrent(session, next, true);
  const third = currentSessionCard(session);
  session = answerCurrent(session, third, true);
  const retry = currentSessionCard(session);
  assert.deepEqual(retry, { id: 'a', attempt: 1 });
  session = answerCurrent(session, retry, false);
  assert.deepEqual(session.queue.map((card) => card.id), ['a', 'b', 'c', 'a']);
  assert.equal(sessionProgress(session).complete, true);
  assert.equal(answerCurrent(session, retry, false), session);
});

test('a correct second attempt completes the card without another retry', () => {
  let session = createReviewSession(cards, 1);
  session = answerCurrent(session, currentSessionCard(session), false);
  const retry = currentSessionCard(session);
  session = answerCurrent(session, retry, true);
  assert.deepEqual(sessionProgress(session), { total: 2, position: 2, currentNumber: 2, complete: true });
});

test('empty sessions are immediately complete and reject answers', () => {
  const session = createReviewSession([], 3);
  assert.equal(currentSessionCard(session), null);
  assert.equal(answerCurrent(session, { id: 'missing', attempt: 0 }, false), session);
  assert.deepEqual(sessionProgress(session), { total: 0, position: 0, currentNumber: 0, complete: true });
  assert.deepEqual(createReviewSession(cards, 0), { queue: [], index: 0 });
});
