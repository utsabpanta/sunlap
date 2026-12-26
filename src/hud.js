// What the driver reads while racing: place, lap, the sun crossing the day, sunlight, speed and map.
import { clamp, lerp, time, nth, TAU } from './util.js'; import { paintOf } from './cars.js'; import { SUNS } from './sim.js';
const C = '"Barlow Condensed","Arial Narrow",sans-serif', WHITE = '#fffdf4', SUN = '#ffcf33', NAVY = 'rgba(12,34,60,.72)';
export function sunShape(g, x, y, r, fill = 1, spin = 0) { // a sun that fills from the bottom
  const ray = () => { for (let i = 0; i < 8; i++) { g.save(); g.rotate(i * TAU / 8 + spin); g.beginPath(); g.roundRect(-r * .11, -r, r * .22, r * .3, r * .08); g.fill(); g.restore(); } g.beginPath(); g.arc(0, 0, r * .56, 0, TAU); g.fill(); };
  g.save(); g.translate(x, y); g.fillStyle = 'rgba(255,253,244,.26)'; ray(); if (fill > 0) { g.save(); g.beginPath(); g.rect(-r * 1.1, r - 2 * r * fill, r * 2.2, r * 2.2); g.clip(); g.fillStyle = SUN; ray(); g.restore(); } g.restore();
}
const text = (g, s, x, y, size, { a = 'left', c = WHITE, w = 800, edge = true, st = 'italic' } = {}) => { g.font = `${st} ${w} ${size}px ${C}`; g.textAlign = a; g.textBaseline = 'alphabetic'; if (edge) { g.lineJoin = 'round'; g.lineWidth = Math.max(3, size * .13); g.strokeStyle = 'rgba(9,26,46,.72)'; g.strokeText(s, x, y); } g.fillStyle = c; g.fillText(s, x, y); };
const plate = (g, x, y, w, h, r, c = NAVY) => { g.fillStyle = c; g.beginPath(); g.roundRect(x, y, w, h, r); g.fill(); };
export function mapOf(t) { let a = 1e9, b = -1e9, c = 1e9, d = -1e9; for (let i = 0; i < t.N; i++) { a = Math.min(a, -t.x[i]); b = Math.max(b, -t.x[i]); c = Math.min(c, -t.z[i]); d = Math.max(d, -t.z[i]); } const s = 1 / Math.max(b - a, d - c); return { f: (x, z) => [(-x - (a + b) / 2) * s, (-z - (c + d) / 2) * s], w: (b - a) * s, h: (d - c) * s }; }

