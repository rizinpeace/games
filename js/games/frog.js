import { h, pick, calm } from '../lib/core.js';
import { COLORS } from '../lib/art.js';
import { frog as frogArt } from '../games.js';
import { sfx } from '../lib/sound.js';
import { setup, show, countdown, podium } from '../lib/ui.js';
import { anim, burst, floater, shake, pop } from '../lib/fx.js';

const wings = (c, r = 17) => `<g class="wings"><ellipse cx="32" cy="34" rx="${r}" ry="11" fill="${c}" transform="rotate(28 32 34)"/><ellipse cx="68" cy="34" rx="${r}" ry="11" fill="${c}" transform="rotate(-28 68 34)"/></g>`;
const eyes = '<circle cx="42" cy="44" r="6" fill="#fff"/><circle cx="58" cy="44" r="6" fill="#fff"/><circle cx="43" cy="45" r="2.8" fill="#211a3b"/><circle cx="57" cy="45" r="2.8" fill="#211a3b"/>';
const BUGS = {
  fly: { good: true, svg: wings('#e6f7ff') + '<ellipse cx="50" cy="56" rx="18" ry="22" fill="#211a3b"/>' + eyes },
  moth: { good: true, svg: `<g class="wings"><path d="M48 50Q12 6 8 40T46 62ZM52 50Q88 6 92 40T54 62ZM48 60Q16 66 26 88T48 68ZM52 60Q84 66 74 88T52 68Z" fill="#ff6fae"/><circle cx="24" cy="38" r="6" fill="#fff"/><circle cx="76" cy="38" r="6" fill="#fff"/></g><ellipse cx="50" cy="58" rx="8" ry="22" fill="#211a3b"/>` + eyes },
  bug: { good: true, svg: '<circle cx="50" cy="58" r="28" fill="#f2452f"/><path d="M50 32V86" stroke="#211a3b" stroke-width="4"/><g fill="#211a3b"><path d="M28 42Q50 16 72 42Q50 50 28 42Z"/><circle cx="36" cy="58" r="5"/><circle cx="64" cy="58" r="5"/><circle cx="40" cy="74" r="4.500"/><circle cx="60" cy="74" r="4.500"/></g><circle cx="42" cy="37" r="5" fill="#fff"/><circle cx="58" cy="37" r="5" fill="#fff"/><circle cx="43" cy="38" r="2.4" fill="#211a3b"/><circle cx="57" cy="38" r="2.4" fill="#211a3b"/>' },
  bee: { good: false, svg: wings('#fff', 15) + '<path d="M50 84L46 96H54Z" fill="#211a3b"/><ellipse cx="50" cy="60" rx="22" ry="27" fill="#ffb800"/><path d="M29 54H71V63H29ZM32 71H68L62 80H38Z" fill="#211a3b"/>' + eyes + '<path d="M35 36l10 4M65 36l-10 4" stroke="#211a3b" stroke-width="3.500" stroke-linecap="round"/>' },
};
for (const b of Object.values(BUGS)) b.svg = `<svg viewBox="0 0 100 100">${b.svg.replace(/\.500/g, '.5')}</svg>`;
const KEYS = ['Q', 'P', 'Z', 'M'];

