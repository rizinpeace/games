// Small DOM, timer and storage helpers shared by every game.
export function h(tag, props, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v == null || v === false) continue;
    if (k === 'html') el.innerHTML = v; // only ever our own SVG, never player text
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'style' && typeof v === 'object') for (const [p, x] of Object.entries(v)) el.style.setProperty(p, x);
    else if (k in el && typeof v !== 'string') el[k] = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  el.append(...kids.flat(Infinity).filter((k) => k != null && k !== false));
  return el;
}

// Everything a screen starts (timers, listeners, frames) is tied to a scope,
// so leaving a game stops all of it at once.
export function scope() {
  const bag = new Set();
  const s = {
    dead: false,
    add(fn) { if (s.dead) fn(); else bag.add(fn); return () => { if (bag.delete(fn)) fn(); }; },
    later(fn, ms) { const t = setTimeout(() => { bag.delete(off); fn(); }, ms); const off = () => clearTimeout(t); return s.add(off); },
    wait: (ms) => new Promise((r) => s.later(r, ms)),
    every(fn, ms) { const t = setInterval(fn, ms); return s.add(() => clearInterval(t)); },
    frame(fn) {
      let id, last = performance.now(), on = true;
      const step = (t) => { if (!on) return; fn(Math.min(100, t - last) / 1000, t); last = t; if (on) id = requestAnimationFrame(step); };
      id = requestAnimationFrame(step);
      return s.add(() => { on = false; cancelAnimationFrame(id); });
    },
    on(target, ev, fn, opts) { target.addEventListener(ev, fn, opts); return s.add(() => target.removeEventListener(ev, fn, opts)); },
    child() { const c = scope(); const off = s.add(() => c.dispose()); c.add(() => bag.delete(off)); return c; },
    dispose() { if (s.dead) return; s.dead = true; const all = [...bag]; bag.clear(); all.forEach((f) => f()); },
  };
  return s;
}

export const store = {
  get(k, d) { try { const v = localStorage.getItem('gn.' + k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem('gn.' + k, JSON.stringify(v)); } catch { /* private mode: play on without saving */ } },
};

export const rand = (n) => Math.floor(Math.random() * n);
export const between = (a, b) => a + rand(b - a + 1);
export const pick = (a) => a[rand(a.length)];
export function shuffle(a) { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = rand(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; }
export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
export const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;

// Phones stay awake while a game is open, where the browser allows it.
export function keepAwake(s) {
  let lock; const ask = async () => { if (document.hidden || s.dead) return; try { lock = await navigator.wakeLock?.request('screen'); if (s.dead) lock?.release(); } catch { /* not allowed: the phone dims as usual */ } };
  s.on(document, 'visibilitychange', ask); s.add(() => lock?.release().catch(() => {})); ask();
}

// Deals items in random order and only repeats once all have been seen, across games.
export function dealer(key, items) {
  const id = (x) => (typeof x === 'string' ? x : JSON.stringify(x)), now = new Set(items.map(id)), seen = new Set(store.get('seen.' + key, []).filter((x) => now.has(x)));
  return () => {
    let left = items.filter((x) => !seen.has(id(x)));
    if (!left.length) { seen.clear(); left = items; }
    const x = pick(left); seen.add(id(x)); store.set('seen.' + key, [...seen]);
    return x;
  };
}
