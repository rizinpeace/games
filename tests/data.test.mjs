import test from 'node:test'; import assert from 'node:assert/strict';
import { QUIZZES } from '../js/data/quizzes.js'; import { PHRASES, DOODLE, ACT, TOPICS } from '../js/data/words.js';
test('every quiz question has distinct answers', () => { for (const q of QUIZZES) for (const [t, ...a] of q.q) { assert.ok(t.length < 160, t); assert.ok(a.length === 4 || a.length === 2, t); assert.equal(new Set(a).size, a.length, t); } });
test('phrases fit the board', () => { for (const p of Object.values(PHRASES).flat()) { assert.match(p, /^[A-Za-z' &-]+$/); for (const w of p.split(' ')) assert.ok(w.length <= 12, p); } });
test('no repeated words in a deck', () => { for (const l of [...Object.values(PHRASES), ...Object.values(DOODLE), ...Object.values(ACT), TOPICS]) assert.equal(new Set(l).size, l.length); });
