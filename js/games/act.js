import { h, dealer, clamp, calm } from '../lib/core.js';
import { icon } from '../lib/art.js';
import { sfx } from '../lib/sound.js';
import { setup, show, btn, podium, handover, countdown, timerRing, runTimer, scorebar } from '../lib/ui.js';
import { anim, burstAt, enter } from '../lib/fx.js';
import { ACT } from '../data/words.js';

export default function act({ root, s, game }) {
  setup(root, { game, min: 2, max: 6, noun: 'team', options: [
    { key: 'deck', label: 'Cards', values: Object.keys(ACT).map((k) => [k, k]), def: 'Family mix' },
    { key: 'secs', label: 'Time per turn', values: [[45, '45 s'], [60, '60 s'], [90, '90 s']], def: 60 },
    { key: 'laps', label: 'Rounds', values: [[1, '1'], [2, '2'], [3, '3']], def: 2 }], onstart: play });

  function play(teams, { deck, secs, laps }) {
    const deal = dealer('act.' + deck, ACT[deck]), total = teams.length * laps; let turn = 0; next();
    function next() {
      if (turn >= total) return podium(root, s, teams, { again: () => act({ root, s, game }), unit: ' cards' });
      const t = teams[turn % teams.length];
      handover(root, t, `${t.name} is up`, `Round ${Math.floor(turn / teams.length) + 1} of ${laps}. Choose an actor and give them the device. Only they may look!`, () => go(t));
    }
    async function go(team) {
      const t = s.child(); await countdown(t);
      const ring = timerRing(secs), log = [], pile = h('div', { class: 'pile' }), got = h('b', { class: 'got' }, '0');
      let card, word, busy = false, over = false;
      show(root, h('section', { class: 'act still' }, h('div', { class: 'act-top' }, ring.el, h('span', {}, team.name), got), pile, h('div', { class: 'act-btns' }, btn([h('span', { html: icon('x') }), 'Skip'], () => fling(-1), 'big'), btn([h('span', { html: icon('check') }), 'Got it'], () => fling(1), 'main big'))));
      const deckCards = () => { word = deal(); card = h('div', { class: 'act-card', tabIndex: 0, 'aria-live': 'polite' }, h('span', { class: 'stamp yes' }, 'Got it'), h('span', { class: 'stamp no' }, 'Skip'), h('b', {}, word)); pile.replaceChildren(h('div', { class: 'act-card under' }), h('div', { class: 'act-card under two' }), card); if (!calm()) anim(card, [{ transform: 'scale(.9) translateY(14px)' }, { transform: 'none' }], { duration: 200, easing: 'cubic-bezier(.2,1.6,.4,1)' }); drag(card); };
      function drag(c) {
        let x0 = null, dx = 0;
        c.onpointerdown = (e) => { x0 = e.clientX; try { c.setPointerCapture(e.pointerId); } catch { /* pointer already gone */ } };
        c.onpointermove = (e) => { if (x0 == null) return; dx = e.clientX - x0; c.style.transform = `translateX(${dx}px) rotate(${dx / 22}deg)`; c.style.setProperty('--yes', clamp(dx / 90, 0, 1)); c.style.setProperty('--no', clamp(-dx / 90, 0, 1)); };
        c.onpointerup = c.onpointercancel = (e) => { if (x0 == null) return; x0 = null; if (e.type === 'pointerup' && Math.abs(dx) > 90) fling(Math.sign(dx), dx); else { c.style.transform = ''; c.style.setProperty('--yes', 0); c.style.setProperty('--no', 0); } dx = 0; };
      }
      async function fling(dir, dx = 0) {
        if (busy || over) return; busy = true; log.push({ word, ok: dir > 0 });
        if (dir > 0) { sfx.good(log.filter((x) => x.ok).length); burstAt(card, { n: 22 }); got.textContent = log.filter((x) => x.ok).length; anim(got, [{ transform: 'scale(1.7)' }, { transform: 'none' }], 300); } else sfx.whoosh();
        const c = card; c.style.setProperty(dir > 0 ? '--yes' : '--no', 1); c.style.transform = `translateX(${dir * 130}vw) rotate(${dir * 30}deg)`; anim(c, [{ transform: `translateX(${dx}px) rotate(${dx / 22}deg)` }, { transform: `translateX(${dir * 130}vw) rotate(${dir * 30}deg)` }], { duration: 260, easing: 'ease-in' });
        await t.wait(calm() ? 60 : 240); busy = false; if (!over) deckCards();
      }
      t.on(window, 'keydown', (e) => { if (e.repeat) return; if (e.key === 'ArrowRight') fling(1); if (e.key === 'ArrowLeft') fling(-1); });
      deckCards(); runTimer(t, secs, ring, async () => { over = true; sfx.gong(); await t.wait(500); t.dispose(); recap(team, log); });
    }
    function recap(team, log) {
      const n = h('b', {}, ''), count = () => { n.textContent = log.filter((x) => x.ok).length; }; count();
      const list = h('div', { class: 'recap' }, log.map((x) => { const b = h('button', { type: 'button', 'aria-pressed': String(x.ok), onclick: () => { x.ok = !x.ok; b.setAttribute('aria-pressed', String(x.ok)); b.firstChild.innerHTML = icon(x.ok ? 'check' : 'x'); sfx.tap(); count(); } }, h('span', { html: icon(x.ok ? 'check' : 'x') }), x.word); return b; }));
      show(root, h('section', { class: 'hand' }, h('h1', {}, 'Time!'), h('p', { class: 'lead' }, `${team.name} scored `, n, '. Tap a card to correct it.'), log.length ? list : h('p', {}, 'No cards finished this turn.'), btn(turn + 1 >= total ? 'See the winner' : 'Next team', () => { team.score += log.filter((x) => x.ok).length; turn++; next(); }, 'main big')));
    }
  }
}
