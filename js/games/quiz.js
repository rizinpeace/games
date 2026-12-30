import { h, shuffle, store, clamp, plural } from '../lib/core.js';
import { COLORS, meeple, icon } from '../lib/art.js';
import { sfx, music } from '../lib/sound.js';
import { setup, show, btn, segmented, avatarPicker, scorebar, podium, dialog, countdown, timerRing, runTimer, ranked } from '../lib/ui.js';
import { anim, burstAt, confetti, countUp, enter, floater, pop, shake, stagger } from '../lib/fx.js';
import { QUIZZES } from '../data/quizzes.js';
import { hostRoom, joinRoom, online } from '../lib/room.js';
import { qrcode } from '../../vendor/qrcode.js';

const SHAPES = ['star', 'heart', 'moon', 'bolt'], READ = 3.5;
const custom = () => { const c = store.get('quizzes', []); return Array.isArray(c) ? c : []; };
const allQuizzes = () => [...custom(), ...QUIZZES];

// Fast answers earn up to 1000, slow ones 500, plus up to 500 for a streak.
export const points = (ms, limit, streak) => Math.round(1000 * (1 - ms / limit / 2)) + Math.min(streak - 1, 5) * 100;
function deck(quiz, count) {
  return shuffle(quiz.q).slice(0, count || undefined).map(([text, ...opts]) => { const tf = opts.length === 2 && /^(true|false)$/i.test(opts[0]); const o = tf ? ['True', 'False'] : shuffle(opts); return { text, opts: o, right: o.indexOf(tf ? opts[0][0].toUpperCase() + opts[0].slice(1).toLowerCase() : opts[0]) }; });
}
const answers = (opts, onpick) => h('div', { class: `answers a${opts.length}` }, opts.map((o, i) => h(onpick ? 'button' : 'div', { type: onpick && 'button', class: `an an${i}`, onclick: onpick && (() => onpick(i)) }, h('span', { html: icon(SHAPES[i]) }), h('b', {}, o))));

export default function quiz(ctx) {
  const { root, s, game, arg } = ctx;
  if (arg) return player(ctx, arg);
  music(false);
  show(root, h('section', { class: 'setup still' }, h('div', { class: 'setup-art', html: game.cover() }), h('div', { class: 'panel' }, h('h1', {}, game.title), h('p', { class: 'lead' }, game.blurb),
    btn('Host on this screen', () => choose(ctx, 'host'), 'main big'), btn('Join with a code', () => askCode(), 'big'), btn('Play on one device', () => choose(ctx, 'couch'), 'big'), btn('Make your own quiz', () => editor(ctx), 'ghost'),
    !online && h('p', { class: 'note' }, 'Phones can join once Supabase is connected. Until then, a hosted room only reaches other tabs in this browser. Playing on one device works now.'))));
  enter(root.querySelector('.panel'), 60);
}

function askCode() {
  const input = h('input', { class: 'txt code', id: 'room-code', maxLength: 4, placeholder: 'CODE', autocomplete: 'off', autocapitalize: 'characters', spellcheck: false, 'aria-label': 'Room code' });
  dialog('Enter the room code', h('form', { class: 'solve', onsubmit: (e) => { e.preventDefault(); const c = input.value.toUpperCase(); if (/^[A-Z]{4}$/.test(c)) location.hash = 'join-' + c; else { sfx.bad(); shake(input, 6); } } }, input, h('button', { class: 'btn main big' }, 'Join')), h('p', {}, 'It is on the big screen.')); input.focus();
}

