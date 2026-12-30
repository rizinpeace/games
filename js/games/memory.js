import { h, shuffle, store, plural } from '../lib/core.js';
import { COLORS, meeple } from '../lib/art.js';
import { sfx } from '../lib/sound.js';
import { setup, show, scorebar, podium } from '../lib/ui.js';
import { anim, burstAt, floater, shake } from '../lib/fx.js';

const I = '#211a3b';
// Eighteen picture cards, drawn on a 100 x 100 square.
const PICS = {
  sun: `<g stroke="#ff7a1a" stroke-width="8" stroke-linecap="round"><path d="M50 8v10M50 82v10M8 50h10M82 50h10M20 20l7 7M73 73l7 7M80 20l-7 7M27 73l-7 7"/></g><circle cx="50" cy="50" r="23" fill="#ffb800"/>`,
  fish: `<path d="M70 50L92 30V70Z" fill="#ff7a1a"/><ellipse cx="44" cy="50" rx="34" ry="23" fill="#ff7a1a"/><path d="M40 28Q52 50 40 72M56 31Q66 50 56 69" stroke="#fff" stroke-width="7" fill="none"/><circle cx="25" cy="45" r="4.5" fill="${I}"/>`,
  boat: `<path d="M12 64H88L74 86H26Z" fill="#f2452f"/><path d="M50 10V60" stroke="${I}" stroke-width="5"/><path d="M54 14L82 56H54Z" fill="#2fb8f0"/><path d="M46 24L24 56H46Z" fill="#2b59f0"/>`,
  mush: `<path d="M38 52H62L66 88H34Z" fill="#ffe3bd"/><path d="M10 54Q12 14 50 14T90 54Z" fill="#f2452f"/><circle cx="34" cy="36" r="7" fill="#fff"/><circle cx="60" cy="28" r="6" fill="#fff"/><circle cx="72" cy="45" r="5" fill="#fff"/>`,
  rocket: `<path d="M38 74Q50 98 62 74Z" fill="#ffb800"/><path d="M30 54L16 78L34 72ZM70 54L84 78L66 72Z" fill="#7a3fc4"/><path d="M50 6Q74 32 65 76H35Q26 32 50 6Z" fill="#2fb8f0"/><circle cx="50" cy="42" r="9" fill="#fff" stroke="${I}" stroke-width="4"/>`,
  cherry: `<path d="M34 62Q38 30 66 14Q62 40 66 60" fill="none" stroke="#12a05c" stroke-width="6"/><path d="M66 14Q86 10 92 26Q76 32 66 14Z" fill="#12a05c"/><circle cx="32" cy="72" r="18" fill="#d81e4a"/><circle cx="68" cy="70" r="18" fill="#f2452f"/><circle cx="26" cy="66" r="4" fill="#fff"/><circle cx="62" cy="64" r="4" fill="#fff"/>`,
  cat: `<path d="M18 14L40 30H60L82 14V60Q82 88 50 88T18 60Z" fill="#7a3fc4"/><circle cx="37" cy="52" r="5" fill="#fff"/><circle cx="63" cy="52" r="5" fill="#fff"/><path d="M45 64h10l-5 6z" fill="#ff6fae"/><path d="M8 62l18 3M92 62l-18 3M10 76l17-4M90 76l-17-4" stroke="${I}" stroke-width="3"/>`,
  gift: `<path d="M16 42H84V88H16Z" fill="#ff6fae"/><path d="M10 28H90V46H10Z" fill="#f0418d"/><path d="M43 28H57V88H43Z" fill="#fff"/><path d="M50 28Q24 26 28 12T50 28Q76 26 72 12T50 28Z" fill="none" stroke="#7a3fc4" stroke-width="7"/>`,
  cactus: `<path d="M50 12a12 12 0 0112 12v18h6V34a7 7 0 0114 0v14q0 8-8 8H62v18H38V62H26q-8 0-8-8V42a7 7 0 0114 0v6h6V24A12 12 0 0150 12Z" fill="#12a05c"/><path d="M30 72H70L65 92H35Z" fill="#ff7a1a"/>`,
  ice: `<path d="M30 48H70L50 94Z" fill="#e0a052"/><path d="M36 60l22 14M62 58L44 78" stroke="#b87430" stroke-width="3"/><circle cx="34" cy="42" r="16" fill="#ff6fae"/><circle cx="66" cy="42" r="16" fill="#8de0c4"/><circle cx="50" cy="26" r="17" fill="#fff0c2" stroke="#ecd98f" stroke-width="2"/>`,
  duck: `<path d="M12 52Q34 62 48 48Q36 14 62 14T80 44Q92 82 54 84T12 52Z" fill="#ffb800"/><path d="M80 28L96 34L80 42Z" fill="#ff7a1a"/><circle cx="66" cy="30" r="4.5" fill="${I}"/><path d="M34 62Q50 76 64 60" stroke="#e08a00" stroke-width="5" fill="none"/>`,
  moon: `<path d="M66 10A42 42 0 1088 70A36 36 0 0166 10Z" fill="#2b59f0"/><path d="M76 24l3 7 7 3-7 3-3 7-3-7-7-3 7-3z" fill="#ffb800"/>`,
  crown: `<path d="M12 78L8 26L30 46L50 14L70 46L92 26L88 78Z" fill="#ffb800"/><path d="M12 78H88V88H12Z" fill="#e08a00"/><circle cx="50" cy="62" r="7" fill="#f2452f"/><circle cx="28" cy="64" r="5" fill="#2b59f0"/><circle cx="72" cy="64" r="5" fill="#2b59f0"/>`,
  melon: `<path d="M6 34H94A44 44 0 016 34Z" fill="#12a05c"/><path d="M15 34H85A35 35 0 0115 34Z" fill="#f2452f"/><g fill="${I}"><ellipse cx="36" cy="46" rx="3" ry="5"/><ellipse cx="52" cy="54" rx="3" ry="5"/><ellipse cx="66" cy="45" rx="3" ry="5"/></g>`,
  ghost: `<path d="M18 88V46a32 32 0 0164 0V88L71 78L60 88L50 78L40 88L29 78Z" fill="#b9d4ff"/><circle cx="40" cy="46" r="6" fill="${I}"/><circle cx="62" cy="46" r="6" fill="${I}"/><ellipse cx="51" cy="62" rx="5" ry="7" fill="${I}"/>`,
  music: `<path d="M34 74V22L82 12V64" fill="none" stroke="#f0418d" stroke-width="9"/><path d="M34 22L82 12V28L34 38Z" fill="#f0418d"/><ellipse cx="24" cy="76" rx="14" ry="11" fill="#f0418d"/><ellipse cx="72" cy="66" rx="14" ry="11" fill="#f0418d"/>`,
  leaf: `<path d="M14 86Q4 16 88 12Q92 86 28 78" fill="#5cc13f"/><path d="M12 92Q34 54 68 32M38 60L36 40M50 48L70 52" stroke="#0b7a44" stroke-width="5" fill="none" stroke-linecap="round"/>`,
  anchor: `<circle cx="50" cy="18" r="9" fill="none" stroke="#17349c" stroke-width="7"/><path d="M50 28V84M32 40H68M14 58Q18 86 50 86T86 58" fill="none" stroke="#17349c" stroke-width="9" stroke-linecap="round"/>`,
};
const NAMES = Object.keys(PICS), LABEL = { mush: 'mushroom', ice: 'ice cream', melon: 'watermelon', music: 'music note' };

