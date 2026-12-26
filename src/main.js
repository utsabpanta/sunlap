// Ties it together: menus, controls, cameras, sparks and saving.
import { clamp, lerp, angle, mod, time, nth, TAU } from './util.js';
import { TRACKS, build, height, locate } from './tracks.js'; import { buildWorld } from './world.js'; import { makeRenderer } from './render.js';
import { newRace, step, CARS, DT, PACE } from './sim.js'; import { hud, mapOf } from './hud.js'; import * as SND from './audio.js';

const $ = (id) => document.getElementById(id), all = (s) => [...document.querySelectorAll(s)], view = $('view'), hc = $('hud'), g2 = hc.getContext('2d'), calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const POINTS = [10, 7, 5, 3, 2, 1], store = (() => { let d = {}; try { d = JSON.parse(localStorage.getItem('sunlap')) || {}; } catch (e) { /* private window */ } return { d, save() { try { localStorage.setItem('sunlap', JSON.stringify(d)); } catch (e) { /* full or blocked */ } } }; })();
const S = Object.assign({ car: 1, car2: 0, easy: true, easy2: true, pace: 'gentle', track: 0, best: {}, sound: true, music: true, cam: 0, seen: 0 }, store.d); store.d = S; const save = () => { try { localStorage.setItem('sunlap', JSON.stringify(S)); } catch (e) { /* full or blocked */ } };
for (const k of ['car', 'car2']) if (!CARS[S[k]]) S[k] = 0; if (!TRACKS[S.track]) S.track = 0; if (!PACE[S.pace]) S.pace = 'gentle';

const coarse = matchMedia('(pointer: coarse)').matches, V = makeRenderer(view, { shadow: coarse ? 1024 : 2048 });
let screen = 'load', mode = 'race', R = null, T = null, loaded = -1, clock = 0, paused = false, acc = 0, cams = [], puffs = [], uis = [], picking = 0, cup = null, touch = coarse, demo = false, ghost = null, tape = null, overAt = 0, scale = 1, quality = 1, W = 0, H = 0;
SND.on.sound = S.sound; SND.on.music = S.music;

// SCREENS
function show(name) { screen = name; for (const s of all('.screen')) s.hidden = s.id !== name; $('load').hidden = name !== 'load'; const racing = name === 'race'; $('stop').hidden = !racing; $('touch').hidden = !(racing && touch && mode !== 'duo'); $('snd').hidden = $('mus').hidden = racing; if (name !== 'race' && name !== 'load') { const b = document.querySelector('#' + name + ' .go'); if (b && !touch) b.focus({ preventScroll: true }); const sc = $(name); if (sc) sc.scrollTop = 0; } }
const wait = (say, fn) => { $('lnote').textContent = say; const was = screen; show('load'); setTimeout(() => { fn(); if (screen === 'load') show(was); }, 40); };
const made = []; function place(i) { if (loaded === i) return; T = made[i] || (made[i] = build(TRACKS[i])); V.world(buildWorld(T)); T.map = T.map || mapOf(T); loaded = i; puffs = []; }

function home() { mode = 'race'; cup = null; paused = false; ghost = tape = null; SND.idle(); SND.music('menu'); const i = S.track; const go = () => { place(i); parade(); show('title'); }; loaded === i ? go() : wait('Getting the road ready', go); }
function parade() { demo = true; R = newRace(T, { players: [], pace: 'quick', laps: 99, seed: 3 + loaded }); for (let k = 0; k < 120 * 9; k++) step(R); R.events.length = 0; R.day = .08; cams = [{}]; uis = []; clock = 0; }

// the garage
function garage(who = 0) { picking = who; demo = 'garage'; const e = who ? S.easy2 : S.easy; $('easy').checked = e; $('full').checked = !e; $('who').textContent = mode === 'duo' ? `Player ${who + 1}, how do you want to drive?` : 'How do you want to drive?'; $('carok').textContent = mode === 'duo' && !who ? 'Player 2 next' : mode === 'cup' ? 'See the five tracks' : 'Choose a track'; car(0); show('garage'); }
function car(d) { const k = picking ? 'car2' : 'car'; S[k] = mod(S[k] + d, CARS.length); if (mode === 'duo' && picking && S.car2 === S.car) S.car2 = mod(S.car2 + (d || 1), CARS.length); const c = CARS[S[k]]; $('cname').textContent = c.name; $('cnote').textContent = c.note; const w = (v, a, b) => 28 + 72 * clamp((v - a) / (b - a)) + '%'; $('s0').style.width = w(c.top, 50, 53.5); $('s1').style.width = w(c.acc, 14.5, 17.5); $('s2').style.width = w(c.turn, 1.9, 2.16); save(); }
// the track list
function list() {
  const cu = mode === 'cup'; $('thead').textContent = cu ? 'Five races, one cup' : mode === 'trial' ? 'Beat the clock' : 'Choose a track'; $('paces').hidden = mode === 'trial'; $('start').textContent = cu ? 'Start the cup' : 'Start';
  $('list').innerHTML = TRACKS.map((d, i) => { const t = made[i] || (made[i] = build(d)), m = t.map || (t.map = mapOf(t)); let p = ''; for (let k = 0; k < t.N; k += 5) { const q = m.f(t.x[k], t.z[k]); p += (k ? 'L' : 'M') + (q[0] * 88).toFixed(1) + ' ' + (q[1] * 88).toFixed(1); } const s = m.f(t.x[0], t.z[0]), b = S.best[d.id]; const h = Math.max(46, m.h * 88 + 12); return `<li><button data-track="${i}" aria-pressed="${!cu && i === S.track}"${cu ? ' disabled' : ''}><svg viewBox="-54 ${-h / 2} 108 ${h}" aria-hidden="true"><path d="${p}Z" fill="none" stroke="currentColor" stroke-width="6.5" stroke-linejoin="round"/><circle cx="${s[0] * 88}" cy="${s[1] * 88}" r="5.5" fill="#ff6a3d" stroke="#fffdf4" stroke-width="2.2"/></svg><h3>${cu ? i + 1 + '. ' : ''}${d.name}</h3><span>${d.level}. ${d.note}.</span><em>${b ? 'Best ' + time(b) : ''}</em></button></li>`; }).join('');
  for (const p of all('[name=pace]')) p.checked = p.value === S.pace; show('tracks');
}

