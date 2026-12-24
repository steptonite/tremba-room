const NDIR = 16;
function initKolizia(opts = {}) {
  if (window.__kol) return window.__kol;
  const q = new URLSearchParams(location.search);
  if (q.get("kol") === "0") return null;
  const DIRS = [];
  for (let i = 0; i < NDIR; i++) {
    const a = i * 2 * Math.PI / NDIR;
    DIRS.push([Math.cos(a), Math.sin(a)]);
  }
  const S = () => window.__surf;
  const margin = () => (opts.marginM || 0.25) * S().wpm;
  let G = null;
  const good = { x: NaN, y: NaN, z: NaN }, last = { x: NaN, y: NaN, z: NaN };
  let Re = null;
  function build(s) {
    const b = s.bounds, c = s.cell, w = s.wpm;
    let X0 = 1e9, X1 = -1e9, Z0 = 1e9, Z1 = -1e9;
    for (const [i, j] of [[0, 0], [1, 0], [1, 1], [0, 1]]) {
      const x = b.O[0] + b.e1[0] * b.size[0] * i + b.e2[0] * b.size[1] * j, z = b.O[2] + b.e1[2] * b.size[0] * i + b.e2[2] * b.size[1] * j;
      X0 = Math.min(X0, x);
      X1 = Math.max(X1, x);
      Z0 = Math.min(Z0, z);
      Z1 = Math.max(Z1, z);
    }
    const nx = Math.ceil((X1 - X0) / c), nz = Math.ceil((Z1 - Z0) / c), N = nx * nz, H = new Float32Array(N), F = new Uint8Array(N), U = new Float32Array(N).fill(NaN), removed = [];
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
      const x = X0 + (i + 0.5) * c, z = Z0 + (j + 0.5) * c, k = j * nx + i;
      F[k] = s.hasFloor(x, z) ? 1 : 0;
      H[k] = s.heightAt(x, z);
    }
    const seen = new Int32Array(N), m2 = c * c / (w * w);
    let stamp = 0;
    for (const L of [2.2, 1.8, 1.4, 1, 0.6]) {
      const lv = s.floorY + L * w;
      stamp++;
      for (let k0 = 0; k0 < N; k0++) {
        if (seen[k0] === stamp || !F[k0] || H[k0] < lv) continue;
        const st = [k0], cells = [], ring = [];
        seen[k0] = stamp;
        let edge = false, mn = 1e9;
        while (st.length) {
          const a = st.pop(), i = a % nx, j = a / nx | 0;
          cells.push(a);
          if (H[a] < mn) mn = H[a];
          for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
            if (!di && !dj) continue;
            const ii = i + di, jj = j + dj;
            if (ii < 0 || jj < 0 || ii >= nx || jj >= nz) {
              edge = true;
              continue;
            }
            const e = jj * nx + ii;
            if (!F[e]) {
              edge = true;
              continue;
            }
            if (H[e] >= lv) {
              if (seen[e] !== stamp) {
                seen[e] = stamp;
                st.push(e);
              }
            } else ring.push(H[e]);
          }
        }
        const area = cells.length * m2, hang = L === 2.2 && area < 0.3, spike = area < 0.02;
        if (edge || !ring.length || !(hang || spike)) continue;
        ring.sort((p, r) => p - r);
        const med = ring[ring.length >> 1];
        if (mn - med < 0.3 * w) continue;
        for (const a of cells) {
          H[a] = med;
          if (hang) U[a] = mn;
        }
        removed.push({ x: +(X0 + (cells[0] % nx + 0.5) * c).toFixed(1), z: +(Z0 + ((cells[0] / nx | 0) + 0.5) * c).toFixed(1), n: cells.length, niz: +((mn - s.floorY) / w).toFixed(2), navkolo: +((med - s.floorY) / w).toFixed(2) });
      }
    }
    const idx = (x, z) => {
      const i = Math.floor((x - X0) / c), j = Math.floor((z - Z0) / c);
      return i < 0 || j < 0 || i >= nx || j >= nz ? -1 : j * nx + i;
    };
    return {
      s,
      removed,
      base: (x, z) => {
        const k = idx(x, z);
        return k < 0 ? 1e9 : H[k];
      },
      low: (x, z) => {
        const k = idx(x, z);
        return k < 0 || isNaN(U[k]) ? 1e9 : U[k];
      },
      /* n741 */
      solid: (x, z, y, up) => {
        const k = idx(x, z);
        return k < 0 || !F[k] || H[k] > y || U[k] < y + up;
      }
    };
  }
  const map = () => {
    const s = S();
    if (!s || !s.hasFloor) return null;
    if (!G || G.s !== s) G = build(s);
    return G;
  };
  function rayDist(g, x, y, z, dx, dz, R) {
    const st = g.s.cell * 0.5, up = 0.12 * g.s.wpm;
    for (let d = st; d <= R + 1e-6; d += st) if (g.solid(x + dx * d, z + dz * d, y, up)) return d;
    return R + 1;
  }
  function clearance(c, R) {
    const g = map();
    if (!g) return R;
    let m = R;
    for (const [dx, dz] of DIRS) {
      const d = rayDist(g, c.x, c.y, c.z, dx, dz, R);
      if (d < m) m = d;
    }
    return m;
  }
  function inside(c, rM) {
    const g = map();
    if (!g) return false;
    const r = (rM || 0) * g.s.wpm;
    if (g.solid(c.x, c.z, c.y - r, r)) return true;
    return r > 0 && clearance(c, r) < r;
  }
  const cut = (v, nx, ny, nz) => {
    if (!v) return;
    const l = Math.hypot(nx, ny, nz);
    if (l < 1e-9) return;
    nx /= l;
    ny /= l;
    nz /= l;
    const vn = v.x * nx + v.y * ny + v.z * nz;
    if (vn < 0) {
      v.x -= nx * vn;
      v.y -= ny * vn;
      v.z -= nz * vn;
    }
  };
  function resolve(c, v) {
    const g = map();
    if (!g) return false;
    const w = g.s.wpm, R = margin(), up = 0.12 * w;
    let hit = false;
    if (!(Math.hypot(c.x - last.x, c.y - last.y, c.z - last.z) < 0.35 * w)) {
      good.x = NaN;
      Re = g.solid(c.x, c.z, c.y, up) ? 0 : Math.min(clearance(c, R), Math.max(0, c.y - g.base(c.x, c.z)), R);
    }
    if (Re > 0 || !g.solid(c.x, c.z, c.y, up)) {
      for (let it = 0; it < 4 && Re > 0; it++) {
        let px = 0, pz = 0, py = 0;
        const b = g.base(c.x, c.z);
        if (!g.solid(c.x, c.z, c.y + 0.6 * w, -0.6 * w + up) && c.y < b + Re) py = b + Re - c.y;
        for (const [dx, dz] of DIRS) {
          const d = rayDist(g, c.x, c.y + py, c.z, dx, dz, Re);
          if (d < Re) {
            px -= dx * (Re - d) / (NDIR / 4);
            pz -= dz * (Re - d) / (NDIR / 4);
          }
        }
        const pl = Math.hypot(px, py, pz);
        if (pl < 1e-6) break;
        hit = true;
        if (pl > 0.01 * w) {
          const kp = 0.01 * w / pl;
          px *= kp;
          py *= kp;
          pz *= kp;
        }
        c.x += px;
        c.y += py;
        c.z += pz;
        cut(v, px, py, pz);
      }
      if (g.solid(c.x, c.z, c.y, up) && !isNaN(good.x)) {
        hit = true;
        const a = !g.solid(c.x, good.z, c.y, up), b = !g.solid(good.x, c.z, c.y, up);
        if (a && (!b || Math.abs(c.x - good.x) >= Math.abs(c.z - good.z))) {
          c.z = good.z;
          if (v) v.z = 0;
        } else if (b) {
          c.x = good.x;
          if (v) v.x = 0;
        } else {
          c.x = good.x;
          c.y = good.y;
          c.z = good.z;
          if (v) v.x = v.y = v.z = 0;
        }
      }
      if (!g.solid(c.x, c.z, c.y, up)) {
        good.x = c.x;
        good.y = c.y;
        good.z = c.z;
        Re = Math.max(Re, Math.min(R, clearance(c, R), Math.max(0, c.y - g.base(c.x, c.z))));
      }
    }
    last.x = c.x;
    last.y = c.y;
    last.z = c.z;
    return hit;
  }
  let NAV = null;
  function nav(g) {
    if (NAV && NAV.g === g) return NAV;
    const s = g.s, w = s.wpm, b = s.bounds;
    let X0 = 1e9, X1 = -1e9, Z0 = 1e9, Z1 = -1e9;
    for (const [i, j] of [[0, 0], [1, 0], [1, 1], [0, 1]]) {
      const x = b.O[0] + b.e1[0] * b.size[0] * i + b.e2[0] * b.size[1] * j, z = b.O[2] + b.e1[2] * b.size[0] * i + b.e2[2] * b.size[1] * j;
      X0 = Math.min(X0, x);
      X1 = Math.max(X1, x);
      Z0 = Math.min(Z0, z);
      Z1 = Math.max(Z1, z);
    }
    const c = 0.1 * w, nx = Math.ceil((X1 - X0) / c), nz = Math.ceil((Z1 - Z0) / c), H = new Float32Array(nx * nz).fill(-1e9), U = new Float32Array(nx * nz).fill(1e9), F = new Uint8Array(nx * nz).fill(1);
    for (let z = Z0 + s.cell / 2; z < Z1; z += s.cell) for (let x = X0 + s.cell / 2; x < X1; x += s.cell) {
      const k = Math.min(nz - 1, (z - Z0) / c | 0) * nx + Math.min(nx - 1, (x - X0) / c | 0);
      if (!s.hasFloor(x, z)) {
        F[k] = 0;
        continue;
      }
      const h = g.base(x, z);
      if (h > H[k]) H[k] = h;
      const u = g.low(x, z);
      if (u < U[k]) U[k] = u;
    }
    const R = 0.45 * w, rc = Math.ceil(R / c), top = s.ceilY === void 0 ? s.floorY + 2.8 * w : s.ceilY;
    const dist = (x, y, z) => {
      let m = Math.min(R, Math.max(0, y - s.floorY), Math.max(0, top - y));
      const i0 = Math.floor((x - X0) / c), j0 = Math.floor((z - Z0) / c);
      for (let j = j0 - rc; j <= j0 + rc; j++) {
        const dz = Math.max(0, Z0 + j * c - z, z - Z0 - (j + 1) * c);
        if (dz >= m) continue;
        for (let i = i0 - rc; i <= i0 + rc; i++) {
          const dx = Math.max(0, X0 + i * c - x, x - X0 - (i + 1) * c), q2 = dx * dx + dz * dz;
          if (q2 >= m * m) continue;
          let dy = 0;
          if (i >= 0 && j >= 0 && i < nx && j < nz) {
            const k = j * nx + i;
            if (F[k]) dy = Math.max(0, Math.min(y - H[k], U[k] - y));
          }
          const d = Math.sqrt(q2 + dy * dy);
          if (d < m) m = d;
        }
      }
      return m;
    };
    const st = 0.15 * w, gx = Math.ceil((X1 - X0) / st) + 1, gz = Math.ceil((Z1 - Z0) / st) + 1, gy = Math.ceil((top - s.floorY) / st) + 1;
    return NAV = { g, w, dist, X0, Z0, Y0: s.floorY, st, gx, gy, gz, cache: new Float32Array(gx * gy * gz).fill(-1) };
  }
  const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  const far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  function slack(N, a, b, need) {
    const n = Math.max(1, Math.ceil(far(a, b) / (0.05 * N.w)));
    let m = 1e9;
    for (let i = 0; i <= n; i++) {
      const p = mix(a, b, i / n), e = N.dist(p[0], p[1], p[2]) - need(p);
      if (e < m) m = e;
    }
    return m;
  }
  function astar(N, A, B, need) {
    const { gx, gy, gz, st, X0, Y0, Z0, cache, w } = N, T = gx * gy * gz, cl = (v, n) => Math.max(0, Math.min(n - 1, v));
    const id = (p) => (cl(Math.round((p[1] - Y0) / st), gy) * gz + cl(Math.round((p[2] - Z0) / st), gz)) * gx + cl(Math.round((p[0] - X0) / st), gx);
    const at = (k) => {
      const i = k % gx, q2 = k / gx | 0;
      return [X0 + i * st, Y0 + (q2 / gz | 0) * st, Z0 + q2 % gz * st];
    };
    const s0 = id(A), s1 = id(B), G2 = new Float32Array(T).fill(Infinity), from = new Int32Array(T).fill(-1), done = new Uint8Array(T), hk = [], hv = [], E = at(s1);
    const push = (k, v) => {
      let i = hk.length;
      hk.push(k);
      hv.push(v);
      while (i) {
        const p = i - 1 >> 1;
        if (hv[p] <= v) break;
        hk[i] = hk[p];
        hv[i] = hv[p];
        i = p;
      }
      hk[i] = k;
      hv[i] = v;
    };
    const pop = () => {
      const top = hk[0], k = hk.pop(), v = hv.pop(), n = hk.length;
      if (n) {
        let i = 0;
        for (; ; ) {
          let c = 2 * i + 1;
          if (c >= n) break;
          if (c + 1 < n && hv[c + 1] < hv[c]) c++;
          if (hv[c] >= v) break;
          hk[i] = hk[c];
          hv[i] = hv[c];
          i = c;
        }
        hk[i] = k;
        hv[i] = v;
      }
      return top;
    };
    G2[s0] = 0;
    push(s0, far(at(s0), E));
    while (hk.length) {
      const k = pop();
      if (done[k]) continue;
      done[k] = 1;
      if (k === s1) break;
      const i = k % gx, q2 = k / gx | 0, j = q2 % gz, y = q2 / gz | 0;
      for (let dy = -1; dy <= 1; dy++) for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
        const a = i + di, b = j + dj, c = y + dy;
        if (!di && !dj && !dy || a < 0 || b < 0 || c < 0 || a >= gx || b >= gz || c >= gy) continue;
        const m = (c * gz + b) * gx + a;
        if (done[m]) continue;
        const p = at(m);
        let d = cache[m];
        if (d < 0) d = cache[m] = N.dist(p[0], p[1], p[2]);
        const short = Math.max(0, need(p) - d) / (0.35 * w), pen = short > 0 ? 40 * short + (d < 0.05 * w ? 400 : 0) : 0, v = G2[k] + st * Math.hypot(di, dj, dy) * (1 + pen);
        if (v < G2[m]) {
          G2[m] = v;
          from[m] = k;
          push(m, v + far(p, E));
        }
      }
    }
    const path = [];
    for (let k = s1; k >= 0; k = from[k]) {
      path.push(at(k));
      if (k === s0) break;
    }
    path.reverse();
    path[0] = A;
    path[path.length - 1] = B;
    return path;
  }
  function shliakh(a, b) {
    const g = map();
    if (!g) return null;
    const N = nav(g), w = N.w, A = [a.x, a.y, a.z], B = [b.x, b.y, b.z];
    const R0 = 0.38 * w, dA = N.dist(A[0], A[1], A[2]), dB = N.dist(B[0], B[1], B[2]), need = (p) => Math.min(R0, dA + 0.5 * far(p, A), dB + 0.5 * far(p, B));
    let pts = [A, B];
    if (far(A, B) > 0.05 * w && slack(N, A, B, need) < -0.02 * w) {
      let raw = astar(N, A, B, need);
      const sl = raw.map((p, i2) => i2 ? slack(N, raw[i2 - 1], p, need) : 1e9), cut2 = [raw[0]];
      for (let i2 = 0; i2 < raw.length - 1; ) {
        let best = i2 + 1, low = sl[i2 + 1];
        for (let j = i2 + 2; j < raw.length; j++) {
          low = Math.min(low, sl[j]);
          if (slack(N, raw[i2], raw[j], need) >= Math.min(0, low) - 0.01 * w) best = j;
        }
        cut2.push(raw[best]);
        i2 = best;
      }
      pts = [cut2[0]];
      for (let i2 = 1; i2 < cut2.length; i2++) {
        const n = Math.max(1, Math.ceil(far(cut2[i2 - 1], cut2[i2]) / (0.1 * w)));
        for (let k = 1; k <= n; k++) pts.push(mix(cut2[i2 - 1], cut2[i2], k / n));
      }
      const spare = pts.map((p) => Math.min(0, N.dist(p[0], p[1], p[2]) - need(p)));
      for (let it = 0; it < 40; it++) for (let i2 = 1; i2 < pts.length - 1; i2++) {
        const q2 = mix(pts[i2 - 1], pts[i2 + 1], 0.5);
        if (N.dist(q2[0], q2[1], q2[2]) - need(q2) >= spare[i2] - 5e-3 * w) pts[i2] = q2;
      }
    }
    const len = [0];
    for (let i2 = 1; i2 < pts.length; i2++) len.push(len[i2 - 1] + far(pts[i2 - 1], pts[i2]));
    const L = len[len.length - 1] || 1;
    let i = 1;
    return (u, out) => {
      const d = Math.max(0, Math.min(1, u)) * L;
      while (i < len.length - 1 && len[i] < d) i++;
      while (i > 1 && len[i - 1] > d) i--;
      const t = len[i] > len[i - 1] ? (d - len[i - 1]) / (len[i] - len[i - 1]) : 1, p = mix(pts[i - 1], pts[i], Math.max(0, Math.min(1, t)));
      out.x = p[0];
      out.y = p[1];
      out.z = p[2];
      return out;
    };
  }
  window.__kol = { resolve, inside, clearance, shliakh, karta: map, clean: () => (map() || {}).removed };
  return window.__kol;
}
export {
  initKolizia
};
