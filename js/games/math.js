import { h, between, shuffle, pick, store, clamp, scope, plural } from '../lib/core.js';
import { COLORS, meeple } from '../lib/art.js';
import { sfx } from '../lib/sound.js';
import { setup, show, segmented, countdown, podium, btn, runTimer, timerRing } from '../lib/ui.js';
import { anim, burstAt, floater, shake, countUp } from '../lib/fx.js';

const LEVELS = [['starter', 'Starter'], ['explorer', 'Explorer'], ['captain', 'Captain'], ['genius', 'Genius']];
const HINT = { starter: 'Adding and taking away up to 10', explorer: 'Up to 50, plus the 2, 5 and 10 times tables', captain: 'Up to 100, times tables and sharing', genius: 'Bigger numbers and two steps' };
const WIN = 15;

export function question(level) {
  const op = pick({ starter: '+-', explorer: '++--×', captain: '+-××÷', genius: '×÷2234' }[level]);
  const top = { starter: 10, explorer: 50, captain: 100 }[level]; let a, b, c, text, ans;
  if (op === '+') { ans = between(2, top); a = between(1, ans - 1); b = ans - a; text = `${a} + ${b}`; }
  else if (op === '-') { a = between(2, top); b = between(1, a); ans = a - b; text = `${a} − ${b}`; }
  else if (op === '×') { a = level === 'explorer' ? pick([2, 5, 10]) : level === 'genius' ? between(11, 19) : between(2, 12); b = level === 'genius' ? between(3, 9) : between(1, level === 'explorer' ? 10 : 12); ans = a * b; text = Math.random() < 0.5 ? `${a} × ${b}` : `${b} × ${a}`; }
  else if (op === '÷') { b = between(2, 12); ans = between(2, level === 'genius' ? 20 : 12); text = `${ans * b} ÷ ${b}`; }
  else if (op === '2') { a = between(3, 12); b = between(3, 9); c = between(2, 30); ans = a * b + c; text = `${a} × ${b} + ${c}`; }
  else if (op === '3') { a = between(120, 480); b = between(35, 99); ans = a - b; text = `${a} − ${b}`; }
  else { a = between(4, 12); b = between(4, 9); c = between(2, Math.min(20, a * b - 1)); ans = a * b - c; text = `${a} × ${b} − ${c}`; }
  // Wrong answers stay close to the right one, so guessing by size does not work.
  const set = new Set([ans]); const near = shuffle([1, -1, 2, -2, 3, 10, -10, op === '×' ? a : 4, op === '×' ? -a : 5]);
  for (const d of near) { if (set.size === 4) break; if (ans + d >= 0) set.add(ans + d); }
  for (let d = 6; set.size < 4; d++) set.add(ans + d);
  return { text, ans, opts: shuffle([...set]) };
}

const rocket = (p) => `<svg viewBox="-34 -8 124 196" class="rk"><g class="flame"><path d="M4 128Q28 200 52 128Z" fill="#ffb800"/><path d="M16 128Q28 166 40 128Z" fill="#fff"/></g><path d="M8 86L-16 126L10 118ZM48 86L72 126L46 118Z" fill="#211a3b"/><path d="M28-4Q66 34 52 130H4Q-10 34 28-4Z" fill="${COLORS[p.color]}"/><path d="M28-4Q66 34 52 130H34Q46 50 28-4Z" fill="#211a3b" opacity=".18"/><circle cx="28" cy="58" r="23" fill="#dff4ff" stroke="#fff" stroke-width="6"/></svg><span class="rk-face">${meeple({ ...p, mood: 'joy' })}</span>`;

