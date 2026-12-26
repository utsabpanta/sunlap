// The five circuits. Points are [right, up, height, half width] on a map, in metres, and the road is a smooth loop through them.
import { clamp, lerp, smooth, mod, fbm, noise } from './util.js';

export const TRACKS = [
  { id: 'saltmarsh', name: 'Saltmarsh Bay', note: 'Wide and gentle, along the sea', level: 'Easiest', hw: 9.5, wall: 'fence',
    pts: [[0, -160, 4], [0, 0, 4], [4, 150, 5], [50, 262, 8], [160, 300, 13], [262, 246, 15], [292, 140, 11], [354, 48, 8], [452, 0, 9], [470, -108, 10], [392, -188, 8], [282, -196, 6], [200, -258, 6], [96, -296, 5], [18, -260, 4]],
    land: (x, y) => { const c = x + 78 + 26 * Math.sin(y / 90) + 14 * fbm(y / 40, 3), d = smooth(-18, 34, c); return lerp(-7, 5 + 22 * smooth(80, 420, Math.hypot(x - 200, y) - 190) * fbm(x / 130, y / 130) * 2, d); },
    sea: 0, ramps: [], pads: [[.10, 0], [.47, 3], [.80, -3]] },
  { id: 'windmill', name: 'Windmill Hill', note: 'Rolling farmland with jumps', level: 'Easy', hw: 8.8, wall: 'hedge',
    pts: [[0, -120, 8], [0, 20, 9], [-14, 130, 19], [-70, 230, 27], [-180, 270, 21], [-280, 210, 12], [-296, 100, 16], [-226, 24, 26], [-220, -80, 21], [-300, -170, 11], [-296, -284, 7], [-190, -340, 12], [-86, -300, 21], [-22, -224, 13]],
    land: (x, y) => 6 + 34 * fbm(x / 170 + 5, y / 170) + 30 * smooth(300, 560, Math.hypot(x + 150, y + 40)), 
    ramps: [[.245, -3.4], [.70, 3.2]], pads: [[.05, 0], [.40, -3], [.90, 2]] },
  { id: 'copper', name: 'Copper Canyon', note: 'Red rock, dust and big ramps', level: 'Medium', hw: 8.4, wall: 'rocks',
    pts: [[0, -150, 10], [0, 0, 10], [30, 120, 14], [120, 186, 22], [214, 150, 27], [250, 60, 24], [330, 14, 18], [420, 60, 15], [450, 170, 18], [390, 262, 26], [270, 290, 34], [130, 310, 36], [-10, 296, 30], [-112, 226, 23], [-140, 110, 18], [-120, -10, 14], [-160, -120, 12], [-138, -226, 10], [-50, -254, 10]],
    land: (x, y) => { const n = fbm(x / 120 + 2, y / 120 + 9, 3); return 9 + 20 * n + 26 * smooth(.50, .56, n) + 24 * smooth(.62, .67, n) + 60 * smooth(330, 480, Math.hypot(x - 150, y - 30) + 60 * noise(x / 60, y / 60)); },
    ramps: [[.115, 0], [.50, -3], [.775, 0]], pads: [[.06, 0], [.46, -3], [.70, 0]] },
  { id: 'snowbell', name: 'Snowbell Pass', note: 'Up the mountain, then all the way down', level: 'Hard', hw: 8, wall: 'snow',
    pts: [[0, -160, 12], [0, -20, 14], [-30, 90, 24], [-120, 140, 36], [-206, 84, 46], [-290, 74, 56], [-330, 160, 66], [-270, 236, 76], [-160, 252, 84], [-60, 300, 88], [54, 292, 80], [130, 220, 68], [134, 110, 56], [206, 40, 46], [226, -70, 34], [160, -150, 25], [150, -250, 18], [70, -306, 13], [4, -262, 12]],
    land: (x, y) => 8 + 72 * smooth(-260, 260, y) + 30 * fbm(x / 110, y / 110) + 110 * smooth(330, 600, Math.hypot(x + 70, y)) * (0.4 + fbm(x / 80 + 9, y / 80)),
    ramps: [[.64, 2.6]], pads: [[.08, 0], [.20, 0], [.36, 0], [.93, 0]] },
  { id: 'lantern', name: 'Lantern City', note: 'Tight streets and a bridge over the road', level: 'Hardest', hw: 8, wall: 'city',
    pts: [[0, -170, 5], [0, -40, 5], [0, 70, 5], [36, 158, 5], [126, 184, 6], [212, 146, 9], [236, 52, 14.5], [180, -24, 18], [84, -46, 19], [-6, -45, 19], [-96, -40, 18], [-186, -10, 14], [-226, 74, 9], [-200, 172, 6], [-230, 262, 5], [-326, 270, 5], [-370, 184, 5], [-356, 74, 5], [-330, -40, 5], [-336, -150, 6], [-286, -236, 6], [-186, -246, 5], [-120, -214, 5], [-66, -262, 5], [-14, -240, 5]],
    land: () => 4.4, flat: true, bridge: [.195, .555],
    ramps: [[.745, 0]], pads: [[.04, 0], [.33, 2], [.56, 0], [.86, -2]] },
];

