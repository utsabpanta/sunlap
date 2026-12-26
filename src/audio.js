// Engines, tyres, sparkles and music, all made by the browser from numbers. No recordings.
import { clamp, lerp } from './util.js';
let ac = null, out, fx, mus, comp, noiseBuf; export const on = { sound: true, music: true };
export function init() {
  if (ac) { if (ac.state !== 'running') ac.resume(); return; }
  const C = globalThis.AudioContext || globalThis.webkitAudioContext; if (!C) return; try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) { /* older phones */ }
  ac = new C(); comp = ac.createDynamicsCompressor(); comp.connect(ac.destination); out = ac.createGain(); out.gain.value = .8; out.connect(comp); fx = ac.createGain(); fx.connect(out); mus = ac.createGain(); mus.connect(out); levels();
  noiseBuf = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  if (ac.state === 'suspended') ac.resume();
}
export function levels() { if (!ac) return; fx.gain.setTargetAtTime(on.sound ? 1 : 0, ac.currentTime, .05); mus.gain.setTargetAtTime(on.music ? .5 : 0, ac.currentTime, .1); }
export const sleep = (s) => { if (!ac) return; if (s) ac.suspend(); else ac.resume(); };
const pan = (p) => { if (!ac.createStereoPanner) return null; const n = ac.createStereoPanner(); n.pan.value = clamp(p, -1, 1); return n; };

// one engine: two rough notes and a low hum through a filter
class Engine {
  constructor(v) { this.a = ac.createOscillator(); this.b = ac.createOscillator(); this.c = ac.createOscillator(); this.f = ac.createBiquadFilter(); this.g = ac.createGain(); this.a.type = 'sawtooth'; this.b.type = 'square'; this.c.type = 'triangle'; this.b.detune.value = 9; this.f.type = 'lowpass'; this.f.Q.value = 2; this.g.gain.value = 0; const h = ac.createGain(); h.gain.value = .35; this.a.connect(this.f); this.b.connect(h); h.connect(this.f); this.c.connect(this.f); this.p = pan(0); this.f.connect(this.g); if (this.p) { this.g.connect(this.p); this.p.connect(fx); } else this.g.connect(fx); this.v = v; for (const o of [this.a, this.b, this.c]) o.start(); }
  set(speed, gas, vol, size, side) { const t = ac.currentTime, gears = [0, 13, 24, 35, 46, 75]; let g = 1; while (g < 5 && speed > gears[g]) g++; const r = clamp((speed - gears[g - 1]) / (gears[g] - gears[g - 1])), rpm = lerp(g === 1 ? .28 : .55, 1, r) + gas * .04, hz = 74 * rpm * size + 26 * size; this.a.frequency.setTargetAtTime(hz, t, .035); this.b.frequency.setTargetAtTime(hz * .5, t, .035); this.c.frequency.setTargetAtTime(hz * 1.5, t, .035); this.f.frequency.setTargetAtTime(260 + rpm * 900 + gas * 700, t, .05); this.g.gain.setTargetAtTime(vol * this.v * (.6 + gas * .4), t, .06); if (this.p) this.p.pan.setTargetAtTime(clamp(side || 0, -1, 1), t, .06); }
  quiet() { this.g.gain.setTargetAtTime(0, ac.currentTime, .08); }
}
let engines = [], skid, wind;
const hiss = (type, f, q) => { const s = ac.createBufferSource(); s.buffer = noiseBuf; s.loop = true; const b = ac.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; const g = ac.createGain(); g.gain.value = 0; s.connect(b); b.connect(g); g.connect(fx); s.start(); return { b, g }; };
// me: the players' cars. near: the closest rivals, each { speed, gas, d (metres away), side }
export function drive(me, near) {
  if (!ac) return; if (!skid) { skid = hiss('bandpass', 1500, 1.6); wind = hiss('lowpass', 500, .4); }
  const all = [...me.map((c) => ({ ...c, vol: me.length > 1 ? .8 : 1 })), ...near.map((c) => ({ ...c, vol: .55 / (1 + (c.d / 9) ** 2) }))]; while (engines.length < all.length) engines.push(new Engine(.1));
  engines.forEach((e, i) => (all[i] ? e.set(all[i].speed, all[i].gas, all[i].vol, all[i].size, all[i].side) : e.quiet()));
  const t = ac.currentTime, sl = Math.max(0, ...me.map((c) => c.slide)), v = Math.max(0, ...me.map((c) => c.speed)); skid.g.gain.setTargetAtTime(clamp(sl) * .085, t, .05); skid.b.frequency.setTargetAtTime(1150 + v * 14, t, .1); wind.g.gain.setTargetAtTime(clamp(v / 60) ** 2 * .09, t, .1); wind.b.frequency.setTargetAtTime(300 + v * 16, t, .1);
}
export function idle() { if (!ac) return; for (const e of engines) e.quiet(); if (skid) { skid.g.gain.setTargetAtTime(0, ac.currentTime, .05); wind.g.gain.setTargetAtTime(0, ac.currentTime, .05); } }

