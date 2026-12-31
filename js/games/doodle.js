import { h, dealer, clamp } from '../lib/core.js';
import { COLORS, COLOR_NAMES, meeple, icon } from '../lib/art.js';
import { sfx } from '../lib/sound.js';
import { setup, show, btn, scorebar, podium, handover, dialog, timerRing, runTimer } from '../lib/ui.js';
import { confetti, pop, stagger } from '../lib/fx.js';
import { get } from '../lib/content.js';

const INKS = ['#211a3b', '#f2452f', '#ff7a1a', '#ffb800', '#12a05c', '#2fb8f0', '#2b59f0', '#7a3fc4', '#ff6fae', '#9a5a2b', '#ffffff'];
const INK_NAMES = ['black', 'red', 'orange', 'yellow', 'green', 'sky', 'blue', 'purple', 'pink', 'brown', 'eraser'];

// Strokes are kept as 0..1 points so the picture survives a resize or rotation.
function drawing(s) {
  const strokes = []; let color = INKS[0], size = 0.012, live = null, enabled = true;
  const cv = h('canvas', { class: 'paper', 'aria-label': 'Drawing area' }), g = cv.getContext('2d');
  const W = () => cv.width;
  const seg = (st, i) => { const a = st.p[Math.max(0, i - 1)], b = st.p[i], k = W(); g.strokeStyle = g.fillStyle = st.c; g.lineWidth = st.s * k; g.lineCap = g.lineJoin = 'round'; if (st.p.length === 1) { g.beginPath(); g.arc(b[0] * k, b[1] * k, (st.s * k) / 2, 0, 7); g.fill(); } else { g.beginPath(); g.moveTo(a[0] * k, a[1] * k); g.lineTo(b[0] * k, b[1] * k); g.stroke(); } };
  const redraw = () => { g.fillStyle = '#fff'; g.fillRect(0, 0, cv.width, cv.height); strokes.forEach((st) => st.p.forEach((_, i) => seg(st, i))); };
  const ro = new ResizeObserver(() => { const r = cv.getBoundingClientRect(), d = Math.min(2, devicePixelRatio || 1), w = Math.round(r.width * d), hh = Math.round(r.height * d); if (w && (w !== cv.width || hh !== cv.height)) { cv.width = w; cv.height = hh; redraw(); } });
  ro.observe(cv); s.add(() => ro.disconnect());
  const pt = (e) => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.width]; };
  cv.onpointerdown = (e) => { if (!enabled || live) return; e.preventDefault(); try { cv.setPointerCapture(e.pointerId); } catch { /* pointer already gone */ } live = { id: e.pointerId, st: { c: color, s: color === '#ffffff' ? size * 2.5 : size, p: [pt(e)] } }; strokes.push(live.st); seg(live.st, 0); };
  cv.onpointermove = (e) => { if (!live || e.pointerId !== live.id) return; for (const x of e.getCoalescedEvents?.().length ? e.getCoalescedEvents() : [e]) { live.st.p.push(pt(x)); seg(live.st, live.st.p.length - 1); } };
  cv.onpointerup = cv.onpointercancel = (e) => { if (e.pointerId === live?.id) live = null; };
  return { cv, undo() { live = null; strokes.pop(); redraw(); }, clear() { live = null; strokes.length = 0; redraw(); }, lock() { enabled = false; live = null; }, set color(c) { color = c; }, set size(v) { size = v; } };
}

