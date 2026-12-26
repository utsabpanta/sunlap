// Drives every circuit with no drawing, and checks that anyone can finish and nobody gets stuck.
import assert from 'assert'; import { TRACKS, build } from '../src/tracks.js'; import { newRace, step, DT } from '../src/sim.js'; import { rng, time } from '../src/util.js'; import { good } from './good.js';
const loud = process.argv.includes('-v');
const run = (t, opts, drive, max = 400) => { const R = newRace(t, opts), log = {}; let q = 0; for (; q < max / DT && R.state !== 'done'; q++) { for (const c of R.cars) if (c.player >= 0) drive(R, c, q); step(R); for (const e of R.events) if (e.car?.player >= 0 || !e.car) log[e.type] = (log[e.type] || 0) + 1; R.events.length = 0; for (const c of R.cars) assert(Number.isFinite(c.x + c.y + c.z + c.h + c.vf), 'numbers stay sane'); } return { R, me: R.cars.find((c) => c.player === 0), log }; };
for (const def of TRACKS) {
  const t = build(def), out = [def.name];
  for (const pace of ['gentle', 'quick', 'fierce']) { const { me, R, log } = run(t, { pace, players: [{ car: 1 }] }, good); assert(me.done, `${def.name}: good driver finishes`); out.push(`${pace} ${time(me.done)} place ${me.rank} best lap ${time(Math.min(...me.times))}`); if (loud) console.log(pace, JSON.stringify(log), R.order.map((c) => c.spec.name + ' ' + (c.done ? time(c.done) : (c.prog / t.N).toFixed(2))).join(', ')); }
  { const { me, log } = run(t, { pace: 'gentle', players: [{ car: 0, easy: true }] }, () => {}); assert(me.done, `${def.name}: easy driving finishes with no hands`); assert(!log.back, 'never needs rescuing'); out.push(`easy, no hands: ${time(me.done)} place ${me.rank}`); }
  { const r = rng(5); let s = 0; const { me } = run(t, { pace: 'gentle', players: [{ car: 2, easy: true }] }, (R, c, q) => { if (q % 60 === 0) s = [-1, 0, 1][Math.floor(r() * 3)]; c.ctl.input = s; c.ctl.boost = q % 400 < 20; }); assert(me.done, 'easy driving with wild steering finishes'); out.push(`easy, wild: ${time(me.done)}`); }
  { const r = rng(9); const { me, log } = run(t, { pace: 'gentle', players: [{ car: 4 }] }, (R, c, q) => { if (q % 50 === 0) { c.ctl.steer = r() * 2 - 1; c.ctl.gas = r() < .85 ? 1 : 0; c.ctl.brake = r() < .1 ? 1 : 0; c.ctl.drift = r() < .3; c.ctl.boost = r() < .2; } }, 200); assert(me.prog > t.N * .1, `${def.name}: random driving still gets along, ${me.prog}`); out.push(`random: ${(me.prog / t.N).toFixed(2)} laps in 200 s, put back ${log.back || 0} times`); }
  console.log(out.join(' | '));
}
console.log('sim passed');
