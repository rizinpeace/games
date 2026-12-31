import test from 'node:test'; import assert from 'node:assert/strict';
const mem = new Map([['gn.quizzes', JSON.stringify([{ id: 'c1', name: 'Old', q: [['A?', 'x', 'y']] }])]]); globalThis.localStorage = { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, v) };
const C = await import('../js/lib/content.js');
test('built-in lists survive cleaning unchanged', () => { for (const k of Object.keys(C.SPEC)) assert.deepEqual(C.clean(k, C.builtIn(k)), C.builtIn(k), k); });
test('quizzes from the first quiz maker are kept', () => { assert.equal(C.get('quiz')[0].name, 'Old'); assert.equal(C.get('quiz').length, 7); });
test('bad data never reaches a game', () => { assert.equal(C.clean('henyo', { a: 1 }), null); assert.deepEqual(C.clean('henyo', [['Tao', [' Lola ', 'lola', 3, '']], ['Halo-halo', ['x']], 'junk', ['Wala', []]]), [['Tao', ['Lola']]]); assert.equal(C.clean('quiz', [{ name: 'x', q: [['only text']] }]), null); assert.equal(C.clean('doodle', [['easy', ['a']]])[0][1].length > 3, true); });
test('phrase limits', () => { assert.equal(C.problem('phrase', 'Señorita Niña'), ''); assert.ok(C.problem('phrase', 'Supercalifragilistic')); assert.ok(C.problem('phrase', '12 3')); });
