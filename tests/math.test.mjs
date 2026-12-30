import test from 'node:test'; import assert from 'node:assert/strict';
// The game module needs a few browser globals before it can load.
globalThis.localStorage = { getItem: () => null, setItem() {} }; globalThis.addEventListener = () => {};
const { question } = await import('../js/games/math.js');
for (const level of ['starter', 'explorer', 'captain', 'genius']) test(`${level}: the marked answer is right and choices are distinct`, () => {
  for (let i = 0; i < 20000; i++) { const q = question(level), v = Function(`return ${q.text.replace(/×/g, '*').replace(/÷/g, '/').replace(/−/g, '-')}`)(); assert.equal(v, q.ans, q.text); assert.equal(new Set(q.opts).size, 4, q.text); assert.ok(q.opts.includes(q.ans)); assert.ok(q.opts.every((o) => o >= 0 && Number.isInteger(o)), q.text); }
});
