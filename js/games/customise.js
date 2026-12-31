// The Customise page: edit every list of questions and words the games use.
import { h, plural } from '../lib/core.js';
import { icon } from '../lib/art.js';
import { sfx } from '../lib/sound.js';
import { show, btn, dialog } from '../lib/ui.js';
import { shake, stagger, pop, confetti } from '../lib/fx.js';
import { GAMES } from '../games.js';
import * as C from '../lib/content.js';

const drafts = new Map(); // key -> { data, from }, kept while the page is open so nothing is lost by looking around
let passcode = '';
const total = (key, d) => (key === 'quiz' ? d.reduce((n, z) => n + z.q.length, 0) : d.reduce((n, g) => n + g[1].length, 0));
const game = (key) => GAMES.find((g) => g.id === key);

export default async function customise(ctx) {
  const { root, s, arg } = ctx; await C.ready(); if (s.dead) return;
  s.on(window, 'beforeunload', (e) => { if (drafts.size) e.preventDefault(); });
  if (arg === 'quiz') return quizzes(ctx); if (C.SPEC[arg]) return lists(ctx, arg); home(ctx);
}

function home({ root }) {
  const tiles = h('div', { class: 'cu-tiles' }, Object.keys(C.SPEC).map((key) => { const d = drafts.get(key)?.data || C.get(key), from = C.source(key); return h('a', { class: 'cu-tile', href: '#customise-' + key }, h('span', { class: 'cu-pic', html: game(key).cover() }), h('span', {}, h('b', {}, game(key).title), h('span', {}, plural(total(key, d), C.SPEC[key].unit)), h('em', {}, drafts.has(key) ? 'Not saved yet' : from === 'builtin' ? 'Original' : 'Customised'))); }));
  show(root, h('section', { class: 'cu' }, h('h1', {}, 'Make the games your own'), h('p', { class: 'lead' }, 'Add, change or remove the questions and words. Pick a game to start.'), tiles, h('p', { class: 'cu-where' }, { shared: 'Changes are shared: everyone who opens the site gets them.', local: 'Changes are saved on this device only.', offline: 'You seem to be offline. You can look around, but saving needs a connection.' }[C.mode()]))); stagger(tiles.children, 50);
}

function draftOf(key) { return drafts.get(key)?.data || C.get(key); }
function touch(key, data) { if (!drafts.has(key)) drafts.set(key, { data, from: C.seen(key) }); }