function start() {
  const i = cup ? cup.i : S.track; paused = false; $('pause').hidden = true; const go = () => {
    place(i); demo = false; const duo = mode === 'duo', trial = mode === 'trial'; const players = duo ? [{ car: S.car, easy: S.easy }, { car: S.car2, easy: S.easy2 }] : [{ car: S.car, easy: S.easy }];
    R = newRace(T, { players, pace: S.pace, rivals: trial ? 0 : duo ? 4 : 5, seed: (Math.random() * 1e6) | 0 }); const me = R.cars.filter((c) => c.player >= 0).sort((a, b) => a.player - b.player); cams = me.map((c) => ({ c, h: c.h, x: c.x, y: c.y, z: c.z, shake: 0, fov: 1 })); puffs = []; acc = 0; overAt = 0; keys.clear(); fresh.clear(); pad.x = 0; pad.boost = pad.slide = pad.brake = false; tape = trial ? [] : null; ghost = null;
    if (trial) try { ghost = JSON.parse(localStorage.getItem('sunlap-ghost-' + T.def.id)); } catch (e) { ghost = null; }
    uis = me.map((c, k) => ({ touch: touch && !duo, map: T.map, msg: null, hint: hints(c, k, duo), trial, best: S.best[T.def.id], boostKey: duo ? (k ? 'Enter' : c.easy ? 'Space' : 'E') : c.easy ? 'Space' : 'X', small: duo && H < 620 }));
    SND.music(T.def.id); SND.mood(0); show('race'); };
  loaded === i ? go() : wait('Off to ' + TRACKS[i].name, go);
}
function hints(c, k, duo) {
  if (touch && !duo) return c.easy ? ['Left side: steer', 'Catch the suns, then press Boost'] : ['The car goes by itself', 'Hold Slide in a bend, let go for a push'];
  if (duo) return k ? (c.easy ? ['Player 2: arrows to steer, Enter to boost'] : ['Player 2: arrows to drive', 'Slash to slide, Enter to boost']) : c.easy ? ['Player 1: A and D to steer, Space to boost'] : ['Player 1: W A S D to drive', 'Space to slide, E to boost'];
  return c.easy ? ['Left and right arrows to steer', 'Catch the suns, then press Space to boost'] : ['Arrows to drive, X to boost', 'Hold Space in a bend, let go for a push'];
}
const tell = (u, s, size = 90, t = 1.6, c, y) => { u.msg = { s, size, t, max: t, c, y }; };

