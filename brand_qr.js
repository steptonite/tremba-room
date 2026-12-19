const EC = {
  // версія: [кодових слів корекції на блок, [кількість блоків, слів даних у блоці], ...]
  1: [10, [1, 16]],
  2: [16, [1, 28]],
  3: [26, [1, 44]],
  4: [18, [2, 32]],
  5: [24, [2, 43]],
  6: [16, [4, 27]],
  7: [18, [4, 31]],
  8: [22, [2, 38], [2, 39]],
  9: [22, [3, 36], [2, 37]],
  10: [26, [4, 43], [1, 44]]
};
const ALIGN = { 1: [], 2: [6, 18], 3: [6, 22], 4: [6, 26], 5: [6, 30], 6: [6, 34], 7: [6, 22, 38], 8: [6, 24, 42], 9: [6, 26, 46], 10: [6, 28, 50] };
const dataWords = (v) => EC[v].slice(1).reduce((s, [n, k]) => s + n * k, 0);
const capBytes = (v) => Math.floor((dataWords(v) * 8 - 4 - (v < 10 ? 8 : 16)) / 8);
const EXP = new Uint8Array(512), LOG = new Uint8Array(256);
(() => {
  let x = 1;
  for (let i = 0; i < 255; i++) {
    EXP[i] = x;
    LOG[x] = i;
    x <<= 1;
    if (x & 256) x ^= 285;
  }
  for (let i = 255; i < 512; i++) EXP[i] = EXP[i - 255];
})();
const gmul = (a, b) => a && b ? EXP[LOG[a] + LOG[b]] : 0;
function rsGen(d) {
  let g = [1];
  for (let i = 0; i < d; i++) {
    const n = new Array(g.length + 1).fill(0);
    for (let j = 0; j < g.length; j++) {
      n[j] ^= g[j];
      n[j + 1] ^= gmul(g[j], EXP[i]);
    }
    g = n;
  }
  return g;
}
function rsRem(data, d) {
  const g = rsGen(d), r = new Array(d).fill(0);
  for (const b of data) {
    const f = b ^ r.shift();
    r.push(0);
    if (f) for (let i = 0; i < d; i++) r[i] ^= gmul(g[i + 1], f);
  }
  return r;
}
function bchFormat(mask) {
  const d = 0 << 3 | mask;
  let r = d << 10;
  for (let i = 14; i >= 10; i--) if (r >> i & 1) r ^= 1335 << i - 10;
  return (d << 10 | r) ^ 21522;
}
function bchVersion(v) {
  let r = v << 12;
  for (let i = 17; i >= 12; i--) if (r >> i & 1) r ^= 7973 << i - 12;
  return v << 12 | r;
}
const MASKS = [
  (r, c) => (r + c) % 2 === 0,
  (r) => r % 2 === 0,
  (r, c) => c % 3 === 0,
  (r, c) => (r + c) % 3 === 0,
  (r, c) => ((r / 2 | 0) + (c / 3 | 0)) % 2 === 0,
  (r, c) => r * c % 2 + r * c % 3 === 0,
  (r, c) => (r * c % 2 + r * c % 3) % 2 === 0,
  (r, c) => ((r + c) % 2 + r * c % 3) % 2 === 0
];
function utf8(s) {
  return Array.from(new TextEncoder().encode(s));
}
function qrEncode(text, opts = {}) {
  const bytes = utf8(String(text));
  let v = 1;
  while (v <= 10 && capBytes(v) < bytes.length) v++;
  if (v > 10) throw new Error("QR: посилання задовге (макс. 213 байт)");
  const total = dataWords(v) * 8, bits = [];
  const put = (val, n) => {
    for (let i = n - 1; i >= 0; i--) bits.push(val >>> i & 1);
  };
  put(4, 4);
  put(bytes.length, v < 10 ? 8 : 16);
  bytes.forEach((b) => put(b, 8));
  put(0, Math.min(4, total - bits.length));
  while (bits.length % 8) bits.push(0);
  for (let pad = 236; bits.length < total; pad ^= 236 ^ 17) put(pad, 8);
  const cw = [];
  for (let i = 0; i < bits.length; i += 8) cw.push(parseInt(bits.slice(i, i + 8).join(""), 2));
  const [ecLen, ...groups] = EC[v], blocks = [];
  let p = 0;
  for (const [n, k] of groups) for (let i = 0; i < n; i++) {
    const d = cw.slice(p, p + k);
    p += k;
    blocks.push({ d, e: rsRem(d, ecLen) });
  }
  const out = [], maxK = Math.max(...blocks.map((b) => b.d.length));
  for (let i = 0; i < maxK; i++) for (const b of blocks) if (i < b.d.length) out.push(b.d[i]);
  for (let i = 0; i < ecLen; i++) for (const b of blocks) out.push(b.e[i]);
  const N = 17 + 4 * v, M = new Uint8Array(N * N), F = new Uint8Array(N * N);
  const set = (r, c, val, fn = true) => {
    if (r < 0 || c < 0 || r >= N || c >= N) return;
    M[r * N + c] = val ? 1 : 0;
    if (fn) F[r * N + c] = 1;
  };
  const finder = (r0, c0) => {
    for (let dr = -1; dr <= 7; dr++) for (let dc = -1; dc <= 7; dc++) {
      const on = dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6 && (dr === 0 || dr === 6 || dc === 0 || dc === 6 || dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4);
      set(r0 + dr, c0 + dc, on);
    }
  };
  finder(0, 0);
  finder(0, N - 7);
  finder(N - 7, 0);
  const al = ALIGN[v];
  for (const r of al) for (const c of al) {
    if (r === 6 && c === 6 || r === 6 && c === al[al.length - 1] || r === al[al.length - 1] && c === 6) continue;
    for (let dr = -2; dr <= 2; dr++) for (let dc = -2; dc <= 2; dc++) set(r + dr, c + dc, Math.max(Math.abs(dr), Math.abs(dc)) !== 1);
  }
  for (let i = 8; i < N - 8; i++) {
    set(6, i, i % 2 === 0);
    set(i, 6, i % 2 === 0);
  }
  const drawFormat = (mask) => {
    const f = bchFormat(mask), g = (i) => f >> i & 1;
    for (let i = 0; i <= 5; i++) set(i, 8, g(i));
    set(7, 8, g(6));
    set(8, 8, g(7));
    set(8, 7, g(8));
    for (let i = 9; i < 15; i++) set(8, 14 - i, g(i));
    for (let i = 0; i < 8; i++) set(8, N - 1 - i, g(i));
    for (let i = 8; i < 15; i++) set(N - 15 + i, 8, g(i));
    set(N - 8, 8, 1);
  };
  drawFormat(0);
  if (v >= 7) {
    const bv = bchVersion(v);
    for (let i = 0; i < 18; i++) {
      const b = bv >> i & 1, a = N - 11 + i % 3, q = i / 3 | 0;
      set(q, a, b);
      set(a, q, b);
    }
  }
  const bitsOut = [];
  for (const b of out) for (let i = 7; i >= 0; i--) bitsOut.push(b >> i & 1);
  const D = new Uint8Array(N * N), IS = new Uint8Array(N * N);
  let bi = 0;
  for (let right = N - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    for (let vert = 0; vert < N; vert++) for (let j = 0; j < 2; j++) {
      const c = right - j, up = (right + 1 & 2) === 0, r = up ? N - 1 - vert : vert;
      if (!F[r * N + c]) {
        D[r * N + c] = bi < bitsOut.length ? bitsOut[bi] : 0;
        bi++;
        IS[r * N + c] = 1;
      }
    }
  }
  const build = (mask) => {
    const m = new Uint8Array(M);
    for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) if (IS[r * N + c]) m[r * N + c] = D[r * N + c] ^ (MASKS[mask](r, c) ? 1 : 0);
    return m;
  };
  const withFormat = (mask) => {
    const saveM = M.slice();
    const m = build(mask);
    M.set(m);
    drawFormat(mask);
    const res = M.slice();
    M.set(saveM);
    return res;
  };
  const penalty = (m) => {
    let s = 0;
    const at = (r, c) => m[r * N + c];
    for (let dir = 0; dir < 2; dir++) for (let a = 0; a < N; a++) {
      let run = 1, line = [];
      for (let b = 0; b < N; b++) line.push(dir ? at(b, a) : at(a, b));
      for (let b = 1; b < N; b++) {
        if (line[b] === line[b - 1]) run++;
        else {
          if (run >= 5) s += 3 + run - 5;
          run = 1;
        }
      }
      if (run >= 5) s += 3 + run - 5;
      const s1 = [1, 0, 1, 1, 1, 0, 1], pad = [0, 0, 0, 0];
      for (let b = 0; b + 7 <= N; b++) {
        if (s1.every((x, i) => line[b + i] === x)) {
          const l = b - 4 >= 0 && pad.every((x, i) => line[b - 4 + i] === x), r = b + 11 <= N && pad.every((x, i) => line[b + 7 + i] === x);
          if (l) s += 40;
          if (r) s += 40;
        }
      }
    }
    for (let r = 0; r < N - 1; r++) for (let c = 0; c < N - 1; c++) {
      const x = at(r, c);
      if (x === at(r, c + 1) && x === at(r + 1, c) && x === at(r + 1, c + 1)) s += 3;
    }
    let dark = 0;
    for (let i = 0; i < N * N; i++) dark += m[i];
    const k = Math.ceil(Math.abs(dark * 20 - N * N * 10) / (N * N)) - 1;
    s += k * 10;
    return s;
  };
  let best = -1, bm = null, bp = 1e9;
  const tryMasks = opts.mask != null ? [opts.mask] : [0, 1, 2, 3, 4, 5, 6, 7];
  for (const k of tryMasks) {
    const m = withFormat(k), p2 = penalty(m);
    if (p2 < bp) {
      bp = p2;
      best = k;
      bm = m;
    }
  }
  return { size: N, version: v, mask: best, modules: bm };
}
export {
  qrEncode
};