function choose(ctx, mode) {
  const { root } = ctx, opt = { count: 10, secs: 20, id: 'mix', ...store.get('quiz.opt', {}) }, list = allQuizzes(); if (!list.some((q) => q.id === opt.id)) opt.id = 'mix';
  const save = () => store.set('quiz.opt', opt);
  const tiles = h('div', { class: 'packs', role: 'group', 'aria-label': 'Quiz' }, list.map((q, i) => h('button', { type: 'button', class: 'pack', 'aria-pressed': String(q.id === opt.id), style: { '--c': COLORS[(i * 3 + 7) % 8] }, onclick: (e) => { opt.id = q.id; save(); sfx.tap(); [...tiles.children].forEach((b) => b.setAttribute('aria-pressed', String(b === e.currentTarget))); } }, h('b', {}, q.name), h('span', {}, plural(q.q.length, 'question')))));
  show(root, h('section', { class: 'pickq' }, h('h1', {}, 'Choose a quiz'), tiles, h('div', { class: 'panel slim' }, segmented('Questions', [[5, '5'], [10, '10'], [0, 'All']], opt.count, (v) => { opt.count = v; save(); }), segmented('Time to answer', [[10, '10 s'], [20, '20 s'], [30, '30 s']], opt.secs, (v) => { opt.secs = v; save(); }),
    btn(mode === 'host' ? 'Open the room' : 'Next', () => { const q = list.find((x) => x.id === opt.id); mode === 'host' ? host(ctx, q, opt) : couch(ctx, q, opt); }, 'main big'))));
  stagger(tiles.children, 45);
}

/* ---------- One device: players take turns ---------- */
function couch({ root, s, game }, quizData, { count, secs }) {
  setup(root, { game: { ...game, blurb: `${quizData.name}. Take turns, one question each.` }, min: 1, max: 6, async onstart(players) {
    const qs = deck(quizData, count), bar = scorebar(players); while (qs.length % players.length && qs.length > players.length) qs.pop();
    await countdown(s);
    for (const [n, q] of qs.entries()) {
      const p = players[n % players.length], ring = timerRing(secs); let settle; const chosen = new Promise((r) => { settle = r; });
      const grid = answers(q.opts, (i) => settle(i)); bar.turn(p.i);
      show(root, h('section', { class: 'qz' }, bar.el, h('p', { class: 'qz-n' }, `Question ${n + 1} of ${qs.length}${players.length > 1 ? `, for ${p.name}` : ''}`), h('div', { class: 'qz-q' }, h('h1', {}, q.text), ring.el), grid)); stagger(grid.children, 60);
      const t = runTimer(s, secs, ring, () => settle(-1)), pickd = await chosen, ms = (secs - t.left()) * 1000; t.stop();
      const ok = pickd === q.right; p.streak = ok ? (p.streak || 0) + 1 : 0; reveal(grid, q.right, pickd);
      if (ok) { const g = points(ms, secs * 1000, p.streak); p.score += g; p.right = (p.right || 0) + 1; bar.set(p.i, p.score); sfx.good(p.streak); burstAt(grid.children[pickd], { n: 40 }); floater(grid.children[pickd], '+' + g); } else { sfx.bad(); shake(grid); }
      await s.wait(ok ? 1500 : 2300);
    }
    podium(root, s, players, { again: () => quiz({ root, s, game }), unit: ' pts', title: players.length === 1 ? `${players[0].right || 0} out of ${qs.length}!` : undefined });
  } });
}
function reveal(grid, right, mine) { [...grid.children].forEach((b, i) => { if (b.tagName === 'BUTTON') b.disabled = true; b.classList.add(i === right ? 'right' : 'dim'); if (i === mine && i !== right) b.classList.add('mine'); }); }

