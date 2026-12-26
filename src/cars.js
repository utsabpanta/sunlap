// Six invented cars, each stretched over a few cross sections. Nose points along +z, wheels stand on y = 0.
import { Mesh, NIGHT, ALWAYS, BRAKE, tone, mix } from './mesh.js';
import { TAU } from './util.js';
const N = 20;
// one slice through the car: half width w, from height a to b, squareness q, and how much narrower the top is
const slice = (z, w, a, b, q = 3.4, top = .86) => Array.from({ length: N }, (_, j) => { const t = (j + .5) / N * TAU, c = Math.cos(t), s = Math.sin(t), x = Math.sign(c) * Math.abs(c) ** (2 / q), y = Math.sign(s) * Math.abs(s) ** (2 / q), k = y > 0 ? 1 - (1 - top) * y : 1 - .08 * -y; return [x * w * k, (a + b) / 2 + y * (b - a) / 2, z]; });
const GLASS = '#16242e';

// look: body slices, cabin slices, colours, wheels [front z, back z, half track, radius, width]
const LOOK = {
  pip: { paint: '#ff5a4e', trim: '#fff2dc', wheels: [1.08, -1.05, .84, .4, .3],
    body: [[-1.72, .62, .42, .92, 2.6], [-1.6, .84, .3, 1.02, 3], [-1.0, .95, .26, 1.08, 3.4], [0, .97, .26, 1.06, 3.4], [.95, .95, .26, 1.0, 3.2], [1.5, .84, .3, .9, 2.8], [1.74, .6, .4, .78, 2.5]],
    cabin: [[-1.42, .66, .95, 1.1, 2.6], [-1.12, .76, .95, 1.62, 3, .8], [-.3, .79, .95, 1.76, 3.2, .8], [.35, .77, .95, 1.62, 3, .78], [.95, .66, .92, 1.04, 2.6]], round: true },
  marigold: { paint: '#ffb21f', trim: '#1d3a5f', wheels: [1.3, -1.22, .88, .42, .32], open: true,
    body: [[-2.1, .5, .46, .86, 2.4], [-1.9, .82, .34, 1.0, 2.8], [-1.2, .96, .28, 1.05, 3.2], [-.3, .95, .26, .92, 3.4], [.5, .92, .26, .94, 3.2], [1.4, .84, .28, .9, 2.8], [2.0, .62, .34, .78, 2.5], [2.18, .4, .42, .68, 2.3]] },
  loaf: { paint: '#6fc3b4', trim: '#fff5e4', wheels: [1.42, -1.3, .92, .43, .32], tall: true,
    body: [[-2.12, .82, .4, 1.1, 3.6], [-2.05, .98, .32, 1.16, 4.2], [0, 1.02, .3, 1.18, 4.4], [1.5, 1.0, .3, 1.14, 4], [2.05, .92, .34, 1.04, 3.4], [2.2, .74, .42, .92, 3]],
    cabin: [[-2.08, .84, 1.1, 1.9, 4, .94], [-1.95, .93, 1.1, 2.16, 4.4, .93], [.6, .95, 1.1, 2.2, 4.4, .93], [1.3, .92, 1.08, 2.0, 4, .9], [1.86, .84, 1.04, 1.14, 3.4]] },
  bramble: { paint: '#7a4fa8', trim: '#ffd25e', wheels: [1.45, -1.38, .98, .52, .4], bed: true,
    body: [[-2.25, .84, .5, 1.02, 4], [-2.15, .98, .42, 1.14, 4.4], [-.4, 1.0, .4, 1.16, 4.4], [.7, 1.0, .4, 1.16, 4.2], [1.9, .96, .42, 1.1, 3.8], [2.24, .84, .5, .98, 3.2]],
    cabin: [[-.62, .8, 1.1, 1.72, 3.6, .84], [-.45, .84, 1.1, 1.86, 3.8, .84], [.3, .84, 1.1, 1.84, 3.8, .82], [.98, .78, 1.08, 1.16, 3]] },
  fennel: { paint: '#2f9e5b', trim: '#f4f1e6', wheels: [1.5, -1.36, .92, .43, .36],
    body: [[-2.35, .66, .5, .88, 2.8], [-2.2, .88, .36, .98, 3.2], [-1.3, .99, .26, 1.0, 3.4], [0, .95, .24, .88, 3.4], [1.3, .95, .24, .82, 3], [2.1, .8, .28, .7, 2.6], [2.42, .52, .34, .58, 2.4]],
    cabin: [[-1.95, .6, .84, .98, 2.6], [-1.1, .74, .84, 1.28, 2.8, .72], [-.4, .76, .84, 1.36, 2.8, .72], [.2, .74, .84, 1.24, 2.7, .7], [.95, .62, .8, .88, 2.4]] },
  magpie: { paint: '#eef2f2', trim: '#1c2430', two: '#1c2430', wheels: [1.38, -1.3, .92, .43, .36], wing: true,
    body: [[-2.1, .8, .5, .98, 3], [-1.98, .93, .36, 1.04, 3.6], [-1.0, .98, .26, 1.0, 3.6], [0, .96, .24, .92, 3.6], [1.2, .95, .24, .86, 3.2], [1.95, .84, .28, .72, 2.8], [2.24, .62, .36, .6, 2.5]],
    cabin: [[-1.7, .66, .88, 1.04, 2.8], [-1.0, .76, .88, 1.36, 3, .74], [-.25, .78, .88, 1.42, 3, .74], [.3, .75, .86, 1.28, 2.8, .72], [1.05, .64, .82, .9, 2.5]] },
};
const SUIT = ['#1fb6d4', '#e8473f', '#ff9d2e', '#54c465', '#ffd23f', '#ff6f91'];

