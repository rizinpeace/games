import { h, rand, calm } from '../lib/core.js';
import { COLORS, meeple } from '../lib/art.js';
import { sfx } from '../lib/sound.js';
import { setup, show, scorebar, podium } from '../lib/ui.js';
import { anim, burstAt, floater, shake, pop } from '../lib/fx.js';

export const LADDERS = { 4: 25, 9: 31, 20: 38, 28: 49, 40: 59, 51: 67, 63: 81, 71: 92 };
export const SNAKES = { 17: 7, 54: 34, 62: 19, 87: 45, 93: 73, 96: 77 };
const xy = (n) => { const r = Math.floor((n - 1) / 10), c = (n - 1) % 10; return [(r % 2 ? 9 - c : c) * 100 + 50, 950 - r * 100]; };
// Past 100 you bounce back by the extra steps.
export const target = (from, roll) => (from + roll > 100 ? 200 - from - roll : from + roll);

function boardSvg() {
  const tone = ['#ffe08a', '#ffffff', '#bfe89a'], hue = ['#f2452f', '#7a3fc4', '#f0418d', '#0b84cc'];
  const cells = Array.from({ length: 100 }, (_, i) => { const [x, y] = xy(i + 1); return `<rect x="${x - 50}" y="${y - 50}" width="100" height="100" fill="${i === 99 ? '#ffb800' : tone[(Math.floor(x / 100) + Math.floor(y / 100) * 2) % 3]}"/><text x="${x - 42}" y="${y - 24}" font-size="24" fill="#211a3b" opacity=".75">${i + 1}</text>`; }).join('');
  const ladders = Object.entries(LADDERS).map(([a, b]) => { const [x1, y1] = xy(+a), [x2, y2] = xy(b), L = Math.hypot(x2 - x1, y2 - y1), ang = (Math.atan2(y2 - y1, x2 - x1) * 180) / Math.PI, n = Math.floor(L / 42); return `<g transform="translate(${x1} ${y1}) rotate(${ang})"><g stroke="#211a3b" opacity=".2" stroke-width="13" transform="translate(6 8)"><path d="M0-20H${L}M0 20H${L}"/></g><g stroke="#9a5a2b" stroke-width="12" stroke-linecap="round"><path d="M0-20H${L}M0 20H${L}"/><path stroke="#c98242" d="${Array.from({ length: n }, (_, k) => `M${((k + 0.6) * L) / n}-20V20`).join('')}"/></g></g>`; }).join('');
  const snakes = Object.entries(SNAKES).map(([a, b], k) => {
    const [x1, y1] = xy(+a), [x2, y2] = xy(b), L = Math.hypot(x2 - x1, y2 - y1), ux = (x2 - x1) / L, uy = (y2 - y1) / L, n = Math.max(2, Math.round(L / 120)), w = 34; let d = `M${x1} ${y1}`;
    for (let i = 0; i < n; i++) { const m = (i + 0.5) / n, e = (i + 1) / n, sg = i % 2 ? -1 : 1; d += `Q${(x1 + ux * L * m - uy * w * 2 * sg).toFixed(0)} ${(y1 + uy * L * m + ux * w * 2 * sg).toFixed(0)} ${(x1 + ux * L * e).toFixed(0)} ${(y1 + uy * L * e).toFixed(0)}`; }
    const c = hue[k % 4]; return `<g fill="none" stroke-linecap="round"><path d="${d}" stroke="#211a3b" opacity=".22" stroke-width="28" transform="translate(6 9)"/><path id="snake${a}" d="${d}" stroke="${c}" stroke-width="28"/><path d="${d}" stroke="#fff" opacity=".55" stroke-width="9" stroke-dasharray="4 26"/></g><g transform="translate(${x1} ${y1})"><path d="M0-22V-44M0-44l-8-10M0-44l8-10" stroke="#f2452f" stroke-width="5" fill="none"/><ellipse rx="27" ry="24" fill="${c}"/><circle cx="-10" cy="-6" r="9" fill="#fff"/><circle cx="10" cy="-6" r="9" fill="#fff"/><circle cx="-9" cy="-8" r="4.5" fill="#211a3b"/><circle cx="11" cy="-8" r="4.5" fill="#211a3b"/></g>`;
  }).join('');
  return `<svg viewBox="0 0 1000 1000" font-family="'Lilita One',sans-serif" aria-hidden="true">${cells}${ladders}${snakes}</svg>`;
}
const PIPS = [[4], [0, 8], [0, 4, 8], [0, 2, 6, 8], [0, 2, 4, 6, 8], [0, 2, 3, 5, 6, 8]];
const FACE = ['rotateY(0deg)', 'rotateY(-90deg)', 'rotateX(-90deg)', 'rotateX(90deg)', 'rotateY(90deg)', 'rotateY(180deg)'];