const STEP = 3;
export function build(def) {
  const P = def.pts, n = P.length, raw = [];
  // closed centripetal Catmull-Rom through the points (map right is world -x)
  for (let i = 0; i < n; i++) {
    const p = [-1, 0, 1, 2].map((k) => { const q = P[mod(i + k, n)]; return [-q[0], q[2], q[1], q[3] || def.hw]; });
    const t = [0]; for (let k = 1; k < 4; k++) t[k] = t[k - 1] + Math.sqrt(Math.hypot(p[k][0] - p[k - 1][0], p[k][2] - p[k - 1][2]));
    for (let u = 0; u < 40; u++) {
      const T = lerp(t[1], t[2], u / 40), m = (a, b, ta, tb) => a.map((v, j) => ((tb - T) * v + (T - ta) * b[j]) / (tb - ta));
      const a1 = m(p[0], p[1], t[0], t[1]), a2 = m(p[1], p[2], t[1], t[2]), a3 = m(p[2], p[3], t[2], t[3]), b1 = m(a1, a2, t[0], t[2]), b2 = m(a2, a3, t[1], t[3]);
      raw.push(m(b1, b2, t[1], t[2]));
    }
  }
  const even = (R) => { let L = 0; const cum = [0]; for (let i = 0; i < R.length; i++) { const a = R[i], b = R[(i + 1) % R.length]; L += Math.hypot(b[0] - a[0], b[2] - a[2]); cum.push(L); }
    const N = Math.round(L / STEP), out = []; let j = 0; for (let i = 0; i < N; i++) { const s = i / N * L; while (cum[j + 1] < s) j++; const f = (s - cum[j]) / (cum[j + 1] - cum[j]), a = R[j % R.length], b = R[(j + 1) % R.length]; out.push(a.map((v, k) => lerp(v, b[k], f))); } return out; };
  let R = even(raw);
  for (let k = 0; k < 14; k++) R = R.map((p, i) => { const a = R[mod(i - 1, R.length)], b = R[(i + 1) % R.length]; return p.map((v, j) => v * .5 + (a[j] + b[j]) * .25); });
  R = even(R);
  const N = R.length, F = () => new Float32Array(N), t = { def, N, x: F(), y: F(), z: F(), tx: F(), tz: F(), nx: F(), nz: F(), hw: F(), k: F(), slope: F(), edge: F(), line: F(), vline: F(), bridge: new Uint8Array(N) };
  let len = 0; for (let i = 0; i < N; i++) { [t.x[i], t.y[i], t.z[i], t.hw[i]] = R[i]; }
  for (let i = 0; i < N; i++) { const a = mod(i - 1, N), b = (i + 1) % N, dx = t.x[b] - t.x[a], dz = t.z[b] - t.z[a], l = Math.hypot(dx, dz); t.tx[i] = dx / l; t.tz[i] = dz / l; t.nx[i] = -t.tz[i]; t.nz[i] = t.tx[i]; len += l / 2; }
  t.len = len; t.ds = len / N;
  for (let i = 0; i < N; i++) { const a = mod(i - 1, N), b = (i + 1) % N; t.k[i] = -(t.tz[a] * t.tx[b] - t.tx[a] * t.tz[b]) / (2 * t.ds); }
  for (let q = 0; q < 3; q++) { const k = t.k.slice(); for (let i = 0; i < N; i++) t.k[i] = (k[mod(i - 1, N)] + k[i] * 2 + k[(i + 1) % N]) / 4; }
  for (let i = 0; i < N; i++) {
    t.slope[i] = def.flat ? 0 : clamp(t.k[i] * 6, -.13, .13);
    if (def.bridge && i / N > def.bridge[0] && i / N < def.bridge[1]) t.bridge[i] = 1;
    t.edge[i] = t.bridge[i] ? .9 : def.flat ? 2.2 : 6.5;
  }
  for (let q = 0; q < 8; q++) { const e = t.edge.slice(), s = t.slope.slice(); for (let i = 0; i < N; i++) { const a = mod(i - 1, N), b = (i + 1) % N; if (!t.bridge[i]) t.edge[i] = (e[a] + e[i] * 2 + e[b]) / 4; t.slope[i] = (s[a] + s[i] * 2 + s[b]) / 4; } }
  // the quick way round: pull a string tight inside the road
  const lx = F(), lz = F(), g = 6; for (let q = 0; q < 260; q++) for (let i = 0; i < N; i++) { const a = mod(i - g, N), b = (i + g) % N, m = t.hw[i] - 2.4; const mx = (t.x[a] + t.nx[a] * t.line[a] + t.x[b] + t.nx[b] * t.line[b]) / 2 - t.x[i], mz = (t.z[a] + t.nz[a] * t.line[a] + t.z[b] + t.nz[b] * t.line[b]) / 2 - t.z[i]; t.line[i] = clamp(lerp(t.line[i], mx * t.nx[i] + mz * t.nz[i], .8), -m, m); }
  for (let i = 0; i < N; i++) { lx[i] = t.x[i] + t.nx[i] * t.line[i]; lz[i] = t.z[i] + t.nz[i] * t.line[i]; }
  for (let i = 0; i < N; i++) { const a = mod(i - 5, N), b = (i + 5) % N, h1 = Math.atan2(lx[i] - lx[a], lz[i] - lz[a]), h2 = Math.atan2(lx[b] - lx[i], lz[b] - lz[i]), d = Math.abs(Math.atan2(Math.sin(h2 - h1), Math.cos(h2 - h1))), l = Math.hypot(lx[b] - lx[a], lz[b] - lz[a]) / 2; t.vline[i] = Math.min(90, 1.0 / Math.max(d / l, 1e-3)); }
  const at = (f) => Math.round(f * N) % N;
  t.ramps = def.ramps.map(([f, lat]) => ({ i: at(f), lat, w: 3.1, l: 4, h: 1.7 })); // l: length in road steps
  t.pads = def.pads.map(([f, lat]) => ({ i: at(f), lat }));
  t.drops = drops(t);
  return t;
}
// Rows of sunlight to drive through. They lead along the quick way round, with a few over the ramps and out wide.
function drops(t) {
  const out = [], N = t.N, rows = Math.round(t.len / 95);
  for (let r = 0; r < rows; r++) { const i0 = Math.round((r + .62) * N / rows); if (t.ramps.some((q) => Math.abs(q.i - i0) < 14)) continue; const side = [0, 1, -1][r % 3] * 4; for (let j = 0; j < 4; j++) { const i = (i0 + j * 3) % N, m = t.hw[i] - 1.8; out.push({ i, lat: clamp(t.line[i] * .8 + side, -m, m), up: 1.1, gone: 0 }); } }
  for (const q of t.ramps) for (let j = 0; j < 3; j++) out.push({ i: (q.i + q.l + 3 + j * 3) % N, lat: q.lat, up: [3.6, 4.3, 3.8][j], gone: 0 });
  for (let q = out.length - 1; q >= 0; q--) if (out[q].i > N - 18) out.splice(q, 1); // none among the cars waiting to start
  for (const d of out) { const g = d.i; d.x = t.x[g] + t.nx[g] * d.lat; d.z = t.z[g] + t.nz[g] * d.lat; d.y = height(t, g, 0, d.lat, true) + d.up; }
  return out;
}
// Height of the ground at road step i (plus fraction f) and distance lat to the right of the middle.
export function height(t, i, f, lat, bare) {
  const b = (i + 1) % t.N, hw = lerp(t.hw[i], t.hw[b], f), a = Math.abs(lat);
  let y = lerp(t.y[i], t.y[b], f) - lerp(t.slope[i], t.slope[b], f) * clamp(lat, -hw, hw) - .12 * smooth(0, 1.5, a - hw);
  if (!bare) for (const r of t.ramps) { const u = (mod(i - r.i, t.N) + f) / r.l; if (u <= 1) { const w = Math.abs(lat - r.lat); if (w < r.w + .5) y += r.h * u * (1 - smooth(r.w, r.w + .5, w)); } }
  return y;
}
// Where on the road is this spot? Looks only near the last known step, so a bridge and the road below it never mix.
export function locate(t, x, z, hint, o) {
  let best = 1e9, bi = hint; for (let d = -7; d <= 7; d++) { const i = mod(hint + d, t.N), dx = x - t.x[i], dz = z - t.z[i], q = dx * dx + dz * dz; if (q < best) { best = q; bi = i; } }
  let al = (x - t.x[bi]) * t.tx[bi] + (z - t.z[bi]) * t.tz[bi]; if (al < 0) { bi = mod(bi - 1, t.N); al = (x - t.x[bi]) * t.tx[bi] + (z - t.z[bi]) * t.tz[bi]; }
  const b = (bi + 1) % t.N, f = clamp(al / t.ds), nx = lerp(t.nx[bi], t.nx[b], f), nz = lerp(t.nz[bi], t.nz[b], f);
  o.i = bi; o.f = f; o.lat = (x - lerp(t.x[bi], t.x[b], f)) * nx + (z - lerp(t.z[bi], t.z[b], f)) * nz; return o;
}
// The land away from the road: natural shape, pulled to the road's height close by.
export function landAt(t, x, z, near) {
  const nat = t.def.land(-x, z); let w = 0, h = 0, dmin = 1e9;
  for (const i of near) { if (t.bridge[i]) continue; const dx = x - t.x[i], dz = z - t.z[i], d = Math.max(.5, Math.hypot(dx, dz) - t.hw[i]); if (d > 90) continue; const lat = dx * t.nx[i] + dz * t.nz[i], q = 1 / (d * d * d); w += q; h += q * (t.y[i] - t.slope[i] * clamp(lat, -t.hw[i], t.hw[i]) - .12); if (d < dmin) dmin = d; }
  return { h: w ? lerp(h / w, nat, smooth(12, 62, dmin)) : nat, d: dmin };
}