/* ---------- Saving, shared by both editors ---------- */
function saveBar(key, { check, redraw, blur }) {
  const note = h('span', {}), saveB = btn('Save', () => { blur?.(); save(false); }, 'main'), undoB = btn('Undo changes', () => confirm('Undo your changes?', 'Everything since your last save is lost.', 'Undo changes', () => { drafts.delete(key); redraw(); }), '');
  const bar = h('div', { class: 'cu-bar' }, note, undoB, saveB);
  bar.update = (msg) => { const dirty = drafts.has(key); note.textContent = msg || (dirty ? 'Changes not saved yet' : 'All saved'); saveB.disabled = undoB.disabled = !dirty; bar.classList.toggle('dirty', dirty); };
  async function save(force) {
    const d = drafts.get(key); if (!d) return; const bad = check(d.data); if (bad) { sfx.bad(); shake(bar, 6); return dialog('Almost there', h('p', {}, bad)); }
    if (C.mode() !== 'local' && !passcode) return askPass(() => save(force)); saveB.disabled = undoB.disabled = true; note.textContent = 'Saving…';
    try { await C.save(key, d.data, { passcode, force, from: d.from }); drafts.delete(key); sfx.win(); redraw(); }
    catch (e) { bar.update('Not saved'); failed(e.message, () => save(true), () => save(force)); }
  }
  async function reset() {
    if (C.mode() !== 'local' && !passcode) return askPass(reset); try { await C.save(key, null, { passcode, force: true }); C.dropDeviceCopy(key); drafts.delete(key); sfx.whoosh(); redraw(); } catch (e) { failed(e.message, null, reset); }
  }
  async function failed(code, forceIt, retry) {
    sfx.bad();
    if (code === 'wrong_passcode') { passcode = ''; return askPass(retry, 'That passcode is not right. Try again.'); }
    if (code === 'conflict') { const d = dialog('Someone else changed this', h('p', {}, 'It was saved from another device while you were editing. Keep yours, or load theirs?'), h('div', { class: 'row' }, btn('Load theirs', async () => { d.close(); await C.load(); drafts.delete(key); redraw(); }), btn('Keep mine', () => { d.close(); forceIt(); }, 'main'))); return; }
    dialog('Not saved', h('p', {}, { offline: 'There is no connection right now. Your changes are still here, so try again in a moment.', storage: 'This browser would not store the changes. Private browsing can cause that.', too_large: 'This list is too big to share. Remove some entries and try again.' }[code] || 'Something went wrong. Your changes are still here, so try again.'));
  }
  bar.reset = () => confirm(`Bring back the original ${game(key).title} list?`, C.mode() === 'local' ? 'Your own version on this device is removed.' : 'The shared version is removed for everyone.', 'Bring it back', reset);
  bar.update(); return bar;
}
function askPass(then, msg) {
  const i = h('input', { class: 'txt', id: 'edit-passcode', type: 'password', autocomplete: 'current-password', 'aria-label': 'Passcode' });
  const d = dialog('Passcode', h('p', {}, msg || 'Changes are shared with everyone, so saving needs your family passcode.'), h('form', { class: 'solve', onsubmit: (e) => { e.preventDefault(); if (!i.value) return shake(i, 6); passcode = i.value; d.close(); then(); } }, i, h('button', { class: 'btn main big' }, 'Save'))); i.focus();
}
function confirm(title, text, ok, go) { const d = dialog(title, h('p', {}, text), h('div', { class: 'row' }, btn('Cancel', () => d.close()), btn(ok, () => { d.close(); go(); }, 'main'))); }
function deviceNote(key, redraw) {
  if (C.mode() !== 'shared' || C.source(key) !== 'shared' || !C.deviceCopy(key) || drafts.has(key)) return null;
  return h('p', { class: 'note cu-dev' }, 'This device also has its own older version, which is not in use. ', h('button', { type: 'button', class: 'link', onclick: () => { drafts.set(key, { data: C.deviceCopy(key), from: C.seen(key) }); C.dropDeviceCopy(key); redraw(); } }, 'Open it here'), ' or ', h('button', { type: 'button', class: 'link', onclick: () => { C.dropDeviceCopy(key); redraw(); } }, 'forget it'));
}
const top = (key, sub) => h('div', { class: 'cu-head' }, h('a', { class: 'btn', href: '#customise' }, 'All games'), h('div', {}, h('h1', {}, game(key).title), h('p', {}, sub)));
const copyBox = (text) => { const a = h('textarea', { class: 'txt', id: 'copy-list', rows: 9, readOnly: true, 'aria-label': 'List as text' }); a.value = text; const b = btn('Copy', async () => { try { await navigator.clipboard.writeText(text); } catch { a.select(); document.execCommand('copy'); } b.textContent = 'Copied'; }, 'main big'); dialog('Copy as text', a, b); };

