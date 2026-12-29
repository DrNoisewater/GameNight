// All mini golf courses. Add a course: put its file in courses/ and list it here.
'use strict';
const P = require('../../public/js/golf/physics');
const COURSES = ['haunted', 'pirate', 'playroom', 'temple'].map(c => require('./courses/' + c));
const byId = Object.fromEntries(COURSES.map(c => [c.id, c]));
const cache = new Map();
function hole(courseId, i) {
  const k = `${courseId}:${i}`;
  if (!cache.has(k)) cache.set(k, P.prepare(byId[courseId].holes[i]));
  return cache.get(k);
}
module.exports = { COURSES, byId, hole };