const note = (to, type, f0, f1, at, len, vol, cut) => { const t = Math.max(ac.currentTime, at), o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t + len); g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(vol, t + .008); g.gain.exponentialRampToValueAtTime(.0001, t + len); if (cut) { const b = ac.createBiquadFilter(); b.type = 'lowpass'; b.frequency.setValueAtTime(cut, t); b.frequency.exponentialRampToValueAtTime(Math.max(80, cut * .25), t + len); o.connect(b); b.connect(g); } else o.connect(g); g.connect(to); o.start(t); o.stop(t + len + .02); };
const burst = (to, type, f0, f1, at, len, vol, q = 1) => { const t = Math.max(ac.currentTime, at), s = ac.createBufferSource(), b = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = noiseBuf; s.loop = true; b.type = type; b.Q.value = q; b.frequency.setValueAtTime(f0, t); b.frequency.exponentialRampToValueAtTime(f1, t + len); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0001, t + len); s.connect(b); b.connect(g); g.connect(to); s.start(t, Math.random()); s.stop(t + len + .02); };
let drops = 0, dropAt = 0;
const FX = {
  tap: (t) => note(fx, 'triangle', 520, 760, t, .07, .12), count: (t) => note(fx, 'square', 392, 392, t, .22, .1, 2200), go: (t) => { note(fx, 'square', 784, 784, t, .6, .12, 3600); note(fx, 'square', 988, 988, t, .6, .08, 3600); },
  drop: (t) => { drops = t - dropAt < .7 ? Math.min(7, drops + 1) : 0; dropAt = t; const f = 660 * 2 ** ([0, 2, 4, 7, 9, 12, 14, 16][drops] / 12); note(fx, 'sine', f, f, t, .2, .13); note(fx, 'sine', f * 2, f * 2, t + .02, .16, .05); },
  boost: (t) => { burst(fx, 'bandpass', 500, 3200, t, .8, .3, .8); note(fx, 'sawtooth', 120, 420, t, .5, .1, 1800); }, slideboost: (t) => { burst(fx, 'bandpass', 700, 2600, t, .45, .22, .9); note(fx, 'triangle', 330, 660, t, .25, .1); }, pad: (t) => { burst(fx, 'bandpass', 900, 3600, t, .5, .22, .9); note(fx, 'square', 440, 880, t, .22, .06, 3000); },
  bump: (t, v) => { note(fx, 'sine', 130, 48, t, .18, .3 * v); burst(fx, 'lowpass', 900, 200, t, .14, .28 * v); }, wall: (t, v) => { note(fx, 'sine', 100, 40, t, .2, .32 * v); burst(fx, 'bandpass', 2200, 500, t, .22, .22 * v); }, land: (t) => { note(fx, 'sine', 90, 40, t, .2, .32); burst(fx, 'lowpass', 600, 120, t, .16, .2); }, jump: (t) => note(fx, 'sine', 220, 520, t, .3, .1),
  lap: (t) => [523, 659, 784].forEach((f, i) => note(fx, 'triangle', f, f, t + i * .09, .22, .14)), last: (t) => [523, 659, 784, 1047, 784, 1047].forEach((f, i) => note(fx, 'triangle', f, f, t + i * .09, .24, .15)), win: (t) => [523, 523, 523, 698, 880, 784, 698, 880, 1047].forEach((f, i) => note(fx, 'square', f, f, t + [0, .13, .26, .39, .65, .85, .98, 1.11, 1.3][i], i > 7 ? .9 : .24, .09, 3400)), end: (t) => [440, 523, 659, 523].forEach((f, i) => note(fx, 'triangle', f, f, t + i * .14, .34, .13)), back: (t) => note(fx, 'sine', 300, 600, t, .25, .12),
};
export function play(n, v = 1) { if (ac && on.sound && FX[n]) FX[n](ac.currentTime, clamp(v, .15, 1)); }

