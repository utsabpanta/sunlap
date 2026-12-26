// A good driver for the tests: follows the quick line, slides round long corners, spends sunlight on straights.
export const good = (R, c) => {
  const T = R.track, k = c.ctl, D = Math.round((8 + c.vf * .3) / T.ds), j = (c.i + D) % T.N, lat = T.line[j], x = T.x[j] + T.nx[j] * lat, z = T.z[j] + T.nz[j] * lat;
  let d = Math.atan2(x - c.x, z - c.z) - Math.atan2(c.vx * .35 + Math.sin(c.h) * 10, c.vz * .35 + Math.cos(c.h) * 10); d = Math.atan2(Math.sin(d), Math.cos(d)); k.steer = Math.max(-1, Math.min(1, -d * 4)); k.gas = 1;
  let v = 99, calm = 1; for (let q = 2; q < 20; q++) { const i = (c.i + q) % T.N; v = Math.min(v, Math.sqrt((T.vline[i] * 1.2) ** 2 + 48 * Math.max(0, q - 3) * T.ds)); if (Math.abs(T.k[i]) > .008) calm = 0; }
  k.brake = c.vf > v + 2 ? .6 : 0; if (k.brake) k.gas = 0; const kk = T.k[(c.i + 4) % T.N];
  k.drift = c.drift ? Math.abs(kk) > .008 && c.charge < 2.2 : Math.abs(kk) > .015 && Math.sign(kk) === Math.sign(k.steer); k.boost = calm === 1;
};
