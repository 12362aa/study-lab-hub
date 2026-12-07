const KEY = 'study-lab-hub:v1';

export function freshState() {
  return { schema: 1, progress: {}, reviews: {}, minutes: 0, studyDates: [], theme: 'dark', lastCourse: null };
}

export function loadState(storage) {
  try {
    const target = storage ?? globalThis.localStorage;
    const raw = target?.getItem(KEY);
    if (!raw) return freshState();
    return normalizeState(JSON.parse(raw));
  } catch {
    return freshState();
  }
}

export function normalizeState(value, now = new Date()) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return freshState();
  const clean = freshState();
  clean.progress = isRecord(value.progress) ? value.progress : {};
  clean.reviews = normalizeReviews(value.reviews, now);
  clean.minutes = finiteNonnegative(value.minutes);
  clean.studyDates = Array.isArray(value.studyDates) ? [...new Set(value.studyDates.filter(isDate))].slice(-90) : [];
  clean.theme = value.theme === 'light' ? 'light' : 'dark';
  clean.lastCourse = typeof value.lastCourse === 'string' ? value.lastCourse : null;
  clean.schema = 1;
  return clean;
}

export function saveState(state, storage) {
  try {
    const target = storage ?? globalThis.localStorage;
    if (!target || typeof target.setItem !== 'function') return false;
    target.setItem(KEY, JSON.stringify(normalizeState(state)));
    return true;
  } catch {
    return false;
  }
}

export function reviewState(state, itemId, understood, now = new Date()) {
  const previous = normalizeReviewSchedule(state?.reviews?.[itemId], now);
  const repetitions = understood ? Math.min(previous.repetitions + 1, 5) : 0;
  const days = understood ? [1, 3, 7, 14, 30][repetitions - 1] : 0;
  const dueAt = new Date(safeTime(now) + days * 86400000).toISOString();
  return { ...state, reviews: { ...state.reviews, [itemId]: { repetitions, dueAt } } };
}

export function dueReviews(state, items, now = new Date()) {
  return items.filter((item) => {
    const dueAt = state?.reviews?.[item.id]?.dueAt;
    const parsed = Date.parse(dueAt);
    return !dueAt || !Number.isFinite(parsed) || parsed <= safeTime(now);
  });
}

export function registerStudy(state, minutes, today = localDateKey(new Date())) {
  return { ...state, minutes: state.minutes + Math.max(0, Math.floor(minutes)), studyDates: [...new Set([...state.studyDates, today])].slice(-90) };
}

export function calculateStreak(dates, now = new Date()) {
  if (!Array.isArray(dates) || !dates.length) return 0;
  const set = new Set(dates);
  const date = new Date(safeTime(now));
  date.setHours(0, 0, 0, 0);
  if (!set.has(localDateKey(date))) date.setDate(date.getDate() - 1);
  let count = 0;
  while (set.has(localDateKey(date))) { count++; date.setDate(date.getDate() - 1); }
  return count;
}

export function exportPayload(state, exportedAt = new Date().toISOString()) {
  return { app: 'study-lab-hub', schema: 1, exportedAt, data: normalizeState(state) };
}

export function importPayload(payload) {
  if (!payload || payload.app !== 'study-lab-hub' || payload.schema !== 1 || !isImportState(payload.data)) {
    throw new Error('ملف التقدم غير صالح أو غير مدعوم.');
  }
  return normalizeState(payload.data);
}

export function importAndSavePayload(payload, storage) {
  const imported = importPayload(payload);
  if (!saveState(imported, storage)) throw new Error('تعذر حفظ البيانات على هذا الجهاز؛ لم نغيّر بياناتك الحالية.');
  return imported;
}

function isRecord(value) { return Boolean(value && typeof value === 'object' && !Array.isArray(value)); }
function isImportState(value) {
  return isRecord(value)
    && value.schema === 1
    && isRecord(value.progress)
    && isRecord(value.reviews)
    && Number.isFinite(value.minutes)
    && value.minutes >= 0
    && Array.isArray(value.studyDates)
    && value.studyDates.every(isDate)
    && (value.theme === 'light' || value.theme === 'dark')
    && (value.lastCourse === null || typeof value.lastCourse === 'string');
}
function finiteNonnegative(value) { return Number.isFinite(value) ? Math.max(0, Math.floor(value)) : 0; }
function isDate(value) { return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value); }
function safeTime(value) { const time = value instanceof Date ? value.getTime() : Date.parse(value); return Number.isFinite(time) ? time : Date.now(); }
function localDateKey(date) { return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`; }
function normalizeReviews(value, now) {
  if (!isRecord(value)) return {};
  const reviews = {};
  for (const [itemId, schedule] of Object.entries(value)) {
    if (typeof itemId !== 'string' || !itemId || !isRecord(schedule)) continue;
    reviews[itemId] = normalizeReviewSchedule(schedule, now);
  }
  return reviews;
}
function normalizeReviewSchedule(schedule, now = new Date()) {
  const repetitions = Number.isFinite(schedule?.repetitions) ? Math.min(5, Math.max(0, Math.floor(schedule.repetitions))) : 0;
  const parsed = typeof schedule?.dueAt === 'string' ? Date.parse(schedule.dueAt) : NaN;
  const dueAt = Number.isFinite(parsed) ? new Date(parsed).toISOString() : new Date(safeTime(now)).toISOString();
  return { repetitions, dueAt };
}
