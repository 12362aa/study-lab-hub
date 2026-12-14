import { cinema, courses, courseById, reviewItems } from './data.js';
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
// رسوم أصلية مبسطة تلمّح إلى أدوات المادة؛ زخرفية ولا تمثل محاكاة علمية.
function courseScene(id) {
  const scenes = {
    physics: '<path class="scene-grid" d="M40 112H320M53 130V22M94 130V22M135 130V22M176 130V22M217 130V22M258 130V22M299 130V22" fill="none" stroke="currentColor" stroke-width="1" opacity=".12"/><path class="scene-flow" d="M44 80C65 80 65 35 86 35S108 115 130 115S152 35 174 35S196 115 218 115S240 35 262 35S284 80 316 80" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"/><g class="scene-main"><rect x="132" y="49" width="96" height="54" rx="12" fill="var(--bg, #0b1726)" stroke="currentColor" stroke-width="2"/><path d="M148 87A33 33 0 0 1 212 87" fill="none" stroke="currentColor" stroke-width="2"/><path class="scene-sweep" d="M180 87L199 65" stroke="currentColor" stroke-width="3" stroke-linecap="round"/><circle cx="180" cy="87" r="4" fill="currentColor"/><path d="M154 69l4 5m44-5-4 5m-18-19v7" stroke="currentColor" stroke-width="2"/></g><circle class="scene-particle" cx="86" cy="35" r="5" fill="currentColor"/><circle class="scene-particle" cx="262" cy="35" r="3" fill="currentColor"/>',
    chemistry: '<path class="scene-grid" d="M45 124H315" stroke="currentColor" stroke-width="2" opacity=".3"/><g class="scene-main"><path d="M114 26h38m-30 0v40l-30 47q-5 11 8 11h66q13 0 8-11l-30-47V26" fill="none" stroke="currentColor" stroke-width="3" stroke-linejoin="round"/><path class="scene-flow" d="M109 86q13-5 25 0t25 0l16 28q3 7-7 7h-67q-8 0-4-7Z" fill="currentColor" opacity=".24"/><path d="M115 95h10m23 9h8" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></g><g class="scene-detail" fill="none" stroke="currentColor" stroke-width="2"><path d="m229 50 27 16v32l-27 16-27-16V66Zm0 0V29m27 37 19-11m-19 43 19 11m-73-43-19-11"/><circle cx="229" cy="29" r="7"/><circle cx="281" cy="52" r="7"/><circle cx="281" cy="112" r="7"/><circle cx="177" cy="52" r="7"/></g><g class="scene-particle" fill="none" stroke="currentColor" stroke-width="2"><circle cx="129" cy="63" r="4"/><circle cx="141" cy="48" r="3"/><circle cx="119" cy="39" r="2"/></g>',
    biology: '<path class="scene-detail" d="M219 122q-2-48 38-82m-27 54q-14-27-1-41 21 9 19 26m-4-20q2-27 25-30 8 25-12 37" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"/><g class="scene-main" fill="none" stroke="currentColor"><ellipse cx="123" cy="74" rx="65" ry="46" stroke-width="3"/><ellipse cx="124" cy="73" rx="21" ry="17" stroke-width="2"/><path d="M85 50q-17 9 0 17m66 19q21 3 16 17m-66-2q-19-8-15-18" stroke-width="3" stroke-linecap="round"/><circle class="scene-particle" cx="139" cy="51" r="5" stroke-width="2"/><circle class="scene-particle" cx="78" cy="79" r="4" stroke-width="2"/><path d="M101 124h200l-20-15h-37l-16 8h-49l-15-5h-49Z" opacity=".3" stroke-width="2"/></g><path class="scene-flow" d="m119 58 9 9-10 11 10 11m8-31-9 9 10 11-10 11m-8-22h9m-9 11h9" fill="none" stroke="currentColor" stroke-width="2"/>',
    arabic: '<g class="scene-main" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linejoin="round"><path d="M48 44q63-15 126 8v74q-63-23-126-8Zm252 0q-63-15-126 8v74q63-23 126-8Z"/><path d="M174 52v74M62 58q46-9 93 6m-93 8q46-9 93 6m-93 8q46-9 93 6m-93 8q46-9 93 6m34-45q35-11 72-9m-72 23q35-11 72-9m-72 23q27-8 53-8" stroke-width="2" opacity=".6"/></g><path class="scene-detail" d="m239 17 25 9-33 69-18 10 2-21Z" fill="var(--bg, #0b1726)" stroke="currentColor" stroke-width="2.5" stroke-linejoin="round"/><path class="scene-sweep" d="m215 84 16 11m-5 8q-10 13-25 10" fill="none" stroke="currentColor" stroke-width="2"/><circle class="scene-particle" cx="86" cy="29" r="3" fill="currentColor"/><path class="scene-orbit" d="m116 21 4 8 8 4-8 4-4 8-4-8-8-4 8-4Z" fill="none" stroke="currentColor" stroke-width="1.5"/>',
    english: '<g class="scene-main" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linejoin="round"><path d="M61 43q0-12 12-12h127q12 0 12 12v50q0 12-12 12h-89l-24 19v-19H73q-12 0-12-12Z"/><path d="M222 58h52q12 0 12 12v39q0 12-12 12h-11v14l-19-14h-31" opacity=".65"/></g><g class="scene-flow" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"><path d="M92 65v12m13-21v30m13-38v46m13-33v20m13-25v30m13-19v8m13-17v26m13-21v15"/></g><g class="scene-particle" fill="currentColor"><circle cx="237" cy="91" r="3"/><circle cx="251" cy="91" r="3"/><circle cx="265" cy="91" r="3"/></g><path class="scene-orbit" d="m278 24 3 7 7 3-7 3-3 7-3-7-7-3 7-3Z" fill="none" stroke="currentColor" stroke-width="1.5"/>'
  };
  return '<svg class="course-scene scene-' + id + '" viewBox="0 0 360 150" aria-hidden="true" focusable="false"><rect class="scene-backdrop" x="15" y="8" width="330" height="134" rx="25" fill="currentColor" opacity=".045"/>' + (scenes[id] || '') + '</svg>';
}

