// The race itself: cars, rivals, laps and boosts. Nothing here draws or makes a sound; things that happen are listed in race.events.
import { clamp, lerp, mod, angle, rng } from './util.js';
import { height, locate } from './tracks.js';

// top: metres a second. acc: pull away. turn: how sharply it steers. grip: how firmly it holds. mass: who gives way in a bump.
export const CARS = [
  { id: 'pip', name: 'Pip', note: 'Little and quick to turn', top: 50.5, acc: 17.5, turn: 2.16, grip: 7.6, mass: .8 },
  { id: 'marigold', name: 'Marigold', note: 'Good at everything', top: 51.5, acc: 16.5, turn: 2.04, grip: 7.2, mass: 1 },
  { id: 'loaf', name: 'Loaf', note: 'A big van that shoves', top: 51.5, acc: 15.6, turn: 1.98, grip: 7.8, mass: 1.5 },
  { id: 'bramble', name: 'Bramble', note: 'Happy off the road', top: 51, acc: 16.6, turn: 2.0, grip: 7.4, mass: 1.3, rough: .82 },
  { id: 'fennel', name: 'Fennel', note: 'Fastest on a long straight', top: 53.5, acc: 14.8, turn: 1.92, grip: 6.7, mass: 1.05 },
  { id: 'magpie', name: 'Magpie', note: 'Slides and boosts best', top: 52, acc: 16.2, turn: 2.08, grip: 6.4, mass: .95, slide: 1.3 },
];
export const PACE = { gentle: { name: 'Gentle', top: .79, late: .84, band: .2 }, quick: { name: 'Quick', top: .92, late: .95, band: .13 }, fierce: { name: 'Fierce', top: 1.03, late: 1.07, band: .06 } };
export const DT = 1 / 120, SUNS = 3, G = 27;
const BOOST = 1.3;

export function newRace(track, { players = [{ car: 0, easy: false }], pace = 'quick', laps = 3, rivals = 5, seed = 1, quiet = false } = {}) {
  const R = { track, laps, t: -4, state: 'ready', cars: [], drops: track.drops.map((d) => ({ ...d, gone: 0 })), events: [], pace: PACE[pace], rand: rng(seed), day: 0, order: [] };
  const used = new Set(players.map((p) => p.car)), rest = CARS.map((_, i) => i).filter((i) => !used.has(i)), n = Math.min(rivals, rest.length);
  for (let i = rest.length - 1; i > 0; i--) { const j = Math.floor(R.rand() * (i + 1)); [rest[i], rest[j]] = [rest[j], rest[i]]; }
  const line = [...rest.slice(0, n).map((c) => ({ car: c, ai: true })), ...players.map((p, i) => ({ ...p, player: i }))];
  if (quiet) line.length = 0;
  line.forEach((d, i) => {
    const row = Math.floor(i / 2), i0 = mod(-4 - row * 3 - (i % 2), track.N), lat = i % 2 ? 3.4 : -3.4, x = track.x[i0] + track.nx[i0] * lat, z = track.z[i0] + track.nz[i0] * lat;
    const c = { id: i, spec: CARS[d.car], model: d.car, ai: !!d.ai, player: d.player ?? -1, easy: !!d.easy, x, z, y: height(track, i0, 0, lat), h: Math.atan2(track.tx[i0], track.tz[i0]), vx: 0, vz: 0, vy: 0, vf: 0, i: i0, f: 0, lat, lap: -1, prog: i0 - track.N, st: 0, air: 0, slip: 0, drift: 0, charge: 0, boost: 0, sun: d.ai ? 0 : 1, roll: 0, want: lat, off: (R.rand() - .5) * 4, skill: d.ai ? 1 - i * .012 : 1, stuck: 0, wrong: 0, times: [], lapAt: 0, done: 0, rank: i + 1, bump: 0, hop: 0, ctl: { steer: 0, gas: 0, brake: 0, drift: false, boost: false }, was: false };
    c.px = c.x; c.py = c.y; c.pz = c.z; c.ph = c.h; c.pslip = 0; R.cars.push(c);
  });
  R.order = [...R.cars];
  return R;
}
const say = (R, type, c, more) => { if (R.events.length < 60) R.events.push({ type, car: c, ...more }); };
const o = { i: 0, f: 0, lat: 0 };

