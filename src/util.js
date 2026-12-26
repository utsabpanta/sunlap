// Small maths used everywhere. Angles: heading h points along (sin h, cos h) on the ground (x, z). Steering right lowers h.
export const TAU = Math.PI * 2;
export const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const mod = (a, n) => ((a % n) + n) % n;
export const angle = (a) => { a = mod(a + Math.PI, TAU); return a - Math.PI; };
export function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const h2 = (x, y) => { let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) | 0; n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
export function noise(x, y) { const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g); return lerp(lerp(h2(i, j), h2(i + 1, j), u), lerp(h2(i, j + 1), h2(i + 1, j + 1), u), v); }
export const fbm = (x, y, o = 3) => { let s = 0, a = 0.5, n = 0; for (; o--; a /= 2, x = x * 2.03 + 7.1, y = y * 2.03 + 3.7) { s += noise(x, y) * a; n += a; } return s / n; };

// 4x4 matrices, column first, for WebGL
export const mul = (a, b) => { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3]; return o; };
export const persp = (fy, asp, n, f) => { const t = 1 / Math.tan(fy / 2); return new Float32Array([t / asp, 0, 0, 0, 0, t, 0, 0, 0, 0, (f + n) / (n - f), -1, 0, 0, 2 * f * n / (n - f), 0]); };
export const ortho = (w, h, n, f) => new Float32Array([1 / w, 0, 0, 0, 0, 1 / h, 0, 0, 0, 0, 2 / (n - f), 0, 0, 0, (f + n) / (n - f), 1]);
export const norm = (v) => { const l = Math.hypot(...v) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const look = (e, t, up = [0, 1, 0]) => { const z = norm(sub(e, t)), x = norm(cross(up, z)), y = cross(z, x); const m = new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -dot(x, e), -dot(y, e), -dot(z, e), 1]); m.axes = [x, y, z]; return m; };
// place an object: heading, then nose up/down (pitch), then lean (roll)
export const place = (x, y, z, h = 0, p = 0, r = 0, s = 1) => {
  const sh = Math.sin(h), ch = Math.cos(h), sp = Math.sin(p), cp = Math.cos(p), sr = Math.sin(r), cr = Math.cos(r);
  // local axes: X = left side of the car, Y = up, Z = nose
  const zx = sh * cp, zy = sp, zz = ch * cp, ux = -sh * sp, uy = cp, uz = -ch * sp, lx = ch, lz = -sh;
  return new Float32Array([(lx * cr + ux * sr) * s, uy * sr * s, (lz * cr + uz * sr) * s, 0, (ux * cr - lx * sr) * s, uy * cr * s, (uz * cr - lz * sr) * s, 0, zx * s, zy * s, zz * s, 0, x, y, z, 1]);
};
export const time = (t) => { const c = Math.round(t * 100), m = Math.floor(c / 6000); return m + ':' + String(Math.floor(c / 100) % 60).padStart(2, '0') + '.' + String(c % 100).padStart(2, '0'); };
export const nth = (n) => n + (['th', 'st', 'nd', 'rd'][n % 100 > 10 && n % 100 < 14 ? 0 : n % 10] || 'th');
