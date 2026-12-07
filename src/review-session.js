export function createReviewSession(items, limit = Array.isArray(items) ? items.length : 0) {
  if (!Array.isArray(items)) return { queue: [], index: 0 };
  const maxItems = Number.isFinite(limit) ? Math.max(0, Math.floor(limit)) : items.length;
  if (!maxItems) return { queue: [], index: 0 };
  const seen = new Set();
  const queue = [];

  for (const item of items) {
    if (!item || typeof item.id !== 'string' || !item.id || seen.has(item.id)) continue;
    seen.add(item.id);
    queue.push({ id: item.id, attempt: 0 });
    if (queue.length >= maxItems) break;
  }

  return { queue, index: 0 };
}

export function currentSessionCard(session) {
  if (!session || !Array.isArray(session.queue) || !Number.isInteger(session.index)) return null;
  return session.queue[session.index] ?? null;
}

export function answerCurrent(session, expectedCard, understood) {
  const current = currentSessionCard(session);
  if (!current || !expectedCard || current.id !== expectedCard.id || current.attempt !== expectedCard.attempt || typeof understood !== 'boolean') return session;

  const queue = session.queue.slice();
  if (!understood && current.attempt === 0) queue.push({ id: current.id, attempt: 1 });
  return { ...session, queue, index: session.index + 1 };
}

export function sessionProgress(session) {
  const total = Array.isArray(session?.queue) ? session.queue.length : 0;
  const rawIndex = Number.isInteger(session?.index) ? Math.max(0, session.index) : 0;
  const position = Math.min(rawIndex, total);
  return { total, position, currentNumber: position < total ? position + 1 : total, complete: position >= total };
}

export function elapsedSessionMinutes(startedAt, endedAt, plannedMinutes) {
  if (![startedAt, endedAt, plannedMinutes].every(Number.isFinite)) return 0;
  const elapsed = Math.floor((endedAt - startedAt) / 60000);
  return Math.max(0, Math.min(Math.floor(plannedMinutes), elapsed));
}
