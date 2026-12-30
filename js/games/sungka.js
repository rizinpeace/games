import { h, rand, pick, calm, plural } from '../lib/core.js';
import { COLORS, meeple } from '../lib/art.js';
import { sfx } from '../lib/sound.js';
import { setup, show, scorebar, podium } from '../lib/ui.js';
import { anim, burstAt, floater, pop } from '../lib/fx.js';

// The board is a ring of 16: 0-6 are player 1's houses, 7 their head (ulo),
// 8-14 player 2's houses, 15 their head. Shells always move to the next number.
export const fresh = () => Array.from({ length: 16 }, (_, i) => (i % 8 === 7 ? 0 : 7));
export const moves = (b, side) => [0, 1, 2, 3, 4, 5, 6].map((k) => side * 8 + k).filter((i) => b[i] > 0);
// Plays one move. Returns the new board, each step for the animation, and whether the player goes again.
export function sow(board, side, start) {
  const b = [...board], steps = [], own = side * 8 + 7, skip = 15 - side * 8; let i = start, hand = b[i]; b[i] = 0; steps.push({ t: 'lift', i, hand });
  for (let guard = 0; guard < 5000; guard++) {
    i = (i + 1) % 16; if (i === skip) i = (i + 1) % 16;
    b[i]++; hand--; steps.push({ t: 'drop', i, hand }); if (hand) continue;
    if (i === own) return { b, steps, again: true };
    if (b[i] > 1) { hand = b[i]; b[i] = 0; steps.push({ t: 'lift', i, hand }); continue; }
    const opp = 14 - i; if (Math.floor(i / 8) === side && b[opp]) { const n = b[opp] + 1; b[own] += n; b[i] = b[opp] = 0; steps.push({ t: 'take', i, opp, n }); }
    break;
  }
  return { b, steps, again: false };
}
export function think(b, side, level) {
  const own = side * 8 + 7, foe = 15 - side * 8, list = moves(b, side); if (level === 'easy' && Math.random() < 0.65) return pick(list);
  const best = (x, sd, depth) => { const m = moves(x, sd); let top = -1; for (const i of m) { const r = sow(x, sd, i); let v = r.b[sd * 8 + 7] - x[sd * 8 + 7]; if (r.again && depth) v += best(r.b, sd, depth - 1); top = Math.max(top, v); } return Math.max(0, top); };
  let top = -Infinity, choice = list[0]; for (const i of list) { const r = sow(b, side, i); let v = r.b[own] - b[own]; v += r.again ? best(r.b, side, 2) : level === 'hard' ? -0.9 * best(r.b, 1 - side, 1) : 0; if (v > top) { top = v; choice = i; } } return choice;
}
const SHELL = Array.from({ length: 30 }, (_, k) => { const a = k * 2.4, r = Math.sqrt(k) * 6.6; return `<g transform="translate(${(50 + Math.cos(a) * r).toFixed(1)} ${(50 + Math.sin(a) * r).toFixed(1)}) rotate(${(k * 67) % 180})"><ellipse rx="8.6" ry="6.4" cy="1.5" fill="#211a3b" opacity=".35"/><ellipse rx="8.6" ry="6.2" fill="${['#fff6e0', '#ffe9c2', '#fbdcc4'][k % 3]}"/><path d="M-6 0H6" stroke="#a8683a" stroke-width="1.8" stroke-dasharray="1.6 1.1"/></g>`; });

