// Screens and controls shared by all games: setup, roster, countdown, scores, podium.
import { h, store, clamp, plural } from './core.js';
import { meeple, icon, COLORS, COLOR_NAMES } from './art.js';
import { sfx } from './sound.js';
import { SPEC } from './content.js';
import { anim, pop, enter, stagger, confetti, countUp, shake } from './fx.js';

export const btn = (label, onclick, cls = '', props = {}) => h('button', { type: 'button', class: 'btn ' + cls, onclick: (e) => { sfx.tap(); onclick?.(e); }, ...props }, label);

export function show(root, ...nodes) {
  root.replaceChildren(...nodes);
  root.closest('.stage')?.scrollTo(0, 0);
  nodes.forEach((n) => n.classList?.contains('still') || enter(n, 0, 18));
}

export function segmented(label, options, value, onchange) {
  const name = 'seg' + Math.random().toString(36).slice(2);
  return h('fieldset', { class: 'seg' }, h('legend', {}, label), h('div', { class: 'seg-row' }, options.map(([v, text]) =>
    h('label', {}, h('input', { type: 'radio', name, checked: v === value, onchange: () => { sfx.tap(); onchange(v); } }), h('span', {}, text)))));
}

const DEFAULT = [{ name: 'Player 1', color: 0, hat: 1 }, { name: 'Player 2', color: 1, hat: 3 }];
export function loadPlayers(min, max, key, Label) {
  const def = DEFAULT.map((x, i) => ({ ...x, name: `${Label} ${i + 1}` }));
  let p = store.get(key, def);
  if (!Array.isArray(p) || !p.length) p = def;
  p = p.slice(0, max).map((x) => ({ name: String(x.name || 'Player').slice(0, 14), color: x.color & 7, hat: x.hat & 7 }));
  while (p.length < min) p.push(newPlayer(p, Label));
  return p;
}
function newPlayer(list, Label) {
  const used = new Set(list.map((p) => p.color)); let c = 0; while (used.has(c) && c < 7) c++;
  return { name: `${Label} ${list.length + 1}`, color: c, hat: (list.length * 3 + 1) % 8 };
}

