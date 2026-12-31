import { h, calm, clamp, dealer, rand } from '../lib/core.js';
import { COLORS } from '../lib/art.js';
import { sfx } from '../lib/sound.js';
import { setup, show, btn, scorebar, podium, dialog } from '../lib/ui.js';
import { anim, burstAt, floater, shake, confetti, enter } from '../lib/fx.js';
import { get, fold } from '../lib/content.js';

const VOWELS = 'AEIOU', VOWEL_COST = 250, BONUS = 500;
const WEDGES = [300, 500, 200, 'Lose a turn', 400, 800, 150, 600, 'Oh no', 350, 1000, 250];
const FILL = ['#f2452f', '#ffb800', '#2b59f0', '#ffffff', '#12a05c', '#ff7a1a', '#2fb8f0', '#7a3fc4', '#211a3b', '#ffb800', '#12a05c', '#2b59f0'];

function wheelSvg() {
  const n = WEDGES.length, step = 360 / n, p = (deg, r) => { const a = ((deg - 90) * Math.PI) / 180; return `${(Math.cos(a) * r).toFixed(2)} ${(Math.sin(a) * r).toFixed(2)}`; };
  return `<svg viewBox="-104 -104 208 208"><circle r="103" fill="#fff"/>${WEDGES.map((w, i) => {
    const ink = ['#ffffff', '#ffb800', '#2fb8f0', '#ff7a1a'].includes(FILL[i]) ? '#211a3b' : '#fff', words = typeof w === 'number';
    return `<path d="M0 0L${p(i * step - step / 2, 97)}A97 97 0 0 1 ${p(i * step + step / 2, 97)}Z" fill="${FILL[i]}"/><text transform="rotate(${i * step - 90}) translate(${words ? 90 : 91} 0)" text-anchor="end" dominant-baseline="central" fill="${ink}" font-family="'Lilita One',sans-serif" font-size="${words ? 21 : 11.5}">${w}</text>`;
  }).join('')}${WEDGES.map((_, i) => `<circle cx="${p(i * step + step / 2, 97).split(' ')[0]}" cy="${p(i * step + step / 2, 97).split(' ')[1]}" r="3" fill="#211a3b"/>`).join('')}</svg>`;
}