export default function sungka({ root, s, game }) {
  setup(root, { game, min: 1, max: 2, options: [{ key: 'level', label: 'Computer, when playing alone', values: [['easy', 'Easy'], ['medium', 'Medium'], ['hard', 'Hard']], def: 'easy' }], onstart: play });

  async function play(players, { level }) {
    const cpu = players.length === 1; if (cpu) players.push({ name: 'Computer', color: (players[0].color + 3) % 8, hat: 5, i: 1, score: 0 });
    let b = fresh(), turn = 0, choose = null; const bar = scorebar(players), say = h('p', { class: 'sk-say', role: 'status' }), hand = h('div', { class: 'sk-hand', hidden: true });
    const pits = b.map((_, i) => {
      const side = i < 8 ? 0 : 1, head = i % 8 === 7, k = i % 8, col = head ? (side ? 9 : 1) : side ? k + 2 : 8 - k;
      return h(head ? 'div' : 'button', { type: head ? null : 'button', class: head ? 'pit head' : 'pit', style: { '--c': COLORS[players[side].color], '--col': col, '--row': head ? '1 / 3' : side ? 1 : 2 }, onclick: head ? null : () => choose?.(i) }, h('span', { class: 'hollow', html: '<svg viewBox="0 0 100 100"></svg>' }), h('b', {}, '0'), head && h('span', { class: 'pic', html: meeple(players[side]) }));
    });
    const paint = (i, n = b[i]) => { const p = pits[i]; if (p.n === n) return; p.n = n; p.querySelector('svg').innerHTML = SHELL.slice(0, n).join(''); p.querySelector('b').textContent = n; if (i % 8 === 7) bar.set(i > 7 ? 1 : 0, n); else p.setAttribute('aria-label', `${players[i > 7 ? 1 : 0].name}, house ${(i % 8) + 1}, ${plural(n, 'shell')}`); };
    const board = h('div', { class: 'sk-board' }, pits, hand); show(root, h('section', { class: 'sk' }, bar.el, say, h('div', { class: 'sk-fit' }, board)));
    b.forEach((n, i) => paint(i, n)); pits.forEach((p, i) => anim(p, [{ transform: 'scale(0)' }, { transform: 'none' }], { duration: 300, delay: i * 35, easing: 'cubic-bezier(.2,1.5,.4,1)', fill: 'backwards' })); await s.wait(700);
    const over = (i) => { const r = pits[i].getBoundingClientRect(), o = board.getBoundingClientRect(); hand.style.transform = `translate(${r.left + r.width / 2 - o.left}px,${r.top + r.height / 2 - o.top}px) translate(-50%,-50%)`; };
    let msg = '';
    while (b.some((n, i) => i % 8 !== 7 && n)) {
      const can = moves(b, turn), p = players[turn]; bar.turn(turn);
      if (!can.length) { msg = `${p.name} has no shells, so the turn passes. `; turn = 1 - turn; continue; }
      const auto = cpu && turn === 1; say.textContent = msg + (auto ? 'The computer is thinking…' : `${p.name}, pick one of your houses.`); msg = '';
      pits.forEach((x, i) => { if (i % 8 !== 7) { x.disabled = auto || !can.includes(i); x.classList.toggle('can', !auto && can.includes(i)); } });
      let i; if (auto) { await s.wait(900); i = think(b, 1, level); } else i = await new Promise((r) => { choose = (x) => { if (can.includes(x)) { choose = null; r(x); } }; });
      pits.forEach((x) => { x.disabled = true; x.classList.remove('can'); });
      const r = sow(b, turn, i), live = [...b]; let k = 0; hand.style.background = COLORS[p.color]; hand.style.transition = 'none'; over(i); hand.offsetWidth; hand.style.transition = ''; hand.hidden = false;
      for (const st of r.steps) {
        const d = calm() ? 60 : Math.max(55, 210 - k++ * 3);
        if (st.t === 'lift') { hand.textContent = st.hand; live[st.i] = 0; paint(st.i, 0); sfx.flip(); if (k > 1) pop(hand, 1.3); await s.wait(d * 1.6); }
        else if (st.t === 'drop') { hand.style.setProperty('--d', d + 'ms'); over(st.i); await s.wait(d); paint(st.i, ++live[st.i]); hand.textContent = st.hand || ''; st.i % 8 === 7 ? sfx.good() : sfx.tick(st.i % 2); pop(pits[st.i], 1.07); }
        else { const own = turn * 8 + 7; for (const x of [st.i, st.opp]) { burstAt(pits[x], { n: 14, colors: ['#ffe9c2', '#fff6e0'] }); paint(x, 0); } live[own] += st.n; paint(own, live[own]); floater(pits[own], '+' + st.n); sfx.win(); msg = `${p.name} captured ${st.n} shells! `; await s.wait(800); }
      }
      hand.hidden = true; b = r.b; b.forEach((n, x) => paint(x, n)); if (r.again) msg = `Last shell in the head: ${p.name} goes again. `; else turn = 1 - turn; await s.wait(250);
    }
    players[0].score = b[7]; players[1].score = b[15]; await s.wait(700); podium(root, s, players, { again: () => sungka({ root, s, game }), unit: ' shells' });
  }
}
