import { h, dealer, calm } from '../lib/core.js';
import { COLORS, meeple } from '../lib/art.js';
import { sfx } from '../lib/sound.js';
import { setup, show, btn, scorebar, podium, countdown } from '../lib/ui.js';
import { anim, burst, burstAt, shake, pop } from '../lib/fx.js';
import { get } from '../lib/content.js';

const BOMB = `<svg viewBox="0 0 220 230"><path class="fuse" d="M150 62Q168 18 202 34" fill="none" stroke="#e9c48a" stroke-width="9" stroke-linecap="round"/><g class="spark" transform="translate(203 34)"><path d="M0-22L5-7L20-10L9 1L18 14L3 9L-5 22L-7 7L-22 5L-10-4L-15-18L-2-10Z" fill="#ffb800"/><circle r="7" fill="#fff"/></g><rect x="122" y="52" width="42" height="28" rx="6" transform="rotate(28 143 66)" fill="#443a68"/><circle cx="106" cy="140" r="82" fill="#211a3b"/><path d="M150 72Q210 130 160 202Q190 176 188 138T150 72Z" fill="#000" opacity=".25"/><path d="M50 108Q64 78 96 72" stroke="#fff" stroke-width="11" fill="none" stroke-linecap="round" opacity=".6"/><g class="look"><ellipse cx="82" cy="132" rx="13" ry="17" fill="#fff"/><ellipse cx="130" cy="132" rx="13" ry="17" fill="#fff"/><circle cx="85" cy="136" r="6.5" fill="#211a3b"/><circle cx="127" cy="136" r="6.5" fill="#211a3b"/></g><path class="grin" d="M84 174Q106 160 128 174" fill="none" stroke="#fff" stroke-width="6" stroke-linecap="round"/></svg>`;

export default function bomb({ root, s, game }) {
  setup(root, { game, min: 2, max: 8, options: [
    { key: 'topic', label: 'Topic', values: [['round', 'Same for the round'], ['pass', 'New on every pass']], def: 'round' },
    { key: 'lives', label: 'Lives', values: [[1, '1'], [2, '2'], [3, '3']], def: 2 },
    { key: 'fuse', label: 'Fuse', values: [['short', 'Short'], ['long', 'Long']], def: 'long' }], onstart: play });

  function play(players, { topic, lives, fuse }) {
    const deal = dealer('bomb', get('bomb')[0][1]); players.forEach((p) => { p.lives = lives; }); let turn = 0, out = 0;
    const alive = () => players.filter((p) => p.lives > 0);
    const step = () => { do turn = (turn + 1) % players.length; while (players[turn].lives <= 0); };
    round();

    async function round() {
      const t = s.child(), bar = scorebar(players, { lives: true });
      const hearts = () => players.forEach((p, i) => { bar.set(i, p.lives > 0 ? '♥'.repeat(p.lives) : 'Out'); bar.cells[i].classList.toggle('out', p.lives <= 0); }); hearts();
      const cat = h('h1', { class: 'bomb-topic', 'aria-live': 'polite' }, 'Ready?'), who = h('p', { class: 'bomb-who' });
      const b = h('button', { type: 'button', class: 'bomb', 'aria-label': 'Pass the bomb', html: BOMB }), hint = h('p', { class: 'lead' }, 'Say one, tap the bomb, pass it on.');
      show(root, h('section', { class: 'bm still' }, bar.el, cat, b, who, hint));
      const turnTo = () => { bar.turn(turn); who.textContent = `${players[turn].name} has it!`; root.closest('.play').style.setProperty('--game', `color-mix(in srgb, ${COLORS[players[turn].color]}, #211a3b 24%)`); }; turnTo();
      await countdown(t);
      cat.textContent = deal(); pop(cat); let live = true, lastPass = performance.now();
      const len = (fuse === 'short' ? 10 + Math.random() * 14 : 18 + Math.random() * 28) * 1000, t0 = performance.now();
      const tick = () => { if (!live) return; const k = Math.min(1, (performance.now() - t0) / len); sfx.tick(k > 0.6); anim(b, [{ transform: 'scale(1)' }, { transform: `scale(${1.03 + k * 0.09})` }, { transform: 'scale(1)' }], 150); b.style.setProperty('--hot', k > 0.6 ? 1 : 0); t.later(tick, 820 - 640 * k); }; tick();
      const pass = () => { if (!live || performance.now() - lastPass < 700) return; lastPass = performance.now(); sfx.whoosh(); anim(b, [{ transform: 'none' }, { transform: 'translateX(60vw) rotate(50deg)', offset: 0.45 }, { transform: 'translateX(-60vw) rotate(-50deg)', offset: 0.46 }, { transform: 'none' }], { duration: 420, easing: 'ease-in-out' }); step(); t.later(turnTo, 180); if (topic === 'pass') { cat.textContent = deal(); pop(cat); } };
      b.onclick = pass; t.on(window, 'keydown', (e) => { if (e.key === ' ' && !e.repeat && e.target !== b && !e.target.closest?.('button,a,dialog')) { e.preventDefault(); pass(); } });
      t.later(async () => {
        live = false; const p = players[turn]; bar.turn(turn); sfx.boom(); navigator.vibrate?.([200, 80, 300]);
        const r = b.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
        burst(x, y, { n: 90, power: 22, size: 20, colors: ['#ffb800', '#ff7a1a', '#f2452f', '#fff', '#211a3b'], kind: 1 }); b.classList.add('gone'); shake(root, 26);
        if (!calm()) { const f = h('div', { class: 'flash' }); document.body.append(f); f.animate([{ opacity: 0.9 }, { opacity: 0 }], 500).finished.finally(() => f.remove()); }
        p.lives--; hearts(); if (p.lives <= 0) p.outAt = ++out; who.textContent = ''; cat.textContent = p.lives > 0 ? `Boom! ${p.name} loses a life` : `Boom! ${p.name} is out`; hint.textContent = '';
        await t.wait(1500); t.dispose();
        if (alive().length === 1) { root.closest('.play').style.removeProperty('--game'); players.forEach((q) => { q.score = q.lives > 0 ? players.length : q.outAt; }); const res = podium(root, s, players, { again: () => bomb({ root, s, game }), title: `${alive()[0].name} survives!` }); res.classList.add('nonum'); return; }
        if (p.lives <= 0) step();
        hint.textContent = `${players[turn].name} starts the next round.`; root.querySelector('.bm').append(btn('Light the next one', round, 'main big'));
      }, len);
    }
  }
}