// Music. Each place has its own key, chords, beat and tune shape. More voices join as the day goes on.
const hz = (n) => 440 * 2 ** ((n - 69) / 12);
const SONG = {
  menu: { bpm: 100, root: 57, ch: [[0, 4, 7, 11], [5, 9, 12, 16], [2, 5, 9, 12], [7, 11, 14, 17]], tune: '0..2..4.7..4..2.', bass: '0...0...7...0...', beat: 'k...h...s...h...', lead: 'triangle' },
  saltmarsh: { bpm: 128, root: 55, ch: [[0, 4, 7, 9], [5, 9, 12, 14], [9, 12, 16, 19], [7, 11, 14, 16]], tune: '0.2.4..7..4.2...', bass: '0.0.7.0.0.0.5.7.', beat: 'k.h.s.h.k.k.s.h.', lead: 'triangle' },
  windmill: { bpm: 134, root: 50, ch: [[0, 4, 7, 12], [7, 11, 14, 19], [9, 12, 16, 21], [5, 9, 12, 17]], tune: '0.4.7.4.9.7.4.2.', bass: '0..0..7.0..0..5.', beat: 'k..hs..hk..hs.hh', lead: 'square' },
  copper: { bpm: 126, root: 52, ch: [[0, 3, 7, 10], [0, 3, 7, 10], [5, 8, 12, 15], [3, 7, 10, 14]], tune: '0..3.5.3..7.5.3.', bass: '0..00.3.0..00.7.', beat: 'k..kh.s.k.k.h.s.', lead: 'sawtooth' },
  snowbell: { bpm: 138, root: 53, ch: [[0, 4, 7, 11], [9, 12, 16, 19], [5, 9, 12, 16], [7, 11, 14, 17]], tune: '7.4.7.11.7.4.2..', bass: '0.0.0.0.7.7.0.0.', beat: 'k.hhs.hhk.hhs.hh', lead: 'sine' },
  lantern: { bpm: 140, root: 48, ch: [[0, 3, 7, 10], [8, 12, 15, 19], [3, 7, 10, 14], [10, 14, 17, 20]], tune: '0.0.7..10..7.5.3.', bass: '0.00.0.00.00.7.0', beat: 'k.h.k.h.k.h.k.hs', lead: 'square' },
};
let song = null, stepN = 0, nextAt = 0, day = 0, rush = 1;
const steps = (s) => { const r = []; for (let i = 0; i < s.length; i++) r.push(s[i] === '.' ? null : s[i] === '1' && /\d/.test(s[i + 1] || '') ? 10 + +s[++i] : isNaN(s[i]) ? s[i] : +s[i]); while (r.length < 16) r.push(null); return r.slice(0, 16); };
export function music(id) { const s = SONG[id]; if (song && song.id === id) return; song = s ? { ...s, id, t: steps(s.tune), b: steps(s.bass), d: steps(s.beat) } : null; stepN = 0; nextAt = ac ? ac.currentTime + .1 : 0; rush = 1; }
export function mood(d, fast) { day = d; rush = fast ? 1.07 : 1; }
export function tick() {
  if (!ac || !song || !on.music || ac.state !== 'running') return; if (nextAt < ac.currentTime - .3) nextAt = ac.currentTime + .05;
  while (nextAt < ac.currentTime + .14) {
    const len = 15 / song.bpm / rush, i = stepN % 16, bar = Math.floor(stepN / 16), c = song.ch[bar % 4], r = song.root, t = nextAt, menu = song.id === 'menu', b = song.b[i], n = song.t[(i + (bar % 8 > 3 ? 4 : 0)) % 16], d = song.d[i];
    if (b !== null) note(mus, 'sawtooth', hz(r - 12 + c[0] % 12 + (b ? b % 12 : 0)), hz(r - 12 + c[0] % 12 + (b ? b % 12 : 0)), t, len * 1.8, .26, 520);
    if (d === 'k') { note(mus, 'sine', 140, 44, t, .2, menu ? .28 : .5); } if (d === 's') { burst(mus, 'highpass', 1400, 2400, t, .14, .16); note(mus, 'triangle', 210, 130, t, .1, .16); } if (d === 'h') burst(mus, 'highpass', 7000, 8000, t, .045, .07);
    if (i % 4 === 2) for (const q of c.slice(0, 3)) note(mus, 'triangle', hz(r + q), hz(r + q), t, len * 1.7, .075);
    if (n !== null && (bar % 8 > 1 || menu)) { const f = hz(r + 12 + c[0] % 12 + n - (n + c[0] % 12 > 14 ? 12 : 0)); note(mus, song.lead, f, f, t, len * 2.4, song.lead === 'sine' ? .15 : .08, song.lead === 'sine' ? 0 : 2600); }
    if (day > .6 && !menu) { const f = hz(r + 24 + c[(i * 3) % 4]); note(mus, 'sine', f, f, t, len * 1.3, .045 * clamp((day - .6) * 5)); }
    stepN++; nextAt += len;
  }
}
