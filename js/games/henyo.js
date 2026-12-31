import { h, dealer, clamp } from '../lib/core.js';
import { icon } from '../lib/art.js';
import { sfx } from '../lib/sound.js';
import { setup, show, btn, podium, handover, countdown, timerRing, runTimer, recap } from '../lib/ui.js';
import { anim, burst, confetti } from '../lib/fx.js';
import { get } from '../lib/content.js';

export default function henyo({ root, s, game }) {
  const groups = get('henyo');
  setup(root, { game, min: 2, max: 6, noun: 'team', options: [
    { key: 'deck', label: 'Category', values: [['Halo-halo', 'Halo-halo (mix)'], ...groups.map(([k]) => [k, k])], def: 'Halo-halo' },
    { key: 'mode', label: 'How to win', values: [['many', 'Most words'], ['one', 'One word, fastest wins']], def: 'many' },
    { key: 'secs', label: 'Time per pair', values: [[60, '1 min'], [120, '2 min'], [180, '3 min']], def: 120 },
    { key: 'laps', label: 'Rounds', values: [[1, '1'], [2, '2'], [3, '3']], def: 1 }], onstart: play });

  function play(teams, { deck, mode, secs, laps }) {
    const words = groups.filter(([k]) => deck === 'Halo-halo' || k === deck).flatMap(([cat, l]) => l.map((w) => ({ cat, w })));
    const deal = dealer('henyo.' + deck, words), total = teams.length * laps, one = mode === 'one'; let turn = 0; next();
    function next() {
      if (turn >= total) return podium(root, s, teams, { again: () => henyo({ root, s, game }), unit: one ? ' s left' : ' words', title: teams.every((t) => !t.score) ? 'Walang nakahula!' : undefined });
      const t = teams[turn % teams.length];
      handover(root, t, `${t.name}, kayo na!`, 'Guesser: hold the phone sideways on your forehead, screen facing your partner. Partner: answer only Oo, Hindi or Pwede.', () => go(t), 'Game na!');
    }
    async function go(team) {
      const t = s.child(); await countdown(t);
      const ring = timerRing(secs), log = [], cat = h('span', { class: 'hy-cat' }), word = h('b', {}), card = h('div', { class: 'hy-card', 'aria-live': 'polite' }, cat, word); let cur, over = false, busy = false;
      const fit = () => { let z = 220; do { word.style.fontSize = z + 'px'; z -= 6; } while (z > 26 && (word.scrollWidth > card.clientWidth - 32 || word.offsetHeight > card.clientHeight - 60)); };
      const draw = () => { cur = deal(); cat.textContent = cur.cat; word.textContent = cur.w; fit(); anim(card, [{ transform: 'rotateX(80deg) scale(.9)' }, { transform: 'none' }], { duration: 320, easing: 'cubic-bezier(.2,1.5,.4,1)' }); };
      const answer = async (ok) => {
        if (over || busy) return; busy = true; log.push({ word: cur.w, ok });
        if (ok) { const r = card.getBoundingClientRect(); sfx.win(); burst(r.left + r.width / 2, r.top + r.height / 2, { n: 60, power: 14 }); card.classList.add('tama'); word.textContent = 'Tama!'; navigator.vibrate?.(120); } else sfx.whoosh();
        if (one && ok) { over = true; const left = Math.ceil(timer.left()); timer.stop(); team.score += left; await t.wait(1100); t.dispose(); return result(team, `${cur.w}! ${team.name} got it with ${left} seconds left.`); }
        await t.wait(ok ? 750 : 150); card.classList.remove('tama'); busy = false; if (!over) draw();
      };
      show(root, h('section', { class: 'hy still' }, h('div', { class: 'hy-top' }, ring.el, h('div', { class: 'hy-say', 'aria-label': 'Allowed answers' }, ['Oo', 'Hindi', 'Pwede'].map((x) => h('span', {}, x)))), card, h('div', { class: one ? 'act-btns solo' : 'act-btns' }, !one && btn('Pass', () => answer(false), 'big'), btn([h('span', { html: icon('check') }), 'Tama!'], () => answer(true), 'main big'))));
      const ro = new ResizeObserver(fit); ro.observe(card); t.add(() => ro.disconnect());
      t.on(window, 'keydown', (e) => { if (e.repeat) return; if (e.key === 'ArrowRight') answer(true); if (e.key === 'ArrowLeft' && !one) answer(false); });
      draw(); const timer = runTimer(t, secs, ring, async () => {
        if (over) return; over = true; sfx.gong(); word.textContent = 'Time!'; const missed = cur.w; await t.wait(900); t.dispose();
        if (one) return result(team, `Time’s up. The word was ${missed}.`);
        recap(root, { team, log, last: turn + 1 >= total, done: () => { turn++; next(); } });
      });
    }
    function result(team, text) { if (/got it/.test(text)) confetti(s, 1); show(root, h('section', { class: 'hand' }, h('h1', {}, /got it/.test(text) ? 'Ang galing!' : 'Sayang!'), h('p', { class: 'lead' }, text), btn(turn + 1 >= total ? 'See the winner' : 'Next team', () => { turn++; next(); }, 'main big'))); }
  }
}
