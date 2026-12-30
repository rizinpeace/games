import { calm, rand, pick } from './core.js';
import { COLORS } from './art.js';

let cv, g, parts = [], running = false;
function ensure() {
  if (!cv) { cv = document.createElement('canvas'); cv.id = 'fx'; cv.setAttribute('aria-hidden', 'true'); document.body.append(cv); g = cv.getContext('2d'); }
  const r = Math.min(2, devicePixelRatio || 1);
  if (cv.width !== innerWidth * r) cv.width = innerWidth * r;
  if (cv.height !== innerHeight * r) cv.height = innerHeight * r;
  g.setTransform(r, 0, 0, r, 0, 0);
}
function loop() {
  g.clearRect(0, 0, innerWidth, innerHeight);
  parts = parts.filter((p) => p.life > 0 && p.y < innerHeight + 40);
  for (const p of parts) {
    p.vy += p.grav; p.vx *= p.drag; p.vy *= p.drag; p.x += p.vx; p.y += p.vy; p.r += p.vr; p.life -= 1;
    g.save(); g.translate(p.x, p.y); g.rotate(p.r); g.fillStyle = p.c; g.globalAlpha = Math.min(1, p.life / 18);
    if (p.kind === 0) g.fillRect(-p.s / 2, -p.s / 3 * Math.cos(p.r * 2), p.s, p.s / 1.5 * Math.cos(p.r * 2));
    else { g.beginPath(); g.arc(0, 0, p.s / 2, 0, 7); g.fill(); }
    g.restore();
  }
  if (parts.length) requestAnimationFrame(loop); else running = false;
}
function start() { if (!running) { running = true; requestAnimationFrame(loop); } }

export function burst(x, y, { n = 26, colors = COLORS, power = 9, size = 10, grav = 0.28, kind } = {}) {
  if (calm()) return;
  ensure();
  for (let i = 0; i < n && parts.length < 700; i++) {
    const a = Math.random() * 6.283, v = power * (0.35 + Math.random() * 0.75);
    parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - power * 0.35, r: Math.random() * 6, vr: (Math.random() - 0.5) * 0.35, s: size * (0.6 + Math.random() * 0.8), c: pick(colors), grav, drag: 0.975, life: 45 + rand(35), kind: kind ?? rand(2) });
  }
  start();
}
export const burstAt = (el, o) => { const r = el.getBoundingClientRect(); burst(r.left + r.width / 2, r.top + r.height / 2, o); };
export function confetti(s, secs = 2.5) {
  if (calm()) return;
  const shoot = () => {
    ensure();
    for (const side of [0, 1]) for (let i = 0; i < 12 && parts.length < 700; i++) {
      const v = 11 + Math.random() * 12;
      parts.push({ x: side ? innerWidth + 8 : -8, y: innerHeight * 0.75, vx: (side ? -1 : 1) * v * (0.35 + Math.random() * 0.6), vy: -v, r: Math.random() * 6, vr: (Math.random() - 0.5) * 0.4, s: 8 + Math.random() * 8, c: pick(COLORS), grav: 0.32, drag: 0.985, life: 130, kind: rand(3) ? 0 : 1 });
    }
    start();
  };
  shoot(); const stop = s.every(shoot, 220); s.later(stop, secs * 1000);
}

export function anim(el, frames, opts) {
  if (calm()) return { finished: Promise.resolve(), cancel() {} };
  const a = el.animate(frames, typeof opts === 'number' ? { duration: opts, easing: 'ease-out' } : opts);
  a.finished.catch(() => {});
  return a;
}
export const shake = (el, px = 10) => anim(el, [0, -1, 1, -0.8, 0.8, -0.4, 0].map((k) => ({ transform: `translateX(${k * px}px)` })), 420);
export const pop = (el, k = 1.18) => anim(el, [{ transform: 'scale(1)' }, { transform: `scale(${k})` }, { transform: 'scale(1)' }], { duration: 320, easing: 'cubic-bezier(.3,1.6,.5,1)' });
export const enter = (el, delay = 0, y = 30) => anim(el, [{ transform: `translateY(${y}px) scale(.94)`, opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 430, delay, easing: 'cubic-bezier(.2,1.3,.4,1)', fill: 'backwards' });
export const stagger = (els, gap = 55, y) => [...els].forEach((e, i) => enter(e, i * gap, y));

export function floater(target, text, cls = '') {
  const r = target.getBoundingClientRect(), f = document.createElement('div');
  f.className = 'floater ' + cls; f.textContent = text; f.style.left = r.left + r.width / 2 + 'px'; f.style.top = r.top + r.height / 3 + 'px';
  document.body.append(f);
  f.animate(calm() ? [{ opacity: 1 }, { opacity: 0 }] : [{ transform: 'translate(-50%,0) scale(.4)', opacity: 0 }, { transform: 'translate(-50%,-26px) scale(1.15)', opacity: 1, offset: 0.25 }, { transform: 'translate(-50%,-90px) scale(1)', opacity: 0 }], { duration: 1100, easing: 'ease-out' }).finished.finally(() => f.remove());
}
export function countUp(s, el, to, ms = 700, from = 0) {
  if (calm()) { el.textContent = to.toLocaleString('en'); return; }
  const t0 = performance.now();
  const stop = s.frame(() => { const k = Math.min(1, (performance.now() - t0) / ms); el.textContent = Math.round(from + (to - from) * (1 - (1 - k) ** 3)).toLocaleString('en'); if (k === 1) stop(); });
}
// Colour wipe from the box that was tapped into its game.
export async function wipe(color, x = innerWidth / 2, y = innerHeight / 2, swap) {
  if (calm()) { await swap(); return; }
  const w = document.createElement('div'); w.className = 'wipe'; w.style.background = color; document.body.append(w);
  const R = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y)) + 20;
  try {
    await w.animate([{ clipPath: `circle(0px at ${x}px ${y}px)` }, { clipPath: `circle(${R}px at ${x}px ${y}px)` }], { duration: 380, easing: 'cubic-bezier(.6,0,.3,1)', fill: 'forwards' }).finished;
    await swap();
    await w.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 220, fill: 'forwards' }).finished;
  } finally { w.remove(); }
}