/* ---------- Big screen ---------- */
async function host({ root, s, game }, quizData, { count, secs }) {
  const L = 'BCDFGHJKMNPQRSTVWXZ', rnd = crypto.getRandomValues(new Uint32Array(4)), code = [...rnd].map((x) => L[x % L.length]).join('');
  const qs = deck(quizData, count), P = new Map(), epoch = Date.now(); let n = 0, qi = -1, q, phase = 'lobby', opened = 0, room, res = null, t = s.child(), paint = () => {}, connected = false, pubT = null;
  const list = () => [...P.values()];
  const snap = () => ({ v: 1, epoch, n: ++n, phase, name: quizData.name, qi, qn: qs.length, ids: [...P.keys()], q: phase === 'lobby' || phase === 'final' ? null : q.text, opts: phase === 'answer' || phase === 'reveal' ? q.opts : null, limit: secs * 1000, elapsed: phase === 'answer' ? Math.round(performance.now() - opened) : 0, right: phase === 'reveal' ? q.right : null, res, got: phase === 'answer' ? list().filter((p) => p.ans).map((p) => p.id) : null });
  const publish = () => { clearTimeout(pubT); pubT = null; room?.publish(snap()); };
  const soon = () => { pubT ??= setTimeout(publish, 250); }; s.add(() => clearTimeout(pubT));

  function onmessage(m) {
    if (!m || typeof m !== 'object' || typeof m.id !== 'string' || !/^[a-z0-9]{8}$/.test(m.id)) return;
    let p = P.get(m.id);
    if (m.t === 'hello') {
      if (!p) { if (P.size >= 50 || phase === 'final' || !m.join) return soon(); p = { id: m.id, score: 0, streak: 0, right: 0, seen: true }; P.set(m.id, p); sfx.join(); }
      if (phase === 'lobby') { let name = String(m.name || 'Player').replace(/\s+/g, ' ').trim().slice(0, 14) || 'Player'; const base = name; for (let i = 2; list().some((x) => x !== p && x.name === name); i++) name = `${base.slice(0, 11)} ${i}`; p.name = name; p.color = m.color & 7; p.hat = m.hat & 7; } else p.name ||= String(m.name || 'Player').slice(0, 14);
      p.color ??= m.color & 7; p.hat ??= m.hat & 7; p.here = true; paint(); soon();
    } else if (m.t === 'bye' && p) { p.here = false; if (phase === 'lobby') P.delete(m.id); paint(); }
    else if (m.t === 'answer' && p && phase === 'answer' && m.q === qi && !p.ans && Number.isInteger(m.c) && m.c >= 0 && m.c < q.opts.length) {
      const real = performance.now() - opened; p.here = true; p.ans = { c: m.c, ms: clamp(Number(m.ms) || 0, Math.max(0, real - 4000), Math.min(real, secs * 1000)) }; sfx.pop(); paint();
    }
  }
  s.on(window, 'beforeunload', (e) => { if (phase !== 'final' && phase !== 'closed' && P.size) e.preventDefault(); });
  const leave = () => { if (!room) return; phase = 'closed'; q ||= { text: '', opts: [] }; publish(); const r = room; room = null; setTimeout(() => r.close(), 400); };
  s.add(leave);

  // Lobby
  const url = location.href.split('#')[0] + '#join-' + code, qr = qrcode(0, 'M'); qr.addData(url); qr.make();
  const people = h('div', { class: 'people' }), status = h('p', { class: 'conn', role: 'status' }, 'Opening the room…'), startB = btn('Start the quiz', begin, 'main big', { disabled: true }), num = h('b', {}, '0');
  show(root, h('section', { class: 'lobby still' }, h('div', { class: 'ticket' }, h('div', { class: 'qr', html: qr.createSvgTag({ scalable: true, margin: 1 }) }), h('div', {}, h('p', {}, `Scan the code, or go to ${location.host} and type`), h('strong', { class: 'room-code', 'aria-label': code.split('').join(' ') }, [...code].map((c) => h('span', {}, c))), h('p', {}, quizData.name))), h('div', { class: 'lobby-row' }, h('h2', {}, 'In the room: ', num), startB), people, status));
  stagger(root.querySelectorAll('.room-code span'), 90, -40);
  const drawn = new Map();
  paint = () => {
    for (const [id, el] of drawn) if (!P.has(id)) { el.remove(); drawn.delete(id); }
    for (const p of P.values()) if (!drawn.has(p.id)) { const el = h('button', { type: 'button', class: 'person', title: 'Remove from the room', onclick: () => { P.delete(p.id); paint(); publish(); } }, h('span', { class: 'pic', html: meeple({ ...p, mood: 'joy' }) }), h('b', {}, p.name)); drawn.set(p.id, el); people.append(el); anim(el, [{ transform: 'translateY(-300px)' }, { transform: 'none', offset: 0.6 }, { transform: 'scaleY(.8) scaleX(1.1)', offset: 0.72 }, { transform: 'none' }], { duration: 620, easing: 'ease-in' }); } else drawn.get(p.id).lastChild.textContent = p.name;
    num.textContent = P.size; startB.disabled = !P.size || !connected;
    status.textContent = !connected ? 'Connecting…' : P.size ? 'Tap a player to remove them.' : 'Waiting for the first player…';
  };
  music(true);
  try { room = await hostRoom(code, { onmessage, onstatus(ok) { connected = ok; if (phase === 'lobby') paint(); else root.classList.toggle('offline', !ok); } }); } catch { status.textContent = 'The room could not open. Check your internet connection and try again.'; return; }
  if (s.dead) return room.close(); publish(); paint();
  s.later(() => { if (!connected && phase === 'lobby') status.textContent = 'Still connecting. If this lasts, check that the Supabase project is running: free projects pause after about a week without use.'; }, 9000);

  async function begin() { if (phase !== 'lobby') return; music(false); await countdown(s); ask(); }
  function fresh(ph) { t.dispose(); t = s.child(); phase = ph; }
  const live = () => list().filter((p) => p.here !== false);

  async function ask() {
    qi++; q = qs[qi]; res = null; list().forEach((p) => { p.ans = null; }); fresh('read'); publish(); paint = () => {};
    const bar = h('i', { class: 'readbar' }); show(root, h('section', { class: 'qz read' }, h('p', { class: 'qz-n' }, `Question ${qi + 1} of ${qs.length}`), h('h1', {}, q.text), h('div', { class: 'readwrap' }, bar))); sfx.whoosh();
    bar.animate([{ transform: 'scaleX(0)' }, { transform: 'scaleX(1)' }], { duration: READ * 1000, fill: 'forwards' }); await t.wait(READ * 1000); open();
  }
  function open() {
    fresh('answer'); opened = performance.now(); publish(); music(true);
    const ring = timerRing(secs), grid = answers(q.opts), n1 = h('b', {}, '0'), heads = h('div', { class: 'heads' });
    show(root, h('section', { class: 'qz' }, h('p', { class: 'qz-n' }, `Question ${qi + 1} of ${qs.length}`), h('div', { class: 'qz-q' }, h('h1', {}, q.text), ring.el), h('div', { class: 'qz-mid' }, h('p', {}, n1, ' answered'), heads, btn('Skip the wait', close, 'ghost')), grid)); stagger(grid.children, 80);
    runTimer(t, secs, ring, close); const shown = new Set();
    paint = () => { const a = list().filter((p) => p.ans); n1.textContent = `${a.length} of ${live().length}`; for (const p of a) if (!shown.has(p.id)) { shown.add(p.id); const e = h('span', { class: 'pic', html: meeple(p) }); heads.append(e); pop(e, 1.5); } if (a.length && live().every((p) => p.ans)) t.later(close, 500); }; paint();
  }
  function close() {
    if (phase !== 'answer') return; const before = new Map(ranked(list()).map((p) => [p.id, p.rank]));
    const gains = new Map(); for (const p of P.values()) { const ok = p.ans?.c === q.right; p.streak = ok ? p.streak + 1 : 0; const g = ok ? points(p.ans.ms, secs * 1000, p.streak) : 0; p.score += g; if (ok) p.right++; gains.set(p.id, g); }
    const r = ranked(list()); res = Object.fromEntries(r.map((p) => [p.id, [p.ans ? p.ans.c : -1, gains.get(p.id), p.score, p.rank, p.streak]]));
    fresh('reveal'); publish(); music(false); sfx.gong(); paint = () => {};
    const votes = q.opts.map((_, i) => list().filter((p) => p.ans?.c === i).length), top = Math.max(1, ...votes), grid = answers(q.opts); reveal(grid, q.right);
    show(root, h('section', { class: 'qz still' }, h('p', { class: 'qz-n' }, `Question ${qi + 1} of ${qs.length}`), h('div', { class: 'qz-q' }, h('h1', {}, q.text), btn('Scores', () => board(before), 'main')), h('div', { class: 'votes' }, votes.map((v, i) => h('div', { class: i === q.right ? 'right' : '' }, h('b', {}, String(v)), h('i', { class: `an${i}`, style: { height: `${12 + (v / top) * 88}%` } })))), grid));
    root.querySelectorAll('.votes i').forEach((e, i) => anim(e, [{ transform: 'scaleY(0)' }, { transform: 'none' }], { duration: 500, delay: i * 90, easing: 'cubic-bezier(.2,1.4,.4,1)', fill: 'backwards' })); s.later(() => { if (votes[q.right]) sfx.good(2); }, 500);
    t.later(() => board(before), 8000);
  }
  function board(before) {
    if (phase !== 'reveal') return; if (qi + 1 >= qs.length) return final(); fresh('board'); publish();
    const last = res, r = ranked(list()).slice(0, 6), rows = h('ol', { class: 'board' }, r.map((p) => { const v = h('span', { class: 'n' }), up = before.get(p.id) - p.rank; t.later(() => countUp(t, v, p.score, 800, p.score - (last[p.id]?.[1] || 0)), 200); return h('li', { style: { '--c': COLORS[p.color], '--w': `${30 + (r[0].score ? p.score / r[0].score : 0) * 70}%` } }, h('span', { class: 'pic', html: meeple(p) }), h('b', {}, p.name), up > 0 && h('em', {}, `up ${up}`), p.streak > 2 && h('em', { class: 'hot' }, `${p.streak} in a row`), v); }));
    show(root, h('section', { class: 'qz still' }, h('div', { class: 'qz-q' }, h('h1', {}, 'Scores'), btn('Next question', ask, 'main big')), rows)); stagger(rows.children, 90); t.later(ask, 9000);
  }
  function final() {
    fresh('final'); publish(); paint = () => {}; music(false);
    podium(root, s, list(), { unit: ' pts', again: () => { leave(); quiz({ root, s, game }); } });
  }
}