const numeral = (n) => n.toLocaleString('ar-EG');
const halls = new Map(courses.map((course) => {
  const films = cinema.filter((f) => f.course === course.id);
  const entries = films.flatMap((film) => {
    const route = '#film-' + film.n;
    const names = film.title + ' ' + film.en;
    return [
      { course, film, route, title: film.title, words: normalize(names), seconds: film.d },
      ...film.chapters.map(([seconds, title], i) => ({
        course, film, route: route + '-' + (i + 1), title, words: normalize(title), seconds, lesson: true,
      })),
    ];
  });
  return [course.id, { count: films.length, entries, routes: new Set(['#films', ...entries.map((e) => e.route)]) }];
}));

function hallLink(course) {
  const count = halls.get(course.id).count;
  return `<a class="hall-link" href="${course.url}#films" target="_blank" rel="noopener noreferrer" data-course="${course.id}" aria-label="قاعة أفلام ${escapeHtml(course.title)}">
    <svg aria-hidden="true" viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.7"><rect x="2" y="4" width="20" height="16" rx="4"/><path d="M10 9l5 3-5 3z" stroke-linejoin="round"/></svg>
    قاعة الأفلام <span>${numeral(count)} ${count > 10 ? 'فيلمًا' : 'أفلام'}</span></a>`;
}

function timecode(seconds) {
  const parts = [Math.floor(seconds / 60) % 60, seconds % 60];
  if (seconds >= 3600) parts.unshift(Math.floor(seconds / 3600));
  return parts.map((n) => String(n).padStart(2, '0')).join(':');
}

