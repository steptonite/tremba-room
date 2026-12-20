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
    uLight: { value: 1 }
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
        vec2 g = floor((P.xz - uO) / uC); bool hide = g.x < 0.0 || g.y < 0.0 || g.x >= uN.x || g.y >= uN.y;
        if (!hide){ float h = texelFetch(tH, ivec2(g), 0).r; hide = h > uCeil - 0.2 || P.y < h + 0.03; }
        vec4 mv = viewMatrix * vec4(P, 1.0); float d = -mv.z; float px = size * uScale / max(d, 0.05);
        float edge = 1.0 - smoothstep(0.38, 0.5, max(abs(rel.x), abs(rel.y)) / ${FBOX.toFixed(1)}); float ey = smoothstep(0.0, 0.6, y - uFloor) * smoothstep(0.0, 0.6, uCeil - y);
        vA = smoothstep(0.15, 0.9, d) * edge * ey; vS = min(1.0, px / 1.6); gl_PointSize = clamp(px, 1.0, 48.0); gl_Position = projectionMatrix * mv;
        if (hide || px < 0.3) gl_Position = vec4(2.0, 2.0, 2.0, 1.0); }`,
    fragmentShader: `uniform float uLight; varying float vA; varying float vS;
      void main(){ vec2 q = gl_PointCoord * 2.0 - 1.0; float r = dot(q, q); float a = smoothstep(1.0, 0.15, r) * vA * vS; if (a < 0.01) discard;
        gl_FragColor = vec4(vec3(0.80, 0.88, 1.0) * 0.9 * uLight, a * 0.72); }`
  });
  const fxMat = new THREE.ShaderMaterial({
    uniforms: U,
    transparent: true,
    depthWrite: false,
    depthTest: true,
    vertexShader: `attribute float aSize; attribute float aA; varying float vA; varying float vS; uniform float uScale;
      void main(){ vec4 mv = viewMatrix * vec4(position, 1.0); float d = -mv.z; float px = aSize * uScale / max(d, 0.05); vA = aA * smoothstep(0.15, 0.9, d); vS = min(1.0, px / 1.6);
        gl_PointSize = clamp(px, 1.0, 48.0); gl_Position = projectionMatrix * mv; if (px < 0.3 || aA <= 0.0) gl_Position = vec4(2.0, 2.0, 2.0, 1.0); }`,
    fragmentShader: `uniform float uLight; varying float vA; varying float vS;
      void main(){ vec2 q = gl_PointCoord * 2.0 - 1.0; float a = smoothstep(1.0, 0.15, dot(q, q)) * vA * vS; if (a < 0.01) discard; gl_FragColor = vec4(vec3(0.80, 0.88, 1.0) * 0.9 * uLight, a * 0.72); }`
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
  const gpHead = `precision highp float; uniform sampler2D tP, tV, tH; uniform vec2 uO; uniform float uC; uniform vec2 uN; uniform float uDt, uTm, uFloorY; uniform float uHasH; uniform sampler2D tSimS, tStatB; uniform vec2 uSO; uniform float uSCs, uSN, uBliz, uCeilY, uGN;
    float h1(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
    float fw(vec3 p){ return p.x - 0.06338 * p.z + 0.02607 * p.y - 25.0593; }
    float wnd(float t){ return 1.6 + 0.9 * sin(t * 0.35) + 0.5 * sin(t * 1.1) + 0.3 * sin(t * 2.7); }
    vec3 turb(vec3 p, float t){ return vec3(sin(p.y * 0.7 + t * 1.1 + sin(p.z * 0.5)), 0.5 * sin(p.x * 0.6 + t * 0.9 + p.z * 0.8), cos(p.y * 0.55 - t * 1.3 + p.x * 0.4 + sin(p.z * 0.9 + t * 0.5))) * 0.9; }`;
  const gpVelFS = gpHead + `void main(){ ivec2 c = ivec2(gl_FragCoord.xy); vec4 P = texelFetch(tP, c, 0), V = texelFetch(tV, c, 0); float sz = P.w, ph = V.w; vec3 p = P.xyz;
      float vt = 3.0 + (sz - 0.04) / 0.06 * 3.5; vec3 tg = vec3(-wnd(uTm), -vt, 0.35 * sin(uTm * 0.23)); tg += turb(p, uTm) * (1.0 + 0.8 * (0.09 - sz) * 10.0);
      tg.x += 0.7 * sin(uTm * (2.0 + 3.0 * fract(ph * 7.1)) + ph * 6.283) * (0.12 + sz * 4.0); tg.z += 0.7 * cos(uTm * (1.7 + 2.0 * fract(ph * 3.7)) + ph * 6.283) * (0.12 + sz * 4.0);
      float dd = length(vec3(p.x - ${GPXW.toFixed(1)}, (p.y - ${GPW.cy.toFixed(1)}) * 0.7, p.z - ${GPW.cz.toFixed(1)})); tg.x -= 1.8 * exp(-dd * dd / 60.0) * step(p.x, ${(GPXW + 6).toFixed(1)}); tg.y += 0.5 * exp(-dd * dd / 60.0);
      float k = 1.5 + (0.10 - sz) * 30.0; V.xyz += (tg - V.xyz) * (1.0 - exp(-uDt * k)); gl_FragColor = V; }`;
  const gpPosFS = gpHead + `void main(){ ivec2 c = ivec2(gl_FragCoord.xy); vec4 P = texelFetch(tP, c, 0), V = texelFetch(tV, c, 0); vec3 p = P.xyz, q = p + V.xyz * uDt; bool dead = false; float sz = P.w;
      if (uBliz > 0.5 && mod(float(c.x + c.y), 2.0) < 0.5){ ivec2 cc = ivec2(floor((q.xz - uSO) / uSCs)); bool inD = cc.x >= 0 && cc.y >= 0 && cc.x < int(uSN) && cc.y < int(uSN); bool kill = false;
        if (inD){ vec4 st = texelFetch(tStatB, cc, 0); if (st.g > 0.5){ if (q.y < uFloorY + st.r + texelFetch(tSimS, cc, 0).r + 0.02) kill = true; } else if (q.y < uFloorY) kill = true; } else if (q.y < uFloorY) kill = true;
        if (q.y > uCeilY + 1.0 || abs(q.x) > 200.0) kill = true;
        if (kill){ vec2 s0 = vec2(c) + fract(uTm * 0.137) * 91.7; float rz = h1(s0 + 5.5); vec2 pick = vec2(0.0); for (int it = 0; it < 8; it++){ vec2 rr = vec2(h1(s0 + float(it) * 7.3 + 1.1), h1(s0 + float(it) * 3.7 + 2.9)); ivec2 c2 = ivec2(floor(rr * uSN)); if (texelFetch(tStatB, c2, 0).g > 0.5){ pick = (vec2(c2) + vec2(h1(s0 + 9.1 + float(it)), h1(s0 + 4.4 + float(it)))) * uSCs + uSO; break; } }
          q = vec3(pick.x, uCeilY - 0.3 - 2.5 * rz, pick.y); sz = 0.04 + 0.06 * h1(s0 + 11.9) * h1(s0 + 11.9); }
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
    const base = () => ({ tP: { value: null }, tV: { value: null }, tH: U.tH, uO: U.uO, uC: U.uC, uN: U.uN, uDt: { value: 0.016 }, uTm: { value: 0 }, uFloorY: { value: G.floorY }, uHasH: { value: 0 }, tSimS: { value: null }, tStatB: { value: null }, uSO: { value: new THREE.Vector2() }, uSCs: { value: 1 }, uSN: { value: 256 }, uBliz: { value: 0 }, uCeilY: { value: 8 }, uGN: { value: 128 } });
    const vs = "void main(){ gl_Position = vec4(position.xy, 0.0, 1.0); }";
    GP.mV = new THREE.ShaderMaterial({ uniforms: base(), vertexShader: vs, fragmentShader: gpVelFS, depthTest: false, depthWrite: false });
    GP.mP = new THREE.ShaderMaterial({ uniforms: base(), vertexShader: vs, fragmentShader: gpPosFS, depthTest: false, depthWrite: false });
    GP.scene = new THREE.Scene();
    GP.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    GP.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), GP.mV);
    GP.scene.add(GP.quad);
    const rm = new THREE.ShaderMaterial({
      uniforms: { tP: { value: null }, tV: { value: null }, uScale: U.uScale, uLight: U.uLight, uTm: { value: 0 }, uCam: U.uCam, uRes: { value: new THREE.Vector2(1280, 720) }, uDay: { value: 0 }, uBliz: { value: 0 }, uGN: { value: GP.N } },
      transparent: true,
      depthWrite: false,
      depthTest: true,
      vertexShader: `attribute vec2 aUV; uniform sampler2D tP, tV; uniform float uScale, uTm; uniform vec3 uCam; uniform vec2 uRes; uniform float uBliz, uGN; varying float vA, vOut, vAng, vStr, vSoft;
        float fw(vec3 p){ return p.x - 0.06338 * p.z + 0.02607 * p.y - 25.0593; }
        void main(){ vec4 P = texture2D(tP, aUV), V = texture2D(tV, aUV); float sz = P.w; vec4 mv = viewMatrix * vec4(P.xyz, 1.0); float d = -mv.z; bool out_ = fw(P.xyz) > 0.0; vOut = out_ ? 1.0 : 0.0;
          float vis = 1.0; if (out_){ if (fw(uCam) < 0.0){ float fc = fw(uCam), t = fc / (fc - fw(P.xyz)); vec3 hh = uCam + (P.xyz - uCam) * t; vis = step(-3.9, hh.z) * step(hh.z, 4.7) * step(-2.3, hh.y) * step(hh.y, 6.8); } else vis = 0.0; }
          else { float fi = fw(P.xyz); vis = (1.0 - smoothstep(1.5, 5.0, -fi)) * (1.0 - smoothstep(-0.3, 0.0, fi)) * step(3.0, P.z) * step(P.z, 5.0) * step(-2.3, P.y) * step(P.y, 5.0); }
          vec2 gid = floor(aUV * uGN); if (uBliz > 0.5 && mod(gid.x + gid.y, 2.0) < 0.5){ vis = 1.0; out_ = false; vOut = 0.0; }
          float near = smoothstep(9.0, 2.5, d); float px = 0.6 * sz * uScale / max(d, 0.05) * (1.0 + 0.9 * near); /* snih18: пластівці -40% */ vSoft = near;
          vec4 c0 = projectionMatrix * mv, c1 = projectionMatrix * (viewMatrix * vec4(P.xyz + V.xyz * 0.07, 1.0)); vec2 sd = (c1.xy / c1.w - c0.xy / c0.w) * 0.5 * uRes; float ln = length(sd);
          vAng = atan(sd.y, sd.x); vStr = 1.0 + clamp(ln * 0.25 / max(px, 2.0), 0.0, 0.9);
          vA = vis * smoothstep(0.15, 0.9, d) * smoothstep(14.5, 11.0, P.y) * mix(1.0, 0.55, near);
          gl_PointSize = clamp(px * vStr, 3.0, 64.0); gl_Position = c0; if (vA <= 0.0 || px < 1.5 || d < 0.1) gl_Position = vec4(2.0, 2.0, 2.0, 1.0); }`,
      fragmentShader: `uniform float uLight, uDay; varying float vA, vOut, vAng, vStr, vSoft;
        void main(){ vec2 q = gl_PointCoord * 2.0 - 1.0; q.y = -q.y; float cs = cos(vAng), sn = sin(vAng); vec2 r = vec2(cs * q.x + sn * q.y, -sn * q.x + cs * q.y); r.x *= vStr;
          float d2 = dot(r, r); float a = (1.0 - smoothstep(0.45, 1.0, sqrt(d2))) * vA; if (a < 0.01) discard; /* snih18: чіткіші краї */
          vec3 col = mix(vec3(1.0, 0.99, 0.96), mix(vec3(0.97, 0.96, 0.93), vec3(0.78, 0.80, 0.84), uDay), vOut) * uLight; gl_FragColor = vec4(col, a * 0.9); }`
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
    {
      const vk = window.__vikno;
      GP.rm.uniforms.uDay.value = vk && vk.uni && vk.uni.uNight ? 1 - vk.uni.uNight.value : 0;
    }
  }
  const BL = { N: 256, ok: null, on: false, melting: false, cur: 0, mean: 0, max: 0, steps: 0, ms: 0, mass: 0.16, smaxK: 0.55, t: 0, lastRead: -9, cpu: null, buf: null, x0: 0, z0: 0, cs: 1, exN: 1, stat: null, rt: [null, null], dep: null, mesh: null, occ: null, fresh: false };
  const SM = BL;
  BL.cutA = new THREE.Vector4();
  BL.cutB = new THREE.Vector4();
  BL.ud = 0;
  BL.dogLift = 0;
  const BLSIMFS = `precision highp float;
    uniform sampler2D tState, tStat, tDep; uniform float uN, uDt, uMelt, uThr, uSmax, uDepK, uCsS, uFY; uniform vec2 uOS; uniform vec4 uCutA, uCutB;
    ivec2 cl(ivec2 c){ return clamp(c, ivec2(0), ivec2(int(uN) - 1)); }
    vec4 S(ivec2 c){ return texelFetch(tState, cl(c), 0); }
    vec4 Q(ivec2 c){ return texelFetch(tStat, cl(c), 0); }
    void main(){ ivec2 c = ivec2(gl_FragCoord.xy); vec4 q = Q(c); if (q.g < 0.5){ gl_FragColor = vec4(0.0); return; }
      float s = S(c).r, H = q.r, T = H + s, ds = 0.0;
      for (int k = 0; k < 4; k++){ ivec2 o = k == 0 ? ivec2(1, 0) : k == 1 ? ivec2(-1, 0) : k == 2 ? ivec2(0, 1) : ivec2(0, -1); vec4 qn = Q(c + o); if (qn.g < 0.5) continue;
        float sn = S(c + o).r, Tn = qn.r + sn; float di = Tn - T - uThr; if (di > 0.0) ds += min(sn * 0.25, di * 0.2); float dO = T - Tn - uThr; if (dO > 0.0) ds -= min(s * 0.25, dO * 0.2); }
      s += ds + texelFetch(tDep, c, 0).r * uDepK; s = clamp(s, 0.0, max(uSmax - H, 0.0) + 0.5); /* ліміт - абсолютний рівень (≈55% висоти кімнати), на меблях тонший шар */ { vec2 wp = uOS + (vec2(c) + 0.5) * uCsS; for (int k = 0; k < 2; k++){ vec4 ct = k == 0 ? uCutA : uCutB; if (ct.z > 0.0){ float d = length(wp - ct.xy); if (d < ct.z){ float w = 1.0 - smoothstep(ct.z * 0.55, ct.z, d); float tg = max(ct.w - uFY - H, 0.0); if (tg < s) s -= (s - tg) * w * min(1.0, uDt * 6.0); } } } } /* порожнина/борозна від камери й пса */
      if (uMelt > 0.0) s *= exp(-uMelt * uDt);
      gl_FragColor = vec4(s, 0.0, 0.0, 1.0); }`;
  const blVS = "void main(){ gl_Position = vec4(position.xy, 0.0, 1.0); }";
  const blSimMat = new THREE.ShaderMaterial({ uniforms: { tState: { value: null }, tStat: { value: null }, tDep: { value: null }, uN: { value: 256 }, uDt: { value: 0.05 }, uMelt: { value: 0 }, uThr: { value: 0.17 }, uSmax: { value: 9 }, uDepK: { value: 1 }, uCsS: { value: 0.25 }, uFY: { value: 0 }, uOS: { value: new THREE.Vector2() }, uCutA: { value: new THREE.Vector4() }, uCutB: { value: new THREE.Vector4() } }, vertexShader: blVS, fragmentShader: BLSIMFS, depthTest: false, depthWrite: false });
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
        vM = 0.0; if (ok){ vec4 st = texelFetch(tStat, c, 0); float sf = uFloorY + st.r + texelFetch(tState, c, 0).r + 0.02; ok = st.g > 0.5 && q.y < sf && P.y >= sf - 0.5; vM = uMass * P.w / 0.07; }
        gl_PointSize = 5.0; gl_Position = ok ? vec4((vec2(c) + 0.5) / uN * 2.0 - 1.0, 0.0, 1.0) : vec4(2.0, 2.0, 2.0, 1.0); }`,
    fragmentShader: `varying float vM; void main(){ vec2 q = gl_PointCoord * 2.0 - 1.0; gl_FragColor = vec4(vM * exp(-dot(q, q) * 3.0) / 6.41, 0.0, 0.0, 1.0); }`
  });
  const blMeshMat = new THREE.ShaderMaterial({
    uniforms: { tState: { value: null }, tStat: { value: null }, uN: { value: 256 }, uCs: { value: 1 }, uSO: { value: new THREE.Vector2() }, uLight: U.uLight, uBury: { value: 0 } },
    transparent: true,
    depthWrite: true,
    depthTest: true,
    side: THREE.DoubleSide,
    vertexShader: `uniform sampler2D tState, tStat; uniform float uN, uCs; uniform vec2 uSO; varying vec3 vN, vW; varying float vT, vLap, vEd;
      ivec2 cl(ivec2 c){ return clamp(c, ivec2(0), ivec2(int(uN) - 1)); }
      float sAt(ivec2 c){ c = cl(c); return texelFetch(tStat, c, 0).g > 0.5 ? texelFetch(tState, c, 0).r : 0.0; }
      float hAt(ivec2 c){ return texelFetch(tStat, cl(c), 0).r; }
      float ok1(ivec2 c, float H0){ c = cl(c); return (texelFetch(tStat, c, 0).g > 0.5 && abs(texelFetch(tStat, c, 0).r - H0) < 0.8) ? texelFetch(tState, c, 0).r : -1.0; }
      float tAt(ivec2 c, float H0, float T0){ c = cl(c); return (texelFetch(tStat, c, 0).g > 0.5 && abs(texelFetch(tStat, c, 0).r - H0) < 0.8) ? texelFetch(tStat, c, 0).r + texelFetch(tState, c, 0).r : T0; }
      void main(){ ivec2 c = ivec2(floor((position.xz - uSO) / uCs)); float H0 = hAt(c), s0 = sAt(c); float T0 = H0 + s0;
        float acc = 0.0, w = 0.0; for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++){ float v = ok1(c + ivec2(i, j), H0); float wt = (i == 0 ? 2.0 : 1.0) * (j == 0 ? 2.0 : 1.0); if (v >= 0.0){ acc += v * wt; w += wt; } }
        float sm = w > 0.0 ? acc / w : s0;
        float tl = tAt(c + ivec2(-2, 0), H0, T0), tr = tAt(c + ivec2(2, 0), H0, T0), td = tAt(c + ivec2(0, -2), H0, T0), tu = tAt(c + ivec2(0, 2), H0, T0);
        vN = normalize(vec3(-1.8 * (tr - tl) / (4.0 * uCs), 1.0, -1.8 * (tu - td) / (4.0 * uCs)));
        float la = 0.0, lw = 0.0; for (int k = 0; k < 4; k++){ ivec2 o = (k == 0 ? ivec2(3, 0) : k == 1 ? ivec2(-3, 0) : k == 2 ? ivec2(0, 3) : ivec2(0, -3)); float v = ok1(c + o, H0); if (v >= 0.0){ la += v; lw += 1.0; } }
        vLap = lw > 0.0 ? la / lw - sm : 0.0; float ed = smoothstep(0.0, 1.0, texelFetch(tStat, cl(c), 0).b); sm *= ed; vEd = ed; vT = sm; /* snih21: товщина 0 на шві (межа/стрибок H), висота = власна H клітинки */ vW = vec3(position.x, position.y + sm + 0.012, position.z); gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.0); }`,
    fragmentShader: `uniform float uLight, uBury; varying vec3 vN, vW; varying float vT, vLap, vEd;
      float h21(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y); }
      void main(){ float cm = ${CMU.toFixed(4)}; vec3 gn = normalize(cross(dFdx(vW), dFdy(vW))); if (abs(gn.y) < 0.5) discard; /* крутий перепад між клітинками (меблі) - без завіс і бурульок */
        float a = smoothstep(0.05 * cm, 0.7 * cm, vT) * 0.98 * mix(smoothstep(0.35, 1.4, length(vW - cameraPosition)), 1.0, uBury) * smoothstep(0.05, 0.5, vEd); if (a < 0.01) discard;
        vec3 n = normalize(vN + 0.16 * vec3(vn(vW.xz * 9.0) - 0.5, 0.0, vn(vW.zx * 9.0 + 7.3) - 0.5)); vec3 L = normalize(vec3(0.55, 0.80, 0.12)); vec3 V = normalize(cameraPosition - vW);
        float nl = clamp(dot(n, L), 0.0, 1.0); float ao = 1.0 - 0.45 * smoothstep(0.0, 0.35, vLap);
        vec3 hem = mix(vec3(0.58, 0.67, 0.84), vec3(0.97, 0.98, 1.0), n.y * 0.5 + 0.5);
        vec3 col = 0.90 * (hem * 0.52 + vec3(1.0, 0.97, 0.92) * nl * 0.50) * ao * clamp(uLight, 0.6, 1.1); col = min(col, vec3(0.92));
        vec2 gp = floor(vW.xz * 55.0); float sp = step(0.988, h21(gp)) * pow(max(dot(n, normalize(L + V)), 0.0), 6.0); col += vec3(0.07) * sp * (0.6 + 0.4 * sin(h21(gp + 3.0) * 40.0 + cameraPosition.x * 3.0));
        if (cameraPosition.y < vW.y - 0.02){ float dd = length(vW - cameraPosition); col = vec3(0.70, 0.84, 1.0) * (0.75 + 0.25 * vn(vW.xz * 5.0)) * exp(-dd / 14.0); } /* знизу: світла «стеля» */
        gl_FragColor = vec4(col, a); }`
  });
  const blOccMat = new THREE.ShaderMaterial({
    uniforms: { tState: blMeshMat.uniforms.tState, tStat: blMeshMat.uniforms.tStat, uN: blMeshMat.uniforms.uN, uCs: blMeshMat.uniforms.uCs, uSO: blMeshMat.uniforms.uSO },
    colorWrite: false,
    depthWrite: true,
    side: THREE.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: 6,
    polygonOffsetUnits: 12,
    /* snih21: окклюдер пише глибину лише там, де є видимий сніг (шов і тонке - discard), інакше темні зубці на підлозі */
    vertexShader: `uniform sampler2D tState, tStat; uniform float uN, uCs; uniform vec2 uSO; varying float vK, vS;
      void main(){ ivec2 c = clamp(ivec2(floor((position.xz - uSO) / uCs)), ivec2(0), ivec2(int(uN) - 1)); vK = texelFetch(tStat, c, 0).b; vS = texelFetch(tState, c, 0).r * vK; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `varying float vK, vS; void main(){ if (vK < 0.34 || vS < ${(0.06 * CMU).toFixed(4)}) discard; gl_FragColor = vec4(0.0); }`
  });
  function blInit() {
    if (BL.ok !== null) return BL.ok;
    if (!G.ready || !gpEnsure()) return false;
    BL.ok = false;
    try {
      if (!renderer.capabilities.isWebGL2 || !renderer.extensions.get("EXT_color_buffer_float")) return false;
    } catch (e) {
      return false;
    }
    const nx = G.nx, nz = G.nz, n = nx * nz, c = G.c, fy = G.floorY, ETOP = 5.6, N = SM.N, valid = new Float32Array(n), wh = new Float32Array(n);
    for (let q = 0; q < n; q++) {
      const e = G.H[q] - fy;
      if (!G.blocked[q] && e > -0.6 && e < ETOP) {
        valid[q] = 1;
        wh[q] = e;
      }
    }
    let Hn = boxBlur(wh, 3), Hd = boxBlur(valid, 3);
    const Hs = new Float32Array(n);
    for (let q = 0; q < n; q++) Hs[q] = Hd[q] > 0.02 ? Hn[q] / Hd[q] : 0;
    const hv = new Float32Array(n), vv = new Float32Array(n);
    for (let q = 0; q < n; q++) {
      const o = valid[q] > 0 || Hd[q] > 0.25;
      hv[q] = o ? Hs[q] : 0;
      vv[q] = o ? 1 : 0;
    }
    Hn = boxBlur(hv, 3);
    const Hd2 = boxBlur(vv, 3);
    for (let q = 0; q < n; q++) if (Hd2[q] > 0.02) Hs[q] = Hn[q] / Hd2[q];
    const fill = new Uint8Array(n);
    let seed = cellOf(2, 0);
    if (seed < 0 || !valid[seed]) {
      seed = -1;
      for (let q = 0; q < n; q++) if (valid[q]) {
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
    const stat = new Float32Array(N * N * 4), pos = new Float32Array(N * N * 3), idx = [];
    let exN = 0;
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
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
    for (let j = 0; j < N - 1; j++) for (let i = 0; i < N - 1; i++) {
      const a = j * N + i, b = a + 1, cc = a + N, d = cc + 1;
      if (stat[a * 4 + 1] && stat[b * 4 + 1] && stat[cc * 4 + 1] && stat[d * 4 + 1]) {
        const h = [stat[a * 4], stat[b * 4], stat[cc * 4], stat[d * 4]];
        if (Math.max(...h) - Math.min(...h) < 1.1) idx.push(a, cc, b, b, cc, d);
      }
    }
    {
      const ed = new Uint8Array(N * N).fill(9), fr = [];
      const okc = (i, j) => i >= 0 && j >= 0 && i < N && j < N && stat[(j * N + i) * 4 + 1] > 0.5;
      for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
        const v = j * N + i;
        if (!stat[v * 4 + 1]) {
          ed[v] = 0;
          continue;
        }
        let sd = false;
        for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          if (!okc(i + a, j + b) || Math.abs(stat[((j + b) * N + i + a) * 4] - stat[v * 4]) >= 0.3) {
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
      }
      for (let v = 0; v < N * N; v++) stat[v * 4 + 2] = stat[v * 4 + 1] > 0.5 ? Math.min(ed[v], 3) / 3 : 0;
    }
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
    BL.rt = [mk(THREE.FloatType), mk(THREE.FloatType)];
    BL.dep = mk(THREE.HalfFloatType);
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
    BL.tsStat = ts;
    if (idx.length) {
      const g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
      g.setIndex(new THREE.BufferAttribute(new Uint32Array(idx), 1));
      BL.mesh = new THREE.Mesh(g, blMeshMat);
      BL.mesh.frustumCulled = false;
      BL.mesh.renderOrder = 1401;
      BL.mesh.visible = false;
      BL.mesh.name = "nyBlizzard";
      scene.add(BL.mesh);
      BL.occ = new THREE.Mesh(g, blOccMat);
      BL.occ.frustumCulled = false;
      BL.occ.renderOrder = 1300;
      BL.occ.visible = false;
      BL.occ.name = "nyBlizOcc";
      scene.add(BL.occ);
    }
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
  function blPass(dt, dep, melt) {
    const u = blSimMat.uniforms, src = BL.rt[BL.cur], dst = BL.rt[1 - BL.cur];
    u.tState.value = src.texture;
    u.tDep.value = BL.dep.texture;
    u.uDt.value = dt;
    u.uDepK.value = dep ? 1 : 0;
    u.uMelt.value = melt ? 1 / 40 : 0;
    u.uCsS.value = BL.cs;
    u.uFY.value = G.floorY;
    u.uOS.value.set(BL.x0, BL.z0);
    u.uCutA.value.copy(BL.cutA);
    u.uCutB.value.copy(BL.cutB);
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
    du.uMass.value = BL.mass;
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
  function blRead() {
    const N = BL.N;
    renderer.readRenderTargetPixels(BL.rt[BL.cur], 0, 0, N, N, BL.buf);
    let sum = 0, mx = 0;
    for (let q = 0; q < N * N; q++) {
      const v = BL.buf[q * 4];
      BL.cpu[q] = v;
      if (BL.stat[q * 4 + 1] > 0.5) {
        sum += v;
        if (v > mx) mx = v;
      }
    }
    BL.mean = sum / BL.exN;
    BL.max = mx;
  }
  function blPost(sP, vN, dt) {
    const t0 = performance.now();
    if (BL.on) blDeposit(sP, vN, dt);
    blPass(dt, BL.on, BL.melting);
    blPass(dt, false, BL.melting);
    blPass(dt, false, BL.melting);
    BL.t += dt;
    if (BL.mesh) {
      const v = BL.on || BL.melting || BL.mean > 2e-3;
      BL.mesh.visible = v;
      BL.occ.visible = v;
    }
    if (BL.t - BL.lastRead > 2) {
      BL.lastRead = BL.t;
      blRead();
      if (BL.melting && BL.mean < 3e-3) {
        BL.melting = false;
        for (const r of BL.rt) {
          const pr = renderer.getRenderTarget();
          renderer.setRenderTarget(r);
          renderer.clear();
          renderer.setRenderTarget(pr);
        }
        BL.mean = 0;
        BL.max = 0;
      }
    }
    BL.ms = BL.ms * 0.9 + (performance.now() - t0) * 0.1;
  }
  function blOn(on) {
    if (on) {
      if (!blInit()) return false;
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
    BL.cpu.fill(0);
    BL.mean = 0;
    BL.max = 0;
    BL.steps = 0;
    BL.liftA = 0;
    if (BL.mesh) {
      BL.mesh.visible = false;
      BL.occ.visible = false;
    }
  }
  function blTo(sec) {
    if (!BL.on) blOn(true);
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
    return q >= 0 && BL.stat[q * 4 + 1] > 0.5 ? BL.cpu[q] : 0;
  }
  function blTop(x, z) {
    const q = blCell(x, z);
    if (q < 0 || BL.stat[q * 4 + 1] < 0.5) return null;
    return G.floorY + BL.stat[q * 4] + BL.cpu[q];
  }
  function blCamStep(dt) {
    const act = BL.ok && (BL.on || BL.melting || BL.mean > 2e-3) && BL.cpu && BL.stat;
    BL.cutA.set(0, 0, 0, 0);
    BL.cutB.set(0, 0, 0, 0);
    if (!act) {
      BL.ud += (0 - BL.ud) * Math.min(1, dt * 6);
      blUnder();
      return;
    }
    const cp = camera.position, q = blCell(cp.x, cp.z);
    let d = 0, mv = 0;
    if (BL.pcx !== void 0 && dt > 0) mv = Math.hypot(cp.x - BL.pcx, cp.y - BL.pcy, cp.z - BL.pcz) / dt;
    BL.pcx = cp.x;
    BL.pcy = cp.y;
    BL.pcz = cp.z;
    if (q >= 0 && BL.stat[q * 4 + 1] > 0.5 && BL.cpu[q] > 0.05) {
      const H = BL.stat[q * 4];
      if (cp.y > G.floorY + H - 0.8) {
        d = G.floorY + H + BL.cpu[q] - cp.y;
        if (d > -0.5 && mv > 0.8) BL.cutA.set(cp.x, cp.z, 0.35 * WPM, cp.y - 0.5);
      }
    }
    BL.ud += (d - BL.ud) * Math.min(1, dt * 8);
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
            BL.cutB.set(inf.x, inf.z, 0.25 * WPM, G.floorY + H + Math.max(0.25 * s0, s0 - 0.5 * hd));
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
    if (!BL.fog) {
      BL.fog = document.createElement("div");
      BL.fog.id = "nyUnder";
      BL.fog.style.cssText = "position:fixed;inset:0;z-index:6;pointer-events:none;opacity:0;backdrop-filter:blur(2.5px);-webkit-backdrop-filter:blur(2.5px)";
      BL.frost = document.createElement("div");
      BL.frost.style.cssText = `position:fixed;inset:0;z-index:7;pointer-events:none;opacity:0;background:radial-gradient(ellipse at center,rgba(255,255,255,0) 38%,rgba(225,240,255,.55) 78%,rgba(245,250,255,.9) 100%),url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='220' height='220'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='.9' numOctaves='2'/><feColorMatrix values='0 0 0 0 1 0 0 0 0 1 0 0 0 0 1 0 0 0 .9 -.3'/></filter><rect width='220' height='220' filter='url(%23n)'/></svg>");mix-blend-mode:screen`;
      document.body.appendChild(BL.fog);
      document.body.appendChild(BL.frost);
    }
    const dm = dd / WPM, vis = Math.exp(-dm / 0.42), a = dd > 1e-3 ? 0.97 * (1 - vis) : 0, lt = Math.exp(-dm / 1.6);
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
        BL.auto = true;
        BL.lvl = true;
        blOn(true);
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
    if (BL.ok) blCamStep(dt);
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
    burst(sec) {
      S.burst = +sec || 4;
      if (S.level < 2) S.level = 2;
      S.fact = Math.max(S.fact, 0.5);
      ensureSnow();
    },
    throwBall,
    melt() {
      if (BL.ok && (BL.on || BL.mean > 3e-3)) {
        BL.manual = false;
        BL.lvl = false;
        blOn(false);
      }
      if (F.on) return api.forever(false);
      S.melting = true;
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
    bliz(on) {
      BL.manual = on !== false;
      if (!BL.manual) BL.lvl = false;
      return blOn(on !== false);
    },
    blizTo(sec) {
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
      blReset();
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
  api.pile = PILE;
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
  } catch (e) {
  }
  return NY;
}
export {
  initNy
};