function finish() {
  const me = R.cars.find((c) => c.player === 0), names = new Map(R.cars.map((c) => [c, c.player < 0 ? c.spec.name : mode === 'duo' ? `Player ${c.player + 1}` : 'You'])), id = T.def.id; let head = '', note = '';
  if (mode === 'trial') { const old = S.best[id]; if (!old || me.done < old) { S.best[id] = me.done; head = old ? 'New best time!' : 'First time set!'; note = old ? `${time(old - me.done)} faster than before. Race your own ghost next.` : 'Race again to chase your own ghost.'; try { localStorage.setItem('sunlap-ghost-' + id, JSON.stringify({ car: me.model, p: tape })); } catch (e) { /* full */ } } else { head = time(me.done); note = `${time(me.done - old)} behind your best.`; } }
  else if (mode === 'duo') { const w = R.order.find((c) => c.player >= 0); head = `Player ${w.player + 1} wins!`; note = 'Swap cars and go again?'; }
  else { head = me.rank === 1 ? 'You won!' : `You came ${nth(me.rank)}`; const old = S.best[id]; if (!old || me.done < old) { S.best[id] = me.done; note = `Your fastest race on ${T.def.name}: ${time(me.done)}.`; } else note = `Your time was ${time(me.done)}. Your best is ${time(old)}.`; }
  let rows = R.order.map((c, i) => ({ me: c.player >= 0, n: names.get(c), a: c.done ? time(c.done) : 'still racing', b: '', i }));
  if (mode === 'trial') rows = me.times.map((t, i) => ({ n: `Lap ${i + 1}`, a: time(t), b: '', i, me: t === Math.min(...me.times) }));
  $('again').textContent = 'Race again'; $('other').hidden = false;
  if (cup) { R.order.forEach((c, i) => { cup.p[c.model] = (cup.p[c.model] || 0) + POINTS[i]; rows[i].b = '+' + POINTS[i]; }); cup.i++; $('other').hidden = true;
    if (cup.i < TRACKS.length) { $('again').textContent = 'Next: ' + TRACKS[cup.i].name; const r = standings(); note = `Race ${cup.i} of 5. You are ${nth(r.findIndex((q) => q.me) + 1)} in the cup with ${cup.p[S.car]} points.`; } else { const r = standings(), at = r.findIndex((q) => q.me) + 1; head = at === 1 ? 'You won the cup!' : `${nth(at)} in the cup`; note = at === 1 ? 'Five races from sunrise to night, and you beat them all.' : `${r[0].n} took it with ${r[0].pts} points.`; rows = r.map((q, i) => ({ me: q.me, n: q.n, a: '', b: q.pts + ' pts', i })); $('again').textContent = 'Another cup'; if (at < 4) confetti(R.cars.find((c) => c.player === 0), 120); } }
  $('rhead').textContent = head; $('note').textContent = note; $('rlist').innerHTML = rows.map((r) => `<li class="${r.me ? 'me' : ''}"><b>${r.i + 1}</b><span>${r.n}</span><span>${r.a}</span><span>${r.b}</span></li>`).join(''); save(); show('results');
}
const standings = () => CARS.map((c, i) => ({ n: i === S.car ? 'You' : c.name, me: i === S.car, pts: cup.p[i] || 0 })).sort((a, b) => b.pts - a.pts || b.me - a.me);

