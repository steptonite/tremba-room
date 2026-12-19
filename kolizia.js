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
  const good = { x: NaN, y: NaN, z: NaN };
  const S = () => window.__surf;
  const margin = () => (opts.marginM || 0.25) * S().wpm;
  function rayDist(s, x, y, z, dx, dz, R) {
    const st = s.cell * 0.5;
    for (let d = st; d <= R + 1e-6; d += st) {
      const px = x + dx * d, pz = z + dz * d;
      if (!s.hasFloor(px, pz) || s.heightAt(px, pz) > y) return d;
    }
    return R + 1;
  }
  function clearance(c, R) {
    const s = S();
    let m = R;
    for (const [dx, dz] of DIRS) {
      const d = rayDist(s, c.x, c.y, c.z, dx, dz, R);
      if (d < m) m = d;
    }
    return m;
  }
  function inside(c, rM) {
    const s = S();
    if (!s) return false;
    const r = (rM || 0) * s.wpm;
    if (!s.hasFloor(c.x, c.z) || c.y < s.heightAt(c.x, c.z) + r) return true;
    if (r > 0 && clearance(c, r) < r) return true;
    return false;
  }
  function resolve(c, v) {
    const s = S();
    if (!s || !s.hasFloor) return false;
    const R = margin();
    let hit = false;
    for (let it = 0; it < 4; it++) {
      let px = 0, pz = 0, py = 0, moved = false;
      const h = s.heightAt(c.x, c.z);
      if (!s.hasFloor(c.x, c.z) || c.y < h - 0.6 * s.wpm) {
        if (!isNaN(good.x)) {
          c.x = good.x;
          c.y = good.y;
          c.z = good.z;
          if (v) {
            v.x = v.y = v.z = 0;
          }
          return true;
        }
      } else if (c.y < h + R) {
        py = h + R - c.y;
        moved = true;
      }
      const y = c.y + py;
      for (const [dx, dz] of DIRS) {
        const d = rayDist(s, c.x, y, c.z, dx, dz, R);
        if (d < R) {
          px -= dx * (R - d) / (NDIR / 4);
          pz -= dz * (R - d) / (NDIR / 4);
          moved = true;
        }
      }
      if (!moved) break;
      hit = true;
      c.x += px;
      c.z += pz;
      c.y += py;
      if (v) {
        const l = Math.hypot(px, py, pz) || 1, nx = px / l, ny = py / l, nz = pz / l, vn = v.x * nx + v.y * ny + v.z * nz;
        if (vn < 0) {
          v.x -= nx * vn;
          v.y -= ny * vn;
          v.z -= nz * vn;
        }
      }
    }
    if (!inside(c, 0.2)) {
      good.x = c.x;
      good.y = c.y;
      good.z = c.z;
    } else if (!isNaN(good.x) && inside(c, 0)) {
      c.x = good.x;
      c.y = good.y;
      c.z = good.z;
      if (v) {
        v.x = v.y = v.z = 0;
      }
      hit = true;
    }
    return hit;
  }
  window.__kol = { resolve, inside, clearance };
  return window.__kol;
}
export {
  initKolizia
};