export function step(R) {
  const T = R.track, dt = DT, before = R.t; R.t += dt;
  if (R.state === 'ready') { for (const n of [3, 2, 1]) if (before < -n && R.t >= -n) say(R, 'count', null, { n }); if (R.t >= 0) { R.state = 'go'; say(R, 'go'); } }
  for (const c of R.cars) { c.px = c.x; c.py = c.y; c.pz = c.z; c.ph = c.h; c.pslip = c.slip; if (c.ai || c.done) rival(R, c); else if (c.easy) helped(R, c); move(R, c, R.state === 'ready'); }
  bumps(R);
  for (const d of R.drops) if (d.gone > 0) d.gone -= dt;
  R.order.sort((a, b) => (a.done && b.done ? a.done - b.done : a.done ? -1 : b.done ? 1 : b.prog - a.prog)); R.order.forEach((c, i) => { c.rank = i + 1; });
  let lead = 0; for (const c of R.cars) if (!c.ai) lead = Math.max(lead, c.prog); R.day = Math.max(R.day, clamp(lead / (R.laps * T.N)));
  if (R.state === 'go' && R.cars.length && R.cars.every((c) => c.ai || c.done)) { R.state = 'done'; say(R, 'over'); }
}

function move(R, c, held) {
  const T = R.track, s = c.spec, k = c.ctl, dt = DT;
  let sh = Math.sin(c.h), ch = Math.cos(c.h), vf = c.vx * sh + c.vz * ch, vl = -c.vx * ch + c.vz * sh; // vl: sliding to the right
  const hw = T.hw[c.i], out = Math.abs(c.lat) - hw, rough = out > .3 && !c.air;
  let top = s.top * (c.pace || 1); if (c.boost > 0) top = s.top * BOOST; if (rough) top *= c.boost > 0 ? .9 : s.rough || (c.easy ? .75 : .6);
  if (held) { // wheels locked on the start line, engine free to rev
    c.rev = lerp(c.rev || 0, k.gas, .05); vf = vl = 0;
  } else if (!c.air) {
    if (k.boost && !c.was && c.sun >= 1 && c.boost < .3) { c.sun -= 1; kick(R, c, 1.5, 'boost'); }
    if (c.boost > 0) { c.boost -= dt; if (vf < top) vf += Math.min(46 * dt, top - vf); }
    if (k.brake > .1 && !(k.gas > .1 && c.drift)) { if (vf > .5) vf = Math.max(0, vf - 40 * k.brake * dt); else vf = Math.max(-11, vf - 13 * dt); }
    else if (k.gas > .05) { if (vf < top) vf += Math.min(top - vf, (vf < 0 ? 34 : s.acc * k.gas * (1.06 - (vf / top) ** 2) + .6) * dt); }
    else vf -= Math.sign(vf) * Math.min(Math.abs(vf), 7 * dt);
    if (vf > top) vf -= (vf - top) * (rough ? 2.6 : 1.3) * dt;
  }
  if (!held) c.was = k.boost;
  // steering, and sliding round corners
  c.st += (k.steer - c.st) * Math.min(1, dt * (Math.abs(k.steer) < Math.abs(c.st) ? 14 : 9));
  const v = Math.abs(vf), bite = s.turn * v / (7 + v) * (1 - .3 * clamp(v / 62)) * Math.sign(vf || 1); let w = c.st * bite;
  if (!c.drift && k.drift && !c.air && vf > 17 && Math.abs(c.st) > .3 && !rough) { c.drift = Math.sign(c.st); c.charge = 0; c.hop = 1; say(R, 'slide', c); }
  if (c.drift) {
    if (!k.drift || vf < 13 || out > 1.5) { const g = c.charge * (s.slide || 1); if (!k.drift && g > .75) kick(R, c, g > 1.9 ? 1.25 : .7, 'slideboost'); c.drift = 0; c.charge = 0; }
    else { w = c.drift * (.72 + .55 * c.st * c.drift) * bite; if (!c.air) c.charge += dt * (.75 + .4 * Math.abs(c.st)); }
  }
  if (c.air) w *= .45;
  c.h -= w * dt; const sh2 = Math.sin(c.h), ch2 = Math.cos(c.h);
  if (!held) { const vx = sh * vf - ch * vl, vz = ch * vf + sh * vl; vf = vx * sh2 + vz * ch2; vl = -vx * ch2 + vz * sh2; }
  if (!c.air) { const g = Math.exp(-(c.drift ? 3.1 : rough ? 4 : s.grip) * dt), keep = Math.abs(vl) * (1 - g); vl *= g; vf += keep * (c.drift ? .34 : .2) * Math.sign(vf); }
  c.slip += ((c.drift ? c.drift * .34 : 0) + clamp(-vl / 60, -.2, .2) - c.slip) * dt * 8;
  c.hop = Math.max(0, c.hop - dt * 4);
  c.vf = vf; c.vl = vl; c.vx = sh2 * vf - ch2 * vl; c.vz = ch2 * vf + sh2 * vl;
  const g0 = height(T, c.i, c.f, c.lat); c.x += c.vx * dt; c.z += c.vz * dt;
  // where that leaves the car on the road, counting laps as it crosses the line
  const i0 = c.i; locate(T, c.x, c.z, c.i, o); c.i = o.i; c.f = o.f; c.lat = o.lat; if (i0 - c.i > T.N / 2) crossed(R, c); else if (c.i - i0 > T.N / 2) c.lap--;
  c.prog = c.lap * T.N + c.i + c.f;
  // the fence keeps everyone in: slide along it, never stop dead
  const lim = T.hw[c.i] + T.edge[c.i] - 1.1, nx = T.nx[c.i], nz = T.nz[c.i], tx = T.tx[c.i], tz = T.tz[c.i];
  if (Math.abs(c.lat) > lim) {
    const side = Math.sign(c.lat), over = Math.abs(c.lat) - lim; c.x -= nx * side * over; c.z -= nz * side * over; c.lat = side * lim;
    let vn = c.vx * nx + c.vz * nz, vt = c.vx * tx + c.vz * tz; if (vn * side > 0) { const hit = Math.abs(vn); if (hit > 3) { if (R.t - c.bump > .25) say(R, 'wall', c, { hit, side }); c.bump = R.t; } vn *= -.2; vt *= 1 - Math.min(.3, hit * .012); c.vx = nx * vn + tx * vt; c.vz = nz * vn + tz * vt; const d = angle(Math.atan2(tx, tz) - c.h); if (Math.abs(d) < 1.6) c.h += d * Math.min(1, dt * 9 + hit * .004); if (hit > 12) c.drift = 0; }
  }
  // up and down
  const g1 = height(T, c.i, c.f, c.lat), climb = (g1 - g0) / dt; c.vy -= G * dt; c.y += c.vy * dt;
  if (c.y <= g1) { if (c.air > .25) { say(R, 'land', c, { air: c.air }); c.squash = Math.min(1, c.air * 1.4); } c.y = g1; c.vy = clamp(climb, -20, 14); c.air = 0; } else if (c.y - g1 > .16) { if (!c.air && c.vy > 3) say(R, 'jump', c); c.air += dt; }
  c.squash = Math.max(0, (c.squash || 0) - dt * 3.5);
  const hh = 1.5, ax = height(T, (c.i + 1) % T.N, c.f, c.lat), bx = height(T, mod(c.i - 1, T.N), c.f, c.lat), al = Math.cos(c.h - Math.atan2(tx, tz));
  const gp = c.air ? clamp(c.vy / 40, -.3, .25) : Math.atan2(ax - bx, 2 * T.ds) * al, gr = (height(T, c.i, c.f, c.lat + hh) - height(T, c.i, c.f, c.lat - hh)) / (2 * hh) * al;
  c.pitch = lerp(c.pitch || 0, gp, dt * 10); c.roll = lerp(c.roll, gr, dt * 10);
  if (held) return;
  // sunlight and boost strips
  for (const d of R.drops) if (d.gone <= 0) { const dx = d.x - c.x, dz = d.z - c.z; if (dx * dx + dz * dz < 6.2 && Math.abs(d.y - c.y - .8) < 2.4) { d.gone = 7; if (c.sun < SUNS) c.sun = Math.min(SUNS, c.sun + .125); say(R, 'drop', c, { drop: d }); } }
  if (!c.air) for (const p of T.pads) { const u = mod(c.i - p.i, T.N); if (u < 3 && Math.abs(c.lat - p.lat) < 3.2 && c.boost < .8) kick(R, c, 1, 'pad'); }
  // facing the wrong way, or stuck: put the car back on the road
  const along = c.vx * tx + c.vz * tz, face = sh2 * tx + ch2 * tz; c.wrong = along < -3 || (face < -.3 && v < 6) ? c.wrong + dt : 0; c.stuck = Math.abs(vf) < 2 && k.gas > .3 ? c.stuck + dt : 0;
  if (c.wrong > 3.2 || c.stuck > 2) back(R, c);
}
export function back(R, c) { const T = R.track, i = c.i, lat = clamp(c.lat, -3, 3); c.x = c.px = T.x[i] + T.nx[i] * lat; c.z = c.pz = T.z[i] + T.nz[i] * lat; c.y = c.py = height(T, i, 0, lat); c.h = c.ph = Math.atan2(T.tx[i], T.tz[i]); c.vx = c.vz = c.vy = c.vf = c.st = c.drift = c.wrong = c.stuck = c.air = 0; c.lat = c.want = lat; say(R, 'back', c); }
function kick(R, c, t, why) { c.boost = Math.max(c.boost, t); say(R, why, c, { t }); }
function crossed(R, c) {
  c.lap++; if (c.lap < 1) { c.lapAt = R.t; if (c.lap === 0 && !c.ai) say(R, 'start', c); return; }
  if (c.done || c.times.length >= c.lap) return;
  const lap = R.t - c.lapAt; c.lapAt = R.t; c.times.push(lap);
  if (c.lap >= R.laps) { c.done = R.t; say(R, 'finish', c, { rank: 1 + R.cars.filter((q) => q !== c && q.done).length }); } else say(R, 'lap', c, { lap, n: c.lap + 1 });
}
function bumps(R) {
  for (let a = 0; a < R.cars.length; a++) for (let b = a + 1; b < R.cars.length; b++) {
    const p = R.cars[a], q = R.cars[b], dx = q.x - p.x, dz = q.z - p.z; if (dx * dx + dz * dz > 25 || Math.abs(p.y - q.y) > 2) continue;
    // each car is two round bumpers, front and back
    let hit = 0, hx = 0, hz = 0; for (const u of [-1.05, 1.05]) for (const w of [-1.05, 1.05]) { const ex = dx + Math.sin(q.h) * w - Math.sin(p.h) * u, ez = dz + Math.cos(q.h) * w - Math.cos(p.h) * u, d = Math.hypot(ex, ez), m = 2.15 - d; if (m > hit) { hit = m; hx = ex / (d || 1); hz = ez / (d || 1); } }
    if (!hit) continue; const M = p.spec.mass + q.spec.mass, pa = q.spec.mass / M, qa = p.spec.mass / M; p.x -= hx * hit * pa; p.z -= hz * hit * pa; q.x += hx * hit * qa; q.z += hz * hit * qa;
    const rv = (q.vx - p.vx) * hx + (q.vz - p.vz) * hz; if (rv < 0) { const j = -1.35 * rv; p.vx -= hx * j * pa; p.vz -= hz * j * pa; q.vx += hx * j * qa; q.vz += hz * j * qa; if (rv < -2.5) say(R, 'bump', p, { other: q, hit: -rv }); }
  }
}