// CONTROLS
// fresh: keys pressed since the last step, so that a very quick tap still counts
const keys = new Set(), fresh = new Set(), pad = { x: 0, boost: false, slide: false, brake: false }, USED = new Set(['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space', 'Slash', 'Enter']);
addEventListener('keydown', (e) => { if (e.ctrlKey || e.metaKey || e.altKey) return; if (screen === 'race') { if (USED.has(e.code)) e.preventDefault(); if (e.repeat) return; keys.add(e.code); fresh.add(e.code); if (e.code === 'KeyP' || e.code === 'Escape') halt(); if (e.code === 'KeyC') { S.cam = (S.cam + 1) % 3; save(); } if (e.code === 'KeyM') toggle('sound'); } else if (e.repeat) return; else if (screen === 'pause' && (e.code === 'Escape' || e.code === 'KeyP')) { e.preventDefault(); go(); } else if (screen === 'garage' && !(e.target.type === 'radio')) { if (e.code === 'ArrowLeft') car(-1), SND.play('tap'); if (e.code === 'ArrowRight') car(1), SND.play('tap'); } });
addEventListener('keyup', (e) => { if (screen === 'race' && USED.has(e.code)) e.preventDefault(); keys.delete(e.code); }); addEventListener('blur', () => { keys.clear(); halt(); });
document.addEventListener('visibilitychange', () => { if (document.hidden) { halt(); SND.sleep(true); } else SND.sleep(false); });
const down = (...k) => k.some((q) => keys.has(q) || fresh.has(q)) ? 1 : 0;
function control(c) {
  const k = c.ctl, duo = mode === 'duo', p = c.player; let l, r, u, d, sl, bo;
  if (!duo) { l = down('ArrowLeft', 'KeyA'); r = down('ArrowRight', 'KeyD'); u = down('ArrowUp', 'KeyW'); d = down('ArrowDown', 'KeyS'); sl = down('Space'); bo = down('KeyX', 'KeyE', 'Enter'); } else if (!p) { l = down('KeyA'); r = down('KeyD'); u = down('KeyW'); d = down('KeyS'); sl = down('Space'); bo = down('KeyE', 'KeyX'); } else { l = down('ArrowLeft'); r = down('ArrowRight'); u = down('ArrowUp'); d = down('ArrowDown'); sl = down('Slash', 'Period'); bo = down('Enter', 'NumpadEnter'); }
  let x = r - l; if (touch && !duo) { x = x || pad.x; d = d || pad.brake; sl = sl || pad.slide; bo = bo || pad.boost || down('Pad'); u = u || !d; }
  k.boost = !!bo || (c.easy && !!sl && !(duo && p)); if (c.easy) { k.input = x; k.stop = !!d; } else { k.steer = x; k.gas = u ? 1 : 0; k.brake = d ? 1 : 0; k.drift = !!sl; }
}
const setTouch = (e) => { const t = e.pointerType === 'touch'; if (t !== touch && (t || e.pointerType === 'mouse')) { touch = t; $('two').hidden = t; if (screen === 'race') { $('touch').hidden = !t || mode === 'duo'; for (const u of uis) u.touch = t && mode !== 'duo'; } } }; addEventListener('pointerdown', setTouch, true);
{ const P = $('pad'), move = (e) => { const b = P.getBoundingClientRect(), v = clamp((e.clientX - b.left - b.width / 2) / (b.width * .3), -1, 1); pad.x = Math.abs(v) < .16 ? 0 : v; P.dataset.d = Math.sign(pad.x); }, up = () => { pad.x = 0; P.dataset.d = 0; }; P.addEventListener('pointerdown', (e) => { e.preventDefault(); try { P.setPointerCapture(e.pointerId); } catch (x) { /* fine */ } P.dataset.on = 1; move(e); }); P.addEventListener('pointermove', (e) => { if (P.dataset.on === '1') move(e); }); for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) P.addEventListener(n, () => { P.dataset.on = 0; up(); }); }
for (const [id, k] of [['bb', 'boost'], ['bd', 'slide'], ['bs', 'brake']]) { const b = $(id); b.addEventListener('pointerdown', (e) => { e.preventDefault(); pad[k] = true; if (k === 'boost') fresh.add('Pad'); b.classList.add('on'); }); for (const n of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(n, () => { pad[k] = false; b.classList.remove('on'); }); }
document.addEventListener('contextmenu', (e) => { if (screen === 'race') e.preventDefault(); }); document.addEventListener('touchmove', (e) => { if (screen === 'race') e.preventDefault(); }, { passive: false });

function halt() { if (screen !== 'race' || overAt) return; paused = true; SND.idle(); const k = mode === 'duo' ? [['Player 1', 'W A S D, Space, E'], ['Player 2', 'Arrows, slash, Enter']] : touch ? (S.easy ? [['Steer', 'Left or right side of the pad'], ['Boost', 'Spends one full sun']] : [['Steer', 'Left or right side of the pad'], ['Slide', 'Hold in a bend, let go for a push'], ['Boost', 'Spends one full sun']]) : S.easy ? [['Steer', 'Left and right arrows'], ['Boost', 'Space, spends one full sun'], ['Camera', 'C']] : [['Drive', 'Arrows, or W A S D'], ['Slide', 'Hold Space in a bend, let go for a push'], ['Boost', 'X, spends one full sun'], ['Camera', 'C']]; $('keys').innerHTML = k.map(([a, b]) => `<dt>${a}</dt><dd>${b}</dd>`).join(''); show('pause'); $('snd').hidden = $('mus').hidden = false; }
function go() { paused = false; last = 0; show('race'); }
function toggle(k) { S[k] = !S[k]; SND.on[k] = S[k]; SND.init(); SND.levels(); $(k === 'sound' ? 'snd' : 'mus').setAttribute('aria-pressed', S[k]); save(); }
const click = (el, fn) => el.addEventListener('click', (e) => { SND.init(); SND.play('tap'); fn(e); });
for (const b of all('[data-mode]')) click(b, () => { mode = b.dataset.mode; cup = null; garage(0); }); for (const b of all('[data-back]')) click(b, () => { if (screen === 'tracks') garage(mode === 'duo' ? 1 : 0); else if (picking) garage(0); else { demo = true; show('title'); } }); for (const b of all('[data-home]')) click(b, home);
click($('prev'), () => car(-1)); click($('nextcar'), () => car(1)); click($('carok'), () => (mode === 'duo' && !picking ? garage(1) : list())); for (const r of all('[name=drive]')) r.addEventListener('change', () => { S[picking ? 'easy2' : 'easy'] = $('easy').checked; save(); }); for (const r of all('[name=pace]')) r.addEventListener('change', () => { S.pace = r.value; save(); });
click($('list'), (e) => { const b = e.target.closest('[data-track]'); if (!b || b.disabled) return; S.track = +b.dataset.track; for (const q of all('[data-track]')) q.setAttribute('aria-pressed', q === b); save(); });
click($('start'), () => { cup = mode === 'cup' ? { i: 0, p: {} } : null; start(); }); click($('again'), () => { if (cup && cup.i >= TRACKS.length) cup = { i: 0, p: {} }; start(); }); click($('other'), list); click($('resume'), go); click($('restart'), start); click($('stop'), halt); $('snd').addEventListener('click', () => toggle('sound')); $('mus').addEventListener('click', () => toggle('music')); $('snd').setAttribute('aria-pressed', S.sound); $('mus').setAttribute('aria-pressed', S.music); $('two').hidden = coarse;

// SPARKS, SMOKE AND PAPER
const puff = (o) => { if (puffs.length > 420) puffs.shift(); puffs.push({ vx: 0, vy: 0, vz: 0, k: 0, a: .5, s: .5, life: .5, c: [1, 1, 1], drag: 1, fall: 0, ...o, max: o.life || .5 }); }, rnd = (a) => (Math.random() - .5) * 2 * a;
const DUST = { saltmarsh: [.86, .76, .55], windmill: [.62, .55, .32], copper: [.85, .5, .3], snowbell: [.95, .97, 1], lantern: [.7, .7, .72] };
function trail(c, dt) {
  const s = Math.sin(c.h), k = Math.cos(c.h), at = (l, f) => [c.x + k * l + s * f, c.y, c.z - s * l + k * f], out = Math.abs(c.lat) - T.hw[c.i] > .2, n = (rate) => Math.random() < rate * dt;
  if (!c.air && c.drift) { const q = c.charge * (c.spec.slide || 1), hot = q > 1.9 ? [1, .35, .75] : q > .75 ? [1, .75, .15] : null; for (const l of [-.8, .8]) { const p = at(l, -1.5); if (n(45)) puff({ x: p[0], y: p[1] + .3, z: p[2], vx: c.vx * .25 + rnd(1.5), vz: c.vz * .25 + rnd(1.5), vy: 1, s: 1.5, grow: .35, life: .7, a: .34, c: [.92, .92, .94] }); if (hot && n(60)) puff({ x: p[0], y: p[1] + .15, z: p[2], vx: c.vx * .7 + rnd(3), vz: c.vz * .7 + rnd(3), vy: 2 + Math.random() * 3, fall: 12, s: .17, life: .3, a: 1, c: hot, hot: 1 }); } }
  if (out && !c.air && Math.abs(c.vf) > 9 && n(38)) { const p = at(rnd(.9), -1.6); puff({ x: p[0], y: p[1] + .25, z: p[2], vx: c.vx * .3 + rnd(1.5), vz: c.vz * .3 + rnd(1.5), vy: 1.6, s: 1.8, grow: .35, life: .8, a: .45, c: DUST[T.def.id] }); }
  if (c.boost > 0) for (const l of [-.35, .35]) if (n(95)) { const p = at(l, -2.2); puff({ x: p[0], y: p[1] + .62, z: p[2], vx: c.vx * .75 + rnd(1), vz: c.vz * .75 + rnd(1), vy: .8, s: .5, grow: .35, life: .22, a: .95, c: Math.random() < .5 ? [1, .85, .35] : [1, .5, .15], hot: 1 }); }
}
function confetti(c, n = 60) { const P = [[1, .81, .2], [1, .42, .3], [.3, .8, .85], [1, 1, .95], [.6, .4, .8], [.4, .8, .4]], s = Math.sin(c.h), k = Math.cos(c.h); for (let i = 0; i < n; i++) puff({ x: c.x + s * 12 + rnd(9), y: c.y + 5 + Math.random() * 6, z: c.z + k * 12 + rnd(9), vx: c.vx * .5 + rnd(4), vz: c.vz * .5 + rnd(4), vy: 3 + Math.random() * 5, fall: 5, drag: .4, s: .16 + Math.random() * .12, k: 3, life: 2.6 + Math.random() * 1.6, a: 1, c: P[i % 6], spin: rnd(7), r: rnd(3) }); }
const heard = (c) => { let m = 0; for (const q of cams) m = Math.max(m, q.c === c ? 1 : clamp(1 - Math.hypot(q.c.x - c.x, q.c.z - c.z) / 60) * .6); return m; };
function events() {
  for (const e of R.events) {
    const c = e.car, me = c && c.player >= 0 && !demo, u = me ? uis[c.player] : null, cam = me ? cams[c.player] : null, v = c && !demo ? heard(c) : 0;
    if (demo) continue;
    if (e.type === 'count') { for (const q of uis) tell(q, String(e.n), 170, .95); SND.play('count'); } else if (e.type === 'go') { for (const q of uis) { tell(q, 'Go!', 180, 1.1, '#ffcf33'); } SND.play('go'); }
    else if (e.type === 'drop') { puff({ x: e.drop.x, y: e.drop.y, z: e.drop.z, k: 5, s: 1.5, grow: .3, life: .26, a: .7, c: [1, .85, .3] }); for (let i = 0; i < 5; i++) puff({ x: e.drop.x, y: e.drop.y, z: e.drop.z, vx: c.vx * .8 + rnd(5), vz: c.vz * .8 + rnd(5), vy: 2 + rnd(3), fall: 8, s: .2, life: .4, a: 1, c: [1, .85, .3], hot: 1 }); if (me) SND.play('drop'); }
    else if (e.type === 'boost' || e.type === 'slideboost' || e.type === 'pad') { if (v > .2) SND.play(e.type, v); if (cam) cam.kick = 1; }
    else if (e.type === 'bump' || e.type === 'wall') { const h = clamp(e.hit / 16); if (v > .1) SND.play(e.type, v * h + .1); for (const q of cams) if (q.c === c || q.c === e.other) q.shake = Math.max(q.shake, h * .6); const l = e.side || 0, s = Math.sin(c.h), k = Math.cos(c.h); for (let i = 0; i < 4 + h * 8; i++) puff({ x: c.x - k * l * 1.1 + rnd(.5), y: c.y + .6, z: c.z + s * l * 1.1 + rnd(.5), vx: c.vx * .6 + rnd(5), vz: c.vz * .6 + rnd(5), vy: 2 + Math.random() * 3, fall: 13, s: .13, life: .4, a: 1, c: [1, .8, .4], hot: 1 }); }
    else if (e.type === 'land') { if (v > .2) SND.play('land', v); if (cam) cam.shake = Math.max(cam.shake, .3); for (let i = 0; i < 9; i++) puff({ x: c.x + rnd(1), y: c.y + .2, z: c.z + rnd(1), vx: c.vx * .4 + rnd(4), vz: c.vz * .4 + rnd(4), vy: 1.2, s: 1.4, grow: .4, life: .5, a: .3, c: [.9, .88, .84] }); } else if (e.type === 'jump' && me) SND.play('jump'); else if (e.type === 'back' && me) SND.play('back');
    else if (e.type === 'lap' && me) { const lastLap = e.n === R.laps; tell(u, lastLap ? 'Last lap!' : `Lap ${e.n}`, 96, 1.7, lastLap ? '#ffcf33' : undefined, .34); SND.play(lastLap ? 'last' : 'lap'); }
    else if (e.type === 'finish' && me) { const first = R.order.filter((q) => q.player >= 0 && q.done).length === 1; tell(u, mode === 'trial' ? time(c.done) : e.rank === 1 ? 'You won!' : nth(e.rank) + ' place', 130, 3, '#ffcf33', .36); if (mode !== 'trial' ? e.rank <= 3 : true) confetti(c, 90); if (first) SND.play(e.rank <= 3 ? 'win' : 'end'); }
    else if (e.type === 'over') overAt = clock + 2.8;
  }
  R.events.length = 0;
}

// CAMERAS
const spotO = { i: 0, f: 0, lat: 0 };
function chase(q, dt, asp) {
  const c = q.c, a = q.a, x = lerp(c.px, c.x, a), y = lerp(c.py, c.y, a), z = lerp(c.pz, c.z, a), h = c.ph + angle(c.h - c.ph) * a; q.cx = x; q.cy = y; q.cz = z; q.ch = h;
  const near = S.cam === 1, hood = S.cam === 2; if (c.done) { q.spin = (q.spin || 0) + dt * .55; const w = h + Math.PI * .8 + q.spin, e = [x + Math.sin(w) * 8.5, y + 2.7, z + Math.cos(w) * 8.5]; q.eye = q.eye.map((v, i) => lerp(v, e[i], 1 - Math.exp(-dt * 3))); q.eye[1] = Math.max(q.eye[1], ground(c, q.eye) + 1.2); q.tgt = [x, y + .9, z]; q.fov = lerp(q.fov, .95, dt * 2); return; }
  q.h += angle(h - q.h) * (1 - Math.exp(-dt * (c.drift ? 4.2 : 7.5))); q.kick = Math.max(0, (q.kick || 0) - dt * 1.2); q.y = q.y + (y - q.y) * (1 - Math.exp(-dt * (c.air ? 5 : 13)));
  const v = clamp(c.vf / 60), s = Math.sin(q.h), k = Math.cos(q.h), d = (near ? 5.6 : 7.7) + v * .9 + (c.boost > 0 && !calm ? .9 : 0), up = near ? 2.3 : 3.35; q.dist = lerp(q.dist || d, d, 1 - Math.exp(-dt * 4)); q.shake = Math.max(0, q.shake - dt * 2.2); const sh = calm ? 0 : q.shake ** 2 * .7, j = () => rnd(sh);
  if (hood) { const s1 = Math.sin(h - c.slip * .5), k1 = Math.cos(h - c.slip * .5); q.eye = [x + s1 * .5, y + 1.75 + j(), z + k1 * .5]; q.tgt = [x + s1 * 20, y + 1.2 + c.pitch * 18, z + k1 * 20]; } else { const e = [x - s * q.dist + j(), q.y + up + j(), z - k * q.dist + j()]; e[1] = Math.max(e[1], ground(c, e) + 1.5); q.eye = e; q.tgt = [x + s * 6.5, q.y + 1.35 + clamp(c.pitch, -.2, .2) * 5, z + k * 6.5]; }
  q.fov = lerp(q.fov, (asp < .9 ? .92 : 1) + v * .17 + (c.boost > 0 ? .15 : 0) * (calm ? .3 : 1), 1 - Math.exp(-dt * 4));
}
function ground(c, e) { locate(T, e[0], e[2], c.i, spotO); return height(T, spotO.i, spotO.f, clamp(spotO.lat, -T.hw[spotO.i] - T.edge[spotO.i], T.hw[spotO.i] + T.edge[spotO.i])); }
function shape(c, a, extra) { const x = lerp(c.px, c.x, a), y = lerp(c.py, c.y, a), z = lerp(c.pz, c.z, a); return { model: c.model, x, y, z, gy: height(T, c.i, c.f, c.lat), h: c.ph + angle(c.h - c.ph) * a, pitch: c.pitch || 0, roll: c.roll || 0, slip: c.slip, steer: c.st, spin: c.spin || 0, squash: c.squash || 0, hop: c.hop, lift: clamp((c.ctl.gas ? 1 : 0) * .02 + (c.boost > 0 ? .035 : 0) - (c.ctl.brake > .1 ? .045 : 0), -.05, .05), lean: -c.st * clamp(c.vf / 50) * .07, brake: c.ctl.brake > .1, ...extra }; }

// title and garage pictures
function show3(t) {
  if (demo === 'garage') { const i = mod(-9, T.N), h = Math.atan2(T.tx[i], T.tz[i]), y = height(T, i, 0, 0), w = h + .75 + (calm ? 0 : Math.sin(t * .35) * .5), wide = W / H > 1.15, d = wide ? 7.4 : 8.6, model = picking ? S.car2 : S.car, x = T.x[i], z = T.z[i]; return { eye: [x + Math.sin(w) * d, y + 2.5, z + Math.cos(w) * d], target: [x, y + .75, z], fov: .82, off: wide ? [.42, H < 500 ? .02 : .06] : [0, .45], focus: [x, y, z], cars: [{ model, x, y, z, gy: y, h, pitch: 0, roll: 0, slip: 0, steer: .35, spin: 0, squash: 0, hop: 0, lift: 0, lean: 0, mine: 1 }], day: .16 }; }
  const c = R.order[1], q = cams[0], shot = Math.floor(t / 7) % 3, a = clamp(acc / DT), x = lerp(c.px, c.x, a), y = lerp(c.py, c.y, a), z = lerp(c.pz, c.z, a); q.h = q.h === undefined ? c.h : q.h + angle(c.h - q.h) * .04; const w = q.h + [2.55, .55, -2.3][shot], d = [9, 8, 11][shot], e = [x + Math.sin(w) * d, y + [2.6, 1.6, 4.4][shot], z + Math.cos(w) * d]; e[1] = Math.max(e[1], ground(c, e) + 1.1); return { eye: e, target: [x, y + 1, z], fov: .95, off: W / H > 1.15 ? [.3, -.08] : [0, -.12], focus: [x, y, z], cars: null, day: (t / 75 + .06) % 1 };
}

// THE LOOP
function size() { const dpr = globalThis.devicePixelRatio || 1; W = innerWidth; H = innerHeight; scale = Math.min(dpr, 2) * quality; view.width = Math.max(2, Math.round(W * scale)); view.height = Math.max(2, Math.round(H * scale)); const d = Math.min(dpr, 2); hc.width = Math.round(W * d); hc.height = Math.round(H * d); hc.d = d; const cs = getComputedStyle(document.documentElement), n = (k) => parseFloat(cs.getPropertyValue(k)) || 0; size.inset = [n('--st'), n('--sr'), n('--sb'), n('--sl')]; for (const u of uis) u.small = mode === 'duo' && H < 620; }
addEventListener('resize', size);
let last = 0, slow = 0, count = 0, first = 0, steady = false;
function frame(now) {
  requestAnimationFrame(frame); const raw = last ? (now - last) / 1000 : 1 / 60; last = now; const dt = clamp(raw, .001, .05); SND.tick(); if (!V || !T || screen === 'load') return; if (!W) size();
  // too slow? draw fewer dots, then drop the shadows
  if (raw < .2 && !steady) { slow += raw; if (++count >= 50) { const avg = slow / count; slow = count = 0; if (avg > .0225 && !document.hidden) { first = first || avg; if (quality > .56) { quality = Math.max(.55, quality * .84); V.far = 430; size(); } else if (V.shadows) V.shadows = false; else { steady = true; if (avg > first * .93) { quality = 1; V.far = 0; V.shadows = true; size(); } } } } } // no gain at all means the screen itself is slow, as in a phone's low power mode, so put the detail back
  const live = !paused && screen !== 'pause'; if (live) { clock += dt; acc = Math.min(acc + dt, .06); while (acc >= DT) { acc -= DT; if (demo === true && R.t < 1) R.t = 1; if (demo !== 'garage') { if (!demo) for (const c of R.cars) if (c.player >= 0 && !c.done) control(c); fresh.clear(); step(R); record(); } for (const c of R.cars) c.spin = ((c.spin || 0) + c.vf * DT / .43) % TAU; } if (R.events.length) events(); }
  for (const p of puffs) if (live) { p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.vy -= p.fall * dt; const d = Math.exp(-p.drag * dt); p.vx *= d; p.vz *= d; if (p.k === 3) { p.r += p.spin * dt; p.vy = Math.max(p.vy, -2.2); } } if (puffs.length && puffs[0].life <= 0) puffs = puffs.filter((p) => p.life > 0);
  const px = view.width, py = view.height, base = { id: T.def.id, time: clock, puffs, track: T, fall: T.def.id === 'snowbell' }; g2.setTransform(1, 0, 0, 1, 0, 0); g2.clearRect(0, 0, hc.width, hc.height);
  if (demo) { const s = show3(clock); if (demo === true && R.order.length) { const a = acc / DT; s.cars = R.cars.map((c) => shape(c, a)); } V.draw({ ...s, rect: [0, 0, px, py] }, { ...base, day: s.day, cars: s.cars, drops: demo === true ? R.drops : [] }); return; }
  const a = clamp(acc / DT), n = cams.length, gc = ghostCar(); if (live) for (const c of R.cars) if (Math.hypot(c.x - cams[0].c.x, c.z - cams[0].c.z) < 120 || n > 1) trail(c, dt);
  cams.forEach((q, i) => {
    const rect = n === 1 ? [0, 0, px, py] : [0, i ? 0 : Math.ceil(py / 2), px, Math.floor(py / 2)]; q.a = a; if (live || !q.eye) chase(q, dt, rect[2] / rect[3]);
    const cars = R.cars.map((c) => shape(c, a, { mine: c === q.c, hide: c === q.c && S.cam === 2 && !c.done })); if (gc) cars.push(gc); const s = Math.sin(q.ch), k = Math.cos(q.ch), p = q.c.pitch || 0;
    V.draw({ eye: q.eye, target: q.tgt, fov: q.fov, off: W < H && !q.c.done ? [0, .14] : null, rect, focus: [q.cx, q.cy, q.cz], head: { p: [q.cx + s * 2, q.cy + .95, q.cz + k * 2], d: [s * .995, p - .055, k * .995] } }, { ...base, day: R.day, cars, drops: R.drops });
  });
  const d = hc.d; g2.setTransform(d, 0, 0, d, 0, 0); cams.forEach((q, i) => { const u = uis[i], box = n === 1 ? [0, 0, W, H] : [0, i ? H / 2 : 0, W, H / 2]; if (u.msg && live) u.msg.t -= dt; u.inset = size.inset; u.full = H; u.ghost = gc; if (R.t > 5) u.hint = null; if (q.c.wrong > 1.2 && !(u.msg && u.msg.t > 0)) tell(u, 'Turn around', 80, .5, '#ffcf33'); if (screen !== 'results' && !(q.c.done && overAt && clock > overAt)) hud(g2, box, R, q.c, u); });
  if (n > 1) { g2.fillStyle = '#fffdf4'; g2.fillRect(0, H / 2 - 2, W, 4); }
  if (touch && n === 1) { const c = cams[0].c; $('bb').classList.toggle('full', c.sun >= 1); $('bd').hidden = $('bs').hidden = c.easy; }
  if (live && !document.hidden) { const me = cams.map((q) => ({ speed: Math.abs(q.c.vf) + (q.c.rev || 0) * (R.t < 0 ? 9 : 0), gas: q.c.done ? 0 : q.c.ctl.gas, size: ENG[q.c.model], slide: q.c.air ? 0 : (q.c.drift ? .8 : 0) + clamp(Math.abs(q.c.vl || 0) / 14 - .35), side: 0 })), c0 = cams[0].c; const near = R.cars.filter((c) => c.player < 0).map((c) => ({ c, d: Math.min(...cams.map((q) => Math.hypot(c.x - q.c.x, c.z - q.c.z))) })).filter((q) => q.d < 60).sort((p, q) => p.d - q.d).slice(0, 2).map(({ c, d: m }) => ({ speed: c.vf, gas: c.ctl.gas, size: ENG[c.model], d: m, side: n > 1 ? 0 : clamp((-(c.x - c0.x) * Math.cos(c0.h) + (c.z - c0.z) * Math.sin(c0.h)) / 12, -1, 1) })); if (screen === 'race') SND.drive(me, near); else SND.idle(); SND.mood(R.day, R.cars.some((c) => c.player >= 0 && c.lap === R.laps - 1)); }
  if (overAt && clock > overAt && screen === 'race') finish();
}
const ENG = [1.25, 1.02, .8, .74, .95, 1.1];
// time trial: remember the drive ten times a second, and play the best one back as a see-through car
function record() { if (!tape || R.t < 0) return; const c = R.cars[0]; if (c.done) return; while (tape.length / 4 <= R.t * 10) tape.push(Math.round(c.x * 20), Math.round(c.y * 20), Math.round(c.z * 20), Math.round(c.h * 200)); }
function ghostCar() { if (!ghost || !ghost.p || R.t < 0) return null; const f = R.t * 10, i = Math.floor(f) * 4, p = ghost.p, u = f % 1; if (i + 7 >= p.length) return null; const l = (k, s) => lerp(p[i + k], p[i + 4 + k], u) / s, y = l(1, 20); return { model: CARS[ghost.car] ? ghost.car : 0, x: l(0, 20), y, z: l(2, 20), gy: y, h: p[i + 3] / 200 + angle((p[i + 7] - p[i + 3]) / 200) * u, pitch: 0, roll: 0, slip: 0, steer: 0, spin: f, squash: 0, hop: 0, ghost: 1 }; }

if (!V) { $('lhead').textContent = 'Sunlap needs 3D graphics'; $('lnote').textContent = 'This browser has them turned off. Try another browser, or update this one.'; } else { view.addEventListener('webglcontextlost', (e) => { e.preventDefault(); $('lhead').textContent = 'The picture stopped'; $('lnote').textContent = 'Reload the page to carry on.'; halt(); show('load'); }); size(); setTimeout(() => { place(S.track); parade(); SND.music('menu'); show('title'); requestAnimationFrame(frame); }, 40); }
globalThis.__sunlap = { get R() { return R; }, get screen() { return screen; }, get T() { return T; }, get cams() { return cams; }, get clock() { return clock; }, V, S, get touch() { return touch; }, get mode() { return mode; } };
