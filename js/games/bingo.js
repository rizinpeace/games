import { h, shuffle, store } from '../lib/core.js';
import { icon } from '../lib/art.js';
import { sfx } from '../lib/sound.js';
import { show, btn, dialog, segmented } from '../lib/ui.js';
import { anim, burstAt, confetti, pop, shake, enter, stagger } from '../lib/fx.js';
import { qrcode } from '../../vendor/qrcode.js';

const L = 'BINGO', PATTERNS = [['line', 'Any line'], ['corners', 'Four corners'], ['x', 'Big X'], ['full', 'Full card']], NAME = Object.fromEntries(PATTERNS);
export const letter = (n) => L[Math.floor((n - 1) / 15)];
// A card is made from its number alone, so the caller can rebuild and check any card.
export function card(id) {
  let a = (id * 2654435761) >>> 0; const rnd = () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const cells = Array(25); for (let c = 0; c < 5; c++) { const pool = Array.from({ length: 15 }, (_, i) => c * 15 + i + 1); for (let r = 0; r < 5; r++) cells[r * 5 + c] = pool.splice(Math.floor(rnd() * pool.length), 1)[0]; } cells[12] = 0; return cells;
}
const LINES = [...Array(5).keys()].flatMap((i) => [[0, 1, 2, 3, 4].map((k) => i * 5 + k), [0, 1, 2, 3, 4].map((k) => k * 5 + i)]).concat([[0, 6, 12, 18, 24], [4, 8, 12, 16, 20]]);
// hit(i) says whether cell i is marked. Returns the winning cells, or null.
export function winning(hit, pattern) {
  const all = (x) => x.every((i) => i === 12 || hit(i)), sets = pattern === 'line' ? LINES : pattern === 'corners' ? [[0, 4, 20, 24]] : pattern === 'x' ? [[...new Set([...LINES[10], ...LINES[11]])]] : [[...Array(25).keys()]]; return sets.find(all) || null;
}
const ball = (n, cls = '') => h('span', { class: `ball b${letter(n)} ${cls}` }, h('small', {}, letter(n)), h('b', {}, String(n)));
const head = () => [...L].map((c) => h('span', { class: 'bh b' + c }, c));

export default function bingo(ctx) {
  const { root, game, arg } = ctx; if (arg) return myCard(ctx, arg);
  const opt = { pattern: 'line', auto: 0, voice: 'on', ...store.get('opt.bingo', {}) }, save = () => store.set('opt.bingo', opt);
  show(root, h('section', { class: 'setup still' }, h('div', { class: 'setup-art', html: game.cover() }), h('div', { class: 'panel' }, h('h1', {}, game.title), h('p', { class: 'lead' }, game.blurb),
    segmented('To win', PATTERNS, opt.pattern, (v) => { opt.pattern = v; save(); }), segmented('Draw a ball', [[0, 'When I tap'], [5, 'Every 5 s'], [8, 'Every 8 s']], opt.auto, (v) => { opt.auto = v; save(); }), segmented('Say the numbers aloud', [['on', 'Yes'], ['off', 'No']], opt.voice, (v) => { opt.voice = v; save(); }),
    btn('Call the numbers', () => caller(ctx, opt), 'main big'), btn('Just give me a card', () => myCard(ctx, opt.pattern), 'big')))); enter(root.querySelector('.panel'), 60);
}

function ticket(pattern) {
  const url = location.href.split('#')[0] + '#bingo-' + pattern, qr = qrcode(0, 'M'); qr.addData(url); qr.make();
  return h('div', { class: 'bn-ticket' }, h('div', { class: 'qr', html: qr.createSvgTag({ scalable: true, margin: 1 }) }), h('p', {}, 'Scan to get a card on your phone. Or open ', h('b', {}, location.host), ', choose Bingo Night, then "Just give me a card".'));
}