/* ---------- Phone ---------- */
async function player({ root, s, game }, code) {
  const me = { name: '', color: Math.floor(Math.random() * 8), hat: 1 + Math.floor(Math.random() * 7), ...store.get('me', {}) }; me.color &= 7; me.hat &= 7;
  let id; try { id = sessionStorage.getItem('gn.id.' + code); } catch { /* private mode */ }
  const known = Boolean(id); id ||= [...crypto.getRandomValues(new Uint8Array(8))].map((x) => 'abcdefghijklmnopqrstuvwxyz012345'[x % 32]).join('');
  let room, st = null, joined = false, view = '', mine = -1, t0 = 0, wanted = false, up = false;
  const remember = () => { try { sessionStorage.setItem('gn.id.' + code, id); } catch { /* private mode */ } store.set('me', me); };
  const hello = () => room?.send({ t: 'hello', id, join: wanted, name: me.name, color: me.color, hat: me.hat });
  const chip = () => h('div', { class: 'me' }, h('span', { class: 'pic', html: meeple(me) }), h('b', {}, me.name), h('span', {}, `Room ${code}`));
  const screen = (key, ...kids) => { if (view === key) return; view = key; show(root, h('section', { class: 'phone still' }, ...kids)); };

  function form(note) {
    const input = h('input', { class: 'txt', id: 'my-name', maxLength: 14, placeholder: 'Your name', autocomplete: 'nickname', value: me.name, 'aria-label': 'Your name' });
    screen('form', h('form', { class: 'panel', onsubmit: async (e) => { e.preventDefault(); me.name = input.value.trim(); if (!me.name) { sfx.bad(); shake(input, 6); return input.focus(); } wanted = true; remember(); sfx.go(); wait('Joining…', `Room ${code}`); if (!(await room.send({ t: 'hello', id, join: true, name: me.name, color: me.color, hat: me.hat }))) lost(); else s.later(() => { if (!joined) lost(); }, 6000); } }, h('h1', {}, `Room ${code}`), note && h('p', { class: 'note' }, note), avatarPicker(me), input, h('button', { class: 'btn main big' }, 'Join the quiz')));
  }
  const wait = (title, text, mood = 'joy') => screen('w' + title + text, h('div', { class: 'hand-pic', html: meeple({ ...me, mood }) }), h('h1', {}, title), h('p', { class: 'lead' }, text));
  function lost() { if (joined) return; wanted = false; view = ''; screen('lost', h('h1', {}, 'No room found'), h('p', { class: 'lead' }, `Nobody is hosting room ${code} right now. Check the code on the big screen.`), btn('Try again', () => { view = ''; form(); }, 'main big'), h('a', { class: 'btn big', href: '#' }, 'Back to the games')); }

  function onstate(x) {
    if (!x || x.v !== 1 || typeof x.phase !== 'string' || !Array.isArray(x.ids)) return; if (st && x.epoch === st.epoch && x.n <= st.n) return;
    const prev = st; st = x; if (x.phase === 'closed') { joined = false; wanted = false; return screen('closed', h('h1', {}, 'The host closed the room'), h('a', { class: 'btn main big', href: '#' }, 'Back to the games')); }
    const inside = x.ids.includes(id);
    if (!inside) { if (joined) { joined = false; wanted = false; id = [...id].reverse().join(''); screen('out', h('h1', {}, 'You left the room'), h('p', { class: 'lead' }, 'The host removed you, or the game restarted.'), btn('Join again', () => { view = ''; form(); }, 'main big')); } return; }
    joined = true; wanted = true; if (!prev || prev.qi !== x.qi) mine = -1; const r = x.res?.[id];
    if (x.phase === 'lobby') wait(`You're in, ${me.name}!`, 'Look for yourself on the big screen. The quiz starts soon.');
    else if (x.phase === 'read') { sfx.count(); screen('read' + x.qi, h('p', { class: 'qz-n' }, `Question ${x.qi + 1} of ${x.qn}`), h('h1', {}, x.q), h('p', { class: 'lead' }, 'Get ready…')); }
    else if (x.phase === 'answer') {
      if (x.got?.includes(id)) { if (view === 'ans' + x.qi) return; return wait('Locked in!', 'Eyes on the big screen.'); }
      if (view === 'ans' + x.qi || view.startsWith('wLocked')) return; t0 = performance.now() - x.elapsed;
      const grid = answers(x.opts, async (c) => { if (mine >= 0) return; mine = c; const ms = Math.round(performance.now() - t0), qi = x.qi; [...grid.children].forEach((b, i) => { b.disabled = true; b.classList.add(i === c ? 'picked' : 'dim'); }); sfx.pop(); navigator.vibrate?.(30); burstAt(grid.children[c], { n: 16 });
        const ok = await room.send({ t: 'answer', id, q: qi, c, ms }); if (st.qi !== qi || st.phase !== 'answer') return; if (ok) wait('Locked in!', 'Eyes on the big screen.'); else { mine = -1; [...grid.children].forEach((b) => { b.disabled = false; b.classList.remove('picked', 'dim'); }); tell.textContent = 'That did not send. Tap again.'; } });
      const tell = h('p', { class: 'qz-t' }, x.q); screen('ans' + x.qi, tell, grid); stagger(grid.children, 50); sfx.ding();
    } else if (x.phase === 'reveal' && r) {
      const [c, gain, score, rank, streak] = r, ok = c === x.right; screen('rev' + x.qi, h('div', { class: 'hand-pic', html: meeple({ ...me, mood: ok ? 'joy' : c < 0 ? 'wow' : 'sad' }) }), h('h1', {}, ok ? 'Correct!' : c < 0 ? 'Out of time' : 'Not this time'), ok ? h('strong', { class: 'gain' }, `+${gain}`) : h('p', { class: 'lead' }, `It was ${x.opts[x.right]}.`), streak > 1 && h('p', { class: 'lead' }, `${streak} in a row!`), h('p', { class: 'lead' }, `${score.toLocaleString('en')} points, place ${rank} of ${x.ids.length}`));
      root.firstChild.classList.add(ok ? 'ok' : 'no'); if (ok) { sfx.good(streak); confetti(s, 0.4); } else { sfx.bad(); shake(root.querySelector('.hand-pic')); }
    } else if (x.phase === 'board' && r) wait(r[3] === 1 ? 'You lead!' : `Place ${r[3]}`, `${r[2].toLocaleString('en')} points. Next question coming up.`);
    else if (x.phase === 'final' && r) { view = ''; screen('final', h('div', { class: 'hand-pic', html: meeple({ ...me, hat: r[3] === 1 ? 2 : me.hat, mood: 'joy' }) }), h('h1', {}, r[3] === 1 ? 'You won!' : `You finished ${r[3]}${['th', 'st', 'nd', 'rd'][r[3] % 100 > 10 && r[3] % 100 < 14 ? 0 : r[3] % 10] || 'th'}`), h('strong', { class: 'gain' }, r[2].toLocaleString('en')), h('p', { class: 'lead' }, 'points'), h('a', { class: 'btn main big', href: '#' }, 'Back to the games')); if (r[3] <= 3) { sfx.win(); confetti(s, 2.5); } }
  }
  wait('Connecting…', `Room ${code}`);
  try { room = await joinRoom(code, { onstate, onstatus(ok) { root.classList.toggle('offline', up && !ok); if (ok) { if (up || known) hello(); up = true; } } }); } catch { return screen('err', h('h1', {}, "Can't connect"), h('p', { class: 'lead' }, 'Check your internet connection.'), btn('Try again', () => location.reload(), 'main big')); }
  if (s.dead) return room.close();
  s.add(() => { if (joined) room.send({ t: 'bye', id }); const r = room; setTimeout(() => r.close(), 600); });
  s.on(document, 'visibilitychange', () => { if (!document.hidden) hello(); });
  if (known && me.name) { wanted = true; hello(); s.later(() => { if (!joined) { wanted = false; form(); } }, 2500); } else form();
}