export default function memory({ root, s, game }) {
  setup(root, { game, min: 1, max: 4, options: [{ key: 'pairs', label: 'Cards', values: [[6, '12'], [8, '16'], [12, '24'], [18, '36']], def: 8 }], onstart: play });

  function play(players, { pairs }) {
    const bar = scorebar(players), solo = players.length === 1, info = h('p', { class: 'mem-info', role: 'status' });
    let turn = 0, open = [], lock = true, found = 0, tries = 0, t0 = 0;
    const cards = shuffle(shuffle(NAMES).slice(0, pairs).flatMap((n) => [n, n])).map((name, i) => {
      const c = h('button', { type: 'button', class: 'card', 'aria-label': `Card ${i + 1}, face down`, onclick: () => flip(c) }, h('span', { class: 'in' }, h('span', { class: 'back' }), h('span', { class: 'front', html: `<svg viewBox="0 0 100 100">${PICS[name]}</svg>` })));
      c.name_ = name; c.no = i + 1; return c;
    });
    const grid = h('div', { class: 'mem-grid', 'data-n': pairs * 2 }, cards);
    show(root, h('section', { class: 'mem' }, bar.el, info, h('div', { class: 'mem-fit' }, grid)));
    cards.forEach((c, i) => anim(c, [{ transform: `translate(${(Math.random() - 0.5) * 300}px,60vh) rotate(${(Math.random() - 0.5) * 200}deg)`, opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 480, delay: i * 28, easing: 'cubic-bezier(.2,1,.3,1)', fill: 'backwards' }));
    s.later(() => { lock = false; t0 = performance.now(); }, 500 + cards.length * 28);
    const tell = () => { bar.turn(turn); info.textContent = solo ? `${plural(tries, 'turn')} so far. Find all ${pairs} pairs.` : `${players[turn].name}, flip two cards.`; };
    tell();

    async function flip(c) {
      if (lock || c.classList.contains('up')) return;
      c.classList.add('up'); c.setAttribute('aria-label', `Card ${c.no}, ${LABEL[c.name_] || c.name_}`); sfx.flip(); open.push(c);
      if (open.length < 2) return;
      lock = true; tries++; const [a, b] = open, p = players[turn]; open = [];
      if (a.name_ === b.name_) {
        await s.wait(380); found++; p.score++; bar.set(turn, p.score); sfx.good(found);
        for (const x of [a, b]) { x.classList.add('won'); x.style.setProperty('--c', COLORS[p.color]); x.append(h('span', { class: 'owner', html: meeple(p) })); burstAt(x, { n: 14, power: 6 }); anim(x, [{ transform: 'scale(1)' }, { transform: 'scale(1.14) rotate(3deg)' }, { transform: 'scale(1)' }], 380); }
        lock = false; tell();
        if (found === pairs) { lock = true; await s.wait(1100); finish(); }
      } else {
        await s.wait(950); sfx.flip();
        for (const x of [a, b]) { x.classList.remove('up'); x.setAttribute('aria-label', `Card ${x.no}, face down`); }
        turn = (turn + 1) % players.length; lock = false; tell();
      }
    }
    function finish() {
      const again = () => memory({ root, s, game });
      if (!solo) return podium(root, s, players, { again, unit: ' pairs' });
      const secs = Math.round((performance.now() - t0) / 1000), key = 'mem.best.' + pairs, best = store.get(key, null), record = !best || tries < best;
      if (record) store.set(key, tries);
      players[0].score = tries;
      podium(root, s, players, { again, unit: ' turns', title: record ? 'A new best!' : 'All matched!', note: `${plural(pairs, 'pair')} in ${plural(tries, 'turn')} and ${secs} seconds.${record ? '' : ` Your best is ${plural(best, 'turn')}.`}` });
    }
  }
}
