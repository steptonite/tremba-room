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
    return { s, removed, base: (x, z) => {
      const k = idx(x, z);
      return k < 0 ? 1e9 : H[k];
    }, solid: (x, z, y, up) => {
      const k = idx(x, z);
      return k < 0 || !F[k] || H[k] > y || U[k] < y + up;
    } };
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
  window.__kol = { resolve, inside, clearance, clean: () => (map() || {}).removed };
  return window.__kol;
}
export {
  initKolizia
};
