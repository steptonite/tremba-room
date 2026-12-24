const D2R = Math.PI / 180;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const wrapPi = (a) => {
  a = (a + Math.PI) % (2 * Math.PI);
  if (a < 0) a += 2 * Math.PI;
  return a - Math.PI;
};
const sstep = (u) => {
  u = clamp(u, 0, 1);
  return u * u * (3 - 2 * u);
};
const R_MIN = 0.42, R_HARD = 0.4, UP_MIN = 0.35;
const ROUTES = {
  kimnata: { T: 45, hold: 4, label: "уся кімната", stops: [
    { p: [-1, 6.4], e: 1.5, l: [12, 1.3, 0], v: 0.4 },
    { p: [4, 10.3], e: 1.5, l: [14.9, 1.5, 16.2], v: 0.45 },
    { p: [12, 11], e: 1.5, l: [15, 1.6, 16.2], v: 0.45 },
    { p: [19, 10], e: 1.5, l: [26.4, 1.5, -0.7], v: 0.45 },
    { p: [20, 3], e: 1.45, l: [26, 0.8, -3], v: 0.4 },
    { p: [18, -5], e: 1.5, l: [26.4, 1.5, -0.7], v: 0.45 },
    { p: [13, -7.5], e: 1.6, l: [9, 1.4, -13.5], v: 0.35 },
    { p: [6, -7], e: 1.6, l: [9, 1.4, -12.5], v: 0.4 },
    { p: [1, -8.5], e: 1.6, l: [-3, 1, -14], v: 0.4 },
    { p: [-4, -3], e: 1.5, l: [-8, 1.4, 1.5], v: 0.4 },
    { p: [-4, 3], e: 1.5, l: [-8, 1.4, 2], v: 0.4 },
    { p: [-1, 5], e: 1.5, l: [-4, 1.2, 10], v: 0.45 },
    { p: [-1, 6.4], e: 1.5, l: [12, 1.3, 2], v: 0.3 }
  ] },
  stelazh: { T: 16, hold: 2.5, label: "стелаж", stops: [
    /* 2012_stelazh: раніше [11.5,-6.5] стояла за 0,5 м від стелажа (лампа x12.2,z-7.7) і він займав пів кадру; тепер дивимось здалеку, >=1,5 м */
    { p: [-1, -1], e: 1.5, l: [10, 1.2, -9], v: 0.5 },
    { p: [4, -2], e: 1.5, l: [11, 1.2, -9], v: 0.45 },
    { p: [8.5, 0.5], e: 1.5, l: [12, 1.2, -9], v: 0.35 },
    { p: [13, 1.5], e: 1.45, l: [12.5, 1.2, -9], v: 0.3 },
    { p: [16, -1], e: 1.45, l: [11, 1.2, -9], v: 0.4 }
  ] },
  dyvan: { T: 12, hold: 2.5, label: "диван", stops: [
    { p: [13, 9], e: 0.9, l: [26.4, 1.3, -0.7], v: 0.5 },
    { p: [17, 4], e: 0.85, l: [26.4, 1.3, -0.7], v: 0.4 },
    { p: [17, -1], e: 0.85, l: [26.4, 1.3, -0.7], v: 0.4 },
    { p: [17, -5], e: 0.85, l: [26.4, 1.3, -0.7], v: 0.35 }
  ] },
  stil: { T: 15, hold: 2.5, label: "стіл", stops: [
    { p: [10, -2], e: 1.5, l: [-3, 1, -14], v: 0.5 },
    { p: [5, -6], e: 1.5, l: [-3, 1, -14], v: 0.45 },
    { p: [0.5, -8.5], e: 1.5, l: [-3, 1, -14], v: 0.35 },
    { p: [-3.5, -7.5], e: 1.55, l: [-4, 1.6, -15.5], v: 0.3 }
  ] },
  dveri: { T: 12, hold: 2.5, label: "двері", stops: [
    { p: [4, -4], e: 1.5, l: [-8, 1.5, 1.5], v: 0.5 },
    { p: [-1, -1], e: 1.5, l: [-8, 1.5, 1.5], v: 0.4 },
    { p: [-3, 3], e: 1.5, l: [-8, 1.4, 3], v: 0.35 },
    { p: [-1, 6], e: 1.5, l: [-4, 1.2, 10], v: 0.35 }
  ] },
  ekran: { T: 10, hold: 2.5, label: "екран", stops: [
    { p: [20, 2], e: 1.3, l: [14.9, 1.6, 16.2], v: 0.5 },
    { p: [17, 7], e: 1.4, l: [14.9, 1.6, 16.2], v: 0.45 },
    { p: [14.5, 10.5], e: 1.4, l: [14.9, 1.6, 16.2], v: 0.3 }
  ] }
};
const ORDER = ["kimnata", "stelazh", "dyvan", "stil", "dveri", "ekran"];
const ALIAS = { диван: "dyvan", стіл: "stil", стол: "stil", стелаж: "stelazh", двері: "dveri", екран: "ekran", кімната: "kimnata", комната: "kimnata", kimnata: "kimnata", stelazh: "stelazh", dyvan: "dyvan", stil: "stil", dveri: "dveri", ekran: "ekran" };
function prepGrid(S, J) {
  const cs = J.cell * 2, x0 = J.x0, z0 = J.z0, gx = Math.floor(J.nx / 2), gz = Math.floor(J.nz / 2), wpm = S.wpm || J.web_per_m;
  const H = new Float32Array(gx * gz), F = new Uint8Array(gx * gz);
  for (let j = 0; j < gz; j++) for (let i = 0; i < gx; i++) {
    let h = -1e9, fl = 1;
    for (let b = 0; b < 2; b++) for (let a = 0; a < 2; a++) {
      const x = x0 + (i * 2 + a + 0.5) * J.cell, z = z0 + (j * 2 + b + 0.5) * J.cell;
      h = Math.max(h, S.heightAt(x, z));
      if (!S.hasFloor(x, z)) fl = 0;
    }
    H[j * gx + i] = (h - S.floorY) / wpm;
    F[j * gx + i] = fl;
  }
  return { gx, gz, cs, x0, z0, H, F, wpm, floorY: S.floorY, ceilY: S.ceilY, stepM: cs / wpm, cache: /* @__PURE__ */ new Map() };
}
function distField(G2, level) {
  const key = Math.round(level * 20);
  if (G2.cache.has(key)) return G2.cache.get(key);
  const { gx, gz, H, F } = G2, n = gx * gz, bad = new Uint8Array(n);
  for (let j = 0; j < gz; j++) for (let i = 0; i < gx; i++) {
    const k = j * gx + i;
    if (!F[k]) {
      bad[k] = 1;
      continue;
    }
    if (H[k] > level) {
      let c = 0;
      for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
        const ii = i + di, jj = j + dj;
        if (ii < 0 || jj < 0 || ii >= gx || jj >= gz) continue;
        if (H[jj * gx + ii] > level || !F[jj * gx + ii]) c++;
      }
      if (c >= 3) bad[k] = 1;
    }
  }
  const D = new Float32Array(n), INF = 1e6;
  for (let k = 0; k < n; k++) D[k] = bad[k] ? 0 : INF;
  const fw = [[-1, 0, 1], [-1, -1, 1.4142], [0, -1, 1], [1, -1, 1.4142]], bw = [[1, 0, 1], [1, 1, 1.4142], [0, 1, 1], [-1, 1, 1.4142]];
  for (let j = 0; j < gz; j++) for (let i = 0; i < gx; i++) {
    const k = j * gx + i;
    for (const [a, b, w] of fw) {
      const ii = i + a, jj = j + b;
      if (ii < 0 || jj < 0 || ii >= gx || jj >= gz) continue;
      const v = D[jj * gx + ii] + w;
      if (v < D[k]) D[k] = v;
    }
  }
  for (let j = gz - 1; j >= 0; j--) for (let i = gx - 1; i >= 0; i--) {
    const k = j * gx + i;
    for (const [a, b, w] of bw) {
      const ii = i + a, jj = j + b;
      if (ii < 0 || jj < 0 || ii >= gx || jj >= gz) continue;
      const v = D[jj * gx + ii] + w;
      if (v < D[k]) D[k] = v;
    }
  }
  for (let k = 0; k < n; k++) D[k] = D[k] >= INF ? 99 : D[k] * G2.stepM;
  G2.cache.set(key, D);
  return D;
}
const cellOf = (G2, x, z) => [clamp(Math.floor((x - G2.x0) / G2.cs), 0, G2.gx - 1), clamp(Math.floor((z - G2.z0) / G2.cs), 0, G2.gz - 1)];
const distAt = (G2, D, x, z) => {
  const fx = (x - G2.x0) / G2.cs - 0.5, fz = (z - G2.z0) / G2.cs - 0.5, i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j;
  const g = (a, b) => D[clamp(b, 0, G2.gz - 1) * G2.gx + clamp(a, 0, G2.gx - 1)];
  return (g(i, j) * (1 - u) + g(i + 1, j) * u) * (1 - v) + (g(i, j + 1) * (1 - u) + g(i + 1, j + 1) * u) * v;
};
function snap(G2, D, x, z, rmin) {
  const [ci, cj] = cellOf(G2, x, z);
  if (D[cj * G2.gx + ci] >= rmin) return [x, z, false];
  let best = null, bd = 1e9;
  const R = 60;
  for (let dj = -R; dj <= R; dj++) for (let di = -R; di <= R; di++) {
    const i = ci + di, j = cj + dj;
    if (i < 0 || j < 0 || i >= G2.gx || j >= G2.gz) continue;
    if (D[j * G2.gx + i] < rmin) continue;
    const d = di * di + dj * dj;
    if (d < bd) {
      bd = d;
      best = [i, j];
    }
  }
  if (!best) return [x, z, false];
  return [G2.x0 + (best[0] + 0.5) * G2.cs, G2.z0 + (best[1] + 0.5) * G2.cs, true];
}
class Heap {
  constructor() {
    this.a = [];
  }
  push(k, v) {
    const a = this.a;
    a.push([k, v]);
    let i = a.length - 1;
    while (i > 0) {
      const p = i - 1 >> 1;
      if (a[p][0] <= a[i][0]) break;
      [a[p], a[i]] = [a[i], a[p]];
      i = p;
    }
  }
  pop() {
    const a = this.a, t = a[0], l = a.pop();
    if (a.length) {
      a[0] = l;
      let i = 0;
      for (; ; ) {
        let m = i;
        const L = 2 * i + 1, R = L + 1;
        if (L < a.length && a[L][0] < a[m][0]) m = L;
        if (R < a.length && a[R][0] < a[m][0]) m = R;
        if (m === i) break;
        [a[m], a[i]] = [a[i], a[m]];
        i = m;
      }
    }
    return t;
  }
  get n() {
    return this.a.length;
  }
}
function astar(G2, D, A, B, rmin) {
  const { gx, gz } = G2, [si, sj] = cellOf(G2, A[0], A[1]), [ti, tj] = cellOf(G2, B[0], B[1]), n = gx * gz;
  const g = new Float32Array(n).fill(1e9), from = new Int32Array(n).fill(-1), done = new Uint8Array(n), hp = new Heap();
  const s = sj * gx + si, t = tj * gx + ti;
  g[s] = 0;
  hp.push(0, s);
  const hh = (k) => Math.hypot(k % gx - ti, (k / gx | 0) - tj);
  const dirs = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.4142], [1, -1, 1.4142], [-1, 1, 1.4142], [-1, -1, 1.4142]];
  while (hp.n) {
    const [, k] = hp.pop();
    if (done[k]) continue;
    done[k] = 1;
    if (k === t) break;
    const i = k % gx, j = k / gx | 0;
    for (const [a, b, w] of dirs) {
      const ii = i + a, jj = j + b;
      if (ii < 0 || jj < 0 || ii >= gx || jj >= gz) continue;
      const q = jj * gx + ii;
      if (done[q]) continue;
      const d = D[q];
      if (d < rmin) continue;
      const pen = d < 0.9 ? Math.pow((0.9 - d) / 0.9, 2) * 3 : 0;
      const ng = g[k] + w * (1 + pen);
      if (ng < g[q]) {
        g[q] = ng;
        from[q] = k;
        hp.push(ng + hh(q), q);
      }
    }
  }
  if (from[t] < 0 && s !== t) return null;
  const out = [];
  for (let k = t; k >= 0; k = from[k]) {
    out.push([G2.x0 + (k % gx + 0.5) * G2.cs, G2.z0 + ((k / gx | 0) + 0.5) * G2.cs]);
    if (k === s) break;
  }
  return out.reverse();
}
function los(G2, D, a, b, rmin) {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(2, Math.ceil(L / (G2.cs * 0.5)));
  for (let i = 0; i <= n; i++) {
    const u = i / n;
    if (distAt(G2, D, a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u) < rmin) return false;
  }
  return true;
}
function shortcut(G2, D, pts, rmin) {
  const out = [pts[0]];
  let i = 0;
  while (i < pts.length - 1) {
    let j = pts.length - 1;
    while (j > i + 1 && !los(G2, D, pts[i], pts[j], rmin)) j--;
    out.push(pts[j]);
    i = j;
  }
  return out;
}
const chaikin = (p) => {
  const o = [p[0]];
  for (let i = 0; i < p.length - 1; i++) {
    const a = p[i], b = p[i + 1];
    o.push([a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25], [a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75]);
  }
  o.push(p[p.length - 1]);
  return o;
};
function resample(p, ds) {
  const o = [p[0].slice()], cum = [0];
  for (let i = 1; i < p.length; i++) cum.push(cum[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]));
  const L = cum[cum.length - 1];
  let k = 0;
  for (let s = ds; s < L; s += ds) {
    while (cum[k + 1] < s) k++;
    const u = (s - cum[k]) / (cum[k + 1] - cum[k] || 1);
    o.push([p[k][0] + (p[k + 1][0] - p[k][0]) * u, p[k][1] + (p[k + 1][1] - p[k][1]) * u]);
  }
  o.push(p[p.length - 1].slice());
  return o;
}
const cr = (p0, p1, p2, p3, u) => {
  const u2 = u * u, u3 = u2 * u;
  return 0.5 * (2 * p1 + (-p0 + p2) * u + (2 * p0 - 5 * p1 + 4 * p2 - p3) * u2 + (-p0 + 3 * p1 - 3 * p2 + p3) * u3);
};
function buildRoute(G2, def, from) {
  const wpm = G2.wpm, stops = def.stops.map((s) => ({ ...s }));
  const emin = Math.min(...stops.map((s) => s.e), from ? clamp((from.y - G2.floorY) / wpm, 0.7, 2.2) : 9), level = Math.max(0.3, emin - UP_MIN);
  const D = distField(G2, level), notes = [];
  let pre = null;
  if (from) {
    pre = { p: [from.x, from.z], e: clamp((from.y - G2.floorY) / wpm, 0.7, 2.2), l: null, v: 0.55, ahead: from };
  }
  const all = pre ? [pre, ...stops] : stops;
  const poly = [];
  const sp = all.map((s) => {
    const q = snap(G2, D, s.p[0], s.p[1], R_MIN + 0.06);
    if (q[2]) notes.push("snap " + s.p + " -> " + q[0].toFixed(1) + "," + q[1].toFixed(1));
    return [q[0], q[1]];
  });
  for (let i = 0; i < sp.length - 1; i++) {
    let seg = astar(G2, D, sp[i], sp[i + 1], R_MIN + 0.04);
    if (!seg) {
      notes.push("нема шляху " + i);
      seg = [sp[i], sp[i + 1]];
    }
    seg = shortcut(G2, D, seg, R_MIN + 0.04);
    if (i > 0) seg = seg.slice(1);
    poly.push(...seg);
  }
  let path = null;
  for (const nIt of [3, 2, 1, 0]) {
    let q = poly.map((a) => a.slice());
    for (let k = 0; k < nIt; k++) q = chaikin(q);
    q = resample(q, 0.25);
    let ok = true;
    for (const a of q) if (distAt(G2, D, a[0], a[1]) < R_HARD) {
      ok = false;
      break;
    }
    if (ok || nIt === 0) {
      path = q;
      notes.push("chaikin " + nIt + (ok ? "" : " (порушення)"));
      break;
    }
  }
  const nP = path.length, sCum = [0];
  for (let i = 1; i < nP; i++) sCum.push(sCum[i - 1] + Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]));
  const L = sCum[nP - 1], projS = (pt, from0 = 0) => {
    let bd = 1e9;
    for (let i = from0; i < nP; i++) {
      const d = Math.hypot(path[i][0] - pt[0], path[i][1] - pt[1]);
      if (d < bd) bd = d;
    }
    for (let i = from0; i < nP; i++) {
      if (Math.hypot(path[i][0] - pt[0], path[i][1] - pt[1]) <= bd + 0.5) return i;
    }
    return nP - 1;
  };
  let last = 0;
  const si = all.map((s, i) => {
    let k = projS(sp[i], last);
    if (i === 0) k = 0;
    else if (i === all.length - 1) k = nP - 1;
    else k = Math.max(k, last);
    last = k;
    return k;
  });
  const eye = new Float32Array(nP);
  for (let i = 0; i < all.length - 1; i++) for (let k = si[i]; k <= si[i + 1]; k++) {
    const u = si[i + 1] === si[i] ? 1 : (k - si[i]) / (si[i + 1] - si[i]);
    eye[k] = all[i].e + (all[i + 1].e - all[i].e) * sstep(u);
  }
  const vrel = new Float32Array(nP);
  for (let i = 0; i < all.length - 1; i++) for (let k = si[i]; k <= si[i + 1]; k++) vrel[k] = all[i + 1].v || all[i].v || 0.4;
  const dsM = 0.25 / wpm, blur = 6, vs = new Float32Array(nP);
  for (let k = 0; k < nP; k++) {
    let a = 0, c = 0;
    for (let d = -blur; d <= blur; d++) {
      const q = clamp(k + d, 0, nP - 1);
      a += vrel[q];
      c++;
    }
    vs[k] = a / c;
  }
  const first = pre ? si[1] : 0, ACC = 0.22, V0 = 0.04;
  const tt = new Float32Array(nP);
  const vAbs = new Float32Array(nP);
  const timeFor = (kk) => {
    for (let k = 0; k < nP; k++) {
      const sM = sCum[k] / wpm, eM = (L - sCum[k]) / wpm, vm = vs[k] * (k >= first ? kk : 1), vr = Math.sqrt(V0 * V0 + 2 * ACC * Math.min(sM, eM));
      vAbs[k] = Math.max(V0, Math.min(vm, vr));
    }
    tt[0] = 0;
    for (let k = 1; k < nP; k++) tt[k] = tt[k - 1] + dsM / (0.5 * (vAbs[k] + vAbs[k - 1]));
    return tt[nP - 1] - (first ? tt[first] : 0);
  };
  let klo = 0.05, khi = 6;
  for (let it = 0; it < 40; it++) {
    const km = Math.sqrt(klo * khi);
    if (timeFor(km) > def.T) klo = km;
    else khi = km;
  }
  timeFor(khi);
  const Tmove = tt[nP - 1], hold = def.hold || 0, Ttot = Tmove + hold;
  const tg = all.map((s) => {
    if (s.l) return [s.l[0], G2.floorY + s.l[1] * wpm, s.l[2]];
    if (s.ahead) {
      const f = s.ahead;
      return [f.x - Math.sin(f.yaw) * 14 * Math.cos(f.pitch), f.y + Math.sin(f.pitch) * 14, f.z - Math.cos(f.yaw) * 14 * Math.cos(f.pitch)];
    }
    return null;
  });
  for (let i = 0; i < tg.length; i++) if (!tg[i]) {
    const k = Math.min(nP - 1, si[i] + 40);
    tg[i] = [path[k][0], G2.floorY + eye[k] * wpm, path[k][1]];
  }
  const lookAt = (k) => {
    let i = 0;
    while (i < all.length - 2 && k >= si[i + 1]) i++;
    const u = si[i + 1] === si[i] ? 1 : clamp((k - si[i]) / (si[i + 1] - si[i]), 0, 1), us = sstep(u);
    const p0 = tg[Math.max(0, i - 1)], p1 = tg[i], p2 = tg[i + 1], p3 = tg[Math.min(tg.length - 1, i + 2)];
    return [0, 1, 2].map((c) => cr(p0[c], p1[c], p2[c], p3[c], us));
  };
  const Y = (k) => G2.floorY + eye[k] * wpm;
  const tgtAll = new Array(nP);
  for (let k = 0; k < nP; k++) tgtAll[k] = lookAt(k);
  const poseAt = (tm) => {
    if (tm >= Tmove) {
      const k = nP - 1;
      return { x: path[k][0], y: Y(k), z: path[k][1], tg: tgtAll[k] };
    }
    let lo = 0, hi = nP - 1;
    while (hi - lo > 1) {
      const m = lo + hi >> 1;
      if (tt[m] <= tm) lo = m;
      else hi = m;
    }
    const u = (tm - tt[lo]) / (tt[hi] - tt[lo] || 1), A = path[lo], B = path[hi];
    return { x: A[0] + (B[0] - A[0]) * u, y: Y(lo) + (Y(hi) - Y(lo)) * u, z: A[1] + (B[1] - A[1]) * u, tg: tgtAll[lo].map((v, c) => v + (tgtAll[hi][c] - v) * u) };
  };
  let t = 0, yaw = from ? from.yaw : null, pitch = from ? from.pitch : 0;
  return {
    T: Ttot,
    Tmove,
    len: L / wpm,
    notes,
    nP,
    path,
    sCum,
    eye,
    vAbs,
    tt,
    wpm,
    level,
    D,
    G: G2,
    si,
    get t() {
      return t;
    },
    step(dt) {
      t += dt;
      const p = poseAt(Math.min(t, Tmove));
      if (t > Tmove && hold > 0) {
        const q0 = p.tg[0] - p.x, q2 = p.tg[2] - p.z, ql = Math.hypot(q0, q2) || 1, sh = 0.12 * wpm * sstep((t - Tmove) / hold);
        p.x += q0 / ql * sh;
        p.z += q2 / ql * sh;
      }
      const dx = p.tg[0] - p.x, dy = p.tg[1] - p.y, dz = p.tg[2] - p.z, h = Math.hypot(dx, dz) || 1e-6;
      const ty = Math.atan2(-dx, -dz), tp = clamp(Math.atan2(dy, h), -25 * D2R, 20 * D2R);
      if (yaw === null) {
        yaw = ty;
        pitch = tp;
      }
      const k = 1 - Math.exp(-dt / 0.5), maxR = 28 * D2R * dt;
      yaw += clamp(wrapPi(ty - yaw) * k, -maxR, maxR);
      pitch += clamp((tp - pitch) * k, -maxR, maxR);
      if (t >= Ttot) return null;
      return { x: p.x, y: p.y, z: p.z, yaw, pitch };
    },
    pose: poseAt,
    skip() {
      let j = 0;
      while (j < all.length - 1 && tt[si[j]] <= t + 1e-3) j++;
      const nt = Math.min(Tmove, tt[si[j]] + 0.01);
      if (nt <= t) return false;
      t = nt;
      return true;
    }
    /* 2012_stelazh: антизастрягання — перейти до наступної опорної точки */
  };
}
const IDLEFLY = new URLSearchParams(location.search).get("idle") === "1";
let G = null, cur = null, autoOn = false, autoIdx = 0, lastTouch = 0, loopName = null, ready = false;
const nowMs = () => performance.now();
async function loadGrid() {
  const S = window.__surf;
  if (!S || !S.hasFloor) return null;
  if (G && G.stamp === S.floorY + ":" + S.cell) return G;
  const J = await (await fetch("ny/surf.json?v=" + Date.now())).json();
  G = prepGrid(S, J);
  G.stamp = S.floorY + ":" + S.cell;
  return G;
}
const api = () => window.__dron1Api;
let GL = null, fadeT = -1;
function mkShape(wpm, p0, v0) {
  let s = p0 ? { x: p0.x, y: p0.y, z: p0.z, yaw: p0.yaw, pitch: p0.pitch } : null;
  const v = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0 };
  if (p0 && v0) for (const q in v) v[q] = v0[q] || 0;
  const VA = 44 * D2R, AA = 56 * D2R, DA = 40 * D2R, VP = 1.2 * wpm, AP = 1.5 * wpm, DP = 1.2 * wpm;
  const rot = (cur2, tar, vel, dt) => {
    const e = wrapPi(tar - cur2), vt = Math.abs(e) < 1e-5 ? 0 : Math.sign(e) * Math.min(VA, Math.sqrt(2 * DA * Math.abs(e)));
    const dv = clamp(vt - vel, -AA * dt, AA * dt);
    return [vel + dv, cur2 + (vel + dv) * dt];
  };
  return {
    step(d, dt) {
      if (!s) {
        s = { x: d.x, y: d.y, z: d.z, yaw: d.yaw, pitch: d.pitch };
        return { ...s };
      }
      {
        const ey_ = wrapPi(d.yaw - s.yaw), ep_ = d.pitch - s.pitch, Le = Math.hypot(ey_, ep_), sa = Math.min(VA, Math.sqrt(2 * DA * Le)), ka = Le > 1e-6 ? sa / Le : 0;
        let ay = ey_ * ka - v.yaw, ap = ep_ * ka - v.pitch;
        const al = Math.hypot(ay, ap), ma = AA * dt;
        if (al > ma) {
          ay *= ma / al;
          ap *= ma / al;
        }
        v.yaw += ay;
        v.pitch += ap;
        s.yaw += v.yaw * dt;
        s.pitch += v.pitch * dt;
      }
      const ex = d.x - s.x, ey = d.y - s.y, ez = d.z - s.z, L = Math.hypot(ex, ey, ez), sp = Math.min(VP, Math.sqrt(2 * DP * L)), k = L > 1e-6 ? sp / L : 0;
      let dx = ex * k - v.x, dy = ey * k - v.y, dz = ez * k - v.z;
      const dl = Math.hypot(dx, dy, dz), mx = AP * dt;
      if (dl > mx) {
        dx *= mx / dl;
        dy *= mx / dl;
        dz *= mx / dl;
      }
      v.x += dx;
      v.y += dy;
      v.z += dz;
      s.x += v.x * dt;
      s.y += v.y * dt;
      s.z += v.z * dt;
      return { ...s };
    },
    settled(d) {
      return !!s && Math.hypot(d.x - s.x, d.y - s.y, d.z - s.z) < 0.02 * wpm && Math.abs(wrapPi(d.yaw - s.yaw)) < 0.01 && Math.abs(d.pitch - s.pitch) < 0.01 && Math.hypot(v.x, v.y, v.z) < 0.03 * wpm && Math.abs(v.yaw) < 0.02;
    }
  };
}
function shaped(dt, route, sh, st) {
  let d = glanceStep(dt, route);
  const inGL = !!d;
  if (!d) d = route.step(dt);
  if (d && !inGL && route.skip && route.t < route.Tmove - 0.5) {
    const w = st.wd || (st.wd = { t: 0, p: d });
    w.t += dt;
    if (Math.hypot(d.x - w.p.x, d.y - w.p.y, d.z - w.p.z) > 0.03 * route.wpm || Math.abs(wrapPi(d.yaw - w.p.yaw)) > 0.02 || Math.abs(d.pitch - w.p.pitch) > 0.02) {
      w.t = 0;
      w.p = d;
    } else if (w.t > 1.5) {
      w.t = 0;
      w.p = d;
      if (route.skip()) {
        st.skips = (st.skips || 0) + 1;
        d = route.step(0) || d;
      }
    }
  } else if (st.wd) st.wd.t = 0;
  if (d) {
    st.last = d;
  } else {
    if (!st.last) return null;
    st.ended = (st.ended || 0) + dt;
  }
  const o = sh.step(st.last, dt);
  if (st.ended && (sh.settled(st.last) || st.ended > 5)) return null;
  return o;
}
const cam3 = () => {
  const c = document.querySelector("canvas");
  return window.__app && window.__app.camera;
};
function glanceStep(dt, route) {
  if (!GL) return null;
  GL.t += dt;
  if (GL.t >= GL.dur) {
    GL = null;
    return null;
  }
  const base = route.step(0);
  if (!base) {
    GL = null;
    return null;
  }
  const tin = 2.4, tout = 2.4, w = GL.t < tin ? sstep(GL.t / tin) : GL.t < GL.dur - tout ? 1 : sstep((GL.dur - GL.t) / tout), wp = GL.t < tin ? sstep((GL.t - 0.7) / (tin - 0.7)) : GL.t < GL.dur - tout ? 1 : sstep((GL.dur - GL.t - 0.7) / (tout - 0.7)), g = route.G, wpm = g.wpm;
  const N = window.__neytan, inf = N && N.info ? N.info() : null;
  let tx, ty, tz;
  if (GL.kind === "pt") {
    tx = GL.pt[0];
    ty = g.floorY + GL.pt[1] * wpm;
    tz = GL.pt[2];
  } else {
    if (!inf || !inf.vis || inf.out) {
      GL = null;
      return null;
    }
    tx = inf.x;
    tz = inf.z;
    ty = g.floorY + 0.18 * wpm;
  }
  if (!GL.g) {
    GL.g = { x: base.x, y: base.y, z: base.z };
    GL.yaw = base.yaw;
    GL.pitch = base.pitch;
  }
  const gp = GL.g;
  if (GL.kind === "dog") {
    const D = distField(g, 0.17);
    let dx = gp.x - tx, dz = gp.z - tz, d = Math.hypot(dx, dz) || 1e-3;
    const wd = clamp(d, 1.3 * wpm, 2 * wpm), k = 1 - Math.exp(-dt / 0.6);
    let nx = gp.x + (tx + dx / d * wd - gp.x) * k, nz = gp.z + (tz + dz / d * wd - gp.z) * k;
    const mv = Math.hypot(nx - gp.x, nz - gp.z), cap = 1.4 * wpm * dt;
    if (mv > cap) {
      nx = gp.x + (nx - gp.x) * cap / mv;
      nz = gp.z + (nz - gp.z) * cap / mv;
    }
    const dn = Math.hypot(nx - tx, nz - tz);
    if (dn < 0.8 * wpm) {
      nx = tx + (nx - tx) / (dn || 1) * 0.8 * wpm;
      nz = tz + (nz - tz) / (dn || 1) * 0.8 * wpm;
    }
    if (distAt(g, D, nx, nz) >= 0.25) {
      gp.x = nx;
      gp.z = nz;
    }
    gp.y += (g.floorY + 0.52 * wpm - gp.y) * k;
  }
  const cx = GL.kind === "dog" ? gp.x : base.x, cy = GL.kind === "dog" ? gp.y : base.y, cz = GL.kind === "dog" ? gp.z : base.z, hh = Math.hypot(tx - cx, tz - cz) || 1e-3, fv = (window.__app && window.__app.camera && window.__app.camera.fov || 60) * D2R / 6;
  const gy = Math.atan2(-(tx - cx), -(tz - cz)), gpch = clamp(Math.atan2(ty - cy, hh) + (GL.kind === "dog" ? fv : 0), -0.7, 0.5), ks = 1 - Math.exp(-dt / 0.25);
  GL.yaw += wrapPi(gy - GL.yaw) * ks;
  GL.pitch += (gpch - GL.pitch) * ks;
  return { x: base.x + (cx - base.x) * wp, y: base.y + (cy - base.y) * wp, z: base.z + (cz - base.z) * wp, yaw: base.yaw + wrapPi(GL.yaw - base.yaw) * w, pitch: base.pitch + (GL.pitch - base.pitch) * w };
}
const softOn = () => {
  try {
    return !!(window.__camMode && window.__camMode.soft && window.__camMode.soft());
  } catch {
    return false;
  }
};
let playTk = 0;
async function play(name, opt = {}) {
  if (softOn() && !opt.force) return false;
  if (window.__kamStop && window.__kamStop.holding() && !opt.force) return false;
  let def;
  if (name && typeof name === "object") {
    def = name;
    name = def.label || "goto";
  } else {
    name = ALIAS[String(name || "").toLowerCase().trim()] || name;
    def = ROUTES[name];
  }
  if (!def) return false;
  GL = null;
  fadeT = -1;
  const A = api();
  if (!A) return false;
  const tk = ++playTk;
  const g = await loadGrid();
  if (!g || tk !== playTk) return false;
  const route = buildRoute(g, def, A.pose());
  loopName = opt.loop ? name : null;
  const sh = mkShape(g.wpm, A.pose(), window.__camVel), st = {};
  const preset = { polit: true, human: !!opt.force, roll: 0, step(dt) {
    if (fadeT >= 0) {
      fadeT += dt;
      const k = 1 - fadeT / 0.9;
      if (k <= 0) {
        cur = null;
        fadeT = -1;
        return null;
      }
      dt *= k * k;
    }
    const s = shaped(dt, route, sh, st);
    if (!s) {
      cur = null;
      return null;
    }
    return s;
  }, stop() {
    if (cur && cur.preset === preset) cur = null;
  } };
  cur = { name, route, preset };
  if (window.__efirER && window.__efirER.run()) {
    try {
      A.stop();
    } catch {
    }
  }
  A.run(preset);
  return true;
}
let lapQ = [];
const nextAuto = () => {
  if (!lapQ.length) {
    const a = ["stelazh", "dyvan", "stil", "ekran"];
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.random() * (i + 1) | 0;
      [a[i], a[j]] = [a[j], a[i]];
    }
    a.splice(Math.random() * 5 | 0, 0, "kimnata");
    a.push("dveri");
    lapQ = a;
  }
  return lapQ.shift();
};
function onDone() {
  if (loopName) play(loopName, { loop: true });
  else if (autoOn && !softOn()) {
    play(nextAuto());
  }
}
function initPolit(ctx) {
  if (window.__polit) return;
  import("./kamera.js?v=2312_k32f").then((m) => m.initKamera(ctx)).catch((e) => console.warn("kamera", e));
  const OBS = !!ctx.OBS;
  const touch = () => {
    lastTouch = nowMs();
  };
  if (!OBS) for (const ev of ["pointerdown", "pointermove", "keydown", "wheel", "touchstart", "touchmove"]) addEventListener(ev, touch, { passive: true });
  lastTouch = nowMs();
  let wasCur = false;
  const started = nowMs();
  window.__polit = {
    play: (n, o) => play(n, o || {}),
    stop() {
      playTk++;
      loopName = null;
      autoOn = false;
      lastTouch = nowMs();
      const A = api();
      cur = null;
      try {
        A && A.stop();
      } catch {
      }
    },
    glance(pos, sec) {
      if (!cur || !G) return false;
      const s = Math.min(10, Math.max(1.5, sec || 5));
      if (pos === "dog" || pos === "lookdog") GL = { t: 0, dur: s, kind: pos === "dog" ? "dog" : "dogl" };
      else if (Array.isArray(pos)) GL = { t: 0, dur: Math.min(s, 6), kind: "pt", pt: pos.length === 2 ? [pos[0], 1.2, pos[1]] : pos };
      else return false;
      if (GL.kind === "dogl") GL.kind = "dogl";
      cur.route.G = G;
      return true;
    },
    _sim: async (name, gAt, gSec, dur) => {
      const g = await loadGrid(), def = typeof name === "object" ? name : ROUTES[name], route = buildRoute(g, def, api() && api().pose());
      route.G = g;
      const N = window.__neytan, wasP = N && N.S.paused, out = [], sh_ = mkShape(g.wpm), st_ = {};
      if (N) N.S.paused = true;
      GL = null;
      fadeT = -1;
      for (let i = 0; i < dur * 30; i++) {
        const dt = 1 / 30;
        if (N) N.step(dt);
        for (const q of Array.isArray(gAt) ? gAt : [[gAt, gSec]]) if (i === Math.round(q[0] * 30)) GL = q[2] ? { t: 0, dur: q[1], kind: "pt", pt: q[2] } : { t: 0, dur: q[1], kind: "dog" };
        const had = !!GL, s_ = shaped(dt, route, sh_, st_);
        if (!s_) break;
        const inf = N ? N.info() : { x: 0, z: 0 };
        out.push([s_.x, s_.y, s_.z, s_.yaw, s_.pitch, had ? 1 : 0, inf.x, inf.z]);
      }
      GL = null;
      if (N) N.S.paused = wasP;
      return out;
    },
    stopOf: (n) => {
      const d = ROUTES[n];
      return d ? d.stops[d.stops.length - 1] : null;
    },
    /* kam2 */
    goTo: (def) => play(def, {}),
    fade() {
      autoOn = false;
      loopName = null;
      if (cur) fadeT = 0;
    },
    prepare: () => loadGrid(),
    freeAt: (x, z, lvl) => {
      if (!G) return 9;
      return distAt(G, distField(G, lvl == null ? 0.3 : lvl), x, z);
    },
    list: () => ORDER.slice(),
    labels: () => Object.fromEntries(ORDER.map((k) => [k, ROUTES[k].label])),
    state: () => ({ playing: cur ? cur.name : null, t: cur ? +cur.route.t.toFixed(1) : 0, T: cur ? +cur.route.T.toFixed(1) : 0, auto: autoOn, loop: loopName, len_m: cur ? +cur.route.len.toFixed(1) : 0, notes: cur ? cur.route.notes : [] }),
    auto(on) {
      autoOn = on === void 0 ? !autoOn : !!on;
      if (autoOn) {
        autoIdx = ORDER.length - 1;
        if (!cur) onDone();
      }
      return autoOn;
    },
    /* poseAt: детермінована поза обльоту name у момент t (с), крок 1/30 с, без камери; для перевірки й зйомки */
    poseAt: async (n, t, from) => {
      n = ALIAS[String(n).toLowerCase()] || n;
      const g = await loadGrid();
      const r = buildRoute(g, ROUTES[n], from || null);
      let s = null, k = Math.round(t * 30);
      for (let i = 0; i < k; i++) {
        const q = r.step(1 / 30);
        if (!q) break;
        s = q;
      }
      return s;
    },
    _build: async (n) => {
      const g = await loadGrid();
      return buildRoute(g, ROUTES[n], api() && api().pose());
    }
  };
  window.__politTick = () => {
    if (!ready) {
      if (window.__surf && window.__surf.hasFloor && api()) {
        ready = true;
        if (OBS) {
          autoOn = true;
          autoIdx = ORDER.length - 1;
          setTimeout(onDone, 1500);
        }
      }
      return;
    }
    const t = nowMs();
    if (wasCur && !cur) {
      wasCur = false;
      const byInput = !OBS && t - lastTouch < 3e3;
      if (byInput) {
        autoOn = false;
        loopName = null;
      } else onDone();
    }
    wasCur = !!cur;
    if (IDLEFLY && !OBS && !cur && !autoOn && !softOn() && t - lastTouch > 6e4 && t - started > 6e4) {
      let ph = null;
      try {
        ph = window.__gift && window.__gift.state().phase;
      } catch {
      }
      const fl = window.__app && window.__app.intro && window.__app.intro().flying;
      if (!fl && (!ph || ph === "closed")) {
        autoOn = true;
        autoIdx = ORDER.length - 1;
        onDone();
      }
    }
  };
}
export {
  ROUTES,
  buildRoute,
  initPolit,
  prepGrid
};
