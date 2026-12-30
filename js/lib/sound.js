// All sound is synthesised, so there is nothing to download.
import { store } from './core.js';
let ac, out, musicTimer;
export let muted = store.get('muted', false);

function ctx() {
  if (!ac) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ac = new AC(); out = ac.createGain(); out.gain.value = 0.5;
    const comp = ac.createDynamicsCompressor(); out.connect(comp); comp.connect(ac.destination);
  }
  if (ac.state === 'suspended') ac.resume().catch(() => {});
  return ac;
}
// Browsers only allow sound after a touch.
addEventListener('pointerdown', () => ctx(), { once: true });

function tone(f, { at = 0, d = 0.15, type = 'triangle', v = 0.3, to } = {}) {
  if (muted || !ctx()) return;
  const t = ac.currentTime + at, o = ac.createOscillator(), g = ac.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t);
  if (to) o.frequency.exponentialRampToValueAtTime(to, t + d);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
  o.connect(g).connect(out); o.start(t); o.stop(t + d + 0.02);
}
function noise({ at = 0, d = 0.2, v = 0.3, f = 1200, to, q = 0.8, type = 'bandpass' } = {}) {
  if (muted || !ctx()) return;
  const t = ac.currentTime + at, b = ac.createBuffer(1, Math.ceil(ac.sampleRate * d), ac.sampleRate), a = b.getChannelData(0);
  for (let i = 0; i < a.length; i++) a[i] = Math.random() * 2 - 1;
  const n = ac.createBufferSource(), fl = ac.createBiquadFilter(), g = ac.createGain();
  n.buffer = b; fl.type = type; fl.Q.value = q; fl.frequency.setValueAtTime(f, t); if (to) fl.frequency.exponentialRampToValueAtTime(to, t + d);
  g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
  n.connect(fl).connect(g).connect(out); n.start(t);
}
const N = (n) => 440 * 2 ** ((n - 69) / 12);

export const sfx = {
  tap: () => tone(520, { d: 0.07, v: 0.2, to: 700 }),
  pop: () => tone(300, { d: 0.12, v: 0.35, to: 900, type: 'sine' }),
  flip: () => noise({ d: 0.09, f: 2600, to: 900, v: 0.25 }),
  whoosh: () => noise({ d: 0.35, f: 400, to: 2400, v: 0.25 }),
  tick: (hi) => tone(hi ? 1200 : 850, { d: 0.05, v: 0.18, type: 'square' }),
  good: (step = 0) => [0, 4, 7].forEach((n, i) => tone(N(72 + n + Math.min(step, 10)), { at: i * 0.07, d: 0.2 })),
  bad: () => { tone(220, { d: 0.18, type: 'sawtooth', v: 0.16, to: 160 }); tone(165, { at: 0.15, d: 0.3, type: 'sawtooth', v: 0.16, to: 105 }); },
  ding: () => { tone(N(84), { d: 0.5, type: 'sine', v: 0.3 }); tone(N(91), { d: 0.35, type: 'sine', v: 0.12 }); },
  join: () => { tone(N(67), { d: 0.1 }); tone(N(74), { at: 0.08, d: 0.18 }); },
  count: () => tone(N(69), { d: 0.18, v: 0.3 }),
  go: () => [69, 73, 76, 81].forEach((n) => tone(N(n), { d: 0.5, v: 0.16 })),
  gong: () => { tone(N(50), { d: 1.1, v: 0.35 }); tone(N(57.3), { d: 0.8, v: 0.16 }); },
  drum: () => { for (let i = 0; i < 22; i++) noise({ at: i * 0.055, d: 0.06, f: 260, v: 0.12 + i * 0.012, type: 'lowpass' }); },
  boom: () => { noise({ d: 1.1, f: 900, to: 50, v: 1, type: 'lowpass' }); tone(120, { d: 0.9, to: 28, type: 'sine', v: 0.8 }); },
  slurp: () => tone(280, { d: 0.13, to: 1500, type: 'sine', v: 0.35 }),
  buzz: () => tone(170, { d: 0.35, type: 'sawtooth', v: 0.14, to: 190 }),
  win: () => { [60, 64, 67, 72, 67, 72, 76].forEach((n, i) => tone(N(n + 7), { at: i * 0.11, d: 0.26, v: 0.26 })); [67, 71, 74, 79].forEach((n) => tone(N(n), { at: 0.8, d: 0.9, v: 0.15 })); },
};

// A light four-bar loop for the quiz lobby and thinking time.
export function music(on) {
  clearInterval(musicTimer); musicTimer = null;
  if (!on) return;
  const chords = [[48, 64, 67, 71], [45, 64, 69, 72], [50, 65, 69, 74], [43, 65, 67, 71]];
  const pat = [1, 0, 3, 2, 0, 3, 1, 2];
  let i = 0;
  musicTimer = setInterval(() => {
    if (document.hidden) return;
    const c = chords[Math.floor(i / 8) % 4], k = i % 8;
    if (k === 0 || k === 5) tone(N(c[0]), { d: 0.32, v: 0.2 });
    if (pat[k]) tone(N(c[pat[k]] + 12), { d: 0.16, v: 0.07 });
    if (k % 2) noise({ d: 0.03, f: 7000, v: 0.05 });
    i++;
  }, 200);
}
export function setMuted(m) { muted = m; store.set('muted', m); if (!m) sfx.pop(); }
