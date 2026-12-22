function ponchyk(splat, THREE) {
  const ps = splat.packedSplats;
  if (!ps || !ps.numSplats || splat.splats !== ps && splat.splats) throw new Error("нема packedSplats");
  const CX = 4.475, CZ = -3.12, R = 0.68, RC = 0.58, RING = 0.25, FAR = 3.4;
  const near = [];
  ps.forEachSplat((i, c3, s, q2, o, col2) => {
    const dx = c3.x - CX, dz = c3.z - CZ;
    if (dx < -FAR || dx > FAR || dz < -FAR || dz > FAR || c3.y < -10.2 || c3.y > -8) return;
    near.push({ i, x: c3.x, y: c3.y, z: c3.z, sx: s.x, sy: s.y, sz: s.z, qx: q2.x, qy: q2.y, qz: q2.z, qw: q2.w, o, r: col2.r, g: col2.g, b: col2.b });
  });
  const dist = (p, x, z) => Math.hypot(p.x - x, p.z - z);
  const med = (a) => {
    a.sort((m, n2) => m - n2);
    return a[a.length >> 1];
  };
  const around = near.filter((p) => p.o > 0.25 && dist(p, CX, CZ) > 0.75 && dist(p, CX, CZ) < 1.3);
  if (around.length < 100) throw new Error("мало сплатів підлоги навколо: " + around.length);
  const floor = med(around.map((p) => p.y));
  const fc = [med(around.map((p) => p.r)), med(around.map((p) => p.g)), med(around.map((p) => p.b))];
  let c2 = 0, s2 = 0;
  for (const p of near) {
    if (p.o < 0.25 || Math.abs(p.y - floor) > 0.12) continue;
    const { qx: x, qy: y, qz: z, qw: w } = p, sc2 = [p.sx, p.sy, p.sz];
    const k = sc2[0] >= sc2[1] && sc2[0] >= sc2[2] ? 0 : sc2[1] >= sc2[2] ? 1 : 2;
    const ax = k === 0 ? 1 - 2 * (y * y + z * z) : k === 1 ? 2 * (x * y - w * z) : 2 * (x * z + w * y);
    const az = k === 0 ? 2 * (x * z - w * y) : k === 1 ? 2 * (y * z + w * x) : 1 - 2 * (x * x + y * y);
    const mid = sc2.slice().sort((m, n2) => n2 - m)[1], h = Math.hypot(ax, az);
    if (h < 0.5 || !(mid > 0)) continue;
    const wt = p.o * Math.min(8, sc2[k] / mid - 1), a = 2 * Math.atan2(az, ax);
    c2 += wt * Math.cos(a);
    s2 += wt * Math.sin(a);
  }
  const ang = Math.atan2(s2, c2) / 2, ux = Math.cos(ang), uz = Math.sin(ang);
  const ring = (x, z) => {
    const S = Array.from({ length: 8 }, () => [0, 0, 0, 0]);
    for (const p of near) {
      const dx = p.x - x, dz = p.z - z, d = Math.hypot(dx, dz);
      if (d < R || d > R + RING || Math.abs(p.y - floor) > 0.15) continue;
      const t = S[Math.min(7, (Math.atan2(dz, dx) + Math.PI) / (Math.PI / 4) | 0)], w = p.o * Math.min(0.01, p.sx * p.sy + p.sy * p.sz + p.sx * p.sz);
      t[0] += p.r * w;
      t[1] += p.g * w;
      t[2] += p.b * w;
      t[3] += w;
    }
    return S.every((t) => t[3] > 0) ? S.map((t) => [t[0] / t[3], t[1] / t[3], t[2] / t[3]]) : null;
  };
  const home = ring(CX, CZ);
  if (!home) throw new Error("нема кільця підлоги біля пончика");
  let best = null;
  for (let a = 2 * R + 0.1; a <= 2.6001; a += 0.05) for (const d of [a, -a]) {
    const x = CX + d * ux, z = CZ + d * uz, got = ring(x, z);
    if (!got) continue;
    let n2 = 0, bad = 0;
    for (const p of near) {
      if (p.o < 0.25 || dist(p, x, z) > R) continue;
      n2++;
      if (p.y > floor + 0.2 || Math.max(Math.abs(p.r - fc[0]), Math.abs(p.g - fc[1]), Math.abs(p.b - fc[2])) > 0.22) bad++;
    }
    if (n2 < 150 || bad > n2 * 0.06) continue;
    let e = 0;
    for (let k = 0; k < 8; k++) for (let j = 0; j < 3; j++) e += Math.abs(got[k][j] - home[k][j]) / 24;
    if (!best || e < best.e) best = { e, d, x, z, got };
  }
  if (!best) throw new Error("нема чистого донорського круга");
  const fit = [0, 1, 2].map((j) => {
    let a = 0, bx = 0, bz = 0;
    for (let k = 0; k < 8; k++) {
      const v = home[k][j] - best.got[k][j], t = -Math.PI + (k + 0.5) * Math.PI / 4;
      a += v / 8;
      bx += v * Math.cos(t) / 4;
      bz += v * Math.sin(t) / 4;
    }
    return [a, bx, bz];
  });
  const cl = (v) => Math.max(-0.1, Math.min(0.1, v));
  const slots = near.filter((p) => {
    const d = dist(p, CX, CZ);
    if (d > R || p.y > floor + 1.05 || p.y < floor - 0.8) return false;
    return d < RC || p.y > floor + 0.1 || Math.max(Math.abs(p.r - fc[0]), Math.abs(p.g - fc[1]), Math.abs(p.b - fc[2])) > 0.14;
  });
  const area = (p) => {
    const s = [p.sx, p.sy, p.sz].sort((m, n2) => n2 - m);
    return p.o * s[0] * s[1];
  };
  const don = [];
  for (const p of near) {
    const d = dist(p, best.x, best.z);
    if (d > R || p.y > floor + 0.12 || p.y < floor - 0.35 || p.o < 0.03) continue;
    don.push({ p, d, o: d < RC ? p.o : p.o * (R - d) / (R - RC) });
  }
  don.sort((m, n2) => area(n2.p) * n2.o - area(m.p) * m.o);
  if (!slots.length || don.length < 100) throw new Error("мало сплатів: місць " + slots.length + ", донорів " + don.length);
  const V = THREE.Vector3, c = new V(), sc = new V(), q = new THREE.Quaternion(), col = new THREE.Color();
  const n = Math.min(slots.length, don.length);
  for (let k = 0; k < slots.length; k++) {
    const t = slots[k];
    if (k >= n) {
      ps.setSplat(t.i, c.set(t.x, floor, t.z), sc.set(t.sx, t.sy, t.sz), q.set(t.qx, t.qy, t.qz, t.qw), 0, col.setRGB(t.r, t.g, t.b));
      continue;
    }
    const { p, o } = don[k], x = p.x - best.x + CX, z = p.z - best.z + CZ, ex = (x - CX) / R, ez = (z - CZ) / R;
    const adj = fit.map((f) => cl(f[0] + f[1] * ex + f[2] * ez));
    col.r = Math.max(0, Math.min(1, p.r + adj[0]));
    col.g = Math.max(0, Math.min(1, p.g + adj[1]));
    col.b = Math.max(0, Math.min(1, p.b + adj[2]));
    ps.setSplat(t.i, c.set(x, p.y, z), sc.set(p.sx, p.sy, p.sz), q.set(p.qx, p.qy, p.qz, p.qw), o, col);
  }
  ps.needsUpdate = true;
  if (splat.updateVersion) splat.updateVersion();
  return { pryb: slots.length, donor: n, donorFound: don.length, r: R, zsuv: [+(best.d * ux).toFixed(3), +(best.d * uz).toFixed(3)], err: +(best.e * 255).toFixed(1), floor: +floor.toFixed(3), napriam: +(ang * 180 / Math.PI).toFixed(1) };
}
async function initChystka({ THREE, splat, SplatEdit, SplatEditSdf, SplatEditSdfType, SplatEditRgbaBlendMode, qs }) {
  if (!splat || qs && qs.get("chystka") === "0") return;
  const rotDoor = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.atan2(-0.9856, 0.169));
  const door = (u0, u1, s0, s1, y0, y1) => {
    const u = (u0 + u1) / 2, s = (s0 + s1) / 2;
    return { c: [-4.62 + 0.169 * u - 0.9856 * s, (y0 + y1) / 2, 10.95 + 0.9856 * u + 0.169 * s], h: [(u1 - u0) / 2, (y1 - y0) / 2, (s1 - s0) / 2], q: rotDoor };
  };
  const aabb = (x0, x1, y0, y1, z0, z1) => ({ c: [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2], h: [(x1 - x0) / 2, (y1 - y0) / 2, (z1 - z0) / 2] });
  const DEF = {
    p1: [aabb(4, 4.95, -8.93, -8.4, -3.58, -2.66)],
    /* «пончик» на підлозі: тільки те, що здіймається над підлогою */
    p2: [aabb(-3.55, -2.32, 5.5, 7.42, 1.13, 2.69)],
    /* рване кільце під стелею (стеля 7.6+ лишається) */
    p3: [door(-4, 10, 1.2, 14, -12, 9.5), door(0.2, 5.1, 0.25, 1.2, -8.6, 4.2)]
    /* за дверима; смуга під дверима (s<1.2, y<-8.6) лишається */
  };
  let ponch = null;
  if (!(qs && (qs.get("ponch") === "0" || qs.get("chp1") === "0"))) try {
    ponch = ponchyk(splat, THREE);
  } catch (e) {
    console.warn("chystka ponch", e);
  }
  const parent = splat, zones = {};
  const set = (name, on) => {
    const z = zones[name];
    if (!z) return false;
    if (on) parent.add(z.edit);
    else parent.remove(z.edit);
    z.on = !!on;
    return z.on;
  };
  for (const [name, boxes] of Object.entries(DEF)) {
    const edit = new SplatEdit({ rgbaBlendMode: SplatEditRgbaBlendMode.MULTIPLY, softEdge: 0.02, sdfSmooth: 0, invert: false });
    edit.name = "chystka_" + name;
    for (const b of boxes) {
      const sdf = new SplatEditSdf({ type: SplatEditSdfType.BOX, radius: 0, opacity: 0, color: new THREE.Color(1, 1, 1) });
      sdf.position.set(...b.c);
      sdf.scale.set(...b.h);
      if (b.q) sdf.quaternion.copy(b.q);
      edit.add(sdf);
    }
    zones[name] = { edit, boxes, on: false };
    set(name, name === "p3" ? !!(qs && qs.get("chp3") === "1") : name === "p1" && ponch ? false : !(qs && qs.get("ch" + name) === "0"));
  }
  window.__chystka = { zones, set, ponch };
}
export {
  initChystka
};