export default function snakes({ root, s, game }) {
  setup(root, { game, min: 2, max: 6, options: [{ key: 'six', label: 'Roll a 6', values: [['yes', 'Go again'], ['no', 'Next player']], def: 'yes' }], onstart: play });

  async function play(players, { six }) {
    const bar = scorebar(players), say = h('p', { class: 'sn-say', role: 'status' }), cube = h('span', { class: 'cube' }, PIPS.map((p, i) => h('i', { class: 'f' + (i + 1) }, Array.from({ length: 9 }, (_, k) => h('u', { class: p.includes(k) ? 'on' : '' })))));
    let ready = null, turn = 0, spins = 0; const die = h('button', { type: 'button', class: 'die', 'aria-label': 'Roll the dice', onclick: () => ready?.() }, cube);
    const toks = players.map((p, i) => h('div', { class: 'tok', html: meeple(p), style: { '--i': i } })), board = h('div', { class: 'sn-board', html: boardSvg() }); board.append(...toks); const pos = players.map(() => 0);
    const put = (i, x, y) => { toks[i].style.left = x / 10 + '%'; toks[i].style.top = y / 10 + '%'; };
    const place = (i) => { const [x, y] = pos[i] ? xy(pos[i]) : [50, 950]; toks[i].classList.toggle('off', !pos[i]); const mates = pos[i] ? players.filter((_, j) => pos[j] === pos[i]).map((p) => p.i) : players.map((p) => p.i), k = mates.indexOf(i) - (mates.length - 1) / 2; put(i, x + k * (mates.length > 1 ? Math.min(26, 70 / mates.length) : 0), y); };
    const all = () => players.forEach((_, i) => place(i));
    show(root, h('section', { class: 'sn' }, bar.el, h('div', { class: 'sn-main' }, board, h('div', { class: 'sn-side' }, say, die)))); all();
    s.on(window, 'keydown', (e) => { if (e.key === ' ' && !e.repeat && !e.target.closest?.('button,a,dialog')) { e.preventDefault(); ready?.(); } });
    for (;;) {
      const p = players[turn]; bar.turn(turn); toks.forEach((t, i) => t.classList.toggle('now', i === turn)); say.textContent = `${p.name}, tap the dice.`; die.classList.add('go'); await new Promise((r) => { ready = r; }); ready = null; die.classList.remove('go');
      const n = 1 + rand(6); spins += 2; sfx.whoosh(); cube.style.transform = `rotateX(${spins * 360}deg) rotateY(${spins * 360}deg) ${FACE[n - 1]}`; await s.wait(calm() ? 100 : 800); sfx.ding(); say.textContent = `${p.name} rolled ${n}.`; await s.wait(250);
      const from = pos[turn], end = target(from, n);
      for (let k = 1; k <= n; k++) { pos[turn] = target(from, k); all(); sfx.tick(k % 2); anim(toks[turn].firstChild, [{ transform: 'none' }, { transform: 'translateY(-55%)' }, { transform: 'none' }], 210); await s.wait(220); }
      bar.set(turn, end); if (from + n > 100) { say.textContent = 'Too far! Bounce back.'; await s.wait(500); }
      const up = LADDERS[end], down = SNAKES[end];
      if (up) { sfx.win(); say.textContent = `A ladder! Up to ${up}.`; toks[turn].classList.add('slide'); pos[turn] = up; all(); await s.wait(750); burstAt(toks[turn], { n: 20 }); }
      else if (down) { sfx.bad(); say.textContent = `Snake! Down to ${down}.`; const path = board.querySelector('#snake' + end), L = path.getTotalLength(); toks[turn].classList.add('ride'); if (!calm()) await new Promise((done) => { const t0 = performance.now(), stop = s.frame(() => { const k = Math.min(1, (performance.now() - t0) / 900), q = path.getPointAtLength(L * k); put(turn, q.x, q.y); if (k === 1) { stop(); done(); } }); }); pos[turn] = down; all(); shake(board, 6); await s.wait(200); }
      toks[turn].classList.remove('slide', 'ride'); bar.set(turn, pos[turn]);
      if (pos[turn] === 100) break;
      if (!(n === 6 && six === 'yes')) turn = (turn + 1) % players.length; else floater(die, 'Roll again!'); await s.wait(300);
    }
    players.forEach((p, i) => { p.score = pos[i]; }); say.textContent = `${players[turn].name} made it to 100!`; await s.wait(900); podium(root, s, players, { again: () => snakes({ root, s, game }) });
  }
}
