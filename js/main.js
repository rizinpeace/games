import { h, scope, calm, rand, keepAwake } from './lib/core.js';
import { GAMES } from './games.js';
import { meeple, icon } from './lib/art.js';
import { sfx, muted, setMuted, music } from './lib/sound.js';
import { wipe, pop, anim, stagger } from './lib/fx.js';
import { dialog, btn, show } from './lib/ui.js';
import { SPEC, ready } from './lib/content.js';

const app = document.getElementById('app');
let current, tapped, token = 0;
const EDIT = { id: 'customise', title: 'Customise', color: '#46317d', how: ['Pick a game, then add, change or remove its questions or words.', '"Add many" takes a whole list at once, one entry per line.', 'Nothing changes in the games until you press Save.', 'You can always bring back the original list.'] };

const soundBtn = () => { const b = h('button', { type: 'button', class: 'round', 'aria-label': 'Sound', 'aria-pressed': String(!muted), html: icon(muted ? 'mute' : 'sound'), onclick: () => { setMuted(!muted); b.innerHTML = icon(muted ? 'mute' : 'sound'); b.setAttribute('aria-pressed', String(!muted)); } }); return b; };
const fullBtn = () => document.fullscreenEnabled && h('button', { type: 'button', class: 'round fs', 'aria-label': 'Full screen', html: icon('full'), onclick: () => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()).catch(() => {}) });

function home(s) {
  document.title = 'Oliveros Game Night';
  setTheme('#ffc21a');
  const cast = h('div', { class: 'cast', 'aria-hidden': 'true' });
  [[0, 1], [5, 3], [3, 7], [4, 4], [1, 2], [7, 6], [6, 5]].forEach(([color, hat], i) => cast.append(h('button', { type: 'button', tabIndex: -1, style: { '--i': i }, html: meeple({ color, hat, mood: i % 3 === 1 ? 'joy' : 'happy' }), onclick: (e) => {
    sfx.pop(); const svg = e.currentTarget.firstChild;
    anim(svg, [{ transform: 'none' }, { transform: 'translateY(-46px) rotate(180deg)', offset: 0.45 }, { transform: 'translateY(0) rotate(360deg)' }], { duration: 620, easing: 'cubic-bezier(.3,0,.4,1)' });
  } })));
  const code = h('input', { id: 'join-code', class: 'txt code', maxLength: 4, placeholder: 'CODE', autocomplete: 'off', autocapitalize: 'characters', spellcheck: false, 'aria-label': 'Quiz room code' });
  const join = h('form', { class: 'join', onsubmit: (e) => { e.preventDefault(); const c = code.value.toUpperCase().replace(/[^A-Z]/g, ''); if (c.length === 4) { sfx.tap(); location.hash = 'join-' + c; } else { sfx.bad(); anim(code, [0, -6, 6, -4, 4, 0].map((x) => ({ transform: `translateX(${x}px)` })), 300); code.focus(); } } },
    h('label', { for: 'join-code' }, 'Joining a quiz?'), code, h('button', { class: 'btn main' }, 'Join'));
  const boxes = GAMES.map((g) => h('a', { class: 'slot', href: '#' + g.id, onclick: (e) => { const r = e.currentTarget.getBoundingClientRect(); tapped = [e.clientX || r.left + r.width / 2, e.clientY || r.top + r.height / 2]; sfx.whoosh(); } },
    h('span', { class: 'box', style: { '--c': g.color }, html: g.cover() }), h('span', { class: 'tag' }, h('b', {}, g.title), h('span', {}, `${g.who}, ${g.time}`))));
  app.replaceChildren(h('main', { class: 'home' },
    h('header', { class: 'hero' }, h('div', { class: 'tools' }, soundBtn(), fullBtn()), h('div', { class: 'hero-row' }, h('div', { class: 'words' }, h('h1', {}, 'Oliveros Game Night'), h('p', {}, 'Pull a box off the shelf. No app, no sign-up.'), join), cast)),
    h('nav', { class: 'shelf', 'aria-label': 'Games' }, boxes),
    h('footer', {}, h('a', { class: 'btn', href: '#customise' }, 'Customise the questions and words'), h('p', {}, 'Made for family and friends. Your names and best scores stay on this device.'))));
  stagger(boxes.map((b) => b.firstChild), 60, -60);
  // The cast looks at the pointer.
  const eyes = [...cast.querySelectorAll('.eyes')];
  s.on(window, 'pointermove', (e) => { for (const el of eyes) { const r = el.getBoundingClientRect(), a = Math.atan2(e.clientY - r.top, e.clientX - r.left); el.style.transform = `translate(${Math.cos(a) * 3}px,${Math.sin(a) * 3}px)`; } }, { passive: true });
  if (!calm()) s.every(() => { const e = eyes[rand(eyes.length)]; anim(e, [{ scale: '1 1' }, { scale: '1 .08' }, { scale: '1 1' }], 170); }, 700);
  // Boxes tilt towards the pointer.
  if (matchMedia('(hover:hover)').matches && !calm()) boxes.forEach((b) => { const x = b.firstChild; b.onpointermove = (e) => { const r = b.getBoundingClientRect(); x.style.setProperty('--ry', ((e.clientX - r.left) / r.width - 0.5) * 22 + 'deg'); x.style.setProperty('--rx', (0.5 - (e.clientY - r.top) / r.height) * 14 + 'deg'); }; b.onpointerleave = () => { x.style.removeProperty('--ry'); x.style.removeProperty('--rx'); }; });
}
function setTheme(c) { document.documentElement.style.setProperty('--game', c); document.querySelector('meta[name=theme-color]').content = c; }