export default function doodle({ root, s, game }) {
  const DOODLE = Object.fromEntries(get('doodle'));
  setup(root, { game, min: 2, max: 8, options: [
    { key: 'level', label: 'Words', values: [['easy', 'Easy'], ['medium', 'Medium'], ['hard', 'Hard']], def: 'easy' },
    { key: 'secs', label: 'Drawing time', values: [[45, '45 s'], [75, '75 s'], [120, '2 min']], def: 75 },
    { key: 'laps', label: 'Turns each', values: [[1, '1'], [2, '2'], [3, '3']], def: 1 }], onstart: play });

  function play(players, { level, secs, laps }) {
    const deal = dealer('doodle.' + level, DOODLE[level]); let turn = 0; const total = players.length * laps;
    next();
    function next() {
      if (turn >= total) return podium(root, s, players, { again: () => doodle({ root, s, game }), unit: ' pts' });
      const artist = players[turn % players.length];
      handover(root, artist, `${artist.name} draws`, `Turn ${turn + 1} of ${total}. Pass the device over and look away, everyone!`, () => choose(artist));
    }
    function choose(artist) {
      const words = []; for (let i = 0; words.length < 3 && i < 200; i++) { const w = deal(); if (!words.includes(w)) words.push(w); }
      const list = h('div', { class: 'choices' }, words.map((w) => h('button', { type: 'button', class: 'choice', onclick: () => { sfx.go(); draw(artist, w); } }, w)));
      show(root, h('section', { class: 'hand' }, h('h1', {}, 'Pick your word'), h('p', { class: 'lead' }, `Only ${artist.name} should see this.`), list)); stagger(list.children, 90);
    }
    function draw(artist, word) {
      const t = s.child(), pad = drawing(t), ring = timerRing(secs); let done = false;
      const inks = h('div', { class: 'inks', role: 'group', 'aria-label': 'Colours' }, INKS.map((c, i) => h('button', { type: 'button', 'aria-label': INK_NAMES[i], 'aria-pressed': String(!i), class: i === 10 ? 'rub' : '', style: { background: c }, onclick: (e) => { pad.color = c; sfx.tap(); [...inks.children].forEach((b) => b.setAttribute('aria-pressed', String(b === e.currentTarget))); } })));
      const sizes = h('div', { class: 'sizes', role: 'group', 'aria-label': 'Brush size' }, [[0.006, 9, 'Thin'], [0.012, 16, 'Medium'], [0.03, 28, 'Thick']].map(([v, px, n], i) => h('button', { type: 'button', 'aria-label': n, 'aria-pressed': String(i === 1), onclick: (e) => { pad.size = v; sfx.tap(); [...sizes.children].forEach((b) => b.setAttribute('aria-pressed', String(b === e.currentTarget))); } }, h('i', { style: { width: px + 'px', height: px + 'px' } }))));
      const w = h('b', {}, word), peek = h('button', { type: 'button', class: 'peek', 'aria-label': 'Hide or show the word', onclick: () => { const hid = w.classList.toggle('hid'); w.textContent = hid ? 'Tap to peek' : word; } }, h('span', {}, 'Draw: '), w);
      show(root, h('section', { class: 'dd still' }, h('div', { class: 'dd-top' }, ring.el, peek, btn('Got it!', guessed, 'main')), pad.cv, h('div', { class: 'dd-tools' }, inks, sizes, h('div', { class: 'sizes' }, h('button', { type: 'button', 'aria-label': 'Undo', html: icon('undo'), onclick: () => { sfx.flip(); pad.undo(); } }), h('button', { type: 'button', 'aria-label': 'Clear', html: icon('bin'), onclick: () => { sfx.whoosh(); pad.clear(); } })))));
      const timer = runTimer(t, secs, ring, () => finish(null, 0));
      function guessed() {
        if (done) return; const left = timer.left(); sfx.ding();
        const d = dialog('Who guessed it?', h('div', { class: 'who' }, players.filter((p) => p !== artist).map((p) => h('button', { type: 'button', class: 'pl', onclick: () => { d.close(); finish(p, left); } }, h('span', { class: 'pic', html: meeple(p) }), h('b', {}, p.name)))), h('p', {}, 'The clock keeps running until you choose.'));
      }
      function finish(p, left) {
        if (done) return; done = true; timer.stop(); pad.lock(); document.querySelectorAll('dialog').forEach((x) => x.close());
        const img = pad.cv.toDataURL('image/png'); t.dispose();
        let gain = 0; if (p) { gain = 100 + Math.round((left / secs) * 10) * 10; p.score += gain; artist.score += gain; sfx.win(); confetti(s, 1); } else sfx.gong();
        const bar = scorebar(players); players.forEach((x, i) => bar.set(i, x.score));
        turn++;
        show(root, h('section', { class: 'hand' }, h('h1', {}, word), h('img', { class: 'frame', src: img, alt: `Drawing of ${word} by ${artist.name}` }), h('p', { class: 'lead' }, p ? `${p.name} got it. ${gain} points each for ${p.name} and ${artist.name}.` : 'Time’s up. Nobody got it this time.'), bar.el, btn(turn >= total ? 'See the winner' : 'Next artist', next, 'main big')));
      }
    }
  }
}
