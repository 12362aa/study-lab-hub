import { courses, reviewItems } from '../src/data.js';
if (courses.length !== 5 || new Set(courses.map((c) => c.id)).size !== courses.length) throw new Error('Expected five uniquely identified course sites.');
for (const course of courses) {
  if (!course.title || !course.detail || !course.color || !/^https:\/\//.test(course.url) || !Array.isArray(course.tags)) throw new Error(`Incomplete course: ${course.id}`);
}
if (reviewItems.length < 15 || new Set(reviewItems.map((item) => item.id)).size !== reviewItems.length) throw new Error('Review cards must be unique and cover the initial course set.');
for (const item of reviewItems) if (!courses.some((course) => course.id === item.courseId) || !item.question || !item.answer) throw new Error(`Invalid review card: ${item.id}`);
console.log(`Audit passed: ${courses.length} course links, ${reviewItems.length} original review cards.`);
