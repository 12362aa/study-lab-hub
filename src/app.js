import { courseScene, highlights } from './posters.js';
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
const numeral = (n) => n.toLocaleString('ar-EG');
$('#filmCount').textContent = numeral(cinema.length);
const halls = new Map(courses.map((course) => {
  const choice = highlights[course.id];
  const films = cinema.filter((f) => f.course === course.id);
  const entries = films.flatMap((film) => {
    const route = '#film-' + film.n;
    const isStory = choice.story && choice.n === film.n;
    const names = [film.title, film.en, isStory && choice.aliases].filter(Boolean).join(' ');
    return [
      { course, film, route, title: film.title, words: normalize(names), seconds: film.d },
      ...film.chapters.map(([seconds, title], i) => ({
        course, film, route: route + '-' + (i + 1), title, seconds, lesson: true,
        words: normalize(title + (isStory && course.id === 'arabic' && i === 11 ? ' الأيام الجزء الثاني طه حسين' : '')),
      })),
    ];
  });
  const key = '#film-' + choice.n + '-' + choice.chapter;
  let feature = entries.find(e => e.route === key);
  if (choice.shot) {
    // لا نقبل أي جزء إضافي في الرابط المستعاد إلا اللقطة المحددة هنا.
    feature = { ...feature, route: key + '-' + choice.shot, title: choice.title,
      words: normalize(choice.title + ' ' + choice.aliases), seconds: choice.at };
    entries.push(feature);
  }
  return [course.id, { count: films.length, entries, feature, routes: new Set(['#films', ...entries.map((e) => e.route)]) }];
}));

// نحافظ على هوية الأغلفة أثناء البحث، حتى لا تبدأ الحركة من جديد مع كل حرف.
const visibility = 'IntersectionObserver' in window ? new IntersectionObserver(changes => {
  for (const change of changes) change.target.classList.toggle('in-view', change.isIntersecting);
}) : null;
function syncVisibility() {
  document.body.classList.toggle('tab-hidden', document.hidden);
}
document.addEventListener('visibilitychange', syncVisibility);
syncVisibility();

function filmLink(course) {
  const { feature } = halls.get(course.id);
  const { title, story } = highlights[course.id];
  const when = timecode(story ? feature.film.d : feature.seconds);
  const detail = story ? 'قصة بحوار مولّد' : 'شاهد من';
  return `<a class="feature-link" href="${course.url}${feature.route}" target="_blank" rel="noopener noreferrer"
      data-course="${course.id}" aria-label="شاهد ${escapeHtml(title)}، ${story ? 'قصة بحوار مولّد مدتها' : 'من'} ${when} في تبويب جديد">
    ${courseScene(course.id)}
    <span class="feature-caption"><span class="play-mark" aria-hidden="true">
      <svg viewBox="0 0 24 24" width="23" height="23"><path fill="currentColor" d="M6 4Q6 2 8 3L21 11Q22 12 21 13L8 21Q6 22 6 20Z"/></svg>
    </span><span><strong>${escapeHtml(title)}</strong><small>${detail} <bdi dir="ltr">${when}</bdi></small></span></span>
  </a>`;
}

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

const cards = new Map(courses.map(course => {
  const card = document.createElement('article');
  card.className = 'course-card';
  card.style.setProperty('--course-color', course.color);
  card.innerHTML = `<span class="course-glow"></span>
    <div class="course-top"><h3>${escapeHtml(course.title)}</h3><span class="course-type">${escapeHtml(course.count)}</span></div>
    ${filmLink(course)}
    ${hallLink(course)}
    <p>${escapeHtml(course.detail)}</p>
    <a class="course-link" href="${course.url}" target="_blank" rel="noopener noreferrer" data-course="${course.id}">${escapeHtml(course.featured)} <span aria-hidden="true">↗</span></a>`;
  const poster = card.querySelector('.feature-link');
  if (visibility) visibility.observe(poster);
  else poster.classList.add('in-view');
  return [course.id, card];
}));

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
  const grid = $('#courseGrid');
  for (const [id, card] of cards) {
    if (!filtered.some(course => course.id === id)) card.remove();
  }
  filtered.forEach((course, i) => {
    const card = cards.get(course.id);
    if (grid.children[i] !== card) grid.insertBefore(card, grid.children[i] ?? null);
  });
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
