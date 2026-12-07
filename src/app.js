import { courses, courseById, reviewItems } from './data.js';
import { calculateStreak, dueReviews, exportPayload, importAndSavePayload, loadState, registerStudy, reviewState, saveState } from './storage.js';
import { answerCurrent, createReviewSession, currentSessionCard, elapsedSessionMinutes, sessionProgress } from './review-session.js';

const $ = (selector) => document.querySelector(selector);
let state = loadState();
let duration = 15;
let activeSession = null;
let sessionStartedAt = null;
let timerId = null;
let deadline = null;
let installPrompt = null;
let sessionFinished = false;
let sessionAnswerLocked = false;
let lastSessionMinutes = 0;

function save() {
  const saved = saveState(state);
  $('#storageWarning').hidden = saved;
  renderMetrics(); renderReview();
  return saved;
}
function toast(message) {
  const el = $('#toast'); el.textContent = message; el.classList.add('show');
  window.clearTimeout(toast.timer); toast.timer = window.setTimeout(() => el.classList.remove('show'), 2400);
}
function renderCourses() {
  const q = normalize($('#searchInput').value.trim());
  const kind = $('#typeFilter').value;
  const filtered = courses.filter((course) => (kind === 'all' || course.kind === kind) && normalize([course.title, course.subtitle, course.detail, ...course.tags].join(' ')).includes(q));
  $('#courseGrid').innerHTML = filtered.map((course) => `<article class="course-card" style="--course-color:${course.color}"><span class="course-glow"></span><div class="course-top"><span class="course-icon" aria-hidden="true">${course.icon}</span><span class="course-type">${course.kind === 'lab' ? 'معمل تفاعلي' : 'مسار تعلّم'}</span></div><h3>${escapeHtml(course.title)}</h3><p>${escapeHtml(course.detail)}</p><div class="course-meta"><span><strong>${escapeHtml(course.count)}</strong></span><span>${escapeHtml(course.subtitle)}</span></div><a class="course-link" href="${course.url}" target="_blank" rel="noopener noreferrer" data-course="${course.id}">${escapeHtml(course.featured)} <span>↗</span></a></article>`).join('');
  $('#emptyCourses').hidden = filtered.length > 0;
}
function renderMetrics() {
  const completed = Object.keys(state.progress).filter((id) => state.progress[id]?.visited).length;
  $('#minutesMetric').textContent = state.minutes;
  $('#doneMetric').textContent = completed;
  $('#streakMetric').textContent = calculateStreak(state.studyDates);
  const todayCount = dueReviews(state, reviewItems).length;
  const allCount = reviewItems.length;
  const percent = allCount ? Math.round((allCount - todayCount) / allCount * 100) : 0;
  $('#heroPercent').textContent = `${percent}%`;
}
function renderReview() {
  const due = new Set(dueReviews(state, reviewItems).map((item) => item.id));
  $('#dueCount').textContent = due.size;
  $('#reviewList').innerHTML = reviewItems.map((item) => {
    const course = courseById(item.courseId); const schedule = state.reviews[item.id];
    const mastered = schedule?.repetitions >= 5;
    return `<article class="review-card ${mastered ? 'is-mastered' : ''}"><header><span>${escapeHtml(course.title)} · ${escapeHtml(item.title)}</span><strong>${due.has(item.id) ? 'مستحقة الآن' : mastered ? 'ثابتة' : 'لاحقًا'}</strong></header><h3>${escapeHtml(item.question)}</h3><details><summary>اكشف الإجابة</summary><p class="answer">${escapeHtml(item.answer)}</p></details><div class="review-actions"><button type="button" data-review="${item.id}" data-understood="true">عرفتها ✓</button><button type="button" data-review="${item.id}" data-understood="false">أراجعها</button><small>${schedule?.repetitions ? `${schedule.repetitions} مراجعات ناجحة` : 'لم تراجع بعد'}</small></div></article>`;
  }).join('');
}
function prepareSession() {
  const due = dueReviews(state, reviewItems);
  const count = duration === 15 ? 3 : 6;
  const selected = due.length
    ? due.slice(0, count)
    : reviewItems.slice().sort((a, b) => (state.reviews[a.id]?.dueAt ?? '').localeCompare(state.reviews[b.id]?.dueAt ?? '')).slice(0, count);
  return createReviewSession(selected, count);
}
function renderSession() {
  const progress = sessionProgress(activeSession);
  $('#sessionCount').textContent = String(sessionStartedAt && !sessionFinished ? progress.currentNumber : progress.total).padStart(2, '0');
  $('#sessionTitle').textContent = sessionFinished
    ? 'انتهت الجلسة'
    : progress.total && sessionStartedAt
      ? progress.complete ? 'اكتملت بطاقات الجلسة' : `جلسة ${duration} دقيقة · البطاقة ${progress.currentNumber} من ${progress.total}`
      : progress.total ? `جلسة ${duration} دقيقة · ${progress.total} بطاقات` : 'لا توجد بطاقات للمراجعة';
  $('#sessionDescription').textContent = sessionFinished
    ? lastSessionMinutes ? `سجّلنا ${lastSessionMinutes} دقيقة في تقدمك.` : 'انتهت الجلسة قبل اكتمال دقيقة. احتفظنا بإجاباتك دون إضافة وقت دراسة.'
    : progress.total && progress.complete ? 'أنهيت بطاقات الجلسة. يمكنك إنهاء الوقت الآن أو ترك المؤقت يكمل مدته.'
      : progress.total ? 'استرجع الإجابة أولًا. البطاقة التي تتعثر فيها تعود مرة واحدة بعد بقية البطاقات.' : 'ستظهر بطاقات هنا عند إضافة مواد للمراجعة.';

  const container = $('#sessionItems');
  if (!sessionStartedAt && !sessionFinished) { container.hidden = true; return; }
  container.hidden = false;

  if (sessionFinished) {
    const resultText = progress.complete
      ? `أكملت البطاقات كلها (${progress.total}).`
      : `توقفت بعد ${progress.position} من ${progress.total} بطاقات؛ يمكنك متابعة البقية في جلسة أخرى.`;
    container.innerHTML = `<div class="session-result" role="status"><b>${escapeHtml(resultText)}</b><p>البطاقات التي لم تتذكرها تظل مستحقة للمراجعة.</p><progress max="${Math.max(progress.total, 1)}" value="${progress.position}" aria-label="تقدم بطاقات الجلسة"></progress></div>`;
    return;
  }

  const entry = currentSessionCard(activeSession);
  if (!entry) {
    container.innerHTML = `<div class="session-result" role="status"><b>أكملت بطاقات الجلسة كلها.</b><p>يمكنك إنهاء وقت المذاكرة الآن أو ترك المؤقت يكمل مدته.</p><progress max="${Math.max(progress.total, 1)}" value="${progress.position}" aria-label="تقدم بطاقات الجلسة"></progress></div>`;
    return;
  }

  const item = reviewItems.find((card) => card.id === entry.id);
  if (!item) return;
  const course = courseById(item.courseId);
  container.innerHTML = `<div class="session-progress" role="status" aria-live="polite"><div><span>تقدم الجلسة</span><strong>البطاقة ${progress.currentNumber} من ${progress.total}</strong></div><progress max="${progress.total}" value="${progress.position}" aria-label="تقدم بطاقات الجلسة"></progress></div><article class="session-item"><small>${escapeHtml(course.title)} · ${entry.attempt ? 'إعادة للمراجعة' : item.title}</small><b>${escapeHtml(item.title)}</b><p>${escapeHtml(item.question)}</p><details><summary>أظهر الإجابة</summary><p class="answer">${escapeHtml(item.answer)}</p></details><a href="${course.url}" target="_blank" rel="noopener noreferrer" data-course="${course.id}">${escapeHtml(item.linkLabel)} ↗</a><div class="review-actions"><button type="button" data-session-card="${escapeHtml(entry.id)}" data-session-attempt="${entry.attempt}" data-understood="true">تذكرتها ✓</button><button type="button" data-session-card="${escapeHtml(entry.id)}" data-session-attempt="${entry.attempt}" data-understood="false">أعدها لاحقًا</button></div></article>`;
}
function toggleSession() {
  if (!sessionStartedAt) {
    if (!activeSession || sessionProgress(activeSession).complete) activeSession = prepareSession();
    if (!sessionProgress(activeSession).total) { renderSession(); toast('لا توجد بطاقات متاحة للمراجعة الآن.'); return; }
    sessionFinished = false;
    sessionStartedAt = Date.now(); deadline = sessionStartedAt + duration * 60000;
    renderSession();
    timerId = window.setInterval(updateTimer, 1000); updateTimer();
  } else {
    const elapsed = elapsedSessionMinutes(sessionStartedAt, Date.now(), duration);
    lastSessionMinutes = elapsed;
    if (elapsed) state = registerStudy(state, elapsed);
    clearInterval(timerId); timerId = null; sessionStartedAt = null; deadline = null;
    $('#startSession').innerHTML = 'ابدأ جلسة اليوم <span>←</span>';
    sessionFinished = true;
    const saved = save(); renderSession();
    toast(!saved ? 'تعذر حفظ تقدمك؛ هو متاح في هذه الصفحة فقط. صدّر نسخة قبل الإغلاق.' : elapsed ? `انتهت الجلسة. سجّلنا ${elapsed} دقيقة دراسة.` : 'انتهت الجلسة قبل اكتمال دقيقة. احتفظنا بإجاباتك.');
  }
}
function updateTimer() {
  if (!deadline) return;
  const seconds = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
  $('#startSession').textContent = `إنهاء الجلسة · ${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;
  if (!seconds) toggleSession();
}
function applyReview(id, understood) {
  const item = reviewItems.find((entry) => entry.id === id); if (!item) return;
  state = reviewState(state, id, understood);
  if (understood) state.progress[item.courseId] = { ...(state.progress[item.courseId] ?? {}), visited: true };
  const saved = save();
  if (!sessionStartedAt) { activeSession = prepareSession(); sessionFinished = false; renderSession(); }
  toast(!saved ? 'إجابتك متاحة في هذه الصفحة فقط؛ تعذر حفظها. صدّر نسخة من تقدمك.' : understood ? 'سجّلنا إجابة صحيحة، والبطاقة ستعود لاحقًا.' : 'سنذكّرك بهذه البطاقة في الجلسة التالية.');
}
function answerSessionCard(button) {
  if (sessionAnswerLocked || sessionFinished) return;
  const expectedCard = { id: button.dataset.sessionCard, attempt: Number(button.dataset.sessionAttempt) };
  const current = currentSessionCard(activeSession);
  if (!current || current.id !== expectedCard.id || current.attempt !== expectedCard.attempt) return;

  sessionAnswerLocked = true;
  window.setTimeout(() => { sessionAnswerLocked = false; }, 260);
  const understood = button.dataset.understood === 'true';
  state = reviewState(state, current.id, understood);
  const item = reviewItems.find((entry) => entry.id === current.id);
  if (understood && item) state.progress[item.courseId] = { ...(state.progress[item.courseId] ?? {}), visited: true };
  activeSession = answerCurrent(activeSession, expectedCard, understood);
  const saved = save(); renderSession();
  $('#sessionItems [data-session-card]')?.focus({ preventScroll: true });
  if (!saved) toast('إجابتك متاحة في هذه الصفحة فقط؛ تعذر حفظها. صدّر نسخة من تقدمك.');
  else if (!understood && current.attempt === 0) toast('سنضع البطاقة في آخر الجلسة لتراجعها مرة أخرى.');
  else if (!understood) toast('ستظل البطاقة مستحقة في مراجعة لاحقة.');
  else toast('سجّلنا إجابتك، انتقل للبطاقة التالية.');
}
function toggleTheme() {
  const light = document.body.classList.toggle('light'); state.theme = light ? 'light' : 'dark';
  document.querySelector('meta[name="theme-color"]').content = light ? '#f4f7f7' : '#0b1726';
  $('#themeToggle').textContent = light ? '☾' : '☼'; save();
}
function exportProgress() {
  const blob = new Blob([JSON.stringify(exportPayload(state), null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a'); link.href = url; link.download = `study-lab-progress-${new Date().toISOString().slice(0, 10)}.json`; link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000); toast('تم تجهيز نسخة تقدمك.');
}
async function importProgress(file) {
  if (!file) return;
  if (sessionStartedAt) { toast('أنه الجلسة الحالية أولًا، ثم استورد تقدمك.'); $('#importInput').value = ''; return; }
  try { const imported = importAndSavePayload(JSON.parse(await file.text())); state = imported; $('#storageWarning').hidden = true; applyTheme(); renderCourses(); renderMetrics(); renderReview(); if (!sessionStartedAt) { activeSession = prepareSession(); sessionFinished = false; } renderSession(); toast('استعدنا بيانات التقدم بنجاح.'); }
  catch (error) { toast(error instanceof SyntaxError ? 'ملف التقدم غير صالح. اختر ملف JSON صادرًا من البوابة.' : error.message || 'تعذر قراءة ملف التقدم.'); }
  $('#importInput').value = '';
}
function applyTheme() { const light = state.theme === 'light'; document.body.classList.toggle('light', light); $('#themeToggle').textContent = light ? '☾' : '☼'; document.querySelector('meta[name="theme-color"]').content = light ? '#f4f7f7' : '#0b1726'; }
function normalize(value) { return value.normalize('NFKD').replace(/[\u064B-\u065F\u0670]/g, '').replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي').toLocaleLowerCase('ar'); }
function escapeHtml(value) { return String(value).replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]); }

$('#searchInput').addEventListener('input', renderCourses);
$('#typeFilter').addEventListener('change', renderCourses);
$('#themeToggle').addEventListener('click', toggleTheme);
$('#startSession').addEventListener('click', toggleSession);
document.querySelectorAll('[data-minutes]').forEach((button) => button.addEventListener('click', () => { if (sessionStartedAt) return; duration = Number(button.dataset.minutes); document.querySelectorAll('[data-minutes]').forEach((other) => { const selected = other === button; other.classList.toggle('active', selected); other.setAttribute('aria-pressed', String(selected)); }); activeSession = prepareSession(); sessionFinished = false; renderSession(); }));
$('#reviewList').addEventListener('click', (event) => { const button = event.target.closest('[data-review]'); if (button) applyReview(button.dataset.review, button.dataset.understood === 'true'); });
$('#sessionItems').addEventListener('click', (event) => { const button = event.target.closest('[data-session-card]'); if (button) answerSessionCard(button); });
document.addEventListener('click', (event) => { const link = event.target.closest('[data-course]'); if (!link) return; state.lastCourse = link.dataset.course; state.progress[link.dataset.course] = { ...(state.progress[link.dataset.course] ?? {}), visited: true }; save(); });
$('#continueButton').addEventListener('click', () => { const course = courseById(state.lastCourse) ?? courses[0]; window.open(course.url, '_blank', 'noopener,noreferrer'); state.progress[course.id] = { ...(state.progress[course.id] ?? {}), visited: true }; save(); });
$('#exportButton').addEventListener('click', exportProgress);
$('#importButton').addEventListener('click', () => $('#importInput').click());
$('#importInput').addEventListener('change', (event) => importProgress(event.target.files[0]));
$('#installButton').addEventListener('click', async () => { if (!installPrompt) return; installPrompt.prompt(); await installPrompt.userChoice; installPrompt = null; $('#installButton').hidden = true; });
window.addEventListener('beforeinstallprompt', (event) => { event.preventDefault(); installPrompt = event; $('#installButton').hidden = false; });

applyTheme(); renderCourses(); renderMetrics(); renderReview(); activeSession = prepareSession(); renderSession();
if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) navigator.serviceWorker.register(new URL('../sw.js', import.meta.url)).catch(() => {});