export function carMesh(id, k) {
  const L = LOOK[id], m = new Mesh(), P = L.paint, body = L.body.map((s) => slice(s[0], s[1], s[2], s[3], s[4], s[5]));
  const zf = L.body.at(-1)[0], zb = L.body[0][0], stripe = (i, j) => { const top = j >= 4 && j <= 5; return top; };
  m.loft(body, (i, j) => { const low = j >= N / 2 + 1 && j < N - 1; const mid = L.body[i][0]; if (low) return ['#20262c', 0]; if (stripe(i, j) && !L.bed && i > 0 && i < L.body.length - 2) return [L.trim, 0]; if (L.two && (j === 0 || j === N / 2 - 1 || j === N - 1 || j === N / 2) && mid < .4) return [L.two, 0]; return [P, 0]; });
  if (L.cabin) { const cab = L.cabin.map((s) => slice(s[0], s[1], s[2], s[3], s[4], s[5])); const last = L.cabin.length - 2; m.loft(cab, (i, j) => { const roof = j >= 3 && j <= 6, side = j < 3 || (j > 6 && j < 10); if (i === 0 && !L.tall && !L.bed) return [GLASS, 0]; if (i === last) return [roof || (j >= 1 && j <= 8) ? GLASS : P, 0]; if (roof) return [L.tall ? L.trim : L.two && (j === 4 || j === 5) ? L.trim : P, 0]; if (L.tall && i < 1) return [L.trim, 0]; return side ? [L.tall && i < 2 && (j === 0 || j === 9) ? P : GLASS, 0] : [P, 0]; }); }
  // arches, wheels are drawn separately so that they turn
  const [f, b, tr, r, w] = L.wheels; for (const z of [f, b]) for (const s of [-1, 1]) arch(m, s, tr, z, r, w, id === 'bramble' ? '#2a2d33' : L.two && z < 0 ? L.two : P);
  const bw = L.body.at(-2)[1], by = (L.body.at(-2)[2] + L.body.at(-2)[3]) / 2, fy = L.body.at(-2)[3];
  // lamps
  for (const s of [-1, 1]) { const z1 = L.body.at(-2)[0]; m.ball(s * bw * .68, by + .12, (zf + z1) / 2 + .03, L.round ? .2 : .19, L.round ? .2 : .11, .13, '#fff6d8', { g: ALWAYS, dark: 1 }); const z2 = L.body[1][0]; m.box(s * L.body[1][1] * .66, by + .06, (zb + z2) / 2 - .035, .34, .15, .12, '#d3202a', BRAKE); }
  m.box(0, L.body.at(-1)[2] + .02, zf - .02, bw * .8, .1, .1, '#20262c'); m.box(0, L.body[0][2] - .02, zb + .04, L.body[0][1] * 1.3, .12, .12, '#20262c');
  for (const s of [-.35, .35]) m.box(s, L.body[1][2] + .02, zb - .02, .14, .11, .2, '#8b949c');
  const suit = SUIT[k];
  if (L.open) { // open top: seat, driver, small screen
    m.box(0, .84, -.42, 1.24, .1, 1.15, '#16181c'); m.box(0, .8, -1.0, 1.16, .46, .22, L.trim, 0, .9); m.drum(0, .84, -.62, .27, .2, .42, suit, 10); m.ball(0, 1.46, -.58, .27, .28, .29, '#fff7ea', { d: 2, dark: .8 }); m.box(0, 1.4, -.34, .36, .15, .12, GLASS); m.box(0, .9, .32, 1.2, .3, .05, '#9fd2e0', 0, .9); m.ball(0, .98, -1.35, .5, .2, .6, P, { d: 2, dark: .85 });
  }
  if (L.bed) { m.box(0, 1.1, -1.4, 1.62, .07, 1.35, '#2a2d33'); for (const s of [-1, 1]) m.box(s * .9, 1.08, -1.4, .16, .24, 1.6, P); m.box(0, 1.08, -2.16, 1.9, .24, .14, P); for (const s of [-.42, .3]) m.ball(s, 1.3, -1.3 + s * .4, .38, .28, .42, '#e9b44c', { lump: .3, flat: true }); m.drum(-.7, 1.05, -.8, .05, .05, 1.0, '#c9ced4', 6); m.drum(.7, 1.05, -.8, .05, .05, 1.0, '#c9ced4', 6); m.box(0, 2.0, -.8, 1.5, .09, .1, '#c9ced4'); for (const s of [-.45, -.15, .15, .45]) m.ball(s, 2.12, -.76, .12, .12, .1, '#fff2c4', { d: 1, g: ALWAYS, dark: 1 }); }
  if (L.wing) { for (const s of [-.6, .6]) m.box(s, .98, -1.86, .08, .34, .2, L.trim); m.box(0, 1.3, -1.92, 1.84, .06, .42, P); for (const s of [-.92, .92]) m.box(s, 1.2, -1.92, .05, .24, .5, L.trim); }
  if (L.tall) { m.box(0, 1.42, -2.1, 1.36, .52, .06, GLASS); m.box(0, 2.18, -.5, 1.3, .1, 1.9, '#d79a57'); for (const z of [-1.2, 0]) m.box(0, 2.14, z, 1.5, .06, .1, '#5b4630'); m.ball(.2, 2.38, -.7, .42, .2, .72, '#ff7a59', { d: 1 }); }
  if (L.round) { for (const s of [-1, 1]) m.ball(s * .98, 1.12, .62, .12, .1, .08, P, { d: 1 }); m.drum(.5, 1.6, -.6, .015, .01, .8, '#444c55', 4); m.ball(.5, 2.42, -.6, .09, .09, .09, '#ffd23f', { d: 1 }); }
  else for (const s of [-1, 1]) m.box(s * (L.body[3][1] - .08), L.body[3][3] - .02, .55, .3, .06, .06, '#20262c').ball(s * (L.body[3][1] + .06), L.body[3][3] + .1, .55, .13, .1, .09, L.two || P, { d: 1 });
    return m;
}
// dark hollow behind the wheel, with a flared arch over it
function arch(m, s, tr, z, r, w, c) {
  const x = s * (tr - w * .2), R = r * 1.2, y = r; for (let i = 0; i < 14; i++) { const a = i / 14 * TAU, b = (i + 1) / 14 * TAU; m.tri([x, y, z], [x, y + Math.sin(a) * R, z + Math.cos(a) * R], [x, y + Math.sin(b) * R, z + Math.cos(b) * R], '#14181c'); }
  const x0 = s * (tr - w * .9), x1 = s * (tr + w / 2 + .035), n = 12, p = (x, a, q) => [x, y + Math.sin(a) * q, z + Math.cos(a) * q], u = (a) => [0, Math.sin(a), Math.cos(a)], v = (a) => { const e = u(a); return [s * .6, e[1] * .8, e[2] * .8]; };
  for (let i = 0; i < n; i++) { const a = -.12 + i / n * (Math.PI + .24), b = -.12 + (i + 1) / n * (Math.PI + .24); m.quad(p(x0, a, R * 1.07), p(x0, b, R * 1.07), p(x1, b, R * 1.05), p(x1, a, R * 1.05), c, 0, [u(a), u(b), v(b), v(a)]); m.quad(p(x1, a, R * 1.05), p(x1, b, R * 1.05), p(x1, b, R * .92), p(x1, a, R * .92), c); }
}
export function wheelMesh(id) {
  const [, , , r, w] = LOOK[id].wheels, m = new Mesh(), n = 16, tr = LOOK[id].trim;
  for (let i = 0; i < n; i++) { const a = i / n * TAU, b = (i + 1) / n * TAU, A = [Math.sin(a), Math.cos(a)], B = [Math.sin(b), Math.cos(b)], h = w / 2; m.quad([-h, A[0] * r, A[1] * r], [-h, B[0] * r, B[1] * r], [h, B[0] * r, B[1] * r], [h, A[0] * r, A[1] * r], '#23272c', 0, [[0, ...A], [0, ...B], [0, ...B], [0, ...A]]);
    for (const s of [-1, 1]) { const ring = (r0, r1, x0, x1, c) => { const p = [s * x0, A[0] * r0, A[1] * r0], q = [s * x0, B[0] * r0, B[1] * r0], u = [s * x1, B[0] * r1, B[1] * r1], v = [s * x1, A[0] * r1, A[1] * r1]; s > 0 ? m.quad(p, q, u, v, c) : m.quad(v, u, q, p, c); }; ring(r, r * .7, h, h + .02, '#2c3137'); ring(r * .7, r * .18, h + .02, h + .01, i % 4 < 2 ? tr : tone(tr, .55)); ring(r * .18, 0, h + .03, h + .05, '#d8dde1'); } }
  return m;
}
export const wheelsOf = (id) => LOOK[id].wheels;
export const paintOf = (id) => LOOK[id].paint;
