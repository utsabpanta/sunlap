// Builds shapes out of coloured triangles. A vertex is 20 bytes: place, direction it faces (plus lamp light, below zero on flat faces), colour (plus glow).
import { norm, cross, sub, noise, TAU } from './util.js';
export const NIGHT = 128, ALWAYS = 255, BRAKE = 64; // when a surface glows
const hex = new Map(); export const rgb = (c) => { if (typeof c !== 'string') return c; let v = hex.get(c); if (!v) { v = [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16) / 255); hex.set(c, v); } return v; };
export const mix = (a, b, t) => { a = rgb(a); b = rgb(b); return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; };
export const tone = (c, k) => { c = rgb(c); return [c[0] * k, c[1] * k, c[2] * k]; };

const T = (1 + Math.sqrt(5)) / 2, IV = [[-1, T, 0], [1, T, 0], [-1, -T, 0], [1, -T, 0], [0, -1, T], [0, 1, T], [0, -1, -T], [0, 1, -T], [T, 0, -1], [T, 0, 1], [-T, 0, -1], [-T, 0, 1]].map(norm);
const IF = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]].map((f) => f.map((i) => IV[i]));
const split = (fs) => fs.flatMap(([a, b, c]) => { const m = (p, q) => norm([p[0] + q[0], p[1] + q[1], p[2] + q[2]]), d = m(a, b), e = m(b, c), f = m(c, a); return [[a, d, f], [d, b, e], [f, e, c], [d, e, f]]; });
const BALL = [IF, split(IF), split(split(IF))];