export default function frog({ root, s, game }) {
  setup(root, { game, min: 2, max: 4, options: [{ key: 'goal', label: 'First to', values: [[5, '5 bugs'], [10, '10 bugs'], [15, '15 bugs']], def: 5 }], onstart: play });

  async function play(players, { goal }) {
    const t = s.child(), n = players.length, slots = n === 2 ? ['top', 'bottom'] : ['tl', 'tr', 'bl', 'br'];
    const bugEl = h('div', { class: 'bug' }), msg = h('p', { class: 'pond-msg', role: 'status' });
    let state = 'off', bug, round = 0;
    const F = players.map((p, i) => {
      const f = { p, i, cold: false }; f.score = h('b', { class: 'n' }, '0'); f.tongue = h('i', { class: 'tongue' });
      f.el = h('button', { type: 'button', class: `frog ${slots[i]}`, style: { '--c': COLORS[p.color] }, 'aria-label': `${p.name}'s frog`, onpointerdown: (e) => { e.preventDefault(); snap(f); }, onclick: (e) => { if (e.detail === 0) snap(f); } },
        h('span', { class: 'lily' }), h('span', { class: 'body', html: `<svg viewBox="0 0 100 100">${frogArt(COLORS[p.color], 0)}</svg>` }), h('span', { class: 'plate' }, h('span', {}, p.name), f.score, h('kbd', {}, KEYS[i])));
      return f;
    });
    const pond = h('div', { class: `pond n${n}` }, h('div', { class: 'ripples' }), F.map((f) => [f.tongue, f.el]), bugEl, msg);
    show(root, h('section', { class: 'fr still' }, pond));
    t.on(window, 'keydown', (e) => { if (e.repeat || document.querySelector('dialog')) return; const i = KEYS.indexOf(e.key.toUpperCase()); if (i >= 0 && i < n) snap(F[i]); });
    await countdown(t); next();

    async function next() {
      const my = ++round; state = 'wait'; bugEl.replaceChildren(); msg.textContent = 'Wait for it…';
      await t.wait(1100 + Math.random() * 2600); if (my !== round) return;
      const kind = Math.random() < 0.28 ? 'bee' : pick(['fly', 'moth', 'bug']); bug = BUGS[kind]; bugEl.innerHTML = bug.svg; bugEl.className = 'bug in'; state = 'live'; msg.textContent = ''; bug.good ? sfx.pop() : sfx.buzz();
      const a = Math.random() * 6.28; anim(bugEl, [{ transform: `translate(${Math.cos(a) * 60}vw,${Math.sin(a) * 60}vh) scale(.5)` }, { transform: 'none' }], { duration: 160, easing: 'ease-out' });
      await t.wait(bug.good ? 4000 : 1500); if (my !== round) return;
      if (!bug.good) msg.textContent = 'Good call!'; state = 'off'; anim(bugEl, [{ transform: 'none' }, { transform: 'translateY(-80vh)' }], 300); await t.wait(280); if (my === round) next();
    }
    function lash(f, hit) {
      const pr = pond.getBoundingClientRect(), fr = f.el.querySelector('.body').getBoundingClientRect(), br = bugEl.getBoundingClientRect();
      const x = fr.left + fr.width / 2 - pr.left, y = fr.top + fr.height * 0.62 - pr.top, dx = br.left + br.width / 2 - pr.left - x, dy = br.top + br.height / 2 - pr.top - y, L = Math.hypot(dx, dy), a = `translate(${x}px,${y}px) rotate(${Math.atan2(dy, dx)}rad) translateY(-50%)`;
      f.tongue.style.width = L + 'px'; anim(f.tongue, [{ transform: a + ' scaleX(0)', opacity: 1 }, { transform: a + ' scaleX(1)', opacity: 1, offset: 0.35 }, { transform: a + ' scaleX(0)', opacity: 1 }], 300);
      if (hit) anim(bugEl, [{ transform: 'none', offset: 0 }, { transform: 'none', offset: 0.35 }, { transform: `translate(${-dx}px,${-dy}px) scale(.2)` }], { duration: 300, fill: 'forwards' });
      pop(f.el.querySelector('.body'), 1.2); return { x: br.left + br.width / 2, y: br.top + br.height / 2 };
    }
    async function snap(f) {
      if (f.cold || state === 'off') return;
      if (state === 'live' && bug.good) {
        state = 'off'; round++; sfx.slurp(); const c = lash(f, true); f.p.score++; f.score.textContent = f.p.score; burst(c.x, c.y, { n: 18, power: 7, colors: [COLORS[f.p.color], '#fff'] }); floater(f.el, '+1'); msg.textContent = `${f.p.name} snaps it!`; f.el.classList.add('yum');
        await t.wait(1000); f.el.classList.remove('yum'); bugEl.getAnimations().forEach((a) => a.cancel()); bugEl.replaceChildren();
        if (f.p.score >= goal) { t.dispose(); return podium(root, s, players, { again: () => frog({ root, s, game }), unit: ' bugs' }); }
        next();
      } else {
        const early = state === 'wait'; f.cold = true; f.el.classList.add('cold'); sfx.bad(); if (!early) lash(f, false); shake(f.el); f.p.score = Math.max(0, f.p.score - 1); f.score.textContent = f.p.score; floater(f.el, early ? 'Too early!' : 'Ouch!'); t.later(() => { f.cold = false; f.el.classList.remove('cold'); }, 1500);
      }
    }
  }
}
