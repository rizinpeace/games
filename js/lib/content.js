// Questions and words for every game. The built-in lists can be replaced from the Customise page.
// Order of preference: shared (Supabase) > saved on this device > built in.
import { store } from './core.js';
import { SUPABASE_URL, SUPABASE_KEY } from '../config.js';
import { QUIZZES } from '../data/quizzes.js';
import { PHRASES, DOODLE, ACT, TOPICS } from '../data/words.js';
import { HENYO } from '../data/henyo.js';

// max: longest entry. fixed: the groups cannot be added, renamed or removed. least: fewest entries a group may have.
export const SPEC = {
  quiz: { unit: 'question' },
  henyo: { unit: 'word', max: 24, least: 1, group: 'category', reserved: ['halo-halo'] },
  phrase: { unit: 'phrase', max: 48, least: 1, group: 'category' },
  act: { unit: 'card', max: 40, least: 1, group: 'deck' },
  doodle: { unit: 'word', max: 30, least: 3, fixed: true, labels: { easy: 'Easy', medium: 'Medium', hard: 'Hard' } },
  bomb: { unit: 'topic', max: 60, least: 1, fixed: true, labels: { Topics: 'Topics' } },
};
const BUILT_IN = { quiz: QUIZZES, henyo: Object.entries(HENYO), phrase: Object.entries(PHRASES), act: Object.entries(ACT), doodle: Object.entries(DOODLE), bomb: [['Topics', TOPICS]] };
const text = (v, max) => (typeof v === 'string' ? v.normalize('NFC').replace(/\s+/g, ' ').trim().slice(0, max) : '');
export const fold = (t) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '');

// Says what is wrong with one entry, or ''.
export function problem(key, t) {
  if (key !== 'phrase') return '';
  if ((fold(t).match(/[a-z]/gi) || []).length < 3) return 'needs at least 3 letters';
  return t.split(' ').some((w) => w.length > 12) ? 'has a word longer than 12 letters, which does not fit the board' : '';
}
// Keeps only what the games can use, whatever is in storage. Returns null when nothing is left.
export function clean(key, v) {
  if (!Array.isArray(v)) return null;
  if (key === 'quiz') {
    const out = v.slice(0, 200).flatMap((z, i) => {
      const q = (Array.isArray(z?.q) ? z.q : []).slice(0, 300).flatMap((x) => { if (!Array.isArray(x)) return []; const t = text(x[0], 160), a = x.slice(1, 5).map((y) => text(y, 60)).filter(Boolean); return t && a.length >= 2 && text(x[1], 60) && new Set(a.map((y) => y.toLowerCase())).size === a.length ? [[t, ...a]] : []; });
      return q.length ? [{ id: text(z.id, 40) || 'q' + i, name: text(z.name, 30) || 'Quiz', q }] : [];
    });
    return out.length ? out : null;
  }
  const sp = SPEC[key], names = new Set(), out = [];
  for (const g of v.slice(0, 60)) {
    if (!Array.isArray(g) || !Array.isArray(g[1])) continue; const name = text(g[0], 30), low = name.toLowerCase(); if (!name || names.has(low) || sp.reserved?.includes(low)) continue;
    const seen = new Set(), items = g[1].slice(0, 1000).map((x) => text(x, sp.max)).filter((x) => x && !problem(key, x) && !seen.has(x.toLowerCase()) && seen.add(x.toLowerCase())); if (items.length >= sp.least) { names.add(low); out.push([name, items]); }
  }
  if (sp.fixed) return Object.keys(sp.labels).map((n) => out.find((g) => g[0] === n) || BUILT_IN[key].find((g) => g[0] === n));
  return out.length ? out : null;
}

let shared = store.get('shared', null); if (!shared || typeof shared !== 'object') shared = null; // { key: { value, at } }
let state = shared ? 'offline' : 'local'; // shared | local | offline
export const mode = () => state;
export const builtIn = (key) => structuredClone(BUILT_IN[key]);
export const deviceCopy = (key) => clean(key, store.get('mine', {})?.[key]);
export function source(key) { return shared && clean(key, shared[key]?.value) ? 'shared' : deviceCopy(key) ? 'device' : 'builtin'; }
export function get(key) { const from = source(key); return structuredClone(from === 'shared' ? clean(key, shared[key].value) : from === 'device' ? deviceCopy(key) : BUILT_IN[key]); }
export const seen = (key) => shared?.[key]?.at ?? null;

// Quizzes made with the first version of the quiz maker move into the new list.
const old = store.get('quizzes', null);
if (Array.isArray(old)) { const mine = store.get('mine', {}); if (old.length && !mine.quiz) store.set('mine', { ...mine, quiz: [...old, ...QUIZZES] }); store.set('quizzes', null); }

const api = (path, init = {}) => fetch(`${SUPABASE_URL}/rest/v1/${path}`, { ...init, headers: { apikey: SUPABASE_KEY, 'Content-Type': 'application/json' }, signal: AbortSignal.timeout?.(8000) });
export async function load() {
  if (!SUPABASE_URL || !SUPABASE_KEY) return;
  try {
    const r = await api('game_content?select=key,value,updated_at', { cache: 'no-store' });
    if (r.ok) { shared = Object.fromEntries((await r.json()).filter((x) => SPEC[x.key]).map((x) => [x.key, { value: x.value, at: x.updated_at }])); state = 'shared'; store.set('shared', shared); }
    else if (r.status === 404) { shared = null; state = 'local'; store.set('shared', null); } // sharing is not set up
  } catch { /* offline: keep the last copy */ }
}
// Games wait for this, but never for long.
let first; export const ready = () => (first ||= Promise.race([load(), new Promise((r) => setTimeout(r, 2500))]));

// value null goes back to the built-in list. Throws an Error whose message is a short code.
export async function save(key, value, { passcode, force = false, from = seen(key) } = {}) {
  if (state === 'local') { const mine = { ...store.get('mine', {}) }; if (value) mine[key] = value; else delete mine[key]; store.set('mine', mine); if (JSON.stringify(store.get('mine', {})) !== JSON.stringify(mine)) throw new Error('storage'); return; }
  let r; try { r = await api('rpc/save_game_content', { method: 'POST', body: JSON.stringify({ p_passcode: passcode, p_key: key, p_value: value, p_seen: from, p_force: force }) }); } catch { throw new Error('offline'); }
  if (!r.ok) { const m = (await r.json().catch(() => ({}))).message; throw new Error(['wrong_passcode', 'conflict', 'too_large'].includes(m) ? m : 'failed'); }
  const at = await r.json().catch(() => null); shared = { ...shared }; if (value) shared[key] = { value, at }; else delete shared[key]; state = 'shared'; store.set('shared', shared);
}
export function dropDeviceCopy(key) { const mine = { ...store.get('mine', {}) }; delete mine[key]; store.set('mine', mine); }
