// Moves quiz messages between the big screen (host) and phones (players).
// The host sends its whole public state each time, so a phone that slept or
// refreshed is right again after one message. Phones answer the host only,
// which keeps traffic low enough for Supabase's free plan.
import { SUPABASE_URL, SUPABASE_KEY } from '../config.js';

export const online = Boolean(SUPABASE_URL && SUPABASE_KEY);
const topic = (code, way) => `game-night:${code}:${way}`;

let lib;
async function client() {
  lib ||= new Promise((ok, no) => { const el = document.createElement('script'); el.src = new URL('../../vendor/supabase.js', import.meta.url); el.onload = ok; el.onerror = () => { lib = null; el.remove(); no(new Error('load')); }; document.head.append(el); });
  await lib;
  return window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } });
}

// onstatus(true|false) reports the connection. Returns { publish, close }.
export async function hostRoom(code, { onmessage, onstatus }) {
  if (!online) {
    const c = new BroadcastChannel(topic(code, 'local')); c.onmessage = (e) => e.data.up && onmessage(e.data.up); onstatus(true);
    return { publish: (state) => c.postMessage({ down: state }), close: () => c.close() };
  }
  const sb = await client(), down = sb.channel(topic(code, 'down')), up = sb.channel(topic(code, 'up')); let last; const ok = new Set();
  const send = () => { if (last && ok.has(down)) down.send({ type: 'broadcast', event: 'state', payload: last }); };
  const watch = (ch) => (st) => { if (st === 'SUBSCRIBED') { ok.add(ch); if (ch === down) send(); } else ok.delete(ch); onstatus(ok.size === 2); };
  up.on('broadcast', { event: 'msg' }, ({ payload }) => onmessage(payload)).subscribe(watch(up)); down.subscribe(watch(down));
  return { publish(state) { last = state; send(); }, close() { sb.removeAllChannels(); sb.realtime.disconnect(); } };
}

// Returns { send, close }. send resolves true when the message was delivered to the server.
export async function joinRoom(code, { onstate, onstatus }) {
  if (!online) {
    const c = new BroadcastChannel(topic(code, 'local')); c.onmessage = (e) => e.data.down && onstate(e.data.down); onstatus(true);
    return { send: async (m) => { c.postMessage({ up: m }); return true; }, close: () => c.close() };
  }
  const sb = await client(), down = sb.channel(topic(code, 'down')), up = sb.channel(topic(code, 'up'));
  down.on('broadcast', { event: 'state' }, ({ payload }) => onstate(payload)).subscribe((st) => onstatus(st === 'SUBSCRIBED'));
  return {
    // The phone never subscribes to "up", so it does not receive everyone else's answers.
    async send(m) { for (let i = 0; i < 4; i++) { try { const r = await up.httpSend('msg', m); if (r.success) return true; } catch { /* retry below */ } await new Promise((r) => setTimeout(r, 250 * 2 ** i)); } return false; },
    close() { sb.removeAllChannels(); sb.realtime.disconnect(); },
  };
}