/* ---------- Your own quizzes ---------- */
function editor(ctx, id) {
  const { root } = ctx, mine = custom();
  if (!id) {
    return show(root, h('section', { class: 'pickq' }, h('h1', {}, 'Your quizzes'), h('p', { class: 'lead' }, 'Saved on this device. Use "Copy as text" to move one to another device.'), h('div', { class: 'packs' }, mine.map((q) => h('button', { type: 'button', class: 'pack', onclick: () => editor(ctx, q.id) }, h('b', {}, q.name), h('span', {}, plural(q.q.length, 'question'))))),
      h('div', { class: 'row' }, btn('New quiz', () => editor(ctx, 'new'), 'main big'), btn('Back', () => quiz(ctx), 'big'))));
  }
  const cur = mine.find((q) => q.id === id) || { id: 'c' + Date.now(), name: '', q: [] }; let draft = cur.q.map((x) => [...x]); if (!draft.length) draft.push(['', '', '', '', '']);
  const name = h('input', { class: 'txt', id: 'quiz-name', maxLength: 30, placeholder: 'Quiz name, like Family trivia', value: cur.name, 'aria-label': 'Quiz name' }), rows = h('div', { class: 'ed-rows' }), err = h('p', { class: 'note', role: 'alert', hidden: true });
  const draw = () => rows.replaceChildren(...draft.map((q, i) => { while (q.length < 5) q.push(''); return h('fieldset', { class: 'panel ed' }, h('div', { class: 'ed-h' }, h('b', {}, `Question ${i + 1}`), h('button', { type: 'button', class: 'round', 'aria-label': `Delete question ${i + 1}`, html: icon('bin'), onclick: () => { draft.splice(i, 1); if (!draft.length) draft.push(['', '', '', '', '']); draw(); } })), ['Question', 'Correct answer', 'Wrong answer', 'Wrong answer (optional)', 'Wrong answer (optional)'].map((lab, k) => h('label', { class: k === 1 ? 'good' : '' }, h('span', {}, lab), h('input', { class: 'txt', id: `q${i}-${k}`, maxLength: k ? 60 : 160, value: q[k], oninput: (e) => { q[k] = e.target.value; } })))); }));
  const clean = () => draft.map((q) => q.map((x) => x.trim()).filter((x, k) => k < 3 || x)).filter((q) => q.some(Boolean));
  const fail = (m) => { err.textContent = m; err.hidden = false; sfx.bad(); shake(err); err.scrollIntoView({ block: 'center' }); };
  const asText = (list) => list.map((q) => q.join(' | ')).join('\n');
  function save() {
    const q = clean(); if (!name.value.trim()) return fail('Give the quiz a name.'); if (!q.length) return fail('Add at least one question.');
    const bad = q.findIndex((x) => !x[0] || !x[1] || !x[2]); if (bad >= 0) return fail(`Question ${bad + 1} needs a question, a correct answer and at least one wrong answer.`);
    const dup = q.findIndex((x) => new Set(x.slice(1).map((y) => y.toLowerCase())).size < x.length - 1); if (dup >= 0) return fail(`Question ${dup + 1} has the same answer twice.`);
    const all = custom(), v = { id: cur.id, name: name.value.trim(), q }, k = all.findIndex((x) => x.id === cur.id); k >= 0 ? (all[k] = v) : all.push(v); store.set('quizzes', all); store.set('quiz.opt', { ...store.get('quiz.opt', {}), id: v.id }); sfx.win(); editor(ctx);
  }
  function paste() {
    const area = h('textarea', { class: 'txt', id: 'paste-list', rows: 8, 'aria-label': 'Questions, one per line', placeholder: 'What is the capital of Japan? | Tokyo | Kyoto | Osaka | Seoul' });
    const d = dialog('Paste questions', h('p', {}, 'One question per line, separated with | signs. Put the correct answer first.'), area, btn('Add them', () => { const add = area.value.split('\n').map((l) => l.split('|').map((x, k) => x.trim().slice(0, k ? 60 : 160)).slice(0, 5)).filter((l) => l.length >= 3 && l[0]); if (!add.length) { sfx.bad(); return shake(area, 6); } draft = [...draft.filter((q) => q.some((x) => x.trim())), ...add]; draw(); d.close(); }, 'main big'));
  }
  function copy() { const text = asText(clean()), area = h('textarea', { class: 'txt', id: 'copy-list', rows: 8, readOnly: true, 'aria-label': 'Quiz as text' }); area.value = text; const b = btn('Copy', async () => { try { await navigator.clipboard.writeText(text); } catch { area.select(); document.execCommand('copy'); } b.textContent = 'Copied'; }, 'main big'); dialog('Copy as text', h('p', {}, 'Paste this into "Paste questions" on the other device.'), area, b); }
  function remove() { const d = dialog(`Delete ${cur.name}?`, h('p', {}, 'This cannot be undone.'), h('div', { class: 'row' }, btn('Keep it', () => d.close()), btn('Delete', () => { store.set('quizzes', custom().filter((x) => x.id !== cur.id)); d.close(); editor(ctx); }, 'main'))); }
  draw(); show(root, h('section', { class: 'pickq' }, h('h1', {}, id === 'new' ? 'New quiz' : 'Edit quiz'), name, h('div', { class: 'row' }, btn('Paste questions', paste), btn('Copy as text', copy), id !== 'new' && btn('Delete quiz', remove)), rows, h('div', { class: 'row' }, btn('Add a question', () => { draft.push(['', '', '', '', '']); draw(); rows.lastChild.querySelector('input').focus(); }, 'big')), err, h('div', { class: 'row' }, btn('Save quiz', save, 'main big'), btn('Cancel', () => editor(ctx), 'big'))));
}