function caller({ root, s, game }, { pattern, auto, voice }) {
  const left = shuffle(Array.from({ length: 75 }, (_, i) => i + 1)), called = new Set(); let stopAuto = null, busy = false;
  const big = h('div', { class: 'bn-big', 'aria-live': 'polite' }, h('p', {}, 'Ready?')), last = h('div', { class: 'bn-last' }), cells = Array.from({ length: 75 }, (_, i) => h('span', {}, String(i + 1))), count = h('p', { class: 'bn-count' }, 'No balls drawn yet');
  const grid = h('div', { class: 'bn-grid' }, [...L].map((c, r) => [h('span', { class: 'bh b' + c }, c), cells.slice(r * 15, r * 15 + 15)]));
  const speak = (n) => { if (voice !== 'on' || !window.speechSynthesis) return; try { speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(`${letter(n)}, ${n}`); u.rate = 0.85; speechSynthesis.speak(u); } catch { /* no voice on this device */ } }; s.add(() => window.speechSynthesis?.cancel());
  async function draw() {
    if (busy || !left.length) return; busy = true; const n = left.pop(); sfx.whoosh(); const prev = big.querySelector('.ball'); if (prev) { prev.classList.add('mini'); last.prepend(prev); if (last.children.length > 5) last.lastChild.remove(); }
    const b = ball(n); big.replaceChildren(b); anim(b, [{ transform: 'translateY(-70vh) rotate(-540deg)' }, { transform: 'none', offset: 0.6 }, { transform: 'translateY(-12%)', offset: 0.78 }, { transform: 'none' }], { duration: 900, easing: 'ease-in-out' });
    await s.wait(620); sfx.ding(); speak(n); called.add(n); cells[n - 1].classList.add('on', 'b' + letter(n)); pop(cells[n - 1], 1.5); count.textContent = `${called.size} of 75 drawn`; busy = false; drawB.disabled = !left.length; if (!left.length) setAuto(false);
  }
  const drawB = btn('Draw a ball', () => draw(), 'main big'), autoB = auto > 0 && btn('Start drawing', () => setAuto(!stopAuto), 'main big');
  function setAuto(on) { stopAuto?.(); stopAuto = null; if (on) { draw(); stopAuto = s.every(() => { if (!document.querySelector('dialog')) draw(); }, auto * 1000); } if (autoB) autoB.textContent = on ? 'Pause' : 'Keep drawing'; }
  function check() {
    const input = h('input', { class: 'txt code', id: 'card-number', inputMode: 'numeric', maxLength: 4, placeholder: '0000', autocomplete: 'off', 'aria-label': 'Card number' }), out = h('div', {});
    dialog('Check a card', h('p', {}, 'Type the number at the bottom of the card.'), h('form', { class: 'solve', onsubmit: (e) => {
      e.preventDefault(); if (!/^[1-9]\d{3}$/.test(input.value)) { sfx.bad(); return shake(input, 6); } const c = card(+input.value), w = winning((i) => called.has(c[i]), pattern);
      out.replaceChildren(h('h2', { class: w ? 'yes' : 'no' }, w ? 'BINGO! It’s good.' : 'Not a bingo yet'), h('div', { class: 'bn-card mini' }, head(), c.map((n, i) => h('span', { class: `cell ${!n || called.has(n) ? 'on' : ''} ${w?.includes(i) ? 'win' : ''}` }, n ? String(n) : '★')))); if (w) { sfx.win(); setAuto(false); confetti(s, 2.5); } else { sfx.bad(); shake(out); }
    } }, input, h('button', { class: 'btn main big' }, 'Check')), out); input.focus();
  }
  s.on(window, 'keydown', (e) => { if (e.key === ' ' && !e.repeat && !auto && !e.target.closest?.('button,a,dialog,input')) { e.preventDefault(); draw(); } });
  show(root, h('section', { class: 'bn still' }, h('div', { class: 'bn-left' }, h('p', { class: 'bn-goal' }, `To win: ${NAME[pattern].toLowerCase()}`), big, last, h('div', { class: 'row' }, autoB || drawB), h('div', { class: 'row' }, btn('Check a card', check), btn('Get cards', () => dialog('Get a card', ticket(pattern))), btn('New game', () => { const d = dialog('Start a new game?', h('p', {}, 'All drawn balls go back in.'), h('div', { class: 'row' }, btn('Keep playing', () => d.close()), btn('New game', () => { d.close(); stopAuto?.(); bingo({ root, s, game }); }, 'main'))); }))), h('div', { class: 'bn-right' }, grid, count, ticket(pattern))));
}

function myCard({ root, s }, pattern) {
  let st = store.get('bingo.card', null); if (!st || !(st.id >= 1000 && st.id <= 9999) || !Array.isArray(st.on)) st = null; st ||= { id: 1000 + Math.floor(Math.random() * 9000), on: [] }; let won = false;
  const save = () => store.set('bingo.card', st), grid = h('div', { class: 'bn-card' }), foot = h('p', { class: 'bn-id' }), msg = h('p', { class: 'bn-msg', role: 'status' });
  function test(quiet) { const w = winning((i) => st.on.includes(i), pattern); [...grid.querySelectorAll('.cell')].forEach((c, i) => c.classList.toggle('win', Boolean(w?.includes(i)))); msg.textContent = w ? `Shout BINGO! Your card number is ${st.id}.` : 'Tap a number when it is called.'; if (w && !won && !quiet) { sfx.win(); confetti(s, 2); navigator.vibrate?.([100, 60, 200]); } won = Boolean(w); }
  function draw() {
    grid.replaceChildren(...head(), ...card(st.id).map((n, i) => n ? h('button', { type: 'button', class: 'cell' + (st.on.includes(i) ? ' on' : ''), 'aria-pressed': String(st.on.includes(i)), onclick: (e) => { const b = e.currentTarget, k = st.on.indexOf(i); k < 0 ? st.on.push(i) : st.on.splice(k, 1); b.classList.toggle('on', k < 0); b.setAttribute('aria-pressed', String(k < 0)); k < 0 ? sfx.pop() : sfx.flip(); pop(b); save(); test(); } }, String(n)) : h('span', { class: 'cell on', 'aria-label': 'Free space' }, '★')));
    foot.replaceChildren('Card number ', h('b', {}, String(st.id))); test(true); save();
  }
  const ask = (title, text, ok, go) => { const d = dialog(title, h('p', {}, text), h('div', { class: 'row' }, btn('Cancel', () => d.close()), btn(ok, () => { d.close(); go(); }, 'main'))); };
  show(root, h('section', { class: 'bn-mine still' }, msg, grid, foot, h('p', { class: 'bn-goal' }, `To win: ${NAME[pattern].toLowerCase()}`), h('div', { class: 'row' }, btn('Clear marks', () => ask('Clear your marks?', 'You keep the same card.', 'Clear', () => { st.on = []; draw(); })), btn('New card', () => ask('Get a new card?', 'Your marks are cleared too.', 'New card', () => { st = { id: 1000 + Math.floor(Math.random() * 9000), on: [] }; draw(); stagger(grid.children, 15); }))))); draw();
}
