// One race is one day: d runs from 0 (sunrise) to 1 (night), and this says how the light looks at each moment.
import { lerp, smooth, norm } from './util.js'; import { rgb } from './mesh.js';
const K = [ // d, sun height, sunlight, strength, top of the sky, horizon, light from below, sky light, night, haze
  [0, 13, '#ffcf9a', 2.5, '#6fa6dc', '#ffdcb4', '#8d7f78', .74, .16, .0021],
  [.14, 30, '#fff0d0', 3.0, '#4d97e0', '#d6ecf6', '#8f8a74', .86, 0, .0013],
  [.34, 48, '#fff8ea', 3.2, '#3787dc', '#c6e6f8', '#8e8b78', .92, 0, .0011],
  [.5, 24, '#ffe0a4', 3.0, '#4a86cc', '#ffe2ae', '#93806a', .82, 0, .0014],
  [.63, 9, '#ffb06a', 2.6, '#5f70b8', '#ffae78', '#86707a', .74, .3, .0018],
  [.72, 2.5, '#ff9468', 1.3, '#414c92', '#ec8f8e', '#6a5c80', .66, .7, .002],
  [.80, 32, '#8fb4ff', .35, '#1f3070', '#a0709c', '#474a78', .56, .95, .002],
  [1, 42, '#9fc0ff', .72, '#0d1a44', '#2f4f86', '#2b3860', .46, 1, .0017],
];
const TINT = { copper: { hor: '#ffd9a8', k: .22 }, snowbell: { hor: '#dfeeff', k: .22 }, lantern: { hor: '#f3cfd2', k: .12 } };
const lin = (c) => rgb(c).map((v) => v * v);
export function light(d, id) {
  let i = 0; while (i < K.length - 2 && d > K[i + 1][0]) i++; const a = K[i], b = K[i + 1], f = Math.min(1, Math.max(0, (d - a[0]) / (b[0] - a[0]))), n = (k) => lerp(a[k], b[k], f), c = (k) => { const p = lin(a[k]), q = lin(b[k]); return p.map((v, j) => lerp(v, q[j], f)); };
  const night = n(8), moon = d > .76, sunEl = d < .76 ? n(1) : 2.5 - (d - .72) * 60, az = -.55 + d * 1.15; const dir = (el, z) => { const e = el * Math.PI / 180; return norm([-Math.sin(z) * Math.cos(e), Math.sin(e), Math.cos(z) * Math.cos(e)]); };
  let power = n(3); if (d > .72 && d < .80) power = d < .76 ? lerp(1.3, 0, (d - .72) / .04) : lerp(0, .35, (d - .76) / .04);
  let hor = c(5); const t = TINT[id]; if (t) { const h = lin(t.hor), k = t.k * (1 - night); hor = hor.map((v, j) => lerp(v, h[j], k)); }
  const sun = dir(sunEl, az), md = dir(38, .95); return { dir: moon ? md : sun, sun, moon: md, col: (moon ? lin('#9fc0ff') : c(2)).map((v) => v * power), zen: c(4), hor, gnd: c(6), amb: n(7), night, haze: n(9), stars: smooth(.72, .95, d), soft: smooth(.0, .3, power) };
}