export default function math({ root, s, game }) {
  let levels = store.get('math.levels', ['explorer', 'explorer']); if (!Array.isArray(levels)) levels = ['explorer', 'explorer'];
  const extra = h('div', { class: 'math-levels' });
  const row = (i, label) => { const hint = h('small', {}, HINT[levels[i]]); return h('div', {}, segmented(label, LEVELS, levels[i], (v) => { levels[i] = v; hint.textContent = HINT[v]; store.set('math.levels', levels); }), hint); };
  extra.append(row(0, 'Level for the first player'), row(1, 'Level for the second player, if racing'));
  setup(root, { game, min: 1, max: 2, extra, onstart: play });

  async function play(players) {
    const duel = players.length === 2, keysets = duel ? [['A', 'S', 'D', 'F'], ['H', 'J', 'K', 'L']] : [['1', '2', '3', '4']];
    const g = s.child(); let over = true;
    const track = h('div', { class: 'sky' }, h('div', { class: 'moon' }), h('div', { class: 'stars' }), h('div', { class: 'clouds' }));
    const ring = !duel && timerRing(60), alt = !duel && h('div', { class: 'alt' }, h('b', {}, '0'), h('span', {}, ' km up'));
    const lanes = players.map((p, i) => {
      const L = { p, streak: 0, dist: 0, right: 0, wrong: 0, stall: false };
      L.ship = h('div', { class: 'ship', html: rocket(p) }); track.append(L.ship);
      L.q = h('div', { class: 'math-q', 'aria-live': 'polite' }); L.streakEl = h('div', { class: 'streak' });
      L.btns = keysets[i].map((k, j) => h('button', { type: 'button', class: 'ans', onpointerdown: (e) => { e.preventDefault(); tap(L, j); }, onclick: (e) => { if (e.detail === 0) tap(L, j); } }, h('b', {}), h('kbd', {}, k)));
      L.pad = h('div', { class: 'pad', style: { '--c': COLORS[p.color] } }, h('div', { class: 'pad-top' }, h('b', {}, p.name), L.streakEl), L.q, h('div', { class: 'ans-grid' }, L.btns));
      return L;
    });
    show(root, h('section', { class: `math still ${duel ? 'duel' : 'solo'}` }, duel ? [lanes[0].pad, track, lanes[1].pad] : [h('div', { class: 'math-side' }, track, h('div', { class: 'hud' }, ring.el, alt)), lanes[0].pad]));
    const place = (L, i) => { const k = duel ? L.dist / WIN : Math.min(1, L.dist / 40); L.ship.style.bottom = `${2 + clamp(k, 0, 1) * 64}%`; L.ship.style.left = duel ? (i ? '70%' : '30%') : '50%'; };
    lanes.forEach(place);
    const ask = (L, i) => { let q; do q = question(levels[i]); while (q.text === L.cur?.text); L.cur = q; L.q.textContent = q.text; anim(L.q, [{ transform: 'scale(.6)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 200, easing: 'cubic-bezier(.2,1.6,.4,1)' }); L.btns.forEach((b, j) => { b.className = 'ans'; b.firstChild.textContent = q.opts[j]; }); };

    async function tap(L, j) {
      if (over || L.stall) return; const i = lanes.indexOf(L), b = L.btns[j];
      if (L.cur.opts[j] === L.cur.ans) {
        L.right++; L.streak++; L.dist += duel ? 1 : 1 + Math.min(L.streak - 1, 4) * 0.25; sfx.good(L.streak); burstAt(b, { n: 12, power: 6, colors: [COLORS[L.p.color], '#fff', '#ffd23e'] });
        L.streakEl.textContent = L.streak > 1 ? `${L.streak} in a row` : ''; place(L, i); L.ship.classList.add('burn'); g.later(() => L.ship.classList.remove('burn'), 420);
        if (alt) alt.firstChild.textContent = Math.round(L.dist * 10); track.style.setProperty('--up', Math.min(1, Math.max(...lanes.map((x) => x.dist)) / (duel ? WIN : 40)));
        if (duel && L.dist >= WIN) return end(L); ask(L, i);
      } else {
        L.wrong++; L.streak = 0; L.streakEl.textContent = ''; L.stall = true; sfx.bad(); b.classList.add('no'); L.btns[L.cur.opts.indexOf(L.cur.ans)].classList.add('yes'); shake(L.pad); shake(L.ship, 6);
        g.later(() => { L.stall = false; if (!over) ask(L, i); }, 1300);
      }
    }
    async function end(L) {
      over = true; sfx.whoosh(); if (L) { L.ship.style.bottom = '78%'; L.ship.classList.add('burn'); }
      await g.wait(1000); g.dispose(); const again = () => math({ root, s, game });
      if (duel) { players.forEach((p, i) => { p.score = lanes[i].right; }); return podium(root, s, players, { again, unit: ' right', title: `${L.p.name} reached the moon!` }); }
      const km = Math.round(lanes[0].dist * 10), key = 'math.best.' + levels[0], best = store.get(key, 0), rec = km > best; if (rec) store.set(key, km);
      players[0].score = km; podium(root, s, players, { again, unit: ' km', title: rec ? 'New record!' : 'Time’s up!', note: `${lanes[0].right} right and ${lanes[0].wrong} wrong in 60 seconds.${rec ? '' : ` Your best is ${best} km.`}` });
    }
    g.on(window, 'keydown', (e) => { if (e.repeat || document.querySelector('dialog')) return; keysets.forEach((ks, i) => { const j = ks.indexOf(e.key.toUpperCase()); if (j >= 0) tap(lanes[i], j); }); });
    await countdown(g); over = false; lanes.forEach(ask); if (!duel) runTimer(g, 60, ring, () => end());
  }
}