async function game(g, s, arg) {
  document.title = `${g.title} · Oliveros Game Night`; setTheme(g.color);
  keepAwake(s);
  const root = h('div', { class: 'root' });
  const help = () => dialog(`How to play ${g.title}`, h('ol', { class: 'how' }, g.how.map((t) => h('li', {}, t))), btn('Got it', (e) => e.target.closest('dialog').close(), 'main'));
  app.replaceChildren(h('div', { class: `play g-${g.id}` },
    h('header', { class: 'bar' }, h('a', { class: 'round', href: '#', 'aria-label': 'Back to the shelf', html: icon('home') }), h('b', {}, g.title), h('span', { class: 'gap' }), h('button', { type: 'button', class: 'round', 'aria-label': 'How to play', html: icon('help'), onclick: help }), soundBtn(), fullBtn()),
    h('main', { class: 'stage' }, root)));
  try {
    const [mod] = await Promise.all([import(`./games/${g.id}.js`), SPEC[g.id] && ready()]);
    if (!s.dead) mod.default({ root, s, game: g, arg });
  } catch (e) {
    console.error(e);
    if (!s.dead) show(root, h('section', { class: 'hand' }, h('h1', {}, "This game didn't load"), h('p', { class: 'lead' }, 'Check your connection and try again.'), btn('Try again', () => location.reload(), 'main big')));
  }
}

async function route() {
  const my = ++token, hash = location.hash.slice(1), m = /^join-([A-Za-z]{4})$/.exec(hash), card = /^bingo-(line|corners|x|full)$/.exec(hash);
  const edit = /^customise(?:-([a-z]+))?$/.exec(hash), g = edit ? EDIT : GAMES.find((x) => x.id === (m ? 'quiz' : card ? 'bingo' : hash));
  const from = tapped; tapped = null;
  const swap = async () => {
    if (my !== token) return;
    current?.dispose(); music(false); document.querySelectorAll('dialog').forEach((d) => d.remove()); scrollTo(0, 0);
    const s = (current = scope());
    if (g) await game(g, s, m ? m[1].toUpperCase() : (card || edit)?.[1]); else home(s);
  };
  if (current) await wipe(g ? g.color : '#ffc21a', from?.[0], from?.[1], swap); else await swap();
}
addEventListener('hashchange', route);
ready();
route();
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