export class Mesh {
  constructor() { this.p = []; this.n = []; this.c = []; this.lamp = null; this.at(0, 0, 0); }
  // everything drawn after this is placed here: turned by r, sized by s
  at(x, y, z, r = 0, s = 1) { this.o = [x, y, z]; this.cs = Math.cos(r) * s; this.sn = Math.sin(r) * s; this.s = s; return this; }
  w(v) { return [this.o[0] + v[0] * this.cs + v[2] * this.sn, this.o[1] + v[1] * this.s, this.o[2] - v[0] * this.sn + v[2] * this.cs]; }
  wn(v) { return [(v[0] * this.cs + v[2] * this.sn) / this.s, v[1], (-v[0] * this.sn + v[2] * this.cs) / this.s]; }
  vert(p, n, c, g, flat) { this.p.push(p[0], p[1], p[2]); const l = this.lamp ? this.lamp(p, n) : 0; this.n.push(n[0] * 127, n[1] * 127, n[2] * 127, flat ? -1 - l * 126 : l * 127); this.c.push(Math.min(255, c[0] * 255), Math.min(255, c[1] * 255), Math.min(255, c[2] * 255), g || 0); }
  // cs: one colour, or one for each corner. ns: directions for smooth shading
  tri(a, b, c, cs, g, ns) { const A = this.w(a), B = this.w(b), C = this.w(c), n = ns ? null : norm(cross(sub(B, A), sub(C, A))); const many = Array.isArray(cs) && typeof cs[0] !== 'number'; [A, B, C].forEach((p, i) => this.vert(p, ns ? this.wn(ns[i]) : n, rgb(many ? cs[i] : cs), g, !ns)); }
  quad(a, b, c, d, cs, g, ns) { const m = Array.isArray(cs) && typeof cs[0] !== 'number'; this.tri(a, b, c, m ? [cs[0], cs[1], cs[2]] : cs, g, ns && [ns[0], ns[1], ns[2]]); this.tri(a, c, d, m ? [cs[0], cs[2], cs[3]] : cs, g, ns && [ns[0], ns[2], ns[3]]); }
  // a box standing on y. t: how much narrower the top is
  box(x, y, z, w, h, d, c, g, t = 1, top) {
    const a = w / 2, b = d / 2, e = a * t, f = b * t, lo = tone(c, .82), P = [[x - a, y, z - b], [x + a, y, z - b], [x + a, y, z + b], [x - a, y, z + b], [x - e, y + h, z - f], [x + e, y + h, z - f], [x + e, y + h, z + f], [x - e, y + h, z + f]], k = rgb(c), S = g ? k : [lo, k, k, lo];
    this.quad(P[0], P[4], P[5], P[1], S, g); this.quad(P[1], P[5], P[6], P[2], S, g); this.quad(P[2], P[6], P[7], P[3], S, g); this.quad(P[3], P[7], P[4], P[0], S, g); this.quad(P[4], P[7], P[6], P[5], top || c, g); return this;
  }
  // a flat window, facing along z (side 0) or x (side 1)
  pane(x, y, z, w, h, side, c, g) { const a = side ? 0 : w / 2, b = side ? w / 2 : 0; this.quad([x - a, y, z - b], [x + a, y, z + b], [x + a, y + h, z + b], [x - a, y + h, z - b], c, g); return this; }
  // round post, cone or drum standing on y
  drum(x, y, z, r0, r1, h, c, n = 8, g, c2) { const lo = tone(c, .85), hi = rgb(c2 || c), sl = (r0 - r1) / h; for (let i = 0; i < n; i++) { const a = i / n * TAU, b = (i + 1) / n * TAU, A = [Math.cos(a), Math.sin(a)], B = [Math.cos(b), Math.sin(b)], na = norm([A[0], sl, A[1]]), nb = norm([B[0], sl, B[1]]); this.quad([x + A[0] * r0, y, z + A[1] * r0], [x + A[0] * r1, y + h, z + A[1] * r1], [x + B[0] * r1, y + h, z + B[1] * r1], [x + B[0] * r0, y, z + B[1] * r0], [lo, hi, hi, lo], g, [na, na, nb, nb]); if (r1 > .05) this.tri([x, y + h, z], [x + B[0] * r1, y + h, z + B[1] * r1], [x + A[0] * r1, y + h, z + A[1] * r1], hi, g); } return this; }
  // a lumpy ball: tree tops, rocks, snowballs. flat: faceted like stone
  ball(x, y, z, rx, ry, rz, c, { d = 1, lump = 0, flat = false, seed = 0, dark = .62, g = 0 } = {}) {
    const lo = tone(c, dark), hi = rgb(c); for (const f of BALL[d]) { const q = f.map((v) => { const k = 1 + (lump ? (noise(v[0] * 1.7 + seed, v[1] * 1.7 + v[2] * 2.3 + seed) - .5) * lump : 0); return [x + v[0] * rx * k, y + v[1] * ry * k, z + v[2] * rz * k]; }); this.tri(q[0], q[2], q[1], f.map((v) => mix(lo, hi, v[1] * .5 + .5)).filter((_, i, a) => a).map((_, i, a) => a[[0, 2, 1][i]]), g, flat ? null : [f[0], f[2], f[1]]); } return this;
  }
  // skin stretched over rings of points (car bodies). rings: list of equal-length loops. paint(i, j) picks the colour
  loft(rings, paint, cap = true) {
    const R = rings.length, N = rings[0].length, nn = rings.map((q, i) => q.map((p, j) => { const a = rings[Math.max(0, i - 1)][j], b = rings[Math.min(R - 1, i + 1)][j], c = q[(j + N - 1) % N], d = q[(j + 1) % N]; return norm(cross(sub(d, c), sub(b, a))); }));
    for (let i = 0; i < R - 1; i++) for (let j = 0; j < N; j++) { const k = (j + 1) % N, [c, g] = paint(i, j); this.quad(rings[i][j], rings[i][k], rings[i + 1][k], rings[i + 1][j], c, g, [nn[i][j], nn[i][k], nn[i + 1][k], nn[i + 1][j]]); }
    if (cap) for (const e of [0, R - 1]) { const q = rings[e], m = q.reduce((s, p) => [s[0] + p[0] / N, s[1] + p[1] / N, s[2] + p[2] / N], [0, 0, 0]); for (let j = 0; j < N; j++) { const k = (j + 1) % N, c = paint(e ? R - 2 : 0, j)[0]; e ? this.tri(m, q[j], q[k], c) : this.tri(m, q[k], q[j], c); } }
  }
  get count() { return this.p.length / 3; }
  pack() {
    const n = this.count, b = new ArrayBuffer(n * 20), f = new Float32Array(b), s = new Int8Array(b), u = new Uint8Array(b); const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
    for (let i = 0; i < n; i++) { for (let k = 0; k < 3; k++) { const v = this.p[i * 3 + k]; f[i * 5 + k] = v; if (v < lo[k]) lo[k] = v; if (v > hi[k]) hi[k] = v; } for (let k = 0; k < 4; k++) { s[i * 20 + 12 + k] = this.n[i * 4 + k]; u[i * 20 + 16 + k] = this.c[i * 4 + k]; } }
    return { data: b, count: n, lo, hi };
  }
}
