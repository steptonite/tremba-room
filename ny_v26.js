const WPM = 5.884;
let NY = null;
async function initNy(ctx) {
  if (NY) return NY;
  const { scene, THREE, camera, renderer, qs } = ctx;
  const PILE = qs.get("pile") === "1";
  const rnd = (a, b) => a + Math.random() * (b - a);
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const U = {
    tH: { value: null },
    tS: { value: null },
    tC: { value: null },
    uO: { value: new THREE.Vector2(0, 0) },
    uC: { value: 0.1 },
    uN: { value: new THREE.Vector2(2, 2) },
    uCam: { value: new THREE.Vector3() },
    uT: { value: 0 },
    uScale: { value: 500 },
    uLight: { value: 1 },
    uRec: { value: new THREE.Color(1, 1, 1) }
  };
  const OCC = `
uniform sampler2D tH; uniform vec2 uO; uniform float uC; uniform vec2 uN; uniform vec3 uCam;
float nyOcc(vec3 P){ // 0 = видно, 1 = закрито меблями/стінами (heightmap як суцільні блоки)
  float vis = 1.0;
  for (int k = 1; k <= 18; k++){
    float t = float(k) / 19.0 * 0.97;
    vec3 p = mix(uCam, P, t);
    vec2 g = floor((p.xz - uO) / uC);
    if (g.x < 0.0 || g.y < 0.0 || g.x >= uN.x || g.y >= uN.y) continue;
    float h = texelFetch(tH, ivec2(g), 0).r;
    vis *= 1.0 - smoothstep(0.12, 0.40, h - p.y);
  }
  return 1.0 - vis;
}`;
  window.__nyOcc = { glsl: OCC, U };
  const G = { ready: false, nx: 0, nz: 0, c: 0.1, ox: 0, oz: 0, H: null, NYv: null, blocked: null, boost: null, dist: null, valid: null, nvalid: 0, floorY: 0, ceilY: 10, raw: null, disp: null, tmp: null, col: null, flat: true, melt: false };
  const nrm = (v) => Array.isArray(v) ? v : v && v.x !== void 0 ? [v.x, v.y, v.z] : [0, 1, 0];
  const getBounds = (s) => {
    const b = s.bounds;
    if (!b) return null;
    if (b.O && b.e1 && b.e2 && b.size) {
      const cs = [[0, 0], [b.size[0], 0], [0, b.size[1]], [b.size[0], b.size[1]]].map(([u, v]) => [b.O[0] + b.e1[0] * u + b.e2[0] * v, b.O[2] + b.e1[2] * u + b.e2[2] * v]);
      return { x0: Math.min(...cs.map((q) => q[0])), x1: Math.max(...cs.map((q) => q[0])), z0: Math.min(...cs.map((q) => q[1])), z1: Math.max(...cs.map((q) => q[1])), box: b };
    }
    if (Array.isArray(b) && b.length === 4) return { x0: b[0], z0: b[1], x1: b[2], z1: b[3] };
    if (Array.isArray(b) && b.length === 6) return { x0: b[0], z0: b[2], x1: b[3], z1: b[5] };
    if (b.x0 !== void 0) return { x0: b.x0, z0: b.z0, x1: b.x1, z1: b.z1 };
    if (b.minX !== void 0) return { x0: b.minX, z0: b.minZ, x1: b.maxX, z1: b.maxZ };
    if (b.min && b.max) {
      const mn = nrm(b.min), mx = nrm(b.max);
      return mn.length === 2 ? { x0: mn[0], z0: mn[1], x1: mx[0], z1: mx[1] } : { x0: mn[0], z0: mn[2], x1: mx[0], z1: mx[2] };
    }
    return null;
  };
  async function flatSurf() {
    const pl = (await (await fetch("shell_v3geo/planes.json")).json()).planes, f = pl.floor, c = pl.ceiling, O = f.origin, A = f.e1, B = f.e2;
    const inside = (x, z) => {
      const dx = x - O[0], dz = z - O[2], u = dx * A[0] + dz * A[2], v = dx * B[0] + dz * B[2];
      return u > 0 && u < f.L1 && v > 0 && v < f.L2;
    };
    const xs = [0, f.L1].flatMap((u) => [0, f.L2].map((v) => [O[0] + A[0] * u + B[0] * v, O[2] + A[2] * u + B[2] * v]));
    return {
      floorY: O[1],
      ceilY: c.origin[1],
      bounds: { x0: Math.min(...xs.map((p) => p[0])), x1: Math.max(...xs.map((p) => p[0])), z0: Math.min(...xs.map((p) => p[1])), z1: Math.max(...xs.map((p) => p[1])) },
      heightAt: () => O[1],
      normalAt: () => [0, 1, 0],
      isOpen: inside,
      flat: true
    };
  }
  function buildGrid(s) {
    const b = getBounds(s);
    const range = Math.max(b.x1 - b.x0, b.z1 - b.z0);
    const c = Math.max(0.06, range / 480);
    const nx = Math.ceil((b.x1 - b.x0) / c), nz = Math.ceil((b.z1 - b.z0) / c);
    Object.assign(G, { nx, nz, c, ox: b.x0, oz: b.z0, floorY: s.floorY, ceilY: s.ceilY, flat: !!s.flat });
    const n = nx * nz;
    G.H = new Float32Array(n);
    G.NYv = new Float32Array(n);
    G.blocked = new Uint8Array(n);
    G.raw = new Float32Array(n);
    G.dent = new Float32Array(n);
    G.disp = new Float32Array(n);
    G.tmp = new Float32Array(n);
    const top = s.ceilY - 0.35, BIG = s.ceilY + 6, bx = b.box;
    const inBox = bx ? (x, z) => {
      const dx = x - bx.O[0], dz = z - bx.O[2], q1 = dx * bx.e1[0] + dz * bx.e1[2], q2 = dx * bx.e2[0] + dz * bx.e2[2];
      return q1 >= 0 && q1 <= bx.size[0] && q2 >= 0 && q2 <= bx.size[1];
    } : () => true;
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
      const x = b.x0 + (i + 0.5) * c, z = b.z0 + (j + 0.5) * c, k = j * nx + i;
      let h = NaN, ny = 1;
      try {
        h = s.heightAt(x, z);
        ny = nrm(s.normalAt(x, z))[1];
      } catch (e) {
      }
      const ok = Number.isFinite(h) && h < top && inBox(x, z) && (s.flat ? s.isOpen(x, z) : true);
      if (!ok) {
        G.H[k] = BIG;
        G.blocked[k] = 1;
        G.NYv[k] = 0;
      } else {
        G.H[k] = h;
        G.NYv[k] = Number.isFinite(ny) ? ny : 1;
      }
    }
    const STEP = 0.06 * WPM;
    G.STEP = STEP;
    {
      const w = new Float32Array(25);
      let Hm = new Float32Array(n);
      const med = (src, dst) => {
        for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
          const k = j * nx + i;
          if (G.blocked[k]) {
            dst[k] = src[k];
            continue;
          }
          let m = 0;
          for (let dj = -2; dj <= 2; dj++) {
            const jj = j + dj;
            if (jj < 0 || jj >= nz) continue;
            for (let di = -2; di <= 2; di++) {
              const ii = i + di;
              if (ii < 0 || ii >= nx) continue;
              const kk = jj * nx + ii;
              if (!G.blocked[kk]) w[m++] = src[kk];
            }
          }
          const sub = w.subarray(0, m).sort();
          dst[k] = sub[m >> 1];
        }
      };
      const M1 = new Float32Array(n);
      med(G.H, M1);
      med(M1, Hm);
      let A = Hm, Bf = new Float32Array(n);
      const pass = c < 0.07 ? 3 : 2;
      for (let q = 0; q < pass; q++) {
        for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
          const k = j * nx + i;
          if (G.blocked[k]) {
            Bf[k] = A[k];
            continue;
          }
          const h0 = A[k];
          let sm = h0 * 2, ws = 2;
          for (let e = 0; e < 4; e++) {
            const ii = i + (e === 0 ? -1 : e === 1 ? 1 : 0), jj = j + (e === 2 ? -1 : e === 3 ? 1 : 0);
            if (ii < 0 || jj < 0 || ii >= nx || jj >= nz) continue;
            const kk = jj * nx + ii;
            if (G.blocked[kk] || Math.abs(A[kk] - h0) > STEP) continue;
            sm += A[kk];
            ws++;
          }
          Bf[k] = sm / ws;
        }
        const t = A;
        A = Bf;
        Bf = t;
      }
      G.H.set(A);
      for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
        const k = j * nx + i;
        if (G.blocked[k]) {
          G.NYv[k] = 0;
          continue;
        }
        const h0 = G.H[k];
        const g = (kk) => kk < 0 || G.blocked[kk] || Math.abs(G.H[kk] - h0) > STEP ? h0 : G.H[kk];
        const ia = Math.min(nx - 1, i + 2), ib = Math.max(0, i - 2), ja = Math.min(nz - 1, j + 2), jb = Math.max(0, j - 2);
        const gx = (g(j * nx + ia) - g(j * nx + ib)) / (Math.max(1, ia - ib) * c), gz = (g(ja * nx + i) - g(jb * nx + i)) / (Math.max(1, ja - jb) * c);
        G.NYv[k] = 1 / Math.hypot(gx, 1, gz);
      }
    }
    const chamfer = (D2) => {
      const w1 = c, w2 = c * 1.414;
      for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
        const k = j * nx + i;
        let d = D2[k];
        if (i > 0) d = Math.min(d, D2[k - 1] + w1);
        if (j > 0) {
          d = Math.min(d, D2[k - nx] + w1);
          if (i > 0) d = Math.min(d, D2[k - nx - 1] + w2);
          if (i < nx - 1) d = Math.min(d, D2[k - nx + 1] + w2);
        }
        D2[k] = d;
      }
      for (let j = nz - 1; j >= 0; j--) for (let i = nx - 1; i >= 0; i--) {
        const k = j * nx + i;
        let d = D2[k];
        if (i < nx - 1) d = Math.min(d, D2[k + 1] + w1);
        if (j < nz - 1) {
          d = Math.min(d, D2[k + nx] + w1);
          if (i < nx - 1) d = Math.min(d, D2[k + nx + 1] + w2);
          if (i > 0) d = Math.min(d, D2[k + nx - 1] + w2);
        }
        D2[k] = d;
      }
      return D2;
    };
    const D = new Float32Array(n).fill(1e9), DE = new Float32Array(n).fill(1e9);
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
      const k = j * nx + i;
      let ob = G.blocked[k] === 1, st = false;
      if (!ob) {
        const h = G.H[k];
        for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const a = i + di, bb = j + dj;
          if (a < 0 || bb < 0 || a >= nx || bb >= nz) {
            ob = true;
            break;
          }
          const kk = bb * nx + a;
          if (G.blocked[kk]) {
            ob = true;
            continue;
          }
          if (Math.abs(G.H[kk] - h) > STEP) {
            ob = true;
            st = true;
          }
        }
      }
      if (ob) D[k] = 0;
      if (st) DE[k] = 0;
    }
    G.dist = chamfer(D);
    G.boost = new Float32Array(n);
    const vl = [];
    for (let k = 0; k < n; k++) {
      G.boost[k] = 1 + 2.4 * Math.exp(-G.dist[k] / 0.9);
      if (!G.blocked[k] && G.NYv[k] > 0.7) vl.push(k);
    }
    G.valid = Int32Array.from(vl);
    G.nvalid = vl.length;
    {
      const fl = new Uint8Array(n);
      for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
        const k = j * nx + i;
        if (G.blocked[k]) continue;
        const h0 = G.H[k];
        let f = 0;
        if (i > 0 && !G.blocked[k - 1] && Math.abs(G.H[k - 1] - h0) <= STEP) f |= 1;
        if (i < nx - 1 && !G.blocked[k + 1] && Math.abs(G.H[k + 1] - h0) <= STEP) f |= 2;
        if (j > 0 && !G.blocked[k - nx] && Math.abs(G.H[k - nx] - h0) <= STEP) f |= 4;
        if (j < nz - 1 && !G.blocked[k + nx] && Math.abs(G.H[k + nx] - h0) <= STEP) f |= 8;
        fl[k] = f;
      }
      G.nbf = fl;
    }
    const mkF = (arr) => {
      const t = new THREE.DataTexture(arr, nx, nz, THREE.RedFormat, THREE.FloatType);
      t.minFilter = t.magFilter = THREE.NearestFilter;
      t.generateMipmaps = false;
      t.flipY = false;
      t.needsUpdate = true;
      return t;
    };
    U.tH.value = mkF(G.H);
    U.tS.value = mkF(G.disp);
    G.col = new Uint8Array(n * 4);
    for (let k = 0; k < n; k++) {
      G.col[k * 4] = 40;
      G.col[k * 4 + 1] = 38;
      G.col[k * 4 + 2] = 42;
      G.col[k * 4 + 3] = 255;
    }
    const tc = new THREE.DataTexture(G.col, nx, nz, THREE.RGBAFormat, THREE.UnsignedByteType);
    tc.minFilter = tc.magFilter = THREE.LinearFilter;
    tc.generateMipmaps = false;
    tc.flipY = false;
    tc.needsUpdate = true;
    U.tC.value = tc;
    G.tcTex = tc;
    U.uO.value.set(G.ox, G.oz);
    U.uC.value = c;
    U.uN.value.set(nx, nz);
    G.ready = true;
  }
  const LOW = qs.get("q") === "low" || navigator.maxTouchPoints > 0 && /Mobi|Android|iPhone|iPad/.test(navigator.userAgent);
  const MAXF = LOW ? 5e3 : 14e3, MAXFX = 900, LVL = [0, 0.15, 0.5, 1], CMU = WPM / 100, FBOX = 32;
  Object.assign(U, { uGrow: { value: 0 }, tD: { value: null }, uDO: { value: new THREE.Vector2() }, uDS: { value: new THREE.Vector2(1, 1) }, uPh: { value: 0 }, uWind: { value: new THREE.Vector2(-0.55, 0.18) }, uAmp: { value: 0.35 }, tT: { value: null }, uTO: { value: new THREE.Vector2() }, uTS: { value: new THREE.Vector2(1, 1) }, uFall: { value: 2 }, uFloor: { value: 0 }, uCeil: { value: 10 }, uOver: { value: 0 }, tP: { value: null }, uFlY: { value: -8.967 } });
  const S = { level: Math.max(0, Math.min(3, +(qs.get("snow") || 0) | 0)), act: 0, fact: 0, burst: 0, burstK: 0, melting: false, t: 0, ph: 0, balls: [], decals: [], labels: [], dogCover: 0, alive: 0, hits: 0, deposits: 0, simMs: 0, flakes: 0, loadState: "idle" };
  if (S.level > 0) {
    S.act = 0.6 * LVL[S.level];
    S.fact = LVL[S.level];
  }
  const DMAX = 0.9;
  const F = { on: false, melting: false, e: 0, e0: 0, t0: 0, lc: 0, lc0: 0, tp: 0, lastSave: -99, speed: qs.get("snigx") === null ? 1 : Math.max(0, +qs.get("snigx") || 0), key: "ny_forever_v1" };
  const T1 = 720, T2 = 1200;
  const Lp = (e) => e < T1 ? 1 + 2 * e / T1 : 3 + Math.min(1, (e - T1) / T2);
  const Linv = (l) => l <= 3 ? Math.max(0, l - 1) / 2 * T1 : T1 + Math.min(1, l - 3) * T2;
  const actOf = (lc) => lc <= 0 ? 0 : lc <= 1 ? 0.15 * lc : lc <= 2 ? 0.15 + 0.35 * (lc - 1) : Math.min(1, 0.5 + 0.5 * (lc - 2));
  const lcOf = (a) => a <= 0 ? 0 : a <= 0.15 ? a / 0.15 : a <= 0.5 ? 1 + (a - 0.15) / 0.35 : 2 + (a - 0.5) / 0.5;
  const SN = { mesh: null, P: null, fm: null, occ: null, T: null, meta: null, flk: null };
  const wpmS = () => SN.meta && SN.meta.wpm || WPM;
  const sstep = (a, b, x) => {
    const t = clamp((x - a) / (b - a), 0, 1);
    return t * t * (3 - 2 * t);
  };
  const cellOf = (x, z) => {
    const i = Math.floor((x - G.ox) / G.c), j = Math.floor((z - G.oz) / G.c);
    return i < 0 || j < 0 || i >= G.nx || j >= G.nz ? -1 : j * G.nx + i;
  };
  const heightAtG = (x, z) => {
    const k = cellOf(x, z);
    return k < 0 ? G.floorY : G.H[k];
  };
  const DENT = { N: 512, bb: [512, 512, -1, -1], f: null, u8: null, tex: null, act: false, dirty: false, lastUp: -1, lastDec: 0, x0: 0, z0: 0, tx: 1, tz: 1, r: [1e9, 1e9, -1, -1] };
  function ensureDent() {
    if (DENT.f) return;
    const N = DENT.N;
    DENT.f = new Float32Array(N * N);
    DENT.u8 = new Uint8Array(N * N).fill(128);
    const sg = SN.meta ? SN.meta.grid : { x0: G.ox, z0: G.oz, cell: G.c, nx: G.nx, nz: G.nz };
    DENT.x0 = sg.x0;
    DENT.z0 = sg.z0;
    DENT.tx = sg.nx * sg.cell / N;
    DENT.tz = sg.nz * sg.cell / N;
    const t = new THREE.DataTexture(DENT.u8, N, N, THREE.RedFormat, THREE.UnsignedByteType);
    t.minFilter = t.magFilter = THREE.LinearFilter;
    t.generateMipmaps = false;
    t.flipY = false;
    t.needsUpdate = true;
    DENT.tex = t;
    U.tD.value = t;
    U.uDO.value.set(DENT.x0, DENT.z0);
    U.uDS.value.set(DENT.tx * N, DENT.tz * N);
  }
  const dentAt = (x, z) => {
    if (!DENT.f) return 0;
    const i = Math.floor((x - DENT.x0) / DENT.tx), j = Math.floor((z - DENT.z0) / DENT.tz);
    return i < 0 || j < 0 || i >= DENT.N || j >= DENT.N ? 0 : DENT.f[j * DENT.N + i];
  };
  function dentEnc(i0, j0, i1, j1) {
    const N = DENT.N, f = DENT.f, u = DENT.u8;
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const k = j * N + i;
      u[k] = 128 + Math.round(clamp(f[k] / DMAX, -1, 1) * 127);
    }
  }
  function stamp(x, z, rad, depth) {
    ensureDent();
    const k0 = cellOf(x, z);
    if (k0 < 0) return;
    const D = DENT, N = D.N, h0 = G.H[k0], R = Math.ceil(rad / Math.min(D.tx, D.tz)), ci = Math.floor((x - D.x0) / D.tx), cj = Math.floor((z - D.z0) / D.tz);
    if (depth === void 0 || depth === null) depth = clamp(0.4 * (snowThickU(x, z, true) || 0), 0.08, DMAX);
    const i0 = Math.max(0, ci - R), i1 = Math.min(N - 1, ci + R), j0 = Math.max(0, cj - R), j1 = Math.min(N - 1, cj + R);
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const wx = D.x0 + (i + 0.5) * D.tx, wz = D.z0 + (j + 0.5) * D.tz, d = Math.hypot(wx - x, wz - z);
      if (d > rad) continue;
      const k = cellOf(wx, wz);
      if (k < 0 || G.blocked[k] || Math.abs(G.H[k] - h0) > 0.35) continue;
      const w = 1 - d / rad, q = j * N + i;
      if (depth > 0) {
        const v = Math.min(depth * Math.sqrt(w) * 1.1, DMAX);
        if (v > D.f[q]) D.f[q] = v;
      } else {
        const v = Math.max(depth * w, -DMAX);
        if (v < D.f[q]) D.f[q] = v;
      }
    }
    dentEnc(i0, j0, i1, j1);
    if (!D.act) D.lastDec = performance.now() / 1e3;
    D.act = true;
    D.dirty = true;
    D.bb = [Math.min(D.bb[0], i0), Math.min(D.bb[1], j0), Math.max(D.bb[2], i1), Math.max(D.bb[3], j1)];
  }
  function dentTick(dt) {
    const D = DENT;
    if (!D.f) return;
    const wt = performance.now() / 1e3;
    if (D.act && wt - D.lastDec > 0.25) {
      const dec = Math.exp(-Math.min(30, wt - D.lastDec) / 20);
      D.lastDec = wt;
      const N = D.N, f = D.f, bb = D.bb;
      let any = false, a0 = N, b0 = N, a1 = -1, b1 = -1;
      for (let j = bb[1]; j <= bb[3]; j++) for (let i = bb[0]; i <= bb[2]; i++) {
        const q = j * N + i;
        let v = f[q];
        if (v > 0) {
          v *= dec;
          if (v < 4e-3) v = 0;
          f[q] = v;
        }
        if (v !== 0) {
          any = true;
          if (i < a0) a0 = i;
          if (i > a1) a1 = i;
          if (j < b0) b0 = j;
          if (j > b1) b1 = j;
        }
      }
      if (bb[2] >= bb[0]) dentEnc(bb[0], bb[1], bb[2], bb[3]);
      D.bb = any ? [a0, b0, a1, b1] : [N, N, -1, -1];
      D.act = any;
      D.dirty = true;
    }
    if (D.dirty && S.t - D.lastUp >= 0.1) {
      D.tex.needsUpdate = true;
      D.dirty = false;
      D.lastUp = S.t;
    }
  }
  const EXTG = `
uniform sampler2D tP; uniform float uOver, uFloor;
float hsx(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float vnx(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hsx(i), hsx(i + vec2(1.0, 0.0)), f.x), mix(hsx(i + vec2(0.0, 1.0)), hsx(i + vec2(1.0, 1.0)), f.x), f.y); }
float extH(float r, vec2 pm, float elev, float nz){ float pot = pm.r * 1.15; /* snih7: надлишок понад рівень 3: замети біля стін/кутів + шапки на меблях, лише де запечений сніг є */
  float mb = smoothstep(0.1, 2.0, r * 25.5); float fl = (0.08 + 0.38 * pot * nz) * ${WPM.toFixed(3)}; float tp = 0.10 * nz * ${WPM.toFixed(3)};
  return 0.0 * (uOver + mb + pm.g + fl + tp + elev + nz); }`;
  const hsJ = (x, y) => {
    const v = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
    return v - Math.floor(v);
  };
  const vnJ = (x, y) => {
    const i = Math.floor(x), j = Math.floor(y);
    let fx = x - i, fy2 = y - j;
    fx = fx * fx * (3 - 2 * fx);
    fy2 = fy2 * fy2 * (3 - 2 * fy2);
    const a = hsJ(i, j), b = hsJ(i + 1, j), cc = hsJ(i, j + 1), d = hsJ(i + 1, j + 1);
    return (a + (b - a) * fx) * (1 - fy2) + (cc + (d - cc) * fx) * fy2;
  };
  const blanketMat = new THREE.ShaderMaterial({
    uniforms: U,
    transparent: true,
    depthWrite: false,
    depthTest: true,
    side: THREE.DoubleSide,
    vertexShader: `attribute float aK, aR; attribute vec2 aN; uniform float uOver; uniform vec2 uDO, uDS; uniform sampler2D tD; varying vec3 vW; varying vec3 vN; varying float vT, vR;
      void main(){ vec2 vd = (position.xz - uDO) / uDS; float d = (texture2D(tD, vd).r * 255.0 - 128.0) / 127.0 * ${DMAX.toFixed(2)}; float t = max(0.0, uOver * aK - max(d, 0.0));
        vT = t; vR = aR; vN = normalize(vec3(aN.x, sqrt(max(0.02, 1.0 - dot(aN, aN))), aN.y)); vW = vec3(position.x, position.y + 0.07 + t, position.z); gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.0); }`,
    fragmentShader: `uniform float uT, uOver; varying vec3 vW; varying vec3 vN; varying float vT, vR;
      float hs(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hs(i), hs(i + vec2(1.0, 0.0)), f.x), mix(hs(i + vec2(0.0, 1.0)), hs(i + vec2(1.0, 1.0)), f.x), f.y); }
      void main(){ float cm = ${CMU.toFixed(4)}; float nn = vn(vW.xz * 2.6) * 0.6 + vn(vW.xz * 9.0) * 0.4;
        float a = smoothstep(0.30, 0.72, vR + (nn - 0.5) * 0.55) * smoothstep(0.3 * cm, 3.0 * cm, vT + (nn - 0.5) * 1.2 * cm) * 0.96 * smoothstep(0.0, 0.12, uOver);
        vec3 n0 = normalize(vN); vec3 gn = normalize(cross(dFdx(vW), dFdy(vW))); a *= smoothstep(0.55, 0.85, n0.y) * smoothstep(0.30, 0.55, abs(gn.y)); if (a < 0.01) discard;
        float e = 0.06; vec2 mp = vW.xz * 6.0; float mx = vn(mp + vec2(e, 0.0)) - vn(mp - vec2(e, 0.0)), mz = vn(mp + vec2(0.0, e)) - vn(mp - vec2(0.0, e)); vec2 sp = vW.xz * 1.7; float wx = vn(sp + vec2(e, 0.0)) - vn(sp - vec2(e, 0.0)), wz = vn(sp + vec2(0.0, e)) - vn(sp - vec2(0.0, e));
        vec3 n = normalize(n0 + vec3(-mx * 0.20 - wx * 0.7, 0.0, -mz * 0.20 - wz * 0.7)); vec3 Ld = normalize(vec3(-0.35, 0.85, 0.40)); float diff = clamp(dot(n, Ld), 0.0, 1.0);
        float lit = 0.72 + 0.28 * diff / 0.85; float ao = mix(0.88, 1.0, smoothstep(0.0, 4.0 * cm, vT)); vec3 col = vec3(0.972, 0.976, 0.988) * lit * ao;
        vec2 g2 = vW.xz / (0.30 * cm); vec2 gc = floor(g2); float h1 = hs(gc + 1.7); vec2 gf = fract(g2) - 0.5; float spk = step(0.955, h1) * smoothstep(0.42, 0.08, length(gf)) * (0.55 + 0.45 * sin(uT * 2.2 + h1 * 90.0)); col += spk * 0.45;
        gl_FragColor = vec4(min(col, vec3(1.0)), a); }`
  });
  const snowMat = new THREE.ShaderMaterial({
    uniforms: U,
    transparent: true,
    depthWrite: false,
    depthTest: true,
    side: THREE.DoubleSide,
    vertexShader: `${EXTG} varying float vE; attribute float aL; attribute vec2 aN; attribute float aE; varying float vEd; uniform float uGrow; uniform vec2 uDO, uDS, uTO, uTS; uniform sampler2D tD, tT;
      varying vec3 vW; varying float vL; varying vec3 vN; varying vec2 vD, vU;
      float lvlK(float g, float ph){ float m = pow(clamp(g, 0.0, 1.0), 0.8); return m * mix(1.0, 0.85 + 0.3 * ph / 0.45, smoothstep(0.35, 0.6, g) * (1.0 - smoothstep(0.6, 1.0, g))); }
      void main(){ vEd = aE; vU = (position.xz - uTO) / uTS; vec2 tp = texture2D(tT, vU).rg; { vec2 q1 = 1.5 / vec2(textureSize(tT, 0)); tp.r = (tp.r * 2.0 + texture2D(tT, vU + vec2(q1.x, 0.0)).r + texture2D(tT, vU - vec2(q1.x, 0.0)).r + texture2D(tT, vU + vec2(0.0, q1.y)).r + texture2D(tT, vU - vec2(0.0, q1.y)).r) / 6.0; } tp.r *= smoothstep(0.0, 1.0, aE); /* snih20: вершини біля межі сітки/стрибків висоти (aE за BFS 3 кроки) - товщина 0, без шпичаків */ float th = tp.r * 25.5 * ${CMU.toFixed(4)} * lvlK(uGrow, tp.g); vD = (position.xz - uDO) / uDS;
        float elev0 = position.y - uFloor; vE = elev0; float ext = extH(tp.r, texture2D(tP, vU).rg, elev0, 0.8 + 0.4 * vnx(position.xz * 1.3));
        float d = (texture2D(tD, vD).r * 255.0 - 128.0) / 127.0 * ${DMAX.toFixed(2)}; float tv0 = max(0.0, th - d); float capH = 1.5 * ${CMU.toFixed(4)}; float tv = capH * (1.0 - exp(-tv0 * 2.0 / capH)) + max(0.0, ext - max(0.0, d - th));
        vL = aL; vN = normalize(vec3(aN.x, sqrt(max(0.02, 1.0 - dot(aN, aN))), aN.y));
        vW = vec3(position.x, position.y + tv + 0.012, position.z); gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.0); }`,
    fragmentShader: `${EXTG} varying float vE; float nzE = 1.0; uniform float uFlY; uniform sampler2D tD, tT; uniform float uT, uGrow, uLight; uniform vec2 uTS; varying float vEd; varying vec3 vW; varying float vL; varying vec3 vN; varying vec2 vD, vU;
      float lvlK(float g, float ph){ float m = pow(clamp(g, 0.0, 1.0), 0.8); return m * mix(1.0, 0.7 + 0.6 * ph / 0.45, 1.0 - smoothstep(0.6, 1.0, g)); }
      float hs(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hs(i), hs(i + vec2(1.0, 0.0)), f.x), mix(hs(i + vec2(0.0, 1.0)), hs(i + vec2(1.0, 1.0)), f.x), f.y); }
      float thk(vec2 uv){ vec2 tp = texture2D(tT, uv).rg; return tp.r * 25.5 * ${CMU.toFixed(4)} * lvlK(uGrow, tp.g) + extH(tp.r, texture2D(tP, uv).rg, vE, nzE); }
      void main(){
        /* snih5: профіль краплі з градієнта товщини, крупа по краю, іній на вузьких ділянках, мікрорельєф, блиск */
        nzE = 0.8 + 0.4 * vnx(vW.xz * 1.3); vec2 ts = 1.0 / vec2(textureSize(tT, 0)); float th = thk(vU);
        float d = (texture2D(tD, vD).r * 255.0 - 128.0) / 127.0 * ${DMAX.toFixed(2)}; float t = th - d;
        float nzv = vn(vW.xz * 2.3) * 0.60 + vn(vW.xz * 9.0) * 0.32 + vn(vW.xz * 31.0) * 0.08;
        float t2 = t + (nzv - 0.5) * 3.0 * ${CMU.toFixed(4)} * (1.0 - 0.6 * smoothstep(0.0, 5.0 * ${CMU.toFixed(4)}, t));
        float a = smoothstep(1.0 * ${CMU.toFixed(4)}, 4.2 * ${CMU.toFixed(4)}, t2) * 0.92 * smoothstep(0.18, 0.45, uGrow);
        float dens = clamp(th / (0.9 * ${CMU.toFixed(4)}), 0.0, 1.0) * step(th, 0.95 * ${CMU.toFixed(4)});
        vec2 sg = vW.xz / (2.0 * ${CMU.toFixed(4)}); vec2 sc = floor(sg); vec2 sf = fract(sg) - 0.5; vec2 so = vec2(hs(sc + 5.1), hs(sc + 9.7)) - 0.5;
        float lo1 = 1.0 - smoothstep(0.15, 0.4, uGrow); dens = mix(dens, smoothstep(0.1 * ${CMU.toFixed(4)}, 0.4 * ${CMU.toFixed(4)}, th) * 0.85 * step(th, 0.95 * ${CMU.toFixed(4)}), lo1);
        float crumb = step(hs(sc), dens * 0.70) * smoothstep(0.55, 0.15, length(sf - so * 0.5)) * 0.92;
        float frost = dens * mix(smoothstep(0.20, 0.48, vn(vW.xz * 4.5) * 0.65 + vn(vW.xz * 13.0) * 0.35) * 0.92, 0.55 * smoothstep(0.35, 0.65, vn(vW.xz * 20.0)), lo1); crumb = max(crumb, frost); /* snih6: іній плямами 3-6 см */ a = max(a, crumb * (1.0 - step(0.95 * ${CMU.toFixed(4)}, th)));
        float lowL = 1.0 - smoothstep(0.55, 0.95, uGrow); float hn = vn(vW.xz * 0.8) * 0.6 + vn(vW.xz * 2.9) * 0.4; a *= 1.0 - lowL * 0.85 * smoothstep(0.50, 0.60, hn) * step(1.0 * ${CMU.toFixed(4)}, th); /* snih6: рівень 2 — дошки проглядають */
        vec3 n00 = normalize(vN); a *= smoothstep(0.62, 0.86, n00.y); a *= 1.0 - smoothstep(5.4, 6.4, vW.y - uFlY); { vec3 gnS = normalize(cross(dFdx(vW), dFdy(vW))); a *= smoothstep(0.35, 0.6, abs(gnS.y)) * smoothstep(0.05, 0.5, vEd); } /* snih18: грані крутіші ~60° (боки меблів, трикутні зубці) згасають альфою, а не рвуться по трикутниках */ /* snih8: вище ~1 м (монітори, кронштейни, карта висот ненадійна) снігу нема */ /* стрімкі грані (фронт дивана, ніжки) без снігу */
        if (a < 0.01) discard;
        float cw = uTS.x * ts.x; vec2 ex = vec2(ts.x, 0.0), ey = vec2(0.0, ts.y);
        float gx = (thk(vU + ex) - thk(vU - ex)) / (2.0 * cw), gz = (thk(vU + ey) - thk(vU - ey)) / (2.0 * cw);
        vec2 mp = vW.xz * 7.0; float e = 0.06; float mx = vn(mp + vec2(e, 0.0)) - vn(mp - vec2(e, 0.0)), mz = vn(mp + vec2(0.0, e)) - vn(mp - vec2(0.0, e));
        vec2 sp2 = vW.xz * 1.7; float wx = vn(sp2 + vec2(e, 0.0)) - vn(sp2 - vec2(e, 0.0)), wz = vn(sp2 + vec2(0.0, e)) - vn(sp2 - vec2(0.0, e));
        vec3 n0 = normalize(vN); vec3 n = normalize(n0 + vec3(-gx * 2.6 - mx * 0.26 - wx * 0.9, 0.0, -gz * 2.6 - mz * 0.26 - wz * 0.9));
        vec3 Ld = normalize(vec3(-0.35, 0.85, 0.40)); float diff = clamp(dot(n, Ld), 0.0, 1.0);
        float lit = mix(0.84 + 0.16 * diff / 0.85, 0.70 + 0.30 * diff / 0.85, smoothstep(0.4, 1.0, uGrow)); float ao = mix(mix(0.92, 0.78, smoothstep(0.4, 1.0, uGrow)), 1.0, smoothstep(0.0, 3.8 * ${CMU.toFixed(4)}, t));
        lit = mix(max(lit, 0.95), lit, smoothstep(0.5 * ${CMU.toFixed(4)}, 2.0 * ${CMU.toFixed(4)}, t)); float lv = 0.80 + 0.20 * vL; vec3 col = vec3(0.972, 0.976, 0.988) * lv * lit * ao * (0.93 + 0.07 * smoothstep(2.0 * ${CMU.toFixed(4)}, 6.0 * ${CMU.toFixed(4)}, t));
        float pd = smoothstep(0.012, 0.10, d); col = mix(col, vec3(0.78, 0.84, 0.94) * lv, 0.35 * pd); col *= 1.0 - 0.10 * pd; col += 0.06 * smoothstep(0.0, -0.10, d);
        vec2 g2 = vW.xz / (0.30 * ${CMU.toFixed(4)}); vec2 gc = floor(g2); float h1 = hs(gc + 1.7); vec2 gf = fract(g2) - 0.5;
        float spk = step(0.955, h1) * smoothstep(0.42, 0.08, length(gf)) * (0.55 + 0.45 * sin(uT * 2.2 + h1 * 90.0)) * smoothstep(0.5 * ${CMU.toFixed(4)}, 3.0 * ${CMU.toFixed(4)}, t); col += spk * 0.55;
        vec2 cell = floor(vW.xz / 0.77); float exs = step(0.5, hs(cell + 3.1)); vec2 cp = (cell + vec2(hs(cell + 7.3), hs(cell + 11.9))) * 0.77;
        float tw = 0.5 + 0.5 * sin(uT * 3.0 + hs(cell) * 40.0); col += exs * tw * smoothstep(0.028, 0.0, length(vW.xz - cp)) * 0.35;
        gl_FragColor = vec4(min(col, vec3(1.0)), a); }`
  });
  const flakeMat = new THREE.ShaderMaterial({
    uniforms: U,
    transparent: true,
    depthWrite: false,
    depthTest: true,
    blending: THREE.NormalBlending,
    vertexShader: `attribute float aS; uniform sampler2D tH; uniform vec2 uO; uniform float uC; uniform vec2 uN; uniform vec3 uCam; uniform float uPh, uScale, uAmp, uFall, uFloor, uCeil; uniform vec2 uWind;
      varying float vA; varying float vS;
      void main(){ float size = aS; float H0 = uCeil - uFloor; vec3 sd = position; float fall = uFall * (0.65 + 5.5 * size);
        float y = uFloor + mod(sd.y * H0 - uPh * fall, H0); float tt = uPh * 0.9 + sd.x * 6.283; float wk = 0.5 + 4.0 * size;
        float xw = sd.x * ${FBOX.toFixed(1)} + uPh * uWind.x * wk + uAmp * sin(tt + y * 0.31), zw = sd.z * ${FBOX.toFixed(1)} + uPh * uWind.y * wk + uAmp * cos(tt * 0.8 + y * 0.27);
        vec2 rel = mod(vec2(xw, zw) - uCam.xz + ${(FBOX / 2).toFixed(1)}, ${FBOX.toFixed(1)}) - ${(FBOX / 2).toFixed(1)}; vec3 P = vec3(uCam.x + rel.x, y, uCam.z + rel.y);
        vec2 g = floor((P.xz - uO) / uC); bool hide = g.x < 0.0 || g.y < 0.0 || g.x >= uN.x || g.y >= uN.y || P.x < -3.0; /* d3: не в коридорі */
        if (!hide){ float h = texelFetch(tH, ivec2(g), 0).r; hide = h > uCeil - 0.2 || P.y < h + 0.03; }
        vec4 mv = viewMatrix * vec4(P, 1.0); float d = -mv.z; float px = size * uScale / max(d, 0.05);
        float edge = 1.0 - smoothstep(0.38, 0.5, max(abs(rel.x), abs(rel.y)) / ${FBOX.toFixed(1)}); float ey = smoothstep(0.0, 0.6, y - uFloor) * smoothstep(0.0, 0.6, uCeil - y);
        vA = smoothstep(0.15, 0.9, d) * edge * ey; vS = min(1.0, px / 1.6); gl_PointSize = clamp(px, 1.0, 48.0); gl_Position = projectionMatrix * mv;
        if (hide || px < 0.3) gl_Position = vec4(2.0, 2.0, 2.0, 1.0); }`,
    fragmentShader: `uniform float uLight; uniform vec3 uRec; varying float vA; varying float vS;
      void main(){ vec2 q = gl_PointCoord * 2.0 - 1.0; float r = dot(q, q); float a = smoothstep(1.0, 0.15, r) * vA * vS; if (a < 0.01) discard;
        gl_FragColor = vec4(vec3(0.80, 0.88, 1.0) * 0.9 * uLight * uRec, a * 0.72); }`
  });
  const fxMat = new THREE.ShaderMaterial({
    uniforms: U,
    transparent: true,
    depthWrite: false,
    depthTest: true,
    vertexShader: `attribute float aSize; attribute float aA; varying float vA; varying float vS; uniform float uScale;
      void main(){ vec4 mv = viewMatrix * vec4(position, 1.0); float d = -mv.z; float px = aSize * uScale / max(d, 0.05); vA = aA * smoothstep(0.15, 0.9, d); vS = min(1.0, px / 1.6);
        gl_PointSize = clamp(px, 1.0, 48.0); gl_Position = projectionMatrix * mv; if (px < 0.3 || aA <= 0.0 || position.x < -3.0) gl_Position = vec4(2.0, 2.0, 2.0, 1.0); }`,
    fragmentShader: `uniform float uLight; uniform vec3 uRec; varying float vA; varying float vS;
      void main(){ vec2 q = gl_PointCoord * 2.0 - 1.0; float a = smoothstep(1.0, 0.15, dot(q, q)) * vA * vS; if (a < 0.01) discard; gl_FragColor = vec4(vec3(0.80, 0.88, 1.0) * 0.9 * uLight * uRec, a * 0.72); }`
  });
  let FX = null, xv = null, xl = null, xl0 = null, xHead = 0;
  function ensureFX() {
    if (FX) return;
    const g = new THREE.BufferGeometry(), pos = new Float32Array(MAXFX * 3).fill(-1e4), aS = new Float32Array(MAXFX), aA = new Float32Array(MAXFX);
    for (let i = 0; i < MAXFX; i++) aS[i] = rnd(0.04, 0.1);
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute("aSize", new THREE.BufferAttribute(aS, 1));
    g.setAttribute("aA", new THREE.BufferAttribute(aA, 1).setUsage(THREE.DynamicDrawUsage));
    const p = new THREE.Points(g, fxMat);
    p.frustumCulled = false;
    p.renderOrder = 1500;
    scene.add(p);
    FX = { p, pos, aA, g };
    xv = new Float32Array(MAXFX * 3);
    xl = new Float32Array(MAXFX);
    xl0 = new Float32Array(MAXFX);
  }
  function ensureFlakes() {
    if (SN.flk) return;
    const g = new THREE.BufferGeometry(), sd = new Float32Array(MAXF * 3), aS = new Float32Array(MAXF);
    for (let i = 0; i < MAXF; i++) {
      sd[i * 3] = Math.random();
      sd[i * 3 + 1] = Math.random();
      sd[i * 3 + 2] = Math.random();
      aS[i] = rnd(0.03, 0.085);
    }
    g.setAttribute("position", new THREE.BufferAttribute(sd, 3));
    g.setAttribute("aS", new THREE.BufferAttribute(aS, 1));
    g.setDrawRange(0, 0);
    const p = new THREE.Points(g, flakeMat);
    p.frustumCulled = false;
    p.renderOrder = 1500;
    scene.add(p);
    SN.flk = p;
  }
  const GP = { ok: null, N: LOW ? 128 : 256, cur: 0, t: 0, pts: null };
  const GPXW = 25.1, GPW = { z0: 3, z1: 5, y0: -2.3, y1: 4.5, cz: 3.6, cy: 0.5 };
  const gpHead = `precision highp float; uniform sampler2D tP, tV, tH; uniform vec2 uO; uniform float uC; uniform vec2 uN; uniform float uDt, uTm, uFloorY; uniform float uHasH; uniform sampler2D tSimS, tStatB; uniform vec2 uSO; uniform float uSCs, uSN, uBliz, uCeilY, uGN, uWinM; uniform vec4 uWinR;
    float h1(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
    float fw(vec3 p){ return p.x - 0.06338 * p.z + 0.02607 * p.y - 25.0593; }
    float wnd(float t){ return 1.6 + 0.9 * sin(t * 0.35) + 0.5 * sin(t * 1.1) + 0.3 * sin(t * 2.7); }
    vec3 turb(vec3 p, float t){ return vec3(sin(p.y * 0.7 + t * 1.1 + sin(p.z * 0.5)), 0.5 * sin(p.x * 0.6 + t * 0.9 + p.z * 0.8), cos(p.y * 0.55 - t * 1.3 + p.x * 0.4 + sin(p.z * 0.9 + t * 0.5))) * 0.9; }`;
  const gpVelFS = gpHead + `void main(){ ivec2 c = ivec2(gl_FragCoord.xy); vec4 P = texelFetch(tP, c, 0), V = texelFetch(tV, c, 0); float sz = P.w, ph = V.w; vec3 p = P.xyz;
      float vt = 3.0 + (sz - 0.04) / 0.06 * 3.5; vec3 tg = vec3(-wnd(uTm), -vt, 0.35 * sin(uTm * 0.23)); tg += turb(p, uTm) * (1.0 + 0.8 * (0.09 - sz) * 10.0);
      tg.x += 0.7 * sin(uTm * (2.0 + 3.0 * fract(ph * 7.1)) + ph * 6.283) * (0.12 + sz * 4.0); tg.z += 0.7 * cos(uTm * (1.7 + 2.0 * fract(ph * 3.7)) + ph * 6.283) * (0.12 + sz * 4.0);
      float dd = length(vec3(p.x - ${GPXW.toFixed(1)}, (p.y - ${GPW.cy.toFixed(1)}) * 0.7, p.z - ${GPW.cz.toFixed(1)})); tg.x -= 1.8 * exp(-dd * dd / 60.0) * step(p.x, ${(GPXW + 6).toFixed(1)}); tg.y += 0.5 * exp(-dd * dd / 60.0);
      if (uWinM > 0.5){ float dw = -fw(p); float jet = dw > -1.5 ? exp(-max(dw, 0.0) / 3.0) : 0.0; vec2 rr = vec2(fract(ph * 13.7), fract(ph * 7.9)) - 0.5; float jv = 0.3 + 1.4 * fract(ph * 5.3); jet *= 1.0; tg.x *= 1.0 - 0.7 * jet; tg.x -= 2.2 * jv * jet; tg.y += (0.4 + 4.5 * 0.93 * rr.x) * jet; /* snih27: розкид швидкості струменя -> віяло по дальності */ tg.z += 3.2 * rr.y * jet * 2.0; /* snih28: віяло ±40° (затухає з jet) */ /* snih27: віяло ~±50° по z */ tg += turb(p, uTm) * 0.7 * jet; tg.y *= mix(1.0, 0.55, jet); } /* snih22: режим «вікно» - струмінь із прорізу, згасає з відстанню */
      float k = 1.5 + (0.10 - sz) * 30.0; V.xyz += (tg - V.xyz) * (1.0 - exp(-uDt * k)); gl_FragColor = V; }`;
  const gpPosFS = gpHead + `void main(){ ivec2 c = ivec2(gl_FragCoord.xy); vec4 P = texelFetch(tP, c, 0), V = texelFetch(tV, c, 0); vec3 p = P.xyz, q = p + V.xyz * uDt; bool dead = false; float sz = P.w;
      if (uBliz > 0.5 && mod(float(c.x + c.y), 2.0) < 0.5){ ivec2 cc = ivec2(floor((q.xz - uSO) / uSCs)); bool inD = cc.x >= 0 && cc.y >= 0 && cc.x < int(uSN) && cc.y < int(uSN); bool kill = false;
        if (inD){ vec4 st = texelFetch(tStatB, cc, 0); if (st.g > 0.5){ if (q.y < uFloorY + st.r + texelFetch(tSimS, cc, 0).r + 0.02) kill = true; } else if (q.y < uFloorY) kill = true; } else if (q.y < uFloorY) kill = true;
        if (q.y > uCeilY + 1.0 || abs(q.x) > 200.0) kill = true; if (uWinM > 0.5 && (fw(q) < -24.0 || fw(q) > 0.05)) kill = true;
        if (kill){ vec2 s0 = vec2(c) + fract(uTm * 0.137) * 91.7; float rz = h1(s0 + 5.5); vec2 pick = vec2(0.0); for (int it = 0; it < 8; it++){ vec2 rr = vec2(h1(s0 + float(it) * 7.3 + 1.1), h1(s0 + float(it) * 3.7 + 2.9)); ivec2 c2 = ivec2(floor(rr * uSN)); if (texelFetch(tStatB, c2, 0).g > 0.5){ pick = (vec2(c2) + vec2(h1(s0 + 9.1 + float(it)), h1(s0 + 4.4 + float(it)))) * uSCs + uSO; break; } }
          q = vec3(pick.x, uCeilY - 0.3 - 2.5 * rz, pick.y); sz = 0.04 + 0.06 * h1(s0 + 11.9) * h1(s0 + 11.9);
          if (uWinM > 0.5){ float wz = mix(uWinR.x, uWinR.y, h1(s0 + 2.1)), wy = mix(uWinR.z, uWinR.w, h1(s0 + 6.3)); q = vec3(25.0593 + 0.06338 * wz - 0.02607 * wy - (0.12 + 0.35 * h1(s0 + 8.8)), wy, wz); } } /* snih25: поява з боку кімнати (fw<0) */
        gl_FragColor = vec4(q, sz); return; }
      if (fw(p) >= 0.0 && fw(q) < 0.0){ bool op = q.z > ${GPW.z0.toFixed(1)} && q.z < ${GPW.z1.toFixed(1)} && q.y > ${GPW.y0.toFixed(1)} && q.y < ${GPW.y1.toFixed(1)}; if (!op) dead = true; }
      if (fw(q) < 0.0){ if (fw(q) < -5.5 || q.z < 3.0 || q.z > 5.0 || q.y < -2.3 || q.y > 5.0) dead = true; if (uHasH > 0.5){ vec2 g = floor((q.xz - uO) / uC); if (g.x >= 0.0 && g.y >= 0.0 && g.x < uN.x && g.y < uN.y){ float h = texelFetch(tH, ivec2(g), 0).r; if (q.y < h + 0.03) dead = true; } } if (q.y < uFloorY) dead = true; }
      if (q.y < -12.0 || q.x > 54.0 || q.z < -14.0 || q.z > 16.0) dead = true;
      if (dead){ vec2 s = vec2(c) + fract(uTm * 0.137) * 91.7; float r1 = h1(s), r2 = h1(s + 3.3), r3 = h1(s + 7.1), r4 = h1(s + 11.9);
        q = vec3(26.4 + 24.0 * pow(r1, 1.3), 8.0 + 6.0 * r2, -13.0 + 28.0 * r3); sz = 0.04 + 0.06 * r4 * r4 * (3.0 - 2.0 * r4); }
      gl_FragColor = vec4(q, sz); }`;
  const gpRT = () => new THREE.WebGLRenderTarget(GP.N, GP.N, { type: THREE.FloatType, format: THREE.RGBAFormat, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: false, stencilBuffer: false });
  function gpEnsure() {
    if (GP.ok !== null) return GP.ok;
    GP.ok = false;
    try {
      if (!renderer.capabilities.isWebGL2 || !renderer.extensions.get("EXT_color_buffer_float")) return false;
    } catch (e) {
      return false;
    }
    const N = GP.N, n = N * N, p0 = new Float32Array(n * 4), v0 = new Float32Array(n * 4), uv = new Float32Array(n * 2);
    for (let i = 0; i < n; i++) {
      const r = Math.random;
      p0.set([26.4 + 24 * Math.pow(r(), 1.3), -12 + 26 * r(), -13 + 28 * r(), 0.04 + 0.06 * r() * r()], i * 4);
      v0.set([-1.6, -2, 0, r()], i * 4);
      uv[i * 2] = (i % N + 0.5) / N;
      uv[i * 2 + 1] = (Math.floor(i / N) + 0.5) / N;
    }
    const mkT = (a) => {
      const t = new THREE.DataTexture(a, N, N, THREE.RGBAFormat, THREE.FloatType);
      t.minFilter = t.magFilter = THREE.NearestFilter;
      t.needsUpdate = true;
      return t;
    };
    GP.p0 = mkT(p0);
    GP.v0 = mkT(v0);
    GP.P = [gpRT(), gpRT()];
    GP.V = [gpRT(), gpRT()];
    GP.first = true;
    const base = () => ({ tP: { value: null }, tV: { value: null }, tH: U.tH, uO: U.uO, uC: U.uC, uN: U.uN, uDt: { value: 0.016 }, uTm: { value: 0 }, uFloorY: { value: G.floorY }, uHasH: { value: 0 }, tSimS: { value: null }, uWinM: { value: 0 }, uWinR: { value: new THREE.Vector4(0.4, 4.7, -2, 6.5) }, tStatB: { value: null }, uSO: { value: new THREE.Vector2() }, uSCs: { value: 1 }, uSN: { value: 256 }, uBliz: { value: 0 }, uCeilY: { value: 8 }, uGN: { value: 128 } });
    const vs = "void main(){ gl_Position = vec4(position.xy, 0.0, 1.0); }";
    GP.mV = new THREE.ShaderMaterial({ uniforms: base(), vertexShader: vs, fragmentShader: gpVelFS, depthTest: false, depthWrite: false });
    GP.mP = new THREE.ShaderMaterial({ uniforms: base(), vertexShader: vs, fragmentShader: gpPosFS, depthTest: false, depthWrite: false });
    GP.scene = new THREE.Scene();
    GP.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    GP.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), GP.mV);
    GP.scene.add(GP.quad);
    const rm = new THREE.ShaderMaterial({
      uniforms: { tP: { value: null }, tV: { value: null }, uScale: U.uScale, uLight: U.uLight, uRec: RECU, uTm: { value: 0 }, uCam: U.uCam, uRes: { value: new THREE.Vector2(1280, 720) }, uDay: { value: 0 }, uBliz: { value: 0 }, uWinM: { value: 0 }, uGN: { value: GP.N } },
      transparent: true,
      depthWrite: false,
      depthTest: true,
      vertexShader: `attribute vec2 aUV; uniform sampler2D tP, tV; uniform float uScale, uTm; uniform vec3 uCam; uniform vec2 uRes; uniform float uBliz, uGN, uWinM; varying float vA, vOut, vAng, vStr, vSoft;
        float fw(vec3 p){ return p.x - 0.06338 * p.z + 0.02607 * p.y - 25.0593; }
        void main(){ vec4 P = texture2D(tP, aUV), V = texture2D(tV, aUV); float sz = P.w; vec4 mv = viewMatrix * vec4(P.xyz, 1.0); float d = -mv.z; bool out_ = fw(P.xyz) > 0.0; vOut = out_ ? 1.0 : 0.0;
          float vis = 1.0; if (out_){ if (fw(uCam) < 0.0){ float fc = fw(uCam), t = fc / (fc - fw(P.xyz)); vec3 hh = uCam + (P.xyz - uCam) * t; vis = step(-3.9, hh.z) * step(hh.z, 4.7) * step(-2.3, hh.y) * step(hh.y, 6.8); } else vis = 0.0; }
          else { float fi = fw(P.xyz); vis = (1.0 - smoothstep(1.5, 5.0, -fi)) * (1.0 - smoothstep(-0.3, 0.0, fi)) * step(3.0, P.z) * step(P.z, 5.0) * step(-2.3, P.y) * step(P.y, 5.0); }
          vec2 gid = floor(aUV * uGN); if (uBliz > 0.5 && mod(gid.x + gid.y, 2.0) < 0.5){ vis = 1.0; out_ = false; vOut = 0.0; }
          float near = smoothstep(9.0, 2.5, d); float px = 0.6 * sz * uScale / max(d, 0.05) * (1.0 + 0.9 * near); /* snih18: пластівці -40% */ vSoft = near;
          vec4 c0 = projectionMatrix * mv, c1 = projectionMatrix * (viewMatrix * vec4(P.xyz + V.xyz * 0.07, 1.0)); vec2 sd = (c1.xy / c1.w - c0.xy / c0.w) * 0.5 * uRes; float ln = length(sd);
          vAng = atan(sd.y, sd.x); vStr = 1.0 + clamp(ln * 0.25 / max(px, 2.0), 0.0, 0.9);
          vA = vis * smoothstep(0.15, 0.9, d) * smoothstep(14.5, 11.0, P.y) * mix(1.0, 0.55, near);
          if (uWinM > 0.5){ vA *= exp(-max(-fw(P.xyz), 0.0) / 6.0) * smoothstep(0.3, 1.5, d); } /* snih24: режим «вікно» - густина спадає від прорізу, біля камери фейд */
          gl_PointSize = clamp(px * vStr, 3.0, uWinM > 0.5 ? max(4.0, 10.0 * uRes.y / 1080.0) : 64.0); gl_Position = c0; if (vA <= 0.0 || px < 1.5 || d < 0.1 || P.x < -3.0) gl_Position = vec4(2.0, 2.0, 2.0, 1.0); }`,
      fragmentShader: `uniform float uLight, uDay; uniform vec3 uRec; varying float vA, vOut, vAng, vStr, vSoft;
        void main(){ vec2 q = gl_PointCoord * 2.0 - 1.0; q.y = -q.y; float cs = cos(vAng), sn = sin(vAng); vec2 r = vec2(cs * q.x + sn * q.y, -sn * q.x + cs * q.y); r.x *= vStr;
          float d2 = dot(r, r); float a = (1.0 - smoothstep(0.45, 1.0, sqrt(d2))) * vA; if (a < 0.01) discard; /* snih18: чіткіші краї */
          vec3 col = mix(vec3(1.0, 0.99, 0.96), mix(vec3(0.97, 0.96, 0.93), vec3(0.78, 0.80, 0.84), uDay), vOut) * uLight * uRec; gl_FragColor = vec4(col, a * 0.9); }`
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    g.setAttribute("aUV", new THREE.BufferAttribute(uv, 2));
    g.setDrawRange(0, n);
    GP.rm = rm;
    GP.pts = new THREE.Points(g, rm);
    GP.pts.frustumCulled = false;
    GP.pts.renderOrder = 1500;
    scene.add(GP.pts);
    return GP.ok = true;
  }
  function gpStep(dt) {
    if (!GP.pts) return;
    GP.t += dt;
    const hasH = U.tH.value ? 1 : 0, pr = renderer.getRenderTarget(), c = GP.cur, n = 1 - c;
    const sP = GP.first ? GP.p0 : GP.P[c].texture, sV = GP.first ? GP.v0 : GP.V[c].texture;
    for (const m of [GP.mV, GP.mP]) {
      const u = m.uniforms;
      u.tP.value = sP;
      u.uDt.value = dt;
      u.uTm.value = GP.t;
      u.uHasH.value = hasH;
    }
    const bz = (BL.on || BL.melting) && BL.ok ? 1 : 0;
    {
      const u = GP.mP.uniforms;
      if (u.uBliz) {
        u.uBliz.value = BL.on && BL.ok ? 1 : 0;
        u.tSimS.value = BL.ok ? BL.rt[BL.cur].texture : null;
        u.tStatB.value = BL.ok ? BL.tsStat : null;
        u.uSO.value.set(BL.x0, BL.z0);
        u.uSCs.value = BL.cs;
        u.uSN.value = BL.N;
        u.uCeilY.value = G.ceilY;
        u.uGN.value = GP.N;
        u.uWinM.value = BL.wind === 1 && BL.on && BL.ok ? 1 : 0;
      }
      {
        const u2 = GP.mV.uniforms;
        if (u2.uWinM) u2.uWinM.value = BL.wind === 1 && BL.on && BL.ok ? 1 : 0;
      }
    }
    GP.mV.uniforms.tV.value = sV;
    GP.quad.material = GP.mV;
    renderer.setRenderTarget(GP.V[n]);
    renderer.render(GP.scene, GP.cam);
    GP.mP.uniforms.tV.value = GP.V[n].texture;
    GP.quad.material = GP.mP;
    renderer.setRenderTarget(GP.P[n]);
    renderer.render(GP.scene, GP.cam);
    renderer.setRenderTarget(pr);
    if (bz) blPost(sP, GP.V[n].texture, dt);
    GP.cur = n;
    GP.first = false;
    GP.rm.uniforms.tP.value = GP.P[n].texture;
    GP.rm.uniforms.tV.value = GP.V[n].texture;
    GP.rm.uniforms.uTm.value = GP.t;
    GP.rm.uniforms.uBliz.value = BL.on && BL.ok ? 1 : 0;
    GP.rm.uniforms.uWinM.value = BL.wind === 1 && BL.on && BL.ok ? 1 : 0;
    {
      const vk = window.__vikno;
      GP.rm.uniforms.uDay.value = vk && vk.uni && vk.uni.uNight ? 1 - vk.uni.uNight.value : 0;
    }
  }
  const BL = { cutC: new THREE.Vector4(), pit: null, N: 256, ok: null, on: false, melting: false, cur: 0, mean: 0, max: 0, steps: 0, ms: 0, mass: 0.16, smaxK: 0.55, t: 0, lastRead: -9, cpu: null, buf: null, x0: 0, z0: 0, cs: 1, exN: 1, stat: null, rt: [null, null], dep: null, mesh: null, occ: null, fresh: false };
  BL.amount = (() => {
    try {
      const v = localStorage.getItem("ny_snow_amount");
      return v == null ? 0.5 : Math.max(0, Math.min(1, +v / 100));
    } catch (e) {
      return 0.5;
    }
  })();
  const blRate = () => BL.amount <= 0.5 ? BL.amount * 2 : 1 + (BL.amount - 0.5) * 6, blDep01 = (a) => 0.04 + 1.68 * a * a, blTarget = () => blDep01(BL.amount) * WPM, blCapU = () => BL.capN === void 0 ? (0.06 + BL.amount * 0.54) * WPM : BL.capN;
  const DPU = { value: 0 }, DKU = { value: 1 };
  function blRamp(dt) {
    const g = blDep01(BL.dep01) * WPM, st = (BL.vel || 1) * dt;
    BL.capN += clamp(g - BL.capN, -st, st);
    if (BL.fast && Math.abs(g - BL.capN) < 0.01) {
      BL.holdT = (BL.holdT || 0) + dt;
      if (BL.holdT > 1) BL.fast = 0;
    } else BL.holdT = 0;
  }
  const SM = BL;
  BL.cutA = new THREE.Vector4();
  BL.cutB = new THREE.Vector4();
  BL.ud = 0;
  BL.dogLift = 0;
  const BLSIMFS = `precision highp float;
    uniform sampler2D tState, tStat, tDep; uniform vec4 uDoor; uniform float uN, uDt, uMelt, uThr, uSmax, uDepK, uCsS, uFY; uniform vec2 uOS; uniform vec4 uCutA, uCutB, uCutC; uniform vec2 uWind; uniform sampler2D tR; uniform float uRk, uDp;
    ivec2 cl(ivec2 c){ return clamp(c, ivec2(0), ivec2(int(uN) - 1)); }
    vec4 S(ivec2 c){ return texelFetch(tState, cl(c), 0); }
    vec4 Q(ivec2 c){ return texelFetch(tStat, cl(c), 0); }
    void main(){ ivec2 c = ivec2(gl_FragCoord.xy); vec4 q = Q(c); if (q.g < 0.5){ gl_FragColor = vec4(0.0); return; }
      float s = S(c).r, H = q.r, T = H + s, ds = 0.0, tmin = 1e9, nvd = 0.0;
      for (int k = 0; k < 4; k++){ ivec2 o = k == 0 ? ivec2(1, 0) : k == 1 ? ivec2(-1, 0) : k == 2 ? ivec2(0, 1) : ivec2(0, -1); vec4 qn = Q(c + o); if (qn.g < 0.5) continue;
        float sn = S(c + o).r, Tn = qn.r + sn; if (abs(qn.r - H) < 0.3){ tmin = min(tmin, Tn); nvd += 1.0; } float sameS = abs(qn.r - H) < 0.3 ? 1.0 : 0.0; float di = sameS > 0.5 ? Tn - T - uThr : -1.0; if (di > 0.0) ds += min(sn * 0.25, di * 0.2); float dO = sameS > 0.5 ? T - Tn - uThr : -1.0; if (dO > 0.0) ds -= min(s * 0.25, dO * 0.2); }
      for (int a = 0; a < 2; a++){ float wr = a == 0 ? uWind.x : uWind.y; if (wr != 0.0){ ivec2 o = a == 0 ? ivec2(wr > 0.0 ? 1 : -1, 0) : ivec2(0, wr > 0.0 ? 1 : -1); float k = abs(wr) * uDt; vec4 qu = Q(c - o), qd = Q(c + o);
        float su = S(c - o).r, sd = S(c + o).r; float inF = (qu.g > 0.5 && abs(qu.r - H) < 0.3 && T - (qu.r + su) < uThr) ? su : 0.0; float outF = (qd.g > 0.5 && abs(qd.r - H) < 0.3 && (qd.r + sd) - T < uThr) ? s : 0.0; ds += k * (inF - outF); } } /* snih27: вітровий перенос шару (консервативний, лише в межах тієї ж поверхні, не вгору круче за кут укосу) -> кучугури біля боксів/стін */
      vec4 rq = texelFetch(tR, c, 0); float Lc = uDp > 0.5 ? uSmax * rq.b : uSmax, fc = rq.g > 0.0 ? rq.g : 0.6; s += ds + texelFetch(tDep, c, 0).r * uDepK + (uDp > 0.5 ? max(rq.r, 0.01) : rq.r) * uRk * uDt * uDepK; if (uDp > 0.5){ s = clamp(s, 0.0, H > 0.3 ? max(Lc - H, min(fc, Lc)) : max(Lc - H, 0.5 * Lc)); s = nvd < 0.5 ? min(s, max(1.2, Lc - H)) : min(s, max(0.0, tmin + 0.8 - H)); } else { s = clamp(s, 0.0, max(uSmax - H, 0.0) + 0.5); s = nvd < 0.5 ? min(s, 1.2) : min(s, max(0.0, tmin + 0.8 - H)); if (H > 0.3) s = min(s, rq.g > 0.0 ? rq.g : 0.6); } /* k32f snih2: rq.b = форма кучугур */ /* snih27: на верху меблів шар <=0.6 од. */ /* snih26: жодна клітинка не вища за найнижчого валідного сусіда більш як на 1.2 од. (без веж) */ /* ліміт - абсолютний рівень (≈55% висоти кімнати), на меблях тонший шар */ { vec2 wp = uOS + (vec2(c) + 0.5) * uCsS; for (int k = 0; k < 3; k++){ vec4 ct = k == 0 ? uCutA : k == 1 ? uCutB : uCutC; if (ct.z > 0.0){ float d = length(wp - ct.xy); if (d >= ct.z && d < ct.z * 1.6){ { float bump = 1.0 - abs(d - ct.z * 1.3) / (ct.z * 0.3); if (bump > 0.0 && s > 0.05){ float rmx = max(s, max(ct.w - uFY - H, 0.0) + 0.5); s = min(s + 0.08 * bump * min(1.0, uDt * 6.0), rmx); } } /* snih27: плавний вал по краю кратера */ } if (d < ct.z){ float w = 1.0 - smoothstep(ct.z * 0.55, ct.z, d); float tg = max(ct.w - uFY - H, 0.0); if (tg < s) s -= (s - tg) * w * min(1.0, uDt * 6.0); } } } } /* порожнина/борозна від камери й пса */
      { vec2 wd = uOS + (vec2(c) + 0.5) * uCsS; float dz = max(max(uDoor.y - wd.y, wd.y - uDoor.z), 0.0); float dd = length(vec2(wd.x - uDoor.x, dz)); if (uDoor.w > 0.0) s = min(s, Lc * smoothstep(0.35, uDoor.w, dd)); } /* snih44b: шар плавно сходить до нуля за ~1.5 од. до дверного отвору й косяків */
      if (uMelt > 0.0) s *= exp(-uMelt * uDt);
      gl_FragColor = vec4(s, 0.0, 0.0, 1.0); }`;
  const blVS = "void main(){ gl_Position = vec4(position.xy, 0.0, 1.0); }";
  const blSimMat = new THREE.ShaderMaterial({ uniforms: { tState: { value: null }, tStat: { value: null }, tDep: { value: null }, uN: { value: 256 }, uDt: { value: 0.05 }, uMelt: { value: 0 }, uThr: { value: 0.17 }, uSmax: { value: 9 }, uDepK: { value: 1 }, uCsS: { value: 0.25 }, uFY: { value: 0 }, uDoor: { value: new THREE.Vector4(-4.8, 11.95, 15.75, 0) }, uOS: { value: new THREE.Vector2() }, uCutA: { value: new THREE.Vector4() }, uCutB: { value: new THREE.Vector4() }, uCutC: { value: new THREE.Vector4() }, uWind: { value: new THREE.Vector2() }, tR: { value: null }, uRk: { value: 0 }, uDp: DPU }, vertexShader: blVS, fragmentShader: BLSIMFS, depthTest: false, depthWrite: false });
  const blScene = new THREE.Scene(), blCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  blScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), blSimMat));
  const blDepMat = new THREE.ShaderMaterial({
    uniforms: { tPo: { value: null }, tVn: { value: null }, tStat: { value: null }, tState: { value: null }, uDt: { value: 0.05 }, uN: { value: 256 }, uCs: { value: 1 }, uX0: { value: 0 }, uZ0: { value: 0 }, uFloorY: { value: 0 }, uMass: { value: 0.1 }, uGN: { value: 256 } },
    transparent: true,
    depthTest: false,
    depthWrite: false,
    blending: THREE.CustomBlending,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneFactor,
    blendEquation: THREE.AddEquation,
    vertexShader: `attribute vec2 aUV; uniform sampler2D tPo, tVn, tStat, tState; uniform float uDt, uN, uCs, uX0, uZ0, uFloorY, uMass, uGN; varying float vM;
      void main(){ vec4 P = texture2D(tPo, aUV), V = texture2D(tVn, aUV); vec3 q = P.xyz + V.xyz * uDt; vec2 id = floor(aUV * uGN); bool ok = mod(id.x + id.y, 2.0) < 0.5; ivec2 c = ivec2(floor((q.xz - vec2(uX0, uZ0)) / uCs)); ok = ok && c.x >= 0 && c.y >= 0 && c.x < int(uN) && c.y < int(uN);
        vM = 0.0; if (ok){ vec4 st = texelFetch(tStat, c, 0); float sf = uFloorY + st.r + texelFetch(tState, c, 0).r + 0.02; ok = st.g > 0.5 && q.y < sf && P.y >= sf - 2.0; /* snih25: влучання в бік меблів теж осідає (раніше кілл без депозиту) */ vM = uMass * P.w / 0.07; }
        gl_PointSize = 5.0; gl_Position = ok ? vec4((vec2(c) + 0.5) / uN * 2.0 - 1.0, 0.0, 1.0) : vec4(2.0, 2.0, 2.0, 1.0); }`,
    fragmentShader: `varying float vM; void main(){ vec2 q = gl_PointCoord * 2.0 - 1.0; gl_FragColor = vec4(vM * exp(-dot(q, q) * 3.0) / 6.41, 0.0, 0.0, 1.0); }`
  });
  const RECU = { value: new THREE.Color(1, 1, 1), sp: null, n: 0 };
  function occFix() {
    if (qs.get("s4fix") === "0") return;
    if (!BL.nOcc) {
      if ((BL.nOccN = (BL.nOccN || 0) + 1) % 30 !== 1) return;
      BL.nOcc = scene.getObjectByName("neytanOcc");
      if (!BL.nOcc) return;
      BL.nOcc.renderOrder = 0;
    }
    if (qs.get("s3fix") === "0") {
      for (const c of BL.nOcc.children) if (c.name.startsWith("neytanOcc_")) c.visible = false;
    }
  }
  function updRec() {
    occFix();
    try {
      if (!RECU.sp) {
        if ((RECU.n = RECU.n + 1) % 60 === 1) scene.traverse((o) => {
          if (!RECU.sp && o.packedSplats && o.recolor && o.recolor.isColor) RECU.sp = o;
        });
      }
      if (RECU.sp) RECU.value.copy(RECU.sp.recolor);
      U.uRec.value.copy(RECU.value);
      const P = BL.paint;
      if (P && P.lt) {
        const v = [U.uLight.value, RECU.value.r, RECU.value.g, RECU.value.b];
        if (v.some((x, k) => Math.abs(x - P.lt[k].value) > 4e-3)) {
          v.forEach((x, k) => {
            P.lt[k].value = x;
          });
          P.sp.updateVersion();
        }
      }
    } catch (e) {
    }
  }
  const PAINT = qs.get("snowfx") !== "mesh";
  const PID4 = PAINT && qs.get("pidsnih") !== "0";
  const COVF = `ivec2 clc(ivec2 c){ return clamp(c, ivec2(0), ivec2(int(uN) - 1)); }
    float covAt(ivec2 c, float H0, float thr, int stp){ float a = 0.0, w = 0.0; for (int j = -3; j <= 3; j++) for (int i = -3; i <= 3; i++){ float wt = 1.0 - 0.14 * float(abs(i) + abs(j)); ivec2 q = c + ivec2(i, j) * stp; bool inb = q.x >= 0 && q.y >= 0 && q.x < int(uN) && q.y < int(uN); vec4 st = texelFetch(tStat, clc(q), 0);
        float cv = (inb && st.g > 0.5 && abs(st.r - H0) < 0.3 && texelFetch(tState, clc(q), 0).r > thr) ? 1.0 : 0.0; a += wt * cv; w += wt; } return a / w; }`;
  const THU = { value: null }, SKIRT = qs.get("skirt") === "1";
  const MASKU = { value: null };
  const THICK = (6 * CMU).toFixed(4);
  const blThMat = new THREE.ShaderMaterial({
    uniforms: { tState: { value: null }, tStat: { value: null }, tMask: MASKU, uDp: DPU, uDk: DKU, uN: { value: 256 }, uCs: { value: 1 }, uSO: { value: new THREE.Vector2() }, uDoor: { value: new THREE.Vector4(-4.8, 11.95, 15.75, 1.2) } },
    vertexShader: blVS,
    depthTest: false,
    depthWrite: false,
    fragmentShader: `precision highp float; uniform sampler2D tState, tStat, tMask; uniform float uN, uCs, uDp, uDk; uniform vec2 uSO; uniform vec4 uDoor;
      float hh(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float vnz(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hh(i), hh(i + vec2(1, 0)), f.x), mix(hh(i + vec2(0, 1)), hh(i + vec2(1, 1)), f.x), f.y); }
      void main(){ ivec2 c = ivec2(gl_FragCoord.xy); vec4 st = texelFetch(tStat, c, 0); float s0 = texelFetch(tState, c, 0).r; vec4 mk = texelFetch(tMask, c, 0); float ed = smoothstep(0.0, 1.0, mk.g) * mk.r * step(0.5, st.g) * (st.r > 0.3 && !(uDp > 0.5 && s0 > 0.7) ? 0.0 : 1.0); { vec2 wd = uSO + (vec2(c) + 0.5) * uCs; float dz = max(max(uDoor.y - uDoor.w - wd.y, wd.y - uDoor.z - uDoor.w), 0.0); float dd = wd.x < uDoor.x ? -10.0 : length(vec2(wd.x - uDoor.x, dz)) + (vnz(wd * 0.7) - 0.5) * 1.0; float zin = 1.0 - smoothstep(0.0, 1.0, max(max(uDoor.y - wd.y, wd.y - uDoor.z), 0.0)); float dm = mix(1.0, smoothstep(-5.0, -3.0, wd.x), zin * ${qs.get("korold") === "1" || qs.get("kor_dm") === "1" ? "1.0" : "0.0"}); /* 21.12: гасити шар на порозі лише зі старою плитою (?korold=1); було !== "0", тобто за замовчуванням плити нема, а сніг у смузі дверей x<-3 гас до 0 = діри в коридорі. ?kor_dm=1 — як було */ /* snih46: згасання лише x<-3, ямка біля порога (x -2.6..-1.2) прибрана */ /* snih44f: біля отвору основний шар плавно опускається під коридорний меш (за висотою) */ s0 *= dm; ed *= dm; } /* snih44c: шар (товщина й покриття) плавно до 0 на лінії порога, хвиляста межа, без сходинок */ float cap = (mk.g * 4.0 + 0.5) * uCs * 1.19 * uDk; if (uDp > 0.5){ vec2 dq = uSO + (vec2(c) + 0.5) * uCs - vec2(-4.62, 10.95); float dsd = dot(dq, vec2(-0.9856, 0.169)), du = dot(dq, vec2(0.169, 0.9856)); cap = min(cap, 2.5 + length(vec2(max(0.12 - dsd, 0.0), max(max(-du, du - 5.02), 0.0)))); } /* кут укосу <=50° від межі */ gl_FragColor = vec4(min(s0 * ed, cap), ed, 0.0, 1.0); }`
  });
  const blBlurMat = new THREE.ShaderMaterial({
    uniforms: { tIn: { value: null }, uN: { value: 256 } },
    vertexShader: blVS,
    depthTest: false,
    depthWrite: false,
    fragmentShader: `precision highp float; uniform sampler2D tIn; uniform float uN; void main(){ ivec2 c = ivec2(gl_FragCoord.xy); vec4 a = vec4(0.0); float w = 0.0; for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++){ float wt = (i == 0 ? 2.0 : 1.0) * (j == 0 ? 2.0 : 1.0); a += wt * texelFetch(tIn, clamp(c + ivec2(i, j), ivec2(0), ivec2(int(uN) - 1)), 0); w += wt; } gl_FragColor = a / w; }`
  });
  const blSkirtMat = new THREE.ShaderMaterial({
    uniforms: { tTh: { value: null }, uN: { value: 256 }, uCs: { value: 1 }, uSO: { value: new THREE.Vector2() }, tLight: { value: null }, uLumRef: { value: 0.41 }, uRec: RECU },
    transparent: true,
    depthWrite: true,
    depthTest: true,
    side: THREE.DoubleSide,
    vertexShader: `attribute vec2 aNb; attribute float aSk; uniform sampler2D tTh; uniform float uN, uCs; uniform vec2 uSO; varying float vTv, vTn; varying vec3 vW;
      ivec2 clk(ivec2 c){ return clamp(c, ivec2(0), ivec2(int(uN) - 1)); }
      void main(){ ivec2 c = clk(ivec2(floor((position.xz - uSO) / uCs))), c2 = clk(ivec2(floor((aNb - uSO) / uCs))); float t1 = texelFetch(tTh, c, 0).r, t2 = texelFetch(tTh, c2, 0).r; vTv = t1; vTn = t2;
        vW = vec3(position.x, aSk > 0.5 ? position.y + 0.005 : position.y + t1 + 0.012, position.z); gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.0); }`,
    fragmentShader: `uniform sampler2D tLight; uniform float uLumRef, uN, uCs; uniform vec2 uSO; uniform vec3 uRec; varying float vTv, vTn; varying vec3 vW;
      ${qs.get("s3fix") === "0" ? "" : "bool kDs(vec3 w, vec3 c){ vec2 a = w.xz - vec2(-4.62, 10.95), b = c.xz - vec2(-4.62, 10.95), n = vec2(-0.9856, 0.169); float sw = dot(a, n), sc = dot(b, n); if (sw < 0.0) return true; if (sc > 0.0) return dot(b, vec2(0.169, 0.9856)) > -3.0 || dot(a, vec2(0.169, 0.9856)) < -3.0; float k = sc / (sc - sw), u = dot(mix(b, a, k), vec2(0.169, 0.9856)); return u > 0.0 && u < 5.02 && mix(c.y, w.y, k) < 3.0; } "}
      void main(){ ${qs.get("s3fix") === "0" ? "" : "if (vW.x < -3.0 && !kDs(vW, cameraPosition)) discard; "}float cm = ${CMU.toFixed(4)}; if (min(vTv, vTn) > 10.0 * cm || max(vTv, vTn) < 6.0 * cm) discard; float a = smoothstep(6.0 * cm, 10.0 * cm, vTv) * 0.98; if (a < 0.01) discard;
        vec3 Lc = texture2D(tLight, (vW.xz - uSO) / (uCs * uN)).rgb; float ll = max(dot(Lc, vec3(0.2126, 0.7152, 0.0722)), 0.02); vec3 col = vec3(0.66, 0.70, 0.76) * clamp(ll / uLumRef, 0.45, 1.15) * uRec * 0.9; gl_FragColor = vec4(min(col, vec3(0.92)), a); }`
  });
  function suDisk(r) {
    const o = [];
    for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) if (x * x + y * y <= r * r + r * 0.5) o.push([x, y]);
    return o;
  }
  function suMorphRow(src, V, N, K, isMax, d, j) {
    for (let i = 0; i < N; i++) {
      const q = j * N + i;
      if (!V[q]) {
        d[q] = src[q];
        continue;
      }
      let m = isMax ? -1e9 : 1e9;
      for (const [x, y] of K) {
        const a = i + x, b = j + y;
        if (a < 0 || b < 0 || a >= N || b >= N) continue;
        const t = b * N + a;
        if (V[t] && (isMax ? src[t] > m : src[t] < m)) m = src[t];
      }
      d[q] = m;
    }
  }
  function* suMorph(src, V, N, K, isMax) {
    const d = new Float32Array(src.length);
    for (let j = 0; j < N; j++, yield) suMorphRow(src, V, N, K, isMax, d, j);
    return d;
  }
  function suBlurRow(s, d, N, ok, j) {
    for (let i = 0; i < N; i++) {
      const q = j * N + i;
      if (!ok(q)) continue;
      let v = 0, w = 0;
      for (let y = -1; y <= 1; y++) for (let x = -1; x <= 1; x++) {
        const a2 = i + x, b = j + y;
        if (a2 < 0 || b < 0 || a2 >= N || b >= N) continue;
        const t = b * N + a2;
        if (!ok(t)) continue;
        const wt = (x ? 1 : 2) * (y ? 1 : 2);
        v += wt * s[t];
        w += wt;
      }
      d[q] = w ? v / w : s[q];
    }
  }
  function* suBlur(a, N, ok, it) {
    let s = Float32Array.from(a), d = Float32Array.from(a);
    for (let k = 0; k < it; ++k & 511 || (yield)) {
      for (let j = 0; j < N; j++, yield) suBlurRow(s, d, N, ok, j);
      const t = s;
      s = d;
      d = t;
      d.set(s);
    }
    return s;
  }
  const SU4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  function* suStaticG(stat, N, und, P) {
    let suCt = 0;
    P = Object.assign({ close: 2, open: 4, minH: 0.8, jump: 0.9, minArea: 60, minExt: 10, near: 7, rim: 6, tabMin: 4, tabMax: 5.7, zone: 6, small: 40, tall: 5.55 }, P || {});
    const NN = N * N, V = new Uint8Array(NN), H = new Float32Array(NN);
    for (let q = 0; q < NN; ++q & 511 || (yield)) {
      V[q] = stat[q * 4 + 1] > 0.5 ? 1 : 0;
      H[q] = V[q] ? stat[q * 4] : 0;
    }
    const kc = suDisk(P.close), ko = suDisk(P.open);
    let Ho = yield* suMorph(yield* suMorph(H, V, N, kc, true), V, N, kc, false);
    Ho = yield* suMorph(yield* suMorph(Ho, V, N, ko, false), V, N, ko, true);
    const lab = new Int32Array(NN).fill(-1), seen = new Uint8Array(NN), planes = [];
    for (let q0 = 0; q0 < NN; ++q0 & 511 || (yield)) {
      if (seen[q0] || !V[q0] || Ho[q0] <= P.minH) continue;
      const cells = [q0];
      seen[q0] = 1;
      let i0 = N, i1 = 0, j0 = N, j1 = 0;
      for (let k = 0; k < cells.length; ++k & 511 || (yield)) {
        const q = cells[k], i = q % N, j = q / N | 0;
        i0 = Math.min(i0, i);
        i1 = Math.max(i1, i);
        j0 = Math.min(j0, j);
        j1 = Math.max(j1, j);
        for (const [x, y] of SU4) {
          const a = i + x, b = j + y, t = b * N + a;
          if (a < 0 || b < 0 || a >= N || b >= N || seen[t] || !V[t] || Ho[t] <= P.minH || Math.abs(Ho[t] - Ho[q]) > P.jump) continue;
          seen[t] = 1;
          cells.push(t);
        }
      }
      if (cells.length < P.minArea || Math.max(i1 - i0, j1 - j0) + 1 < P.minExt) continue;
      planes.push({ cells, i0, i1, j0, j1 });
    }
    const out = [];
    for (const p of planes) {
      const M = 6, x0 = Math.max(0, p.i0 - M), y0 = Math.max(0, p.j0 - M), x1 = Math.min(N - 1, p.i1 + M), y1 = Math.min(N - 1, p.j1 + M), w = x1 - x0 + 1, h = y1 - y0 + 1, n = w * h;
      let m = new Uint8Array(n);
      for (const q of p.cells) m[((q / N | 0) - y0) * w + q % N - x0] = 1;
      {
        const ou = new Uint8Array(n), fr = [];
        for (let k = 0; k < n; ++k & 511 || (yield)) {
          const i = k % w, j = k / w | 0;
          if (!m[k] && (i === 0 || j === 0 || i === w - 1 || j === h - 1)) {
            ou[k] = 1;
            fr.push(k);
          }
        }
        while (fr.length) {
          const k = fr.pop(), i = k % w, j = k / w | 0;
          if (!(++suCt & 511)) yield;
          for (const [a, b] of SU4) {
            const i2 = i + a, j2 = j + b, t = j2 * w + i2;
            if (i2 < 0 || j2 < 0 || i2 >= w || j2 >= h || m[t] || ou[t]) continue;
            ou[t] = 1;
            fr.push(t);
          }
        }
        for (let k = 0; k < n; ++k & 511 || (yield)) if (!ou[k]) m[k] = 1;
      }
      const dist2 = function* (inside) {
        const d = new Float32Array(n).fill(99);
        for (let k = 0; k < n; ++k & 511 || (yield)) if (m[k] === 1 !== inside) d[k] = 0;
        const rel = (k, i, j, c) => {
          if (i >= 0 && j >= 0 && i < w && j < h && d[j * w + i] + c < d[k]) d[k] = d[j * w + i] + c;
        };
        for (let j = 0; j < h; j++, yield) for (let i = 0; i < w; i++) {
          const k = j * w + i;
          rel(k, i - 1, j, 1);
          rel(k, i, j - 1, 1);
          rel(k, i - 1, j - 1, 1.414);
          rel(k, i + 1, j - 1, 1.414);
        }
        for (let j = h - 1; j >= 0; j--, yield) for (let i = w - 1; i >= 0; i--) {
          const k = j * w + i;
          rel(k, i + 1, j, 1);
          rel(k, i, j + 1, 1);
          rel(k, i + 1, j + 1, 1.414);
          rel(k, i - 1, j + 1, 1.414);
        }
        return d;
      };
      const di2 = yield* dist2(true), dn2 = yield* dist2(false);
      let phi = new Float32Array(n);
      for (let k = 0; k < n; ++k & 511 || (yield)) phi[k] = m[k] ? di2[k] - 0.5 : 0.5 - dn2[k];
      {
        let s = phi;
        for (let it = 0; it < 3; it++) {
          const d = new Float32Array(n);
          for (let j = 0; j < h; j++, yield) for (let i = 0; i < w; i++) {
            let v = 0, ww = 0;
            for (let y = -1; y <= 1; y++) for (let x = -1; x <= 1; x++) {
              const a = Math.min(w - 1, Math.max(0, i + x)), b = Math.min(h - 1, Math.max(0, j + y)), wt = (x ? 1 : 2) * (y ? 1 : 2);
              v += wt * s[b * w + a];
              ww += wt;
            }
            d[j * w + i] = v / ww;
          }
          s = d;
        }
        phi = s;
      }
      const hp2 = new Float32Array(n), has = new Uint8Array(n);
      for (let k = 0; k < n; ++k & 511 || (yield)) if (m[k]) {
        const q = (y0 + (k / w | 0)) * N + x0 + k % w;
        hp2[k] = V[q] ? Ho[q] : NaN;
        has[k] = V[q] ? 1 : 0;
      }
      for (let it = 0; it < 12; it++) {
        const add = [];
        for (let k = 0; k < n; ++k & 511 || (yield)) {
          if (has[k]) continue;
          const i = k % w, j = k / w | 0;
          let v = 0, c = 0;
          for (const [a, b] of SU4) {
            const i2 = i + a, j2 = j + b, t = j2 * w + i2;
            if (i2 < 0 || j2 < 0 || i2 >= w || j2 >= h || !has[t]) continue;
            v += hp2[t];
            c++;
          }
          if (c) add.push([k, v / c]);
        }
        if (!add.length) break;
        for (const [k, v] of add) {
          hp2[k] = v;
          has[k] = 1;
        }
      }
      let sm = hp2;
      for (let it = 0; it < 10; it++) {
        const d = Float32Array.from(sm);
        for (let k = 0; k < n; ++k & 511 || (yield)) {
          if (!has[k]) continue;
          const i = k % w, j = k / w | 0;
          let v = 2 * sm[k], c = 2;
          for (const [a, b] of SU4) {
            const i2 = i + a, j2 = j + b, t = j2 * w + i2;
            if (i2 < 0 || j2 < 0 || i2 >= w || j2 >= h || !has[t]) continue;
            v += sm[t];
            c++;
          }
          d[k] = v / c;
        }
        sm = d;
      }
      const hs0 = [];
      for (let k = 0; k < n; ++k & 511 || (yield)) if (m[k] && has[k]) hs0.push(sm[k]);
      yield;
      const hs = Float32Array.from(hs0).sort();
      yield;
      out.push({ x0, y0, w, h, m, phi, hp: sm, has, med: hs[hs.length >> 1] || 0 });
    }
    const near = new Uint8Array(NN);
    {
      let fr = [];
      for (let q = 0; q < NN; ++q & 511 || (yield)) if (V[q] && H[q] > 0.3) {
        near[q] = 1;
        fr.push(q);
      }
      for (let r = 0; r < P.near; r++) {
        const nx = [];
        for (const q of fr) {
          if (!(++suCt & 511)) yield;
          const i = q % N, j = q / N | 0;
          for (let y = -1; y <= 1; y++) for (let x = -1; x <= 1; x++) {
            const a = i + x, b = j + y, t = b * N + a;
            if (a < 0 || b < 0 || a >= N || b >= N || near[t] || !V[t]) continue;
            near[t] = 1;
            nx.push(t);
          }
        }
        fr = nx;
      }
    }
    const order = [];
    {
      const done = new Uint8Array(NN);
      let fr = [];
      for (let q = 0; q < NN; ++q & 511 || (yield)) if (V[q] && !near[q]) {
        done[q] = 1;
        fr.push(q);
      }
      while (fr.length) {
        const nx = [];
        for (const q of fr) {
          if (!(++suCt & 511)) yield;
          const i = q % N, j = q / N | 0;
          for (const [x, y] of SU4) {
            const a = i + x, b = j + y, t = b * N + a;
            if (a < 0 || b < 0 || a >= N || b >= N || done[t] || !V[t]) continue;
            done[t] = 1;
            order.push(t);
            nx.push(t);
          }
        }
        fr = nx;
      }
    }
    const phiT = new Float32Array(NN).fill(-9), tabM = new Uint8Array(NN), tabs = out.filter((p) => p.med >= P.tabMin && p.med <= P.tabMax);
    for (const p of tabs) for (let k = 0; k < p.w * p.h; ++k & 511 || (yield)) {
      const q = (p.y0 + (k / p.w | 0)) * N + p.x0 + k % p.w;
      phiT[q] = Math.max(phiT[q], p.phi[k]);
      if (p.m[k]) tabM[q] = 1;
    }
    const big = tabs.slice().sort((a, b) => b.m.length - a.m.length)[0], yt = big ? big.med : 4.4;
    const grow = function* (src, r) {
      const d = Uint8Array.from(src);
      let fr = [];
      for (let q = 0; q < NN; ++q & 511 || (yield)) if (d[q]) fr.push(q);
      for (let k = 0; k < r; ++k & 511 || (yield)) {
        const nx = [];
        for (const q of fr) {
          if (!(++suCt & 511)) yield;
          const i = q % N, j = q / N | 0;
          for (let y = -1; y <= 1; y++) for (let x = -1; x <= 1; x++) {
            const a = i + x, b = j + y, t = b * N + a;
            if (a < 0 || b < 0 || a >= N || b >= N || d[t]) continue;
            d[t] = 1;
            nx.push(t);
          }
        }
        fr = nx;
      }
      return d;
    };
    const zone = yield* grow(tabM, P.zone);
    let fm = new Uint8Array(NN);
    for (let q = 0; q < NN; ++q & 511 || (yield)) fm[q] = V[q] && H[q] > 0.3 && !zone[q] ? 1 : 0;
    {
      const seen2 = new Uint8Array(NN);
      for (let q0 = 0; q0 < NN; ++q0 & 511 || (yield)) {
        if (!fm[q0] || seen2[q0]) continue;
        const cp = [q0];
        seen2[q0] = 1;
        for (let k = 0; k < cp.length; ++k & 511 || (yield)) {
          const i = cp[k] % N, j = cp[k] / N | 0;
          for (const [x, y] of SU4) {
            const a = i + x, b = j + y, t = b * N + a;
            if (a < 0 || b < 0 || a >= N || b >= N || seen2[t] || !fm[t]) continue;
            seen2[t] = 1;
            cp.push(t);
          }
        }
        if (cp.length < P.small) for (const q of cp) fm[q] = 0;
      }
    }
    const dist = function* (inside) {
      const d = new Float32Array(NN).fill(99);
      for (let q = 0; q < NN; ++q & 511 || (yield)) if (fm[q] === 1 !== inside) d[q] = 0;
      const rel = (q, i, j, c) => {
        if (i >= 0 && j >= 0 && i < N && j < N && d[j * N + i] + c < d[q]) d[q] = d[j * N + i] + c;
      };
      for (let j = 0; j < N; j++, yield) for (let i = 0; i < N; i++) {
        const q = j * N + i;
        rel(q, i - 1, j, 1);
        rel(q, i, j - 1, 1);
        rel(q, i - 1, j - 1, 1.414);
        rel(q, i + 1, j - 1, 1.414);
      }
      for (let j = N - 1; j >= 0; j--, yield) for (let i = N - 1; i >= 0; i--) {
        const q = j * N + i;
        rel(q, i + 1, j, 1);
        rel(q, i, j + 1, 1);
        rel(q, i + 1, j + 1, 1.414);
        rel(q, i - 1, j + 1, 1.414);
      }
      return d;
    };
    const di = yield* dist(true), dn = yield* dist(false), phi0 = new Float32Array(NN);
    for (let q = 0; q < NN; ++q & 511 || (yield)) phi0[q] = fm[q] ? 0.5 - di[q] : dn[q] - 0.5;
    const phiF = yield* suBlur(phi0, N, () => true, 4);
    const all = new Uint8Array(NN).fill(1), k2 = suDisk(2), k3 = suDisk(3);
    let vm = Float32Array.from(V);
    vm = yield* suMorph(yield* suMorph(vm, all, N, k2, true), all, N, k2, false);
    vm = yield* suMorph(yield* suMorph(vm, all, N, k3, false), all, N, k3, true);
    for (let q = 0; q < NN; ++q & 511 || (yield)) fm[q] = vm[q] > 0.5 ? 0 : 1;
    const ei = yield* dist(true), en = yield* dist(false), v0 = new Float32Array(NN);
    for (let q = 0; q < NN; ++q & 511 || (yield)) v0[q] = fm[q] ? 0.5 - ei[q] : en[q] - 0.5;
    const phiV = yield* suBlur(v0, N, () => true, 6);
    return { N, V, H, Ho, planes: out, near, order, und: und || new Uint8Array(NN), phiT, phiF, phiV, zone, yt };
  }
  const suSmax = (a, b, k) => {
    const h = Math.max(k - Math.abs(a - b), 0) / k;
    return Math.max(a, b) + h * h * h * k / 6;
  };
  const suHash = (i, j) => {
    const s = Math.sin(i * 127.1 + j * 311.7) * 43758.5453;
    return s - Math.floor(s);
  };
  const suNoise = (x, y) => {
    const i = Math.floor(x), j = Math.floor(y);
    let f = x - i, g = y - j;
    f = f * f * (3 - 2 * f);
    g = g * g * (3 - 2 * g);
    return (suHash(i, j) * (1 - f) + suHash(i + 1, j) * f) * (1 - g) + (suHash(i, j + 1) * (1 - f) + suHash(i + 1, j + 1) * f) * g;
  };
  function* suUpdateG(S2, th, cpu, geo) {
    let suCt = 0;
    const N = S2.N, NN = N * N, { V, H, near, order, zone, phiF, phiT, phiV } = S2, T = new Float32Array(NN), E = new Float32Array(NN);
    for (let q = 0; q < NN; ++q & 511 || (yield)) if (V[q] && !near[q]) {
      T[q] = th[q * 4];
      E[q] = th[q * 4 + 1];
    }
    const relax = (q, F2) => {
      const i = q % N, j = q / N | 0;
      let v = 0, c = 0;
      for (const [x, y] of SU4) {
        const a = i + x, b = j + y, t = b * N + a;
        if (a < 0 || b < 0 || a >= N || b >= N || !V[t]) continue;
        v += F2[t];
        c++;
      }
      if (c) F2[q] = v / c;
    };
    const first = (q, F2, done) => {
      const i = q % N, j = q / N | 0;
      let v = 0, c = 0;
      for (const [x, y] of SU4) {
        const a = i + x, b = j + y, t = b * N + a;
        if (a < 0 || b < 0 || a >= N || b >= N || !done[t]) continue;
        v += F2[t];
        c++;
      }
      F2[q] = v / c;
    };
    {
      const done = new Uint8Array(NN);
      for (let q = 0; q < NN; ++q & 511 || (yield)) if (V[q] && !near[q]) done[q] = 1;
      for (const q of order) {
        if (!(++suCt & 511)) yield;
        first(q, T, done);
        first(q, E, done);
        done[q] = 1;
      }
      for (let it = 0; it < 24; it++) for (const q of order) {
        if (!(++suCt & 511)) yield;
        relax(q, T);
        relax(q, E);
      }
      const fl = [];
      for (let q = 0; q < NN; q += 7) if (V[q] && !near[q]) fl.push(T[q]);
      yield;
      const fls = Float32Array.from(fl).sort();
      const md = fls[fls.length >> 1] || 0;
      yield;
      for (let q = 0; q < NN; ++q & 511 || (yield)) if (V[q] && !done[q]) {
        T[q] = md;
        E[q] = 1;
      }
    }
    const A = new Float32Array(NN * 4), top = new Float32Array(NN * 4), pTop = new Float32Array(NN).fill(NaN), surf = new Float32Array(NN).fill(NaN), geoB = [];
    const D = new Float32Array(NN * 4), ss = (a, b, x) => {
      const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
      return t * t * (3 - 2 * t);
    };
    let Yo = new Float32Array(NN);
    for (let q = 0; q < NN; ++q & 511 || (yield)) if (V[q]) Yo[q] = H[q] >= 5.55 ? T[q] : th[q * 4] + H[q];
    {
      const k4 = suDisk(4);
      Yo = yield* suMorph(yield* suMorph(Yo, V, N, k4, false), V, N, k4, true);
    }
    for (let q = 0; q < NN; ++q & 511 || (yield)) if (V[q]) Yo[q] = Math.max(Yo[q], T[q]);
    Yo = yield* suBlur(Yo, N, (q) => V[q] === 1, 6);
    for (let q = 0; q < NN; ++q & 511 || (yield)) {
      D[q * 4] = phiT[q];
      const ek = phiV[q] + 0.5;
      D[q * 4 + 1] = Math.min(9, ek);
      if (!V[q]) continue;
      if (!near[q]) {
        A[q * 4] = th[q * 4] + H[q];
        A[q * 4 + 2] = th[q * 4 + 1];
        A[q * 4 + 3] = th[q * 4];
        surf[q] = A[q * 4];
        continue;
      }
      const bur = ss(4.5, 7, T[q]), u = Math.min(1, Math.max(0, Math.min(phiF[q], ek) / 6)), y = T[q] * Math.sqrt(u * (2 - u));
      A[q * 4] = y + (Yo[q] - y) * bur;
      A[q * 4 + 1] = zone[q] && bur < 0.5 ? 2 : 1;
      A[q * 4 + 2] = E[q];
      A[q * 4 + 3] = T[q];
      D[q * 4 + 1] = Math.min(ek, phiF[q] + (9 - phiF[q]) * ss(0, 0.3, bur));
      if (D[q * 4 + 1] > 0) surf[q] = A[q * 4];
    }
    const planeInfo = [];
    const own = new Float32Array(NN), deep = 7;
    for (const p of S2.planes) {
      const { x0, y0, w, h, m, phi, hp: hp2, has } = p, n = w * h;
      const cells = [];
      for (let k = 0; k < n; ++k & 511 || (yield)) if (m[k]) {
        const q = (y0 + (k / w | 0)) * N + x0 + k % w;
        if (V[q]) cells.push([k, q]);
      }
      const c = new Float32Array(cells.length), ct0 = new Float32Array(cells.length);
      for (let k = 0; k < cells.length; ++k & 511 || (yield)) {
        c[k] = cpu[cells[k][1]];
        ct0[k] = T[cells[k][1]];
      }
      yield;
      c.sort();
      yield;
      ct0.sort();
      const med = c[c.length >> 1] || 0, dm = ct0[cells.length >> 1] || 0;
      yield;
      const tp = Math.min(0.9, Math.max(0, med));
      if (tp < 0.08) continue;
      const buried = dm > p.med + tp;
      let rat = new Float32Array(n).fill(1);
      for (const [k, q] of cells) rat[k] = Math.min(1.1, Math.max(0.35, cpu[q] / Math.max(med, 1e-3)));
      rat = yield* suBlur(rat, w, () => true, 0);
      {
        let s = rat;
        for (let it = 0; it < 3; it++) {
          const d = Float32Array.from(s);
          for (let k = 0; k < n; ++k & 511 || (yield)) {
            const i = k % w, j = k / w | 0;
            let v = 2 * s[k], cc = 2;
            for (const [a, b] of SU4) {
              const i2 = i + a, j2 = j + b;
              if (i2 < 0 || j2 < 0 || i2 >= w || j2 >= h) continue;
              v += s[j2 * w + i2];
              cc++;
            }
            d[k] = v / cc;
          }
          s = d;
        }
        rat = s;
      }
      const Y = new Float32Array(n).fill(NaN);
      for (let k = 0; k < n; ++k & 511 || (yield)) {
        if (!has[k]) continue;
        const i = x0 + k % w, j = y0 + (k / w | 0), q = j * N + i, x = geo.x0 + (i + 0.5) * geo.cs, z = geo.z0 + (j + 0.5) * geo.cs;
        const u = Math.min(1, Math.max(0, phi[k] / 5)), prof = Math.sin(u * Math.PI / 2), wav = 1 + 0.45 * (suNoise(x / 2.2 + 3, z / 2.2 + 11) - 0.5) + 0.2 * (suNoise(x / 0.9, z / 0.9) - 0.5);
        let y = hp2[k] - 0.14 + 0.2 * ss(0.08, 0.35, tp) + tp * prof * wav * rat[k];
        if (V[q]) y = suSmax(y, T[q], 0.6);
        Y[k] = y;
      }
      planeInfo.push({ cells: cells.length, med: +p.med.toFixed(2), tp: +tp.toFixed(2), dm: +dm.toFixed(2), buried });
      if (buried && dm >= deep) continue;
      const lvl = p.med + tp;
      for (let k = 0; k < n; ++k & 511 || (yield)) {
        const q = (y0 + (k / w | 0)) * N + x0 + k % w;
        if (!V[q] || !near[q]) continue;
        const o = ss(-0.3, 0.9, T[q] - lvl) * ss(-6, -1, phi[k]);
        if (o > own[q]) own[q] = o;
      }
      for (const [k, q] of cells) {
        if (!(++suCt & 511)) yield;
        if (A[q * 4 + 1]) {
          const u = Math.min(1, Math.max(0, phi[k] / 7)), e = u * u * (3 - 2 * u);
          A[q * 4] -= Math.max(0, A[q * 4] - Math.max(0, p.med - 0.8)) * e * (1 - ss(-0.3, 0.9, T[q] - lvl));
        }
        if (phi[k] > 0) {
          pTop[q] = isNaN(pTop[q]) ? Y[k] : Math.max(pTop[q], Y[k]);
          surf[q] = pTop[q];
        }
      }
      const vid = new Int32Array(n).fill(-1), pos = [], nor = [], ph = [], base = [], idx = [], kk = [];
      const vert = (k) => {
        if (vid[k] >= 0) return vid[k];
        const i = k % w, j = k / w | 0, at = (a, b) => {
          const t = Math.min(h - 1, Math.max(0, b)) * w + Math.min(w - 1, Math.max(0, a));
          return isNaN(Y[t]) ? Y[k] : Y[t];
        };
        const nx = -(at(i + 1, j) - at(i - 1, j)) / (2 * geo.cs) * 0.9, nz = -(at(i, j + 1) - at(i, j - 1)) / (2 * geo.cs) * 0.9, L = Math.hypot(nx, 1, nz);
        vid[k] = ph.length;
        pos.push(geo.x0 + (x0 + i + 0.5) * geo.cs, Y[k], geo.z0 + (y0 + j + 0.5) * geo.cs);
        nor.push(nx / L, 1 / L, nz / L);
        ph.push(phi[k]);
        kk.push(k);
        base.push(Math.min(pos[pos.length - 2], Math.max(0, hp2[k])));
        return vid[k];
      };
      const dune = (k) => {
        const q = (y0 + (k / w | 0)) * N + x0 + k % w;
        return V[q] === 1 && near[q] === 1 && phi[k] > -1 && T[q] - lvl > 0.9;
      };
      for (let j = 0; j < h - 1; j++, yield) for (let i = 0; i < w - 1; i++) {
        const a = j * w + i, b = a + 1, cc = a + w, d = cc + 1;
        if (!(has[a] && has[b] && has[cc] && has[d])) continue;
        if (Math.max(phi[a], phi[b], phi[cc], phi[d]) <= 0) continue;
        if (dune(a) && dune(b) && dune(cc) && dune(d)) continue;
        const va = vert(a), vb = vert(b), vc = vert(cc), vd = vert(d);
        idx.push(va, vc, vb, vb, vc, vd);
      }
      geoB.push({ pos, nor, phi: ph, base, idx, kk, Y, pid: S2.planes.indexOf(p) });
    }
    for (let q = 0; q < NN; ++q & 511 || (yield)) {
      const o = own[q];
      if (!(o > 0)) continue;
      A[q * 4] += Math.max(0, T[q] - A[q * 4]) * o;
      const g = D[q * 4 + 1], ek = phiV[q] + 0.5;
      D[q * 4 + 1] = Math.max(g, Math.min(ek, g + (6 - g) * o));
      if (isNaN(pTop[q]) && D[q * 4 + 1] > 0) surf[q] = A[q * 4];
    }
    let gate = 0;
    {
      const tt = [];
      for (let q = 0; q < NN; ++q & 511 || (yield)) {
        const x = geo.x0 + (q % N + 0.5) * geo.cs, z = geo.z0 + ((q / N | 0) + 0.5) * geo.cs;
        if (V[q] && H[q] <= 0.5 && x > -7.3 && x < -0.6 && z < -16) tt.push(T[q]);
      }
      yield;
      const srt = Float32Array.from(tt).sort();
      gate = 1 - ss(5.6, 7.5, srt[srt.length >> 1] || 0);
    }
    for (let q = 0; q < NN; ++q & 511 || (yield)) {
      if (!V[q] || H[q] > 0.5) continue;
      const x = geo.x0 + (q % N + 0.5) * geo.cs, z = geo.z0 + ((q / N | 0) + 0.5) * geo.cs, w = ss(-8.5, -7.3, x) * (1 - ss(-0.6, 0.8, x)) * (1 - ss(-16, -15, z)) * gate;
      if (!(w > 0) || A[q * 4] <= 3.4) continue;
      A[q * 4] -= (A[q * 4] - 3.4) * w;
      A[q * 4 + 1] = Math.max(1, A[q * 4 + 1]);
      if (isNaN(pTop[q]) && D[q * 4 + 1] > 0) surf[q] = A[q * 4];
    }
    {
      const ref = new Float32Array(N).fill(NaN), tt = [];
      for (let i = 0; i < N; ++i & 3 || (yield)) {
        const x = geo.x0 + (i + 0.5) * geo.cs;
        if (x < -10 || x > 2.5) continue;
        let m = 1e9;
        for (let j = Math.max(0, Math.floor((-11 - geo.z0) / geo.cs)); j < N && geo.z0 + (j + 0.5) * geo.cs < -9; j++) {
          const q = j * N + i;
          if (V[q]) m = Math.min(m, A[q * 4]);
        }
        if (m < 1e9) ref[i] = m;
      }
      for (let q = 0; q < NN; ++q & 511 || (yield)) if (V[q] && H[q] <= 0.5) {
        const x = geo.x0 + (q % N + 0.5) * geo.cs, z = geo.z0 + ((q / N | 0) + 0.5) * geo.cs;
        if (x > -7.3 && x < -0.6 && z < -16) tt.push(T[q]);
      }
      yield;
      const srt = Float32Array.from(tt).sort(), k = ss(5.6, 6.4, srt[srt.length >> 1] || 0);
      if (k > 0) for (let q = 0; q < NN; ++q & 511 || (yield)) {
        if (!V[q]) continue;
        const i = q % N, x = geo.x0 + (i + 0.5) * geo.cs, z = geo.z0 + ((q / N | 0) + 0.5) * geo.cs, w = ss(-10, -8.8, x) * (1 - ss(-0.6, 0.8, x)) * (1 - ss(-15, -14, z)) * k;
        if (!(w > 0)) continue;
        let v = 0, c = 0;
        for (let d = -3; d <= 3; d++) {
          const r = ref[i + d];
          if (r === r) {
            v += r;
            c++;
          }
        }
        if (!c) continue;
        const lim = v / c - 0.3 - 1.4 * Math.max(0, -15.5 - z);
        if (A[q * 4] <= lim) continue;
        A[q * 4] -= (A[q * 4] - lim) * w;
        A[q * 4 + 1] = Math.max(1, A[q * 4 + 1]);
        if (isNaN(pTop[q]) && D[q * 4 + 1] > 0) surf[q] = A[q * 4];
      }
    }
    {
      const tt = [];
      for (let q = 0; q < NN; ++q & 511 || (yield)) if (V[q] && H[q] <= 0.5) tt.push(T[q]);
      yield;
      const srt = Float32Array.from(tt).sort(), k100 = ss(6.5, 7.8, srt[srt.length >> 1] || 0);
      if (k100 > 0) {
        const a0 = new Float32Array(NN);
        for (let q = 0; q < NN; ++q & 511 || (yield)) a0[q] = A[q * 4];
        const buf = new Float32Array(49);
        let n = 0;
        for (let q = 0; q < NN; ++q & 511 || (yield)) {
          const g = D[q * 4 + 1];
          if (!(g > 0 && g < 3.5 && A[q * 4 + 3] > 0.47)) continue;
          if (!(++n & 63)) yield;
          const i = q % N, j = q / N | 0;
          let c = 0;
          for (let y = -3; y <= 3; y++) for (let x = -3; x <= 3; x++) {
            const a = i + x, b = j + y;
            if (a < 0 || b < 0 || a >= N || b >= N) continue;
            const t = b * N + a;
            if (D[t * 4 + 1] > 0 && A[t * 4 + 3] > 0.47) buf[c++] = a0[t];
          }
          const m = buf.subarray(0, c).sort()[c >> 1];
          if (a0[q] > m + 0.5) {
            A[q * 4] -= (a0[q] - m) * k100;
            if (isNaN(pTop[q])) surf[q] = A[q * 4];
          }
        }
      }
    }
    for (let q = 0; q < NN; ++q & 511 || (yield)) if (V[q]) {
      const h = A[q * 4], base = isNaN(pTop[q]) ? Math.min(H[q], h) : Math.max(0, S2.Ho[q]), t = isNaN(pTop[q]) ? h : pTop[q];
      top[q * 4] = t;
      top[q * 4 + 1] = base;
      top[q * 4 + 2] = t - base > 5 * 0.05884 && A[q * 4 + 2] > 0.3 || !isNaN(pTop[q]) ? 1 : 0;
      top[q * 4 + 3] = 1;
    }
    {
      const done = Uint8Array.from(V);
      for (let r = 0; r < 8; r++) {
        const add = [];
        for (let q = 0; q < NN; ++q & 511 || (yield)) {
          if (done[q]) continue;
          const i = q % N, j = q / N | 0;
          let v = 0, e = 0, tt = 0, c = 0;
          for (const [x, y] of SU4) {
            const a = i + x, b = j + y, t = b * N + a;
            if (a < 0 || b < 0 || a >= N || b >= N || !done[t]) continue;
            v += A[t * 4];
            e += A[t * 4 + 2];
            tt += A[t * 4 + 3];
            c++;
          }
          if (c) add.push([q, v / c, e / c, tt / c]);
        }
        for (const [q, v, e, tt] of add) {
          done[q] = 1;
          A[q * 4] = v;
          A[q * 4 + 1] = 1;
          A[q * 4 + 2] = e;
          A[q * 4 + 3] = tt;
        }
      }
    }
    const eye = yield* suEyeG(S2, A, D, pTop, geo);
    return { A, D, top, pTop, surf, geoB, planeInfo, T, eye };
  }
  function* suEyeG(S2, A, D, pTop, geo) {
    const N = S2.N, NN = N * N, { V, H, Ho } = S2, top = new Float32Array(NN * 4), e = new Float32Array(NN), done = new Uint8Array(NN), order = [];
    let fr = [];
    for (let q = 0; q < NN; ++q & 511 || (yield)) {
      const x = geo.x0 + (q % N + 0.5) * geo.cs, z = geo.z0 + ((q / N | 0) + 0.5) * geo.cs, vis = D[q * 4 + 1] > 0 && A[q * 4 + 3] > 0.47;
      if (vis || V[q] && H[q] <= 0.5 && D[q * 4 + 1] > 0) e[q] = A[q * 4];
      else if (-0.9856 * (x + 4.62) + 0.169 * (z - 10.95) > 0.12 && 0.169 * (x + 4.62) + 0.9856 * (z - 10.95) > -0.9) e[q] = 0;
      else continue;
      done[q] = 1;
      fr.push(q);
    }
    while (fr.length) {
      const nx = [];
      let n = 0;
      for (const q of fr) {
        if (!(++n & 511)) yield;
        const i = q % N, j = q / N | 0;
        for (const [x, y] of SU4) {
          const a = i + x, b = j + y, t = b * N + a;
          if (a < 0 || b < 0 || a >= N || b >= N || done[t]) continue;
          done[t] = 1;
          e[t] = e[q];
          nx.push(t);
          order.push(t);
        }
      }
      fr = nx;
      yield;
    }
    for (let it = 0; it < 12; it++) {
      let n = 0;
      for (const q of order) {
        if (!(++n & 1023)) yield;
        const i = q % N, j = q / N | 0;
        let v = 0, c = 0;
        for (const [x, y] of SU4) {
          const a = i + x, b = j + y;
          if (a < 0 || b < 0 || a >= N || b >= N) continue;
          v += e[b * N + a];
          c++;
        }
        e[q] = v / c;
      }
      yield;
    }
    for (let q = 0; q < NN; ++q & 511 || (yield)) {
      const b = !isNaN(pTop[q]);
      top[q * 4] = e[q];
      top[q * 4 + 1] = b ? pTop[q] : -9;
      top[q * 4 + 2] = b ? Math.max(0, Ho[q]) : 0;
      top[q * 4 + 3] = 1;
    }
    return { N, x0: geo.x0, z0: geo.z0, cs: geo.cs, top };
  }
  function suDepth(G2, x, z, y) {
    const N = G2.N, T = G2.top, u = Math.min(N - 1, Math.max(0, (x - G2.x0) / G2.cs - 0.5)), v = Math.min(N - 1, Math.max(0, (z - G2.z0) / G2.cs - 0.5)), i = Math.min(N - 2, Math.floor(u)), j = Math.min(N - 2, Math.floor(v)), f = u - i, g = v - j;
    const at = (c) => {
      const q = (j * N + i) * 4 + c;
      return (T[q] * (1 - f) + T[q + 4] * f) * (1 - g) + (T[q + N * 4] * (1 - f) + T[q + N * 4 + 4] * f) * g;
    };
    return Math.max(at(0) - y, y >= at(2) - 0.05 ? at(1) - y : -99);
  }
  const suSs = (a, b, x) => {
    const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
    return t * t * (3 - 2 * t);
  };
  const suVeil = (G2, o, pn) => {
    const d = suDepth(G2, o[0], o[2], o[1]);
    return Math.max(suSs(-0.05, -0.01, d), suSs(-0.06, 0.06, suDepth(G2, pn[0], pn[2], pn[1])) * suSs(-0.34, -0.26, d));
  };
  const suRun = (g) => {
    let r;
    while (!(r = g.next()).done) ;
    return r.value;
  };
  function suStatic(stat, N, und, P) {
    return suRun(suStaticG(stat, N, und, P));
  }
  function suUpdate(S2, th, cpu, geo) {
    return suRun(suUpdateG(S2, th, cpu, geo));
  }
  const SU_VS = `attribute vec3 aN; attribute float aPhi, aY0; uniform sampler2D tSuF; uniform float uFY, uSuY, uSuG, uSuM, uSuB; uniform vec4 uFA, uFN; varying vec3 vN, vW; varying float vT, vLap, vEd, vH, vHide, vContact, vPhi;
      vec2 suT(ivec2 c){ if (c.x < 0 || c.y < 0 || c.x >= int(uFN.x) || c.y >= int(uFN.y)) return vec2(0.0); return texelFetch(tSuF, c, 0).rg; }
      float suF(vec2 xz){ return suT(ivec2(floor((xz - uFA.xy) / uFA.z))).x; }
      bool suHide(vec3 w){ if (uFA.w <= 0.0) return false; vec3 cp = cameraPosition, d = w - cp; float L = length(d); if (L < 1.0) return false; if (suF(cp.xz) > cp.y - uFY) return false;
        float stop = 1.0 - 0.45 / L; for (int k = 1; k <= 40; k++){ vec3 ps = cp + d * (float(k) / 40.0 * stop); if (ps.y - uFY < uSuY && suT(ivec2(floor((ps.xz - uFA.xy) / uFA.z))).y > 0.5) continue; float r = suF(ps.xz); if (r > 0.3 && (r < 3.3 || r > 5.7) && r > ps.y - uFY + 0.05) return true; } return false; }
      void main(){ vW = vec3(position.x, uFY + mix(aY0, position.y, uSuM) + 0.012, position.z); vN = aN; vT = 3.0; vLap = 0.0; vEd = 1.0; vH = 0.0; vContact = 0.0; vPhi = min(aPhi, 90.0); vHide = suHide(vW) ? 1.0 : 0.0; gl_Position = projectionMatrix * viewMatrix * vec4(vW.x, vW.y - (1.0 - uSuG) * uSuB, vW.z, 1.0); gl_Position.z = max(gl_Position.z, -gl_Position.w * 0.9999); }`;
  const blMeshMat = new THREE.ShaderMaterial({
    uniforms: { tState: { value: null }, uDp: DPU, uSu: { value: 0 }, uSuG: { value: 1 }, uSuM: { value: 1 }, uSuB: { value: 0 }, uSuA: { value: 1 }, tSu0: { value: null }, uSuThin: { value: 0 }, tSu: { value: null }, tSuF: { value: null }, tSuTop: { value: null }, tSuD: { value: null }, uSuY: { value: 4.4 }, uCY: { value: 0 }, uLift: { value: 0 }, tStat: { value: null }, tMask: MASKU, tTh: THU, tPid: { value: null }, uPidOn: { value: 0 }, uN: { value: 256 }, uCs: { value: 1 }, uSO: { value: new THREE.Vector2() }, uLight: U.uLight, uBury: { value: 0 }, tLight: { value: null }, uLumRef: { value: 0.41 }, uRec: RECU, uFY: { value: 0 }, tFurn: { value: null }, tFurnC: { value: null }, tFurn8: { value: null }, tFurn16: { value: null }, uFM: { value: new THREE.Vector4(1, 1, 1, 1) }, uFA: { value: new THREE.Vector4(0, 0, 1, 0) }, uFN: { value: new THREE.Vector4(1, 1, 1, 1) } },
    transparent: true,
    depthWrite: true,
    depthTest: true,
    side: THREE.DoubleSide,
    vertexShader: `uniform sampler2D tState, tStat, tMask, tTh, tPid, tFurn, tFurnC, tFurn8, tFurn16; uniform float uPidOn, uDp, uSu, uSuY, uSuG, uSuM; uniform sampler2D tSu, tSu0, tSuF; uniform vec4 uFA, uFN, uFM; varying float vPhi; uniform float uN, uCs, uFY, uCY, uLift; uniform vec2 uSO; varying vec3 vN, vW; varying float vT, vLap, vEd, vH, vHide, vContact; vec3 fcp, fdir;
      ${COVF}
      ivec2 cl(ivec2 c){ return clamp(c, ivec2(0), ivec2(int(uN) - 1)); }
      /* v65 22.12: біля столу товщина з поля шару під столом (r висота, g заповнення, b тінь, a вага) - обидва меші мають ту саму поверхню */
      vec4 thA(ivec2 c){ c = cl(c); vec4 t = texelFetch(tTh, c, 0); if (uPidOn > 0.5){ vec4 q = texelFetch(tPid, c, 0); vec2 m = mix(t.rg, q.rg, q.a); t.rg = uDp > 0.5 ? max(t.rg, m) : m; } return t; }
      float fH(vec3 p){ ivec2 c = ivec2(floor((p.xz - uFA.xy) / uFA.z)); if (c.x < 0 || c.y < 0 || c.x >= int(uFN.x) || c.y >= int(uFN.y)) return 0.0; return texelFetch(tFurn, c, 0).r; }
      float fHC(sampler2D t, vec3 p, float B, float nx, float nz){ ivec2 c = ivec2(floor((p.xz - uFA.xy) / (uFA.z * B))); if (c.x < 0 || c.y < 0 || c.x >= int(nx) || c.y >= int(nz)) return 0.0; return texelFetch(t, c, 0).r; }
      bool fSus(vec3 pa, vec3 pb, float ha, float hb){ float hm = max(ha, hb); return hm > 0.3 && hm > min(pa.y, pb.y) - uFY; }
      bool fFine(float ta, float tb){ for (int q = 0; q < 6; q++){ vec3 ps = fcp + fdir * (ta + (tb - ta) * (float(q) + 0.5) / 6.0); float r = fH(ps); if (r > 0.3 && r > ps.y - uFY) return true; } return false; }
      bool fS4(float ta, float tb, vec3 pa, vec3 pb, float ha, float hb){ return fSus(pa, pb, ha, hb) && fFine(ta, tb); }
      bool fS8(float ta, float tb, vec3 pa, vec3 pb, float ha, float hb){ if (!fSus(pa, pb, ha, hb)) return false; float tm = 0.5 * (ta + tb); vec3 pm = fcp + fdir * tm; float a = fHC(tFurnC, pa, 4.0, uFN.z, uFN.w), m = fHC(tFurnC, pm, 4.0, uFN.z, uFN.w), b = fHC(tFurnC, pb, 4.0, uFN.z, uFN.w); return fS4(ta, tm, pa, pm, a, m) || fS4(tm, tb, pm, pb, m, b); }
      bool fS16(float ta, float tb, vec3 pa, vec3 pb, float ha, float hb){ if (!fSus(pa, pb, ha, hb)) return false; float tm = 0.5 * (ta + tb); vec3 pm = fcp + fdir * tm; float a = fHC(tFurn8, pa, 8.0, uFM.x, uFM.y), m = fHC(tFurn8, pm, 8.0, uFM.x, uFM.y), b = fHC(tFurn8, pb, 8.0, uFM.x, uFM.y); return fS8(ta, tm, pa, pm, a, m) || fS8(tm, tb, pm, pb, m, b); }
      bool furnHide(vec3 fw){ /* snih44b: 4-рівнева ієрархія max 16/8/4 -> дрібна; офлайн-порт site2_tools/snow_furn_eval5.py: витік 0.55%, хибно 0.17%, ~17 вибірок/фрагм у середньому по камерах */
        if (uFA.w <= 0.0) return false; vec3 cp = cameraPosition, d = fw - cp; float L = length(d); if (L < 1.0) return false; vec3 dir = d / L; float stop = L - 0.1, y0 = cp.y - uFY; fcp = cp; fdir = dir;
        if (fH(cp) > y0) return false; /* камера всередині меблів */
        float t0 = dir.y < -0.0001 ? max((y0 - uFA.w) / (-dir.y), 0.0) : 0.0; float span = stop - t0; if (span <= 0.0) return false;
        float n = min(ceil(span / 1.8), 64.0), dt = span / n; vec3 pa = cp + dir * t0; float ha = fHC(tFurn16, pa, 16.0, uFM.z, uFM.w);
        for (int k = 1; k <= 64; k++){ if (float(k) > n) break; float ta = t0 + dt * float(k - 1), tb = t0 + dt * float(k); vec3 pb = cp + dir * tb; float hb = fHC(tFurn16, pb, 16.0, uFM.z, uFM.w);
          if (fS16(ta, tb, pa, pb, ha, hb)) return true; pa = pb; ha = hb; }
        return false; }
      vec2 suT(ivec2 c){ if (c.x < 0 || c.y < 0 || c.x >= int(uFN.x) || c.y >= int(uFN.y)) return vec2(0.0); return texelFetch(tSuF, c, 0).rg; }
      float suF(vec2 xz){ return suT(ivec2(floor((xz - uFA.xy) / uFA.z))).x; }
      bool suHide(vec3 w){ if (uFA.w <= 0.0) return false; vec3 cp = cameraPosition, d = w - cp; float L = length(d); if (L < 1.0) return false; if (suF(cp.xz) > cp.y - uFY) return false;
        float stop = 1.0 - 0.45 / L; for (int k = 1; k <= 40; k++){ vec3 ps = cp + d * (float(k) / 40.0 * stop); if (ps.y - uFY < uSuY && suT(ivec2(floor((ps.xz - uFA.xy) / uFA.z))).y > 0.5) continue; float r = suF(ps.xz); if (r > 0.3 && (r < 3.3 || r > 5.7) && r > ps.y - uFY + 0.05) return true; } return false; }
      float sAt(ivec2 c){ c = cl(c); return texelFetch(tStat, c, 0).g > 0.5 ? texelFetch(tState, c, 0).r : 0.0; }
      float hAt(ivec2 c){ return texelFetch(tStat, cl(c), 0).r; }
      float ok1(ivec2 c, float H0){ c = cl(c); return (texelFetch(tStat, c, 0).g > 0.5 && abs(texelFetch(tStat, c, 0).r - H0) < 0.8) ? texelFetch(tState, c, 0).r : -1.0; }
      float tAt(ivec2 c, float H0, float T0){ c = cl(c); return (texelFetch(tStat, c, 0).g > 0.5 && abs(texelFetch(tStat, c, 0).r - H0) < 0.8) ? texelFetch(tStat, c, 0).r + texelFetch(tState, c, 0).r : T0; }
      float suY(ivec2 c){ c = cl(c); vec4 s = texelFetch(tSu, c, 0); return mix(texelFetch(tSu0, c, 0).r, s.r, uSuM); }
      void main(){ vPhi = 100.0; ivec2 c = ivec2(floor((position.xz - uSO) / uCs)); float H0 = hAt(c), s0 = sAt(c); float T0 = H0 + s0;
        float acc = 0.0, w = 0.0; for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++){ float v = ok1(c + ivec2(i, j), H0); float wt = (i == 0 ? 2.0 : 1.0) * (j == 0 ? 2.0 : 1.0); if (v >= 0.0){ acc += v * wt; w += wt; } }
        float sm = w > 0.0 ? acc / w : s0;
        float tl = tAt(c + ivec2(-2, 0), H0, T0), tr = tAt(c + ivec2(2, 0), H0, T0), td = tAt(c + ivec2(0, -2), H0, T0), tu = tAt(c + ivec2(0, 2), H0, T0);
        vN = normalize(vec3(-1.8 * (tr - tl) / (4.0 * uCs), 1.0, -1.8 * (tu - td) / (4.0 * uCs)));
        float vJ = 0.0; { float a0 = H0 + thA(c).r; for (int k = 0; k < 4; k++){ ivec2 n = c + (k == 0 ? ivec2(1, 0) : k == 1 ? ivec2(-1, 0) : k == 2 ? ivec2(0, 1) : ivec2(0, -1)); if (texelFetch(tStat, cl(n), 0).g > 0.5) vJ = max(vJ, abs(hAt(n) + thA(n).r - a0)); } } /* snih4: стрибок висоти до сусідів; уривки сітки над кромками меблів і стін не малюємо */
        float la = 0.0, lw = 0.0; for (int k = 0; k < 4; k++){ ivec2 o = (k == 0 ? ivec2(3, 0) : k == 1 ? ivec2(-3, 0) : k == 2 ? ivec2(0, 3) : ivec2(0, -3)); float v = ok1(c + o, H0); if (v >= 0.0){ la += v; lw += 1.0; } }
        vLap = lw > 0.0 ? la / lw - sm : 0.0; float ed = smoothstep(0.0, 1.0, texelFetch(tStat, cl(c), 0).b) * ${PAINT ? "texelFetch(tMask, cl(c), 0).r * " : ""}${PAINT ? "smoothstep(0.30, 0.65, covAt(c, H0, " + (6 * CMU).toFixed(4) + ", 1))" : "1.0"} * smoothstep(0.30, 0.65, covAt(c, H0, ${(0.1 * CMU).toFixed(4)}, 1)) * (s0 > ${(0.5 * CMU).toFixed(4)} ? 1.0 : smoothstep(0.0, 0.30, covAt(c, H0, ${(0.5 * CMU).toFixed(4)}, 3))); sm *= ed; /* snih34: пил лише поруч (<=4 клітинок) з основним шаром */ vEd = ed; vT = sm; vH = H0; ${PAINT ? "{ vec4 tv = thA(c); sm = tv.r; vEd = tv.g; vT = sm; float t_l = thA(c + ivec2(-2, 0)).r, t_r = thA(c + ivec2(2, 0)).r, t_d = thA(c + ivec2(0, -2)).r, t_u = thA(c + ivec2(0, 2)).r; vN = normalize(vec3(-1.8 * (t_r - t_l) / (4.0 * uCs), 1.0, -1.8 * (t_u - t_d) / (4.0 * uCs))); }" : ""} /* kortr 21.12: у коридорі/прорізі (x<-3) товщина не вище шару коридору (0.32): ізольовані клітинки з пилом/накопиченням давали «вітрила» над підлогою; ?kor_cap=0 вимикає */ if (${qs.get("kor_fix") === "0" ? "position.x < -0.5" : "dot(position.xz - vec2(-4.62, 10.95), vec2(-0.9856, 0.169)) > 0.12"} && ${qs.get("kor_fix") === "0" ? "position.z > 10.2 && position.z < 17.0" : "dot(position.xz - vec2(-4.62, 10.95), vec2(0.169, 0.9856)) > -0.9"} && ${qs.get("kor_cap") !== "0" ? "true" : "false"}){ float kcp = ${qs.get("kor_fix") === "0" ? "0.32" : "0.9 + 1.6 * (1.0 - smoothstep(0.12, 1.8, dot(position.xz - vec2(-4.62, 10.95), vec2(-0.9856, 0.169))))"}; sm = min(sm, kcp); vT = min(vT, kcp); } /* kor_fix 21.12 (R2): кеп 0.32 (<порога альфи 7 см) з x<-0.5 прибирав сніг на порозі й 0.7 м кімнати; тепер лише за площиною дверей (sd>0.12, як korCell — сам коридор, поріг/проріз не чіпаємо) і 0.9 (~15 см, видно, без «вітрил»); ?kor_fix=0 — як було */ /* snih33: край гладко до 0 за 2-3 клітинки */ /* snih21: товщина 0 на шві (межа/стрибок H), висота = власна H клітинки */ if (uSu > 0.5){ vec4 su = texelFetch(tSu, cl(c), 0); vH = 0.0; sm = mix(texelFetch(tSu0, cl(c), 0).r, su.r, uSuM) - H0; vT = su.a; vEd = su.b; if (su.g > 0.5) vLap = 0.0; float yl = suY(c + ivec2(-2, 0)), yr = suY(c + ivec2(2, 0)), yd = suY(c + ivec2(0, -2)), yu = suY(c + ivec2(0, 2)); if (abs(H0) < 0.3 || su.g > 0.5) vN = normalize(vec3(-1.8 * (yr - yl) / (4.0 * uCs), 1.0, -1.8 * (yu - yd) / (4.0 * uCs))); } vec2 lq = position.xz - vec2(-4.62, 10.95); float lsd = dot(lq, vec2(-0.9856, 0.169)), lu = dot(lq, vec2(0.169, 0.9856)); float lift = uLift * smoothstep(0.0, 0.1, lsd) * (1.0 - smoothstep(0.9, 1.6, lsd)) * smoothstep(0.0, 0.2, lu) * (1.0 - smoothstep(4.9, 5.2, lu)); vW = vec3(position.x, position.y + sm + 0.012 + lift - uCY * (1.0 - smoothstep(-5.0, -3.8, position.x))${qs.get("kor_fix") === "0" ? "" : " * step(-0.9, lu) * smoothstep(0.0, 0.4, lsd)"}, position.z); gl_Position = projectionMatrix * viewMatrix * vec4(vW.x, uSu > 0.5 ? uFY + (vW.y - uFY) * uSuG : vW.y, vW.z, 1.0); ${PID4 ? "gl_Position.z = max(gl_Position.z, -gl_Position.w * 0.9999);" : ""} /* snih4: ближня площина (25 см) не ріже сніг під самим оком */ vec3 fwp = vec3(position.x, position.y + sm + 0.012, position.z); if (uSu > 0.5) vHide = suHide(fwp) ? 1.0 : 0.0; else vHide = furnHide(fwp) ? 1.0 : 0.0; if (${PID4 ? "uSu < 0.5 && uDp > 0.5 && vJ > 0.5" : "false"}) vHide = 40.0; /* snih44c: марш у вершині (65k вершин замість ~1М фрагментів) */ { float cn = 0.0; cn += fH(fwp) > 0.3 ? 1.0 : 0.0; cn += fH(fwp + vec3(0.3, 0.0, 0.0)) > 0.3 ? 1.0 : 0.0; cn += fH(fwp - vec3(0.3, 0.0, 0.0)) > 0.3 ? 1.0 : 0.0; cn += fH(fwp + vec3(0.0, 0.0, 0.3)) > 0.3 ? 1.0 : 0.0; cn += fH(fwp - vec3(0.0, 0.0, 0.3)) > 0.3 ? 1.0 : 0.0; vContact = cn * 0.2; } if (uSu > 0.5 && texelFetch(tSu, cl(c), 0).g > 0.5) vContact = texelFetch(tSu, cl(c), 0).g > 1.5 ? smoothstep(3.2, uSuY, texelFetch(tSu, cl(c), 0).r) - 1.0 : 0.0; /* snih8; snih10: тінь столу сходить нанівець, коли сніг доростає до стільниці */ if (uPidOn > 0.5){ vec4 q = texelFetch(tPid, cl(c), 0); vLap = mix(vLap, 0.35 * q.b, q.a); vContact = mix(vContact, -1.0, q.a); } /* v65: від'ємне = рівне світло біля столу без плям */ }`,
    fragmentShader: `uniform float uLight, uBury, uLumRef, uFY, uDp, uSu, uSuY, uSuG, uSuThin, uSuA; uniform sampler2D tLight, tStat, tSuF, tSuD; uniform vec4 uFA, uFN; varying float vPhi; uniform vec3 uRec; uniform vec2 uSO; uniform float uN, uCs; varying vec3 vN, vW; varying float vT, vLap, vEd, vH, vHide, vContact;
      float h21(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y); }
      vec2 suT(ivec2 c){ if (c.x < 0 || c.y < 0 || c.x >= int(uFN.x) || c.y >= int(uFN.y)) return vec2(0.0); return texelFetch(tSuF, c, 0).rg; }
      float suF(vec2 xz){ vec2 g = (xz - uFA.xy) / uFA.z - 0.5; ivec2 c = ivec2(floor(g)); vec2 f = fract(g); return mix(mix(suT(c), suT(c + ivec2(1, 0)), f.x), mix(suT(c + ivec2(0, 1)), suT(c + ivec2(1, 1)), f.x), f.y).x; }
      bool suHide(vec3 w){ if (uFA.w <= 0.0) return false; vec3 cp = cameraPosition, d = w - cp; float L = length(d); if (L < 1.0) return false; if (suF(cp.xz) > cp.y - uFY) return false;
        float stop = 1.0 - 0.45 / L; for (int k = 1; k <= 40; k++){ vec3 ps = cp + d * (float(k) / 40.0 * stop); if (ps.y - uFY < uSuY && suT(ivec2(floor((ps.xz - uFA.xy) / uFA.z))).y > 0.5) continue; float r = suF(ps.xz); if (r > 0.3 && (r < 3.3 || r > 5.7) && r > ps.y - uFY + 0.05) return true; } return false; }
      vec2 suDt(ivec2 c){ return texelFetch(tSuD, clamp(c, ivec2(0), ivec2(int(uN) - 1)), 0).rg; }
      vec2 suD(vec2 xz){ vec2 g = (xz - uSO) / uCs - 0.5; ivec2 c = ivec2(floor(g)); vec2 f = fract(g); return mix(mix(suDt(c), suDt(c + ivec2(1, 0)), f.x), mix(suDt(c + ivec2(0, 1)), suDt(c + ivec2(1, 1)), f.x), f.y); }
      void main(){ if (!gl_FrontFacing) discard; if (uSu > 0.5){ float yt = uFY + uSuY; if (cameraPosition.y > yt && vW.y < yt - 0.8 && suD(mix(cameraPosition, vW, (yt - cameraPosition.y) / (vW.y - cameraPosition.y)).xz).x > 0.0) discard; if (vPhi > 99.0 && suD(vW.xz).y <= 0.0) discard; } if (uSu > 0.5 && vHide > 0.01 && vHide < 0.99){ if (suHide(vW)) discard; } else if (vHide > 0.5) discard; /* snih27: камера під шаром - без «нутра» */ float cm = ${CMU.toFixed(4)}; vec3 gn = normalize(cross(dFdx(vW), dFdy(vW))); if (uSu < 0.5 && abs(gn.y) < ${PID4 ? "(uDp > 0.5 ? 0.38 : 0.15)" : PAINT ? "0.15" : "0.5"}) discard; /* крутий перепад між клітинками (меблі) - без завіс і бурульок */
        ${PAINT ? "if (vH > 0.3 && (uDp < 0.5 || vT < 0.7)) discard;" : ""} float a = ${PAINT ? "mix(smoothstep(7.0 * cm, 9.0 * cm, vT + (vn(vW.xz * 0.5) - 0.5) * 1.0 * cm), smoothstep(1.5 * cm, 2.5 * cm, vT), uSuThin)" : "smoothstep(0.05 * cm, 0.7 * cm, vT)"} * (uSu > 0.5 ? 1.0 : 0.98) * mix(uSu > 0.5 ? smoothstep(0.05, 0.2, length(vW - cameraPosition)) : smoothstep(0.35, 1.4, length(vW - cameraPosition)), 1.0, uBury) * smoothstep(0.25, 0.4, vEd) * (uSu > 0.5 ? smoothstep(0.0, 0.35, vPhi) : 1.0); if (a < 0.3) discard; /* snih44d: майже прозорі фрагменти не пишуть глибину */
        vec3 n = normalize(vN + 0.16 * vec3(vn(vW.xz * 9.0) - 0.5, 0.0, vn(vW.zx * 9.0 + 7.3) - 0.5)); vec3 L = normalize(vec3(0.55, 0.80, 0.12)); vec3 V = normalize(cameraPosition - vW);
        float nl = clamp(dot(n, L), 0.0, 1.0); float ao = 1.0 - 0.45 * smoothstep(0.0, 0.35, vLap);
        vec3 hem = mix(vec3(0.58, 0.67, 0.84), vec3(0.97, 0.98, 1.0), n.y * 0.5 + 0.5);
        vec3 col = 0.90 * (hem * 0.52 + vec3(1.0, 0.97, 0.92) * nl * 0.50) * ao; { vec2 lu = (vW.xz - uSO) / (uCs * uN); vec3 Lc = uSu > 0.5 ? vec3(uLumRef * 1.22) : texture2D(tLight, lu).rgb; float ll = max(dot(Lc, vec3(0.2126, 0.7152, 0.0722)), 0.02); col *= mix(clamp(ll / uLumRef, mix(0.93, 0.6, max(vContact, 0.0)), 1.15), 1.0, max(-vContact, 0.0)) * uRec * 0.9; { float nk = 1.0 - smoothstep(0.50, 0.92, dot(vec3(uRec), vec3(0.2126, 0.7152, 0.0722))); /* k32f snih2: яскравість = recolor сплата, без подвійного приглушення */ /* 20.12 snigdveri: нейтральна яскравість замість синього тону (збігається зі сплат-фарбою) */ } /* snih45: увечері й уночі холодний відбитий тон, не бетон */ /* snih44c: тінь лише контактна (<=0.4 од. від меблів) */ /* snih39: лише яскравість */ } /* snih38: колір = альбедо x локальне освітлення зі сплатів x recolor */ col = min(col, vec3(0.92));
        vec2 gp = floor(vW.xz * 55.0); float sp = step(0.988, h21(gp)) * pow(max(dot(n, normalize(L + V)), 0.0), 6.0); col += vec3(0.07) * sp * (0.6 + 0.4 * sin(h21(gp + 3.0) * 40.0 + cameraPosition.x * 3.0));
        if (${PID4 ? "false" : "cameraPosition.y < vW.y - 0.02"}){ float dd = length(vW - cameraPosition); col = vec3(0.70, 0.84, 1.0) * (0.75 + 0.25 * vn(vW.xz * 5.0)) * exp(-dd / 14.0); } /* знизу: світла «стеля» */ a *= uSuA;
        gl_FragColor = vec4(col, a); }`
  });
  const blOccMat = new THREE.ShaderMaterial({
    uniforms: { tState: blMeshMat.uniforms.tState, tStat: blMeshMat.uniforms.tStat, uSu: blMeshMat.uniforms.uSu, uSuY: blMeshMat.uniforms.uSuY, uFY: blMeshMat.uniforms.uFY, tSuD: blMeshMat.uniforms.tSuD, uN: blMeshMat.uniforms.uN, uCs: blMeshMat.uniforms.uCs, uSO: blMeshMat.uniforms.uSO, tMask: MASKU, tTh: THU },
    colorWrite: false,
    depthWrite: true,
    transparent: true,
    side: THREE.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: 6,
    polygonOffsetUnits: 12,
    /* snih21: окклюдер пише глибину лише там, де є видимий сніг (шов і тонке - discard), інакше темні зубці на підлозі */
    vertexShader: `uniform sampler2D tState, tStat, tMask, tTh; uniform float uN, uCs; uniform vec2 uSO; uniform float uSu, uSuY, uFY; uniform sampler2D tSuD; varying float vK, vS; varying vec3 vOw;
      ${COVF}
      void main(){ ivec2 c = clamp(ivec2(floor((position.xz - uSO) / uCs)), ivec2(0), ivec2(int(uN) - 1)); vK = ${PAINT ? "texelFetch(tMask, c, 0).r * (texelFetch(tStat, c, 0).r > 0.3 ? 0.0 : 1.0) * smoothstep(0.30, 0.65, covAt(c, texelFetch(tStat, c, 0).r, " + (6 * CMU).toFixed(4) + ", 1)) *" : ""} texelFetch(tStat, c, 0).b * smoothstep(0.30, 0.65, covAt(c, texelFetch(tStat, c, 0).r, ${(0.1 * CMU).toFixed(4)}, 1)) * (texelFetch(tState, c, 0).r > ${(0.5 * CMU).toFixed(4)} ? 1.0 : smoothstep(0.0, 0.30, covAt(c, texelFetch(tStat, c, 0).r, ${(0.5 * CMU).toFixed(4)}, 3))); vS = texelFetch(tState, c, 0).r * vK; ${PAINT ? "{ vec4 tv = texelFetch(tTh, c, 0); vK = tv.g; vS = tv.r; }" : ""} vOw = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `uniform float uSu, uSuY, uFY, uN, uCs; uniform vec2 uSO; uniform sampler2D tSuD; varying float vK, vS; varying vec3 vOw; void main(){ if (uSu > 0.5 && vOw.y < uFY + uSuY + 0.3){ ivec2 c = clamp(ivec2(floor((vOw.xz - uSO) / uCs)), ivec2(0), ivec2(int(uN) - 1)); if (texelFetch(tSuD, c, 0).r > -7.0) discard; } if (!gl_FrontFacing || vK < 0.42 || vS < ${((PAINT ? 10 : 0.06) * CMU).toFixed(4)}) discard; gl_FragColor = vec4(0.0); }`
  });
  const KOR = { A: [-5.09, 10.54], B: [-3.01, 16.52], C: [-16.07, 21.07], KY: -9.2, Z0: 11.95, Z1: 15.75, XJ: -3.6 };
  const KOROLD = qs.get("korold") === "1", KORX = +(qs.get("kor_x") || -15.5);
  let FLQ = null;
  fetch("ny/okluder_scene.json?v=" + Date.now()).then((r) => r.ok ? r.json() : null).then((J) => {
    const f = J && Array.isArray(J.objects) ? J.objects.find((o) => o.role === "floor") : null;
    if (!f) return;
    const P = f.pos, T = [];
    for (let t = 0; t < f.idx.length; t += 3) {
      const q = [];
      for (let k = 0; k < 3; k++) {
        const i = f.idx[t + k] * 3;
        q.push([P[i], P[i + 2]]);
      }
      T.push(q);
    }
    FLQ = { T, y: P[1] };
  }).catch(() => {
  });
  const inFL = (x, z) => {
    if (!FLQ) return false;
    for (const q of FLQ.T) {
      const d1 = (x - q[1][0]) * (q[0][1] - q[1][1]) - (q[0][0] - q[1][0]) * (z - q[1][1]), d2 = (x - q[2][0]) * (q[1][1] - q[2][1]) - (q[1][0] - q[2][0]) * (z - q[2][1]), d3 = (x - q[0][0]) * (q[2][1] - q[0][1]) - (q[2][0] - q[0][0]) * (z - q[0][1]);
      if (!((d1 < 0 || d2 < 0 || d3 < 0) && (d1 > 0 || d2 > 0 || d3 > 0))) return true;
    }
    return false;
  };
  const korCell = (x, z) => {
    const qx = x + 4.62, qz = z - 10.95, u = qx * 0.169 + qz * 0.9856, sd = qx * -0.9856 + qz * 0.169;
    if (x < KORX) return 0;
    if (sd > -0.35 && sd < 0.12) return u > 0.22 && u < 5.1 ? 1 : 0;
    if (sd < 0.12) return 0;
    if (inFL(x, z)) return 1;
    const B = KOR.B, C = KOR.C, A = KOR.A, L = Math.hypot(C[0] - B[0], C[1] - B[1]), W = Math.hypot(A[0] - B[0], A[1] - B[1]), dx = (C[0] - B[0]) / L, dz = (C[1] - B[1]) / L, wx = (A[0] - B[0]) / W, wz = (A[1] - B[1]) / W, ac = (x - B[0]) * wx + (z - B[1]) * wz, al = (x - B[0]) * dx + (z - B[1]) * dz;
    return ac > 0.1 && ac < W - 0.1 && al < L ? 1 : 0;
  };
  const KORHEAD = `uniform sampler2D tF; uniform vec4 uFO; uniform vec2 uFS; uniform float uFY, uKY, uGr;
    float kh(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float kvn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(kh(i), kh(i + vec2(1, 0)), f.x), mix(kh(i + vec2(0, 1)), kh(i + vec2(1, 1)), f.x), f.y); }
    float fet(ivec2 c){ return texelFetch(tF, clamp(c, ivec2(0), ivec2(uFS) - 1), 0).r; }
    float fe(vec2 p){ vec2 q = (p - uFO.xy) / uFO.z - 0.5, f = fract(q); ivec2 c = ivec2(floor(q)); return mix(mix(fet(c), fet(c + ivec2(1, 0)), f.x), mix(fet(c + ivec2(0, 1)), fet(c + ivec2(1, 1)), f.x), f.y); }
    vec2 kus(vec2 p){ vec2 q = p - vec2(-4.62, 10.95); return vec2(dot(q, vec2(0.169, 0.9856)), dot(q, vec2(-0.9856, 0.169))); } /* snih45: площина прорізу за кадрами 19.12: завіса (-4.62,10.95) -> одвірок (-3.72,16.2); u уздовж, s углиб коридору */
    float kin(vec2 p, vec4 kb, vec4 kw){ vec2 u = kus(p); float ds = min(min(u.x - 0.3 * min(u.y, 0.0), 5.33 - u.x), -0.5 - p.x); float ac = dot(p - kb.xy, kw.xy), dr = min(min(ac, kw.w - ac), kw.z - dot(p - kb.xy, kb.zw)); return u.y < 0.12 ? ds : dr; }
    float ktop(vec2 p, vec4 kb, vec4 kw){ float eF = mix(0.0, uKY - uFY, (1.0 - smoothstep(-6.4, -4.4, p.x))); /* 20.12 snigdveri: рівна площина підлоги (прихований блокінг), не шум fe() зі сплату */ /* snih45 (19.12): висота = шар кімнати, без «язика» й сходинки */
      float th = mix(0.74, 0.80, 1.0 - smoothstep(-9.0, -3.5, p.x)) * (1.0 + (kvn(p * 0.55) - 0.5) * 0.22 + (kvn(p * 1.7) - 0.5) * 0.07) * uGr; th -= 1.0 * smoothstep(-2.0, -0.5, p.x) * uGr; th *= smoothstep(0.0, 3.0, kus(p).y); /* snigdveri2: пологий старт від нуля на площині дверей (було 1.2 - стінка-«плита») */ th *= smoothstep(0.0, 0.6, kin(p, kb, kw)); /* 20.12: схил біля стін/косяків замість урізаної плити */ /* snih47: шар коридору плавно з нуля від площини порога, без «обрізаної плити» */ return uFY + eF + max(th, 0.0); }`;
  function korInit() {
    if (BL.kor) return;
    const A = KOR.A, B = KOR.B, C = KOR.C, L = Math.hypot(C[0] - B[0], C[1] - B[1]), W = Math.hypot(A[0] - B[0], A[1] - B[1]), d = [(C[0] - B[0]) / L, (C[1] - B[1]) / L], w = [(A[0] - B[0]) / W, (A[1] - B[1]) / W];
    const kb = new THREE.Vector4(B[0], B[1], d[0], d[1]), kw = new THREE.Vector4(w[0], w[1], L, W);
    BL.korG = { B, d, w, L, W };
    const fx0 = -7, fz0 = 9.5, fc = BLK ? BLK.cell : 0.119, fnx = Math.ceil(8.5 / fc), fnz = Math.ceil(9 / fc), raw = new Float32Array(fnx * fnz).fill(NaN);
    if (BLK && BLK.h) {
      for (let j = 0; j < fnz; j++) for (let i = 0; i < fnx; i++) {
        const ii = Math.floor((fx0 + (i + 0.5) * fc - BLK.x0) / BLK.cell), jj = Math.floor((fz0 + (j + 0.5) * fc - BLK.z0) / BLK.cell);
        if (ii < 0 || jj < 0 || ii >= BLK.nx || jj >= BLK.nz) continue;
        const e = BLK.h[jj * BLK.nx + ii];
        if (e > -9e3 && e < 0.6) raw[j * fnx + i] = Math.max(-0.4, Math.min(0.35, e));
      }
    }
    const med = new Float32Array(fnx * fnz).fill(NaN);
    for (let j = 1; j < fnz - 1; j++) for (let i = 1; i < fnx - 1; i++) {
      const a = [];
      for (let b = -1; b <= 1; b++) for (let c = -1; c <= 1; c++) {
        const v = raw[(j + b) * fnx + i + c];
        if (v === v) a.push(v);
      }
      if (a.length >= 4) {
        a.sort((x, y) => x - y);
        med[j * fnx + i] = a[a.length >> 1];
      }
    }
    for (let it = 0; it < 40; it++) {
      let any = false;
      const nx2 = med.slice();
      for (let j = 0; j < fnz; j++) for (let i = 0; i < fnx; i++) {
        if (med[j * fnx + i] === med[j * fnx + i]) continue;
        let sm = 0, n = 0;
        for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const ii = i + a, jj = j + b;
          if (ii < 0 || jj < 0 || ii >= fnx || jj >= fnz) continue;
          const v = med[jj * fnx + ii];
          if (v === v) {
            sm += v;
            n++;
          }
        }
        if (n) {
          nx2[j * fnx + i] = sm / n;
        } else any = true;
      }
      med.set(nx2);
      if (!any) break;
    }
    {
      const bl = (src, r) => {
        const t = new Float32Array(fnx * fnz), o = new Float32Array(fnx * fnz);
        for (let j = 0; j < fnz; j++) for (let i = 0; i < fnx; i++) {
          let sm = 0, n = 0;
          for (let k = -r; k <= r; k++) {
            const ii = Math.min(fnx - 1, Math.max(0, i + k));
            const v = src[j * fnx + ii];
            if (v === v) {
              sm += v;
              n++;
            }
          }
          t[j * fnx + i] = n ? sm / n : -0.1;
        }
        for (let j = 0; j < fnz; j++) for (let i = 0; i < fnx; i++) {
          let sm = 0, n = 0;
          for (let k = -r; k <= r; k++) {
            const jj = Math.min(fnz - 1, Math.max(0, j + k));
            sm += t[jj * fnx + i];
            n++;
          }
          o[j * fnx + i] = sm / n;
        }
        return o;
      };
      let cur = med;
      for (let k = 0; k < 3; k++) cur = bl(cur, 3);
      med.set(cur);
    }
    const fd = new Float32Array(fnx * fnz * 4);
    for (let q = 0; q < fnx * fnz; q++) fd[q * 4] = med[q] === med[q] ? med[q] : -0.1;
    const tF = new THREE.DataTexture(fd, fnx, fnz, THREE.RGBAFormat, THREE.FloatType);
    tF.minFilter = tF.magFilter = THREE.NearestFilter;
    tF.generateMipmaps = false;
    tF.flipY = false;
    tF.needsUpdate = true;
    const NX = 240, NZ = 160, x0 = -0.5, x1 = -18.9, z0 = 10.3, z1 = 21.2, pos = new Float32Array((NX + 1) * (NZ + 1) * 3), idx = [];
    for (let j = 0; j <= NZ; j++) for (let i = 0; i <= NX; i++) {
      const o = (j * (NX + 1) + i) * 3;
      pos[o] = x0 + (x1 - x0) * i / NX;
      pos[o + 1] = KOR.KY;
      pos[o + 2] = z0 + (z1 - z0) * j / NZ;
    }
    for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) {
      const a = j * (NX + 1) + i, b = a + 1, c = a + NX + 1, e = c + 1;
      idx.push(a, b, c, b, e, c);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    g.setIndex(idx);
    const mu = blMeshMat.uniforms, U2 = { tF: { value: tF }, uFO: { value: new THREE.Vector4(fx0, fz0, fc, 0) }, uFS: { value: new THREE.Vector2(fnx, fnz) }, uFY: mu.uFY, uKY: { value: KOR.KY }, uGr: { value: 0 }, uKB: { value: kb }, uKW: { value: kw }, uNt: { value: 1 }, uLight: mu.uLight, uBury: mu.uBury, tLight: mu.tLight, tStat: mu.tStat, uLumRef: mu.uLumRef, uRec: mu.uRec, uSO: mu.uSO, uN: mu.uN, uCs: mu.uCs };
    const vs = `${KORHEAD} uniform vec4 uKB, uKW; uniform float uNt; varying vec3 vN, vW; varying float vT, vLap, vEd, vH, vHide, vContact, vDk;
      void main(){ vec2 p = position.xz; float e = 0.12, tc = ktop(p, uKB, uKW), tx = ktop(p + vec2(e, 0.0), uKB, uKW) - ktop(p - vec2(e, 0.0), uKB, uKW), tz = ktop(p + vec2(0.0, e), uKB, uKW) - ktop(p - vec2(0.0, e), uKB, uKW);
        float lp = (ktop(p + vec2(0.3, 0.0), uKB, uKW) + ktop(p - vec2(0.3, 0.0), uKB, uKW) + ktop(p + vec2(0.0, 0.3), uKB, uKW) + ktop(p - vec2(0.0, 0.3), uKB, uKW)) * 0.25 - tc;
        vN = normalize(vec3(-tx / (2.0 * e), 1.0, -tz / (2.0 * e))); vLap = lp; vT = 1.0 * smoothstep(-0.03, 0.12, kin(p, uKB, uKW)) * step(0.05, uGr) * smoothstep(0.02, 0.45, kus(p).y); /* snigdveri2 20.12: шар коридору починається від площини дверей, у кімнаті (x -3.6..-0.5) окремої плити нема - там лише сніг кімнати */ /* 20.12: спроба ховати тонкий шар (smoothstep по товщині) відкотила: лишає голу смугу підлоги перед порогом */ vEd = 1.0; vH = 0.0; vHide = 0.0; vContact = 0.0; vW = vec3(p.x, tc + 0.02, p.y);
        float dm = max((-3.0 - p.x) / ${WPM.toFixed(3)}, 0.0); float dk = exp(-1.6 * dm) * (1.0 - smoothstep(1.2, 2.0, dm)) * uNt; vDk = mix(1.0, dk, (1.0 - smoothstep(-6.5, -4.2, p.x))); /* темрява коридору як у koridor.js, на стику = кімната */
        gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.0); }`;
    let fs = blMeshMat.fragmentShader;
    const KDOOR = "bool kDoor(vec3 w, vec3 c){ vec2 a = w.xz - vec2(-4.62, 10.95), b = c.xz - vec2(-4.62, 10.95), n = vec2(-0.9856, 0.169); float sw = dot(a, n), sc = dot(b, n); " + (qs.get("s3fix") === "0" ? "if (sw < 0.0 || sc > 0.0) return true; " : "if (sw < 0.0) return true; if (sc > 0.0) return dot(b, vec2(0.169, 0.9856)) > -3.0 || dot(a, vec2(0.169, 0.9856)) < -3.0; ") + "float k = sc / (sc - sw), u = dot(mix(b, a, k), vec2(0.169, 0.9856)); return u > 0.0 && u < 5.02 && mix(c.y, w.y, k) < 3.0; } ";
    fs = fs.replace("varying float vT, vLap, vEd, vH, vHide, vContact;", "varying float vT, vLap, vEd, vH, vHide, vContact, vDk; " + KDOOR).replace("gl_FragColor = vec4(col, a); }", "if (!kDoor(vW, cameraPosition)) discard; gl_FragColor = vec4(col * vDk, a); }");
    if (fs.indexOf("vDk;") < 0 || fs.indexOf("col * vDk") < 0) throw new Error("kor fs patch");
    const m = new THREE.ShaderMaterial({ uniforms: U2, vertexShader: vs, fragmentShader: fs, transparent: true, depthWrite: true, depthTest: true, side: THREE.DoubleSide });
    if (!KOROLD) {
      let rf = blMeshMat.fragmentShader;
      if (rf.indexOf("uNt") < 0) {
        rf = rf.replace("varying float vT, vLap, vEd, vH, vHide, vContact;", "varying float vT, vLap, vEd, vH, vHide, vContact; uniform float uNt; " + KDOOR).replace("gl_FragColor = vec4(col, a); }", "vec2 kq = vW.xz - vec2(-4.62, 10.95); float kU = dot(kq, vec2(0.169, 0.9856)), kS = dot(kq, vec2(-0.9856, 0.169)); if (vW.x < -3.0" + (qs.get("kor_fix") === "0" ? "" : " && kU > -0.9") + "){ if (!kDoor(vW, cameraPosition)) discard; float dm = max((-3.0 - vW.x) / " + WPM.toFixed(3) + ", 0.0); float dk = exp(-1.6 * dm) * (1.0 - smoothstep(1.2, 2.0, dm)) * uNt; col *= mix(1.0, dk, (1.0 - smoothstep(-6.5, -4.2, vW.x))" + (qs.get("kor_fix") === "0" ? "" : " * smoothstep(0.0, 0.3, kS)") + "); } gl_FragColor = vec4(col, a); }");
        if (rf.indexOf("kDoor(vW") < 0) throw new Error("room fs patch");
        blMeshMat.uniforms.uNt = { value: 1 };
        blMeshMat.fragmentShader = rf;
        blMeshMat.needsUpdate = true;
      }
    }
    BL.kor = new THREE.Mesh(g, m);
    BL.kor.frustumCulled = false;
    BL.kor.renderOrder = 1401;
    BL.kor.visible = false;
    BL.kor.name = "nyKoridorSnih";
    scene.add(BL.kor);
    BL.korU = U2;
    const NF = 4e3, fp = new Float32Array(NF * 3), ar = new Float32Array(NF * 3);
    for (let k = 0; k < NF; k++) {
      fp[k * 3] = 0;
      ar[k * 3] = 0.04 + 0.96 * Math.random();
      ar[k * 3 + 1] = Math.random();
      ar[k * 3 + 2] = Math.random();
    }
    const fg = new THREE.BufferGeometry();
    fg.setAttribute("position", new THREE.BufferAttribute(fp, 3));
    fg.setAttribute("aR", new THREE.BufferAttribute(ar, 3));
    const FU = { uRec: U.uRec, uLight: mu.uLight, uTm: { value: 0 }, uScale: { value: 700 }, uKB: { value: kb }, uKW: { value: kw }, uNt: { value: 1 }, uKY: { value: KOR.KY } };
    const fm = new THREE.ShaderMaterial({
      uniforms: FU,
      transparent: true,
      depthWrite: false,
      depthTest: true,
      vertexShader: `uniform float uTm, uScale, uNt, uKY; uniform vec4 uKB, uKW; attribute vec3 aR; varying float vA, vDp; ${KDOOR}
        void main(){ float fall = fract(aR.z + uTm * (0.12 + 0.06 * aR.x)); float y = mix(3.2, uKY + 0.5, fall); vec2 p = uKB.xy + uKB.zw * (aR.x * uKW.z) + uKW.xy * (aR.y * uKW.w); p += vec2(sin(uTm * 0.7 + aR.z * 40.0), cos(uTm * 0.6 + aR.y * 30.0)) * 0.25;
          vec4 mv = viewMatrix * vec4(p.x, y, p.y, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = clamp(0.11 * uScale / max(-mv.z, 0.3), 1.5, 9.0);
          float dm = max((-3.0 - p.x) / ${WPM.toFixed(3)}, 0.0); float dk = exp(-1.6 * dm) * (1.0 - smoothstep(1.2, 2.0, dm)) * uNt; vDp = 1.0 - smoothstep(-13.0, -4.2, p.x); vA = mix(1.0, dk, (1.0 - smoothstep(-6.5, -4.2, p.x))) * smoothstep(0.0, 0.08, fall) * (1.0 - smoothstep(0.92, 1.0, fall)); if (!kDoor(vec3(p.x, y, p.y), cameraPosition)) vA = 0.0; }`,
      fragmentShader: `uniform float uLight; uniform vec3 uRec; varying float vA, vDp; void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; float a = (1.0 - smoothstep(0.5, 1.0, r)) * 0.85 * vA; if (a < 0.02) discard; gl_FragColor = vec4(vec3(0.80, 0.88, 1.0) * 0.9 * uLight * uRec * vA * (1.0 - 0.4 * vDp), a); }`
    });
    BL.korF = new THREE.Points(fg, fm);
    BL.korF.frustumCulled = false;
    BL.korF.renderOrder = 1402;
    BL.korF.visible = false;
    BL.korF.name = "nyKoridorFlakes";
    scene.add(BL.korF);
    BL.korFU = FU;
  }
  function flNight() {
    const rc = U.uRec.value, on = qs.get("flmax") !== "0" && ((window.__vechir && +window.__vechir.v || 0) > 1e-3 || U.uLight.value < 0.99 || 0.2126 * rc.r + 0.7152 * rc.g + 0.0722 * rc.b < 0.98);
    for (const m of [flakeMat, fxMat, GP.rm, BL.korF && BL.korF.material]) {
      if (!m) continue;
      if (!m.userData.mx) {
        const u = m.userData.mx = { value: 0 };
        const k = m.fragmentShader.lastIndexOf("}");
        m.uniforms = Object.assign({}, m.uniforms, { uMx: u });
        m.fragmentShader = "uniform float uMx; " + m.fragmentShader.slice(0, k) + " if (uMx > 0.5) gl_FragColor.rgb *= min(1.0, gl_FragColor.a * 1.15); }";
        m.needsUpdate = true;
      }
      if (m.userData.mx.value > 0.5 === on) continue;
      m.userData.mx.value = on ? 1 : 0;
      m.blending = on ? THREE.CustomBlending : THREE.NormalBlending;
      m.blendEquation = on ? THREE.MaxEquation : THREE.AddEquation;
      m.blendSrc = on ? THREE.OneFactor : THREE.SrcAlphaFactor;
      m.blendDst = on ? THREE.OneFactor : THREE.OneMinusSrcAlphaFactor;
    }
  }
  function korTick() {
    try {
      flNight();
    } catch (e2) {
      if (!BL.flE) {
        BL.flE = 1;
        console.warn("flNight", e2);
      }
    }
    blMeshMat.uniforms.uCY.value = !KOROLD && FLQ && qs.get("kor_drop") !== "0" ? Math.max(0, Math.min(0.3, G.floorY - FLQ.y)) : 0;
    if (BL.dOcc) BL.dOcc.visible = !!(BL.mesh && BL.mesh.visible);
    if (!BL.kor) return;
    const on = !!(BL.mesh && BL.mesh.visible);
    BL.kor.visible = on && KOROLD;
    if (blMeshMat.uniforms.uNt) {
      const v0 = window.__vechir && +window.__vechir.v || 0, e0 = v0 * v0 * (3 - 2 * v0);
      blMeshMat.uniforms.uNt.value = 1 - 0.5 * e0;
    }
    BL.korF.visible = on && BL.on && BL.ok && BL.wind !== 1;
    const v = window.__vechir && +window.__vechir.v || 0, e = v * v * (3 - 2 * v), nt = 1 - 0.5 * e;
    BL.korU.uNt.value = nt;
    BL.korU.uGr.value = Math.min(1, Math.max(0, (BL.mean - 0.02) / 0.5));
    BL.korFU.uNt.value = nt;
    BL.korFU.uTm.value = performance.now() / 1e3;
    BL.korFU.uScale.value = renderer.domElement.height / (2 * Math.tan((camera.fov || 60) * Math.PI / 360));
  }
  let BLK = void 0;
  const blkOff = qs.get("blk") === "0";
  function sofaFix(K) {
    for (let j = 0; j < K.nz; j++) for (let i = 0; i < K.nx; i++) {
      const x = K.x0 + (i + 0.5) * K.cell, z = K.z0 + (j + 0.5) * K.cell;
      if (Math.abs(x * 0.970137 - z * 0.242556 - 19.832) <= 2.17 && Math.abs(x * 0.242556 + z * 0.970137 - 10.226) <= 2.48 && K.h[j * K.nx + i] < 2.9) K.h[j * K.nx + i] = 2.9;
    }
  }
  function loadBlk() {
    BLK = "loading";
    (async () => {
      try {
        const J = await (await fetch("ny/blk_h_box_room2.json")).json(), B = new Float32Array(await (await fetch(
          qs.get("blkfix") === "0" ? "ny/blk_h_box_room2.bin" : qs.get("dvfix") === "0" ? "ny/blk_h_box_room3.bin" : "ny/blk_h_box_room4.bin"
          /* room4: прохід біля полотна дверей придатний, ?dvfix=0 = room3 */
          /* 21.12: без фантомного стовпа 7.19 перед дверима (діра в снігу біля порога), site2_tools/blk_fantomy.py */
        )).arrayBuffer());
        BLK = { x0: J.x0, z0: J.z0, cell: J.cell, nx: J.nx, nz: J.nz, h: B, box: true };
        if (qs.get("s4fix") !== "0") sofaFix(BLK);
        try {
          const Lj = await (await fetch("ny/snow_light.json")).json(), Lb = new Uint8Array(await (await fetch("ny/snow_light.bin")).arrayBuffer());
          BLK.light = Object.assign({ rgb: Lb }, Lj);
        } catch (e) {
          console.warn("snowLight", e);
        }
      } catch (e) {
        BLK = null;
        console.warn("blk", e);
      }
    })();
  }
  function blInit() {
    if (BL.ok !== null) return BL.ok;
    if (BL.blRun || !G.ready || !gpEnsure()) return false;
    if (BLK === void 0) loadBlk();
    if (BLK === "loading") return false;
    BL.blRun = true;
    try {
      for (const x of BL.blG || (BL.blG = blInitG())) ;
    } catch (e) {
      BL.ok = false;
      throw e;
    } finally {
      BL.blRun = false;
      BL.blG = null;
    }
    return BL.ok;
  }
  function* blInitG() {
    let yc = 0;
    try {
      if (!renderer.capabilities.isWebGL2 || !renderer.extensions.get("EXT_color_buffer_float")) {
        BL.ok = false;
        return;
      }
    } catch (e) {
      BL.ok = false;
      return;
    }
    const nx = G.nx, nz = G.nz, n = nx * nz, c = G.c, fy = G.floorY, ETOP = 5.6, N = SM.N, valid = new Float32Array(n), wh = new Float32Array(n);
    if (BLK && !blkOff) {
      for (let q = 0; q < n; q++, q & 1023 || (yield)) {
        const x = G.ox + (q % nx + 0.5) * c, z = G.oz + ((q / nx | 0) + 0.5) * c, ii = Math.floor((x - BLK.x0) / BLK.cell), jj = Math.floor((z - BLK.z0) / BLK.cell);
        if (ii < 0 || jj < 0 || ii >= BLK.nx || jj >= BLK.nz) continue;
        const e = BLK.h[jj * BLK.nx + ii];
        if (e > -9e3 && e > -0.6 && e < ETOP) {
          valid[q] = 1;
          wh[q] = e;
        }
      }
      for (let it = 0; it < 3; it++) {
        const add = [];
        for (let j = 1; j < nz - 1; j++, j & 1 || (yield)) for (let i = 1; i < nx - 1; i++) {
          const q = j * nx + i;
          if (valid[q]) continue;
          let cnt = 0, sm = 0;
          for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) {
            if (!a && !b) continue;
            const w = q + b * nx + a;
            if (valid[w]) {
              cnt++;
              sm += wh[w];
            }
          }
          if (cnt >= 5) add.push(q, sm / cnt);
        }
        for (let t = 0; t < add.length; t += 2) {
          valid[add[t]] = 1;
          wh[add[t]] = add[t + 1];
        }
      }
    } else for (let q = 0; q < n; q++, q & 1023 || (yield)) {
      const e = G.H[q] - fy;
      if (!G.blocked[q] && e > -0.6 && e < ETOP) {
        valid[q] = 1;
        wh[q] = e;
      }
    }
    for (let q = 0; q < n; q++, q & 1023 || (yield)) {
      if (!valid[q]) continue;
      const x = G.ox + (q % nx + 0.5) * c, z = G.oz + ((q / nx | 0) + 0.5) * c;
      if (wh[q] > 0.45 && z > 10.3 && z < 17.2 && (x + 4.62) * -0.9856 + (z - 10.95) * 0.169 > -0.75) {
        valid[q] = 0;
        wh[q] = 0;
        continue;
      }
      if (x - 0.06338 * z + 0.02607 * (fy + wh[q]) - 25.0593 > -0.05) {
        valid[q] = 0;
        wh[q] = 0;
      }
    }
    {
      const inz = (q) => {
        const x = G.ox + (q % nx + 0.5) * c, z = G.oz + ((q / nx | 0) + 0.5) * c;
        return x < 1.5 && z > 13.5 && z < 18.5;
      }, hi = (q) => valid[q] && wh[q] > 0.45 && inz(q), vis = new Uint8Array(n);
      for (let q0 = 0; q0 < n; q0++) {
        if (vis[q0] || !hi(q0)) continue;
        const st = [q0], cs = [];
        vis[q0] = 1;
        let mx = 0;
        while (st.length) {
          if (!(++yc & 511)) yield;
          const q = st.pop();
          cs.push(q);
          mx = Math.max(mx, wh[q]);
          const i = q % nx, j = q / nx | 0;
          for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) {
            const i2 = i + a, j2 = j + b;
            if (i2 < 0 || j2 < 0 || i2 >= nx || j2 >= nz) continue;
            const w = j2 * nx + i2;
            if (vis[w] || !hi(w)) continue;
            vis[w] = 1;
            st.push(w);
          }
        }
        if (cs.length <= 60 && mx < 2.5) for (const q of cs) {
          valid[q] = 0;
          wh[q] = 0;
        }
      }
    }
    {
      let sm = 0, cn = 0;
      for (let q = 0; q < n; q++, q & 1023 || (yield)) {
        if (!valid[q] || wh[q] > 0.45) continue;
        const x = G.ox + (q % nx + 0.5) * c, z = G.oz + ((q / nx | 0) + 0.5) * c;
        if (x > -3.4 && x < -0.4 && z > 12 && z < 15) {
          sm += wh[q];
          cn++;
        }
      }
      if (cn >= 4) {
        const av = sm / cn;
        for (let q = 0; q < n; q++, q & 1023 || (yield)) {
          if (valid[q]) continue;
          const x = G.ox + (q % nx + 0.5) * c, z = G.oz + ((q / nx | 0) + 0.5) * c;
          if (x > -2.9 && x < -0.9 && z > 12.5 && z < 14.5) {
            valid[q] = 1;
            wh[q] = av;
          }
        }
      }
    }
    const FLF = qs.get("flfix") !== "0";
    if (FLF) {
      for (let q = 0; q < n; q++, q & 1023 || (yield)) if (valid[q] && wh[q] < -0.2) wh[q] = -0.2;
    }
    if (!KOROLD) {
      for (let q = 0; q < n; q++, q & 1023 || (yield)) {
        const x = G.ox + (q % nx + 0.5) * c, z = G.oz + ((q / nx | 0) + 0.5) * c;
        if (korCell(x, z)) {
          valid[q] = 1;
          wh[q] = 0;
        } else if (x < -4 && qs.get("kor_cut") !== "0" && (qs.get("kor_fix") === "0" || (x + 4.62) * -0.9856 + (z - 10.95) * 0.169 > -0.35 && (x + 4.62) * 0.169 + (z - 10.95) * 0.9856 > -0.9)) {
          valid[q] = 0;
          wh[q] = 0;
        }
      }
    }
    let Hn = (yield, boxBlur(wh, 3)), Hd = (yield, boxBlur(valid, 3));
    const Hs = new Float32Array(n);
    for (let q = 0; q < n; q++, q & 1023 || (yield)) Hs[q] = Hd[q] > 0.02 ? Hn[q] / Hd[q] : 0;
    const hv = new Float32Array(n), vv = new Float32Array(n);
    for (let q = 0; q < n; q++, q & 1023 || (yield)) {
      const o = valid[q] > 0 || Hd[q] > 0.25;
      hv[q] = o ? Hs[q] : 0;
      vv[q] = o ? 1 : 0;
    }
    Hn = (yield, boxBlur(hv, 3));
    const Hd2 = (yield, boxBlur(vv, 3));
    for (let q = 0; q < n; q++, q & 1023 || (yield)) if (Hd2[q] > 0.02) Hs[q] = Hn[q] / Hd2[q];
    if (BLK && BLK.box && !blkOff) {
      for (let q = 0; q < n; q++, q & 1023 || (yield)) if (valid[q]) Hs[q] = wh[q];
    }
    yield;
    const fill = new Uint8Array(n);
    let seed = cellOf(2, 0);
    if (seed < 0 || !valid[seed]) {
      seed = -1;
      for (let q = 0; q < n; q++, q & 1023 || (yield)) if (valid[q]) {
        seed = q;
        break;
      }
    }
    let i0 = nx, i1 = 0, j0 = nz, j1 = 0;
    {
      const st = new Int32Array(n);
      let sp = 0;
      st[sp++] = seed;
      fill[seed] = 1;
      while (sp) {
        if (!(++yc & 1023)) yield;
        const q = st[--sp], i = q % nx, j = q / nx | 0;
        if (i < i0) i0 = i;
        if (i > i1) i1 = i;
        if (j < j0) j0 = j;
        if (j > j1) j1 = j;
        if (i > 0 && valid[q - 1] && !fill[q - 1]) {
          fill[q - 1] = 1;
          st[sp++] = q - 1;
        }
        if (i < nx - 1 && valid[q + 1] && !fill[q + 1]) {
          fill[q + 1] = 1;
          st[sp++] = q + 1;
        }
        if (j > 0 && valid[q - nx] && !fill[q - nx]) {
          fill[q - nx] = 1;
          st[sp++] = q - nx;
        }
        if (j < nz - 1 && valid[q + nx] && !fill[q + nx]) {
          fill[q + nx] = 1;
          st[sp++] = q + nx;
        }
      }
    }
    const wcells = Math.max(i1 - i0 + 1, j1 - j0 + 1) + 6;
    SM.cs = wcells * c / N;
    SM.x0 = G.ox + ((i0 + i1) / 2 + 0.5) * c - N * SM.cs / 2;
    SM.z0 = G.oz + ((j0 + j1) / 2 + 0.5) * c - N * SM.cs / 2;
    yield;
    const stat = new Float32Array(N * N * 4), pos = new Float32Array(N * N * 3), idx = [];
    let exN = 0;
    for (let j = 0; j < N; j++, j & 1 || (yield)) for (let i = 0; i < N; i++) {
      const x = SM.x0 + (i + 0.5) * SM.cs, z = SM.z0 + (j + 0.5) * SM.cs, k = cellOf(x, z), v = j * N + i;
      pos[v * 3] = x;
      pos[v * 3 + 2] = z;
      if (k >= 0 && fill[k]) {
        stat[v * 4] = Hs[k];
        stat[v * 4 + 1] = 1;
        exN++;
        pos[v * 3 + 1] = fy + Hs[k];
      } else pos[v * 3 + 1] = fy;
    }
    for (let j = 0; j < N - 1; j++, j & 1 || (yield)) for (let i = 0; i < N - 1; i++) {
      const a = j * N + i, b = a + 1, cc = a + N, d = cc + 1;
      if (stat[a * 4 + 1] && stat[b * 4 + 1] && stat[cc * 4 + 1] && stat[d * 4 + 1]) {
        const h = [stat[a * 4], stat[b * 4], stat[cc * 4], stat[d * 4]];
        if (Math.max(...h) - Math.min(...h) < 0.3 || FLF && Math.max(...h) <= 0.3) idx.push(a, cc, b, b, cc, d);
      }
    }
    {
      const ed = new Uint8Array(N * N).fill(9), fr = [];
      const okc = (i, j) => i >= 0 && j >= 0 && i < N && j < N && stat[(j * N + i) * 4 + 1] > 0.5;
      for (let j = 0; j < N; j++, j & 1 || (yield)) for (let i = 0; i < N; i++) {
        const v = j * N + i;
        if (!stat[v * 4 + 1]) {
          ed[v] = 0;
          continue;
        }
        let sd = false;
        for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          if (!okc(i + a, j + b) || stat[v * 4] - stat[((j + b) * N + i + a) * 4] >= 0.3) {
            sd = true;
            break;
          }
        }
        if (sd) {
          ed[v] = 0;
          fr.push(v);
        }
      }
      let cur = fr;
      for (let d = 1; d <= 3; d++) {
        const nx2 = [];
        for (const v of cur) {
          const i = v % N, j = v / N | 0;
          for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
            if (!okc(i + a, j + b)) continue;
            const w = (j + b) * N + i + a;
            if (ed[w] > d) {
              ed[w] = d;
              nx2.push(w);
            }
          }
        }
        cur = nx2;
        yield;
      }
      for (let v = 0; v < N * N; v++, v & 2047 || (yield)) stat[v * 4 + 2] = stat[v * 4 + 1] > 0.5 ? Math.min(ed[v], 3) / 3 : 0;
    }
    yield;
    BL.stat = stat;
    BL.exN = Math.max(1, exN);
    BL.cpu = new Float32Array(N * N);
    BL.buf = new Float32Array(N * N * 4);
    const ts = new THREE.DataTexture(stat, N, N, THREE.RGBAFormat, THREE.FloatType);
    ts.minFilter = ts.magFilter = THREE.NearestFilter;
    ts.generateMipmaps = false;
    ts.flipY = false;
    ts.needsUpdate = true;
    const mk = (t) => new THREE.WebGLRenderTarget(N, N, { type: t, format: THREE.RGBAFormat, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: false, stencilBuffer: false });
    BL.th = mk(THREE.FloatType);
    BL.thA = mk(THREE.FloatType);
    THU.value = BL.th.texture;
    BL.maskBuf = new Float32Array(N * N * 4);
    BL.maskTex = new THREE.DataTexture(BL.maskBuf, N, N, THREE.RGBAFormat, THREE.FloatType);
    BL.maskTex.minFilter = BL.maskTex.magFilter = THREE.NearestFilter;
    BL.maskTex.generateMipmaps = false;
    BL.maskTex.flipY = false;
    BL.maskTex.needsUpdate = true;
    MASKU.value = BL.maskTex;
    BL.rt = [mk(THREE.FloatType), mk(THREE.FloatType)];
    BL.dep = mk(THREE.HalfFloatType);
    yield;
    const su = blSimMat.uniforms;
    su.tStat.value = ts;
    su.uN.value = N;
    su.uThr.value = 0.7 * BL.cs;
    su.uSmax.value = (G.ceilY - G.floorY) * BL.smaxK;
    const du = blDepMat.uniforms;
    du.tStat.value = ts;
    du.uN.value = N;
    du.uCs.value = BL.cs;
    du.uX0.value = BL.x0;
    du.uZ0.value = BL.z0;
    du.uFloorY.value = G.floorY;
    du.uGN.value = GP.N;
    const mu = blMeshMat.uniforms;
    mu.tStat.value = ts;
    mu.uN.value = N;
    mu.uCs.value = BL.cs;
    mu.uSO.value.set(BL.x0, BL.z0);
    mu.tState.value = BL.rt[0].texture;
    {
      const Ld = new Float32Array(N * N * 4).fill(0.5), L = BLK && BLK.light;
      if (L) {
        for (let j = 0; j < N; j++, j & 1 || (yield)) for (let i = 0; i < N; i++) {
          const ci = Math.floor((BL.x0 + (i + 0.5) * BL.cs - L.x0) / L.cell), cj = Math.floor((BL.z0 + (j + 0.5) * BL.cs - L.z0) / L.cell);
          if (ci < 0 || cj < 0 || ci >= L.nx || cj >= L.nz) continue;
          const o = (cj * L.nx + ci) * 3, d = (j * N + i) * 4;
          Ld[d] = L.rgb[o] / 255;
          Ld[d + 1] = L.rgb[o + 1] / 255;
          Ld[d + 2] = L.rgb[o + 2] / 255;
          Ld[d + 3] = 1;
        }
        blMeshMat.uniforms.uLumRef.value = L.lumref;
      }
      const lt = new THREE.DataTexture(Ld, N, N, THREE.RGBAFormat, THREE.FloatType);
      lt.minFilter = lt.magFilter = THREE.LinearFilter;
      lt.generateMipmaps = false;
      lt.flipY = false;
      lt.needsUpdate = true;
      blMeshMat.uniforms.tLight.value = lt;
      blSkirtMat.uniforms.tLight.value = lt;
      blSkirtMat.uniforms.uLumRef.value = blMeshMat.uniforms.uLumRef.value;
    }
    BL.tsStat = ts;
    blMeshMat.uniforms.uFY.value = G.floorY;
    yield;
    try {
      if (BLK && BLK.h && !blkOff) {
        const bn = BLK.nx, bm = BLK.nz, F2 = new Float32Array(bn * bm * 4);
        let hx = 0;
        for (let q = 0; q < bn * bm; q++, q & 2047 || (yield)) {
          const e = BLK.h[q];
          if (e > 0.3 && e > -9e3) {
            F2[q * 4] = e;
            if (e > hx) hx = e;
          }
        }
        const pyr = (B) => {
          const cw = Math.ceil(bn / B), ch = Math.ceil(bm / B), C = new Float32Array(cw * ch * 4);
          for (let j = 0; j < bm; j++) for (let i = 0; i < bn; i++) {
            const v = F2[(j * bn + i) * 4];
            if (v > 0) {
              const o = (Math.floor(j / B) * cw + Math.floor(i / B)) * 4;
              if (v > C[o]) C[o] = v;
            }
          }
          return { C, cw, ch };
        };
        const mkT = (a, w, hh) => {
          const t = new THREE.DataTexture(a, w, hh, THREE.RGBAFormat, THREE.FloatType);
          t.minFilter = t.magFilter = THREE.NearestFilter;
          t.generateMipmaps = false;
          t.flipY = false;
          t.needsUpdate = true;
          return t;
        };
        const p4 = (yield, pyr(4)), p8 = (yield, pyr(8)), p16 = (yield, pyr(16));
        const fu = blMeshMat.uniforms;
        fu.tFurn.value = mkT(F2, bn, bm);
        fu.tFurnC.value = mkT(p4.C, p4.cw, p4.ch);
        fu.tFurn8.value = mkT(p8.C, p8.cw, p8.ch);
        fu.tFurn16.value = mkT(p16.C, p16.cw, p16.ch);
        fu.uFA.value.set(BLK.x0, BLK.z0, BLK.cell, hx);
        if (qs.get("nofh") === "1") fu.uFA.value.w = 0;
        fu.uFN.value.set(bn, bm, p4.cw, p4.ch);
        fu.uFM.value.set(p8.cw, p8.ch, p16.cw, p16.ch);
      }
    } catch (e) {
      console.warn("snih44 furn", e);
    }
    BL.Rbuf = new Float32Array(N * N * 4);
    BL.tR = new THREE.DataTexture(BL.Rbuf, N, N, THREE.RGBAFormat, THREE.FloatType);
    BL.tR.minFilter = BL.tR.magFilter = THREE.NearestFilter;
    BL.tR.generateMipmaps = false;
    BL.tR.flipY = false;
    BL.tR.needsUpdate = true;
    su.tR.value = BL.tR;
    yield;
    if (idx.length) {
      const g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
      g.setIndex(new THREE.BufferAttribute(new Uint32Array(idx), 1));
      {
        const all = [];
        for (let j = 0; j < N - 1; j++, j & 1 || (yield)) for (let i = 0; i < N - 1; i++) {
          const a = j * N + i, b = a + 1, cc = a + N, d = cc + 1;
          if (stat[a * 4 + 1] && stat[b * 4 + 1] && stat[cc * 4 + 1] && stat[d * 4 + 1]) all.push(a, cc, b, b, cc, d);
        }
        BL.ixB = g.index;
        BL.ixD = new THREE.BufferAttribute(new Uint32Array(all), 1);
        BL.ixDp = 0;
      }
      BL.mesh = new THREE.Mesh(g, blMeshMat);
      BL.mesh.frustumCulled = false;
      BL.mesh.renderOrder = 1401;
      BL.mesh.visible = false;
      BL.mesh.name = "nyBlizzard";
      scene.add(BL.mesh);
      yield;
      if (PAINT && SKIRT) {
        const pa = [], nb = [], sk = [], ix = [], okc = (i, j) => i < N && j < N && stat[(j * N + i) * 4 + 1] > 0.5 && stat[(j * N + i) * 4] <= 0.3;
        let vt = 0;
        for (let j = 0; j < N; j++, j & 1 || (yield)) for (let i = 0; i < N; i++) {
          if (!okc(i, j)) continue;
          for (const [di, dj] of [[1, 0], [0, 1]]) {
            const i2 = i + di, j2 = j + dj;
            if (!okc(i2, j2) || Math.abs(stat[(j2 * N + i2) * 4] - stat[(j * N + i) * 4]) >= 0.3) continue;
            const xa = SM.x0 + (i + 0.5) * SM.cs, za = SM.z0 + (j + 0.5) * SM.cs, xb = SM.x0 + (i2 + 0.5) * SM.cs, zb = SM.z0 + (j2 + 0.5) * SM.cs, ya = fy + stat[(j * N + i) * 4], yb = fy + stat[(j2 * N + i2) * 4];
            pa.push(xa, ya, za, xb, yb, zb, xa, ya, za, xb, yb, zb);
            nb.push(xb, zb, xa, za, xb, zb, xa, za);
            sk.push(0, 0, 1, 1);
            ix.push(vt, vt + 2, vt + 1, vt + 1, vt + 2, vt + 3);
            vt += 4;
          }
        }
        if (vt) {
          const sg = new THREE.BufferGeometry();
          sg.setAttribute("position", new THREE.BufferAttribute(new Float32Array(pa), 3));
          sg.setAttribute("aNb", new THREE.BufferAttribute(new Float32Array(nb), 2));
          sg.setAttribute("aSk", new THREE.BufferAttribute(new Float32Array(sk), 1));
          sg.setIndex(new THREE.BufferAttribute(new Uint32Array(ix), 1));
          BL.skirt = new THREE.Mesh(sg, blSkirtMat);
          BL.skirt.frustumCulled = false;
          BL.skirt.renderOrder = 1401;
          BL.skirt.visible = false;
          BL.skirt.name = "nyBlizSkirt";
          scene.add(BL.skirt);
          blSkirtMat.uniforms.tTh.value = BL.th.texture;
          blSkirtMat.uniforms.uN.value = N;
          blSkirtMat.uniforms.uCs.value = BL.cs;
          blSkirtMat.uniforms.uSO.value.set(BL.x0, BL.z0);
        }
      }
      yield;
      {
        const pp = [], pi = [];
        let vt = 0;
        const isF = (i, j) => i >= 0 && j >= 0 && i < N && j < N && stat[(j * N + i) * 4 + 1] > 0.5 && stat[(j * N + i) * 4] > 0.3, hh = (i, j) => fy + stat[(j * N + i) * 4] - 0.25, ins = 0.06;
        const quad = (a, b, c2, d2) => {
          pp.push(...a, ...b, ...c2, ...d2);
          pi.push(vt, vt + 1, vt + 2, vt + 2, vt + 1, vt + 3);
          vt += 4;
        };
        for (let j = 0; j < N; j++, j & 1 || (yield)) for (let i = 0; i < N; i++) {
          if (!isF(i, j)) continue;
          const x0c = SM.x0 + i * SM.cs + ins, x1c = SM.x0 + (i + 1) * SM.cs - ins, z0c = SM.z0 + j * SM.cs + ins, z1c = SM.z0 + (j + 1) * SM.cs - ins, yt = hh(i, j), yb = fy + 0.02;
          quad([x0c, yt, z0c], [x1c, yt, z0c], [x0c, yt, z1c], [x1c, yt, z1c]);
          if (!isF(i - 1, j)) quad([x0c, yb, z0c], [x0c, yt, z0c], [x0c, yb, z1c], [x0c, yt, z1c]);
          if (!isF(i + 1, j)) quad([x1c, yb, z0c], [x1c, yt, z0c], [x1c, yb, z1c], [x1c, yt, z1c]);
          if (!isF(i, j - 1)) quad([x0c, yb, z0c], [x1c, yb, z0c], [x0c, yt, z0c], [x1c, yt, z0c]);
          if (!isF(i, j + 1)) quad([x0c, yb, z1c], [x1c, yb, z1c], [x0c, yt, z1c], [x1c, yt, z1c]);
        }
        if (vt) {
          const dg2 = new THREE.BufferGeometry();
          dg2.setAttribute("position", new THREE.BufferAttribute(new Float32Array(pp), 3));
          dg2.setIndex(new THREE.BufferAttribute(new Uint32Array(pi), 1));
          BL.proxy = new THREE.Mesh(dg2, new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: true, transparent: true, side: THREE.DoubleSide }));
          BL.proxy.frustumCulled = false;
          BL.proxy.renderOrder = 1299;
          BL.proxy.visible = false;
          BL.proxy.name = "nyBlizFurnProxy";
          scene.add(BL.proxy);
          BL.proxyN = vt / 4;
        }
      }
      yield;
      BL.thScene = new THREE.Scene();
      BL.thScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), blThMat));
      blThMat.uniforms.tStat.value = ts;
      blThMat.uniforms.uN.value = N;
      blThMat.uniforms.uCs.value = BL.cs;
      blThMat.uniforms.uSO.value.set(BL.x0, BL.z0);
      blBlurMat.uniforms.uN.value = N;
      try {
        const oM = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: true, transparent: true }), og = new THREE.Group(), fy4 = G.floorY, qo = qs.get("occ4");
        const NOCC = !!scene.getObjectByName("neytanOcc");
        if (qo !== "0") {
          const wr = new THREE.Group();
          wr.position.set(-4.62, fy4, 10.95);
          wr.rotation.y = Math.atan2(-0.9856, 0.169);
          const wb = (u0, u1, y0, y1) => {
            const m = new THREE.Mesh(new THREE.BoxGeometry(u1 - u0, y1 - y0, 0.45), oM);
            m.position.set((u0 + u1) / 2, (y0 + y1) / 2, -0.1);
            wr.add(m);
          };
          wb(-2, 0, 0, 13);
          wb(5.02, 7.6, 0, 13);
          wb(-2, 7.6, 3 - fy4 - 0 + 0, 13);
          if (qo === "full") wb(0, 5.02, 0, 13);
          og.add(wr);
          const DV = [[17.488, -7.384, 13.33, 5.695, 3.093, 3.167, 0.1602066606283188, 0.9870834946632385], [20.254, -7.197, -2.036, 2.835, 5.291, 3.541, 0.28595221042633057, 0.9582439064979553], [22.098, -7.135, 1.636, 4.055, 2.743, 3.663, 0.7071080207824707, 0.7071055173873901], [20.043, -7.447, 0.641, 1.805, 4.34, 3.041, 0.17066054046154022, 0.9853299260139465], [18.919, -7.81, 6.166, 1.56, 3.763, 2.315, 0.07622599601745605, 0.9970905780792236], [22.754, -7.095, 8.136, 3.5, 1.388, 3.744, 0.12219386547803879, 0.9925062656402588], [20.705, -7.115, 11.809, 1.273, 1.678, 3.705, 0.12219386547803879, 0.9925062656402588]];
          for (const d of NOCC ? [] : DV) {
            const w = Math.max(0.2, d[3] - 0.48), dp = Math.max(0.2, d[4] - 0.48), h = Math.max(0.2, d[5] - 0.16), yb = d[1] - d[5] / 2;
            const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, dp), oM);
            m.position.set(d[0], yb + h / 2, d[2]);
            m.quaternion.set(0, d[6], 0, d[7]);
            og.add(m);
          }
        }
        og.traverse((o) => {
          o.frustumCulled = false;
          o.renderOrder = 1299;
        });
        og.renderOrder = 1299;
        if (qs.get("s3fix") !== "0") og.traverse((o) => {
          if (o.isGroup) o.renderOrder = 0;
        });
        og.visible = false;
        og.name = "nyOcc4";
        scene.add(og);
        BL.dOcc = og;
        if (qo !== "0") fetch("ny/okluder_scene.json?v=" + Date.now()).then((r) => r.ok ? r.json() : null).then((J) => {
          if (!J || !Array.isArray(J.objects) || !J.objects.length) return;
          for (const ob of J.objects) {
            if (ob.role === "floor" || NOCC && ob.role !== "door") continue;
            let pp2 = ob.pos, ii2 = ob.idx;
            if (ob.role === "door") {
              const sdf = (x, z) => (x + 4.62) * -0.9856 + (z - 10.95) * 0.169, out = [];
              for (let t = 0; t < ii2.length; t += 3) {
                let poly = [0, 1, 2].map((k) => {
                  const v = ii2[t + k] * 3;
                  return [pp2[v], pp2[v + 1], pp2[v + 2]];
                }), r = [];
                for (let k = 0; k < poly.length; k++) {
                  const A = poly[k], B = poly[(k + 1) % poly.length], da = sdf(A[0], A[2]), db = sdf(B[0], B[2]);
                  if (da <= 0) r.push(A);
                  if (da <= 0 !== db <= 0) {
                    const f = da / (da - db);
                    r.push([A[0] + (B[0] - A[0]) * f, A[1] + (B[1] - A[1]) * f, A[2] + (B[2] - A[2]) * f]);
                  }
                }
                for (let k = 1; k + 1 < r.length; k++) out.push(r[0], r[k], r[k + 1]);
              }
              pp2 = out.flat();
              ii2 = out.map((_, k) => k);
            }
            const gg = new THREE.BufferGeometry();
            gg.setAttribute("position", new THREE.BufferAttribute(new Float32Array(pp2), 3));
            gg.setIndex(ii2);
            const mm = new THREE.Mesh(gg, new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: true, transparent: true, side: THREE.DoubleSide }));
            mm.frustumCulled = false;
            mm.renderOrder = 1299;
            mm.name = "okl_" + ob.name;
            og.add(mm);
          }
          og.children.forEach((c2) => {
            if (c2.isGroup) c2.visible = false;
          });
          BL.dOcc.userData.okl = J.objects.length;
        }).catch((e) => console.warn("okluder", e));
      } catch (e) {
        console.warn("occ4", e);
      }
      yield;
      BL.occ = new THREE.Mesh(g, blOccMat);
      BL.occ.frustumCulled = false;
      BL.occ.renderOrder = 1300;
      BL.occ.visible = false;
      BL.occ.name = "nyBlizOcc";
      scene.add(BL.occ);
      try {
        korInit();
      } catch (e) {
        console.warn("snihKor", e);
      }
    }
    yield;
    const dg = new THREE.BufferGeometry();
    dg.setAttribute("position", new THREE.BufferAttribute(new Float32Array(GP.N * GP.N * 3), 3));
    dg.setAttribute("aUV", GP.pts.geometry.getAttribute("aUV"));
    BL.depPts = new THREE.Points(dg, blDepMat);
    BL.depPts.frustumCulled = false;
    BL.depScene = new THREE.Scene();
    BL.depScene.add(BL.depPts);
    BL.depCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    BL.cur = 0;
    return BL.ok = true;
  }
  function blPass(dt, dep, melt, wnd) {
    const u = blSimMat.uniforms, src = BL.rt[BL.cur], dst = BL.rt[1 - BL.cur];
    u.tState.value = src.texture;
    u.tDep.value = BL.dep.texture;
    u.uDt.value = dt;
    u.uDepK.value = dep ? 1 : 0;
    u.uMelt.value = melt ? (BL.meltK || 1) / 40 : 0;
    u.uCsS.value = BL.cs;
    u.uFY.value = G.floorY;
    u.uOS.value.set(BL.x0, BL.z0);
    u.uCutA.value.copy(BL.cutA);
    u.uCutB.value.copy(BL.cutB);
    u.uCutC.value.copy(BL.cutC);
    u.uWind.value.set(0, 0);
    DPU.value = BL.capN === void 0 ? 0 : 1;
    u.uRk.value = BL.on ? BL.fast ? 300 : DPU.value ? Math.max(blRate(), 1) : blRate() : 0;
    u.uSmax.value = blCapU();
    const pr = renderer.getRenderTarget();
    renderer.setRenderTarget(dst);
    renderer.render(blScene, blCam);
    renderer.setRenderTarget(pr);
    BL.cur = 1 - BL.cur;
    blMeshMat.uniforms.tState.value = dst.texture;
    BL.steps++;
  }
  function blDeposit(sP, vN, dt) {
    const du = blDepMat.uniforms;
    du.tPo.value = sP;
    du.tVn.value = vN;
    du.tState.value = BL.rt[BL.cur].texture;
    du.uDt.value = dt;
    du.uMass.value = 0;
    const pr = renderer.getRenderTarget(), ac = renderer.autoClear, cc = new THREE.Color(), ca = renderer.getClearAlpha();
    renderer.getClearColor(cc);
    renderer.setRenderTarget(BL.dep);
    renderer.setClearColor(0, 0);
    renderer.autoClear = false;
    renderer.clear();
    renderer.render(BL.depScene, BL.depCam);
    renderer.autoClear = ac;
    renderer.setClearColor(cc, ca);
    renderer.setRenderTarget(pr);
  }
  function paintInit() {
    if (!PAINT || BL.paint || BL.paintBusy || !BL.ok) return;
    BL.paintBusy = true;
    (async () => {
      try {
        let sp = null;
        scene.traverse((o) => {
          if (!sp && o.packedSplats && o.recolor && o.recolor.isColor) sp = o;
        });
        if (!sp) {
          BL.paintBusy = false;
          return;
        }
        const { dyno } = await import("./vendor/spark.module.min.js"), N = BL.N, data = new Float32Array(N * N * 4);
        const S2 = qs.get("s2fix") !== "0", lm = blMeshMat.uniforms.tLight.value, ld = lm && lm.image && lm.image.data;
        for (let q = 0; q < N * N; q++) {
          data[q * 4 + 1] = G.floorY + BL.stat[q * 4];
          data[q * 4 + 2] = BL.stat[q * 4 + 1];
          data[q * 4 + 3] = ld ? 0.2126 * ld[q * 4] + 0.7152 * ld[q * 4 + 1] + 0.0722 * ld[q * 4 + 2] : 0.5;
        }
        const lt = [U.uLight.value, RECU.value.r, RECU.value.g, RECU.value.b].map((v, k) => dyno.dynoFloat(v, "uSnowL" + k));
        const tex = new THREE.DataTexture(data, N, N, THREE.RGBAFormat, THREE.FloatType);
        tex.minFilter = tex.magFilter = THREE.NearestFilter;
        tex.generateMipmaps = false;
        tex.flipY = false;
        tex.needsUpdate = true;
        const uOn = dyno.dynoFloat(0, "uSnowOn"), smp = dyno.dynoSampler2D(tex, "tSnowTh"), TH = (0.015 * WPM).toFixed(4), LREF = (BLK && BLK.light && BLK.light.lumref || 0.41).toFixed(4), LO = (0.12 * WPM).toFixed(4), HI = (0.06 * WPM).toFixed(4);
        const unind = dyno.unindent || ((x) => x), unl = dyno.unindentLines || ((x) => x);
        const d = new dyno.Dyno({
          inTypes: { gsplat: dyno.Gsplat, tex: "sampler2D", on: "float", l0: "float", l1: "float", l2: "float", l3: "float" },
          outTypes: { gsplat: dyno.Gsplat },
          globals: () => [unind(`float snHash(vec3 p){ p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }`)],
          statements: ({ inputs, outputs }) => unl(`
          ${outputs.gsplat} = ${inputs.gsplat};
          vec3 snC = ${inputs.gsplat}.center; ivec2 snI = ivec2(floor((snC.xz - vec2(${BL.x0.toFixed(5)}, ${BL.z0.toFixed(5)})) / ${BL.cs.toFixed(6)}));
          if (${inputs.on} > 0.001 && snI.x >= 0 && snI.y >= 0 && snI.x < ${N} && snI.y < ${N}){
            vec4 snT = texelFetch(${inputs.tex}, snI, 0); float snD = snC.y - snT.g;
            if (snT.b > 0.5 && snT.r > 0.0 && snD > -${LO} && snD < ${HI}){
              float snW = smoothstep(0.0, ${TH}, snT.r) * (0.95 + 0.1 * (snHash(floor(snC * 28.0)) - 0.5)) * ${inputs.on};
              snW *= smoothstep(-${LO}, -${LO} * 0.6, snD) * (1.0 - smoothstep(${HI} * 0.6, ${HI}, snD));
${qs.get("patfix") !== "0" ? ` /* 21.12: патьоки: видовжений угору сплат стіни/боковини фарбувався цілком і тягнув білу смугу вниз; фарбуємо лише ті, чий вертикальний розмір (sigma) малий */
              vec4 snQ = ${inputs.gsplat}.quaternion; float snV = length(quatVec(vec4(-snQ.xyz, snQ.w), vec3(0.0, 1.0, 0.0)) * ${inputs.gsplat}.scales); snW *= 1.0 - smoothstep(${(0.018 * WPM).toFixed(4)}, ${(0.045 * WPM).toFixed(4)}, snV);` : ""}
              vec3 snB = ${inputs.gsplat}.rgba.rgb; float snL = max(dot(snB, vec3(0.2126, 0.7152, 0.0722)), 0.02); vec3 snCol = vec3(0.88, 0.90, 0.94) * clamp(snL / ${LREF}, 0.45, 1.15); /* snih39: білий за хромою, лише яскравість сплату */ /* snih38: альбедо 0.85 x локальне освітлення сплату */
${S2 ? ` /* s2fix 21.12: та сама формула, що в blMeshMat для пласкої поверхні (n.y=1, без тіні/контакту): альбедо x uLight x освітлення клітинки x recolor x нічна компенсація. recolor у Spark уже в snB, тому колір замінюємо цілком */
              vec3 snR = vec3(${inputs.l1}, ${inputs.l2}, ${inputs.l3}); float snK = 1.0 - smoothstep(0.50, 0.92, dot(snR, vec3(0.2126, 0.7152, 0.0722)));
              snCol = min(vec3(0.822, 0.816, 0.807) * clamp(max(snT.a, 0.02) / ${LREF}, 0.93, 1.15) * snR * 0.9, vec3(0.92));` : ""}
              ${outputs.gsplat}.rgba.rgb = mix(snB, snCol, clamp(snW, 0.0, 1.0));
            }
          }`)
        });
        sp.worldModifier = dyno.dynoBlock({ gsplat: dyno.Gsplat }, { gsplat: dyno.Gsplat }, ({ gsplat }) => ({ gsplat: d.apply({ gsplat, tex: smp, on: uOn, l0: lt[0], l1: lt[1], l2: lt[2], l3: lt[3] }).gsplat }));
        if (BL.warming) await suSpark(sp);
        else sp.updateGenerator();
        BL.paint = { sp, tex, data, uOn, lt: S2 ? lt : null, last: -1 };
        paintUpdate(true);
      } catch (e) {
        console.warn("snowPaint", e);
      }
      BL.paintBusy = false;
    })();
  }
  function paintUpdate(force) {
    for (const x of paintG(force)) ;
  }
  function* paintG(force) {
    const P = BL.paint;
    if (!P || !BL.cpu) return;
    const on = (BL.on || BL.mean > 2e-3 ? 1 : 0) * (typeof suPaintK === "function" ? suPaintK() : 1), key = on + "|" + BL.mean.toFixed(4) + "|" + BL.max.toFixed(3);
    if (!force && key === P.last) return;
    P.last = key;
    const N = BL.N, d = P.data;
    let a = BL.pa || (BL.pa = new Float32Array(N * N)), b = BL.pb || (BL.pb = new Float32Array(N * N));
    a.set(BL.cpu);
    for (let it = 0; it < 2; it++) {
      for (let j = 0; j < N; j++, j & 15 || (yield)) for (let i = 0; i < N; i++) {
        let sum = 0, w = 0;
        for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
          const i2 = i + di, j2 = j + dj;
          if (i2 < 0 || j2 < 0 || i2 >= N || j2 >= N || BL.stat[(j2 * N + i2) * 4 + 1] < 0.5) continue;
          const wt = (di ? 1 : 2) * (dj ? 1 : 2);
          sum += wt * a[j2 * N + i2];
          w += wt;
        }
        b[j * N + i] = w ? sum / w : 0;
      }
      const t = a;
      a = b;
      b = t;
    }
    for (let q = 0; q < N * N; q++) d[q * 4] = a[q];
    P.tex.needsUpdate = true;
    P.uOn.value = (BL.on || BL.mean > 2e-3 ? 1 : 0) * (typeof suPaintK === "function" ? suPaintK() : 1);
    try {
      P.sp.updateVersion();
    } catch (e) {
    }
  }
  function blThPass() {
    if (!BL.thScene) return;
    DPU.value = BL.capN === void 0 ? 0 : 1;
    DKU.value = DPU.value ? Math.max(1, BL.capN * 1.2 / (4.5 * 1.19 * BL.cs)) : 1;
    if (BL.ixD && BL.ixDp !== DPU.value) {
      BL.ixDp = DPU.value;
      BL.mesh.geometry.setIndex(BL.ixDp ? BL.ixD : BL.ixB);
    }
    blThMat.uniforms.tState.value = BL.rt[BL.cur].texture;
    const pr = renderer.getRenderTarget();
    renderer.setRenderTarget(BL.thA);
    renderer.render(BL.thScene, blCam);
    if (!BL.thBS) {
      BL.thBS = new THREE.Scene();
      BL.thBS.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), blBlurMat));
    }
    const bl = (a, b) => {
      blBlurMat.uniforms.tIn.value = a.texture;
      renderer.setRenderTarget(b);
      renderer.render(BL.thBS, blCam);
    };
    bl(BL.thA, BL.th);
    bl(BL.th, BL.thA);
    bl(BL.thA, BL.th);
    renderer.setRenderTarget(pr);
  }
  function maskUpdate() {
    if (!BL.maskTex) return;
    const N = BL.N, thr = 6 * CMU, cpu = BL.cpu, st = BL.stat, R = BL.Rbuf, m = BL.maskBuf;
    let rmax = 0;
    if (R) {
      for (let q = 0; q < N * N; q++) if (R[q * 4] > rmax) rmax = R[q * 4];
    }
    const dp = BL.capN !== void 0, th = (q) => st[q * 4 + 1] > 0.5 && (st[q * 4] <= 0.3 || dp && cpu[q] > 0.7) && cpu[q] > thr, lab = new Uint8Array(N * N), keep = new Uint8Array(N * N);
    let comps = 0, kept = 0;
    for (let q0 = 0; q0 < N * N; q0++) {
      if (lab[q0] || !th(q0)) continue;
      const st2 = [q0], list = [];
      lab[q0] = 1;
      let win = dp || !R || rmax <= 0;
      while (st2.length) {
        const q = st2.pop();
        list.push(q);
        if (!win && R[q * 4] > 0.3 * rmax) win = true;
        const i = q % N, j = q / N | 0;
        for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const i2 = i + a, j2 = j + b;
          if (i2 < 0 || j2 < 0 || i2 >= N || j2 >= N) continue;
          const w = j2 * N + i2;
          if (!lab[w] && th(w)) {
            lab[w] = 1;
            st2.push(w);
          }
        }
      }
      comps++;
      if (list.length >= 20 && win) {
        kept++;
        for (const q of list) keep[q] = 1;
      }
    }
    m.fill(0);
    for (let q = 0; q < N * N; q++) {
      if (!keep[q]) continue;
      const i = q % N, j = q / N | 0;
      for (let b = -2; b <= 2; b++) for (let a = -2; a <= 2; a++) {
        const i2 = i + a, j2 = j + b;
        if (i2 >= 0 && j2 >= 0 && i2 < N && j2 < N) m[(j2 * N + i2) * 4] = 1;
      }
    }
    {
      const PU = qs.get("pidseam") !== "0" && BL.pid ? BL.pid.und : null;
      const dd = new Float32Array(N * N);
      for (let q = 0; q < N * N; q++) dd[q] = keep[q] || PU && PU[q] ? 99 : 0;
      const rel = (q, o) => {
        if (dd[q] > o + 1) dd[q] = o + 1;
      };
      for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
        const q = j * N + i;
        if (!dd[q]) continue;
        if (i === 0 || j === 0 || i === N - 1 || j === N - 1) dd[q] = 1;
        if (i > 0) rel(q, dd[q - 1]);
        if (j > 0) rel(q, dd[q - N]);
      }
      for (let j = N - 1; j >= 0; j--) for (let i = N - 1; i >= 0; i--) {
        const q = j * N + i;
        if (!dd[q]) continue;
        if (i < N - 1) rel(q, dd[q + 1]);
        if (j < N - 1) rel(q, dd[q + N]);
      }
      for (let q = 0; q < N * N; q++) m[q * 4 + 1] = keep[q] ? Math.min(dd[q], 4) / 4 : 0;
    }
    BL.maskTex.needsUpdate = true;
    BL.maskInfo = { comps, kept };
  }
  function pidInit() {
    if (BL.pid !== void 0) return BL.pid;
    try {
      for (const x of BL.pidG || (BL.pidG = pidInitG())) ;
    } catch (e) {
      BL.pid = null;
      throw e;
    } finally {
      BL.pidG = null;
    }
    return BL.pid;
  }
  function* pidInitG() {
    let yc = 0;
    if (qs.get("pid") === "0" || !BLK || !BLK.h || !BL.mesh || !PAINT) {
      BL.pid = null;
      return;
    }
    const N = BL.N, cs = BL.cs, st = BL.stat, NN = N * N, und = new Uint8Array(NN), dist = new Float32Array(NN).fill(1e9), src = new Int32Array(NN).fill(-1), ring = new Uint8Array(NN);
    for (let j = 0; j < N; j++, j & 7 || (yield)) for (let i = 0; i < N; i++) {
      const x = BL.x0 + (i + 0.5) * cs, z = BL.z0 + (j + 0.5) * cs, a = Math.floor((x - BLK.x0) / BLK.cell), b = Math.floor((z - BLK.z0) / BLK.cell);
      if (a < 0 || b < 0 || a >= BLK.nx || b >= BLK.nz || x > 9) continue;
      const e = BLK.h[b * BLK.nx + a];
      if (e > 3.3 && e < 5.7) und[j * N + i] = 1;
    }
    const PS2 = qs.get("pids2") !== "0";
    const open = (q) => !und[q] && st[q * 4 + 1] > 0.5 && st[q * 4] <= 0.3;
    let cur = [];
    const PS3 = qs.get("pids3") !== "0";
    if (PS3) {
      const seen = new Uint8Array(NN);
      for (let q0 = 0; q0 < NN; q0++, q0 & 1023 || (yield)) {
        if (seen[q0] || !open(q0)) continue;
        const cp = [q0];
        seen[q0] = 1;
        let touch = false;
        for (let k = 0; k < cp.length; k++, k & 1023 || (yield)) {
          const q = cp[k], i = q % N, j = q / N | 0;
          for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
            const i2 = i + a, j2 = j + b;
            if (i2 < 0 || j2 < 0 || i2 >= N || j2 >= N) continue;
            const t = j2 * N + i2;
            if (und[t]) touch = true;
            else if (!seen[t] && open(t)) {
              seen[t] = 1;
              cp.push(t);
            }
          }
        }
        if (touch && cp.length < 60) for (const q of cp) und[q] = 1;
      }
    }
    if (qs.get("pidfix") !== "0") {
      const seen = new Uint8Array(NN);
      for (let q0 = 0; q0 < NN; q0++, q0 & 1023 || (yield)) {
        if (seen[q0] || und[q0] || open(q0)) continue;
        const cp = [q0];
        seen[q0] = 1;
        let touch = false;
        for (let k = 0; k < cp.length; k++, k & 1023 || (yield)) {
          const q = cp[k], i = q % N, j = q / N | 0;
          if (PS2 && !touch && k < 40) for (let y = -7; y <= 7 && !touch; y++) for (let x = -7; x <= 7; x++) {
            const i2 = i + x, j2 = j + y;
            if (i2 >= 0 && j2 >= 0 && i2 < N && j2 < N && und[j2 * N + i2] === 1) {
              touch = true;
              break;
            }
          }
          for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
            const i2 = i + a, j2 = j + b;
            if (i2 < 0 || j2 < 0 || i2 >= N || j2 >= N) continue;
            const t = j2 * N + i2;
            if (und[t]) {
              touch = true;
              continue;
            }
            if (!seen[t] && !open(t)) {
              seen[t] = 1;
              cp.push(t);
            }
          }
        }
        if (touch && cp.length < 40) for (const q of cp) und[q] = 2;
      }
      for (let q = 0; q < NN; q++, q & 2047 || (yield)) if (und[q]) und[q] = 1;
    }
    for (let q = 0; q < NN; q++, q & 2047 || (yield)) if (open(q)) {
      dist[q] = 0;
      src[q] = q;
    }
    const nb = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.414], [1, -1, 1.414], [-1, 1, 1.414], [-1, -1, 1.414]];
    for (let q = 0; q < NN; q++, q & 2047 || (yield)) if (und[q]) for (const [a, b] of (++yc & 511 || (yield), nb)) {
      const i = q % N + a, j = (q / N | 0) + b;
      if (i >= 0 && j >= 0 && i < N && j < N && open(j * N + i)) {
        cur.push(j * N + i);
        ring[j * N + i] = 1;
      }
    }
    let fr = cur.slice();
    while (fr.length) {
      const nx2 = [];
      for (const q of fr) for (const [a, b, w] of (++yc & 511 || (yield), nb)) {
        const i = q % N + a, j = (q / N | 0) + b;
        if (i < 0 || j < 0 || i >= N || j >= N) continue;
        const t = j * N + i;
        if (!und[t]) continue;
        const d = dist[q] + w * cs;
        if (d < dist[t] - 1e-4) {
          dist[t] = d;
          src[t] = src[q];
          nx2.push(t);
        }
      }
      fr = nx2;
      yield;
    }
    fr = cur.slice();
    const RM = qs.get("pids4") !== "0" && PS3 ? 14 : 7;
    for (let r = 2; r <= RM; r++) {
      const nx2 = [];
      for (const q of fr) for (const [a, b] of (++yc & 511 || (yield), nb)) {
        const i = q % N + a, j = (q / N | 0) + b;
        if (i < 0 || j < 0 || i >= N || j >= N) continue;
        const t = j * N + i;
        if (!ring[t] && open(t)) {
          ring[t] = r;
          nx2.push(t);
        }
      }
      fr = nx2;
      yield;
    }
    const use = new Uint8Array(NN);
    let cnt = 0;
    for (let q = 0; q < NN; q++, q & 2047 || (yield)) if (und[q] && src[q] >= 0 || ring[q]) {
      use[q] = 1;
      cnt++;
    }
    if (cnt < 20) {
      BL.pid = null;
      return;
    }
    const V5 = RM >= 14 && qs.get("pids5") !== "0";
    const nr = (q) => und[q] || ring[q] && ring[q] <= 2;
    const DF = V5 && qs.get("dirfix") !== "0";
    yield;
    const vid = new Int32Array(NN).fill(-1), pos = [], idx = [];
    for (let q = 0; q < NN; q++, q & 2047 || (yield)) if (use[q]) {
      vid[q] = pos.length / 3;
      const h = und[q] ? Math.min(0, st[src[q] * 4]) : st[q * 4];
      pos.push(BL.x0 + (q % N + 0.5) * cs, G.floorY + h - (V5 ? 0.012 + (DF && ring[q] > 2 ? 0.24 : 0) : ring[q] ? 6e-3 * ring[q] : 0), BL.z0 + ((q / N | 0) + 0.5) * cs);
    }
    for (let j = 0; j < N - 1; j++, j & 7 || (yield)) for (let i = 0; i < N - 1; i++) {
      const a = vid[j * N + i], b = vid[j * N + i + 1], c = vid[(j + 1) * N + i], d = vid[(j + 1) * N + i + 1];
      if (V5 && !DF && !(nr(j * N + i) && nr(j * N + i + 1) && nr((j + 1) * N + i) && nr((j + 1) * N + i + 1))) continue;
      if (a >= 0 && b >= 0 && c >= 0 && d >= 0) idx.push(a, c, b, b, c, d);
    }
    yield;
    let far = null;
    if (V5) {
      far = new Float32Array(NN).fill(99);
      let f2 = [];
      for (let q = 0; q < NN; q++, q & 2047 || (yield)) if (!use[q] && !open(q)) {
        far[q] = 0;
        f2.push(q);
      }
      for (let k = 1; k <= 6; k++) {
        const nx = [];
        for (const q of f2) for (const [a, b] of (++yc & 511 || (yield), nb)) {
          const i = q % N + a, j = (q / N | 0) + b;
          if (i < 0 || j < 0 || i >= N || j >= N) continue;
          const t = j * N + i;
          if (far[t] > k) {
            far[t] = k;
            nx.push(t);
          }
        }
        f2 = nx;
        yield;
      }
    }
    yield;
    const mkT = () => {
      const a = new Float32Array(NN * 4), t = new THREE.DataTexture(a, N, N, THREE.RGBAFormat, THREE.FloatType);
      t.minFilter = t.magFilter = THREE.NearestFilter;
      t.generateMipmaps = false;
      t.flipY = false;
      t.needsUpdate = true;
      return t;
    };
    const tS = mkT(), tT = mkT();
    for (let q = 0; q < NN; q++, q & 2047 || (yield)) if (use[q]) {
      tS.image.data[q * 4 + 1] = 1;
      tS.image.data[q * 4 + 2] = 1;
    }
    yield;
    const hide = `bool pidHide(vec3 fw){ vec3 cp = cameraPosition, d = fw - cp; float yt = uFY + 4.4; /* стільниця = тонка плита, не суцільний стовп */ if (cp.y > yt && fw.y < yt){ float r = fH(cp + d * ((yt - cp.y) / d.y)); if (r > 3.3) return true; }
        for (int k = 1; k <= 28; k++){ vec3 ps = cp + d * (float(k) / 29.0); float r = fH(ps); if (r > 0.3 && (r < 3.3 || r > 5.7) && r > ps.y - uFY) return true; } return false; }
      float sAt(ivec2 c){`;
    const vs = blMeshMat.vertexShader.replace("float sAt(ivec2 c){", hide).replace("vHide = furnHide(fwp) ? 1.0 : 0.0;", "vHide = pidHide(fwp) ? 1.0 : 0.0;");
    if (vs.indexOf("pidHide(fwp)") < 0 || vs.indexOf("bool pidHide") < 0) throw new Error("pid vs patch");
    yield;
    let fClean = blMeshMat.uniforms.tFurn;
    if (qs.get("pidfix") !== "0" && fClean.value) {
      const w = BLK.nx, h = BLK.nz, F2 = new Float32Array(fClean.value.image.data), seen = new Uint8Array(w * h), low = (q) => F2[q * 4] > 0.3 && F2[q * 4] <= 3.3;
      for (let q0 = 0; q0 < w * h; q0++, q0 & 1023 || (yield)) {
        if (seen[q0] || !low(q0)) continue;
        const cp = [q0];
        seen[q0] = 1;
        for (let k = 0; k < cp.length; k++, k & 1023 || (yield)) {
          const q = cp[k], i = q % w, j = q / w | 0;
          for (const [a, b] of (++yc & 511 || (yield), nb)) {
            const i2 = i + a, j2 = j + b;
            if (i2 < 0 || j2 < 0 || i2 >= w || j2 >= h) continue;
            const t2 = j2 * w + i2;
            if (!seen[t2] && low(t2)) {
              seen[t2] = 1;
              cp.push(t2);
            }
          }
        }
        if (cp.length < (PS2 ? 60 : 30)) for (const q of cp) F2[q * 4] = 0;
      }
      const t = new THREE.DataTexture(F2, w, h, THREE.RGBAFormat, THREE.FloatType);
      t.minFilter = t.magFilter = THREE.NearestFilter;
      t.generateMipmaps = false;
      t.flipY = false;
      t.needsUpdate = true;
      fClean = { value: t };
    }
    yield;
    const mat = new THREE.ShaderMaterial({ uniforms: Object.assign({}, blMeshMat.uniforms, { tFurn: fClean, tStat: { value: tS }, tTh: { value: tT }, tState: { value: tT }, tPid: { value: tT }, uPidOn: { value: V5 ? 1 : 0 } }), vertexShader: vs, fragmentShader: blMeshMat.fragmentShader, transparent: true, depthWrite: true, depthTest: true, side: THREE.DoubleSide });
    yield;
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(pos), 3));
    g.setIndex(new THREE.BufferAttribute(new Uint32Array(idx), 1));
    const m = new THREE.Mesh(g, mat);
    m.frustumCulled = false;
    m.renderOrder = 1401;
    m.visible = false;
    m.name = "nyPidStil";
    scene.add(m);
    yield;
    if (DF && blMeshMat.uniforms.tFurn.value) {
      const w = BLK.nx, h = BLK.nz, F2 = new Float32Array(blMeshMat.uniforms.tFurn.value.image.data), seen = new Uint8Array(w * h), on = (q) => F2[q * 4] > 0.3, inZ = (q) => {
        const i = Math.floor((BLK.x0 + (q % w + 0.5) * BLK.cell - BL.x0) / cs), j = Math.floor((BLK.z0 + ((q / w | 0) + 0.5) * BLK.cell - BL.z0) / cs);
        return i >= 0 && j >= 0 && i < N && j < N && (und[j * N + i] || ring[j * N + i] > 0);
      };
      for (let q0 = 0; q0 < w * h; q0++, q0 & 1023 || (yield)) {
        if (seen[q0] || !on(q0)) continue;
        const cp = [q0];
        seen[q0] = 1;
        for (let k = 0; k < cp.length; k++, k & 1023 || (yield)) {
          const q = cp[k], i = q % w, j = q / w | 0;
          for (const [a, b] of (++yc & 511 || (yield), nb)) {
            const i2 = i + a, j2 = j + b;
            if (i2 < 0 || j2 < 0 || i2 >= w || j2 >= h) continue;
            const t = j2 * w + i2;
            if (!seen[t] && on(t)) {
              seen[t] = 1;
              cp.push(t);
            }
          }
        }
        if (cp.length < 60 && cp.every(inZ)) for (const q of cp) F2[q * 4] = 0;
      }
      const tf = new THREE.DataTexture(F2, w, h, THREE.RGBAFormat, THREE.FloatType);
      tf.minFilter = tf.magFilter = THREE.NearestFilter;
      tf.generateMipmaps = false;
      tf.flipY = false;
      tf.needsUpdate = true;
      blMeshMat.uniforms.tFurn.value = tf;
    }
    if (V5) {
      blMeshMat.uniforms.tPid.value = tT;
      blMeshMat.uniforms.uPidOn.value = 0;
    }
    BL.pid = { V5, far, m, tT, use, und, src, dist, ring, RM, cells: cnt, first: true };
    return BL.pid;
  }
  function pidBlend(a, r, g, ring, RM) {
    const cap = Math.max(0, r - 0.04), k = Math.min(1, Math.max(0, (g - 0.85) / 0.13, (ring - (RM - 4)) / 3)), s = k * k * (3 - 2 * k);
    return a + (Math.min(a, cap) - a) * s;
  }
  function pidUpdate(pre) {
    let P = null;
    try {
      P = pidInit();
    } catch (e) {
      console.warn("pid", e);
      BL.pid = null;
    }
    if (!P) return;
    const N = BL.N, NN = N * N, cpu = BL.cpu, d = P.tT.image.data;
    let a = new Float32Array(NN), b = new Float32Array(NN);
    if (qs.get("pidseam") !== "0" && BL.maskBuf) {
      const m = BL.maskBuf, cs = BL.cs;
      if (!P.ed) {
        const e = P.ed = new Float32Array(NN).fill(99);
        let fr = [];
        for (let q = 0; q < NN; q++) if (P.und[q] && P.use[q]) {
          const i = q % N, j = q / N | 0;
          for (const [x, y] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
            const i2 = i + x, j2 = j + y, t = j2 * N + i2;
            if (i2 < 0 || j2 < 0 || i2 >= N || j2 >= N || !P.use[t]) {
              e[q] = 0.5;
              fr.push(q);
              break;
            }
          }
        }
        while (fr.length) {
          const nx = [];
          for (const q of fr) {
            if (e[q] > 5) continue;
            const i = q % N, j = q / N | 0;
            for (const [x, y] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
              const i2 = i + x, j2 = j + y, t = j2 * N + i2;
              if (i2 < 0 || j2 < 0 || i2 >= N || j2 >= N || !P.use[t]) continue;
              if (e[t] > e[q] + 1) {
                e[t] = e[q] + 1;
                nx.push(t);
              }
            }
          }
          fr = nx;
        }
      }
      let TH = null;
      if (qs.get("pids3") !== "0" && BL.th) {
        try {
          TH = P.thB || (P.thB = new Float32Array(NN * 4));
          if (pre) TH.set(pre);
          else {
            blThPass();
            renderer.readRenderTargetPixels(BL.th, 0, 0, N, N, TH);
          }
        } catch (e) {
          TH = null;
        }
      }
      P.th = !!TH;
      const hi = TH ? (q) => {
        const g = TH[q * 4 + 1], k2 = Math.min(1, Math.max(0, (g - 0.1) / 0.25)), r = P.ring[q];
        return Math.max(0, TH[q * 4] / Math.max(g, 0.35) * k2 * k2 * (3 - 2 * k2) - (P.RM < 14 && r > 3 ? 0.03 + 0.04 * (r - 3) : 0));
      } : (q) => {
        const g = m[q * 4 + 1];
        return Math.min(cpu[q] * g * g * (3 - 2 * g), (g * 4 + 0.5) * cs * 1.19);
      };
      for (let q = 0; q < NN; q++) if (P.use[q]) {
        if (!P.und[q]) {
          a[q] = hi(q);
          if (P.V5 && TH) {
            const w = Math.min(1, Math.max(0, (P.far[q] - 1) / 4)), r = TH[q * 4];
            a[q] = r + (a[q] - r) * w * w * (3 - 2 * w);
          }
          continue;
        }
        const s = P.src[q], dd = P.dist[q], lo = Math.min(cpu[s] * 0.5, 0.8) * Math.exp(-dd / 9), h = Math.max(lo, Math.min(hi(s), 3)), t = Math.min(1, P.ed[q] / 3.5);
        a[q] = (lo + (h - lo) * Math.exp(-(dd * dd) / 5)) * t * t * (3 - 2 * t);
      }
    } else for (let q = 0; q < NN; q++) if (P.use[q]) a[q] = P.und[q] ? Math.min(cpu[P.src[q]] * 0.5, 0.75) * Math.exp(-P.dist[q] / 9) : Math.min(cpu[q] * 0.5, 0.75);
    const PS2 = qs.get("pids2") !== "0";
    for (let it = 0; it < (PS2 ? 12 : 3); it++) {
      for (let q = 0; q < NN; q++) if (P.use[q]) {
        if (it > 2 && !P.und[q]) {
          b[q] = a[q];
          continue;
        }
        let s = 0, w = 0;
        const i = q % N, j = q / N | 0;
        for (let y = -1; y <= 1; y++) for (let x = -1; x <= 1; x++) {
          const i2 = i + x, j2 = j + y;
          if (i2 < 0 || j2 < 0 || i2 >= N || j2 >= N || !P.use[j2 * N + i2]) continue;
          const k2 = (x ? 1 : 2) * (y ? 1 : 2);
          s += k2 * a[j2 * N + i2];
          w += k2;
        }
        b[q] = s / w;
      }
      const t = a;
      a = b;
      b = t;
    }
    if (PS2 && !(P.V5 && P.th)) {
      for (let q = 0; q < NN; q++) if (P.use[q] && !P.und[q]) a[q] = P.th && P.RM >= 14 ? pidBlend(a[q], P.thB[q * 4], P.thB[q * 4 + 1], P.ring[q], P.RM) : P.th ? P.ring[q] > 3 ? Math.min(a[q], Math.max(0, P.thB[q * 4] - 0.03 - 0.04 * (P.ring[q] - 3))) : a[q] : Math.max(0, a[q] - 0.05 * P.ring[q]);
    }
    const k = P.first ? 1 : 0.6;
    P.first = false;
    for (let q = 0; q < NN; q++) if (P.use[q]) {
      d[q * 4] += (a[q] - d[q * 4]) * k;
      d[q * 4 + 1] = 1;
      if (P.V5 && P.th) {
        const rg = P.ring[q], w = P.und[q] ? 1 : Math.min(1, Math.max(0, (P.RM - rg) / (P.RM - 4))), f = Math.min(1, Math.max(0, (P.far[q] - 1) / 4)), g = P.thB[q * 4 + 1];
        d[q * 4 + 3] = w * w * (3 - 2 * w);
        if (!P.und[q]) d[q * 4 + 1] = g + (1 - g) * f;
        d[q * 4 + 2] = P.und[q] ? 0.55 * Math.min(1, P.dist[q] / 3) : 0;
      }
    }
    if (P.V5) blMeshMat.uniforms.uPidOn.value = P.th ? 1 : 0;
    P.tT.needsUpdate = true;
    P.m.visible = !!(BL.mesh && BL.mesh.visible);
  }
  const suOn = () => blMeshMat.uniforms.uSu.value > 0.5;
  function suWant() {
    return !!(BL.sucil && !BL.suFail && PAINT && BL.ok && BL.th && BLK && BLK.h && BL.mesh && blMeshMat.uniforms.tFurn.value);
  }
  function suReady() {
    return suCan() && (BL.capN === void 0 ? BL.on && (BL.mean >= 0.15 || BL.max >= 0.35) : BL.capN >= Math.min(0.2, blDep01(BL.dep01) * WPM) - 0.05);
  }
  function suPaintK() {
    return (BL.suAl === void 0 ? 1 : Math.ceil(BL.suAl * 3) / 3) * (!suWant() ? 1 : !BL.suLive ? 0 : BL.suG >= 1 ? 1 : Math.floor(blMeshMat.uniforms.uSuG.value * 3) / 3);
  }
  function suMask() {
    if (!BL.mesh) return;
    const w = suWant() && !BL.suLive;
    BL.mesh.geometry.setDrawRange(0, w ? 0 : Infinity);
    if (w) {
      if (BL.occ) BL.occ.visible = false;
      if (BL.pid) BL.pid.m.visible = false;
      if (BL.suMesh) BL.suMesh.visible = false;
    }
    if (BL.skirt && (w || BL.suLive && (BL.suG < 1 || BL.suAl < 1))) BL.skirt.visible = false;
  }
  function suTick() {
    const on = !!(BL.on || BL.melting || BL.mean > 2e-3), u = blMeshMat.uniforms;
    if (BL.suFade && BL.on) {
      BL.suFade = false;
      suOff();
    }
    if (BL.suLive && !on) BL.suFade = true;
    suMask();
    if (!BL.suLive) {
      BL.suFade = false;
      if (!BL.suJob && !BL.suKicked && suWant() && suReady()) {
        BL.suKicked = true;
        BL.lastRead = -1e9;
      }
      return;
    }
    const now = performance.now(), dts = Math.min(0.1, (now - BL.suGT) / 1e3), dt = dts / 0.8;
    if (BL.suM < 1) {
      BL.suM = Math.min(1, BL.suM + dts / BL.suDur);
      u.uSuM.value = BL.suM;
    }
    const tg = BL.suFade || BL.melting && BL.max < 0.35 ? 0 : 1;
    BL.suGT = now;
    BL.suG = tg > BL.suG ? Math.min(1, BL.suG + dt) : Math.max(tg, BL.suG - dt);
    u.uSuG.value = BL.suKt != null ? BL.suKt : BL.suG * BL.suG * (3 - 2 * BL.suG);
    const go = !BL.on && (BL.melting || BL.suFade) && BL.suThin < 0.15, al = BL.suAl === void 0 ? 1 : BL.suAl;
    BL.suAl = go ? Math.max(0, al - dts / 0.7) : Math.min(1, al + dts / 0.2);
    u.uSuA.value = BL.suAl;
    if (go && BL.suAl <= 0) {
      blMeltDone();
      BL.cpu.fill(0);
      suOff();
      BL.mesh.visible = false;
      for (const m of [BL.occ, BL.pid && BL.pid.m, BL.suMesh, BL.skirt, BL.proxy]) if (m) m.visible = false;
      try {
        paintUpdate(true);
      } catch (e) {
      }
      return;
    }
    if (BL.suFade) {
      if (BL.suG <= 0) {
        BL.suFade = false;
        suOff();
        BL.mesh.visible = false;
        if (BL.pid) BL.pid.m.visible = false;
        suMask();
        return;
      }
      BL.mesh.visible = true;
      if (BL.suMesh) BL.suMesh.visible = true;
    }
    const P = BL.paint, k = suPaintK();
    if (P && !BL.suFade && k !== BL.suPK) {
      BL.suPK = k;
      P.uOn.value = on ? k : 0;
      try {
        P.sp.updateVersion();
      } catch (e) {
      }
    }
  }
  const suCan = () => !!(BL.sucil && !BL.suFail && PAINT && BL.ok && BL.th && BLK && BLK.h && BL.mesh && blMeshMat.uniforms.tFurn.value);
  const suKeyNow = () => BL.mean.toFixed(3) + "|" + BL.max.toFixed(2) + "|" + (BL.capN || 0).toFixed(2);
  function suOff() {
    BL.suPY = null;
    BL.suAl = 1;
    blMeshMat.uniforms.uSuA.value = 1;
    BL.suM = 1;
    blMeshMat.uniforms.uSuM.value = 1;
    BL.suJob = null;
    BL.suKey = null;
    BL.suKicked = false;
    BL.suFade = false;
    const u = blMeshMat.uniforms;
    if (u.uSu.value < 0.5) return;
    u.uSu.value = 0;
    if (BL.ixS && BL.mesh && BL.mesh.geometry.index === BL.ixS) BL.mesh.geometry.setIndex(BL.ixDp ? BL.ixD : BL.ixB);
    BL.suSurf = null;
    BL.suLive = false;
    if (BL.suMesh) BL.suMesh.visible = false;
    const P = BL.pid;
    if (P) {
      u.uPidOn.value = P.th ? 1 : 0;
      P.m.visible = !!(BL.mesh && BL.mesh.visible);
    }
  }
  function suShow() {
    const u = blMeshMat.uniforms, P = BL.pid;
    u.uSu.value = 1;
    u.uSuThin.value = BL.capN === void 0 ? 1 : 0;
    if (!BL.suLive) {
      BL.suG = 0;
      BL.suGT = performance.now();
      BL.suPK = 0;
      u.uSuG.value = 0;
    }
    if (BL.occ) BL.occ.visible = false;
    if (BL.ixS && BL.mesh.geometry.index !== BL.ixS) BL.mesh.geometry.setIndex(BL.ixS);
    BL.suLive = true;
    BL.suSurf = BL.suS;
    u.uPidOn.value = 0;
    if (P) P.m.visible = false;
    BL.suMesh.visible = !!BL.mesh.visible;
    suMask();
  }
  function* suBuild() {
    const N = BL.N, NN = N * N, u = blMeshMat.uniforms, P = BL.pid;
    const mkT = (d, w, h) => {
      const t = new THREE.DataTexture(d, w, h, THREE.RGBAFormat, THREE.FloatType);
      t.minFilter = t.magFilter = THREE.NearestFilter;
      t.generateMipmaps = false;
      t.flipY = false;
      t.needsUpdate = true;
      return t;
    };
    BL.suPh = "static";
    if (!BL.su) BL.su = yield* suStaticG(BL.stat, N, P ? P.und : null);
    if (!BL.suThB) BL.suThB = new Float32Array(NN * 4);
    let nowR = yield 1;
    BL.suPh = "read";
    BL.suKey = suKeyNow();
    BL.suMean = BL.mean;
    BL.suMax = BL.max;
    BL.suCap = BL.capN || 0;
    const cpu = BL.cpu.slice();
    {
      let ok = null;
      if (!nowR) {
        const buf = BL.suThA || (BL.suThA = new Float32Array(NN * 4));
        blPx(BL.th, buf).then((r) => {
          ok = r;
        });
        while (ok === null && !nowR) nowR = yield 1;
        if (ok) {
          BL.suThA = BL.suThB;
          BL.suThB = buf;
        } else BL.suThA = null;
      }
      if (!ok) renderer.readRenderTargetPixels(BL.th, 0, 0, N, N, BL.suThB);
    }
    yield 1;
    BL.suPh = "update";
    const su = BL.su, U2 = yield* suUpdateG(su, BL.suThB, cpu, { x0: BL.x0, z0: BL.z0, cs: BL.cs });
    BL.suPh = "pack";
    const W = BLK.nx, H = BLK.nz, src = u.tFurn.value.image.data;
    if (!BL.suFm || BL.suFm.length !== src.length) BL.suFm = new Float32Array(src.length);
    const Fm = BL.suFm;
    for (let o = 0; o < src.length; o += 32768) {
      Fm.set(src.subarray(o, o + 32768), o);
      yield;
    }
    if (!BL.suMed) BL.suMed = new Float32Array(NN);
    const med = BL.suMed.fill(0);
    for (const p of su.planes) {
      for (let k = 0; k < p.w * p.h; ++k & 511 || (yield)) if (p.phi[k] > -2 && p.has[k]) med[(p.y0 + (k / p.w | 0)) * N + p.x0 + k % p.w] = p.med;
      yield;
    }
    for (let q = 0; q < W * H; ++q & 511 || (yield)) {
      const i = Math.floor((BLK.x0 + (q % W + 0.5) * BLK.cell - BL.x0) / BL.cs), j = Math.floor((BLK.z0 + ((q / W | 0) + 0.5) * BLK.cell - BL.z0) / BL.cs);
      if (i < 0 || j < 0 || i >= N || j >= N) continue;
      const m = med[j * N + i];
      if (m > 0 && Fm[q * 4] < m + 0.7) Fm[q * 4] = Math.min(Fm[q * 4], Math.max(0, m - 0.2));
    }
    for (let q = 0; q < W * H; ++q & 511 || (yield)) {
      const i = Math.floor((BLK.x0 + (q % W + 0.5) * BLK.cell - BL.x0) / BL.cs), j = Math.floor((BLK.z0 + ((q / W | 0) + 0.5) * BLK.cell - BL.z0) / BL.cs);
      Fm[q * 4 + 1] = i >= 0 && j >= 0 && i < N && j < N && su.zone[j * N + i] ? 1 : 0;
    }
    let nv2 = 0, ni = 0;
    for (const g of U2.geoB) {
      nv2 += g.phi.length;
      ni += g.idx.length;
    }
    yield;
    const pos = new Float32Array(nv2 * 3), nor = new Float32Array(nv2 * 3), phi = new Float32Array(nv2), base = new Float32Array(nv2), idx = new Uint32Array(ni);
    let ov = 0, oi = 0;
    for (const g of U2.geoB) {
      pos.set(g.pos, ov * 3);
      yield;
      nor.set(g.nor, ov * 3);
      phi.set(g.phi, ov);
      base.set(g.base, ov);
      yield;
      for (let k = 0; k < g.idx.length; ++k & 2047 || (yield)) idx[oi + k] = g.idx[k] + ov;
      ov += g.phi.length;
      oi += g.idx.length;
      yield;
    }
    if (!BL.ixS) {
      const all = [], A = U2.A, V = su.V, pv = su.phiV;
      for (let j = 0; j < N - 1; j++, yield) for (let i = 0; i < N - 1; i++) {
        const a = j * N + i, b = a + 1, cc = a + N, d = cc + 1;
        if (!(V[a] && V[b] && V[cc] && V[d]) && !((V[a] || A[a * 4 + 1]) && (V[b] || A[b * 4 + 1]) && (V[cc] || A[cc * 4 + 1]) && (V[d] || A[d * 4 + 1]) && Math.max(pv[a], pv[b], pv[cc], pv[d]) > -1)) continue;
        all.push(a, cc, b, b, cc, d);
      }
      BL.ixS = new THREE.BufferAttribute(new Uint32Array(all), 1);
    }
    const sync = yield 1;
    BL.suPh = "swap";
    if (!sync) while (BL.suLive && BL.suM < 1) yield 1;
    const tween = BL.suLive && !sync && !!BL.suA, PY = BL.suPY || /* @__PURE__ */ new Map(), y0 = new Float32Array(nv2);
    {
      let o = 0;
      for (const g of U2.geoB) {
        const prev = PY.get(g.pid);
        for (let v = 0; v < g.kk.length; v++) {
          const a = prev ? prev[g.kk[v]] : NaN;
          y0[o + v] = !tween ? g.pos[v * 3 + 1] : a === a ? a : g.base[v];
        }
        o += g.kk.length;
      }
    }
    BL.suPY = new Map(U2.geoB.map((g) => [g.pid, g.Y]));
    {
      let sum = 0, n = 0;
      for (const g of U2.geoB) {
        const seen = new Uint8Array(g.kk.length);
        for (let k = 0; k < g.idx.length; k++) {
          const v = g.idx[k];
          if (seen[v]) continue;
          seen[v] = 1;
          sum += Math.max(0, g.pos[v * 3 + 1] - g.base[v]);
          n++;
        }
      }
      u.uSuB.value = Math.min(0.6, n ? sum / n : 0);
    }
    const putT = (n, d, w, h) => {
      const t = u[n].value;
      if (t && t.image.width === w && t.image.height === h) {
        t.image.data.set(d);
        t.needsUpdate = true;
      } else {
        if (t) t.dispose();
        u[n].value = mkT(d === Fm ? d.slice() : d, w, h);
      }
    };
    {
      const a0 = tween ? BL.suA : U2.A;
      putT("tSu0", u.tSu0.value ? a0 : a0.slice(), N, N);
    }
    putT("tSu", U2.A, N, N);
    {
      const nowT = performance.now();
      BL.suDur = Math.min(2.5, Math.max(0.4, (nowT - (BL.suSwapT || 0)) / 1e3));
      BL.suSwapT = nowT;
      BL.suM = tween ? 0 : 1;
      u.uSuM.value = BL.suM;
    }
    putT("tSuTop", U2.eye.top, N, N);
    BL.suEye = U2.eye;
    putT("tSuD", U2.D, N, N);
    putT("tSuF", Fm, W, H);
    BL.suS = U2.surf;
    BL.suA = U2.A;
    BL.suInfo = U2.planeInfo;
    u.uSuY.value = su.yt;
    let fresh = false;
    const old = BL.suMesh && BL.suMesh.geometry;
    if (old && old.attributes.position.array.length >= pos.length && old.index.array.length >= idx.length) {
      old.index.array.fill(0);
      for (const [n, a] of [["position", pos], ["aN", nor], ["aPhi", phi], ["aBase", base], ["aY0", y0]]) {
        old.attributes[n].array.set(a);
        old.attributes[n].needsUpdate = true;
      }
      old.index.array.set(idx);
      old.index.needsUpdate = true;
    } else {
      const room = (a, w) => {
        const b = new a.constructor(Math.ceil(a.length / w * 1.35) * w);
        b.set(a);
        return b;
      };
      const geo = new THREE.BufferGeometry();
      geo.setAttribute("position", new THREE.BufferAttribute(room(pos, 3), 3));
      geo.setAttribute("aN", new THREE.BufferAttribute(room(nor, 3), 3));
      geo.setAttribute("aPhi", new THREE.BufferAttribute(room(phi, 1), 1));
      geo.setAttribute("aBase", new THREE.BufferAttribute(room(base, 1), 1));
      geo.setAttribute("aY0", new THREE.BufferAttribute(room(y0, 1), 1));
      geo.setIndex(new THREE.BufferAttribute(room(idx, 3), 1));
      if (!BL.suMesh) {
        const mat = BL.suMat || (BL.suMat = suMatNew());
        BL.suMesh = new THREE.Mesh(geo, mat);
        BL.suMesh.frustumCulled = false;
        BL.suMesh.renderOrder = 1401;
        BL.suMesh.name = "nySucil";
        BL.suMesh.visible = false;
        scene.add(BL.suMesh);
        fresh = true;
      } else {
        old.dispose();
        BL.suMesh.geometry = geo;
      }
    }
    if (fresh && !sync && renderer.compileAsync) {
      let ready = false;
      renderer.compileAsync(BL.suMesh, camera, scene).then(() => {
        ready = true;
      }, () => {
        ready = true;
      });
      while (!ready) yield 1;
    }
    suShow();
  }
  function suApply() {
    if (BL.suFade) return;
    if (!suCan()) return suOff();
    if (!BL.suLive && !suReady()) return;
    if (!BL.suJob) {
      const key = suKeyNow();
      if (key !== BL.suKey && !(BL.suLive && Math.abs(BL.mean - BL.suMean) < 0.04 && Math.abs(BL.max - BL.suMax) < 0.15 && Math.abs((BL.capN || 0) - BL.suCap) < 0.05)) {
        BL.suKey = key;
        BL.suJob = { g: suBuild(), max: 0, total: 0, frames: 0, t0: performance.now() };
      }
    }
    if (BL.suLive) suShow();
  }
  function suPump(budget) {
    const J = BL.suJob;
    if (!J) return;
    if (!suCan()) return suOff();
    try {
      const t0 = performance.now();
      let r, ws = 0, wp = "";
      do {
        const s0 = window.__suLog ? performance.now() : 0, ph = BL.suPh;
        r = J.g.next(budget === Infinity);
        if (window.__suLog) {
          const sd = performance.now() - s0;
          if (sd > ws) {
            ws = sd;
            wp = ph + ">" + BL.suPh;
          }
        }
      } while (!r.done && (budget === Infinity || r.value !== 1 && performance.now() - t0 < budget));
      const d = performance.now() - t0;
      if (window.__suLog) window.__suLog.push(["порція", t0, d, ws, wp]);
      J.max = Math.max(J.max, d);
      J.total += d;
      J.frames++;
      if (r.done) {
        BL.suJob = null;
        BL.suMs = J.total;
        if (budget !== Infinity) {
          BL.suStats = { maxSlice: J.max, total: J.total, frames: J.frames, wall: performance.now() - J.t0 };
          BL.suMaxAll = Math.max(BL.suMaxAll || 0, J.max);
          BL.suDone = (BL.suDone || 0) + 1;
        }
        suApply();
      }
    } catch (e) {
      console.warn("snih8", e);
      BL.suFail = true;
      suOff();
    }
  }
  function blStats() {
    const N = BL.N, buf = BL.buf, cpu = BL.cpu, st = BL.stat;
    let sum = 0, mx = 0;
    for (let q = 0; q < N * N; q++) {
      const v = buf[q * 4];
      cpu[q] = v;
      if (st[q * 4 + 1] > 0.5) {
        sum += v;
        if (v > mx) mx = v;
      }
    }
    BL.mean = sum / BL.exN;
    BL.max = mx;
    if (BL.su) {
      let s = 0, n = 0;
      for (const p of BL.su.planes) for (let k = 0; k < p.w * p.h; k++) if (p.m[k]) {
        s += cpu[(p.y0 + (k / p.w | 0)) * N + p.x0 + k % p.w];
        n++;
      }
      BL.suThin = n ? s / n : 0;
    }
  }
  function blLog(nm, t0) {
    if (window.__suLog) window.__suLog.push([nm, t0, performance.now() - t0]);
  }
  function blMeltDone() {
    BL.rdSeq = (BL.rdSeq | 0) + 1;
    BL.melting = false;
    BL.capN = void 0;
    BL.meltK = 1;
    for (const r of BL.rt) {
      const pr = renderer.getRenderTarget();
      renderer.setRenderTarget(r);
      renderer.clear();
      renderer.setRenderTarget(pr);
    }
    BL.mean = 0;
    BL.max = 0;
  }
  function blMeltEnd() {
    if (BL.melting && BL.mean < 3e-3) blMeltDone();
  }
  function blPx(rt, buf) {
    return new Promise((res) => {
      let done = false, tm = 0;
      const end = (ok) => {
        if (done) return;
        done = true;
        clearTimeout(tm);
        res(ok);
      };
      tm = setTimeout(() => end(false), 1e3);
      try {
        renderer.readRenderTargetPixelsAsync(rt, 0, 0, BL.N, BL.N, buf).then(() => end(true), () => end(false));
      } catch (e) {
        end(false);
      }
    });
  }
  function blSyncBack() {
    const t0 = performance.now();
    blRead();
    blMeltEnd();
    blLog("blRead:синхр", t0);
  }
  function blReadA() {
    const seq = BL.rdSeq = (BL.rdSeq | 0) + 1, len = BL.N * BL.N * 4, a = BL.bufA || (BL.bufA = new Float32Array(len)), wantTh = !!(BL.th && BL.pid !== null), th = wantTh ? BL.thRd || (BL.thRd = new Float32Array(len)) : null, t0 = performance.now();
    BL.rdBusy = 1;
    Promise.all([blPx(BL.rt[BL.cur], a), wantTh ? blPx(BL.th, th) : true]).then(([ok, okT]) => {
      blLog("читання", t0);
      if (!ok) BL.bufA = null;
      if (!okT) BL.thRd = null;
      if (seq !== BL.rdSeq) {
        BL.rdBusy = 0;
        return;
      }
      if (!ok || !okT) {
        BL.rdBusy = 0;
        blSyncBack();
        return;
      }
      const r0 = performance.now();
      BL.bufA = BL.buf;
      BL.buf = a;
      blStats();
      blLog("blRead:сума", r0);
      const steps = [["маска", maskUpdate], ["фарба", () => paintG(false)], ["пелена", () => pidUpdate(th)], ["su", () => {
        if (typeof suApply === "function") try {
          suApply();
        } catch (e) {
          console.warn("snih8", e);
          BL.suFail = true;
          suOff();
        }
      }]];
      let it = null;
      const next = () => {
        if (seq !== BL.rdSeq) {
          BL.rdBusy = 0;
          if (it && BL.paint) BL.paint.last = -1;
          return;
        }
        const [nm, f] = steps[0], r = performance.now();
        let end = true;
        try {
          if (!it) it = f();
          if (it && it.next) {
            let x;
            do
              x = it.next();
            while (!x.done && performance.now() - r < 4);
            end = x.done;
          }
        } catch (e) {
        }
        blLog("blRead:" + nm, r);
        if (end) {
          steps.shift();
          it = null;
        }
        if (steps.length) requestAnimationFrame(next);
        else {
          BL.rdBusy = 0;
          blMeltEnd();
        }
      };
      requestAnimationFrame(next);
    }).catch((e) => {
      BL.rdBusy = 0;
      console.warn("snih12", e);
    });
  }
  const suMatNew = () => new THREE.ShaderMaterial({ uniforms: blMeshMat.uniforms, vertexShader: SU_VS, fragmentShader: blMeshMat.fragmentShader, transparent: true, depthWrite: true, depthTest: true, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 });
  async function suSpark(sp) {
    const W = BL.warm;
    try {
      let host = null;
      scene.traverse((o) => {
        if (!host && o.accumulators && o.current) host = o;
      });
      const inst = host && [host.current, ...Object.values(host.current)].find((v) => v && typeof v.prepareProgramMaterial === "function"), old = sp.generator;
      if (!inst || !old || !sp.context || !sp.constructGenerator) {
        W.spark = "нема доступу";
        sp.updateGenerator();
        return;
      }
      sp.constructGenerator(sp.context);
      const neu = sp.generator;
      sp.generator = old;
      try {
        const { material } = inst.prepareProgramMaterial(neu);
        await blCompile(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material), blCam, new THREE.Scene(), BL.thA);
        W.spark = "ok";
      } finally {
        sp.generator = neu;
        sp.updateVersion();
      }
    } catch (e) {
      W.spark = String(e).slice(0, 120);
      sp.updateGenerator();
    }
  }
  function blCompile(obj, cam, scn, rt) {
    const pr = renderer.getRenderTarget();
    let p;
    try {
      renderer.setRenderTarget(rt);
      p = renderer.compileAsync(obj, cam, scn);
    } finally {
      renderer.setRenderTarget(pr);
    }
    return Promise.race([p, new Promise((r) => setTimeout(r, 4e3))]);
  }
  function blCalm() {
    const S2 = { inp: -1e9, ready: 0, flew: false, end: 0, ptr: /* @__PURE__ */ new Set(), key: /* @__PURE__ */ new Set() };
    const on = (e) => {
      const t = e.type;
      if (t === "blur") {
        S2.ptr.clear();
        S2.key.clear();
        return;
      }
      S2.inp = performance.now();
      if (t === "pointerdown") S2.ptr.add(e.pointerId);
      else if (t === "pointerup" || t === "pointercancel") S2.ptr.delete(e.pointerId);
      else if (t === "keydown") S2.key.add(e.code);
      else if (t === "keyup") S2.key.delete(e.code);
    };
    const EV = ["pointermove", "pointerdown", "pointerup", "pointercancel", "keydown", "keyup", "wheel", "touchstart", "touchmove", "blur"];
    for (const e of EV) addEventListener(e, on, { capture: true, passive: true });
    const tick = () => {
      const A = window.__app, now = performance.now(), cl = document.documentElement.classList;
      if (!A || !cl.contains("ready")) return;
      if (!S2.ready) S2.ready = now;
      if (A.intro().flying) {
        S2.flew = true;
        S2.end = 0;
      } else if (!S2.end && (S2.flew || cl.contains("signoff-in") || now - S2.ready > 3e4)) S2.end = now;
    };
    tick();
    const tm = setInterval(tick, 250);
    return {
      after: () => !!S2.end && performance.now() - S2.end >= 8e3 && !window.__app.intro().flying,
      busy: () => S2.ptr.size > 0 || S2.key.size > 0 || performance.now() - S2.inp < 1e3,
      off: () => {
        clearInterval(tm);
        for (const e of EV) removeEventListener(e, on, { capture: true });
      }
    };
  }
  async function blWarm() {
    if (BL.warm || !PAINT || !renderer.compileAsync || qs.get("prohriv") === "0") return;
    const W = BL.warm = { steps: [], done: false, skip: false, spark: null };
    const off = () => !(BL.on || BL.melting || BL.depPend || BL.pend || BL.ok === false), nap = (t) => new Promise((r) => setTimeout(r, t)), calm = blCalm();
    let forced = false;
    const gate = async (ms = 250, go) => {
      await nap(ms);
      while (!calm.after()) {
        if (!off()) throw 0;
        await nap(250);
      }
      forced = !!go;
      for (const t = performance.now(); !go && calm.busy(); ) {
        if (performance.now() - t >= 2e4) {
          forced = true;
          break;
        }
        if (!off()) throw 0;
        await nap(250);
      }
      if (!off()) throw 0;
    };
    const step2 = async (nm, f, ms, go) => {
      await gate(ms, go);
      const t0 = performance.now();
      let p;
      try {
        p = f();
      } catch (e) {
        W.steps.push([nm, -1, String(e).slice(0, 80), Math.round(t0)]);
        return;
      }
      const sync = performance.now() - t0;
      blLog("прогрів:" + nm, t0);
      try {
        await p;
      } catch (e) {
      }
      W.steps.push([nm, +sync.toFixed(1), Math.round(performance.now() - t0), Math.round(t0)]);
    };
    const blChunks = async (nm, ready, gen, done, fail) => {
      let g = null, go = false;
      for (let fin = false, k = 0; !fin && !ready(); k++) await step2(nm, () => {
        if (ready()) return;
        g = g || gen();
        const r = performance.now();
        BL.blRun = true;
        try {
          do
            fin = g.next().done;
          while (!fin && performance.now() - r < 3);
        } catch (e) {
          fin = true;
          fail();
          throw e;
        } finally {
          BL.blRun = false;
          if (fin) done();
        }
        go = go || forced;
      }, k ? 30 : 250, go);
    };
    try {
      for (let k = 0; k < 120 && !G.ready; k++) {
        if (!off()) throw 0;
        await nap(500);
      }
      if (!G.ready) return;
      if (BL.ok === null) {
        await step2("частинки", () => {
          gpEnsure();
        });
        if (BLK === void 0) loadBlk();
        for (let k = 0; k < 240 && BLK === "loading"; k++) {
          if (!off()) throw 0;
          await nap(250);
        }
        if (BLK === "loading" || !gpEnsure()) return;
        await blChunks("blInit", () => BL.ok !== null, () => BL.blG || (BL.blG = blInitG()), () => {
          BL.blG = null;
        }, () => {
          BL.ok = false;
        });
      }
      if (!BL.ok) return;
      await step2("thBS", () => {
        if (!BL.thBS) {
          BL.thBS = new THREE.Scene();
          BL.thBS.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), blBlurMat));
        }
      });
      const off1 = (nm, sc, rt) => step2(nm, () => sc ? blCompile(sc, blCam, sc, rt) : null), on1 = (nm, o) => step2(nm, () => o ? blCompile(o, camera, scene, null) : null);
      await off1("sim", blScene, BL.rt[0]);
      await off1("dep", BL.depScene, BL.dep);
      await off1("th", BL.thScene, BL.thA);
      await off1("blur", BL.thBS, BL.th);
      await off1("часточки-сим", GP.scene, BL.rt[0]);
      await on1("часточки", GP.pts);
      await on1("шар", BL.mesh);
      await on1("окл", BL.occ);
      await on1("спідниця", BL.skirt);
      await on1("коридор", BL.kor);
      await on1("коридор-сніг", BL.korF);
      if (BL.pid === void 0) await blChunks("пелена-дані", () => BL.pid !== void 0, () => BL.pidG || (BL.pidG = pidInitG()), () => {
        BL.pidG = null;
      }, () => {
        BL.pid = null;
      });
      await on1("пелена-шар", BL.pid && BL.pid.m);
      await on1("покривало", new THREE.Mesh(new THREE.PlaneGeometry(1, 1), BL.suMat || (BL.suMat = suMatNew())));
      await step2("око", () => {
        pvInit();
        PV.mesh.visible = false;
        return Promise.all([blCompile(PV.mesh, camera, scene, null), blCompile(PV.sc, blCam, PV.sc, PV.rt)]);
      });
      await step2("фарба", () => {
        BL.warming = true;
        paintInit();
        return new Promise((r) => {
          let n = 0;
          const w = () => BL.paintBusy && ++n < 100 ? setTimeout(w, 50) : r();
          w();
        });
      });
      W.done = true;
    } catch (e) {
      if (e === 0) W.skip = true;
      else W.err = String(e).slice(0, 160);
    } finally {
      BL.warming = false;
      calm.off();
    }
  }
  function blRead() {
    const N = BL.N;
    BL.rdSeq = (BL.rdSeq | 0) + 1;
    renderer.readRenderTargetPixels(BL.rt[BL.cur], 0, 0, N, N, BL.buf);
    blStats();
    try {
      maskUpdate();
    } catch (e) {
    }
    try {
      paintUpdate(false);
    } catch (e) {
    }
    try {
      pidUpdate();
    } catch (e) {
    }
    if (typeof suApply === "function") try {
      suApply();
    } catch (e) {
      console.warn("snih8", e);
      BL.suFail = true;
      suOff();
    }
  }
  function blPost(sP, vN, dt) {
    const t0 = performance.now();
    if (BL.dep01 && BL.capN !== void 0) blRamp(dt);
    if (BL.on) blDeposit(sP, vN, dt);
    blPass(dt, BL.on, BL.melting, 1);
    blPass(dt, false, BL.melting, 0);
    blPass(dt, false, BL.melting, 0);
    blThPass();
    BL.t += dt;
    if (BL.mesh) {
      const v = BL.on || BL.melting || BL.mean > 2e-3;
      BL.mesh.visible = v;
      BL.occ.visible = v && !BL.suLive;
      if (BL.pid) BL.pid.m.visible = v && !BL.suLive;
      if (BL.suMesh) BL.suMesh.visible = v && !!BL.suLive;
      if (BL.skirt) BL.skirt.visible = v;
      if (BL.proxy) BL.proxy.visible = v && /[?&]snowproxy=1/.test(location.search);
      if (typeof suMask === "function") suMask();
    }
    if (!BL.rdBusy && BL.t - BL.lastRead > (!BL.on && BL.melting ? 1 : 2)) {
      BL.lastRead = BL.t;
      blReadA();
    }
    BL.ms = BL.ms * 0.9 + (performance.now() - t0) * 0.1;
  }
  function blOn(on) {
    if (on) {
      if (!blInit()) return false;
      try {
        paintInit();
      } catch (e) {
      }
      try {
        if (BL.wind === 1) winSync();
        else blRMap();
      } catch (e) {
      }
      BL.on = true;
      BL.melting = false;
      BL.fresh = true;
      return true;
    }
    if (BL.ok) {
      BL.on = false;
      BL.melting = BL.mean > 3e-3;
    }
    return true;
  }
  function blReset() {
    if (!BL.ok) return;
    BL.capN = void 0;
    BL.meltK = 1;
    BL.on = false;
    BL.melting = false;
    BL.manual = false;
    BL.lvl = false;
    const pr = renderer.getRenderTarget();
    for (const t of [BL.rt[0], BL.rt[1], BL.dep]) {
      renderer.setRenderTarget(t);
      renderer.setClearColor(0, 0);
      renderer.clear(true, false, false);
    }
    renderer.setRenderTarget(pr);
    BL.rdSeq = (BL.rdSeq | 0) + 1;
    BL.suThin = 0;
    BL.cpu.fill(0);
    BL.mean = 0;
    BL.max = 0;
    try {
      paintUpdate(true);
    } catch (e) {
    }
    BL.steps = 0;
    BL.liftA = 0;
    if (BL.mesh) {
      BL.mesh.visible = false;
      BL.occ.visible = false;
      if (BL.suLive) {
        BL.suFade = true;
        BL.suJob = null;
        BL.suGT = performance.now();
      } else suOff();
      if (BL.pid) BL.pid.m.visible = false;
      if (BL.suMesh) BL.suMesh.visible = false;
      BL.suKey = null;
      if (BL.skirt) BL.skirt.visible = false;
      if (BL.proxy) BL.proxy.visible = false;
    }
  }
  function blTo(sec) {
    if (!BL.on) {
      BL.capN = void 0;
      blOn(true);
    }
    if (!BL.ok || !BL.rt || !BL.rt[0]) return { pending: true };
    const n = Math.round(sec / 0.05);
    for (let k = 0; k < n; k++) gpStep(0.05);
    blRead();
    return { mean: +BL.mean.toFixed(4), max: +BL.max.toFixed(3), steps: BL.steps };
  }
  function blHeat() {
    const N = BL.N, cv = document.createElement("canvas");
    cv.width = cv.height = N;
    const g = cv.getContext("2d"), im = g.createImageData(N, N), mx = blSimMat.uniforms.uSmax.value;
    blRead();
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const q = j * N + i, o = ((N - 1 - j) * N + i) * 4, v = BL.stat[q * 4 + 1] > 0.5 ? clamp(BL.cpu[q] / mx, 0, 1) : -1;
      if (v < 0) {
        im.data[o] = im.data[o + 1] = im.data[o + 2] = 30;
      } else {
        im.data[o] = 255 * clamp(v * 2, 0, 1);
        im.data[o + 1] = 255 * (v < 0.5 ? v * 2 : 2 - v * 2) * 0.9;
        im.data[o + 2] = 255 * clamp(1 - v * 2, 0, 1);
      }
      im.data[o + 3] = 255;
    }
    g.putImageData(im, 0, 0);
    return cv.toDataURL("image/png");
  }
  function blCell(x, z) {
    const cx = Math.floor((x - BL.x0) / BL.cs), cz = Math.floor((z - BL.z0) / BL.cs);
    return cx >= 0 && cz >= 0 && cx < BL.N && cz < BL.N ? cz * BL.N + cx : -1;
  }
  function blS(x, z) {
    if (!BL.ok || !BL.cpu) return 0;
    const q = blCell(x, z);
    return q >= 0 && BL.stat[q * 4 + 1] > 0.5 ? Math.max(0, (BL.suSurf && !isNaN(BL.suSurf[q]) ? BL.suSurf[q] : BL.stat[q * 4] + BL.cpu[q]) - BL.stat[q * 4]) : 0;
  }
  function blTop(x, z) {
    const q = blCell(x, z);
    if (q < 0 || BL.stat[q * 4 + 1] < 0.5) return null;
    return G.floorY + (BL.suSurf && !isNaN(BL.suSurf[q]) ? BL.suSurf[q] : BL.stat[q * 4] + BL.cpu[q]);
  }
  const R_DUST = 3e-4, R_A = 0.015, R_LAM = 4, R_TOP = 0.01;
  function blRMap() {
    if (!BL.ok || !BL.stat || !BL.Rbuf) return;
    {
      const w0 = GP.mP && GP.mP.uniforms.uWinR ? GP.mP.uniforms.uWinR.value : null, key = BL.wind + "|" + BL.winSrc + "|" + (w0 ? w0.x.toFixed(2) + w0.y.toFixed(2) + w0.z.toFixed(2) + w0.w.toFixed(2) : "");
      if (key === BL.rKey) return;
      BL.rKey = key;
    }
    const N = BL.N, st = BL.stat, cs = BL.cs, R = BL.Rbuf, win = BL.wind === 1, closed = BL.winSrc === "closed";
    R.fill(0);
    const wr = GP.mP && GP.mP.uniforms.uWinR ? GP.mP.uniforms.uWinR.value : null, z0 = wr ? wr.x : 3, z1 = wr ? wr.y : 4, ym = wr ? (wr.z + wr.w) / 2 : 1, zc = (z0 + z1) / 2, xw = (z) => 25.0593 + 0.06338 * z - 0.02607 * ym;
    const ok = (i, j) => i >= 0 && j >= 0 && i < N && j < N && st[(j * N + i) * 4 + 1] > 0.5;
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const v = j * N + i;
      if (st[v * 4 + 1] < 0.5) continue;
      let x = BL.x0 + (i + 0.5) * cs, z = BL.z0 + (j + 0.5) * cs;
      const Hc = st[v * 4];
      if (!KOROLD && x < -4.2 && korCell(x, z)) x = -3.2;
      let r = 0, cap = Hc > 0.3 ? 0.6 : 0;
      let wall = false;
      for (const [a, b] of [[2, 0], [-2, 0], [0, 2], [0, -2]]) if (!ok(i + a, j + b)) {
        wall = true;
        break;
      }
      if (win) {
        if (closed) {
          R[v * 4] = 0;
          R[v * 4 + 1] = cap;
          continue;
        }
        const dz = z < z0 ? z0 - z : z > z1 ? z - z1 : 0, d = Math.hypot(x - xw(Math.min(Math.max(z, z0), z1)), dz);
        r = R_A * Math.exp(-d / (Hc > 0.3 ? 2.5 : R_LAM));
        let sh = 1;
        {
          const dx = xw(zc) - x, dzz = zc - z, L = Math.hypot(dx, dzz) || 1;
          for (let t = cs; t <= 1.5; t += cs * 0.8) {
            const ii = Math.floor((x + dx / L * t - BL.x0) / cs), jj = Math.floor((z + dzz / L * t - BL.z0) / cs);
            if (ii < 0 || jj < 0 || ii >= N || jj >= N) break;
            const w = jj * N + ii;
            if (st[w * 4 + 1] > 0.5 && st[w * 4] > Hc + 0.3) {
              sh = 2.5;
              break;
            }
          }
        }
        r = r * Math.max(Hc > 0.3 ? 1 : sh, wall ? 1.6 : 1) + (Hc > 0.3 ? 0 : R_DUST);
        if (Hc > 0.3 && d < 6) cap = 1;
      } else {
        r = R_TOP * (wall ? 1.3 : 1);
      }
      R[v * 4] = r;
      R[v * 4 + 1] = cap;
    }
    blShape(R, st, N, cs, ok);
    BL.tR.needsUpdate = true;
  }
  function blShape(R, st, N, cs, ok) {
    let a = new Float32Array(N * N), b = new Float32Array(N * N);
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const v = j * N + i;
      if (!ok(i, j)) continue;
      const low = st[v * 4] <= 0.3;
      for (const [p, q] of [[2, 0], [-2, 0], [0, 2], [0, -2]]) if (!ok(i + p, j + q) || low && st[((j + q) * N + i + p) * 4] > 0.3) {
        a[v] = 1;
        break;
      }
    }
    for (let it = 0; it < 4; it++) {
      const dx = it & 1 ? 0 : 1, dy = 1 - dx;
      for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
        let s = 0;
        for (let k2 = -8; k2 <= 8; k2++) {
          const x = clamp(i + k2 * dx, 0, N - 1), y = clamp(j + k2 * dy, 0, N - 1);
          s += a[y * N + x];
        }
        b[j * N + i] = s / 17;
      }
      const t = a;
      a = b;
      b = t;
    }
    const h = (i, j) => {
      const s = Math.sin(i * 127.1 + j * 311.7) * 43758.5453;
      return s - Math.floor(s);
    }, vn = (x, y) => {
      const i = Math.floor(x), j = Math.floor(y);
      let f = x - i, g = y - j;
      f = f * f * (3 - 2 * f);
      g = g * g * (3 - 2 * g);
      return (h(i, j) * (1 - f) + h(i + 1, j) * f) * (1 - g) + (h(i, j + 1) * (1 - f) + h(i + 1, j + 1) * f) * g;
    };
    let sum = 0, n = 0;
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const v = j * N + i;
      if (!ok(i, j)) continue;
      const x = BL.x0 + (i + 0.5) * cs, z = BL.z0 + (j + 0.5) * cs, w = 0.7 + 0.35 * Math.min(1, a[v] * 3) + 0.7 * (0.65 * vn(x / 7, z / 7) + 0.35 * vn(x / 3.2 + 17, z / 3.2 + 5) - 0.5);
      R[v * 4 + 2] = w;
      if (st[v * 4] <= 0.3) {
        sum += w;
        n++;
      }
    }
    const k = n ? 0.92 * n / sum : 1;
    for (let v = 0; v < N * N; v++) if (R[v * 4 + 2] > 0) R[v * 4 + 2] = clamp(R[v * 4 + 2] * k, 0.6, 1.15);
  }
  function winSync0() {
    try {
      const V = window.__vikno20;
      if (!V || !V.leaf || !GP.mP || !GP.mP.uniforms.uWinR) return false;
      if (V.open === false || V.open === 0) {
        GP.mP.uniforms.uWinR.value.set(0, 0.1, 500, 501);
        BL.winSrc = "closed";
        return true;
      }
      V.root.updateMatrixWorld(true);
      const b = new THREE.Box3().setFromObject(V.leaf);
      if (b.isEmpty()) return false;
      const hp2 = new THREE.Vector3();
      V.leaf.getWorldPosition(hp2);
      const ang = +(new URLSearchParams(location.search).get("v20ang") || 35) * Math.PI / 180, ca = Math.max(0.3, Math.cos(ang));
      const zf = Math.abs(b.min.z - hp2.z) > Math.abs(b.max.z - hp2.z) ? b.min.z : b.max.z, sg = Math.sign(zf - hp2.z) || 1, Lw = Math.abs(zf - hp2.z) / ca, zfar = hp2.z + sg * Lw, z0 = Math.min(zf, zfar), z1 = Math.max(zf, zfar);
      {
        const w = Math.max(z1 - z0, 1), za = sg > 0 ? z0 : z1 - w, zb = sg > 0 ? z0 + w : z1;
        GP.mP.uniforms.uWinR.value.set(za + 0.05, zb - 0.05, b.min.y + 0.1, b.max.y - 0.1);
      }
      BL.winSrc = "vikno20-slit";
      BL.winSlit = [z0, z1, b.min.y, b.max.y];
      return true;
    } catch (e) {
      return false;
    }
  }
  function blClick(ev) {
    try {
      if (!BL.ok || !(BL.on || BL.mean > 2e-3) || ev.target !== renderer.domElement) return;
      const r = renderer.domElement.getBoundingClientRect(), nd = new THREE.Vector2((ev.clientX - r.left) / r.width * 2 - 1, -((ev.clientY - r.top) / r.height) * 2 + 1), rc = new THREE.Raycaster();
      rc.setFromCamera(nd, camera);
      const o = rc.ray.origin, d = rc.ray.direction;
      for (let t = 0.3; t < 60; t += 0.12) {
        const x = o.x + d.x * t, y = o.y + d.y * t, z = o.z + d.z * t, top = blTop(x, z);
        if (top === null) continue;
        if (y <= top) {
          const q = blCell(x, z);
          if (BL.cpu[q] > 0.03) {
            BL.pit = { x, z, y: top - 0.45, t: 0.5 };
            spray(x, top + 0.05, z, 30, 3.5, 1);
          }
          return;
        }
      }
    } catch (e) {
    }
  }
  function winSync() {
    const r = winSync0();
    try {
      blRMap();
    } catch (e) {
      console.warn("blRMap", e);
    }
    return r;
  }
  const SNOWTEST = (() => {
    const v = qs.get("snowtest");
    return v === null ? null : Math.max(0, Math.min(1, +v || 0));
  })();
  function blSnowTestTick() {
    if (BL.stDone) return;
    if (BL.ok === false) {
      BL.stDone = 1;
      return;
    }
    if (!blInit()) return;
    BL.manual = true;
    if (!BL.on && !blOn(true)) return;
    if (!BL.rt || !BL.rt[0]) return;
    BL.amount = SNOWTEST;
    BL.capN = void 0;
    for (let k = 0; k < 14; k++) blPass(10, true, false, 0);
    for (let k = 0; k < 60; k++) blPass(0.05, false, false, 0);
    blThPass();
    blRead();
    if (BL.mesh) {
      BL.mesh.visible = true;
      BL.occ.visible = true;
      if (BL.skirt) BL.skirt.visible = true;
    }
    BL.stDone = 1;
    console.log("snowtest", SNOWTEST, "mean", BL.mean, "max", BL.max);
  }
  function blPendTick() {
    if (!BL.pend || BL.ok === false) return;
    if (!blInit()) return;
    BL.pend = false;
    blOn(true);
    if (BL.pendT) {
      const tt = BL.pendT;
      BL.pendT = 0;
      try {
        blTo(tt);
      } catch (e) {
        console.warn("blTo", e);
      }
    }
  }
  const PV = { G: 0, off: 0, th: 0, qr: -1, dT: 0, first: true, x: null, z: null, busy: 0, vis: false, dep: -9, mv: null, rq: -1, rAt: -1e9, hot: -1e9 };
  const pvTopMat = new THREE.ShaderMaterial({
    uniforms: { tTh: THU, tPid: blMeshMat.uniforms.tPid, uPidOn: blMeshMat.uniforms.uPidOn, tStat: blMeshMat.uniforms.tStat, uSu: blMeshMat.uniforms.uSu, tSuTop: blMeshMat.uniforms.tSuTop, uDp: DPU, uN: blMeshMat.uniforms.uN, uCs: blMeshMat.uniforms.uCs, uSO: blMeshMat.uniforms.uSO },
    vertexShader: blVS,
    depthTest: false,
    depthWrite: false,
    fragmentShader: `precision highp float; uniform sampler2D tTh, tPid, tStat, tSuTop; uniform float uDp, uPidOn, uCs, uSu; uniform vec2 uSO;
      void main(){ ivec2 c = ivec2(gl_FragCoord.xy); if (uSu > 0.5){ gl_FragColor = vec4(texelFetch(tSuTop, c, 0).rgb, 1.0); return; } vec2 t = texelFetch(tTh, c, 0).rg; if (uPidOn > 0.5){ vec4 q = texelFetch(tPid, c, 0); vec2 m = mix(t, q.rg, q.a); t = uDp > 0.5 ? max(t, m) : m; }
        vec2 st = texelFetch(tStat, c, 0).rg; vec2 p = (vec2(c) + 0.5) * uCs + uSO; float ok = step(0.5, st.g) * smoothstep(${(5 * CMU).toFixed(4)}, ${(8 * CMU).toFixed(4)}, t.r) * smoothstep(0.25, 0.4, t.g);
        if (st.r > 0.3 && (uDp < 0.5 || t.r < 0.7)) ok = 0.0; if (dot(p - vec2(-4.62, 10.95), vec2(-0.9856, 0.169)) > 0.12) ok = 0.0; /* коридор: там свій сніг */
        gl_FragColor = vec4(st.r + t.r * ok, st.r, ok, 1.0); }`
  });
  const pvMat = new THREE.ShaderMaterial({
    uniforms: { tTop: { value: null }, tLight: blMeshMat.uniforms.tLight, uLumRef: blMeshMat.uniforms.uLumRef, uRec: RECU, uN: blMeshMat.uniforms.uN, uCs: blMeshMat.uniforms.uCs, uSO: blMeshMat.uniforms.uSO, uFY: blMeshMat.uniforms.uFY, uNear: { value: 1.5 }, uT: { value: 0 }, uSu: blMeshMat.uniforms.uSu, uSuG: blMeshMat.uniforms.uSuG },
    transparent: true,
    depthTest: false,
    depthWrite: false,
    side: THREE.DoubleSide,
    vertexShader: `varying vec3 vD; void main(){ vec2 n = position.xy; vD = transpose(mat3(viewMatrix)) * vec3((n.x + projectionMatrix[2][0]) / projectionMatrix[0][0], (n.y + projectionMatrix[2][1]) / projectionMatrix[1][1], -1.0); gl_Position = vec4(n, 0.0, 1.0); }`,
    fragmentShader: `precision highp float; varying vec3 vD; uniform sampler2D tTop, tLight; uniform vec3 uRec; uniform float uLumRef, uN, uCs, uFY, uNear, uT, uSu, uSuG; uniform vec2 uSO;
      float h31(vec3 p){ p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yzx + 33.33); return fract((p.x + p.y) * p.z); }
      float n3(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(mix(h31(i), h31(i + vec3(1, 0, 0)), f.x), mix(h31(i + vec3(0, 1, 0)), h31(i + vec3(1, 1, 0)), f.x), f.y), mix(mix(h31(i + vec3(0, 0, 1)), h31(i + vec3(1, 0, 1)), f.x), mix(h31(i + vec3(0, 1, 1)), h31(i + vec3(1, 1, 1)), f.x), f.y), f.z); }
      vec3 top(vec2 xz){ return texture2D(tTop, (xz - uSO) / (uCs * uN)).rgb; }
      float suSd(vec3 p){ vec3 h = top(p.xz); float y = p.y - uFY; return max(h.r - y, y >= h.b - 0.05 ? h.g - y : -99.0); }
      float emb(vec3 p, vec3 l){ return n3(p) - n3(p + l); } /* рельєф зерна: різниця шуму вздовж світла */
      void main(){ float k = length(vD); vec3 d = vD / k, o = cameraPosition; vec3 h0 = top(o.xz); float eye = uSu > 0.5 ? max(smoothstep(-0.05, -0.01, suSd(o)), smoothstep(-0.06, 0.06, suSd(o + vD * uNear)) * smoothstep(-0.34, -0.26, suSd(o))) * step(0.999, uSuG) : h0.b * smoothstep(-0.05, -0.01, h0.r - (o.y - uFY)); if (eye < 0.01) discard; /* око в повітрі: поверхню впритул малює сама сітка */
        const int NS = 18; float t = 0.0, len = 0.0, glow = 0.0, wsum = 0.0; float jit = h31(vec3(gl_FragCoord.xy, 1.0)) - 0.5;
        for (int i = 0; i < NS; i++){ float dt = 0.10 + 0.05 * float(i); float tm = t + dt * (0.5 + 0.35 * jit); vec3 p = o + d * tm; vec3 h = top(p.xz); float y = p.y - uFY;
          if (uSu > 0.5){ float up = max(max(h.r, h.g) - y, 0.0), tr = exp(-t * 0.95); glow += tr * dt * exp(-up * 0.34); wsum += tr * dt; t += dt; if (t > 6.0) break; continue; } /* без виходів у повітря: колір гладкий, дірок нема */
          if (y < h.g) { len += 1.5; wsum += 0.05; break; } /* під ногами тверде: снігу видно до нього */
          float w = h.b * smoothstep(-0.05, 0.05, h.r - y); if (w < 0.02 && i > 2) break; /* вийшли на повітря */
          float tr = exp(-len * 0.95), up = max(h.r - y, 0.0); glow += w * tr * dt * exp(-up * 0.34); wsum += w * tr * dt; len += w * dt; t += dt; if (len > 6.0) break; }
        float a = uSu > 0.5 ? eye : (1.0 - exp(-len * 0.95)) * eye; /* видно на ~12 см, далі тоне */ if (a < 0.004) discard;
        float lit = glow / max(wsum, 1e-4), up = d.y * 0.5 + 0.5; /* 1 = світло з поверхні, 0 = глибина */
        vec3 L = normalize(vec3(0.55, 0.80, 0.12)), e = o + d * 0.62, e2 = o + d * 1.35; /* дві стінки снігу навколо ока, ~10 і ~23 см: стоять у кімнаті, при русі пливуть повз */
        float clod = emb(e * 2.6, L * 0.55) + emb(e2 * 2.0 + 9.0, L * 0.5) * 0.7;
        float gr = emb(e * 15.0, L * 0.6) * 0.40 + (n3(e * 42.0) - 0.5) * 0.55 + (n3(e * 105.0 + 3.0) - 0.5) * 0.70 + (n3(e * 230.0) - 0.5) * 0.55;
        float por = smoothstep(0.50, 0.95, n3(e * 11.0) * 0.6 + n3(e * 27.0) * 0.4) * 0.45; /* порожнини між грудками: світяться синім */
        vec3 deep = vec3(0.33, 0.45, 0.62), shal = vec3(0.93, 0.96, 1.0); float m = clamp(lit * 0.68 + 0.62 * up - 0.04, 0.0, 1.0); vec3 col = mix(deep, shal, m);
        col *= 0.99 + 0.17 * clod + 0.18 * gr; col = mix(col, col * vec3(0.74, 0.84, 0.97), por);
        vec3 gp = e * 95.0, gi = floor(gp); float sr = h31(gi + 7.0), sd = length(fract(gp) - 0.5); float sp = step(0.978, sr) * smoothstep(0.55, 0.12, sd); col += vec3(0.42, 0.45, 0.48) * sp * m * (0.5 + 0.5 * sin(sr * 9000.0 + dot(o + d, vec3(9.0, 13.0, 11.0)))); /* кристалики */
        vec3 Lc = texture2D(tLight, clamp((o.xz - uSO) / (uCs * uN), 0.0, 1.0)).rgb; float ll = max(dot(Lc, vec3(0.2126, 0.7152, 0.0722)), 0.02);
        col *= clamp(ll / uLumRef, 0.94, 1.06) * uRec * mix(1.22, 0.92, smoothstep(0.60, 0.95, dot(uRec, vec3(0.3333))));
        gl_FragColor = vec4(min(col, vec3(0.93)), a); }`
  });
  function pvInit() {
    if (PV.mesh) return;
    PV.rt = new THREE.WebGLRenderTarget(BL.N, BL.N, { type: THREE.HalfFloatType, format: THREE.RGBAFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false, stencilBuffer: false });
    pvMat.uniforms.tTop.value = PV.rt.texture;
    PV.sc = new THREE.Scene();
    PV.sc.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), pvTopMat));
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
    PV.mesh = new THREE.Mesh(g, pvMat);
    PV.mesh.frustumCulled = false;
    PV.mesh.renderOrder = 1600;
    PV.mesh.visible = false;
    PV.mesh.name = "nyTovshcha";
    scene.add(PV.mesh);
    PV.px = new Float32Array(4);
  }
  function pvGot(q, th) {
    if (PV.qr === q && Math.abs(th - PV.th) > 1e-3) PV.hot = performance.now();
    if (PV.first) {
      PV.dT += th;
      PV.first = false;
    } else if (PV.qr === q) PV.dT += th - PV.th;
    PV.th = th;
    PV.qr = q;
  }
  function pvRead(q) {
    const tn = performance.now();
    if (PV.busy || !BL.th || q === PV.rq && tn - PV.rAt < (tn - PV.hot < 1e3 ? 33 : 200)) return;
    PV.rq = q;
    PV.rAt = tn;
    PV.busy = 1;
    const cx = q % BL.N, cz = (q - cx) / BL.N;
    renderer.readRenderTargetPixelsAsync(BL.th, cx, cz, 1, 1, PV.px).then(() => {
      PV.busy = 0;
      pvGot(q, PV.px[0] * Math.min(1, Math.max(0, (PV.px[1] - 0.25) / 0.15)));
    }).catch(() => {
      PV.busy = 0;
      pvGot(q, BL.cpu[q]);
    });
  }
  const pvAuto = () => {
    try {
      const c = document.documentElement.classList;
      if (c.contains("auto") || c.contains("flying")) return true;
      const m = window.__monitor && window.__monitor.state();
      if (m && m.active) return true;
      const p = window.__polit && window.__polit.state();
      if (p && (p.auto || p.playing)) return true;
      const k = window.__camMode;
      return !!(k && k.soft && k.soft());
    } catch (e) {
      return false;
    }
  };
  function pvCam(dt, cp, q) {
    pvInit();
    const on = q >= 0 && BL.stat[q * 4 + 1] > 0.5, raw = cp.y, CL = 0.8;
    if (on) pvRead(q);
    const H = on ? BL.stat[q * 4] : 0, th = !on ? 0 : PV.qr === q || Math.abs(BL.cpu[q] - PV.th) < 1.5 ? PV.th : BL.cpu[q], has = on && th > 5 * CMU, S2 = G.floorY + (on && BL.suSurf && !isNaN(BL.suSurf[q]) ? Math.max(BL.suSurf[q], BL.suA && BL.suA[q * 4 + 3] > 0.47 ? BL.suA[q * 4] : -9) : H + th);
    const jump = PV.x !== null && Math.hypot(cp.x - PV.x, cp.z - PV.z) > 0.5;
    PV.x = cp.x;
    PV.z = cp.z;
    let far = false;
    try {
      const k = window.__kamStop && window.__kamStop.state();
      if (k && k.moving) {
        if (!PV.mv) PV.mv = { x: cp.x, z: cp.z };
        far = Math.hypot(cp.x - PV.mv.x, cp.z - PV.mv.z) > 1.5 * WPM;
      } else PV.mv = null;
    } catch (e) {
    }
    const dT = PV.dT;
    PV.dT = 0;
    let off;
    if (has) {
      if (jump || far || pvAuto()) PV.G = Math.max(0, S2 + CL - raw);
      else if (dT > 0) PV.G += Math.min(dT, Math.max(0, S2 + CL - raw - PV.G));
      else if (dT < 0) PV.G = Math.max(0, PV.G + dT);
      off = Math.max(PV.G, S2 - 0.6 * WPM - raw, G.floorY + H + 0.6 - raw);
    } else {
      PV.G *= Math.exp(-dt * 1.5);
      off = PV.G;
    }
    PV.off += (off - PV.off) * Math.min(1, dt * (off > PV.off ? 9 : 5));
    if (Math.abs(PV.off) < 1e-3) PV.off = 0;
    cp.y = raw + PV.off;
    if (G.ceilY) cp.y = Math.max(raw, Math.min(cp.y, G.ceilY - 0.6));
    PV.dep = has ? S2 - cp.y : -9;
    return PV.dep;
  }
  function pvDraw(dt, act) {
    if (!PV.mesh) return;
    let v = false;
    if (act) {
      const cp = camera.position;
      let m = -99;
      for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) {
        const q = blCell(cp.x + i * 0.9, cp.z + j * 0.9);
        if (q >= 0 && BL.stat[q * 4 + 1] > 0.5 && BL.cpu[q] > 3 * CMU) m = Math.max(m, G.floorY + BL.stat[q * 4] + BL.cpu[q]);
      }
      v = Math.max(m, cp.y + PV.dep) > cp.y - 2.4;
    }
    if (act && suOn() && BL.suEye) {
      const e = camera.matrixWorld.elements;
      v = suDepth(BL.suEye, e[12], e[14], e[13] - G.floorY) > -3;
    }
    if (typeof suWant === "function" && suWant() && !BL.suLive) v = false;
    PV.vis = v;
    PV.mesh.visible = v;
    if (!v) return;
    pvMat.uniforms.uNear.value = camera.near;
    const pr = renderer.getRenderTarget();
    renderer.setRenderTarget(PV.rt);
    renderer.render(PV.sc, blCam);
    renderer.setRenderTarget(pr);
  }
  function blCamStep(dt) {
    if (!BL.clk) {
      BL.clk = 1;
      try {
        renderer.domElement.addEventListener("pointerdown", blClick, { passive: true });
        window.addEventListener("viknochange", () => {
          try {
            if (BL.wind === 1) winSync();
          } catch (e) {
          }
        });
      } catch (e) {
      }
    }
    if (BL.wind === 1) {
      BL.wf = (BL.wf || 0) + 1;
      if (BL.wf % 120 === 1 || BL.winSrc !== "vikno20-slit" && BL.winSrc !== "closed" && BL.wf % 20 === 1) winSync();
    }
    const act = BL.ok && (BL.on || BL.melting || BL.mean > 2e-3) && BL.cpu && BL.stat;
    BL.cutA.set(0, 0, 0, 0);
    BL.cutB.set(0, 0, 0, 0);
    BL.cutC.set(0, 0, 0, 0);
    if (BL.pit) {
      BL.pit.t -= dt;
      if (BL.pit.t > 0) BL.cutC.set(BL.pit.x, BL.pit.z, 0.8, BL.pit.y);
      else BL.pit = null;
    }
    if (!act) {
      BL.ud += (0 - BL.ud) * Math.min(1, dt * 6);
      if (PID4 && PV.mesh) {
        PV.G = 0;
        PV.first = true;
        PV.dT = 0;
        PV.qr = -1;
        PV.off *= Math.exp(-dt * 3);
        if (PV.off < 1e-3) PV.off = 0;
        camera.position.y += PV.off;
        pvDraw(dt, false);
      }
      blUnder();
      return;
    }
    const cp = camera.position;
    let q = blCell(cp.x, cp.z);
    let d = 0, mv = 0;
    if (PID4) pvCam(dt, cp, q);
    else if (q >= 0 && BL.stat[q * 4 + 1] > 0.5 && BL.cpu[q] > 0.05) {
      const sy = G.floorY + BL.stat[q * 4] + BL.cpu[q] - 0.3;
      if (cp.y < sy) cp.y = sy;
    }
    if (BL.pcx !== void 0 && dt > 0) mv = Math.hypot(cp.x - BL.pcx, cp.y - BL.pcy, cp.z - BL.pcz) / dt;
    BL.pcx = cp.x;
    BL.pcy = cp.y;
    BL.pcz = cp.z;
    if (q >= 0 && BL.stat[q * 4 + 1] > 0.5 && BL.cpu[q] > 0.05) {
      const H = BL.stat[q * 4];
      if (cp.y > G.floorY + H - 0.8) {
        d = PID4 ? PV.dep : G.floorY + H + BL.cpu[q] - cp.y;
        if (PID4) {
        } else if (d > -0.1) BL.cutA.set(cp.x, cp.z, 0.35 * WPM, cp.y - 0.3);
        else if (d > -0.5) BL.cutA.set(cp.x, cp.z, 1.2, cp.y - 0.5);
        if (mv > 0.4 && d > -0.6 && (!PID4 || d < 0.35) && (BL.trT = (BL.trT || 0) + dt) > 0.12) {
          BL.trT = 0;
          BL.pit = { x: cp.x, z: cp.z, y: G.floorY + H + BL.cpu[q] - 0.45, t: 0.5 };
          spray(cp.x, G.floorY + H + BL.cpu[q] + 0.05, cp.z, 18, 3, 1);
        }
        if ((mv > 3 && d > -1.5 || mv > 0.4 && d > -0.1) && (!PID4 || d < 0.8) && (BL.sprT = (BL.sprT || 0) + dt) > 0.1) {
          BL.sprT = 0;
          try {
            spray(cp.x, G.floorY + BL.stat[q * 4] + BL.cpu[q] + 0.05, cp.z, d > -0.1 ? 16 : 5, d > -0.1 ? 3.2 : 2.2, 0.8);
          } catch (e) {
          }
        }
      }
    }
    BL.ud += (d - BL.ud) * Math.min(1, dt * 8);
    if (PID4) pvDraw(dt, true);
    blUnder();
    try {
      const NT = window.__neytan, inf = NT && NT.info && NT.info();
      let tl = 0;
      if (inf && inf.vis && !inf.out) {
        const qq = blCell(inf.x, inf.z);
        if (qq >= 0 && BL.stat[qq * 4 + 1] > 0.5) {
          const s0 = BL.cpu[qq], H = BL.stat[qq * 4], hd = 0.3 * WPM;
          if (s0 > 0.05) {
            tl = Math.max(0, s0 - 0.3 * hd);
            BL.cutB.set(inf.x, inf.z, 0.15 * WPM, G.floorY + H + Math.max(0.2 * s0, s0 - 0.5 * hd, qs.get("pitfix") === "0" ? 0 : Math.min(s0, 0.65)));
          }
          if (!BL.dog || !BL.dog.parent || Math.abs(BL.dog.position.x - inf.x) > 0.05) {
            BL.dog = null;
            for (const o of scene.children) {
              if (o.isGroup && o.children.length === 2 && Math.abs(o.position.x - inf.x) < 1e-3 && Math.abs(o.position.z - inf.z) < 1e-3) {
                BL.dog = o;
                break;
              }
            }
          }
        }
      }
      BL.dogLift += (tl - BL.dogLift) * Math.min(1, dt * (tl > BL.dogLift ? 6 : 3));
      if (BL.dog && BL.dogLift > 1e-3) BL.dog.position.y += BL.dogLift;
      BL.dogL = BL.dogLift;
    } catch (e) {
      if (!BL.we) {
        BL.we = 1;
        console.warn("blDog", e);
      }
    }
  }
  function blUnder() {
    const dd = Math.max(0, BL.ud + 0.25), m = blMeshMat.uniforms.uBury;
    m.value = Math.min(1, dd / 0.8);
    if (PID4) {
      m.value = 1;
      return;
    }
    if (!BL.fog) {
      BL.fog = document.createElement("div");
      BL.fog.id = "nyUnder";
      BL.fog.style.cssText = "position:fixed;inset:0;z-index:6;pointer-events:none;opacity:0;backdrop-filter:blur(2.5px);-webkit-backdrop-filter:blur(2.5px)";
      BL.frost = document.createElement("div");
      BL.frost.style.cssText = `position:fixed;inset:0;z-index:7;pointer-events:none;opacity:0;background:radial-gradient(ellipse at center,rgba(255,255,255,0) 38%,rgba(225,240,255,.55) 78%,rgba(245,250,255,.9) 100%),url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='220' height='220'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='.9' numOctaves='2'/><feColorMatrix values='0 0 0 0 1 0 0 0 0 1 0 0 0 0 1 0 0 0 .9 -.3'/></filter><rect width='220' height='220' filter='url(%23n)'/></svg>");mix-blend-mode:screen`;
      document.body.appendChild(BL.fog);
      document.body.appendChild(BL.frost);
    }
    const dm = dd / WPM, vis = Math.exp(-dm / 0.42), a = (() => {
      const tt = Math.min(1, Math.max(0, BL.ud) / 0.15);
      return 0.97 * tt * tt * (3 - 2 * tt);
    })(), lt = Math.exp(-dm / 1.6);
    BL.fog.style.opacity = a.toFixed(3);
    BL.frost.style.opacity = (Math.min(1, dd / 1.5) * 0.85).toFixed(3);
    if (a > 1e-3) BL.fog.style.background = "rgb(" + Math.round(24 + 182 * lt) + "," + Math.round(46 + 182 * lt) + "," + Math.round(92 + 158 * lt) + ")";
  }
  function snowEdgeDist(vb, ib) {
    const nV = vb.length / 8, nT = ib.length / 3, ec = /* @__PURE__ */ new Map(), seed = new Uint8Array(nV), dist = new Uint8Array(nV).fill(9), adj = [];
    for (let v = 0; v < nV; v++) adj.push([]);
    const y = (v) => vb[v * 8 + 1];
    const addE = (a, b) => {
      const k = a < b ? a * nV + b : b * nV + a;
      const c = ec.get(k);
      if (c === void 0) {
        ec.set(k, 1);
        adj[a].push(b);
        adj[b].push(a);
      } else ec.set(k, c + 1);
      if (Math.abs(y(a) - y(b)) > 0.3) {
        seed[a] = 1;
        seed[b] = 1;
      }
    };
    for (let t = 0; t < nT; t++) {
      const a = ib[t * 3], b = ib[t * 3 + 1], c = ib[t * 3 + 2];
      addE(a, b);
      addE(b, c);
      addE(c, a);
      const ux = vb[b * 8] - vb[a * 8], uy = vb[b * 8 + 1] - vb[a * 8 + 1], uz = vb[b * 8 + 2] - vb[a * 8 + 2], wx = vb[c * 8] - vb[a * 8], wy = vb[c * 8 + 1] - vb[a * 8 + 1], wz = vb[c * 8 + 2] - vb[a * 8 + 2];
      const nx = uy * wz - uz * wy, ny2 = uz * wx - ux * wz, nz = ux * wy - uy * wx, nl = Math.hypot(nx, ny2, nz) || 1;
      if (Math.abs(ny2) / nl < 0.5) {
        seed[a] = 1;
        seed[b] = 1;
        seed[c] = 1;
      }
    }
    for (const [k, c] of ec) {
      if (c === 1) {
        const a = Math.floor(k / nV), b = k - a * nV;
        seed[a] = 1;
        seed[b] = 1;
      }
    }
    let fr = [];
    for (let v = 0; v < nV; v++) if (seed[v]) {
      dist[v] = 0;
      fr.push(v);
    }
    for (let d = 1; d <= 3; d++) {
      const nx = [];
      for (const v of fr) for (const w of adj[v]) if (dist[w] > d) {
        dist[w] = d;
        nx.push(w);
      }
      fr = nx;
    }
    const out = new Float32Array(nV);
    for (let v = 0; v < nV; v++) out[v] = Math.min(dist[v], 3) / 3;
    return out;
  }
  async function ensureSnow() {
    if (SN.mesh || S.loadState === "loading") return;
    S.loadState = "loading";
    try {
      const M = await (await fetch(qs.get("snowj") || "ny/snow.json")).json(), buf = await (await fetch("ny/snow.bin")).arrayBuffer(), o = M.off;
      const vb = new Float32Array(buf, o.v[0], o.v[1]), ib = new Uint32Array(buf, o.i[0], o.i[1]), ov = new Float32Array(buf, o.ov[0], o.ov[1]), oi = new Uint32Array(buf, o.oi[0], o.oi[1]);
      SN.meta = M;
      SN.T = new Uint8Array(buf.slice(o.t[0], o.t[0] + o.t[1]));
      ensureDent();
      {
        const gg = M.grid, tt = new THREE.DataTexture(SN.T, gg.nx, gg.nz, THREE.RGFormat, THREE.UnsignedByteType);
        tt.minFilter = tt.magFilter = THREE.LinearFilter;
        tt.generateMipmaps = false;
        tt.flipY = false;
        tt.unpackAlignment = 2;
        tt.needsUpdate = true;
        U.tT.value = tt;
        U.uTO.value.set(gg.x0, gg.z0);
        U.uTS.value.set(gg.nx * gg.cell, gg.nz * gg.cell);
      }
      buildDrift();
      const g = new THREE.BufferGeometry(), inter = new THREE.InterleavedBuffer(vb, 8);
      g.setAttribute("position", new THREE.InterleavedBufferAttribute(inter, 3, 0));
      g.setAttribute("aL", new THREE.InterleavedBufferAttribute(inter, 1, 5));
      g.setAttribute("aN", new THREE.InterleavedBufferAttribute(inter, 2, 6));
      g.setAttribute("aE", new THREE.BufferAttribute(snowEdgeDist(vb, ib), 1));
      g.setIndex(new THREE.BufferAttribute(ib, 1));
      const m = new THREE.Mesh(g, snowMat);
      m.frustumCulled = false;
      m.renderOrder = 1400;
      m.visible = PILE && S.act > 2e-3;
      scene.add(m);
      SN.mesh = m;
      const og = new THREE.BufferGeometry();
      og.setAttribute("position", new THREE.BufferAttribute(ov, 3));
      og.setIndex(new THREE.BufferAttribute(oi, 1));
      const om = new THREE.Mesh(og, new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: true, transparent: true, side: THREE.DoubleSide }));
      om.frustumCulled = false;
      om.renderOrder = 1300;
      om.visible = m.visible;
      om.name = "nyOccluder";
      scene.add(om);
      SN.occ = om;
      S.loadState = "ready";
      S.tris = ib.length / 3;
      S.occTris = oi.length / 3;
    } catch (e) {
      S.loadState = "error";
      console.warn("ny snow", e);
    }
  }
  function buildDrift() {
    const M = SN.meta;
    if (!M || !G.ready) return;
    const g = M.grid, nx = g.nx, nz = g.nz, n = nx * nz, cell = g.cell, D = new Float32Array(n).fill(1e9), O = new Float32Array(n), W = new Float32Array(n);
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
      const k = cellOf(g.x0 + (i + 0.5) * cell, g.z0 + (j + 0.5) * cell), q = j * nx + i;
      if (k < 0 || G.blocked[k] || G.H[k] - G.floorY > 0.9) {
        O[q] = 1;
        if (k < 0 || G.blocked[k] || G.H[k] - G.floorY > 6) {
          D[q] = 0;
          W[q] = 1;
        }
      }
    }
    const w1 = cell, w2 = cell * 1.414;
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
      const q = j * nx + i;
      let d = D[q];
      if (i > 0) d = Math.min(d, D[q - 1] + w1);
      if (j > 0) {
        d = Math.min(d, D[q - nx] + w1);
        if (i > 0) d = Math.min(d, D[q - nx - 1] + w2);
        if (i < nx - 1) d = Math.min(d, D[q - nx + 1] + w2);
      }
      D[q] = d;
    }
    for (let j = nz - 1; j >= 0; j--) for (let i = nx - 1; i >= 0; i--) {
      const q = j * nx + i;
      let d = D[q];
      if (i < nx - 1) d = Math.min(d, D[q + 1] + w1);
      if (j < nz - 1) {
        d = Math.min(d, D[q + nx] + w1);
        if (i < nx - 1) d = Math.min(d, D[q + nx + 1] + w2);
        if (i > 0) d = Math.min(d, D[q + nx - 1] + w2);
      }
      D[q] = d;
    }
    const blur = (src, R, out) => {
      const B1 = new Float32Array(n), B2 = new Float32Array(n), w = 2 * R + 1;
      for (let j = 0; j < nz; j++) {
        let sum = 0;
        for (let i = -R; i <= R; i++) sum += i >= 0 && i < nx ? src[j * nx + i] : out;
        for (let i = 0; i < nx; i++) {
          B1[j * nx + i] = sum / w;
          const a = i + R + 1, bb = i - R;
          sum += (a < nx ? src[j * nx + a] : out) - (bb >= 0 ? src[j * nx + bb] : out);
        }
      }
      for (let i = 0; i < nx; i++) {
        let sum = 0;
        for (let j = -R; j <= R; j++) sum += j >= 0 && j < nz ? B1[j * nx + i] : out;
        for (let j = 0; j < nz; j++) {
          B2[j * nx + i] = sum / w;
          const a = j + R + 1, bb = j - R;
          sum += (a < nz ? B1[a * nx + i] : out) - (bb >= 0 ? B1[bb * nx + i] : out);
        }
      }
      return B2;
    };
    const B = blur(W, 7, 1), OP = new Float32Array(n);
    for (let q = 0; q < n; q++) OP[q] = 1 - O[q];
    const BO = blur(OP, 22, 0);
    const lam = 0.45 * WPM, P8 = new Uint8Array(n * 2);
    for (let q = 0; q < n; q++) {
      const pot = Math.min(1.15, Math.exp(-D[q] / lam) * (0.35 + 1.3 * B[q]));
      P8[q * 2] = Math.round(pot / 1.15 * 255);
      P8[q * 2 + 1] = Math.round(sstep(0.03, 0.5, BO[q]) * 255);
    }
    SN.P = P8;
    const t = new THREE.DataTexture(P8, nx, nz, THREE.RGFormat, THREE.UnsignedByteType);
    t.minFilter = t.magFilter = THREE.LinearFilter;
    t.generateMipmaps = false;
    t.flipY = false;
    t.unpackAlignment = 2;
    t.needsUpdate = true;
    U.tP.value = t;
    buildFloorMesh();
  }
  function boxBlur(src, R) {
    const nx = G.nx, nz = G.nz, n = nx * nz, B1 = new Float32Array(n), B = new Float32Array(n), w = 2 * R + 1;
    for (let j = 0; j < nz; j++) {
      const o = j * nx;
      let sum = 0;
      for (let i = -R; i <= R; i++) if (i >= 0 && i < nx) sum += src[o + i];
      for (let i = 0; i < nx; i++) {
        B1[o + i] = sum / w;
        const aa = i + R + 1, bb = i - R;
        if (aa < nx) sum += src[o + aa];
        if (bb >= 0) sum -= src[o + bb];
      }
    }
    for (let i = 0; i < nx; i++) {
      let sum = 0;
      for (let j = -R; j <= R; j++) if (j >= 0 && j < nz) sum += B1[j * nx + i];
      for (let j = 0; j < nz; j++) {
        B[j * nx + i] = sum / w;
        const aa = j + R + 1, bb = j - R;
        if (aa < nz) sum += B1[aa * nx + i];
        if (bb >= 0) sum -= B1[bb * nx + i];
      }
    }
    return B;
  }
  function buildFloorMesh() {
    if (SN.fm) {
      scene.remove(SN.fm);
      SN.fm.geometry.dispose();
      SN.fm = null;
    }
    U.uFlY.value = G.floorY;
    const nx = G.nx, nz = G.nz, n = nx * nz, c = G.c, fy = G.floorY, ETOP = 5.6, valid = new Float32Array(n), wh = new Float32Array(n), Wd = new Float32Array(n).fill(1e9), Fd = new Float32Array(n).fill(1e9), E = new Float32Array(n);
    for (let q = 0; q < n; q++) {
      const e = G.H[q] - fy;
      E[q] = e;
      const ok2 = !G.blocked[q] && e > -0.6 && e < ETOP;
      if (ok2) {
        valid[q] = 1;
        wh[q] = e;
        if (e > 0.9) Fd[q] = 0;
      } else Wd[q] = 0;
    }
    const cham = (D) => {
      const w1 = c, w2 = c * 1.414;
      for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
        const q = j * nx + i;
        let d = D[q];
        if (i > 0) d = Math.min(d, D[q - 1] + w1);
        if (j > 0) {
          d = Math.min(d, D[q - nx] + w1);
          if (i > 0) d = Math.min(d, D[q - nx - 1] + w2);
          if (i < nx - 1) d = Math.min(d, D[q - nx + 1] + w2);
        }
        D[q] = d;
      }
      for (let j = nz - 1; j >= 0; j--) for (let i = nx - 1; i >= 0; i--) {
        const q = j * nx + i;
        let d = D[q];
        if (i < nx - 1) d = Math.min(d, D[q + 1] + w1);
        if (j < nz - 1) {
          d = Math.min(d, D[q + nx] + w1);
          if (i < nx - 1) d = Math.min(d, D[q + nx + 1] + w2);
          if (i > 0) d = Math.min(d, D[q + nx - 1] + w2);
        }
        D[q] = d;
      }
    };
    cham(Wd);
    cham(Fd);
    let Hn = boxBlur(wh, 3), Hd = boxBlur(valid, 3);
    const Hs = new Float32Array(n);
    for (let q = 0; q < n; q++) Hs[q] = Hd[q] > 0.02 ? Hn[q] / Hd[q] : 0;
    const hv = new Float32Array(n);
    for (let q = 0; q < n; q++) hv[q] = Hs[q] * (Hd[q] > 0.02 ? 1 : 0) * (valid[q] > 0 || Hd[q] > 0.25 ? 1 : 0);
    Hn = boxBlur(hv, 3);
    const Hd2 = boxBlur(new Float32Array(n).map((_, q) => (valid[q] > 0 || Hd[q] > 0.25) && Hd[q] > 0.02 ? 1 : 0), 3);
    for (let q = 0; q < n; q++) if (Hd2[q] > 0.02) Hs[q] = Hn[q] / Hd2[q];
    const lam = 0.45 * WPM, K0 = new Float32Array(n);
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
      const q = j * nx + i;
      if (!valid[q]) continue;
      const x = G.ox + (i + 0.5) * c, z = G.oz + (j + 0.5) * c;
      const pw = Math.exp(-Wd[q] / lam), pf = 0.55 * Math.exp(-Fd[q] / (0.6 * lam)), nzz = 0.8 + 0.4 * (vnJ(x * 1.3, z * 1.3) * 0.7 + vnJ(x * 3.1 + 9, z * 3.1 + 4) * 0.3), fur = sstep(0.6, 1.2, E[q]);
      K0[q] = ((0.07 + 0.33 * Math.max(pw, pf)) * (1 - fur) + (0.05 + 0.18 * pw) * fur) * WPM * nzz;
    }
    const Kn = boxBlur(K0, 4), Kd = boxBlur(valid, 4), K = new Float32Array(n);
    for (let q = 0; q < n; q++) K[q] = Kd[q] > 0.05 ? Kn[q] / Kd[q] : 0;
    const R0 = new Float32Array(n);
    for (let j = 1; j < nz - 1; j++) for (let i = 1; i < nx - 1; i++) {
      const q = j * nx + i, gx = (Hs[q + 1] - Hs[q - 1]) / (2 * c), gz = (Hs[q + nx] - Hs[q - nx]) / (2 * c), sl = Math.hypot(gx, gz);
      R0[q] = sstep(0.3, 0.7, Hd[q]) * (1 - sstep(0.9, 2, sl)) * (valid[q] ? 1 : 0);
    }
    const rangeH = new Float32Array(n), mn1 = new Float32Array(n), mx1 = new Float32Array(n), RR = 4;
    for (let j = 0; j < nz; j++) {
      const o = j * nx;
      for (let i = 0; i < nx; i++) {
        let a = 1e9, b = -1e9;
        for (let d = -RR; d <= RR; d++) {
          const ii = i + d;
          if (ii < 0 || ii >= nx) continue;
          const q = o + ii, h = valid[q] || Hd[q] > 0.25 ? Hs[q] : G.blocked[q] ? 99 : Hs[q];
          if (h < a) a = h;
          if (h > b) b = h;
        }
        mn1[o + i] = a;
        mx1[o + i] = b;
      }
    }
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
      let a = 1e9, b = -1e9;
      for (let d = -RR; d <= RR; d++) {
        const jj = j + d;
        if (jj < 0 || jj >= nz) continue;
        const q = jj * nx + i;
        if (mn1[q] < a) a = mn1[q];
        if (mx1[q] > b) b = mx1[q];
      }
      rangeH[j * nx + i] = b - a;
    }
    const Rs = boxBlur(R0, 2);
    for (let q = 0; q < n; q++) Rs[q] = sstep(0.05, 0.95, Rs[q]) * (R0[q] > 0 ? 1 : 0.6) * (1 - sstep(0.35, 0.9, rangeH[q]));
    SN.BK = { K, A: Rs };
    const ST = 3, vx = Math.ceil(nx / ST), vz = Math.ceil(nz / ST), pos = new Float32Array(vx * vz * 3), aK = new Float32Array(vx * vz), aR = new Float32Array(vx * vz), aN = new Float32Array(vx * vz * 2), ok = new Uint8Array(vx * vz), idx = [];
    for (let j = 0; j < vz; j++) for (let i = 0; i < vx; i++) {
      const gi = Math.min(nx - 2, Math.max(1, i * ST)), gj = Math.min(nz - 2, Math.max(1, j * ST)), q = gj * nx + gi, v = j * vx + i;
      pos[v * 3] = G.ox + (gi + 0.5) * c;
      pos[v * 3 + 1] = fy + Hs[q];
      pos[v * 3 + 2] = G.oz + (gj + 0.5) * c;
      aK[v] = K[q];
      aR[v] = Rs[q];
      if (Hd[q] > 0.12 && Hd2[q] > 0.12) ok[v] = 1;
      else pos[v * 3 + 1] = fy + 1e4;
      const sx = (Hs[q + 1] + K[q + 1] - Hs[q - 1] - K[q - 1]) / (2 * c), sz = (Hs[q + nx] + K[q + nx] - Hs[q - nx] - K[q - nx]) / (2 * c), nl = Math.sqrt(1 + sx * sx + sz * sz);
      aN[v * 2] = -sx / nl;
      aN[v * 2 + 1] = -sz / nl;
    }
    for (let v = 0; v < ok.length; v++) if (!ok[v]) aR[v] = 0;
    {
      const fl = Uint8Array.from(ok);
      for (let it = 0; it < 6; it++) {
        const add = [];
        for (let j = 0; j < vz; j++) for (let i = 0; i < vx; i++) {
          const v = j * vx + i;
          if (fl[v]) continue;
          let sy = 0, cn = 0;
          for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
            const ii = i + di, jj = j + dj;
            if (ii < 0 || jj < 0 || ii >= vx || jj >= vz) continue;
            const w = jj * vx + ii;
            if (fl[w]) {
              sy += pos[w * 3 + 1];
              cn++;
            }
          }
          if (cn) {
            pos[v * 3 + 1] = sy / cn;
            add.push(v);
          }
        }
        for (const v of add) fl[v] = 1;
      }
    }
    for (let j = 0; j < vz - 1; j++) for (let i = 0; i < vx - 1; i++) {
      const a = j * vx + i, b = a + 1, cc = a + vx, d = cc + 1;
      if (aR[a] + aR[b] + aR[cc] + aR[d] > 0.02) {
        const y0 = pos[a * 3 + 1], y1 = pos[b * 3 + 1], y2 = pos[cc * 3 + 1], y3 = pos[d * 3 + 1];
        if (Math.max(y0, y1, y2, y3) - Math.min(y0, y1, y2, y3) < 1.1) idx.push(a, cc, b, b, cc, d);
      }
    }
    if (!idx.length) return;
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    g.setAttribute("aK", new THREE.BufferAttribute(aK, 1));
    g.setAttribute("aR", new THREE.BufferAttribute(aR, 1));
    g.setAttribute("aN", new THREE.BufferAttribute(aN, 2));
    g.setIndex(new THREE.BufferAttribute(new Uint32Array(idx), 1));
    const m = new THREE.Mesh(g, blanketMat);
    m.frustumCulled = false;
    m.renderOrder = 1401;
    m.visible = false;
    m.name = "nyFloorDrift";
    scene.add(m);
    SN.fm = m;
    S.fmTris = idx.length / 3;
  }
  const extU = (x, z) => {
    const ov = U.uOver.value;
    if (ov <= 0 || !SN.BK) return 0;
    const k = cellOf(x, z);
    return k < 0 ? 0 : ov * SN.BK.K[k] * SN.BK.A[k];
  };
  const snowThickU = (x, z, noDent) => {
    const M = SN.meta;
    if (!M || !SN.T) return 0;
    const g = M.grid, i = Math.floor((x - g.x0) / g.cell), j = Math.floor((z - g.z0) / g.cell);
    if (i < 0 || j < 0 || i >= g.nx || j >= g.nz) return 0;
    const t = SN.T[(j * g.nx + i) * 2] / 10 * CMU * sstep(0.15, 0.7, S.act) + extU(x, z);
    return noDent ? t : Math.max(0, t - dentAt(x, z));
  };
  const snowAt = (x, z) => Math.max(snowThickU(x, z), Math.min(0.25, blS(x, z)));
  const decalTex = (() => {
    const c = document.createElement("canvas");
    c.width = c.height = 128;
    const g = c.getContext("2d");
    g.clearRect(0, 0, 128, 128);
    const blob = (x, y, r, a) => {
      const gr = g.createRadialGradient(x, y, 0, x, y, r);
      gr.addColorStop(0, `rgba(255,255,255,${a})`);
      gr.addColorStop(0.7, `rgba(255,255,255,${a * 0.8})`);
      gr.addColorStop(1, "rgba(255,255,255,0)");
      g.fillStyle = gr;
      g.beginPath();
      g.arc(x, y, r, 0, 6.283);
      g.fill();
    };
    blob(64, 64, 34, 1);
    for (let i = 0; i < 26; i++) {
      const a = Math.random() * 6.283, d = 24 + Math.random() * 30;
      blob(64 + Math.cos(a) * d, 64 + Math.sin(a) * d, 3 + Math.random() * 9, 0.9);
    }
    return new THREE.CanvasTexture(c);
  })();
  const quadMat = (tex, tint) => new THREE.ShaderMaterial({
    uniforms: { uLight: U.uLight, map: { value: tex }, uA: { value: 1 }, uTint: { value: new THREE.Color(tint) }, uLit: { value: 0.5 } },
    transparent: true,
    depthWrite: false,
    depthTest: true,
    side: THREE.DoubleSide,
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position, 1.0); }`,
    fragmentShader: `uniform sampler2D map; uniform float uA, uLit, uLight; uniform vec3 uTint; varying vec2 vUv;
      void main(){ vec4 t = texture2D(map, vUv); float a = t.a * uA; if (a < 0.01) discard; gl_FragColor = vec4(uTint * mix(0.85 * uLight, 1.0, uLit) * t.rgb, a); }`
  });
  const quadGeo = new THREE.PlaneGeometry(1, 1);
  const camPos = new THREE.Vector3(), camDir = new THREE.Vector3();
  function addDecal(p, n, size, tint) {
    const m = new THREE.Mesh(quadGeo, quadMat(decalTex, tint || 15922943));
    m.scale.set(size, size, 1);
    m.position.copy(p).addScaledVector(n, 0.03);
    m.lookAt(p.clone().add(n));
    m.rotateZ(rnd(0, 6.283));
    m.renderOrder = 1450;
    scene.add(m);
    S.decals.push(m);
    if (S.decals.length > 40) {
      const o = S.decals.shift();
      scene.remove(o);
      o.material.dispose();
    }
  }
  function addLabel(nick, p, color) {
    const c = document.createElement("canvas");
    c.width = 256;
    c.height = 64;
    const g = c.getContext("2d");
    g.font = "600 34px system-ui, sans-serif";
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.lineWidth = 6;
    g.strokeStyle = "rgba(10,14,24,.85)";
    const txt = String(nick || "").slice(0, 18);
    g.strokeText(txt, 128, 34);
    g.fillStyle = color || "#e8f0ff";
    g.fillText(txt, 128, 34);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    const m = new THREE.Mesh(quadGeo, quadMat(tex, 16777215));
    m.material.uniforms.uLit.value = 1;
    m.scale.set(3.6, 0.9, 1);
    m.position.copy(p);
    m.renderOrder = 1600;
    scene.add(m);
    S.labels.push({ m, t: 0, p: p.clone() });
  }
  const ballGeo = new THREE.SphereGeometry(0.2, 14, 10);
  function throwBall(nick, color) {
    if (S.balls.length >= 10) return false;
    ensureSnow();
    camera.getWorldPosition(camPos);
    camera.getWorldDirection(camDir);
    const m = new THREE.Mesh(ballGeo, new THREE.MeshBasicMaterial({ color: new THREE.Color(color || 15660287).lerp(new THREE.Color(16777215), 0.7) }));
    m.renderOrder = 1550;
    const side = new THREE.Vector3().crossVectors(camDir, new THREE.Vector3(0, 1, 0)).normalize();
    m.position.copy(camPos).addScaledVector(camDir, 0.6).addScaledVector(side, 0.35).add(new THREE.Vector3(0, -0.25, 0));
    scene.add(m);
    const v = camDir.clone().multiplyScalar(rnd(12, 15));
    v.y += 2.6;
    v.addScaledVector(side, rnd(-0.6, 0.6));
    S.balls.push({ m, v, nick: String(nick || "").slice(0, 24), color, t: 0, prev: m.position.clone() });
    return true;
  }
  function spray(x, y, z, n, spd, up) {
    ensureFX();
    for (let q = 0; q < n; q++) {
      const i = xHead;
      xHead = (xHead + 1) % MAXFX;
      const a = rnd(0, 6.283), e = rnd(0.1, 1.2), s = spd * rnd(0.4, 1);
      FX.pos[i * 3] = x;
      FX.pos[i * 3 + 1] = y;
      FX.pos[i * 3 + 2] = z;
      xv[i * 3] = Math.cos(a) * Math.cos(e) * s;
      xv[i * 3 + 1] = Math.sin(e) * s * (up || 1) + 1;
      xv[i * 3 + 2] = Math.sin(a) * Math.cos(e) * s;
      xl0[i] = xl[i] = rnd(0.5, 1.4);
      FX.aA[i] = 1;
    }
  }
  const nv = new THREE.Vector3(), hp = new THREE.Vector3();
  function stepBalls(dt) {
    for (let b = S.balls.length - 1; b >= 0; b--) {
      const B = S.balls[b];
      B.t += dt;
      B.prev.copy(B.m.position);
      B.v.y -= 11 * dt;
      B.m.position.addScaledVector(B.v, dt);
      const p = B.m.position;
      const k = cellOf(p.x, p.z), h = k < 0 ? -1e9 : G.H[k];
      const hit = k < 0 || p.y < h || p.y > G.ceilY || B.t > 6;
      if (!hit) continue;
      if (k >= 0 && B.prev.y >= h - 0.05 && h < G.ceilY - 0.4) {
        nv.set(0, 1, 0);
        hp.set(p.x, h, p.z);
      } else {
        const gx = heightAtG(p.x + G.c * 2, p.z) - heightAtG(p.x - G.c * 2, p.z), gz = heightAtG(p.x, p.z + G.c * 2) - heightAtG(p.x, p.z - G.c * 2);
        nv.set(-gx, 0, -gz);
        if (nv.lengthSq() < 1e-6) nv.set(-B.v.x, 0, -B.v.z);
        nv.normalize();
        hp.copy(B.prev);
      }
      spray(hp.x, hp.y + 0.05, hp.z, 48, 5.5, 1);
      try {
        if (BL.ok && (BL.on || BL.mean > 2e-3)) {
          const qq = blCell(hp.x, hp.z);
          if (qq >= 0 && BL.stat[qq * 4 + 1] > 0.5 && BL.cpu[qq] > 0.05) BL.pit = { x: hp.x, z: hp.z, y: G.floorY + (BL.suSurf && !isNaN(BL.suSurf[qq]) ? BL.suSurf[qq] : BL.stat[qq * 4] + BL.cpu[qq]) - 0.4, t: 0.5 };
        }
      } catch (e) {
      }
      if (nv.y > 0.7) {
        stamp(hp.x, hp.z, 0.5, -0.14);
        addDecal(new THREE.Vector3(hp.x, hp.y + 0.01, hp.z), nv, 0.9, 15922943);
      } else addDecal(hp, nv, 1, 15922943);
      addLabel(B.nick, new THREE.Vector3(hp.x, hp.y + 0.9, hp.z).addScaledVector(nv, 0.4), typeof B.color === "number" ? "#" + B.color.toString(16).padStart(6, "0") : B.color);
      scene.remove(B.m);
      B.m.material.dispose();
      S.balls.splice(b, 1);
      S.hits++;
    }
    for (let l = S.labels.length - 1; l >= 0; l--) {
      const L = S.labels[l];
      L.t += dt;
      L.m.quaternion.copy(camera.quaternion);
      L.m.position.y = L.p.y + L.t * 0.12;
      const a = L.t < 0.3 ? L.t / 0.3 : clamp((3.2 - L.t) / 0.8, 0, 1);
      L.m.material.uniforms.uA.value = a;
      if (L.t > 3.2) {
        scene.remove(L.m);
        try {
          const mm = L.m.material;
          if (mm.uniforms && mm.uniforms.map && mm.uniforms.map.value) mm.uniforms.map.value.dispose();
          mm.dispose();
        } catch (_) {
        }
        S.labels.splice(l, 1);
      }
    }
  }
  const busy = () => BL.on || BL.melting || F.on || F.melting || S.level > 0 || S.act > 2e-3 || S.fact > 2e-3 || S.balls.length || S.labels.length || S.decals.length || S.fxOn || DENT.f && (DENT.act || DENT.dirty);
  function step(dt) {
    if (!G.ready) return;
    S.t += dt;
    U.uT.value = S.t;
    if (!busy()) return;
    const t0 = performance.now();
    if (S.level > 0 || S.act > 2e-3) ensureSnow();
    let tgt = S.melting ? 0 : LVL[S.level], tgtF = tgt;
    const nowMs = performance.now(), rdt = Math.min(30, F.tp ? (nowMs - F.tp) / 1e3 : dt);
    F.tp = nowMs;
    if (F.on) {
      F.e = F.e0 + (nowMs - F.t0) / 1e3 * F.speed;
      F.lc = Lp(F.e);
      S.act = actOf(F.lc);
      tgtF = S.act;
      U.uOver.value = clamp(F.lc - 3, 0, 1);
      S.level = clamp(Math.ceil(F.lc - 1e-6), 1, 3);
      if (S.t - F.lastSave > 4) fSave();
    } else if (F.melting) {
      F.lc = Math.max(0, F.lc - F.lc0 * rdt * F.speed / 120);
      S.act = actOf(F.lc);
      tgtF = 0;
      U.uOver.value = clamp(F.lc - 3, 0, 1);
      if (F.lc <= 0) {
        F.melting = false;
        S.act = 0;
        S.level = 0;
        U.uOver.value = 0;
      }
    } else {
      const up = 0.5, dn = S.melting ? 1 / 12 : 0.5;
      S.act += clamp(tgt - S.act, -dn * dt, up * dt);
      if (Math.abs(tgt - S.act) < 15e-4) S.act = tgt;
    }
    S.fact += (tgtF - S.fact) * Math.min(1, dt * 0.9);
    if (Math.abs(tgtF - S.fact) < 3e-3) S.fact = tgtF;
    S.burstK += ((S.burst > 0 ? 1 : 0) - S.burstK) * Math.min(1, dt * 1.5);
    if (S.burst > 0) S.burst -= dt;
    U.uGrow.value = S.act;
    if (SN.mesh) {
      const v = PILE && S.act > 2e-3;
      SN.mesh.visible = v;
      SN.occ.visible = v;
      if (SN.fm) SN.fm.visible = v && U.uOver.value > 1e-3;
    }
    if (G.ready && !BL.manual) {
      if (!BL.lvl && (S.level >= 2 || qs.get("bliz") === "1" && !BL.auto)) {
        BL.capN = void 0;
        BL.meltK = 1;
        if (blOn(true)) {
          BL.auto = true;
          BL.lvl = true;
        }
      } else if (BL.lvl && S.level < 2 && qs.get("bliz") !== "1") {
        BL.lvl = false;
        blOn(false);
      }
    }
    if (S.fact > 2e-3 || BL.on || BL.melting) {
      if (qs.get("snih") !== "old" && gpEnsure()) {
        const bk = BL.on || BL.melting ? 1 : Math.min(1, S.fact);
        gpStep(Math.min(0.05, dt));
        GP.pts.visible = true;
        GP.pts.geometry.setDrawRange(0, Math.floor(GP.N * GP.N * bk));
        S.alive = Math.floor(GP.N * GP.N * bk);
        if (SN.flk) SN.flk.visible = false;
      } else {
        ensureFlakes();
        const n = Math.floor(MAXF * S.fact);
        SN.flk.geometry.setDrawRange(0, n);
        SN.flk.visible = true;
        S.alive = n;
      }
    } else {
      if (SN.flk && SN.flk.visible) {
        SN.flk.visible = false;
        S.alive = 0;
      }
      if (GP.pts && GP.pts.visible) {
        GP.pts.visible = false;
        S.alive = 0;
      }
    }
    S.ph += dt * (1 + S.burstK * 0.2);
    const gust = 1 + 0.5 * Math.sin(S.t * 0.35) + 0.3 * Math.sin(S.t * 1.1);
    U.uPh.value = S.ph;
    U.uAmp.value = 0.35 + 0.9 * S.burstK;
    U.uFall.value = 2 + S.burstK * 0.4;
    U.uWind.value.set(-0.55 * gust * (1 + S.burstK), 0.18 * gust);
    if (S.melting && S.act <= 0 && S.fact <= 3e-3 && DENT.f) {
      DENT.f.fill(0);
      DENT.u8.fill(128);
      DENT.bb = [DENT.N, DENT.N, -1, -1];
      DENT.dirty = true;
      DENT.act = false;
      DENT.tex.needsUpdate = true;
    }
    if (FX) {
      let on = 0;
      for (let i = 0; i < MAXFX; i++) {
        if (xl[i] <= 0) {
          if (FX.aA[i] > 0) {
            FX.aA[i] = 0;
            FX.pos[i * 3 + 1] = -1e4;
          }
          continue;
        }
        xl[i] -= dt;
        on++;
        xv[i * 3 + 1] -= 7 * dt;
        const j = i * 3;
        FX.pos[j] += xv[j] * dt;
        FX.pos[j + 1] += xv[j + 1] * dt;
        FX.pos[j + 2] += xv[j + 2] * dt;
        xv[j] *= 1 - dt * 1.5;
        xv[j + 2] *= 1 - dt * 1.5;
        const k = cellOf(FX.pos[j], FX.pos[j + 2]);
        if (k >= 0) {
          const fl = G.H[k] + snowAt(FX.pos[j], FX.pos[j + 2]);
          if (FX.pos[j + 1] < fl) {
            FX.pos[j + 1] = fl;
            xv[j + 1] = 0;
            xv[j] *= 0.2;
            xv[j + 2] *= 0.2;
          }
        }
        FX.aA[i] = clamp(xl[i] / xl0[i] * 1.6, 0, 1);
      }
      if (on || S.fxOn) {
        FX.g.attributes.position.needsUpdate = true;
        FX.g.attributes.aA.needsUpdate = true;
      }
      S.fxOn = on;
    }
    stepBalls(dt);
    dentTick(dt);
    S.simMs = S.simMs * 0.9 + (performance.now() - t0) * 0.1;
  }
  function frame(dt) {
    if (!G.ready) return;
    dt = Math.min(dt, 0.05);
    updRec();
    if (BL.pend) blPendTick();
    if (BL.depPend && G.ready && BL.ok !== false) {
      const dp = BL.depPend;
      if (blInit()) api.depth(dp[0], dp[1]);
    }
    if (SNOWTEST !== null && !BL.stDone) blSnowTestTick();
    if (BL.ok) {
      blCamStep(dt);
      suTick();
    }
    if (BL.suJob) suPump(BL.suLive ? 2 : 4);
    korTick();
    if (busy()) {
      camera.getWorldPosition(U.uCam.value);
      const fov = camera.fov || 60;
      U.uScale.value = renderer.domElement.height / (2 * Math.tan(fov * Math.PI / 360));
      U.uFloor.value = G.floorY;
      U.uCeil.value = G.ceilY;
      if (GP.rm) GP.rm.uniforms.uRes.value.set(renderer.domElement.width, renderer.domElement.height);
    }
    step(dt);
  }
  window.__nyTick = (dt) => {
    try {
      frame(dt);
    } catch (e) {
      if (!frame.we) {
        frame.we = 1;
        console.warn("ny tick", e);
      }
    }
  };
  function fSave() {
    F.lastSave = S.t;
    try {
      localStorage.setItem(F.key, JSON.stringify({ on: F.on ? 1 : 0, e: +F.e.toFixed(2), at: Date.now() }));
    } catch (e) {
    }
  }
  const api = {
    set(l) {
      if (F.on || F.melting) return S.level;
      S.level = clamp(Math.round(+l || 0), 0, 3);
      S.melting = false;
      if (S.level > 0) ensureSnow();
      return S.level;
    },
    level() {
      return F.on || F.melting ? +F.lc.toFixed(3) : +lcOf(S.act).toFixed(3);
    },
    /* безперервний: 0..3 як рівні, 3..4 «замело» */
    forever(on, at) {
      on = on === void 0 ? true : !!on;
      if (on) {
        if (!F.on || at !== void 0) {
          const lc = at !== void 0 ? clamp(+at || 1, 0.2, 4) : Math.max(1, F.melting ? F.lc : lcOf(S.act), S.level);
          F.melting = false;
          S.melting = false;
          F.e0 = Linv(lc);
          F.t0 = performance.now();
          F.e = F.e0;
          F.lc = lc;
          F.on = true;
          S.level = clamp(Math.ceil(lc - 1e-6), 1, 3);
          ensureSnow();
          fSave();
        }
        return true;
      }
      if (F.on) {
        F.on = false;
        F.melting = true;
        F.lc0 = Math.max(0.01, F.lc);
        S.level = 0;
        fSave();
      } else if (!F.melting && S.act > 2e-3) {
        S.melting = true;
        S.level = 0;
      }
      return false;
    },
    foreverState() {
      return { on: F.on, melting: F.melting, e: +F.e.toFixed(1), lc: +F.lc.toFixed(3), over: +U.uOver.value.toFixed(3), speed: F.speed };
    },
    surfaceAt: heightAtG,
    tovshcha: () => ({ dep: +PV.dep.toFixed(2), off: +PV.off.toFixed(2), vis: PV.vis }),
    /* snih4: глибина ока під снігом */
    burst(sec) {
      S.burst = +sec || 4;
      if (S.level < 2) S.level = 2;
      S.fact = Math.max(S.fact, 0.5);
      ensureSnow();
    },
    throwBall,
    melt() {
      BL.dep01 = 0;
      BL.depPend = null;
      BL.fast = 0;
      try {
        localStorage.setItem("ny_snow_dep", "0");
      } catch (e) {
      }
      if (BL.ok && (BL.on || BL.mean > 3e-3)) {
        BL.manual = false;
        BL.lvl = false;
        blOn(false);
      }
      if (F.on) return api.forever(false);
      S.melting = true;
    },
    /* kom2 */
    melting() {
      return !!(F.melting || S.melting);
    },
    cancelMelt() {
      if (F.melting) {
        F.melting = false;
        F.lc = 0;
        U.uOver.value = 0;
      }
      S.melting = false;
    },
    defaults() {
      api.reset();
      F.e = 0;
      F.lc = 0;
      BL.dep01 = 0;
      BL.depPend = null;
      BL.pend = false;
      BL.fast = 0;
      BL.fastWas = 0;
      BL.auto = false;
      BL.amount = 0.5;
      if (GP.pts) GP.pts.visible = false;
      S.alive = 0;
      try {
        localStorage.removeItem("ny_snow_dep");
        localStorage.removeItem("ny_snow_amount");
      } catch (e) {
      }
    },
    reset() {
      blReset();
      F.on = false;
      F.melting = false;
      U.uOver.value = 0;
      try {
        localStorage.removeItem(F.key);
      } catch (e) {
      }
      S.act = 0;
      S.fact = 0;
      S.melting = false;
      S.level = 0;
      S.burst = 0;
      if (DENT.f) {
        DENT.f.fill(0);
        DENT.u8.fill(128);
        DENT.bb = [DENT.N, DENT.N, -1, -1];
        DENT.act = false;
        DENT.dirty = false;
        DENT.tex.needsUpdate = true;
      }
      for (const d of S.decals) {
        scene.remove(d);
        d.material.dispose();
      }
      S.decals.length = 0;
      if (SN.mesh) {
        SN.mesh.visible = false;
        SN.occ.visible = false;
        if (SN.fm) SN.fm.visible = false;
      }
      U.uGrow.value = 0;
      if (SN.flk) SN.flk.visible = false;
    },
    stat() {
      let cov = 0, mx = 0, sm = 0, n = 0;
      for (let q = 0; q < G.nvalid; q += 5) {
        n++;
        const k = G.valid[q], v = snowAt(G.ox + (k % G.nx + 0.5) * G.c, G.oz + ((k / G.nx | 0) + 0.5) * G.c);
        if (v > 0.02) {
          cov++;
          sm += v;
        }
        if (v > mx) mx = v;
      }
      return { level: S.level, act: +S.act.toFixed(2), flakes: S.alive | 0, deposits: 0, cover: +(cov / Math.max(1, n)).toFixed(3), maxCm: +(mx / WPM * 100).toFixed(1), avgCm: +(sm / Math.max(1, cov) / WPM * 100).toFixed(2), decals: S.decals.length, hits: S.hits | 0, simMs: +S.simMs.toFixed(3), grid: [G.nx, G.nz, +G.c.toFixed(3)], flat: G.flat, floorY: G.floorY, ceilY: G.ceilY, snow: S.loadState, tris: S.tris | 0, occTris: S.occTris | 0, dogCover: +S.dogCover.toFixed(2) };
    },
    depth(v, now) {
      if (v === void 0) return BL.dep01 ? Math.round(BL.dep01 * 100) : 0;
      v = clamp(+v || 0, 0, 100);
      try {
        localStorage.setItem("ny_snow_dep", String(Math.round(v)));
      } catch (e) {
      }
      if (v < 1) {
        BL.suJob = null;
        BL.suKey = null;
        BL.dep01 = 0;
        BL.depPend = null;
        BL.fast = 0;
        BL.manual = false;
        BL.lvl = false;
        if (F.on) api.forever(false);
        S.level = 0;
        S.melting = true;
        if (BL.ok) {
          BL.on = false;
          BL.melting = BL.mean > 3e-3 || BL.fastWas;
          BL.meltK = 12;
          BL.fastWas = 0;
          if (!BL.melting) {
            BL.capN = void 0;
            BL.meltK = 1;
          }
        }
        return 0;
      }
      BL.dep01 = v / 100;
      BL.amount = BL.dep01;
      try {
        localStorage.setItem("ny_snow_amount", String(Math.round(v)));
      } catch (e) {
      }
      if (!G.ready || !blInit()) {
        BL.depPend = [v, !!now];
        ensureSnow();
        return Math.round(v);
      }
      BL.depPend = null;
      if (!BL.on && BL.mean < 3e-3) BL.capN = 0.05;
      else if (BL.capN === void 0) BL.capN = Math.max(0.05, BL.max || 0);
      BL.vel = Math.max(Math.abs(blDep01(BL.dep01) * WPM - BL.capN) / 10, 0.5);
      BL.lastRead = BL.t - 1.6;
      BL.manual = true;
      BL.meltK = 1;
      blOn(true);
      BL.fast = 1;
      BL.fastWas = 1;
      BL.holdT = 0;
      if (now) {
        BL.capN = blDep01(BL.dep01) * WPM;
        for (let k = 0; k < 14; k++) blPass(10, true, false, 0);
        for (let k = 0; k < 60; k++) blPass(0.05, false, false, 0);
        blThPass();
        blRead();
      }
      return Math.round(v);
    },
    depthCm(v) {
      return Math.round(blDep01((v === void 0 ? BL.amount * 100 : +v) / 100) * 100);
    },
    depthStat() {
      return { dep: BL.dep01 || 0, cap: +(BL.capN || 0).toFixed(3), goal: +blTarget().toFixed(3), fast: BL.fast | 0, on: BL.on, mean: +BL.mean.toFixed(3), max: +BL.max.toFixed(3) };
    },
    snowAmount(v) {
      if (v !== void 0) {
        BL.amount = Math.max(0, Math.min(1, +v / 100));
        try {
          localStorage.setItem("ny_snow_amount", String(Math.round(BL.amount * 100)));
        } catch (e) {
        }
      }
      return Math.round(BL.amount * 100);
    },
    bliz(on) {
      BL.dep01 = 0;
      BL.fast = 0;
      BL.meltK = 1;
      if (on !== false) BL.capN = void 0;
      if (on === false) try {
        localStorage.setItem("ny_snow_dep", "0");
      } catch (e) {
      }
      BL.manual = on !== false;
      if (!BL.manual) BL.lvl = false;
      {
        const r = blOn(on !== false);
        if (!r && on !== false) {
          BL.pend = true;
          return "pending";
        }
        return r;
      }
    },
    blizTo(sec) {
      if (!BL.ok) {
        BL.pend = true;
        BL.pendT = sec;
        return { pending: true };
      }
      return blTo(sec);
    },
    blizStat() {
      return { on: BL.on, melting: BL.melting, ok: BL.ok, mean: +BL.mean.toFixed(4), max: +BL.max.toFixed(3), steps: BL.steps, ms: +BL.ms.toFixed(3), mass: BL.mass, smax: BL.ok ? blSimMat.uniforms.uSmax.value : 0, exN: BL.exN };
    },
    blizHeat() {
      return blHeat();
    },
    blizTop(x, z) {
      return blTop(x, z);
    },
    blizDog() {
      const i = window.__neytan && window.__neytan.info && window.__neytan.info();
      return { info: i, s: i ? blS(i.x, i.z) : null, lift: BL.dogL || 0, root: !!BL.dog };
    },
    blizReset() {
      BL.dep01 = 0;
      BL.depPend = null;
      BL.fast = 0;
      BL.capN = void 0;
      try {
        localStorage.setItem("ny_snow_dep", "0");
      } catch (e) {
      }
      blReset();
    },
    blizWind(m) {
      BL.wind = m === 1 || m === "вікно" || m === "window" ? 1 : 0;
      if (BL.wind) BL.wf = 0;
      try {
        if (BL.wind) winSync();
        else blRMap();
      } catch (e) {
      }
      return BL.wind ? "вікно" : "зверху";
    },
    blizDbg() {
      if (!BL.ok || !BL.cpu) return { ok: BL.ok, pend: !!BL.pend, on: BL.on, win: null, note: "BL не створено" };
      let mi = 0, mv = -1;
      for (let q = 0; q < BL.N * BL.N; q++) {
        if (BL.stat[q * 4 + 1] > 0.5 && BL.cpu[q] > mv) {
          mv = BL.cpu[q];
          mi = q;
        }
      }
      const i = mi % BL.N, j = mi / BL.N | 0, x = BL.x0 + (i + 0.5) * BL.cs, z = BL.z0 + (j + 0.5) * BL.cs, y = G.floorY + BL.stat[mi * 4] + mv;
      let se = 0, sn2 = 0;
      for (let q = 0; q < BL.N * BL.N; q++) if (BL.stat[q * 4 + 1] > 0.5) {
        se += BL.stat[q * 4 + 2];
        sn2++;
      }
      const wr = GP.mP && GP.mP.uniforms.uWinR ? GP.mP.uniforms.uWinR.value : null;
      let lb = null;
      try {
        const V = window.__vikno20;
        if (V && V.leaf) {
          const b = new THREE.Box3().setFromObject(V.leaf), hh = new THREE.Vector3();
          V.leaf.getWorldPosition(hh);
          lb = { min: b.min.toArray().map((v) => +v.toFixed(2)), max: b.max.toArray().map((v) => +v.toFixed(2)), hinge: hh.toArray().map((v) => +v.toFixed(2)), open: V.open };
        }
      } catch (e) {
      }
      return { win: { src: BL.winSrc, slit_z0z1_y0y1: wr ? [wr.x, wr.y, wr.z, wr.w].map((v) => +v.toFixed(2)) : null, leaf: lb, stepMs: +BL.ms.toFixed(1) }, edMean: +(se / Math.max(1, sn2)).toFixed(3), validCells: sn2, maxCell: [i, j], max: +mv.toFixed(3), world: [+x.toFixed(2), +y.toFixed(2), +z.toFixed(2)], n: +(-(x - 0.06338 * z + 0.02607 * y - 25.0593)).toFixed(3), note: "n>0 у кімнаті, n<0 надворі" };
    },
    blizWinSrc() {
      return { src: BL.winSrc || "fallback", R: GP.mP && GP.mP.uniforms.uWinR ? GP.mP.uniforms.uWinR.value.toArray() : null };
    },
    blizWinR(a) {
      if (GP.mP && GP.mP.uniforms.uWinR) GP.mP.uniforms.uWinR.value.set(a[0], a[1], a[2], a[3]);
    },
    blizU(k, v) {
      if (k === "mass") BL.mass = v;
      else if (k === "smaxK") {
        BL.smaxK = v;
        blSimMat.uniforms.uSmax.value = (G.ceilY - G.floorY) * v;
      }
      return BL.mass;
    },
    sim(sec) {
      ensureSnow();
      const n = Math.min(4e3, Math.round(sec * 30));
      for (let q = 0; q < n; q++) step(1 / 30);
      U.uGrow.value = S.act;
      return this.stat();
    },
    ready() {
      return G.ready;
    },
    snowReady() {
      return S.loadState === "ready";
    },
    warm() {
      ensureSnow();
      try {
        if (warm.d) return;
        warm.d = 1;
        const c0 = document.createElement("canvas");
        c0.width = 4;
        c0.height = 4;
        const t0 = new THREE.CanvasTexture(c0), lm = new THREE.Mesh(quadGeo, quadMat(t0, 16777215)), bm = new THREE.Mesh(ballGeo, new THREE.MeshBasicMaterial({ color: 16777215 }));
        lm.position.set(0, -500, 0);
        bm.position.set(0, -500, 0);
        scene.add(lm);
        scene.add(bm);
        renderer.compile(scene, camera);
        scene.remove(lm);
        scene.remove(bm);
        t0.dispose();
        lm.material.dispose();
        bm.material.dispose();
      } catch (e) {
      }
    },
    /* stres: прогрів у простої, щоб перша !сніг не гальмувала кадр */
    spray,
    snowAt,
    stamp,
    heightAt: (x, z) => snowThickU(x, z),
    heightAtM: (x, z) => snowThickU(x, z) / WPM,
    cellOf,
    grid: G,
    state: S,
    U,
    snowObj: SN,
    dent: DENT,
    deepSpot(x, z, rmax) {
      let best = null, bd = 1e9;
      const k0 = cellOf(x, z);
      if (k0 < 0) return null;
      const gi = k0 % G.nx, gj = k0 / G.nx | 0, R = Math.floor(rmax / G.c);
      for (let dj = -R; dj <= R; dj += 3) for (let di = -R; di <= R; di += 3) {
        const i = gi + di, j = gj + dj;
        if (i < 1 || j < 1 || i >= G.nx - 1 || j >= G.nz - 1) continue;
        const k = j * G.nx + i;
        if (G.blocked[k] || G.NYv[k] < 0.7) continue;
        const sx = G.ox + (i + 0.5) * G.c, sz = G.oz + (j + 0.5) * G.c, sn = snowAt(sx, sz);
        if (sn < 0.1) continue;
        const d = Math.hypot(di, dj);
        if (d < bd && d * G.c > 1.5) {
          bd = d;
          best = [sx, sz, sn];
        }
      }
      return best;
    },
    addCover(v) {
      S.dogCover = clamp(S.dogCover + v, 0, 1);
    },
    setCover(v) {
      S.dogCover = clamp(v, 0, 1);
    },
    cover() {
      return S.dogCover;
    }
  };
  (window.__chatHooks = window.__chatHooks || []).push((login, text, tags, isMod) => {
    const m = /^!(сніг|снег)\s+(вікно|окно|зверху|сверху)\s*$/i.exec(String(text || "").trim());
    if (m && isMod) {
      api.blizWind(/^(вікно|окно)$/i.test(m[2]) ? 1 : 0);
    }
  });
  BL.sucil = qs.get("sucil") !== "0";
  setTimeout(blWarm, 3e3);
  api.sucil = (on) => {
    if (on && typeof on === "object") {
      BL.suKt = on.k == null ? null : +on.k;
    } else if (on !== void 0) {
      BL.sucil = !!on;
      BL.suFail = false;
      BL.suMean = -9;
      BL.suJob = null;
      BL.suKey = null;
      try {
        suApply();
        suPump(Infinity);
      } catch (e) {
        console.warn("snih8", e);
      }
    }
    const st = BL.suStats || {};
    return { on: BL.sucil, fail: !!BL.suFail, grow: BL.suLive ? BL.suG : 0, capN: BL.capN, live: suOn(), ms: BL.suMs, planes: BL.suInfo, maxSlice: st.maxSlice, total: st.total, frames: st.frames, wall: st.wall, maxAll: BL.suMaxAll, done: BL.suDone || 0, busy: !!BL.suJob };
  };
  api.pile = PILE;
  api._dbg = { G, SM, BL, KOR, get BLK() {
    return BLK;
  } };
  NY = window.__ny = api;
  setTimeout(() => {
    try {
      ensureSnow();
    } catch {
    }
  }, 1500);
  async function attach(s) {
    buildGrid(s);
    if (SN.meta) buildDrift();
    if (S.level > 0) ensureSnow();
  }
  if (window.__surf) {
    await attach(window.__surf);
  } else {
    let tries = 0;
    while (!window.__surf && tries < 16) {
      await new Promise((r) => setTimeout(r, 250));
      tries++;
    }
    await attach(window.__surf || await flatSurf());
    if (G.flat) {
      const iv = setInterval(async () => {
        if (window.__surf) {
          clearInterval(iv);
          await attach(window.__surf);
        }
      }, 2e3);
    }
  }
  try {
    const sv = JSON.parse(localStorage.getItem(F.key) || "null");
    if (sv && sv.on) {
      F.e0 = (+sv.e || 0) + Math.max(0, (Date.now() - (+sv.at || Date.now())) / 1e3) * F.speed;
      F.t0 = performance.now();
      F.e = F.e0;
      F.lc = Lp(F.e);
      F.on = true;
      S.level = clamp(Math.ceil(F.lc - 1e-6), 1, 3);
      S.act = actOf(F.lc);
      S.fact = S.act;
      U.uOver.value = clamp(F.lc - 3, 0, 1);
      ensureSnow();
    } else if (qs.get("snig") === "forever") api.forever(true);
    const dp0 = +(localStorage.getItem("ny_snow_dep") || 0);
    if (dp0 >= 1 && qs.get("snowtest") === null) BL.depPend = [dp0, true];
  } catch (e) {
  }
  return NY;
}
export {
  initNy
};
