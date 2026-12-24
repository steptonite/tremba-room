import { SplatEdit, SplatEditSdf, SplatEditRgbaBlendMode } from "./vendor/spark.module.min.js";
const BAD = /(https?:|www\.|\.com|\.ua|\.ru|t\.me|х[уі]й|хуй|бл[яє]|пізд|єб[аи]|ебать|сука|ньому|нахуй|fuck|shit|cunt)/i;
const lerp = (a, b, t) => a + (b - a) * t;
const clamp01 = (x) => Math.max(0, Math.min(1, x));
const STRINGS = [
  { id: "screen", pts: [[25.54, 7.05, 12.39], [23.65, 7.06, 13.04], [15.82, 6.99, 15.54], [5.52, 6.92, 19.4], [-0.45, 7.1, 21.34]], n: [-0.325, 0, -0.945], off: 0.28, sag: 0.065 },
  { id: "pipe", pts: [[-0.6, 6.16, 21.23], [-2.41, 6.34, 15.72], [-4.55, 6.38, 9.15], [-7.31, 6.53, 0.73]], n: [0.945, 0, -0.325], off: 0.42, sag: 0.075 },
  { id: "window", pts: [[23.1, 6.7, -10.8], [24.7, 6.7, -4.2], [26.95, 6.7, 5.7], [28.3, 6.7, 10.8]], n: [-0.945, 0, 0.325], off: 0.32, sag: 0.06 },
  { id: "back", pts: [[13.8, 7.05, -7.98], [17.9, 7.26, -9.31], [22.47, 7.2, -10.8]], n: [0.31, 0, 0.95], off: 0.42, sag: 0.08 }
  /* snih12: рядок shelf прибрано, його провис перетинав стелаж (g1_c6) */
];
const N_TARGET = 190;
const KEEP = [[-8, 0, -14.5, 4.6], [-1, 0, -17, 4.8], [5.5, 0, -18.5, 4.2], [12.2, -1.7, -7.7, 2.6], [10.67, 7.8, 5.27, 1.7]];
const TONES = [[1, 1, 1], [0.66, 0.6, 0.54], [0.4, 0.42, 0.47]];
const PATCHK = [0.88, 0.7, 0.7];
const PATCH = [[23, 7.6, 0.5, 6], [22, -5.5, 0, 4]];
const WARM = [1.22, 1.12, 0.96];
async function initFishky(ctx) {
  try {
    await run(ctx);
  } catch (e) {
    console.warn("fishky", e);
  }
}
async function run({ scene, THREE, camera, renderer, qs }) {
  if (qs.get("fishky") === "0") return;
  for (let i = 0; i < 80 && !(window.__app && window.__app.splat); i++) await new Promise((r) => setTimeout(r, 100));
  const splat = window.__app && window.__app.splat;
  if (!splat) return;
  try {
    await document.fonts.load("600 64px Fixel");
  } catch (e) {
  }
  const FIX = { t: null };
  const NOW = () => FIX.t === null ? performance.now() : FIX.t;
  const meta = window.__ctx && window.__ctx.meta || {};
  const T0 = NOW();
  const U = { uT: { value: 0 }, uV: { value: 0 }, uPx: { value: 600 }, uLightK: { value: 1 }, uOH: { value: null }, uOO: { value: new THREE.Vector2() }, uOC: { value: 0.1 }, uON: { value: new THREE.Vector2(2, 2) }, uOcam: { value: new THREE.Vector3() }, uGV: { value: null }, uGVon: { value: 0 }, uOon: { value: 0 }, uSelf: { value: 0.5 }, uGK: { value: 1 } };
  const stat = { ms: 0, n: 0, draws: 0 };
  let draws = 0;
  const sw = (a, b, sag, k) => {
    const out = [];
    for (let i = 0; i <= k; i++) {
      const t = i / k;
      out.push(new THREE.Vector3(lerp(a.x, b.x, t), lerp(a.y, b.y, t) - sag * 4 * t * (1 - t), lerp(a.z, b.z, t)));
    }
    return out;
  };
  const polys = [];
  let Ltot = 0;
  for (const S of STRINGS) {
    const A = S.pts.map((p) => new THREE.Vector3(p[0] + S.n[0] * S.off, p[1], p[2] + S.n[2] * S.off));
    S.A = A;
    S.sw = [];
    for (let i = 0; i < A.length - 1; i++) {
      const len = A[i].distanceTo(A[i + 1]);
      const pts = sw(A[i], A[i + 1], len * S.sag, 26);
      S.sw.push(pts);
      polys.push(pts);
    }
  }
  {
    const by = {};
    for (const S of STRINGS) by[S.id] = S;
    const first = (S) => S.A[0], last = (S) => S.A[S.A.length - 1];
    const lineX = (a0, a1, b0, b1) => {
      const d1x = a1.x - a0.x, d1z = a1.z - a0.z, d2x = b1.x - b0.x, d2z = b1.z - b0.z, den = d1x * d2z - d1z * d2x;
      if (Math.abs(den) < 1e-6) return null;
      const t = ((b0.x - a0.x) * d2z - (b0.z - a0.z) * d2x) / den;
      return new THREE.Vector3(a0.x + d1x * t, lerp(a0.y, b0.y, 0.5), a0.z + d1z * t);
    };
    const link = (id, pts, n) => {
      const L = { id, n, off: 0, sag: 0.05, A: pts, sw: [] };
      for (let i = 0; i < pts.length - 1; i++) {
        const len = pts[i].distanceTo(pts[i + 1]);
        const q = sw(pts[i], pts[i + 1], len * L.sag, 26);
        L.sw.push(q);
        polys.push(q);
      }
      STRINGS.push(L);
    };
    const W = by.window, Sc = by.screen, P = by.pipe, B = by.back;
    link("lk1", [last(W), first(Sc)], Sc.n);
    link("lk2", [last(Sc), first(P)], P.n);
    const pa = P.A[P.A.length - 2], pb = last(P), ba = first(B), dL = pb.clone().sub(pa).setY(0).normalize(), dB = new THREE.Vector3(-0.31, 0, -0.95).normalize();
    const K0 = new THREE.Vector3(8.4 + 0.31 * 0.5, 0, -24.6 + 0.95 * 0.5), dK = new THREE.Vector3(0.95, 0, -0.31).normalize();
    const hit = (p0, d0, p1, d1) => {
      const den = d0.x * d1.z - d0.z * d1.x, t = ((p1.x - p0.x) * d1.z - (p1.z - p0.z) * d1.x) / den;
      return new THREE.Vector3(p0.x + d0.x * t, 0, p0.z + d0.z * t);
    };
    const C1 = hit(pb, dL, K0, dK), C2 = hit(ba, dB, K0, dK);
    C1.y = pb.y - 0.2;
    C2.y = ba.y - 0.1;
    const fill = (pts, maxd) => {
      const out = [pts[0]];
      for (let i = 1; i < pts.length; i++) {
        const a0 = pts[i - 1], b0 = pts[i], k = Math.max(1, Math.ceil(a0.distanceTo(b0) / maxd));
        for (let j = 1; j <= k; j++) out.push(a0.clone().lerp(b0, j / k));
      }
      return out;
    };
    window.__girCorners = [C1, C2];
    link("lk3", fill([pb, C1, C2, ba], 7), B.n);
    link("lk4", [last(B), first(W)], W.n);
  }
  const segLen = (pts) => {
    let L = 0;
    for (let i = 1; i < pts.length; i++) L += pts[i].distanceTo(pts[i - 1]);
    return L;
  };
  for (const p of polys) Ltot += segLen(p);
  const spacing = Ltot / N_TARGET;
  const bulbs = [];
  for (const S of STRINGS) {
    for (const pts of S.sw) {
      const L = segLen(pts);
      const k = Math.max(1, Math.round(L / spacing));
      let acc = 0, j = 1, run2 = 0;
      for (let b = 0; b < k; b++) {
        const target = (b + 0.5) * L / k;
        while (j < pts.length - 1 && run2 + pts[j].distanceTo(pts[j - 1]) < target) {
          run2 += pts[j].distanceTo(pts[j - 1]);
          j++;
        }
        const seg = pts[j].distanceTo(pts[j - 1]) || 1;
        const f = clamp01((target - run2) / seg);
        bulbs.push({ p: pts[j - 1].clone().lerp(pts[j], f), s: S });
      }
    }
  }
  const N = bulbs.length;
  const merge = (geos) => {
    let nv = 0;
    for (const g of geos) nv += g.attributes.position.count;
    const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), part = new Float32Array(nv);
    let o = 0;
    for (const g of geos) {
      const c = g.attributes.position.count;
      pos.set(g.attributes.position.array, o * 3);
      nor.set(g.attributes.normal.array, o * 3);
      part.fill(g.userData.part || 0, o, o + c);
      o += c;
    }
    const m = new THREE.BufferGeometry();
    m.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    m.setAttribute("normal", new THREE.BufferAttribute(nor, 3));
    m.setAttribute("aPart", new THREE.BufferAttribute(part, 1));
    return m;
  };
  const wireGeos = [];
  for (const S of STRINGS) for (const pts of S.sw) {
    const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, 0.02, 4, false).toNonIndexed();
    wireGeos.push(g);
  }
  const OCCG = `
uniform sampler2D uGV; uniform float uGVon; uniform vec3 uOcam;
/* k32f girl */
bool girSeg(float cx, float cy, float cz, float px, float py, float pz, float ax, float az, float bx, float bz, float z0, float z1, float y0, float y1){
  float dx = px - cx; float dz = pz - cz; float ex = bx - ax; float ez = bz - az;
  float den = dx * ez - dz * ex; if (abs(den) < 0.000001) return false;
  float t = ((ax - cx) * ez - (az - cz) * ex) / den; if (t <= 0.0 || (1.0 - t) * sqrt(dx * dx + dz * dz) <= 0.35) return false; /* лампочка висить на самій стіні: стіна впритул її не ховає */
  float s = ((ax - cx) * dz - (az - cz) * dx) / den; if (s < -0.002 || s > 1.002) return false;
  float y = cy + (py - cy) * t; float z = cz + dz * t;
  return !(z > z0 && z < z1 && y > y0 && y < y1); }
bool girWalls(vec3 c, vec3 p){
  if (girSeg(c.x, c.y, c.z, p.x, p.y, p.z, -13.490, -17.610, 8.970, -24.520, 1.000, -1.000, 1.000, -1.000)) return true;
  if (girSeg(c.x, c.y, c.z, p.x, p.y, p.z, 8.970, -24.520, 13.940, -8.070, 1.000, -1.000, 1.000, -1.000)) return true;
  if (girSeg(c.x, c.y, c.z, p.x, p.y, p.z, 13.940, -8.070, 22.610, -11.200, 1.000, -1.000, 1.000, -1.000)) return true;
  if (girSeg(c.x, c.y, c.z, p.x, p.y, p.z, 22.610, -11.200, 29.610, 10.940, -4.470, 5.500, -2.900, 7.600)) return true;
  if (girSeg(c.x, c.y, c.z, p.x, p.y, p.z, 29.610, 10.940, -0.710, 21.590, 1.000, -1.000, 1.000, -1.000)) return true;
  if (girSeg(c.x, c.y, c.z, p.x, p.y, p.z, -0.710, 21.590, -8.750, -3.800, 11.950, 15.750, -9.500, 3.000)) return true;
  if (girSeg(c.x, c.y, c.z, p.x, p.y, p.z, -8.750, -3.800, -13.490, -17.610, 1.000, -1.000, 1.000, -1.000)) return true;
  return false; }
float girVis(vec3 c, int b){ /* k32f ekran2: чи видно лампочку b з точки c - таблиця, запечена зі сплата (truth.py), трилінійно по 8 вузлах */
  vec3 r = vec3(c.x * 0.9406 - c.z * 0.3396, c.y, c.x * 0.3396 + c.z * 0.9406); /* осі кімнати */
  vec3 f = clamp((r - vec3(-8.0, -7.0, -21.2)) / vec3(33.1, 14.5, 41.6) * vec3(24.0, 9.0, 31.0), vec3(0.0), vec3(23.999, 8.999, 30.999));
  ivec3 i = ivec3(f); f -= vec3(i); float v = 0.0;
  for (int k = 0; k < 8; k++){ ivec3 d = ivec3(k & 1, (k >> 1) & 1, (k >> 2) & 1); ivec3 n = i + d;
    int bits = int(texelFetch(uGV, ivec2(n.x * 24 + (b >> 3), n.y * 32 + n.z), 0).r * 255.0 + 0.5);
    vec3 w = mix(1.0 - f, f, vec3(d)); v += w.x * w.y * w.z * float((bits >> (b & 7)) & 1); }
  return v; }
float girOcc(vec3 P, int b){ if (girWalls(uOcam, P)) return 1.0; if (uGVon < 0.5) return 0.0; return 1.0 - smoothstep(0.45, 0.65, girVis(uOcam, b)); }`;
  const occLink = () => {
    camera.getWorldPosition(U.uOcam.value);
  };
  if (N === 189) fetch("ny/gir_vis.bin?v=1").then((r) => r.ok ? r.arrayBuffer() : null).then((ab) => {
    if (!ab || ab.byteLength !== 600 * 320) return;
    const t = new THREE.DataTexture(new Uint8Array(ab), 600, 320, THREE.RedFormat, THREE.UnsignedByteType);
    t.minFilter = t.magFilter = THREE.NearestFilter;
    t.generateMipmaps = false;
    t.needsUpdate = true;
    U.uGV.value = t;
    U.uGVon.value = 1;
  }).catch((e) => console.warn("gir_vis", e));
  const wireG = merge(wireGeos);
  {
    const p = wireG.attributes.position, a = new Float32Array(p.count);
    for (let i = 0; i < p.count; i++) {
      let bd = 1e9;
      for (let j = 0; j < N; j++) {
        const q = bulbs[j].p, dx = p.getX(i) - q.x, dy = p.getY(i) - q.y, dz = p.getZ(i) - q.z, d = dx * dx + dy * dy + dz * dz;
        if (d < bd) {
          bd = d;
          a[i] = j;
        }
      }
    }
    wireG.setAttribute("aB", new THREE.BufferAttribute(a, 1));
  }
  const wire = new THREE.Mesh(wireG, new THREE.ShaderMaterial({ uniforms: U, fog: false, vertexShader: OCCG + `attribute float aB; varying float vO; void main(){ vO = girOcc(position, int(aB + 0.5)); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`, fragmentShader: `varying float vO; void main(){ if (vO > 0.5) discard; gl_FragColor = vec4(0.082, 0.066, 0.051, 1.0); }` }));
  wire.frustumCulled = false;
  wire.renderOrder = 4;
  wire.onBeforeRender = occLink;
  scene.add(wire);
  draws++;
  const sock = new THREE.CylinderGeometry(0.052, 0.04, 0.1, 8, 1).translate(0, -0.05, 0).toNonIndexed();
  sock.userData.part = 0;
  const drop = new THREE.SphereGeometry(0.5, 12, 9).scale(0.12, 0.17, 0.12).translate(0, -0.2, 0).toNonIndexed();
  drop.userData.part = 1;
  const bg = merge([sock, drop]);
  const ibg = new THREE.InstancedBufferGeometry();
  ibg.setAttribute("position", bg.attributes.position);
  ibg.setAttribute("normal", bg.attributes.normal);
  ibg.setAttribute("aPart", bg.attributes.aPart);
  const kelvinRGB = (K) => {
    const t = K / 100;
    let r, g, b;
    r = t <= 66 ? 255 : 329.7 * Math.pow(t - 60, -0.1332);
    g = t <= 66 ? 99.47 * Math.log(t) - 161.12 : 288.12 * Math.pow(t - 60, -0.0755);
    b = t >= 66 ? 255 : t <= 19 ? 0 : 138.52 * Math.log(t - 10) - 305.04;
    return [r, g, b].map((x) => Math.max(0, Math.min(255, x)) / 255);
  };
  const WARMC = kelvinRGB(2700);
  const aPos = new Float32Array(N * 3), aCol = new Float32Array(N * 3), aLit = new Float32Array(N), aSeed = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    aPos.set([bulbs[i].p.x, bulbs[i].p.y, bulbs[i].p.z], i * 3);
    aCol.set(WARMC, i * 3);
    aSeed[i] = Math.random();
  }
  const attrPos = new THREE.InstancedBufferAttribute(aPos, 3), attrCol = new THREE.InstancedBufferAttribute(aCol, 3), attrLit = new THREE.InstancedBufferAttribute(aLit, 1), attrSeed = new THREE.InstancedBufferAttribute(aSeed, 1);
  attrCol.setUsage(THREE.DynamicDrawUsage);
  attrLit.setUsage(THREE.DynamicDrawUsage);
  for (const [k, a] of [["aPos", attrPos], ["aCol", attrCol], ["aLit", attrLit], ["aSeed", attrSeed]]) ibg.setAttribute(k, a);
  ibg.instanceCount = N;
  const bulbMat = new THREE.ShaderMaterial({ uniforms: U, vertexShader: OCCG + `
    attribute vec3 aPos, aCol; attribute float aLit, aSeed, aPart; uniform float uT, uV, uSelf; varying float vO;
    varying vec3 vN, vC, vV; varying float vP, vL;
    void main(){ vec3 w = aPos + position; vN = normalize(normalMatrix * normal); vC = aCol; vP = aPart; vO = girOcc(aPos, gl_InstanceID); vL = max(aLit, uSelf * uV) * (1.0 + 0.05 * sin(uT * 2.1 + aSeed * 30.0));
      vec4 mv = viewMatrix * vec4(w, 1.0); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }`, fragmentShader: `
    uniform float uV; varying float vO; varying vec3 vN, vC, vV; varying float vP, vL;
    void main(){ if (vO > 0.5) discard; float fr = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 2.0);
      vec3 col; if (vP < 0.5){ col = vec3(0.17, 0.135, 0.09) * (1.0 - 0.45 * uV) + vec3(0.06) * fr; }
      else { /* svitlo19.12: скло, а не жовта крапля: прозоре скло з відблиском + слабка тепла серцевина (вдень ледь помітна) */
        vec3 glass = mix(vec3(0.60, 0.60, 0.56), vec3(0.20, 0.19, 0.17), uV); vec3 warm = mix(vec3(1.0, 0.72, 0.40), vC, clamp(vL * 1.6, 0.0, 1.0));
        float spec = pow(max(dot(normalize(vN), normalize(vec3(-0.45, 0.75, 0.5))), 0.0), 22.0);
        float core = mix(0.15, 0.34, uV) * (1.0 - fr) + clamp(vL, 0.0, 2.0) * 0.95;
        col = glass * (0.55 + 0.45 * (1.0 - fr)) + warm * core + vec3(1.0, 0.97, 0.9) * spec * mix(0.55, 0.18, uV) + vec3(0.12) * fr * mix(1.0, 0.4, uV); }
      gl_FragColor = vec4(col, 1.0); }`, fog: false });
  const bulbMesh = new THREE.Mesh(ibg, bulbMat);
  bulbMesh.frustumCulled = false;
  bulbMesh.renderOrder = 5;
  scene.add(bulbMesh);
  draws++;
  const quad = new THREE.PlaneGeometry(2, 2);
  const gg = new THREE.InstancedBufferGeometry();
  gg.index = quad.index;
  gg.setAttribute("position", quad.attributes.position);
  for (const [k, a] of [["aPos", attrPos], ["aCol", attrCol], ["aLit", attrLit], ["aSeed", attrSeed]]) gg.setAttribute(k, a);
  gg.instanceCount = N;
  const glowMat = new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthTest: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, vertexShader: OCCG + `
    attribute vec3 aPos, aCol; attribute float aLit, aSeed; uniform float uT, uV, uSelf, uGK; varying vec2 vU; varying vec3 vC; varying float vI;
    void main(){ vec3 c = aPos + vec3(0.0, -0.2, 0.0); float lit = max(aLit, uSelf * uV); float tw = 1.0 + 0.07 * sin(uT * 1.7 + aSeed * 40.0);
      vI = (mix(0.05, 0.85, uV) + lit * 0.8) * tw * uGK * (1.0 - girOcc(aPos, gl_InstanceID)); vC = mix(vec3(1.0, 0.66, 0.34), aCol, clamp(lit * 1.6, 0.0, 1.0));
      float r = 0.34 + 0.5 * min(lit, 1.6) + 0.45 * uV; vec4 mv = viewMatrix * vec4(c, 1.0); mv.xy += position.xy * r; vU = position.xy; gl_Position = projectionMatrix * mv; }`, fragmentShader: `
    varying vec2 vU; varying vec3 vC; varying float vI; void main(){ float d = dot(vU, vU); float g = exp(-d * 5.5) * (1.0 - smoothstep(0.75, 1.0, d)); gl_FragColor = vec4(vC * g * vI * 0.55, g); }` });
  const glowMesh = new THREE.Mesh(gg, glowMat);
  glowMesh.frustumCulled = false;
  glowMesh.renderOrder = 40;
  scene.add(glowMesh);
  draws++;
  const FK = qs.get("fishky") === "1";
  if (!FK && qs.get("girlianda") === "0") {
    wire.visible = false;
    bulbMesh.visible = false;
    gg.instanceCount = 0;
  }
  const owner = new Array(N).fill(null), lit = new Float32Array(N), vel = new Float32Array(N), tgt = new Float32Array(N), flashT = new Float32Array(N).fill(-1), since = new Float32Array(N);
  const byNick = /* @__PURE__ */ new Map(), active = /* @__PURE__ */ new Set();
  let seq = 0;
  const colorOf = (tags, nick) => {
    let c = new THREE.Color();
    const tc = tags && tags.color;
    if (tc && /^#?[0-9a-f]{6}$/i.test(tc)) c.set(tc[0] === "#" ? tc : "#" + tc);
    else {
      let h = 0;
      for (const ch of nick) h = h * 31 + ch.charCodeAt(0) >>> 0;
      c.setHSL(h % 360 / 360, 0.72, 0.58);
    }
    const hsl = {};
    c.getHSL(hsl);
    c.setHSL(hsl.h, Math.min(0.72, hsl.s), Math.max(0.6, Math.min(0.72, hsl.l)));
    return c;
  };
  const nearestFree = () => {
    const cp = camera.position, fw = new THREE.Vector3();
    camera.getWorldDirection(fw);
    let best = -1, bs = 1e9;
    const v = new THREE.Vector3();
    for (let i = 0; i < N; i++) {
      if (owner[i]) continue;
      v.copy(bulbs[i].p).sub(cp);
      const d = v.length();
      const vis = v.dot(fw) / d > 0.45 ? 0 : 1e4;
      const s = d + vis;
      if (s < bs) {
        bs = s;
        best = i;
      }
    }
    if (best >= 0) return best;
    let old = 0, os = 1e9;
    for (let i = 0; i < N; i++) if (since[i] < os) {
      os = since[i];
      old = i;
    }
    return old;
  };
  const assign = (nick, tags) => {
    const k = nick.toLowerCase();
    if (byNick.has(k)) return byNick.get(k);
    const i = nearestFree();
    if (owner[i]) byNick.delete(owner[i]);
    owner[i] = k;
    byNick.set(k, i);
    since[i] = ++seq;
    const c = colorOf(tags, nick);
    aCol.set([c.r, c.g, c.b], i * 3);
    attrCol.needsUpdate = true;
    tgt[i] = 0.62;
    flashT[i] = 0;
    active.add(i);
    showLabel(i, nick, c);
    return i;
  };
  const pulse = (i, extra = 0.9) => {
    tgt[i] = 0.62;
    vel[i] += 5 * extra;
    active.add(i);
  };
  const LW = 512, LH = 112, LN = 6;
  const lc = document.createElement("canvas");
  lc.width = LW;
  lc.height = LH * LN;
  const lg = lc.getContext("2d");
  const ltex = new THREE.CanvasTexture(lc);
  ltex.colorSpace = THREE.SRGBColorSpace;
  ltex.minFilter = THREE.LinearFilter;
  ltex.generateMipmaps = false;
  const lposA = new Float32Array(LN * 4 * 3), lsz = new Float32Array(LN * 4 * 2), lal = new Float32Array(LN * 4), luv = new Float32Array(LN * 4 * 2), lcorner = new Float32Array(LN * 4 * 2), lidx = [];
  for (let s = 0; s < LN; s++) {
    for (let k = 0; k < 4; k++) {
      const cx = k === 0 || k === 3 ? -1 : 1, cy = k < 2 ? 1 : -1;
      lcorner.set([cx, cy], (s * 4 + k) * 2);
      luv.set([(cx + 1) / 2, ((cy + 1) / 2 + (LN - 1 - s)) / LN], (s * 4 + k) * 2);
    }
    lidx.push(s * 4, s * 4 + 2, s * 4 + 1, s * 4, s * 4 + 3, s * 4 + 2);
  }
  const lgeo = new THREE.BufferGeometry();
  lgeo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(LN * 4 * 3), 3));
  lgeo.setAttribute("aCorner", new THREE.BufferAttribute(lcorner, 2));
  lgeo.setAttribute("aC", new THREE.BufferAttribute(lposA, 3).setUsage(THREE.DynamicDrawUsage));
  lgeo.setAttribute("aSz", new THREE.BufferAttribute(lsz, 2).setUsage(THREE.DynamicDrawUsage));
  lgeo.setAttribute("aA", new THREE.BufferAttribute(lal, 1).setUsage(THREE.DynamicDrawUsage));
  lgeo.setAttribute("uv", new THREE.BufferAttribute(luv, 2));
  lgeo.setIndex(lidx);
  const lmat = new THREE.ShaderMaterial({ uniforms: Object.assign({ map: { value: ltex } }, U), transparent: true, depthTest: true, depthWrite: false, fog: false, vertexShader: `
    attribute vec2 aCorner, aSz; attribute vec3 aC; attribute float aA; varying vec2 vUv; varying float vA; void main(){ vUv = uv; vA = aA; vec4 mv = viewMatrix * vec4(aC, 1.0); mv.xy += aCorner * aSz * 0.5; gl_Position = projectionMatrix * mv; }`, fragmentShader: `
    uniform sampler2D map; uniform float uV; varying vec2 vUv; varying float vA; void main(){ vec4 t = texture2D(map, vUv); float a = t.a * vA; if (a < 0.01) discard; gl_FragColor = vec4(t.rgb * mix(0.95, 1.15, uV), a); }` });
  const lmesh = new THREE.Mesh(lgeo, lmat);
  lmesh.frustumCulled = false;
  lmesh.renderOrder = 45;
  scene.add(lmesh);
  draws++;
  if (!FK) lmesh.visible = false;
  const labels = [];
  for (let s = 0; s < LN; s++) labels.push({ t0: -1, i: -1 });
  let labelsOn = false;
  function showLabel(i, nick, c) {
    let s = labels.findIndex((l) => l.t0 < 0);
    if (s < 0) {
      let o = 0;
      for (let q = 1; q < LN; q++) if (labels[q].t0 < labels[o].t0) o = q;
      s = o;
    }
    const g = lg;
    g.clearRect(0, s * LH, LW, LH);
    g.font = "700 64px Fixel, system-ui, sans-serif";
    g.textAlign = "center";
    g.textBaseline = "middle";
    let txt = nick.length > 18 ? nick.slice(0, 17) + "…" : nick;
    const w = Math.min(LW - 24, g.measureText(txt).width);
    if (g.measureText(txt).width > LW - 24) g.font = "700 " + Math.floor(64 * (LW - 24) / g.measureText(txt).width) + "px Fixel, system-ui, sans-serif";
    g.shadowColor = "rgba(0,0,0,.65)";
    g.shadowBlur = 8;
    g.shadowOffsetY = 1;
    g.fillStyle = "#" + c.getHexString();
    g.fillText(txt, LW / 2, s * LH + LH / 2 + 2);
    g.fillText(txt, LW / 2, s * LH + LH / 2 + 2);
    ltex.needsUpdate = true;
    const h = 0.78, wd = Math.max(1.4, Math.min(3.9, (w + 24) / LH * h * 1.05));
    const b = bulbs[i].p;
    const nn = bulbs[i].s.n;
    for (let k = 0; k < 4; k++) {
      lposA.set([b.x + nn[0] * 0.15, b.y - 0.95, b.z + nn[2] * 0.15], (s * 4 + k) * 3);
      lsz.set([wd, h], (s * 4 + k) * 2);
    }
    lgeo.attributes.aC.needsUpdate = true;
    lgeo.attributes.aSz.needsUpdate = true;
    labels[s].t0 = NOW();
    labels[s].i = i;
    labelsOn = true;
  }
  const labelTick = (now) => {
    if (!labelsOn) return;
    let any = false;
    for (let s = 0; s < LN; s++) {
      const l = labels[s];
      let a = 0;
      if (l.t0 >= 0) {
        const age = (now - l.t0) / 1e3;
        a = clamp01(age / 0.25) * (1 - clamp01((age - 2.6) / 0.5));
        if (age > 3.2) {
          l.t0 = -1;
          a = 0;
        } else any = true;
      }
      for (let k = 0; k < 4; k++) lal[s * 4 + k] = a;
    }
    lgeo.attributes.aA.needsUpdate = true;
    if (!any) labelsOn = false;
  };
  const dimSdf = [];
  const edits = [];
  const mkEdit = (soft) => {
    const e = new SplatEdit({ rgbaBlendMode: SplatEditRgbaBlendMode.MULTIPLY, softEdge: soft, sdfSmooth: 0 });
    splat.add(e);
    edits.push(e);
    return e;
  };
  const EDITS = qs.get("fkedit") !== "0";
  const keepEdit = EDITS ? mkEdit(3) : new THREE.Object3D(), warmEdit = EDITS ? mkEdit(1.6) : new THREE.Object3D(), patchEdit = EDITS ? mkEdit(12) : new THREE.Object3D();
  const patchS = PATCH.map(([x, y, z, r]) => {
    const s = new SplatEditSdf({ type: "sphere", radius: r, color: new THREE.Color(1, 1, 1), opacity: 1 });
    s.position.set(x, y, z);
    patchEdit.add(s);
    return s;
  });
  const keepS = KEEP.map(([x, y, z, r]) => {
    const s = new SplatEditSdf({ type: "sphere", radius: r, color: new THREE.Color(1, 1, 1), opacity: 1 });
    s.position.set(x, y, z);
    keepEdit.add(s);
    return s;
  });
  const warmS = [];
  const UPY = new THREE.Vector3(0, 1, 0);
  for (const pts of polys) {
    const n = pts.length - 1, parts = Math.max(1, Math.round(pts[0].distanceTo(pts[n]) / 6));
    for (let q = 0; q < parts; q++) {
      const i0 = Math.floor(q * n / parts), i1 = Math.floor((q + 1) * n / parts), a = pts[i0], b = pts[i1], dir = b.clone().sub(a), len = dir.length();
      if (len < 0.2) continue;
      let sagY = 0;
      for (let k = i0; k <= i1; k++) {
        const t = (k - i0) / (i1 - i0);
        sagY += a.y + (b.y - a.y) * t - pts[k].y;
      }
      sagY /= i1 - i0 + 1;
      const sd = new SplatEditSdf({ type: "capsule", radius: 0.55, color: new THREE.Color(1, 1, 1), opacity: 1 });
      sd.position.copy(a).lerp(b, 0.5);
      sd.position.y -= sagY + 0.45;
      sd.scale.set(1, len, 1);
      sd.quaternion.setFromUnitVectors(UPY, dir.normalize());
      warmEdit.add(sd);
      warmS.push(sd);
    }
  }
  const others = () => {
    const arr = [];
    scene.traverse((o) => {
      if (o !== splat && o.recolor && o.recolor.isColor && o.isMesh) arr.push(o);
    });
    return arr;
  };
  let tone = [1, 1, 1], toneT = [1, 1, 1], pk = PATCHK[0], pkT = PATCHK[0];
  let vNow = 0, vFrom = 0, vTo = 0, vT0 = 0, vDur = 2.5, vTween = false;
  const nyU = () => window.__nyOcc && window.__nyOcc.U;
  let warmOn = 1;
  const applyV = (v) => {
    vNow = v;
    U.uV.value = v;
    const e = v * v * (3 - 2 * v);
    splat.recolor.setRGB(lerp(1, tone[0], e), lerp(1, tone[1], e), lerp(1, tone[2], e));
    for (const s of keepS) s.color.setRGB(lerp(1, 0.94 / Math.max(0.2, tone[0]), e), lerp(1, 0.94 / Math.max(0.2, tone[1]), e), lerp(1, 0.94 / Math.max(0.2, tone[2]), e));
    {
      const pv = pk, td = 1 - e;
      for (const s of patchS) s.color.setRGB(pv * (1 + 0.03 * td), pv * (1 - 7e-3 * td), pv);
    }
    {
      const ew = e * warmOn;
      for (const s of warmS) s.color.setRGB(lerp(1, WARM[0], ew), lerp(1, WARM[1], ew), lerp(1, WARM[2], ew));
    }
    const nu = nyU();
    if (nu && nu.uLight) nu.uLight.value = lerp(1, 0.55, e);
    for (const o of others()) o.recolor.setRGB(lerp(1, 0.62, e), lerp(1, 0.64, e), lerp(1, 0.72, e));
  };
  const vechir = window.__vechir = {
    get v() {
      return vNow;
    },
    get: () => vNow,
    target: 0,
    set(v, dur = 2.5) {
      v = clamp01(+v || 0);
      this.target = v;
      vFrom = vNow;
      vTo = v;
      vT0 = NOW();
      vDur = Math.max(0, dur) * 1e3;
      vTween = true;
      if (!dur) {
        applyV(v);
        vTween = false;
      }
      try {
        window.__vikno && window.__vikno.night && window.__vikno.night(v > 0.5 ? 1 : 0);
      } catch (e) {
      }
    }
  };
  const toneTick = () => {
    let ch = false;
    for (let i = 0; i < 3; i++) {
      const d = toneT[i] - tone[i];
      if (Math.abs(d) > 2e-3) {
        tone[i] += d * 0.06;
        ch = true;
      } else tone[i] = toneT[i];
    }
    {
      const d = pkT - pk;
      if (Math.abs(d) > 2e-3) {
        pk += d * 0.06;
        ch = true;
      } else pk = pkT;
    }
    if (ch) applyV(vNow);
  };
  const vTick = (now) => {
    if (!vTween) return;
    const k = vDur ? clamp01((now - vT0) / vDur) : 1;
    applyV(lerp(vFrom, vTo, k));
    if (k >= 1) vTween = false;
  };
  applyV(0);
  if (qs.get("girlianda") === "0" && qs.get("fishky") !== "1") {
    warmOn = 0;
    applyV(vNow);
  }
  if (qs.get("mood") === "evening" || qs.get("mood") === "1") {
    if (window.__light) window.__light.set("evening", 0);
    else vechir.set(1, 0);
  }
  const sc = (meta.screen_corners || [[23.35, 6.2, 13.19], [6, 6.1, 18.95], [6, -4.16, 18.93], [23.41, -4.08, 13.14]]).map((p) => new THREE.Vector3(...p));
  const SR = sc[1].clone().sub(sc[0]).normalize(), SW = sc[0].distanceTo(sc[1]), SH = sc[0].distanceTo(sc[3]), SUp = new THREE.Vector3(0, 1, 0), SN = new THREE.Vector3().crossVectors(SR, SUp).normalize();
  if (SN.dot(new THREE.Vector3(8, -5, -2).sub(sc[0])) < 0) SN.negate();
  const WS = 3, WW = 1024, WH = 160;
  const wc = document.createElement("canvas");
  wc.width = WW;
  wc.height = WH * WS;
  const wg = wc.getContext("2d", { willReadFrequently: true });
  const wtex = new THREE.CanvasTexture(wc);
  wtex.colorSpace = THREE.SRGBColorSpace;
  wtex.minFilter = THREE.LinearFilter;
  wtex.generateMipmaps = false;
  const PPW = 240;
  const words = [];
  for (let s = 0; s < WS; s++) words.push({ on: false, t0: 0, c: new THREE.Vector3(), col: new THREE.Color(), w: 1, h: 1, stamped: false });
  const wUni = { map: { value: wtex }, uR: { value: SR }, uUp: { value: SUp }, uT: U.uT, uV: U.uV, uPx: U.uPx, uC: { value: [0, 1, 2].map(() => new THREE.Vector3()) }, uAge: { value: [0, 0, 0] }, uCol: { value: [0, 1, 2].map(() => new THREE.Color()) }, uSz: { value: [0, 1, 2].map(() => new THREE.Vector2(1, 1)) } };
  const wq = new THREE.BufferGeometry();
  {
    const pos = new Float32Array(WS * 4 * 3), cor = new Float32Array(WS * 4 * 2), uv = new Float32Array(WS * 4 * 2), sl = new Float32Array(WS * 4), idx = [];
    for (let s = 0; s < WS; s++) {
      for (let k = 0; k < 4; k++) {
        const cx = k === 0 || k === 3 ? -1 : 1, cy = k < 2 ? 1 : -1;
        cor.set([cx, cy], (s * 4 + k) * 2);
        uv.set([(cx + 1) / 2, ((cy + 1) / 2 + (WS - 1 - s)) / WS], (s * 4 + k) * 2);
        sl[s * 4 + k] = s;
      }
      idx.push(s * 4, s * 4 + 2, s * 4 + 1, s * 4, s * 4 + 3, s * 4 + 2);
    }
    wq.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    wq.setAttribute("aCorner", new THREE.BufferAttribute(cor, 2));
    wq.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
    wq.setAttribute("aSlot", new THREE.BufferAttribute(sl, 1));
    wq.setIndex(idx);
  }
  const wmat = new THREE.ShaderMaterial({ uniforms: wUni, transparent: true, depthTest: false, depthWrite: false, fog: false, side: THREE.DoubleSide, vertexShader: `
    attribute vec2 aCorner; attribute float aSlot; uniform vec3 uR, uUp, uC[3]; uniform float uAge[3]; uniform vec2 uSz[3]; varying vec2 vUv; varying float vAge; varying vec3 vCol; varying vec2 vSz; varying float vSl;
    void main(){ int s = int(aSlot + 0.5); vec2 sz = uSz[s]; float age = uAge[s]; vAge = age; vSz = sz; vUv = uv; vSl = aSlot;
      float fly = 1.0 - pow(1.0 - clamp(age / 1.1, 0.0, 1.0), 3.0); vec3 c = uC[s] + vec3(0.0, 0.5 * fly, 0.0) + 0.06 * sin(age * 2.2 + aSlot * 3.0) * uUp;
      vec3 w = c + uR * aCorner.x * sz.x * 0.5 * (1.0 + 0.08 * fly) + uUp * aCorner.y * sz.y * 0.5 * (1.0 + 0.08 * fly); if (age < 0.0) w = vec3(0.0, -9999.0, 0.0); gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0); }`, fragmentShader: `
    uniform sampler2D map; uniform vec3 uCol[3]; varying vec2 vUv; varying float vAge; varying vec2 vSz; varying float vSl;
    float h21(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    void main(){ vec4 t = texture2D(map, vUv); float p = clamp((vAge - 1.2) / 0.95, 0.0, 1.0); vec2 cell = floor(vUv * vSz * vec2(7.0, 7.0)); float thr = h21(cell + vSl) * 0.6 + vUv.x * 0.4;
      float alive = 1.0 - smoothstep(thr - 0.05, thr + 0.02, p); float a = t.a * alive * smoothstep(0.0, 0.18, vAge); if (a < 0.01) discard; gl_FragColor = vec4(t.rgb, a); }` });
  const wmesh = new THREE.Mesh(wq, wmat);
  wmesh.frustumCulled = false;
  wmesh.renderOrder = 46;
  scene.add(wmesh);
  draws++;
  if (!FK) wmesh.visible = false;
  const pg = new THREE.BufferGeometry();
  const pPos = new Float32Array(WS * PPW * 3), pL = new Float32Array(WS * PPW * 2), pR = new Float32Array(WS * PPW), pS = new Float32Array(WS * PPW * 2), pSl = new Float32Array(WS * PPW);
  for (let s = 0; s < WS; s++) for (let i = 0; i < PPW; i++) pSl[s * PPW + i] = s;
  pg.setAttribute("position", new THREE.BufferAttribute(pPos, 3));
  pg.setAttribute("aL", new THREE.BufferAttribute(pL, 2));
  pg.setAttribute("aR", new THREE.BufferAttribute(pR, 1));
  pg.setAttribute("aS", new THREE.BufferAttribute(pS, 2));
  pg.setAttribute("aSl", new THREE.BufferAttribute(pSl, 1));
  const pmat = new THREE.ShaderMaterial({ uniforms: wUni, transparent: true, depthTest: false, depthWrite: false, fog: false, vertexShader: `
    attribute vec2 aL, aS; attribute float aR, aSl; uniform vec3 uR, uUp, uC[3], uCol[3]; uniform float uAge[3], uPx, uV; uniform vec2 uSz[3]; varying float vA; varying vec3 vCol;
    void main(){ int s = int(aSl + 0.5); float age = uAge[s]; float tr = 1.2 + aR * 0.95; float d = max(0.0, age - tr);
      float fly = 1.0 - pow(1.0 - clamp(age / 1.1, 0.0, 1.0), 3.0); vec3 c = uC[s] + vec3(0.0, 0.5 * fly, 0.0) + 0.06 * sin(age * 2.2 + aSl * 3.0) * uUp;
      vec3 w = c + uR * aL.x * (1.0 + 0.08 * fly) + uUp * aL.y * (1.0 + 0.08 * fly);
      float fall = 1.5 * d - 0.75 * (1.0 - exp(-2.0 * d)); w.y -= fall; w += (uR * sin(d * 2.1 + aS.x * 6.28) * 0.35 + cross(uR, uUp) * cos(d * 1.7 + aS.y * 6.28) * 0.25) * smoothstep(0.0, 0.8, d);
      vec4 mv = viewMatrix * vec4(w, 1.0); gl_Position = projectionMatrix * mv; float vis = step(tr, age) ;
      vA = (age < 0.0 ? 0.0 : 1.0) * (1.0 - smoothstep(1.4, 2.5, d)) * mix(0.0, 1.0, vis); vCol = mix(uCol[s], vec3(0.92, 0.96, 1.0), smoothstep(0.0, 0.9, d));
      gl_PointSize = (0.11 + 0.1 * aS.x) * uPx / max(0.5, -mv.z) * mix(1.0, 1.25, vis); }`, fragmentShader: `
    varying float vA; varying vec3 vCol; void main(){ vec2 q = gl_PointCoord * 2.0 - 1.0; float r = dot(q, q); float a = smoothstep(1.0, 0.1, r) * vA; if (a < 0.01) discard; gl_FragColor = vec4(vCol * (0.8 + 0.6 * smoothstep(0.5, 0.0, r)), a * 0.9); }` });
  const pmesh = new THREE.Points(pg, pmat);
  pmesh.frustumCulled = false;
  pmesh.renderOrder = 47;
  scene.add(pmesh);
  draws++;
  if (!FK) pmesh.visible = false;
  let lastWord = 0;
  const spawnWord = (nick, text, tags) => {
    let s = words.findIndex((w) => !w.on);
    if (s < 0) return;
    const col = colorOf(tags, nick);
    const g = wg;
    g.clearRect(0, s * WH, WW, WH);
    g.font = "700 104px Fixel, system-ui, sans-serif";
    g.textAlign = "center";
    g.textBaseline = "middle";
    let tw = g.measureText(text).width;
    if (tw > WW - 40) g.font = "700 " + Math.floor(104 * (WW - 40) / tw) + "px Fixel, system-ui, sans-serif";
    tw = Math.min(WW - 40, g.measureText(text).width);
    g.shadowColor = "rgba(10,6,4,.8)";
    g.shadowBlur = 10;
    g.lineJoin = "round";
    g.lineWidth = 5;
    g.strokeStyle = "rgba(12,8,6,.35)";
    g.strokeText(text, WW / 2, s * WH + WH / 2 + 4);
    g.fillStyle = "#" + col.clone().lerp(new THREE.Color(1, 1, 1), 0.22).getHexString();
    g.fillText(text, WW / 2, s * WH + WH / 2 + 4);
    wtex.needsUpdate = true;
    const hh = Math.min(1.7, 15 / ((tw + 40) / WH)), ww = hh * (tw + 40) / WH * (WW / (tw + 40)) * ((tw + 40) / WW);
    const W = (tw + 40) / WH * hh, Hh = hh;
    const img = g.getImageData(0, s * WH, WW, WH).data;
    const px = [];
    for (let y = 0; y < WH; y += 2) for (let x = 0; x < WW; x += 2) if (img[(y * WW + x) * 4 + 3] > 140) px.push(x, y);
    const wd = words[s];
    wd.on = true;
    wd.t0 = NOW();
    wd.stamped = false;
    wd.col.copy(col);
    wd.w = W;
    wd.h = Hh;
    const u = lerp(0.3, 0.7, Math.random()), v = lerp(0.12, 0.45, Math.random());
    const base = sc[3].clone().add(SR.clone().multiplyScalar(0));
    const bl = sc[3], p0 = bl.clone().add(sc[2].clone().sub(sc[3]).multiplyScalar(u)).add(new THREE.Vector3(0, v * SH, 0));
    p0.addScaledVector(SN, 0.2);
    wd.c.copy(p0).addScaledVector(SN, 5 + Math.random() * 1.6);
    wd.c0 = p0.clone();
    wUni.uC.value[s].copy(wd.c0);
    wUni.uSz.value[s].set(W, Hh);
    wUni.uCol.value[s].copy(col);
    wUni.uAge.value[s] = 0;
    const cnt = px.length / 2;
    for (let i = 0; i < PPW; i++) {
      const q = cnt ? Math.random() * cnt | 0 : 0;
      const x = px[q * 2] || 0, y = px[q * 2 + 1] || 0;
      const lx = (x - WW / 2) / (tw + 40) * W * (tw + 40) / (tw + 40), ly = -((y - WH / 2) / WH) * Hh;
      pL.set([(x / WW - 0.5) * W * WW / (tw + 40), ly], (s * PPW + i) * 2);
      pR[s * PPW + i] = clamp01(Math.random() * 0.6 + x / WW * 0.4);
      pS.set([Math.random(), Math.random()], (s * PPW + i) * 2);
    }
    pg.attributes.aL.needsUpdate = true;
    pg.attributes.aR.needsUpdate = true;
    pg.attributes.aS.needsUpdate = true;
  };
  const wordTick = (now) => {
    for (let s = 0; s < WS; s++) {
      const w = words[s];
      if (!w.on) {
        wUni.uAge.value[s] = -1;
        continue;
      }
      const age = (now - w.t0) / 1e3;
      const f = 1 - Math.pow(1 - clamp01(age / 1.1), 3);
      wUni.uC.value[s].lerpVectors(w.c0, w.c, f);
      wUni.uAge.value[s] = age;
      if (age > 3.6 && !w.stamped) {
        w.stamped = true;
        try {
          const N_ = window.__ny;
          if (N_ && N_.stamp && (typeof N_.level === "function" ? N_.level() : N_.level) > 0) N_.stamp(wUni.uC.value[s].x, wUni.uC.value[s].z, 0.6, -0.05);
        } catch (e) {
        }
      }
      if (age > 5) {
        w.on = false;
        wUni.uAge.value[s] = -1;
      }
    }
  };
  const wordsOn = () => words.some((w) => w.on);
  const GN = 2e3, surf = window.__surf;
  const gH = new Float32Array(GN * 3), gS = new Float32Array(GN * 4);
  {
    const b = surf && surf.bounds;
    let n = 0, tries = 0;
    while (n < GN && tries < 4e4) {
      tries++;
      let x, z;
      if (b) {
        const a = Math.random() * b.size[0], c = Math.random() * b.size[2];
        x = b.O[0] + b.e1[0] * a + b.e2[0] * c;
        z = b.O[2] + b.e1[2] * a + b.e2[2] * c;
      } else {
        x = lerp(0, 24, Math.random());
        z = lerp(-18, 12, Math.random());
      }
      if (surf && surf.isOpen && !surf.isOpen(x, z)) continue;
      const y = surf ? surf.heightAt(x, z) + 0.05 : -8.9;
      gH.set([x, y, z], n * 3);
      gS.set([Math.random(), Math.random(), Math.random(), Math.random()], n * 4);
      n++;
    }
    for (; n < GN; n++) {
      gH.set([8 + Math.random() * 10, -8.9, -4 + Math.random() * 8], n * 3);
      gS.set([Math.random(), Math.random(), Math.random(), Math.random()], n * 4);
    }
  }
  const gq = new THREE.PlaneGeometry(1, 1);
  const gi = new THREE.InstancedBufferGeometry();
  gi.index = gq.index;
  gi.setAttribute("position", gq.attributes.position);
  gi.setAttribute("uv", gq.attributes.uv);
  gi.setAttribute("aH", new THREE.InstancedBufferAttribute(gH, 3));
  gi.setAttribute("aS", new THREE.InstancedBufferAttribute(gS, 4));
  gi.instanceCount = GN;
  const GT = 14, GU = { uShake: { value: -1 }, uGT: { value: GT }, uC: { value: new THREE.Vector2(10, 0) } };
  const gmat = new THREE.ShaderMaterial({ uniforms: Object.assign(GU, U), transparent: true, depthTest: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false, vertexShader: `
    attribute vec3 aH; attribute vec4 aS; uniform float uShake, uGT, uV; uniform vec2 uC; varying vec3 vCol; varying float vI; varying vec2 vUv;
    mat3 rot(vec3 ax, float a){ float c = cos(a), s = sin(a); float t = 1.0 - c; return mat3(t*ax.x*ax.x + c, t*ax.x*ax.y + s*ax.z, t*ax.x*ax.z - s*ax.y, t*ax.x*ax.y - s*ax.z, t*ax.y*ax.y + c, t*ax.y*ax.z + s*ax.x, t*ax.x*ax.z + s*ax.y, t*ax.y*ax.z - s*ax.x, t*ax.z*ax.z + c); }
    void main(){ float t = uShake; vUv = uv; if (t < 0.0 || t > uGT){ gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
      float rise = 1.0 - exp(-t / (0.55 + 0.6 * aS.x)); float H = 2.5 + 9.0 * aS.y; float tp = 1.3 + 1.8 * aS.z; float dur = 7.5 + 5.0 * aS.w; float p = clamp((t - tp) / dur, 0.0, 1.0); float e = p * p * (3.0 - 2.0 * p); e = mix(e, p, 0.45);
      float y = aH.y + H * rise * (1.0 - e);
      float ph0 = aS.x * 6.283; float rr = (1.2 + 3.6 * aS.y) * rise * pow(1.0 - p, 0.7); float ph = ph0 + t * 1.15 * (1.0 - 0.7 * p);
      vec2 xz = aH.xz + rr * (vec2(cos(ph), sin(ph)) - vec2(cos(ph0), sin(ph0)));
      vec2 rel = xz - uC; float th = 1.2 * t * exp(-t / 2.2); float cs = cos(th), sn = sin(th); xz = uC + vec2(cs * rel.x - sn * rel.y, sn * rel.x + cs * rel.y);
      vec3 w = vec3(xz.x, y, xz.y) + vec3(sin(t * 0.45 + aS.z * 9.0 + aH.y * 0.3), 0.35 * sin(t * 0.6 + aS.w * 7.0), cos(t * 0.4 + aS.y * 9.0 + aH.x * 0.25)) * 1.5 * rise * (1.0 - p);
      float ang = t * (1.5 + 3.5 * aS.w) * (1.0 - 0.6 * p) + aS.x * 6.283; vec3 ax = normalize(vec3(sin(aS.y * 17.0), cos(aS.z * 13.0), sin(aS.w * 11.0) + 0.3)); mat3 R = rot(ax, ang);
      vec3 N = R * vec3(0.0, 0.0, 1.0), Tn = R * vec3(1.0, 0.0, 0.0), Bn = R * vec3(0.0, 1.0, 0.0);
      float sz = 0.085 + 0.11 * aS.y; vec3 pos = w + (Tn * position.x + Bn * position.y) * sz; vec3 V = normalize(cameraPosition - w);
      float spec = pow(abs(dot(N, normalize(V + vec3(0.2, 0.7, 0.1)))), 14.0); float tw = pow(0.5 + 0.5 * sin(t * (5.0 + 7.0 * aS.z) + aS.w * 30.0), 3.0);
      vec3 base = aS.x > 0.72 ? vec3(1.0, 0.86, 0.6) : (aS.x < 0.18 ? vec3(0.95, 0.8, 0.86) : vec3(0.9, 0.94, 1.0));
      vI = min(1.5, 0.30 + 2.2 * spec * (0.35 + 0.65 * tw)) * smoothstep(0.0, 0.35, t) * (1.0 - smoothstep(uGT - 2.6, uGT, t)); vCol = base * mix(1.0, 0.7, uV);
      gl_Position = projectionMatrix * viewMatrix * vec4(pos, 1.0); }`, fragmentShader: `
    varying vec3 vCol; varying float vI; varying vec2 vUv; void main(){ vec2 q = abs(vUv - 0.5) * 2.0; float dd = q.x + q.y * 0.8; float m = (1.0 - smoothstep(0.35, 1.0, dd)) * (0.55 + 0.9 * (1.0 - smoothstep(0.0, 0.5, dd))); if (m < 0.02 || vI < 0.01) discard; gl_FragColor = vec4(vCol * vI * m, m); }` });
  const gmesh = new THREE.Mesh(gi, gmat);
  gmesh.frustumCulled = false;
  gmesh.renderOrder = 48;
  gmesh.visible = false;
  scene.add(gmesh);
  draws++;
  const reseed = () => {
    const cp = camera.position, fw = new THREE.Vector3();
    camera.getWorldDirection(fw);
    const yaw0 = Math.atan2(fw.x, fw.z);
    let n = 0, tries = 0;
    const ah = gi.attributes.aH;
    while (n < GN && tries < 6e4) {
      tries++;
      const a = yaw0 + (Math.random() - 0.5) * 1.5, d = 3 + Math.random() * 24;
      const x = cp.x + Math.sin(a) * d, z = cp.z + Math.cos(a) * d;
      if (surf && surf.isOpen && !surf.isOpen(x, z)) continue;
      ah.array[n * 3] = x;
      ah.array[n * 3 + 1] = (surf ? surf.heightAt(x, z) : -8.9) + 0.05;
      ah.array[n * 3 + 2] = z;
      n++;
    }
    ah.needsUpdate = true;
  };
  let shakeT0 = -1, lastShake = -1e9, nudgeT0 = -1;
  const reduce = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  const doShake = (isMod) => {
    const now = NOW();
    const cd = isMod ? 2e4 : 12e4;
    if (now - lastShake < cd) return false;
    lastShake = now;
    shakeT0 = now;
    gmesh.visible = true;
    try {
      reseed();
    } catch (e) {
    }
    if (surf && surf.bounds) {
      const b = surf.bounds;
      GU.uC.value.set(b.O[0] + b.e1[0] * b.size[0] * 0.5 + b.e2[0] * b.size[2] * 0.5, b.O[2] + b.e1[2] * b.size[0] * 0.5 + b.e2[2] * b.size[2] * 0.5);
    }
    nudgeT0 = reduce || qs.get("dir") === "1" ? -1 : now;
    try {
      const N_ = window.__ny;
      if (N_) {
        if (N_.shake) N_.shake();
        const L = typeof N_.level === "function" ? N_.level() : N_.level;
        if (L < 2 && N_.set) N_.set(2);
      }
    } catch (e) {
    }
    return true;
  };
  const origUMW = camera.updateMatrixWorld.bind(camera);
  camera.updateMatrixWorld = function(force) {
    if (nudgeT0 >= 0) {
      const t = (NOW() - nudgeT0) / 1e3;
      if (t > 1.25) nudgeT0 = -1;
      else {
        const a = 0.026 * Math.exp(-t * 3.2) * Math.sin(t * 34), r = this.rotation, ox = r.x, oz = r.z;
        r.x += a;
        r.z += a * 0.6;
        origUMW(force);
        r.x = ox;
        r.z = oz;
        return;
      }
    }
    origUMW(force);
  };
  const shakeTick = (now) => {
    if (shakeT0 < 0) return;
    const t = (now - shakeT0) / 1e3;
    GU.uShake.value = t;
    if (t > GT + 0.1) {
      shakeT0 = -1;
      GU.uShake.value = -1;
      gmesh.visible = false;
    }
  };
  const votes = /* @__PURE__ */ new Map();
  let lastVote = 0;
  const log = [];
  const rec = (cmd, nick, ok, note) => {
    log.push({ t: Math.round(NOW() - T0), cmd, nick, ok, note });
    if (log.length > 100) log.shift();
  };
  const setLight = (to) => {
    if (window.__light) window.__light.set(to ? "evening" : "day");
    else vechir.set(to);
  };
  const voteMood = (nick, isMod, to) => {
    const now = NOW();
    if (window.__light ? window.__light.state === (to ? "evening" : "day") : Math.abs(vechir.target - to) < 0.01) {
      rec(to ? "!вечір" : "!день", nick, false, "вже так");
      return;
    }
    if (now - lastVote < 8e3 && !isMod) {
      rec("!вечір/!день", nick, false, "пауза");
      return;
    }
    if (isMod) {
      setLight(to);
      lastVote = now;
      votes.clear();
      rec(to ? "!вечір" : "!день", nick, true, "модер");
      return;
    }
    if (!window.__vechirVote) {
      rec(to ? "!вечір" : "!день", nick, false, "лише модератор");
      return;
    }
    for (const [k, t] of votes) if (now - t.t > 3e4 || t.to !== to) votes.delete(k);
    votes.set(nick.toLowerCase(), { t: now, to });
    if (votes.size >= 3) {
      setLight(to);
      lastVote = now;
      votes.clear();
      rec(to ? "!вечір" : "!день", nick, true, "3 голоси");
    } else rec(to ? "!вечір" : "!день", nick, true, "голос " + votes.size + "/3");
  };
  const hook = (login, text, tags, isMod) => {
    try {
      const nick = String(login || "?"), tx = String(text || "").trim(), low = tx.toLowerCase().replace(/\s+/g, " ");
      const k = nick.toLowerCase();
      if (low[0] === "!") {
        if (low === "!вечір" || low === "!вечер") voteMood(nick, isMod, 1);
        else if (low === "!день") voteMood(nick, isMod, 0);
        else if (FK && /^!лампочка(\s|$)/.test(low)) {
          const i2 = assign(nick, tags);
          flashT[i2] = 1e-3;
          tgt[i2] = 0.62;
          active.add(i2);
          showLabel(i2, nick, new THREE.Color(aCol[i2 * 3], aCol[i2 * 3 + 1], aCol[i2 * 3 + 2]));
          rec("!лампочка", nick, true, "лампа " + i2);
        } else if (low === "!струсни" || low === "!встряхни") {
          if (!isMod) {
            rec("!струсни", nick, false, "лише модератор");
            return;
          }
          const ok = doShake(isMod);
          rec("!струсни", nick, ok, ok ? "куля" : "кулдаун");
        }
        return;
      }
      if (!FK) return;
      const known = byNick.has(k);
      const i = assign(nick, tags);
      if (known) {
        pulse(i, 1);
        flashT[i] = -1;
      }
      const now = NOW();
      const len = Array.from(tx).length;
      if (len >= 2 && len <= 40 && !BAD.test(tx) && !/https?:|www\./i.test(tx) && now - lastWord >= 2500 && words.some((w) => !w.on)) {
        lastWord = now;
        spawnWord(nick, tx, tags);
      }
    } catch (e) {
      console.warn("fishky hook", e);
    }
  };
  (window.__chatHooks = window.__chatHooks || []).push(hook);
  {
    let girOn = true, girCol = null, lampOn = false;
    const setBulbs = () => {
      for (let i = 0; i < N; i++) {
        if (girCol) {
          aCol.set([girCol.r, girCol.g, girCol.b], i * 3);
          tgt[i] = 0.62;
        } else {
          aCol.set(WARMC, i * 3);
          tgt[i] = lampOn ? 0.62 : 0;
        }
        active.add(i);
      }
      attrCol.needsUpdate = true;
    };
    window.__fishkyKr = { kelvin(K) {
      const c = kelvinRGB(+K || 2700);
      WARMC[0] = c[0];
      WARMC[1] = c[1];
      WARMC[2] = c[2];
      if (!girCol) setBulbs();
      return c;
    }, glow(k) {
      U.uGK.value = Math.max(0, +k);
      return U.uGK.value;
    }, self(k) {
      U.uSelf.value = Math.max(0, +k);
      return U.uSelf.value;
    }, light(m) {
      const k = m === 1 || m === 2 ? m : 0;
      toneT = TONES[k].slice();
      pkT = PATCHK[k];
      return m;
    }, girlianda(on) {
      girOn = !!on;
      wire.visible = girOn;
      bulbMesh.visible = girOn;
      gg.instanceCount = girOn ? N : 0;
      if (warmOn !== (girOn ? 1 : 0)) {
        warmOn = girOn ? 1 : 0;
        applyV(vNow);
      }
      return girOn;
    }, color(hex) {
      girCol = hex ? new THREE.Color(hex) : null;
      setBulbs();
      return !!girCol;
    }, lamp(on) {
      lampOn = on === void 0 ? !lampOn : !!on;
      setBulbs();
      return lampOn;
    }, get on() {
      return girOn;
    }, get lampOn() {
      return lampOn;
    } };
  }
  glowMesh.onBeforeRender = () => {
    occLink();
    const t0 = performance.now();
    const now = NOW();
    U.uT.value = (now - T0) / 1e3;
    U.uPx.value = renderer.domElement.height / (2 * Math.tan(camera.fov * Math.PI / 360));
    vTick(now);
    toneTick();
    labelTick(now);
    wordTick(now);
    shakeTick(now);
    if (active.size) {
      const dt = Math.min(0.05, (now - (glowMesh.__last || now)) / 1e3);
      let ch = false;
      for (const i of active) {
        let tg = tgt[i];
        if (flashT[i] >= 0) {
          flashT[i] += dt;
          const ft = flashT[i];
          if (ft > 2.6) flashT[i] = -1;
          else tg = 0.62 + (Math.sin(ft * Math.PI * 2 * 1.25 - 0.3) > 0 ? 0.95 : 0);
        }
        vel[i] += ((tg - lit[i]) * 160 - vel[i] * 16) * dt;
        lit[i] += vel[i] * dt;
        aLit[i] = lit[i];
        ch = true;
        if (flashT[i] < 0 && Math.abs(vel[i]) < 0.01 && Math.abs(lit[i] - tg) < 4e-3) active.delete(i);
      }
      if (ch) attrLit.needsUpdate = true;
    }
    glowMesh.__last = now;
    stat.ms = lerp(stat.ms, performance.now() - t0, 0.05);
    stat.n++;
  };
  stat.draws = draws;
  window.__fishky = Object.assign({ hold: () => {
    FIX.t = performance.now();
  }, adv: (ms) => {
    if (FIX.t !== null) FIX.t += ms;
  }, release: () => {
    FIX.t = null;
  }, N, bulbs, stat, labels, log: () => log.slice(), assign, doShake: (m) => doShake(m !== false), resetShake: () => {
    lastShake = -1e9;
  }, hook, spawnWord, vechir, byNick, strings: STRINGS, U, GU, words, sc, setLit: (i, v) => {
    tgt[i] = v;
    active.add(i);
  }, frameTime: () => stat.ms }, window.__fishkyKr || {});
}
export {
  initFishky
};