// Steer toward a spot ahead on the road.
function aim(R, c, lat, ahead) { const T = R.track, j = (c.i + Math.max(2, Math.round(ahead / T.ds))) % T.N, x = T.x[j] + T.nx[j] * lat, z = T.z[j] + T.nz[j] * lat; return clamp(-angle(Math.atan2(x - c.x, z - c.z) - Math.atan2(c.vx * .35 + Math.sin(c.h) * 10, c.vz * .35 + Math.cos(c.h) * 10)) * 3.6, -1, 1); }
function slowFor(T, c, scale) { let m = 99; const n = Math.round(clamp(c.vf * 1.1, 12, 70) / T.ds); for (let j = 2; j < n; j++) { const v = T.vline[(c.i + j) % T.N] * scale; m = Math.min(m, Math.sqrt(v * v + 2 * 24 * Math.max(0, j - 3) * T.ds)); } return m; }
function rival(R, c) {
  const T = R.track, k = c.ctl, p = R.pace; let lead = null; for (const q of R.cars) if (q.player >= 0 && (!lead || q.prog > lead.prog)) lead = q;
  const gap = lead && !lead.done ? (lead.prog - c.prog) * T.ds : 0; // rivals ease off in front and try harder behind
  c.pace = c.done && !c.ai ? .7 : lerp(p.top, p.late, R.day) * c.skill * (1 + clamp(gap / 320, -1, .8) * p.band);
  let side = 0; for (const q of R.cars) if (q !== c) { const d = (q.prog - c.prog) * T.ds, e = q.lat - c.lat; if (d > -1 && d < 9 + Math.max(0, c.vf - q.vf) * 1.2 && Math.abs(e) < 2.9 && q.vf < c.vf + 1) side += (e > 0 ? -1 : 1) * 3.4; }
  c.dodge = lerp(c.dodge || 0, side, DT * 4); const j = (c.i + Math.round((8 + c.vf * .3) / T.ds)) % T.N, m = T.hw[j] - 1.8;
  k.steer = aim(R, c, clamp(T.line[j] * .86 + c.off + c.dodge, -m, m), 9 + c.vf * .34);
  const lim = slowFor(T, c, p === PACE.fierce ? 1.18 : 1.05); k.brake = c.vf > lim + 3 ? .7 : 0; k.gas = c.vf < lim ? 1 : 0; k.drift = false;
  let calm = 1; for (let q = 0; q < 24; q += 3) if (Math.abs(T.k[(c.i + q) % T.N]) > .009) calm = 0; k.boost = !c.done && c.sun >= 1 && calm === 1 && c.vf > 25 && R.t % 1 < .5;
}
// Easy driving: the car keeps to the road by itself. Steering chooses which side of the road to be on.
function helped(R, c) {
  const T = R.track, k = c.ctl, u = k.input || 0; c.want += u * (9 + c.vf * .1) * DT; const m = T.hw[c.i] - 1.7; c.want = clamp(c.want, -m, m); if (Math.abs(c.lat - c.want) > 5) c.want = lerp(c.want, c.lat, DT * 3);
  k.steer = aim(R, c, c.want, 9 + c.vf * .3); const lim = slowFor(T, c, 1.02); k.gas = k.stop ? 0 : c.vf < lim ? 1 : 0; k.brake = k.stop ? 1 : c.vf > lim + 3 ? .5 : 0; if (k.stop && c.vf < 1) k.brake = 0; k.drift = false;
}