/* ---------- Words, phrases, cards and topics ---------- */
function lists(ctx, key, at = 0) {
  const { root } = ctx, sp = C.SPEC[key], data = draftOf(key), redraw = () => lists(ctx, key, Math.min(at, draftOf(key).length - 1)), change = () => { touch(key, data); bar.update(); };
  const label = (g) => sp.labels?.[g[0]] || g[0], has = (t, not) => data[at][1].some((x) => x !== not && x.toLowerCase() === t.toLowerCase());
  const tabs = h('div', { class: 'cu-tabs', role: 'group', 'aria-label': 'Groups' }), rows = h('div', { class: 'cu-rows' }), count = h('span', {}), add = h('input', { class: 'txt', id: 'new-entry', maxLength: sp.max, placeholder: `New ${sp.unit}`, autocomplete: 'off', 'aria-label': `New ${sp.unit}` }), find = h('input', { class: 'txt', id: 'find-entry', type: 'search', placeholder: 'Find', autocomplete: 'off', 'aria-label': 'Find', oninput: () => drawRows() }), tip = h('p', { class: 'cu-tip', role: 'alert' });
  const check = (t, not) => (has(t, not) ? 'is already in this list' : C.problem(key, t));
  function drawTabs() { tabs.replaceChildren(...data.map((g, i) => h('button', { type: 'button', 'aria-pressed': String(i === at), onclick: () => { at = i; sfx.tap(); find.value = ''; tip.textContent = ''; drawTabs(); drawRows(); } }, `${label(g)} `, h('small', {}, String(g[1].length)))), ...(sp.fixed ? [] : [h('button', { type: 'button', class: 'plus', onclick: () => name() }, `+ New ${sp.group}`)])); tabs.hidden = data.length < 2 && sp.fixed; tools.hidden = sp.fixed; }
  function drawRows() {
    const items = data[at][1], f = C.fold(find.value.trim().toLowerCase()); count.textContent = `${plural(items.length, sp.unit)} in ${label(data[at])}`;
    rows.replaceChildren(...items.map((t, i) => [t, i]).filter(([t]) => !f || C.fold(t.toLowerCase()).includes(f)).map(([t]) => {
      let was = t; const input = h('input', { class: 'txt', value: t, maxLength: sp.max, 'aria-label': `Edit ${t}`, onkeydown: (e) => { if (e.key === 'Enter') input.blur(); }, onchange: () => { const v = input.value.replace(/\s+/g, ' ').trim(), k = items.indexOf(was), bad = v ? check(v, was) : ''; if (!v || bad) { if (bad) { tip.textContent = `"${v}" ${bad}.`; sfx.bad(); shake(input, 6); } input.value = was; return; } tip.textContent = ''; if (v !== was) { items[k] = was = v; change(); } input.value = v; } });
      const row = h('div', { class: 'cu-row' }, input, h('button', { type: 'button', class: 'round', 'aria-label': `Remove ${t}`, html: icon('bin'), onclick: () => { items.splice(items.indexOf(was), 1); sfx.flip(); row.remove(); change(); drawTabs(); count.textContent = `${plural(items.length, sp.unit)} in ${label(data[at])}`; } })); return row;
    }));
  }
  function addOne(t) { t = t.normalize('NFC').replace(/\s+/g, ' ').trim().slice(0, sp.max); if (!t) return 'empty'; const bad = check(t); if (bad) return bad; data[at][1].unshift(t); return ''; }
  function name(edit) {
    const i = h('input', { class: 'txt', id: 'group-name', maxLength: 30, value: edit ? data[at][0] : '', placeholder: `Name of the ${sp.group}`, autocomplete: 'off', 'aria-label': 'Name' }), msg = h('p', { class: 'cu-tip dark', role: 'alert' });
    const d = dialog(edit ? `Rename ${sp.group}` : `New ${sp.group}`, h('form', { class: 'solve', onsubmit: (e) => { e.preventDefault(); const v = i.value.replace(/\s+/g, ' ').trim(), low = v.toLowerCase(); if (!v) return shake(i, 6); if (sp.reserved?.includes(low) || data.some((g, k) => g[0].toLowerCase() === low && !(edit && k === at))) { msg.textContent = 'That name is already used.'; return shake(i, 6); } if (edit) data[at][0] = v; else { data.push([v, []]); at = data.length - 1; } change(); d.close(); drawTabs(); drawRows(); add.focus(); } }, i, msg, h('button', { class: 'btn main big' }, edit ? 'Rename' : 'Create'))); i.focus();
  }
  function paste() {
    const a = h('textarea', { class: 'txt', id: 'paste-list', rows: 9, 'aria-label': 'Entries, one per line', placeholder: 'One per line' });
    dialog(`Add many to ${label(data[at])}`, h('p', {}, `Type or paste one ${sp.unit} per line.`), a, btn('Add them', (e) => { const skip = []; let n = 0; for (const l of a.value.split('\n').reverse()) { const bad = addOne(l); if (!bad) n++; else if (bad !== 'empty') skip.unshift(`"${l.trim().slice(0, 40)}" ${bad}`); } if (n) change(); drawTabs(); drawRows(); e.target.closest('dialog').close(); tip.textContent = `Added ${n}.${skip.length ? ` Skipped ${skip.length}: ${skip.slice(0, 3).join('; ')}.` : ''}`; n ? sfx.win() : sfx.bad(); }, 'main big')); a.focus();
  }
  const tools = h('span', { class: 'cu-tools' }, btn('Rename', () => name(true)), btn('Delete', () => { if (data.length < 2) { tip.textContent = `Keep at least one ${sp.group}.`; return sfx.bad(); } confirm(`Delete ${data[at][0]}?`, `Its ${plural(data[at][1].length, sp.unit)} go too. You can still undo this until you save.`, 'Delete', () => { data.splice(at, 1); at = Math.max(0, at - 1); change(); drawTabs(); drawRows(); }); }));
  const form = h('form', { class: 'cu-add', onsubmit: (e) => { e.preventDefault(); const t = add.value.trim(), bad = addOne(t); if (bad) { if (bad !== 'empty') tip.textContent = `"${t}" ${bad}.`; sfx.bad(); return shake(add, 6); } tip.textContent = ''; add.value = ''; sfx.pop(); find.value = ''; change(); drawTabs(); drawRows(); pop(rows.firstChild, 1.04); add.focus(); } }, add, h('button', { class: 'btn main' }, 'Add'));
  const bar = saveBar(key, { redraw, blur: () => document.activeElement?.blur(), check: (d) => { const g = d.find((x) => x[1].length < sp.least); return g ? `${label(g)} needs at least ${plural(sp.least, sp.unit)}.` : ''; } });
  drawTabs(); drawRows();
  show(root, h('section', { class: 'cu' }, top(key, sp.unit === 'phrase' ? 'Words can be up to 12 letters long.' : `Tap a ${sp.unit} to change it.`), deviceNote(key, redraw), tabs, h('div', { class: 'cu-panel' }, form, tip, h('div', { class: 'cu-mid' }, count, tools, btn('Add many', paste), btn('Copy as text', () => copyBox(data[at][1].join('\n')))), find, rows), C.source(key) !== 'builtin' && h('p', { class: 'cu-where' }, h('button', { type: 'button', class: 'link', onclick: () => bar.reset() }, 'Bring back the original list')), bar));
}