let results = [];
let shown = 0;
function moreResults() {
  const list = $('#filmHits');
  const page = results.slice(shown, shown + 6);
  list.insertAdjacentHTML('beforeend', page.map(({ course, film, title, lesson, route, seconds }) => {
    const subtitle = lesson ? film.title : film.en;
    return `<a class="film-hit" data-course="${course.id}" href="${course.url}${route}" target="_blank" rel="noopener noreferrer">
      <span><strong dir="auto">${escapeHtml(title)}</strong><small>${escapeHtml(course.title)}${subtitle ? ' · <bdi>' + escapeHtml(subtitle) + '</bdi>' : ''}</small></span>
      <span class="hit-time">${lesson ? 'ابدأ عند' : 'مدة الفيلم'} <bdi dir="ltr">${timecode(seconds)}</bdi></span></a>`;
  }).join(''));
  if (shown && page.length) list.children[shown].focus();
  shown += page.length;
  $('#moreFilms').hidden = shown >= results.length;
}

function findFilms(q, kind) {
  results = [];
  shown = 0;
  $('#filmHits').replaceChildren();
  if (q.length >= 2) {
    const words = q.split(/\s+/);
    for (const course of courses) {
      if (kind !== 'all' && kind !== course.kind) continue;
      for (const hit of halls.get(course.id).entries) {
        if (words.every((word) => hit.words.includes(word))) results.push(hit);
      }
    }
    const rank = (hit) => normalize(hit.title) === q || normalize(hit.film.en) === q && !hit.lesson ? 0 : hit.words.includes(q) ? 1 : 2;
    results.sort((a, b) => rank(a) - rank(b));
  }
  $('#filmResults').hidden = !results.length;
  $('#filmHeading').textContent = results.length ? 'في الأفلام (' + numeral(results.length) + ')' : '';
  if (results.length) moreResults();
  return new Set(results.map((hit) => hit.course.id));
}
$('#moreFilms').addEventListener('click', moreResults);