// box: this player's part of the screen. ui: { touch, map, msg, hint, trial, best, tall, inset }
export function hud(g, box, R, c, ui) {
  const [X, Y, W, H] = box, S = W < H ? clamp(W / 440, .8, 1.35) : clamp(Math.min(W / 720, H / 400), .62, 1.25), p = 16 * S, il = ui.inset[3], ir = ui.inset[1], it = Y === 0 ? ui.inset[0] : 0, L = X + p + il, Rr = X + W - p - ir, top = Y + p + it, tall = W < H;
  g.save(); g.beginPath(); g.rect(X, Y, W, H); g.clip();
  // place and lap
  if (!ui.trial) { const s = nth(c.rank), n = s.slice(0, -2); text(g, n, L, top + 62 * S, 82 * S); const w = g.measureText(n).width; text(g, s.slice(-2), L + w + 3 * S, top + 28 * S, 30 * S); }
  const lap = clamp(c.lap + 1, 1, R.laps), ly = ui.trial ? top + 24 * S : top + 92 * S; text(g, `Lap ${lap} of ${R.laps}`, L, ly, 25 * S, { w: 700 }); if (ui.trial || W > 560) text(g, time(Math.max(0, c.done || R.t)), L, ly + 27 * S, 25 * S, { w: 700, c: SUN });
  if (ui.trial && ui.best) text(g, 'Best ' + time(ui.best), L, ly + 54 * S, 21 * S, { w: 700 });
  // the day: a sun going over from sunrise to night as the race goes on
  const dw = Math.min(W * (tall ? .34 : .3), 250 * S), dx = X + W / 2, dy = top + (tall ? 96 : 52) * S, f = clamp(c.prog / (R.laps * R.track.N)), arc = (u) => [dx + (u - .5) * dw, dy - Math.sin(u * Math.PI) * dw * .17];
  if (!ui.small) { g.lineCap = 'round'; for (const [to, col, w] of [[1, 'rgba(9,26,46,.6)', 9], [1, 'rgba(255,253,244,.45)', 4], [f, SUN, 4]]) { g.beginPath(); for (let i = 0; i <= 30; i++) { const q = arc(i / 30 * to); i ? g.lineTo(...q) : g.moveTo(...q); } g.strokeStyle = col; g.lineWidth = w * S; g.stroke(); } for (let i = 1; i < R.laps; i++) { const q = arc(i / R.laps); g.fillStyle = WHITE; g.beginPath(); g.arc(q[0], q[1], 4.5 * S, 0, TAU); g.fill(); } const q = arc(f); if (R.day < .76) sunShape(g, q[0], q[1], 15 * S, 1, R.t * .3); else { g.fillStyle = '#e9f1ff'; g.beginPath(); g.arc(q[0], q[1], 10 * S, 0, TAU); g.fill(); g.fillStyle = 'rgba(80,110,170,.55)'; g.beginPath(); g.arc(q[0] - 3 * S, q[1] - 2 * S, 2.5 * S, 0, TAU); g.arc(q[0] + 4 * S, q[1] + 3 * S, 2 * S, 0, TAU); g.fill(); } }
  // map
  { const m = (tall || ui.touch ? 88 : 118) * S, cx = Rr - m / 2, cy = top + (Y === 0 ? 62 : 8 * S) + m / 2, T = R.track, M = ui.map; const P = (x, z) => { const q = M.f(x, z); return [cx + q[0] * m, cy + q[1] * m]; }; g.lineJoin = 'round'; for (const [col, w] of [['rgba(9,26,46,.6)', 9], [WHITE, 4.5]]) { g.beginPath(); for (let i = 0; i < T.N; i += 4) { const q = P(T.x[i], T.z[i]); i ? g.lineTo(...q) : g.moveTo(...q); } g.closePath(); g.strokeStyle = col; g.lineWidth = w * S; g.stroke(); }
    for (const o of [...R.cars].sort((a, b) => (a === c) - (b === c))) { const q = P(o.x, o.z), me = o === c; g.beginPath(); g.arc(q[0], q[1], (me ? 7.5 : 5) * S, 0, TAU); g.fillStyle = paintOf(o.spec.id); g.fill(); g.lineWidth = (me ? 3 : 1.5) * S; g.strokeStyle = me ? '#fff' : 'rgba(9,26,46,.9)'; g.stroke(); } if (ui.ghost) { const q = P(ui.ghost.x, ui.ghost.z); g.beginPath(); g.arc(q[0], q[1], 5 * S, 0, TAU); g.fillStyle = 'rgba(160,240,255,.9)'; g.fill(); } }
  // sunlight to spend, and speed
  const mph = Math.round(Math.abs(c.vf) * 2.237), low = Y + H - p - (Y + H >= ui.full ? ui.inset[2] : 0);
  if (!ui.touch) { const sx = Rr; text(g, String(mph), sx - 44 * S, low - 4 * S, 62 * S, { a: 'right' }); text(g, 'mph', sx, low - 6 * S, 23 * S, { a: 'right', w: 700 }); const r = 21 * S; plate(g, L - 6 * S, low - r * 2 - 14 * S, r * 2 * SUNS + 26 * S, r * 2 + 14 * S, 14 * S); for (let i = 0; i < SUNS; i++) sunShape(g, L + r + 4 * S + i * (r * 2 + 4 * S), low - r - 7 * S, r, clamp(c.sun - i), c.sun >= i + 1 ? R.t * .5 : 0); if (c.sun >= 1 && !c.done) text(g, `${ui.boostKey} to boost`, L, low - r * 2 - 24 * S, 21 * S, { w: 700, c: SUN }); }
  else { const r = 17 * S, y = low - (tall ? 240 : 134) - r; text(g, mph + ' mph', L, y - r - 8 * S, 24 * S, { w: 700 }); plate(g, L - 5 * S, y - r - 3 * S, r * 2 * SUNS + 20 * S, r * 2 + 8 * S, 12 * S); for (let i = 0; i < SUNS; i++) sunShape(g, L + r + 2 * S + i * (r * 2 + 3 * S), y + S, r, clamp(c.sun - i), c.sun >= i + 1 ? R.t * .5 : 0); }
  // slide charge under the car
  if (c.drift && c.charge > .15) { const g0 = c.charge * (c.spec.slide || 1), w = 120 * S, x = X + W / 2 - w / 2, y = Y + H * (tall ? .66 : .86); plate(g, x - 3 * S, y - 3 * S, w + 6 * S, 14 * S, 7 * S); g.fillStyle = g0 > 1.9 ? '#ff7bd0' : g0 > .75 ? SUN : WHITE; g.beginPath(); g.roundRect(x, y, w * clamp(g0 / 1.9), 8 * S, 4 * S); g.fill(); }
  // big words in the middle
  const m = ui.msg; if (m && m.t > 0) { const k = clamp((m.max - m.t) * 7), size = Math.min(m.size * S * lerp(1.5, 1, k), W * 1.7 / Math.max(3, m.s.length)); g.globalAlpha = clamp(m.t * 4) * k; text(g, m.s, X + W / 2, Y + H * (m.y || .4), size, { a: 'center', c: m.c || WHITE }); g.globalAlpha = 1; }
  if (ui.hint) { const lines = ui.hint, s = Math.min(26 * S, W / (tall || !ui.touch ? 17 : 34)); lines.forEach((l, i) => { g.font = `italic 700 ${s}px ${C}`; const w = g.measureText(l).width + s * 1.2, y = (tall ? Y + H - 226 - (ui.inset[2] || 0) : Y + H - s * 2.3 - (Y + H >= ui.full ? ui.inset[2] : 0)) + (i + (tall ? 0 : 2 - lines.length)) * s * 1.6; plate(g, X + W / 2 - w / 2, y - s * 1.02, w, s * 1.45, s * .4); text(g, l, X + W / 2, y, s, { a: 'center', w: 700, edge: false }); }); }
  g.restore();
}