export default function phrase({ root, s, game }) {
  setup(root, { game, min: 1, max: 6, options: [{ key: 'rounds', label: 'Phrases', values: [[1, '1'], [3, '3'], [5, '5']], def: 3 }], onstart: play });

  function play(players, { rounds }) {
    const deal = dealer('phrase', get('phrase').flatMap(([cat, list]) => list.map((text) => ({ cat, text })))); let turn = 0, round = 0;
    const bar = scorebar(players), cat = h('p', { class: 'ph-cat' }), board = h('div', { class: 'ph-board' }), say = h('p', { class: 'ph-say', role: 'status' });
    const spinner = h('div', { class: 'wheel', html: wheelSvg() });
    const spinBtn = h('button', { type: 'button', class: 'spin', onclick: spin }, 'Spin');
    const keys = h('div', { class: 'keys' }, [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'].map((c) => h('button', { type: 'button', class: VOWELS.includes(c) ? 'key vowel' : 'key', 'data-k': c, onclick: () => letter(c) }, c)));
    const solveBtn = btn('Solve it', solve, 'ghost');
    show(root, h('section', { class: 'ph' }, bar.el, h('div', { class: 'ph-top' }, cat, board), h('div', { class: 'ph-low' }, h('div', { class: 'wheel-wrap' }, h('i', { class: 'needle' }), spinner, spinBtn), h('div', { class: 'ph-ctl' }, say, keys, h('div', { class: 'row' }, solveBtn)))));
    let text, used, value, phase, angle = 0;
    const me = () => players[turn];
    const hidden = () => [...new Set(fold(text.toUpperCase()).match(/[A-Z]/g))].filter((c) => !used.has(c));

    function newRound() {
      const d = deal(); text = d.text; used = new Set(); value = 0;
      cat.textContent = `${d.cat} · phrase ${round + 1} of ${rounds}`;
      let n = 0; const words = text.toUpperCase().split(' ');
      board.style.setProperty('--w', Math.max(...words.map((w) => w.length)));
      board.style.setProperty('--k', text.length > 21 ? 0.74 : 1);
      board.replaceChildren(...words.map((w) => h('span', { class: 'word' }, [...w].map((c) => { const L = /[A-Z]/.test(fold(c)); return h('span', { class: L ? 'tile' : /\d/.test(c) ? 'tile open' : 'tile mark', 'data-l': fold(c), 'data-c': c, style: { '--i': n++ }, 'aria-label': L ? 'hidden letter' : c }, h('b', {}, L ? '' : c)); }))));
      [...board.querySelectorAll('.tile')].forEach((t, i) => anim(t, [{ transform: 'rotateX(90deg)' }, { transform: 'none' }], { duration: 260, delay: i * 22, fill: 'backwards' }));
      begin();
    }
    function begin(msg) {
      bar.turn(turn); phase = 'spin'; value = 0;
      const cons = hidden().some((c) => !VOWELS.includes(c));
      say.textContent = (msg ? msg + ' ' : '') + (cons ? `${me().name}, spin the wheel${me().score >= VOWEL_COST ? ', buy a vowel' : ''} or solve.` : `${me().name}, only vowels are left. ${me().score >= VOWEL_COST ? 'Buy one or solve.' : 'Solve it!'}`);
      paint(cons);
    }
    function paint(cons = true) {
      spinBtn.disabled = phase !== 'spin' || !cons; solveBtn.disabled = phase === 'busy';
      keys.querySelectorAll('button').forEach((b) => { const c = b.dataset.k, v = VOWELS.includes(c); b.disabled = used.has(c) || phase === 'busy' || (v ? phase !== 'spin' || me().score < VOWEL_COST : phase !== 'letter'); b.classList.toggle('used', used.has(c)); });
    }
    const next = (msg) => { turn = (turn + 1) % players.length; begin(msg); };

    async function spin() {
      if (phase !== 'spin' || spinBtn.disabled) return;
      phase = 'busy'; paint(); sfx.whoosh();
      const n = WEDGES.length, step = 360 / n, k = rand(n), jitter = (Math.random() - 0.5) * step * 0.7, from = angle;
      const target = 360 * (Math.floor(from / 360) + 5 + rand(2)) - k * step + jitter; angle = target;
      const dur = calm() ? 0 : 3400, t0 = performance.now(); let lastTick = 0;
      await new Promise((done) => { const stop = s.frame(() => {
        const t = dur ? Math.min(1, (performance.now() - t0) / dur) : 1, a = from + (target - from) * (1 - (1 - t) ** 3.4);
        spinner.style.transform = `rotate(${a}deg)`;
        const tick = Math.floor((a + step / 2) / step); if (tick !== lastTick) { lastTick = tick; sfx.tick(); }
        if (t === 1) { stop(); done(); }
      }); });
      const w = WEDGES[k];
      if (w === 'Lose a turn') { sfx.bad(); shake(spinner.parentNode); say.textContent = 'Lose a turn!'; await s.wait(1300); return next(); }
      if (w === 'Oh no') { const p = me(), lost = Math.floor(p.score / 2); p.score -= lost; bar.set(turn, p.score); sfx.boom(); shake(root, 14); say.textContent = lost ? `Oh no! ${p.name} loses half their points.` : 'Oh no! Lucky you had nothing to lose.'; await s.wait(1700); return next(); }
      value = w; phase = 'letter'; sfx.ding(); floater(spinBtn, String(w)); say.textContent = `${w} points for each one. Call a consonant, ${me().name}.`; paint();
    }

    async function letter(c) {
      const v = VOWELS.includes(c), b = keys.querySelector(`[data-k=${c}]`); if (b.disabled) return;
      const p = me(); phase = 'busy'; used.add(c); if (v) { p.score -= VOWEL_COST; bar.set(turn, p.score); } paint();
      const hits = [...board.querySelectorAll(`[data-l="${c}"]`)];
      if (!hits.length) { sfx.bad(); shake(board); say.textContent = `No ${c}.`; await s.wait(1100); return next(); }
      for (const [i, t] of hits.entries()) { t.firstChild.textContent = t.dataset.c; t.classList.add('open'); t.setAttribute('aria-label', c); sfx.good(i); anim(t, [{ transform: 'rotateX(-90deg) scale(1.3)' }, { transform: 'none' }], { duration: 340, easing: 'cubic-bezier(.2,1.6,.4,1)' }); if (!v) { floater(t, '+' + value); p.score += value; bar.set(turn, p.score); } await s.wait(330); }
      if (!hidden().length) return solved(false);
      begin(hits.length > 1 ? `${hits.length} of them!` : `One ${c}!`);
    }

    function solve() {
      const input = h('input', { class: 'txt', id: 'solve-text', autocomplete: 'off', autocapitalize: 'characters', spellcheck: false, 'aria-label': 'Your answer' });
      const shown = [...text.toUpperCase()].map((c) => (/[A-Z]/.test(fold(c)) && !used.has(fold(c)) ? '_' : c)).join('');
      const norm = (t) => fold(t.toUpperCase()).replace(/&/g, 'AND').replace(/[^A-Z0-9]/g, '');
      const f = h('form', { class: 'solve', onsubmit: async (e) => { e.preventDefault(); if (!norm(input.value)) return; d.close(); if (norm(input.value) === norm(text)) solved(true); else { phase = 'busy'; paint(); sfx.bad(); shake(board, 14); say.textContent = 'Not quite!'; await s.wait(1200); next(); } } }, h('p', { class: 'mono' }, shown), input, h('button', { class: 'btn main big' }, 'That’s my answer'));
      const d = dialog(`${me().name}, what is it?`, f, h('p', {}, players.length > 1 ? `Right wins ${BONUS} bonus points. Wrong passes the turn.` : `Right wins ${BONUS} bonus points.`)); input.focus();
    }
    async function solved(bonus) {
      phase = 'busy'; [...fold(text.toUpperCase())].forEach((c) => used.add(c)); paint();
      const p = me(); if (bonus) { p.score += BONUS; bar.set(turn, p.score); }
      board.querySelectorAll('.tile').forEach((t, i) => s.later(() => { if (!t.classList.contains('mark')) { t.firstChild.textContent = t.dataset.c; t.classList.add('open', 'win'); } anim(t, [{ transform: 'none' }, { transform: 'translateY(-16px)' }, { transform: 'none' }], 320); }, i * 40));
      sfx.win(); confetti(s, 1.4); say.textContent = bonus ? `${p.name} solved it! +${BONUS}` : `${p.name} finished the phrase!`;
      await s.wait(3200); round++; turn = (turn + 1) % players.length;
      if (round < rounds) newRound(); else podium(root, s, players, { again: () => phrase({ root, s, game }), unit: ' pts', title: players.length === 1 ? `${players[0].score.toLocaleString('en')} points!` : undefined });
    }
    s.on(window, 'keydown', (e) => { if (e.ctrlKey || e.metaKey || e.altKey || document.querySelector('dialog') || !board.isConnected) return; if (/^[a-z]$/i.test(e.key)) letter(e.key.toUpperCase()); });
    newRound();
  }
}