function renderCourses() {
  const q = normalize($('#searchInput').value.trim());
  const kind = $('#typeFilter').value;
  const matches = findFilms(q, kind);
  const filtered = courses.filter((course) => (kind === 'all' || course.kind === kind) && (matches.has(course.id) || normalize([course.title, course.subtitle, course.detail, ...course.tags].join(' ')).includes(q)));
  $('#courseGrid').innerHTML = filtered.map((course) => `<article class="course-card" style="--course-color:${course.color}"><span class="course-glow"></span>${courseScene(course.id)}<div class="course-top"><span class="course-icon" aria-hidden="true">${course.icon}</span><span class="course-type">${course.kind === 'lab' ? 'معمل تفاعلي' : 'مسار تعلّم'}</span></div><h3>${escapeHtml(course.title)}</h3><p>${escapeHtml(course.detail)}</p><div class="course-meta"><span><strong>${escapeHtml(course.count)}</strong></span><span>${escapeHtml(course.subtitle)}</span></div><a class="course-link" href="${course.url}" target="_blank" rel="noopener noreferrer" data-course="${course.id}">${escapeHtml(course.featured)} <span>↗</span></a>${hallLink(course)}</article>`).join('');
  $('#emptyCourses').hidden = filtered.length > 0;
}
function renderMetrics() {
  const completed = Object.keys(state.progress).filter((id) => state.progress[id]?.visited).length;
  $('#minutesMetric').textContent = state.minutes;
  $('#doneMetric').textContent = completed;
  $('#streakMetric').textContent = calculateStreak(state.studyDates);
  const reviewedCount = reviewItems.filter((item) => Object.hasOwn(state.reviews, item.id)).length;
  const allCount = reviewItems.length;
  const percent = allCount ? Math.round(reviewedCount / allCount * 100) : 0;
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
function normalize(value) {
  return value.normalize('NFKD').replace(/[\p{M}ـ]/gu, '').replace(/ى/g, 'ي')
    .replace(/[٠-٩]/g, (c) => String(c.charCodeAt(0) - 1632))
    .replace(/['’]/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim().toLowerCase();
}
function escapeHtml(value) { return String(value).replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]); }

$('#searchInput').addEventListener('input', renderCourses);
$('#typeFilter').addEventListener('change', renderCourses);
$('#themeToggle').addEventListener('click', toggleTheme);
$('#startSession').addEventListener('click', toggleSession);
document.querySelectorAll('[data-minutes]').forEach((button) => button.addEventListener('click', () => { if (sessionStartedAt) return; duration = Number(button.dataset.minutes); document.querySelectorAll('[data-minutes]').forEach((other) => { const selected = other === button; other.classList.toggle('active', selected); other.setAttribute('aria-pressed', String(selected)); }); activeSession = prepareSession(); sessionFinished = false; renderSession(); }));
$('#reviewList').addEventListener('click', (event) => { const button = event.target.closest('[data-review]'); if (button) applyReview(button.dataset.review, button.dataset.understood === 'true'); });
$('#sessionItems').addEventListener('click', (event) => { const button = event.target.closest('[data-session-card]'); if (button) answerSessionCard(button); });
function remember(course, hash) {
  state.lastCourse = course.id;
  const route = halls.get(course.id).routes.has(hash) ? hash : '';
  state.progress[course.id] = { ...state.progress[course.id], visited: true, route };
  save();
}
document.addEventListener('click', (event) => {
  const link = event.target.closest('a[data-course]');
  if (link) remember(courseById(link.dataset.course), link.hash);
});
$('#continueButton').addEventListener('click', () => {
  const course = courseById(state.lastCourse) ?? courses[0];
  const route = state.progress[course.id]?.route;
  const hash = halls.get(course.id).routes.has(route) ? route : '';
  window.open(course.url + hash, '_blank', 'noopener,noreferrer');
  remember(course, hash);
});
$('#exportButton').addEventListener('click', exportProgress);
$('#importButton').addEventListener('click', () => $('#importInput').click());
$('#importInput').addEventListener('change', (event) => importProgress(event.target.files[0]));
$('#installButton').addEventListener('click', async () => { if (!installPrompt) return; installPrompt.prompt(); await installPrompt.userChoice; installPrompt = null; $('#installButton').hidden = true; });
window.addEventListener('beforeinstallprompt', (event) => { event.preventDefault(); installPrompt = event; $('#installButton').hidden = false; });

applyTheme(); renderCourses(); renderMetrics(); renderReview(); activeSession = prepareSession(); renderSession();
const motionToggle = $('#motionToggle');
if (motionToggle) {
  const motionKey = 'study-lab-hub:motion:v1';
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let paused = false;
  try { paused = localStorage.getItem(motionKey) === 'paused'; } catch {}
  const applyMotion = () => {
    const reduced = reducedMotion.matches;
    document.body.classList.toggle('motion-paused', reduced || paused);
    motionToggle.disabled = reduced;
    motionToggle.setAttribute('aria-pressed', String(reduced || paused));
    motionToggle.textContent = reduced ? 'عرض ثابت حسب النظام' : paused ? 'تشغيل الحركة' : 'إيقاف الحركة';
    motionToggle.title = reduced ? 'الحركة متوقفة احترامًا لإعداد تقليل الحركة في جهازك.' : paused ? 'استئناف حركة الرسوم' : 'إيقاف حركة الرسوم';
  };
  applyMotion();
  reducedMotion.addEventListener('change', applyMotion);
  motionToggle.addEventListener('click', () => {
    if (reducedMotion.matches) return;
    paused = !paused;
    applyMotion();
    try { localStorage.setItem(motionKey, paused ? 'paused' : 'playing'); } catch {}
  });
}
if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) navigator.serviceWorker.register(new URL('../sw.js', import.meta.url)).catch(() => {});