export function dialog(title, ...body) {
  const d = h('dialog', { class: 'dlg', onclick: (e) => { if (e.target === d) d.close(); }, onclose: () => d.remove() },
    h('div', { class: 'dlg-in' }, h('header', {}, h('h2', {}, title), h('button', { type: 'button', class: 'round', 'aria-label': 'Close', html: icon('x'), onclick: () => d.close() })), ...body));
  document.body.append(d); d.showModal(); anim(d, [{ transform: 'scale(.85)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 220, easing: 'cubic-bezier(.2,1.4,.4,1)' });
  return d;
}

// Name, colour and hat. Used for local players and for phones joining a quiz.
export function avatarPicker(p, onchange) {
  const face = h('button', { type: 'button', class: 'face', 'aria-label': 'Change hat' });
  const draw = () => { face.innerHTML = meeple({ ...p, mood: 'joy' }); };
  face.onclick = () => { p.hat = (p.hat + 1) % 8; draw(); sfx.pop(); pop(face); onchange?.(); };
  draw();
  const dots = h('div', { class: 'dots', role: 'group', 'aria-label': 'Colour' }, COLORS.map((c, i) =>
    h('button', { type: 'button', 'aria-label': COLOR_NAMES[i], 'aria-pressed': String(i === p.color), style: { background: c }, onclick: (e) => {
      p.color = i; draw(); sfx.tap(); pop(face); [...e.currentTarget.parentNode.children].forEach((b, j) => b.setAttribute('aria-pressed', String(i === j))); onchange?.();
    } })));
  return h('div', { class: 'avatar-pick' }, face, h('small', {}, 'Tap for a new hat'), dots);
}

export function roster(players, { min, max, noun = 'player', key, Label, onchange }) {
  const box = h('div', { class: 'roster' });
  const save = () => { store.set(key, players); onchange?.(); };
  const edit = (p) => {
    const input = h('input', { class: 'txt', id: 'player-name', maxLength: 14, value: p.name, 'aria-label': 'Name', autocomplete: 'off' });
    const d = dialog(`Edit ${noun}`, avatarPicker(p), input, h('div', { class: 'row' },
      players.length > min && btn('Remove', () => { players.splice(players.indexOf(p), 1); d.close(); }, 'ghost'),
      btn('Done', () => d.close(), 'main')));
    input.onkeydown = (e) => { if (e.key === 'Enter') d.close(); };
    input.oninput = () => { p.name = input.value.trim().slice(0, 14) || 'Player'; };
    d.addEventListener('close', () => { save(); draw(); }); input.select();
  };
  function draw() {
    box.replaceChildren(...players.map((p) => h('button', { type: 'button', class: 'pl', 'aria-label': `Edit ${p.name}`, onclick: () => { sfx.tap(); edit(p); } }, h('span', { class: 'pic', html: meeple(p) }), h('b', {}, p.name))),
      ...(players.length < max ? [h('button', { type: 'button', class: 'pl add', onclick: () => { players.push(newPlayer(players, Label)); sfx.join(); save(); draw(); pop(box.children[players.length - 1]); } }, h('span', { class: 'pic plus' }, '+'), h('b', {}, `Add ${noun}`))] : []));
  }
  draw(); return box;
}

// The screen before every game. options: [{key,label,values:[[value,text]],def}]
export function setup(root, { game, min = 1, max = 6, noun, options = [], onstart, extra }) {
  const saved = store.get('opt.' + game.id, {}), opt = {};
  const segs = options.map((o) => {
    opt[o.key] = o.values.some(([v]) => v === saved[o.key]) ? saved[o.key] : o.values.some(([v]) => v === o.def) ? o.def : o.values[0][0];
    return segmented(o.label, o.values, opt[o.key], (v) => { opt[o.key] = v; store.set('opt.' + game.id, opt); });
  });
  const key = noun ? noun + 's' : 'players', Label = noun ? noun[0].toUpperCase() + noun.slice(1) : 'Player', players = loadPlayers(min, max, key, Label);
  show(root, h('section', { class: 'setup still' },
    h('div', { class: 'setup-art', html: game.cover() }),
    h('div', { class: 'panel' }, h('h1', {}, game.title), h('p', { class: 'lead' }, game.blurb),
      [h('h3', {}, noun ? `Who's in? (${plural(min, noun)} or more)` : "Who's playing?"), roster(players, { min, max, noun, key, Label })],
      segs, extra, SPEC[game.id] && h('a', { class: 'link', href: '#customise-' + game.id }, `Change the ${SPEC[game.id].unit}s in this game`),
      btn('Start', () => { sfx.go(); store.set(key, players); onstart(players.map((p, i) => ({ ...p, i, score: 0 })), { ...opt }); }, 'main big'))));
  const art = root.querySelector('.setup-art'); anim(art, [{ transform: 'rotate(-14deg) scale(.6)', opacity: 0 }, { transform: 'rotate(-4deg)', opacity: 1 }], { duration: 600, easing: 'cubic-bezier(.2,1.5,.4,1)' });
  enter(root.querySelector('.panel'), 80);
}

export async function countdown(s, words = ['3', '2', '1', 'Go!']) {
  const o = h('div', { class: 'count', role: 'status' }), t = h('b', {}); o.append(t); document.body.append(o); const off = s.add(() => o.remove());
  for (const w of words) {
    t.textContent = w; w === 'Go!' ? sfx.go() : sfx.count();
    anim(t, [{ transform: 'scale(2.6)', opacity: 0 }, { transform: 'scale(1)', opacity: 1, offset: 0.35 }, { transform: 'scale(.8)', opacity: 0.6 }], { duration: 700, easing: 'cubic-bezier(.2,1.2,.4,1)' });
    await s.wait(w === 'Go!' ? 480 : 700);
  }
  off();
}

export function scorebar(players, { lives } = {}) {
  const el = h('div', { class: 'scorebar' }, players.map((p) => h('div', { class: 'sc', style: { '--c': COLORS[p.color] } }, h('span', { class: 'pic', html: meeple(p) }), h('div', {}, h('b', {}, p.name), h('span', { class: 'n' }, lives ? '' : '0')))));
  const cells = [...el.children];
  return {
    el, cells,
    turn(i) { cells.forEach((c, j) => { c.classList.toggle('on', i === j); if (i === j) { pop(c, 1.08); if (el.scrollWidth > el.clientWidth) el.scrollTo({ left: c.offsetLeft - 60, behavior: 'smooth' }); } }); },
    set(i, v) { const n = cells[i].querySelector('.n'); if (n.textContent !== String(v)) { n.textContent = typeof v === 'number' ? v.toLocaleString('en') : v; pop(cells[i]); } },
  };
}

export function timerRing(secs) {
  const el = h('div', { class: 'ring', role: 'timer', html: '<svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="42"/><circle class="v" cx="50" cy="50" r="42" pathLength="100"/></svg>' }, h('b', {}, String(secs)));
  const v = el.querySelector('.v'), b = el.querySelector('b'); let last = secs;
  return { el, set(left) { const n = Math.ceil(left); v.style.strokeDasharray = `${clamp(left / secs, 0, 1) * 100} 100`; if (n !== last) { last = n; b.textContent = n; el.classList.toggle('hot', n <= 5); if (n <= 5 && n > 0) { sfx.tick(n % 2); pop(el, 1.12); } } } };
}

// Runs a visible timer. Returns { left(), stop() }.
export function runTimer(s, secs, ring, ondone, start = 0) {
  const t0 = performance.now() - start * 1000; const left = () => Math.max(0, secs - (performance.now() - t0) / 1000);
  ring?.set(left());
  const stop = s.every(() => { const l = left(); ring?.set(l); if (l <= 0) { stop(); ondone?.(); } }, 100);
  return { left, stop };
}

// Players sorted with shared places for ties.
export function ranked(players) {
  const a = [...players].sort((x, y) => y.score - x.score); let r = 0;
  return a.map((p, i) => { if (!i || p.score !== a[i - 1].score) r = i + 1; return { ...p, rank: r }; });
}
export function podium(root, s, players, { again, unit = '', title, note } = {}) {
  const list = ranked(players), top = list.slice(0, 3), winners = list.filter((p) => p.rank === 1);
  const heading = title || (winners.length > 1 ? "It's a tie!" : `${list[0].name} wins!`);
  const order = top.length === 3 ? [1, 0, 2] : top.length === 2 ? [1, 0] : [0];
  const cols = order.map((i) => { const p = top[i]; return h('div', { class: `pod r${p.rank}`, style: { '--c': COLORS[p.color] } }, h('span', { class: 'pic', html: meeple({ ...p, mood: p.rank === 1 ? 'joy' : 'happy' }) }), h('b', {}, p.name), h('div', { class: 'block' }, h('strong', {}, String(p.rank)), h('span', {}, h('i', { class: 'num' }, '0'), unit))); });
  const actions = h('div', { class: 'row' }, again && btn('Play again', again, 'main big'), h('a', { class: 'btn big', href: '#' }, 'Pick another game'));
  const el = h('section', { class: 'podium still' }, h('h1', {}, heading), note && h('p', { class: 'lead' }, note), h('div', { class: 'pods' }, cols),
    list.length > 3 && h('ol', { class: 'rest' }, list.slice(3).map((p) => h('li', {}, h('span', {}, String(p.rank)), h('span', { class: 'pic', html: meeple(p) }), h('b', {}, p.name), h('span', {}, p.score.toLocaleString('en') + unit)))), actions);
  show(root, el); sfx.drum();
  cols.forEach((c, k) => { const place = order[k]; const delay = (top.length - 1 - place) * 450 + 200;
    anim(c.querySelector('.block'), [{ transform: 'scaleY(0)' }, { transform: 'scaleY(1)' }], { duration: 520, delay, easing: 'cubic-bezier(.2,1.3,.4,1)', fill: 'backwards' });
    anim(c.querySelector('.pic'), [{ transform: 'translateY(-240px)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 600, delay: delay + 200, easing: 'cubic-bezier(.3,1.5,.6,1)', fill: 'backwards' });
    s.later(() => { sfx.pop(); countUp(s, c.querySelector('.num'), top[place].score); }, delay + 200); });
  s.later(() => { sfx.win(); confetti(s, 3); }, top.length * 450 + 300);
  return el;
}

// "Pass the device to…" screen, so secrets stay secret.
export function handover(root, p, title, text, go, label = "I'm ready") {
  show(root, h('section', { class: 'hand' }, h('div', { class: 'hand-pic', html: meeple({ ...p, mood: 'joy' }) }), h('h1', {}, title), h('p', { class: 'lead' }, text), btn(label, go, 'main big')));
  sfx.whoosh();
}
// End of a word turn: tap a word to correct it, then bank the score.
export function recap(root, { team, log, last, done }) {
  const n = h('b', {}, ''), count = () => { n.textContent = log.filter((x) => x.ok).length; }; count();
  const list = h('div', { class: 'recap' }, log.map((x) => { const b = h('button', { type: 'button', 'aria-pressed': String(x.ok), onclick: () => { x.ok = !x.ok; b.setAttribute('aria-pressed', String(x.ok)); b.firstChild.innerHTML = icon(x.ok ? 'check' : 'x'); sfx.tap(); count(); } }, h('span', { html: icon(x.ok ? 'check' : 'x') }), x.word); return b; }));
  show(root, h('section', { class: 'hand' }, h('h1', {}, 'Time!'), h('p', { class: 'lead' }, `${team.name} scored `, n, log.length ? '. Tap a word to correct it.' : '.'), log.length > 0 && list, btn(last ? 'See the winner' : 'Next team', () => { team.score += log.filter((x) => x.ok).length; done(); }, 'main big')));
}
export { shake, stagger, pop, enter };