/* ---------- Quizzes ---------- */
const blank = () => ['', '', '', '', ''];
function quizzes(ctx) {
  const { root } = ctx, data = draftOf('quiz'), redraw = () => quizzes(ctx), bar = saveBar('quiz', { redraw, check: (d) => (d.length ? '' : 'Keep at least one quiz.') });
  const packs = h('div', { class: 'packs' }, data.map((z) => h('button', { type: 'button', class: 'pack', onclick: () => { sfx.tap(); quizEdit(ctx, data, z); } }, h('b', {}, z.name), h('span', {}, plural(z.q.length, 'question')))), h('button', { type: 'button', class: 'pack new', onclick: () => { sfx.tap(); quizEdit(ctx, data, null); } }, h('b', {}, '+ New quiz'), h('span', {}, 'Write or paste questions')));
  show(root, h('section', { class: 'cu' }, top('quiz', 'Tap a quiz to change its questions.'), deviceNote('quiz', redraw), packs, C.source('quiz') !== 'builtin' && h('p', { class: 'cu-where' }, h('button', { type: 'button', class: 'link', onclick: () => bar.reset() }, 'Bring back the original quizzes')), bar)); stagger(packs.children, 40);
}
function quizEdit(ctx, data, z) {
  const { root } = ctx; let draft = z ? z.q.map((x) => [...x]) : [blank()];
  const name = h('input', { class: 'txt', id: 'quiz-name', maxLength: 30, placeholder: 'Quiz name, like Family trivia', value: z?.name || '', 'aria-label': 'Quiz name' }), rows = h('div', { class: 'ed-rows' }), err = h('p', { class: 'note', role: 'alert', hidden: true });
  const draw = () => rows.replaceChildren(...draft.map((q, i) => { while (q.length < 5) q.push(''); return h('fieldset', { class: 'panel ed' }, h('div', { class: 'ed-h' }, h('b', {}, `Question ${i + 1}`), h('button', { type: 'button', class: 'round', 'aria-label': `Delete question ${i + 1}`, html: icon('bin'), onclick: () => { draft.splice(i, 1); if (!draft.length) draft.push(blank()); sfx.flip(); draw(); } })), ['Question', 'Correct answer', 'Wrong answer', 'Wrong answer (optional)', 'Wrong answer (optional)'].map((lab, k) => h('label', { class: k === 1 ? 'good' : '' }, h('span', {}, lab), h('input', { class: 'txt', id: `q${i}-${k}`, maxLength: k ? 60 : 160, value: q[k], oninput: (e) => { q[k] = e.target.value; err.hidden = true; } })))); }));
  const filled = () => draft.map((q) => q.map((x) => x.replace(/\s+/g, ' ').trim()).filter((x, k) => k < 3 || x)).filter((q) => q.some(Boolean));
  const fail = (m) => { err.textContent = m; err.hidden = false; sfx.bad(); shake(err); err.scrollIntoView({ block: 'center' }); };
  function done() {
    const q = filled(); if (!name.value.trim()) return fail('Give the quiz a name.'); if (!q.length) return fail('Add at least one question.');
    const bad = q.findIndex((x) => !x[0] || !x[1] || !x[2]); if (bad >= 0) return fail(`Question ${bad + 1} needs a question, a correct answer and at least one wrong answer.`);
    const dup = q.findIndex((x) => new Set(x.slice(1).map((y) => y.toLowerCase())).size < x.length - 1); if (dup >= 0) return fail(`Question ${dup + 1} has the same answer twice.`);
    if (z) { z.name = name.value.trim(); z.q = q; } else data.unshift({ id: 'c' + Date.now().toString(36), name: name.value.trim(), q }); touch('quiz', data); sfx.pop(); quizzes(ctx); root.querySelector('.cu-bar .main')?.focus();
  }
  function paste() {
    const area = h('textarea', { class: 'txt', id: 'paste-list', rows: 9, 'aria-label': 'Questions, one per line', placeholder: 'What is the capital of Japan? | Tokyo | Kyoto | Osaka | Seoul' });
    const d = dialog('Paste questions', h('p', {}, 'One question per line, separated with | signs. Put the correct answer first.'), area, btn('Add them', () => { const add = area.value.split('\n').map((l) => l.split('|').map((x, k) => x.trim().slice(0, k ? 60 : 160)).slice(0, 5)).filter((l) => l.length >= 3 && l[0]); if (!add.length) { sfx.bad(); return shake(area, 6); } draft = [...draft.filter((q) => q.some((x) => x.trim())), ...add]; draw(); d.close(); }, 'main big')); area.focus();
  }
  draw(); show(root, h('section', { class: 'cu' }, h('h1', {}, z ? 'Edit quiz' : 'New quiz'), name, h('div', { class: 'row' }, btn('Paste questions', paste), btn('Copy as text', () => copyBox(filled().map((q) => q.join(' | ')).join('\n'))), z && btn('Delete quiz', () => { if (data.length < 2) return fail('Keep at least one quiz.'); confirm(`Delete ${z.name}?`, 'You can still undo this until you save.', 'Delete', () => { data.splice(data.indexOf(z), 1); touch('quiz', data); quizzes(ctx); }); })), rows, h('div', { class: 'row' }, btn('Add a question', () => { draft.push(blank()); draw(); rows.lastChild.querySelector('input').focus(); }, 'big')), err, h('div', { class: 'cu-bar dirty' }, h('span', {}, ''), btn('Cancel', () => quizzes(ctx)), btn('Done', done, 'main'))));
}
