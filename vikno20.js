import { initPano } from "./pano20.js?v=2312_k32f";
async function initVikno20(ctx) {
  const { scene, THREE, qs } = ctx;
  let J;
  try {
    J = await (await fetch("./stina_razm3d.json?v=" + Date.now())).json();
  } catch (e) {
    console.warn("vikno20: нема stina_razm3d.json", e);
    return;
  }
  const P = J.els.ukos.map((p) => new THREE.Vector3(p[0], p[1], p[2]));
  const c = P.reduce((a, p) => a.add(p), new THREE.Vector3()).multiplyScalar(0.25);
  const n = new THREE.Vector3().crossVectors(P[2].clone().sub(P[0]), P[3].clone().sub(P[1])).normalize();
  if (n.x > 0) n.negate();
  const up = new THREE.Vector3(0, 1, 0);
  const v = up.clone().addScaledVector(n, -up.dot(n)).normalize();
  const u = new THREE.Vector3().crossVectors(v, n).normalize();
  const basis = new THREE.Matrix4().makeBasis(u, v, n);
  const L = P.map((p) => {
    const d = p.clone().sub(c);
    return [d.dot(u), d.dot(v), d.dot(n)];
  });
  const dev = Math.max(...L.map((l) => Math.abs(l[2])));
  const W = (Math.hypot(L[1][0] - L[0][0], L[1][1] - L[0][1]) + Math.hypot(L[2][0] - L[3][0], L[2][1] - L[3][1])) / 2;
  const H = (Math.hypot(L[3][0] - L[0][0], L[3][1] - L[0][1]) + Math.hypot(L[2][0] - L[1][0], L[2][1] - L[1][1])) / 2;
  const Q = (s, t, d) => {
    const a = (1 - s) * (1 - t), b = s * (1 - t), cc = s * t, e = (1 - s) * t;
    return new THREE.Vector3(
      a * L[0][0] + b * L[1][0] + cc * L[2][0] + e * L[3][0],
      a * L[0][1] + b * L[1][1] + cc * L[2][1] + e * L[3][1],
      a * L[0][2] + b * L[1][2] + cc * L[2][2] + e * L[3][2] + d
    );
  };
  const root = new THREE.Group();
  root.name = "vikno20";
  root.position.copy(c);
  root.quaternion.setFromRotationMatrix(basis);
  const lightDir = new THREE.Vector3(0.35, 0.8, 0.5).normalize();
  const mat = new THREE.MeshStandardMaterial({ color: 14211542, roughness: 0.8, metalness: 0, vertexColors: true, emissive: 2763310, side: THREE.DoubleSide });
  const glMat = new THREE.ShaderMaterial({
    uniforms: { uK: { value: 1 }, uT: { value: 0 }, uSnow: { value: 0 }, uFrost: { value: 0 } },
    transparent: true,
    premultipliedAlpha: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    toneMapped: false,
    vertexShader: "varying vec3 vW; varying vec3 vN; varying vec2 vUv; void main(){ vUv = uv; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }",
    fragmentShader: `uniform float uK, uT, uSnow, uFrost; varying vec3 vW; varying vec3 vN; varying vec2 vUv;
      float h21(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y); }
      void main(){ vec3 V = normalize(cameraPosition - vW); float f = pow(1.0 - abs(dot(normalize(vN), V)), 3.0);
        float dg = vUv.x * 0.8 + vUv.y * 0.6; float streak = smoothstep(0.0, 0.05, dg - 0.55) * (1.0 - smoothstep(0.08, 0.16, dg - 0.55)) + 0.5 * smoothstep(0.0, 0.04, dg - 0.85) * (1.0 - smoothstep(0.05, 0.1, dg - 0.85));
        float nz = vn(vUv * vec2(60.0, 80.0)) * 0.6 + vn(vUv * vec2(18.0, 24.0)) * 0.4;
        /* vikno_sklo 21.12: скриптований іній/сніг на склі від рівня (uFrost = k*0.8, k 0..1): краї вужчі, низ товстіший (намерзло й сповзло); детерміновано, не «живе» */
        float k = clamp(uFrost / 0.8, 0.0, 1.0); float wS = 0.02 + 0.09 * k, wB = 0.05 + 0.26 * k, wT = 0.015 + 0.06 * k;
        float dd = min(min(min(vUv.x, 1.0 - vUv.x) / wS, (1.0 - vUv.y) / wT), vUv.y / wB);
        float rough = vn(vUv * vec2(9.0, 11.0)) * 0.6 + nz * 0.4;
        float cov = (1.0 - smoothstep(0.55, 1.0, dd + (rough - 0.5) * 0.9)) * step(0.001, k);
        float cry = 0.55 + 0.45 * vn(vUv * vec2(95.0, 120.0)) * (0.6 + 0.4 * vn(vUv * vec2(31.0, 38.0)));
        float ice = cov * cry; float film = k * k * 0.07 * (0.6 + 0.4 * nz); /* ледь помітна матова плівка на всій шибці за сильного снігу */
        float frost = clamp(ice + film * 0.5, 0.0, 1.0);
        float a = 0.008 + 0.05 * f + 0.08 * streak + 0.01 * nz + ice * 0.8 + film; /* svitlo19.12: без туману; тонкий відблиск, іній і сніг по краях і низу лише за снігу */
        vec2 g = vUv * vec2(26.0, 30.0); vec2 cl = floor(g); float hh = h21(cl), on = step(h21(cl + 7.0), uSnow * 0.35); float age = fract(uT * 0.008 * (0.4 + uSnow) + hh);
        float life = on * smoothstep(0.0, 0.03, age) * (1.0 - smoothstep(0.35, 1.0, age)); float fl = life * smoothstep(0.24, 0.08, length(fract(g) - 0.3 - 0.4 * h21(cl + 3.0))); /* сніжинки налипли на скло й повільно тануть */
        a += fl * 0.7; vec3 col = mix(vec3(0.86, 0.93, 1.0), mix(vec3(0.80, 0.87, 0.95), vec3(0.98, 1.0, 1.0), cry), clamp(frost + fl, 0.0, 1.0)) * uK * uK; float al = min(a, 0.95) * mix(0.18 + 0.32 * k, 1.0, uK); vec3 P = col * al; /* k32f snih3: колір уже помножений на прозорість; де сніг чи іній і темно, прикриття неба не більше за доданий колір, тож піксель не темніший за небо */ float sn = smoothstep(0.0, 0.01, ice + film + fl) * clamp((1.0 - uK) / 0.15, 0.0, 1.0); gl_FragColor = vec4(P, mix(al, min(al, min(P.r, min(P.g, P.b))), sn)); }`
    /* svitlo19.12: вночі скло не молочне (колір ×uK², прозоріше) */
  });
  const matGl = glMat;
  const BEV = 0.02;
  const boxGeo = (p, pivot2) => {
    const q = p.map((x) => pivot2 ? x.clone().sub(pivot2) : x), pz = pivot2 ? pivot2.z : 0;
    const F = [[0, 3, 2, 1], [4, 5, 6, 7], [0, 1, 5, 4], [3, 7, 6, 2], [0, 4, 7, 3], [1, 2, 6, 5]];
    const ctr = q.reduce((s2, x) => s2.add(x), new THREE.Vector3()).multiplyScalar(1 / 8);
    const pos = [], col = [];
    const nrm = (f) => {
      const a = q[f[0]], b = q[f[1]], d = q[f[2]], nn = new THREE.Vector3().crossVectors(b.clone().sub(a), d.clone().sub(a)).normalize();
      const mid = f.reduce((s2, i) => s2.add(q[i]), new THREE.Vector3()).multiplyScalar(0.25);
      if (nn.dot(mid.clone().sub(ctr)) < 0) nn.negate();
      return nn;
    };
    const shOf = (nn) => 0.7 + 0.3 * Math.max(0, nn.dot(lightDir));
    const aoOf = (z) => 0.72 + 0.28 * Math.min(1, Math.max(0, (z + pz + 1) / 0.9));
    const push = (pt, sh) => {
      pos.push(pt.x, pt.y, pt.z);
      const k3 = sh * aoOf(pt.z);
      col.push(k3, k3, k3);
    };
    const inset = {};
    const Ns = F.map(nrm);
    F.forEach((f, fi) => {
      inset[fi] = {};
      for (let k = 0; k < 4; k++) {
        const i = f[k], nx = q[f[(k + 1) % 4]], pv = q[f[(k + 3) % 4]];
        const e1 = nx.clone().sub(q[i]), e2 = pv.clone().sub(q[i]);
        const l1 = e1.length(), l2 = e2.length();
        inset[fi][i] = q[i].clone().addScaledVector(e1, Math.min(BEV, l1 * 0.4) / (l1 || 1)).addScaledVector(e2, Math.min(BEV, l2 * 0.4) / (l2 || 1));
      }
    });
    F.forEach((f, fi) => {
      const sh = shOf(Ns[fi]);
      for (const k of [0, 1, 2, 0, 2, 3]) push(inset[fi][f[k]], sh);
    });
    const edges = {};
    F.forEach((f, fi) => {
      for (let k = 0; k < 4; k++) {
        const a = f[k], b = f[(k + 1) % 4], key = Math.min(a, b) + "_" + Math.max(a, b);
        (edges[key] = edges[key] || []).push([fi, a, b]);
      }
    });
    for (const key in edges) {
      const e = edges[key];
      if (e.length !== 2) continue;
      const [f1, a, b] = e[0], [f2] = e[1], sh = shOf(Ns[f1].clone().add(Ns[f2]).normalize());
      const A1 = inset[f1][a], B1 = inset[f1][b], A2 = inset[f2][a], B2 = inset[f2][b];
      for (const pt of [A1, B1, B2, A1, B2, A2]) push(pt, sh);
    }
    for (let i = 0; i < 8; i++) {
      const fs = [];
      F.forEach((f, fi) => {
        if (f.includes(i)) fs.push(fi);
      });
      if (fs.length === 3) {
        const nm = Ns[fs[0]].clone().add(Ns[fs[1]]).add(Ns[fs[2]]).normalize();
        for (const fi of fs) push(inset[fi][i], shOf(nm));
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
    g.computeVertexNormals();
    return g;
  };
  const bx = (s0, s1, t0, t1, d02, d12) => [Q(s0, t0, d02), Q(s1, t0, d02), Q(s1, t1, d02), Q(s0, t1, d02), Q(s0, t0, d12), Q(s1, t0, d12), Q(s1, t1, d12), Q(s0, t1, d12)];
  const add = (parent, pts, pivot2, m = mat) => {
    const ms = new THREE.Mesh(boxGeo(pts, pivot2), m);
    parent.add(ms);
    return ms;
  };
  const PRO = 0.35, DEP = 0.4, DF = -0.8, REV = 1, SPLIT = 0.6;
  const sx = PRO / W, ty = PRO / H;
  const T = 0.14, matP = mat.clone();
  matP.color.set(15263456);
  const OUT = 0.15, ow = OUT / W, oh = OUT / H;
  add(root, bx(-ow, 1.01, -oh, T / H, -REV, 0.03), null, matP).name = "Ukos_nyz";
  add(root, bx(-ow, 1.01, 1 - T / H, 1 + oh, -REV, 0.03), null, matP).name = "Ukos_verkh";
  add(root, bx(-ow, T / W, -oh, 1 + oh, -REV, +(qs.get("v20wn") || 0.75)), null, matP).name = "Ukos_livyi";
  add(root, bx(1 - 0.07 / W, 1.01, -oh, 1 + oh, -REV, 0.03), null, matP).name = "Ukos_pravyi";
  const matW = mat.clone();
  matW.color.set(5791329);
  add(root, bx(1, 1 + 0.06 / W, -oh, 1 + oh, -REV, 0.06), null, matW).name = "Guba_prava";
  const fr = new THREE.Group();
  root.add(fr);
  const d0 = DF - DEP / 2, d1 = DF + DEP / 2;
  add(fr, bx(0, 1, 0, ty, d0, d1)).name = "Rama_nyz";
  add(fr, bx(0, 1, 1 - ty, 1, d0, d1)).name = "Rama_verkh";
  add(fr, bx(0, sx, ty, 1 - ty, d0, d1)).name = "Rama_hlukha_liva";
  add(fr, bx(1 - sx, 1, ty, 1 - ty, d0, d1)).name = "Rama_prava";
  add(fr, bx(SPLIT - sx / 2, SPLIT + sx / 2, ty, 1 - ty, d0, d1)).name = "Imposts";
  const glass = (s0, s1, t0, t1, d, parent, pivot2) => {
    const q = [Q(s0, t0, d), Q(s1, t0, d), Q(s1, t1, d), Q(s0, t1, d)].map((x) => pivot2 ? x.sub(pivot2) : x);
    const g = new THREE.BufferGeometry();
    const a = [];
    for (const i of [0, 1, 2, 0, 2, 3]) a.push(q[i].x, q[i].y, q[i].z);
    g.setAttribute("position", new THREE.Float32BufferAttribute(a, 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1], 2));
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, matGl);
    m.renderOrder = 5;
    parent.add(m);
    return m;
  };
  glass(sx, SPLIT - sx / 2, ty, 1 - ty, DF, root).name = "Sklo_hlukhe";
  const matK = mat.clone();
  matK.color.set(1842206);
  const GW = 0.04, gasket = (parent, s0, s1, t0, t1, pv) => {
    const gs = GW / W, gt = GW / H, da = DF - 0.02, db = DF + 0.21;
    add(parent, bx(s0, s1, t0, t0 + gt, da, db), pv, matK);
    add(parent, bx(s0, s1, t1 - gt, t1, da, db), pv, matK);
    add(parent, bx(s0, s0 + gs, t0, t1, da, db), pv, matK);
    add(parent, bx(s1 - gs, s1, t0, t1, da, db), pv, matK);
  };
  gasket(root, sx, SPLIT - sx / 2, ty, 1 - ty, null);
  const sillGeo = new THREE.BoxGeometry(W * 0.99, 1, 0.19, 96, 1, 6);
  sillGeo.translate(0, 0.5, 0);
  {
    const pa = sillGeo.attributes.position, hw = W * 0.99 / 2;
    for (let i = 0; i < pa.count; i++) {
      if (pa.getY(i) < 0.99) continue;
      const u2 = pa.getX(i) / hw, zz = pa.getZ(i) / 0.095;
      const n2 = 0.55 + 0.18 * Math.sin(u2 * 7.3 + 1.1) + 0.12 * Math.sin(u2 * 17.9 + 0.4) + 0.07 * Math.sin(u2 * 41 + 2.3);
      const edge = 0.35 * Math.pow(Math.abs(u2), 6), back = 0.25 * Math.max(0, -zz), front = 1 - 0.55 * Math.max(0, zz) * Math.max(0, zz);
      pa.setY(i, Math.max(0.15, (n2 + edge + back) * front));
    }
    pa.needsUpdate = true;
    sillGeo.computeVertexNormals();
  }
  const sillSnow = new THREE.Mesh(sillGeo, new THREE.MeshBasicMaterial({ color: 15660287, toneMapped: false }));
  sillSnow.name = "Snig_pidvikonnia";
  sillSnow.position.copy(Q(0.5, ty, -1.09));
  sillSnow.visible = false;
  root.add(sillSnow);
  const sL = SPLIT + sx / 2, sR = 1 - sx, tB = ty, tT = 1 - ty;
  const pivot = Q(sR, 0.5, DF);
  const leaf = new THREE.Group();
  leaf.position.copy(pivot);
  root.add(leaf);
  const lp = DEP * 0.9, a0 = DF - lp / 2, a1 = DF + lp / 2, lw = sx * 0.7;
  add(leaf, bx(sL, sR, tB, tB + lw * W / H, a0, a1), pivot).name = "Stulka_nyz";
  add(leaf, bx(sL, sR, tT - lw * W / H, tT, a0, a1), pivot).name = "Stulka_verkh";
  add(leaf, bx(sL, sL + lw, tB, tT, a0, a1), pivot).name = "Stulka_liva";
  add(leaf, bx(sR - lw, sR, tB, tT, a0, a1), pivot).name = "Stulka_prava";
  glass(sL + lw, sR - lw, tB + lw * W / H, tT - lw * W / H, DF, leaf, pivot).name = "Sklo_stulky";
  gasket(leaf, sL + lw, sR - lw, tB + lw * W / H, tT - lw * W / H, pivot);
  const ang = +(qs.get("v20ang") || 35) * Math.PI / 180;
  leaf.rotation.y = ang;
  try {
    const rs = await fetch("./ny/blok_scene.json?t=" + Date.now(), { cache: "no-store" });
    const sj = rs.ok ? await rs.json() : null, v3 = sj && sj.vikno3d;
    if (v3) {
      window.__vikno3dSec = v3;
      const PD = v3.parent_delta;
      if (PD && [].concat(PD.position || [], (PD.quaternion || []).slice(0, 3), (PD.scale || []).map((x) => x - 1)).some((x) => Math.abs(x) > 1e-4)) {
        root.updateMatrix();
        const Lm = new THREE.Matrix4().compose(new THREE.Vector3().fromArray(PD.position || [0, 0, 0]), new THREE.Quaternion().fromArray(PD.quaternion || [0, 0, 0, 1]), new THREE.Vector3().fromArray(PD.scale || [1, 1, 1]));
        root.matrix.multiply(Lm);
        root.matrix.decompose(root.position, root.quaternion, root.scale);
        root.updateMatrixWorld(true);
      }
      const byName = {};
      root.traverse((o) => {
        if (o.isMesh && o.name) byName[o.name] = o;
      });
      for (const nm in v3.parts || {}) {
        const m = byName[nm], D = v3.parts[nm];
        if (!m || !D) continue;
        const g = m.geometry;
        g.computeBoundingBox();
        const bc = g.boundingBox.getCenter(new THREE.Vector3());
        g.translate(-bc.x, -bc.y, -bc.z);
        const C = m.position.clone().add(bc);
        m.position.copy(C).add(new THREE.Vector3().fromArray(D.loc || [0, 0, 0]));
        if (D.scale) m.scale.fromArray(D.scale);
        if (D.quat) m.quaternion.fromArray(D.quat);
      }
      console.log("vikno20: застосовано vikno3d з blok_scene.json, частин", Object.keys(v3.parts || {}).length);
    }
  } catch (e) {
    console.warn("vikno20: blok_scene.json не застосовано", e);
  }
  const SW = 0.3 / W, SILLT = 0.12;
  const matS = mat.clone();
  matS.color.set(13816784);
  add(root, bx(-SW, 1 + SW, -SILLT / H, 0, -REV, 0.7), null, matS).name = "Pidvikonnia";
  const CEIL = +(qs.get("v20ceil") || 7.84), BH = 0.9, BW = 0.3 / W;
  const matG = mat.clone();
  matG.color.set(12171702);
  let boxM = null, seamM = null;
  const topY = c.y + Q(0.5, 1, 0).applyQuaternion(root.quaternion).y;
  const D3 = window.__vikno3dSec && window.__vikno3dSec.parts || {};
  const dNZ = (D) => !!D && [].concat(D.loc || [], (D.scale || []).map((x) => x - 1), (D.quat || []).slice(0, 3)).some((x) => Math.abs(x) > 1e-4);
  const dApply = (m, names, base) => {
    if (!m) return;
    const nm = names.find((k) => dNZ(D3[k]));
    if (!nm) return;
    const D = D3[nm], g = m.geometry;
    g.computeBoundingBox();
    const bc = g.boundingBox.getCenter(new THREE.Vector3());
    const s = new THREE.Vector3().fromArray(D.scale || [1, 1, 1]), q = new THREE.Quaternion().fromArray(D.quat || [0, 0, 0, 1]);
    m.scale.copy(s);
    m.quaternion.copy(q);
    m.position.copy(base).add(new THREE.Vector3().fromArray(D.loc || [0, 0, 0])).add(bc).sub(bc.clone().multiply(s).applyQuaternion(q));
  };
  const placeBox = (ceil) => {
    const yTop = ceil - 0.01, yBot = Math.max(yTop - BH, topY + 0.05), tb0 = 1 + (yBot - topY) / H, tb1 = 1 + (yTop - topY) / H;
    const g1 = boxGeo(bx(-BW, 1 + BW, tb0, tb1, -REV * 0.6, 0.55)), g2 = boxGeo(bx(-BW, 1 + BW, tb0 - 0.05 / H, tb0, 0.15, 0.55));
    if (!boxM) {
      boxM = new THREE.Mesh(g1, mat);
      seamM = new THREE.Mesh(g2, matG);
      root.add(boxM, seamM);
    } else {
      boxM.geometry.dispose();
      seamM.geometry.dispose();
      boxM.geometry = g1;
      seamM.geometry = g2;
    }
    boxM.name = "Korob";
    seamM.name = "Korob_shov";
    dApply(boxM, ["Korob"], new THREE.Vector3());
    dApply(seamM, ["Korob_shov"], new THREE.Vector3());
  };
  placeBox(CEIL);
  let ceilNow = CEIL;
  let atlasJ = null, atlasOn = false, hqSash = null;
  const GN = 24, cvs = document.createElement("canvas");
  cvs.width = cvs.height = GN;
  const cx2 = cvs.getContext("2d");
  cx2.fillStyle = "#5f676b";
  cx2.fillRect(0, 0, GN, GN);
  const wtex = new THREE.CanvasTexture(cvs);
  wtex.colorSpace = THREE.SRGBColorSpace;
  wtex.minFilter = wtex.magFilter = THREE.LinearFilter;
  wtex.generateMipmaps = false;
  const matB = new THREE.MeshBasicMaterial({ map: wtex, color: 16777215, side: THREE.DoubleSide, toneMapped: false });
  const WB = { x0: 0, x1: 0, y0: 0, y1: 0 };
  let wallM = null;
  const buildWall = (ceil) => {
    const xs = L.map((l) => l[0]), ys = L.map((l) => l[1]), M = 2.5;
    const CEILP = ceil, FLOORP = -8.97;
    WB.x0 = Math.min(...xs) - M;
    WB.x1 = Math.max(...xs) + 0;
    WB.y0 = Math.max(Math.min(...ys) - M, (FLOORP - c.y) / v.y);
    WB.y1 = Math.min(Math.max(...ys) + M, (CEILP - c.y) / v.y);
    const xr = (y) => L[1][0] + (L[2][0] - L[1][0]) * (y - L[1][1]) / (L[2][1] - L[1][1]);
    WB.x1 = Math.max(xr(WB.y0), xr(WB.y1));
    const sh = new THREE.Shape([[WB.x0, WB.y0], [xr(WB.y0), WB.y0], [L[1][0], L[1][1]], [L[0][0], L[0][1]], [L[3][0], L[3][1]], [L[2][0], L[2][1]], [xr(WB.y1), WB.y1], [WB.x0, WB.y1]].map((q) => new THREE.Vector2(q[0], q[1])));
    const wg = new THREE.ShapeGeometry(sh), ps = wg.attributes.position, uv = new Float32Array(ps.count * 2);
    if (atlasJ) {
      const w = atlasJ.wall, A = atlasJ.size, ST = atlasJ.step;
      for (let i = 0; i < ps.count; i++) {
        const x = Math.min(w.x0 + w.w * ST, Math.max(w.x0, ps.getX(i))), y = Math.min(w.y1, Math.max(w.y1 - w.h * ST, ps.getY(i)));
        uv[i * 2] = (x - w.x0) / ST / A;
        uv[i * 2 + 1] = 1 - (w.y1 - y) / ST / A;
      }
    } else for (let i = 0; i < ps.count; i++) {
      uv[i * 2] = (ps.getX(i) - WB.x0) / (WB.x1 - WB.x0);
      uv[i * 2 + 1] = (ps.getY(i) - WB.y0) / (WB.y1 - WB.y0);
    }
    wg.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
    if (!atlasJ) {
      const AN = 64, ac = document.createElement("canvas");
      ac.width = ac.height = AN;
      const ag = ac.getContext("2d"), im = ag.createImageData(AN, AN), WX = WB.x1 - WB.x0, WY = WB.y1 - WB.y0;
      for (let j = 0; j < AN; j++) for (let i = 0; i < AN; i++) {
        const px = (i + 0.5) / AN * WX, py = (1 - (j + 0.5) / AN) * WY;
        const a = Math.max(0, Math.min(1, px / 1, (WX - px) / 0.1, py / 1));
        const o4 = (j * AN + i) * 4;
        im.data[o4] = im.data[o4 + 1] = im.data[o4 + 2] = a * 255;
        im.data[o4 + 3] = 255;
      }
      ag.putImageData(im, 0, 0);
      if (matB.alphaMap) matB.alphaMap.dispose();
      matB.alphaMap = new THREE.CanvasTexture(ac);
      matB.transparent = true;
      matB.needsUpdate = true;
    }
    if (!wallM) {
      wallM = new THREE.Mesh(wg, matB);
      wallM.position.z = -0.12;
      wallM.name = "vikno20_wall";
      root.add(wallM);
    } else {
      wallM.geometry.dispose();
      wallM.geometry = wg;
    }
    dApply(wallM, ["Pidkladka.001", "Pidkladka"], new THREE.Vector3(0, 0, -0.12));
  };
  buildWall(CEIL);
  const matC = new THREE.MeshBasicMaterial({ color: 6252395, side: THREE.DoubleSide, toneMapped: false });
  matC.userData.base = new THREE.Color(6252395);
  {
    const AN = 64, ac = document.createElement("canvas");
    ac.width = ac.height = AN;
    const ag = ac.getContext("2d"), im = ag.createImageData(AN, AN), WID = W + 0.9, LEN = 1.7;
    for (let j = 0; j < AN; j++) for (let i = 0; i < AN; i++) {
      const pu = (i + 0.5) / AN * WID, pv2 = (j + 0.5) / AN * LEN;
      const a = Math.max(0, Math.min(1, pu / 0.35, (WID - pu) / 0.35, pv2 / 0.35, (LEN - pv2) / 0.35));
      const o4 = (j * AN + i) * 4;
      im.data[o4] = im.data[o4 + 1] = im.data[o4 + 2] = a * 255;
      im.data[o4 + 3] = 255;
    }
    ag.putImageData(im, 0, 0);
    matC.alphaMap = new THREE.CanvasTexture(ac);
    matC.transparent = true;
    matC.depthWrite = false;
  }
  let ceilM = null;
  const placeCeil = (ceil) => {
    const nh = new THREE.Vector3(n.x, 0, n.z).normalize(), uh = new THREE.Vector3(u.x, 0, u.z).normalize();
    const o = c.clone().addScaledVector(v, (ceil - c.y) / v.y), len = 1.7, wid = W + 0.9;
    const g = new THREE.PlaneGeometry(wid, len);
    g.rotateX(Math.PI / 2);
    if (atlasJ) {
      const C = atlasJ.ceil, A = atlasJ.size, ST = atlasJ.step, ps = g.attributes.position, uv = new Float32Array(ps.count * 2);
      for (let i = 0; i < ps.count; i++) {
        const col = C.px0 + (ps.getX(i) + C.wid / 2) / ST, row = (C.len - (ps.getZ(i) + len / 2)) / ST;
        uv[i * 2] = col / A;
        uv[i * 2 + 1] = 1 - row / A;
      }
      g.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
    }
    if (!ceilM) {
      ceilM = new THREE.Mesh(g, matC);
      ceilM.name = "vikno20_ceil";
      ceilM.renderOrder = -1;
      ceilM.frustumCulled = false;
      scene.add(ceilM);
    } else {
      ceilM.geometry.dispose();
      ceilM.geometry = g;
    }
    ceilM.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(uh, new THREE.Vector3(0, 1, 0), nh));
    ceilM.position.copy(o).addScaledVector(nh, 0.75);
    ceilM.position.y = ceil;
    ceilM.updateMatrixWorld(true);
  };
  placeCeil(CEIL);
  (async () => {
    try {
      const jr = await fetch("./ny/vikno_wall_atlas.json?v=40", { cache: "no-store" });
      if (!jr.ok) return;
      const J2 = await jr.json();
      const tex = await new THREE.TextureLoader().loadAsync("./ny/vikno_wall_atlas.png?v=40");
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.minFilter = THREE.LinearFilter;
      tex.generateMipmaps = false;
      atlasJ = J2;
      atlasOn = true;
      window.__v20atlasTex = tex;
      const A = J2.size, ST = J2.step, w = J2.wall;
      matB.map = tex;
      matB.alphaMap = null;
      matB.transparent = true;
      matB.needsUpdate = true;
      matC.map = tex;
      matC.alphaMap = null;
      matC.userData.base.set(16777215);
      matC.needsUpdate = true;
      matP.map = tex;
      matP.color.set(13684944);
      matP.needsUpdate = true;
      matA.map = tex;
      matA.needsUpdate = true;
      root.traverse((m) => {
        if (!m.isMesh || !/^Ukos_/.test(m.name)) return;
        const ps = m.geometry.attributes.position, uv = new Float32Array(ps.count * 2);
        for (let i = 0; i < ps.count; i++) {
          const x = Math.min(w.x0 + w.w * ST, Math.max(w.x0, ps.getX(i) + m.position.x)), y = Math.min(w.y1, Math.max(w.y1 - w.h * ST, ps.getY(i) + m.position.y));
          uv[i * 2] = (x - w.x0) / ST / A;
          uv[i * 2 + 1] = 1 - (w.y1 - y) / ST / A;
        }
        m.geometry.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
      });
      buildWall(ceilNow);
      placeCeil(ceilNow);
      console.log("vikno20: атлас стіни застосовано", J2.wall.w + "x" + J2.wall.h);
    } catch (e) {
      console.warn("vikno20: атлас стіни не застосовано", e);
    }
  })();
  const bakeShade = (o) => {
    const g = o.geometry, ps = g && g.attributes.position, ns = g && g.attributes.normal;
    if (!ps || !ns || o.userData.baked) return;
    o.userData.baked = true;
    o.updateWorldMatrix(true, false);
    const mw = o.matrixWorld, P2 = new THREE.Vector3(), Nn = new THREE.Vector3(), cnt = ps.count, col = new Float32Array(cnt * 3), old = g.attributes.color, key = /* @__PURE__ */ new Map(), nw = [], pw = [];
    for (let i = 0; i < cnt; i++) {
      P2.fromBufferAttribute(ps, i).applyMatrix4(mw);
      Nn.fromBufferAttribute(ns, i).transformDirection(mw);
      pw.push(P2.clone());
      nw.push(Nn.clone());
      const k = Math.round(P2.x * 400) + "," + Math.round(P2.y * 400) + "," + Math.round(P2.z * 400);
      (key.get(k) || key.set(k, []).get(k)).push(i);
    }
    const crease = new Uint8Array(cnt);
    for (const arr of key.values()) {
      if (arr.length < 2) continue;
      let minD = 1;
      for (let a = 0; a < arr.length; a++) for (let b = a + 1; b < arr.length; b++) minD = Math.min(minD, nw[arr[a]].dot(nw[arr[b]]));
      if (minD < 0.5) for (const i of arr) crease[i] = 1;
    }
    for (let i = 0; i < cnt; i++) {
      const N2 = nw[i], dv = N2.dot(v), du = N2.dot(u), depth = pw[i].clone().sub(c).dot(n);
      let f = 1 - 0.42 * Math.max(-dv, 0) - 0.1 * Math.max(-du, 0) - 0.06 * Math.max(du, 0);
      f *= 1 - 0.14 * Math.min(1, Math.max(0, (depth + 0.4) / 1.2));
      if (crease[i]) f *= 0.86;
      const m = old ? old.getX(i) : 1, m2 = old ? old.getY(i) : 1, m3 = old ? old.getZ(i) : 1;
      col[i * 3] = f * m;
      col[i * 3 + 1] = f * m2;
      col[i * 3 + 2] = f * m3;
    }
    g.setAttribute("color", new THREE.BufferAttribute(col, 3));
    const ms = Array.isArray(o.material) ? o.material : [o.material];
    ms.forEach((m) => {
      if (m) {
        m.vertexColors = true;
        m.needsUpdate = true;
      }
    });
  };
  const glbMats = [], auxTone = [];
  const tonesP = fetch("./ny/vikno_aux_tones.json?v=49").then((r) => r.ok ? r.json() : null).catch(() => null);
  const matA = new THREE.MeshBasicMaterial({ color: 16777215, side: THREE.DoubleSide, toneMapped: false });
  const sceneP = (async () => {
    try {
      if (!window.__viknoGlb) return false;
      const hr = await fetch("./ny/vikno_scene.glb", { method: "HEAD", cache: "no-store" });
      if (!hr.ok) return false;
      const { GLTFLoader } = await import("three/addons/loaders/GLTFLoader.js");
      const gl = await new GLTFLoader().loadAsync("./ny/vikno_scene.glb?v=45");
      const S = gl.scene;
      S.name = "vikno_scene";
      root.traverse((o) => {
        if (o.isMesh && o.name !== "vikno20_sky" && o.name !== "vikno20_fx" && o.name !== "vikno20_sillshadow") o.visible = false;
      });
      if (ceilM) ceilM.visible = false;
      S.traverse((o) => {
        if (!o.isMesh) return;
        const mm = Array.isArray(o.material) ? o.material : [o.material];
        mm.forEach((m, i) => {
          if (!m) return;
          m.alphaHash = false;
          m.alphaTest = 0;
          m.dithering = false;
          m.side = THREE.DoubleSide;
          if (/^Sklo/.test(o.name) || m.name && /Sklo/i.test(m.name)) {
            const g = new THREE.MeshBasicMaterial({ color: 13624562, transparent: true, opacity: 0.15, depthWrite: false, side: THREE.DoubleSide, toneMapped: false });
            if (Array.isArray(o.material)) o.material[i] = g;
            else o.material = g;
            o.renderOrder = 5;
          } else {
            m.transparent = false;
            m.depthWrite = true;
            if (m.emissive) glbMats.push(m);
            o.renderOrder = -1;
          }
        });
      });
      scene.add(S);
      S.updateMatrixWorld(true);
      const V3n = S.getObjectByName("Vikno3D"), sh = S.getObjectByName("Sharnir_stulky");
      if (sh && V3n) {
        const vq = V3n.getWorldQuaternion(new THREE.Quaternion()), pq = (sh.parent || S).getWorldQuaternion(new THREE.Quaternion());
        sh.userData.axisL = new THREE.Vector3(0, 1, 0).applyQuaternion(vq).applyQuaternion(pq.clone().invert()).normalize();
        sh.userData.rest = sh.quaternion.clone();
        hqSash = sh;
      }
      console.log("vikno20: vikno_scene.glb показано замість процедурних боксів, шарнір", !!sh);
      return true;
    } catch (e) {
      console.warn("vikno20: vikno_scene.glb не застосовано", e);
      return false;
    }
  })();
  (async () => {
    try {
      const hr = await fetch("./ny/vikno_aux.glb", { method: "HEAD", cache: "no-store" });
      if (!hr.ok) return;
      const { GLTFLoader } = await import("three/addons/loaders/GLTFLoader.js");
      const gl = await new GLTFLoader().loadAsync("./ny/vikno_aux.glb?v=46");
      const S = gl.scene;
      S.name = "vikno_aux";
      for (let t = 0; t < 40 && !atlasJ; t++) await new Promise((res) => setTimeout(res, 250));
      root.traverse((o) => {
        if (o.isMesh && (/^Ukos_|^Guba_|^Pidvikonnia/.test(o.name) || o === boxM || o === seamM || o === wallM)) o.visible = false;
      });
      const nh = new THREE.Vector3(n.x, 0, n.z).normalize(), uh = new THREE.Vector3(u.x, 0, u.z).normalize(), tv = new THREE.Vector3();
      S.updateMatrixWorld(true);
      const T2 = await tonesP;
      const TL = T2 && T2.tone_left || [0.22, 0.27, 0.28], TR = T2 && T2.tone_right || [0.33, 0.29, 0.25], LK = T2 && T2.luma_korob && T2.luma_korob[0] || 0.33, LS = T2 && T2.luma_sill && T2.luma_sill[0] || 0.29;
      const FRAME = /^(Rama_|Imposts|Stulka_|Sklo_)/;
      const SHOW = qs.get("v20guba") === "1" ? /^(Plane|Pidkladka|Korob|Ukos_|Pidvikonnia|Guba_)/ : /^(Plane|Pidkladka|Korob|Ukos_|Pidvikonnia)/;
      const showLatky = qs.get("v20latky") === "1";
      if (ceilM) ceilM.visible = showLatky;
      const noise = (() => {
        const N = 128, cv = document.createElement("canvas");
        cv.width = cv.height = N;
        const g2 = cv.getContext("2d"), im = g2.createImageData(N, N);
        for (let i = 0; i < N * N; i++) {
          const k = 235 + Math.random() * 20;
          im.data[i * 4] = im.data[i * 4 + 1] = im.data[i * 4 + 2] = k;
          im.data[i * 4 + 3] = 255;
        }
        g2.putImageData(im, 0, 0);
        const t = new THREE.CanvasTexture(cv);
        t.wrapS = t.wrapT = THREE.RepeatWrapping;
        t.colorSpace = THREE.SRGBColorSpace;
        t.magFilter = THREE.LinearFilter;
        return t;
      })();
      const toneMat = (rgb) => {
        const m = new THREE.MeshBasicMaterial({ color: 16777215, map: noise, side: THREE.DoubleSide, toneMapped: false });
        auxTone.push({ m, c: rgb });
        return m;
      };
      const mTL = toneMat(TL), mTR = toneMat(TR);
      const whiteMat = (lum) => {
        const L2 = 0.94, m = new THREE.MeshStandardMaterial({ roughness: 0.9, metalness: 0, side: THREE.DoubleSide, emissive: 0 });
        m.color.setRGB(L2 * 1, L2 * 1, L2 * 0.98, THREE.SRGBColorSpace);
        m.userData.wm = true;
        glbMats.push(m);
        return m;
      };
      const mKor = whiteMat(LK), mSill = whiteMat(LS);
      const stripPaint = (o, m) => {
        const go = () => {
          const V = window.__vikno3d;
          let st = null;
          if (V && V.root) V.root.traverse((q) => {
            const im = q.isMesh && q.material && q.material.map && q.material.map.image;
            if (im && q.geometry.type === "PlaneGeometry" && /strip_R/.test(im.src || "")) st = q;
          });
          if (!st) {
            go.n = (go.n || 0) + 1;
            if (go.n < 100) setTimeout(go, 300);
            return;
          }
          st.updateMatrixWorld(true);
          const W2 = st.geometry.parameters.width, H2 = st.geometry.parameters.height, cy = new THREE.Vector3().setFromMatrixPosition(st.matrixWorld).y, ps = o.geometry.attributes.position, uv2 = new Float32Array(ps.count * 2);
          const wd = new THREE.Vector3(2.65, 0, 8.91).normalize(), edgeS = new THREE.Vector3(28.06, 0, 5.37).dot(wd) + 0.2;
          for (let i = 0; i < ps.count; i++) {
            const p = tv.fromBufferAttribute(ps, i).applyMatrix4(o.matrixWorld);
            uv2[i * 2] = (p.dot(wd) - edgeS - 0.16) / W2;
            uv2[i * 2 + 1] = (p.y - cy) / H2 + 0.5;
          }
          o.geometry.setAttribute("uv2", new THREE.BufferAttribute(uv2, 2));
          const t2 = st.material.map.clone();
          t2.channel = 2;
          t2.needsUpdate = true;
          m.map = t2;
          {
            const cv = document.createElement("canvas");
            cv.width = 64;
            cv.height = 2;
            const g2 = cv.getContext("2d");
            g2.fillStyle = "#fff";
            g2.fillRect(0, 0, 63, 2);
            const ta = new THREE.CanvasTexture(cv);
            ta.channel = 2;
            ta.minFilter = ta.magFilter = THREE.LinearFilter;
            m.alphaMap = ta;
          }
          m.needsUpdate = true;
          const e = auxTone.find((q) => q.m === m);
          if (e) e.c = [1, 1, 1];
          console.log("vikno20: плейт — картинка смуги strip_R");
        };
        go();
      };
      const plateExt = (g, o) => {
        const E = +(qs.get("v20ext") || 0), FW = qs.has("v20fwd") ? +qs.get("v20fwd") : 0.28;
        o.updateWorldMatrix(true, false);
        const ps = g.attributes.position, wd = new THREE.Vector3(2.65, 0, 8.91).normalize(), inv = o.matrixWorld.clone().invert(), P2 = new THREE.Vector3();
        let mn = 1e9;
        if (FW) {
          const nn = new THREE.Vector3(0.96, 0, -0.28).normalize();
          for (let i = 0; i < ps.count; i++) {
            P2.fromBufferAttribute(ps, i).applyMatrix4(o.matrixWorld).addScaledVector(nn, -FW).applyMatrix4(inv);
            ps.setXYZ(i, P2.x, P2.y, P2.z);
          }
          ps.needsUpdate = true;
        }
        if (!(E > 0)) {
          g.computeBoundingBox();
          g.computeBoundingSphere();
          return;
        }
        for (let i = 0; i < ps.count; i++) {
          P2.fromBufferAttribute(ps, i).applyMatrix4(o.matrixWorld);
          mn = Math.min(mn, P2.dot(wd));
        }
        for (let i = 0; i < ps.count; i++) {
          P2.fromBufferAttribute(ps, i).applyMatrix4(o.matrixWorld);
          if (P2.dot(wd) < mn + 0.02) {
            P2.addScaledVector(wd, -E).applyMatrix4(inv);
            ps.setXYZ(i, P2.x, P2.y, P2.z);
          }
        }
        ps.needsUpdate = true;
        g.computeBoundingBox();
        g.computeBoundingSphere();
      };
      const plateMat = (g, o) => {
        plateExt(g, o);
        const ps = g.attributes.position, loc = [], mn = [1e9, 1e9], mx = [-1e9, -1e9];
        for (let i = 0; i < ps.count; i++) {
          tv.fromBufferAttribute(ps, i).applyMatrix4(o.matrixWorld);
          const d = tv.clone().sub(c), p = [d.dot(u), d.dot(v)];
          loc.push(p);
          for (let k = 0; k < 2; k++) {
            mn[k] = Math.min(mn[k], p[k]);
            mx[k] = Math.max(mx[k], p[k]);
          }
        }
        const sz = [Math.max(1e-3, mx[0] - mn[0]), Math.max(1e-3, mx[1] - mn[1])], uv1 = new Float32Array(ps.count * 2);
        loc.forEach((p, i) => {
          uv1[i * 2] = (p[0] - mn[0]) / sz[0];
          uv1[i * 2 + 1] = (p[1] - mn[1]) / sz[1];
        });
        g.setAttribute("uv1", new THREE.BufferAttribute(uv1, 2));
        const AN = 256, cv = document.createElement("canvas");
        cv.width = cv.height = AN;
        const cg = cv.getContext("2d"), im = cg.createImageData(AN, AN), F = 0.03;
        for (let jj = 0; jj < AN; jj++) for (let ii = 0; ii < AN; ii++) {
          const s = (ii + 0.5) / AN * sz[0], t = (jj + 0.5) / AN * sz[1];
          const a2 = Math.max(0, Math.min(1, s / F, (sz[0] - s) / F, t / F, (sz[1] - t) / F)), o4 = (jj * AN + ii) * 4;
          im.data[o4] = im.data[o4 + 1] = im.data[o4 + 2] = a2 * 255;
          im.data[o4 + 3] = 255;
        }
        cg.putImageData(im, 0, 0);
        const at = new THREE.CanvasTexture(cv);
        at.channel = 1;
        at.minFilter = at.magFilter = THREE.LinearFilter;
        const m = toneMat(TL);
        m.alphaMap = at;
        if (qs.get("v20strip") !== "0") stripPaint(o, m);
        m.alphaTest = 0.35;
        m.transparent = false;
        m.depthWrite = true;
        return m;
      };
      const atlasPaint = (o) => {
        const ps = o.geometry.attributes.position, lp2 = [], uv2 = new Float32Array(ps.count * 2);
        for (let i = 0; i < ps.count; i++) {
          const p = tv.fromBufferAttribute(ps, i).applyMatrix4(o.matrixWorld);
          root.worldToLocal(p);
          lp2.push([p.x, p.y]);
        }
        const at = new THREE.BufferAttribute(uv2, 2);
        o.geometry.setAttribute("uv2", at);
        const m = o.material;
        const ap = () => {
          const J2 = atlasJ, T3 = window.__v20atlasTex;
          if (!J2 || !T3) {
            setTimeout(ap, 300);
            return;
          }
          const A = J2.size, ST = J2.step, w = J2.wall;
          lp2.forEach((p, i) => {
            const x = Math.min(w.x0 + w.w * ST, Math.max(w.x0, p[0])), y = Math.min(w.y1, Math.max(w.y1 - w.h * ST, p[1]));
            uv2[i * 2] = (x - w.x0) / ST / A;
            uv2[i * 2 + 1] = 1 - (w.y1 - y) / ST / A;
          });
          at.needsUpdate = true;
          if (!m.userData.svitlo) {
            m.userData.svitlo = 1;
            const t2 = T3.clone();
            t2.channel = 2;
            t2.needsUpdate = true;
            m.map = t2;
            m.needsUpdate = true;
            const e = auxTone.find((q) => q.m === m);
            if (e) e.c = [0.82, 0.82, 0.82];
          }
        };
        ap();
      };
      S.traverse((o) => {
        if (!o.isMesh) return;
        const nm = o.name.replace(/\.\d+$/, ""), g = o.geometry, ps = g.attributes.position;
        if (FRAME.test(nm) || !SHOW.test(nm)) {
          o.visible = false;
          return;
        }
        const uv = new Float32Array(ps.count * 2);
        for (let i = 0; i < ps.count; i++) {
          tv.fromBufferAttribute(ps, i).applyMatrix4(o.matrixWorld);
          const d = tv.clone().sub(c);
          uv[i * 2] = d.dot(u) * 0.25;
          uv[i * 2 + 1] = d.dot(v) * 0.25;
        }
        g.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
        o.material = /^Korob/.test(nm) ? mKor : /^(Pidvikonnia|Ukos_|Guba_)/.test(nm) ? mSill : nm === "Plane" ? plateMat(g, o) : /^Ukos_pravyi|^Guba_/.test(nm) ? mTR : mTL;
        o.renderOrder = -1;
        if (o.material === mKor || o.material === mSill) bakeShade(o);
        if (/^Pidkladka/.test(nm) && qs.get("v20svitlo") !== "0") atlasPaint(o);
      });
      scene.add(S);
      console.log("vikno20: vikno_aux.glb показано замість процедурних допоміжних частин");
    } catch (e) {
      console.warn("vikno20: vikno_aux.glb не застосовано", e);
    }
  })();
  (async () => {
    try {
      if (await sceneP) return;
      const hr = await fetch("./ny/vikno_hq.glb", { method: "HEAD", cache: "no-store" });
      if (!hr.ok) return;
      const { GLTFLoader } = await import("three/addons/loaders/GLTFLoader.js");
      const gl = await new GLTFLoader().loadAsync("./ny/vikno_hq.glb?v=40");
      const hq = gl.scene;
      hq.name = "vikno_hq";
      const old = /^(Rama_|Imposts|Stulka_|Sklo_|Pidvikonnia)/;
      const kill = [];
      root.traverse((o) => {
        if (o.isMesh && o.material !== matGl && (old.test(o.name) || o.material === matK)) kill.push(o);
      });
      kill.forEach((o) => {
        o.visible = false;
      });
      const sash = [];
      hq.traverse((o) => {
        if (o.name === "Sharnir_stulky") sash.push(o);
      });
      hqSash = sash[0] || null;
      if (hqSash) hqSash.rotation.y = leaf.rotation.y;
      const P2 = window.__vikno3dSec && window.__vikno3dSec.parts || {};
      for (const nm in P2) {
        const o = hq.getObjectByName(nm) || leaf.getObjectByName(nm);
        if (!o) continue;
        const D = P2[nm];
        o.position.add(new THREE.Vector3().fromArray(D.loc || [0, 0, 0]));
        if (D.scale) o.scale.fromArray(D.scale);
        if (D.quat) o.quaternion.fromArray(D.quat);
      }
      hq.traverse((o) => {
        if (o.isMesh && /^Sklo/.test(o.name)) {
          const mm = Array.isArray(o.material) ? o.material : [o.material];
          mm.forEach((m) => {
            m.side = THREE.DoubleSide;
            m.transparent = true;
            m.depthWrite = false;
            m.opacity = Math.min(m.opacity, 0.025);
          });
          o.renderOrder = 5;
        }
      });
      {
        const T2 = await tonesP, lf = T2 && T2.luma_frame && T2.luma_frame[0] || 0.28, Lal = 0.94;
        hq.traverse((o) => {
          if (!o.isMesh || /^Sklo/.test(o.name)) return;
          const seal = /^Ushchilnuvach/.test(o.name), mm = Array.isArray(o.material) ? o.material : [o.material];
          mm.forEach((m) => {
            if (!m || !m.color) return;
            if (/^(Vidliv|Drenazh)/.test(o.name)) return;
            const L2 = seal ? Lal * 0.8 : Lal;
            m.color.setRGB(L2, L2, L2 * 0.98, THREE.SRGBColorSpace);
            m.metalness = 0;
            m.roughness = 0.8;
            m.map = null;
            m.needsUpdate = true;
            if (m.emissive) {
              m.userData.wm = !seal;
              glbMats.push(m);
            }
          });
        });
      }
      hq.traverse((o) => {
        if (o.isMesh && !(o.material && o.material.transparent)) {
          o.renderOrder = -1;
        }
      });
      root.add(hq);
      root.updateMatrixWorld(true);
      hq.traverse((o) => {
        if (o.isMesh && !/^Sklo/.test(o.name) && !/^(Vidliv|Drenazh)/.test(o.name)) bakeShade(o);
      });
      console.log("vikno20: vikno_hq.glb замінює бокс-вікно, вузлів стулки", sash.length);
    } catch (e) {
      console.warn("vikno20: vikno_hq.glb не застосовано", e);
    }
  })();
  const PCV = new THREE.Vector3(25.5, 22, 0.765), PHR = 120, phiLen = 157.5 * Math.PI / 180, th0 = (90 - 70) * Math.PI / 180, thLen = (70 + 45) * Math.PI / 180;
  const PN = initPano({ THREE, qs, renderer: ctx.renderer, onReady: () => {
    skyMat.uniforms.uHasD.value = PN.d.ok ? 1 : 0;
  } });
  const skyMat = new THREE.ShaderMaterial({
    uniforms: { map: { value: PN.n.tex }, mapD: { value: PN.d.tex }, uHasD: { value: 0 }, uExpN: { value: +(qs.get("v20exp") || 0.12) }, uNight: { value: 0 }, uDeep: { value: 0 }, mapK: { value: PN.d.tex }, uKr: { value: 0 }, mapK2: { value: PN.d.tex }, uKrMix: { value: 1 }, uKrSec: { value: new THREE.Vector4(-180, 180, -90, 90) }, uKrYaw: { value: 0 }, uT: { value: 0 }, uPC: { value: PCV }, uFl: { value: new THREE.Vector3(+(qs.get("v20g") || -30), +(qs.get("v20g") || -30) + 10.4, +(qs.get("v20r") || 62)) }, uAz: { value: +(qs.get("v20az") || -0.48) } },
    vertexShader: "varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }",
    fragmentShader: `uniform sampler2D map, mapD, mapK, mapK2; uniform float uKrMix, uKr, uKrYaw; uniform vec4 uKrSec; uniform float uNight, uDeep, uT, uAz, uHasD, uExpN; uniform vec3 uPC, uFl; varying vec3 vW;
      float h21(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      /* vikno_sklo 21.12: м'яка розфокусація зовнішнього світу (крізь скло й сніг): mip-зсув + 4 відводи, без втрат fps */
      vec3 sB(sampler2D t, vec2 uv){ vec2 e = vec2(0.0008, 0.0013); return (texture2D(t, uv, 1.2).rgb * 2.0 + texture2D(t, uv + vec2(e.x, 0.0), 1.2).rgb + texture2D(t, uv - vec2(e.x, 0.0), 1.2).rgb + texture2D(t, uv + vec2(0.0, e.y), 1.2).rgb + texture2D(t, uv - vec2(0.0, e.y), 1.2).rgb) / 6.0; }
      void main(){ vec3 d = normalize(vW - cameraPosition); float h = clamp(d.y, -0.3, 1.0);
        vec3 hor = vec3(0.13, 0.12, 0.22), mid = vec3(0.03, 0.06, 0.17), top = vec3(0.01, 0.02, 0.07);
        vec3 c = mix(hor, mid, smoothstep(-0.05, 0.28, h)); c = mix(c, top, smoothstep(0.25, 1.0, h)); c *= mix(1.0, 0.45, uNight);
        vec2 g = floor(vec2(atan(d.z, d.x) * 380.0, d.y * 380.0)); float st = step(0.9965, h21(g)); c += st * (0.35 + 0.5 * uNight) * (1.0 - uDeep) * smoothstep(0.12, 0.45, h) * (0.6 + 0.4 * sin(uT * 2.0 + h21(g + 3.0) * 30.0));
        vec3 cd = mix(vec3(0.90, 0.92, 0.94), vec3(0.68, 0.75, 0.86), smoothstep(-0.05, 0.9, h)); c = mix(cd, c, smoothstep(0.0, 1.0, uNight));
        /* панорама (equirect 4096x2048): промінь перетинає сферу R=60 навколо uPC, звідти напрям -> lon/lat */
        vec3 q; { /* другий поверх: око ~5 м над снігом. Фото знято з 1.7 м: низ лягає на площину землі yG, будинки й ялинка — на вертикальний циліндр радіуса uFl.z навколо вікна; 1 м ~ 6.1 од. */
          vec2 o2 = cameraPosition.xz - uPC.xz; float A = max(dot(d.xz, d.xz), 1e-6), B = dot(o2, d.xz), C = dot(o2, o2) - uFl.z * uFl.z; float tc = (-B + sqrt(max(B * B - A * C, 0.0))) / A;
          float tg = d.y < -1e-4 ? (uFl.x - cameraPosition.y) / d.y : 1e9; vec3 P = cameraPosition + d * min(tc, tg); q = normalize(P - vec3(uPC.x, uFl.y, uPC.z)); }
        vec2 puv = vec2(fract(uAz + atan(q.z, q.x) / 6.2831853), 0.5 + asin(clamp(q.y, -1.0, 1.0)) / 3.14159265);
        vec3 p0 = sB(map, puv); float lum0 = dot(p0, vec3(0.3, 0.55, 0.15));
        /* ДЕНЬ: mapD як є (без балансу насиченості), плече яскравості; нема mapD — стара логіка з балансом снігу */
        vec3 pdS = p0; float lumD = lum0;
        if (uHasD > 0.5) { pdS = sB(mapD, puv); lumD = dot(pdS, vec3(0.3, 0.55, 0.15)); }
        else { float sat0 = (max(p0.r, max(p0.g, p0.b)) - min(p0.r, min(p0.g, p0.b))) / max(max(p0.r, max(p0.g, p0.b)), 0.02); float wN = 1.0 - smoothstep(0.25, 0.45, sat0); pdS = p0 * mix(vec3(1.0), vec3(0.93, 1.0, 1.13) + vec3(0.0, 0.0, 0.05 * (1.0 - lum0)), wN); }
        vec3 pd = pdS; pd = mix(pd, vec3(0.70) + 0.16 * (1.0 - exp(-(pd - 0.70) / 0.16)), step(vec3(0.70), pd));
        /* НІЧ/ВЕЧІР: те саме нічне фото, експозиція вниз у лінійному просторі (вечір ×1.6 світліше), контраст, теплі вогні лишаються, бірюзовий екран приглушено, без синьої заливки й імли */
        vec3 pn = pow(max(p0, vec3(0.0)), vec3(2.2)) * uExpN * mix(1.6, 1.0, uDeep); pn = pow(pn, vec3(1.0 / 2.2)); pn = clamp((pn - 0.16) * 1.15 + 0.16, 0.0, 1.0);
        pn *= 1.0 - 0.55 * smoothstep(0.06, 0.18, min(p0.g, p0.b) - p0.r);
        float warmL = smoothstep(0.35, 0.6, (p0.r - p0.b) / max(lum0, 0.06)) * smoothstep(0.84, 0.96, lum0); pn = mix(pn, p0 * 0.93, warmL * 0.9);
        vec3 p = mix(pd, pn, uNight);
        float skyMd = uHasD > 0.5 ? 0.0 : smoothstep(0.0, 0.1, q.y) * (1.0 - smoothstep(0.03, 0.2, lum0));
        float skyMn = smoothstep(0.0, 0.1, q.y) * (1.0 - smoothstep(0.03, 0.2, lum0)) * (1.0 - uDeep);
        float skyM = mix(skyMd, skyMn, uNight);
        c = mix(p, c, skyM);
        if (uKr > 0.0) { float mid = 0.5 * (uKrSec.x + uKrSec.y), az = mod(degrees(atan(q.z, q.x)) + uKrYaw - mid + 180.0, 360.0) - 180.0 + mid, el = degrees(asin(clamp(q.y, -1.0, 1.0)));
          vec2 kuv = clamp(vec2((az - uKrSec.x) / (uKrSec.y - uKrSec.x), (el - uKrSec.z) / (uKrSec.w - uKrSec.z)), 0.0, 1.0); vec3 k = sB(mapK, kuv); if (uKrMix < 1.0) k = mix(sB(mapK2, kuv), k, uKrMix); k = mix(k, vec3(0.70) + 0.16 * (1.0 - exp(-(k - 0.70) / 0.16)), step(vec3(0.70), k)); c = mix(c, k, uKr); } /* krai: краєвид має свій час доби, не темнимо */
        float nKr = uNight * (1.0 - uKr); c = mix(c, vec3(0.8, 0.85, 0.9) * (1.0 - nKr * 0.6), 0.07 * exp(-abs(q.y) * 12.0) * (1.0 - nKr * uDeep)); c = mix(c, vec3(dot(c, vec3(0.3, 0.55, 0.15))) * 0.94 + 0.04, 0.12); /* трохи нижчий контраст і насиченість: далеко, крізь скло */ /* серпанок лише біля горизонту, вночі без нього */
        gl_FragColor = vec4(c, 1.0); }`,
    side: THREE.DoubleSide,
    toneMapped: false,
    depthTest: true,
    depthWrite: true
  });
  {
    const xs = L.map((l) => l[0]), ys = L.map((l) => l[1]), M = 1.2;
    const x0 = Math.min(...xs) - M, x1 = Math.max(...xs) + M, y0 = Math.min(...ys) - M, y1 = Math.max(...ys) + M;
    const sm = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, y1 - y0), skyMat);
    sm.position.set((x0 + x1) / 2, (y0 + y1) / 2, -1.2);
    sm.frustumCulled = false;
    sm.name = "vikno20_sky";
    root.add(sm);
    {
      const FW = qs.get("fw") === "1", W_ = x1 - x0, H_ = y1 - y0, NBM = 5, ROAD = +(qs.get("v20road") || 0.3), TRAM_DUR = 7.5, nowS = () => performance.now() / 1e3;
      const fxU = { uT: { value: 0 }, uNight: { value: 0 }, uK: { value: 0.4 }, uTram: { value: -1 }, uRoad: { value: y0 + ROAD * H_ }, uX: { value: new THREE.Vector2(x0, x1) }, uNB: { value: 0 }, uB: { value: Array.from({ length: NBM }, () => new THREE.Vector4(0, 0, -99, 2)) }, uBc: { value: Array.from({ length: NBM }, () => new THREE.Vector3(1, 1, 1)) } };
      const fxMat = new THREE.ShaderMaterial({
        uniforms: fxU,
        transparent: true,
        depthWrite: false,
        depthTest: true,
        side: THREE.DoubleSide,
        toneMapped: false,
        blending: THREE.CustomBlending,
        blendEquation: THREE.AddEquation,
        blendSrc: THREE.OneFactor,
        blendDst: THREE.OneMinusSrcAlphaFactor,
        blendSrcAlpha: THREE.OneFactor,
        blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
        vertexShader: "varying vec2 vP; void main(){ vP = (modelMatrix * vec4(position, 1.0)).xy; gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position, 1.0); }",
        fragmentShader: `uniform float uT, uNight, uK, uTram, uRoad; uniform vec2 uX; uniform int uNB; uniform vec4 uB[${NBM}]; uniform vec3 uBc[${NBM}]; varying vec2 vP;
          float h1(float n){ return fract(sin(n * 127.1) * 43758.5453); }
          void main(){ vec3 glow = vec3(0.0);
            for (int i = 0; i < ${NBM}; i++){ if (i >= uNB) break; vec4 b = uB[i]; float a = uT - b.z; if (a < 0.0 || a > 3.4) continue; vec2 c = b.xy; float R = b.w; float fi = float(i);
              glow += uBc[i] * exp(-a * 7.0) * 0.5 / (1.0 + dot(vP - c, vP - c) * 0.9);
              float fade = exp(-a * 1.05) * smoothstep(0.0, 0.1, a);
              for (int k = 0; k < 40; k++){ float fk = float(k); float ang = 6.2831853 * (fk + h1(fk + fi * 7.0)) / 40.0; float sp = 0.55 + 0.45 * h1(fk * 3.1 + fi); float r = R * sp * (1.0 - exp(-a * 2.4));
                vec2 pos = c + vec2(cos(ang), sin(ang)) * r + vec2(0.0, -0.18 * a * a * R); float d2 = dot(vP - pos, vP - pos); vec3 col = mix(uBc[i], vec3(1.0, 0.95, 0.8), h1(fk + 11.0) * 0.5);
                glow += col * fade * 0.014 / (d2 + 0.007) * (0.65 + 0.35 * sin(uT * 28.0 + fk * 5.0)); } }
            glow *= uK; vec3 tc = vec3(0.0); float ta = 0.0;
            if (uTram >= 0.0){ float len = 2.3, hh = 0.66; float cx = mix(uX.x - len, uX.y + len, uTram); vec2 q = vP - vec2(cx, uRoad + hh * 0.5);
              vec2 dq = abs(q) - vec2(len * 0.5 - 0.1, hh * 0.5 - 0.1); float sd = length(max(dq, 0.0)) - 0.1 + min(max(dq.x, dq.y), 0.0); float body = 1.0 - smoothstep(0.0, 0.025, sd);
              vec3 bc = mix(vec3(0.34, 0.18, 0.17), vec3(0.035, 0.04, 0.055), uNight); float wx = fract((q.x + len * 0.5) / 0.36); float inW = step(0.14, wx) * step(wx, 0.86) * step(abs(q.y - 0.07), 0.11) * step(abs(q.x), len * 0.5 - 0.2);
              vec3 wc = mix(vec3(0.55, 0.62, 0.72), vec3(1.0, 0.8, 0.48), uNight); bc = mix(bc, wc * mix(0.7, 1.0, uNight), inW); ta = body * 0.95; tc = bc * ta;
              float hd = length(q - vec2(len * 0.5 + 0.05, -0.12)); tc += vec3(1.0, 0.9, 0.62) * uNight * 0.7 * exp(-hd * hd * 12.0); float rl = length(q - vec2(-len * 0.5, -0.12)); tc += vec3(1.0, 0.15, 0.1) * uNight * 0.35 * exp(-rl * rl * 40.0); }
            gl_FragColor = vec4(glow + tc, ta); }`
      });
      const fx = new THREE.Mesh(new THREE.PlaneGeometry(W_, H_), fxMat);
      fx.position.set((x0 + x1) / 2, (y0 + y1) / 2, -1.1);
      fx.frustumCulled = false;
      fx.name = "vikno20_fx";
      fx.renderOrder = -1;
      root.add(fx);
      const bursts = [];
      let lastFire = -999, tramT0 = -1, nextFire = nowS() + 50 + Math.random() * 40, nextTram = nowS() + 40 + Math.random() * 60, boomCol = new THREE.Color(1, 1, 1), emK = 0, emIdle = true;
      const fire = (mod) => {
        const t = nowS();
        if (!mod && t - lastFire < 45) return false;
        lastFire = t;
        bursts.length = 0;
        const hue0 = Math.random();
        for (let i = 0; i < NBM; i++) {
          const cc = new THREE.Color().setHSL((hue0 + i * 0.19) % 1, 0.85, 0.6);
          bursts.push({ x: x0 + W_ * (0.18 + 0.64 * Math.random()), y: y0 + H_ * (0.5 + 0.36 * Math.random()), t0: t + 0.2 + i * 1.05 + Math.random() * 0.4, R: 1.7 + Math.random() * 0.9, c: cc });
        }
        return true;
      };
      const tram = () => {
        if (tramT0 >= 0 && nowS() - tramT0 < TRAM_DUR) return false;
        tramT0 = nowS();
        return true;
      };
      if (window.__vikno) {
        window.__vikno.fireworks = () => {
          if (FW) fire(true);
        };
        window.__vikno.tram = tram;
      }
      (window.__chatHooks = window.__chatHooks || []).push((login, text, tags, isMod) => {
        try {
          const tx = String(text || "").trim().toLowerCase();
          if (/^!салют(\s|$)/.test(tx)) {
            if (FW) fire(!!isMod);
          } else if (/^!трамвай(\s|$)/.test(tx) && /[?&]tram=1/.test(location.search)) tram();
        } catch (e) {
        }
      });
      window.__vikno20fx = { fire, tram, bursts, U: fxU };
      fx.onBeforeRender = () => {
        const t = nowS(), nv = window.__vechir && typeof window.__vechir.v === "number" ? window.__vechir.v : 0, ne = nv * nv * (3 - 2 * nv);
        fxU.uT.value = t;
        fxU.uNight.value = ne;
        fxU.uK.value = 0.4 + 0.6 * ne;
        if (FW && t > nextFire) {
          nextFire = t + 70 + Math.random() * 50;
          fire(true);
        }
        if (t > nextTram) {
          nextTram = t + 110 + Math.random() * 80;
          tram();
        }
        fxU.uTram.value = tramT0 >= 0 && t - tramT0 < TRAM_DUR ? (t - tramT0) / TRAM_DUR : -1;
        let nb = 0, boom = 0;
        for (let i = bursts.length - 1; i >= 0; i--) if (t - bursts[i].t0 > 3.6) bursts.splice(i, 1);
        for (const b of bursts) {
          if (nb >= NBM) break;
          fxU.uB.value[nb].set(b.x, b.y, b.t0, b.R);
          fxU.uBc.value[nb].set(b.c.r, b.c.g, b.c.b);
          nb++;
          const q = t - b.t0;
          if (q > 0 && q < 1.8) {
            const v2 = Math.exp(-q * 2.6);
            if (v2 > boom) {
              boom = v2;
              boomCol.copy(b.c);
            }
          }
        }
        fxU.uNB.value = nb;
        window.__viknoBoom = boom;
        if (boom > 0.01 || !emIdle) {
          emIdle = boom <= 0.01;
          emK = boom;
          root.traverse((o) => {
            if (o.isMesh && o.name !== "vikno20_fx" && o.material && o.material.emissive) {
              const m = o.material;
              if (!m.userData.e0) m.userData.e0 = m.emissive.clone();
              m.emissive.copy(m.userData.e0).add(new THREE.Color(boomCol.r * emK * 0.3, boomCol.g * emK * 0.3, boomCol.b * emK * 0.3));
            }
          });
        }
      };
    }
  }
  const applyMask = () => {
    const U = window.__vikno && window.__vikno.uni;
    if (!U) return;
    let xm = -1e9;
    for (const p of P) xm = Math.max(xm, p.x);
    const q = [P[3], P[0], P[1], P[2]].map((p) => new THREE.Vector2(p.z, p.y));
    U.uXF.value = xm + 0.3;
    U.uXG.value = xm + 0.6;
    U.uPane.value = 1;
    U.uSh.value = 0;
    U.uQA.value = q.map((v2) => v2.clone());
    U.uQB.value = q.map((v2) => v2.clone());
  };
  const hideOld = () => {
    applyMask();
    scene.traverse((o) => {
      if (o.isPoints && o.material && o.material.uniforms && o.material.uniforms.uQA) o.renderOrder = -1.5;
    });
    scene.traverse((o) => {
      if (o.isMesh && o.material && o.material.uniforms && o.material.uniforms.uQA && o.geometry && o.geometry.type === "SphereGeometry") {
        if (/syncOcc/.test(String(o.onBeforeRender))) {
          o.material.colorWrite = false;
          o.material.depthWrite = false;
        } else o.visible = false;
      }
    });
  };
  root.traverse((o) => {
    if (o.isMesh && o.material !== matGl) {
      o.renderOrder = -1;
      o.material.depthWrite = true;
      o.material.depthTest = true;
    }
  });
  matB.depthWrite = false;
  skyMat.userData.o = -2;
  root.getObjectByName("vikno20_sky").renderOrder = -2;
  const gc = document.createElement("canvas");
  gc.width = 4;
  gc.height = 64;
  {
    const g = gc.getContext("2d"), gr = g.createLinearGradient(0, 0, 0, 64);
    gr.addColorStop(0, "rgba(0,0,0,1)");
    gr.addColorStop(1, "rgba(0,0,0,0)");
    g.fillStyle = gr;
    g.fillRect(0, 0, 4, 64);
  }
  const shM = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(gc), transparent: true, opacity: 0.55, depthWrite: false, toneMapped: false, side: THREE.DoubleSide });
  {
    const sg = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), shM);
    const sw = (1 + 2 * SW) * W, shh = 0.9;
    sg.scale.set(sw, shh, 1);
    const cp = Q(0.5, 0, 0.03);
    sg.position.set(cp.x, cp.y - SILLT - shh / 2, cp.z);
    sg.renderOrder = 500;
    sg.name = "vikno20_sillshadow";
    root.add(sg);
  }
  const scan = () => {
    let sp = null;
    scene.traverse((o) => {
      if (!sp && o.packedSplats) sp = o;
    });
    if (!sp || !sp.packedSplats.numSplats) return false;
    const inv = root.matrixWorld.clone().invert(), N = GN, lists = Array.from({ length: N * N }, () => []), hsl = {}, tmp = new THREE.Vector3();
    root.updateMatrixWorld(true);
    inv.copy(root.matrixWorld).invert();
    let inSill = 0;
    {
      const ys2 = [];
      sp.packedSplats.forEachSplat((i, ctr, s2, q, o) => {
        if (o <= 0.5) return;
        tmp.copy(ctr).applyMatrix4(sp.matrixWorld);
        const wy = tmp.y;
        if (wy < 6.5 || wy > 9) return;
        tmp.applyMatrix4(inv);
        if (Math.abs(tmp.z) < 1 && Math.abs(tmp.x) < W / 2 + 0.3 && ys2.length < 2e5) ys2.push(wy);
      });
      ys2.sort((p, q) => p - q);
      let ce = CEIL;
      if (ys2.length > 50) {
        const m2 = ys2[Math.floor(ys2.length * 0.85)] + 0.05;
        if (m2 > CEIL - 0.4 && m2 < CEIL + 0.6) ce = m2;
      }
      console.log("vikno20: стеля над вікном", ce.toFixed(3), "сплатів у смузі", ys2.length);
      placeBox(ce);
      buildWall(ce);
      placeCeil(ce);
      ceilNow = ce;
      window.__vikno20 && (window.__vikno20.ceil = ce);
    }
    if (atlasOn) return true;
    const ceilL = [], poly = L.map((l) => [l[0], l[1]]);
    const inQ = (x, y) => {
      let ins = false;
      for (let i = 0, j = 3; i < 4; j = i++) {
        const a = poly[i], b = poly[j];
        if (a[1] > y !== b[1] > y && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) ins = !ins;
      }
      return ins;
    };
    const bl = Q(0.5, 0, 0);
    sp.packedSplats.forEachSplat((i, ctr, s2, q, o, col) => {
      if (o <= 0.5) return;
      tmp.copy(ctr).applyMatrix4(sp.matrixWorld);
      const wy2 = tmp.y;
      tmp.applyMatrix4(inv);
      const lx = tmp.x, ly = tmp.y, lz = tmp.z;
      if (wy2 > ceilNow - 0.4 && wy2 < ceilNow + 0.3 && lz > 1.6 && lz < 3 && Math.abs(lx) < W / 2 + 1 && ceilL.length < 600) ceilL.push([col.r, col.g, col.b]);
      if (lz > 0.1 && lz < 0.7 && Math.abs(lx) < W / 2 && ly > bl.y - 0.6 && ly < bl.y + 0.3) inSill++;
      if (Math.abs(lz) > 0.4 || inQ(lx, ly) || lx < WB.x0 || lx > WB.x1 || ly < WB.y0 || ly > WB.y1) return;
      const gx = Math.min(N - 1, (lx - WB.x0) / (WB.x1 - WB.x0) * N | 0), gy = Math.min(N - 1, (ly - WB.y0) / (WB.y1 - WB.y0) * N | 0), id = gy * N + gx;
      col.getHSL(hsl);
      if (hsl.s >= 0.18 || hsl.l < 0.25 || hsl.l > 0.75) return;
      const Ls = lists[id];
      if (Ls.length < 600) Ls.push([col.r, col.g, col.b]);
    });
    if (ceilL.length > 5) {
      const m3 = (k) => {
        const a = ceilL.map((x) => x[k]).sort((p, q) => p - q);
        return a[a.length >> 1];
      };
      matC.userData.base.setRGB(m3(0) * 0.9, m3(1) * 0.9, m3(2) * 0.9, THREE.SRGBColorSpace);
      console.log("vikno20: колір латки стелі з", ceilL.length, "сплатів");
    }
    const med = (arr, k) => {
      const a = arr.map((x) => x[k]).sort((p, q) => p - q);
      return a[a.length >> 1];
    };
    const ax = new Float32Array(N * N * 3), aw = new Float32Array(N * N), base = [95 / 255, 103 / 255, 107 / 255];
    for (let id = 0; id < N * N; id++) {
      const Ls = lists[id];
      if (Ls.length < 5) continue;
      aw[id] = 1;
      let r0 = med(Ls, 0), g0 = med(Ls, 1), b0 = med(Ls, 2);
      const gy = 0.3 * r0 + 0.55 * g0 + 0.15 * b0;
      r0 += (gy - r0) * 0.7;
      g0 += (gy - g0) * 0.7;
      b0 += (gy - b0) * 0.7;
      ax[id * 3] = (r0 + base[0]) / 2;
      ax[id * 3 + 1] = (g0 + base[1]) / 2;
      ax[id * 3 + 2] = (b0 + base[2]) / 2;
    }
    const have = [];
    for (let i = 0; i < N * N; i++) if (aw[i] > 0) have.push(i);
    if (!have.length) return true;
    const img = cx2.createImageData(N, N);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const id = y * N + x;
      let src = id;
      if (aw[id] <= 0) {
        let bd = 1e9;
        for (const h of have) {
          const d = (h % N - x) ** 2 + ((h / N | 0) - y) ** 2;
          if (d < bd) {
            bd = d;
            src = h;
          }
        }
      }
      const w = 1, o4 = ((N - 1 - y) * N + x) * 4;
      img.data[o4] = Math.min(255, ax[src * 3] / w * 255);
      img.data[o4 + 1] = Math.min(255, ax[src * 3 + 1] / w * 255);
      img.data[o4 + 2] = Math.min(255, ax[src * 3 + 2] / w * 255);
      img.data[o4 + 3] = 255;
    }
    cx2.putImageData(img, 0, 0);
    wtex.needsUpdate = true;
    console.log("vikno20: підкладка з сплатів, комірок з даними", have.length, "з", N * N, "; сплатів у об'ємі підвіконня (n 0.1..0.7, ±0.3 по v):", inSill);
    window.__vikno20.sillSplats = inSill;
    return true;
  };
  {
    let tt = 0;
    const iv = setInterval(() => {
      if (++tt > 120 || scan()) clearInterval(iv);
    }, 1e3);
  }
  scene.add(root);
  const amb = new THREE.AmbientLight(16777215, 1.6), dl = new THREE.DirectionalLight(16773856, 0.8);
  dl.position.copy(u.clone().multiplyScalar(2).add(v.clone().multiplyScalar(4)).add(n.clone().multiplyScalar(-3)).add(c));
  dl.target.position.copy(c);
  scene.add(amb, dl, dl.target);
  const lerp1 = (a, b, t) => a + (b - a) * t;
  let nk = 0, deepK = 0, tries = 0, splatRef = null, lastT = performance.now(), snowK = 0, openP = 1, openTo = 1, openDur = 0.8;
  const mRGB = new THREE.Color(1, 1, 1);
  try {
    const v0 = window.__vechir && typeof window.__vechir.v === "number" ? window.__vechir.v : 0;
    skyMat.uniforms.uNight.value = v0;
    nk = v0 * v0 * (3 - 2 * v0);
  } catch (e) {
  }
  const tick = () => {
    try {
      tick0();
    } catch (e) {
      if (!tick.w) {
        tick.w = 1;
        console.warn("vikno20 tick: виняток, цикл продовжено", e);
      }
      requestAnimationFrame(tick);
    }
  };
  const tick0 = () => {
    if (document.hidden || window.__paused) {
      requestAnimationFrame(tick);
      return;
    }
    const o = window.__vikno3d;
    if (o) {
      if (o.group) o.group.visible = false;
      if (o.leaf) o.leaf.visible = false;
      if (o.root) o.root.visible = false;
    }
    if (tries++ % 20 === 0 && tries < 1200) hideOld();
    skyMat.uniforms.uT.value = performance.now() / 1e3;
    const nv = window.__vechir && typeof window.__vechir.v === "number" ? window.__vechir.v : 0, e = nv * nv * (3 - 2 * nv);
    if (hqSash) {
      const aL = hqSash.userData.axisL;
      if (aL) hqSash.quaternion.setFromAxisAngle(aL, leaf.rotation.y).multiply(hqSash.userData.rest);
      else hqSash.rotation.y = leaf.rotation.y;
    }
    const nvS = PN.sky(nv);
    skyMat.uniforms.uNight.value = nvS;
    {
      const K = PN.kr, U = skyMat.uniforms;
      U.uKr.value = K.tex ? K.k : 0;
      if (K.tex) {
        U.mapK.value = K.tex;
        U.uKrSec.value.fromArray(K.sec);
        U.uKrYaw.value = K.yaw;
      } else U.mapK.value = PN.d.tex;
      U.uKrMix.value = K.old ? K.mix : 1;
      U.mapK2.value = K.old || PN.d.tex;
      if (K.sweep) K.sweep(U.mapK.value, U.mapK2.value);
    }
    nk += (e - nk) * 0.15;
    if (!splatRef) {
      scene.traverse((o2) => {
        if (!splatRef && o2.packedSplats && o2.recolor && o2.recolor.isColor) splatRef = o2;
      });
    }
    if (splatRef) mRGB.copy(splatRef.recolor);
    else {
      const kk = 1 - 0.64 * nk;
      mRGB.setRGB(kk, kk, kk);
    }
    {
      const dt2 = window.__light && window.__light.state === "night" ? 1 : 0;
      deepK += (dt2 - deepK) * 0.06;
      if (Math.abs(dt2 - deepK) < 3e-3) deepK = dt2;
    }
    const mAvg = (mRGB.r + mRGB.g + mRGB.b) / 3, warm = nk;
    amb.color.copy(mRGB);
    const sk = lerp1(1, lerp1(0.52, 0.2, deepK), nk);
    amb.intensity = 1.45 * sk;
    dl.color.setRGB(mRGB.r * (1 + 0.18 * warm), mRGB.g * (1 + 0.04 * warm), mRGB.b * (1 - 0.1 * warm));
    dl.intensity = 1.7 * sk;
    {
      const kt = PN.kr.tint;
      if (kt) for (const q of [amb.color, dl.color]) {
        q.r *= kt[0];
        q.g *= kt[1];
        q.b *= kt[2];
      }
    }
    skyMat.uniforms.uNight.value = nvS;
    glMat.uniforms.uK.value = mAvg;
    skyMat.uniforms.uDeep.value = deepK;
    for (const m of [mat, matP, matS, matG, matK, matW, ...glbMats]) m.emissive.setRGB(0.05 * mRGB.r, 0.05 * mRGB.g, 0.05 * mRGB.b);
    matB.color.copy(mRGB);
    matA.color.copy(mRGB);
    for (const t of auxTone) t.m.color.setRGB(t.c[0], t.c[1], t.c[2], THREE.SRGBColorSpace).multiply(mRGB);
    matC.color.copy(matC.userData.base).multiply(mRGB);
    shM.opacity = 0.55 * (1 - 0.5 * nk);
    const nowT = performance.now(), dtS = Math.min(0.1, (nowT - lastT) / 1e3);
    lastT = nowT;
    {
      const nyo = window.__ny;
      let lv = 0;
      if (nyo) {
        const l = nyo.level;
        lv = typeof l === "function" ? +l.call(nyo) || 0 : +l || 0;
      }
      const tg = Math.min(1, lv / 3);
      snowK += (tg - snowK) * Math.min(1, dtS * 0.4);
      glMat.uniforms.uSnow.value = snowK;
      glMat.uniforms.uFrost.value = snowK * 0.8;
      glMat.uniforms.uT.value = nowT / 1e3;
      sillSnow.visible = snowK > 0.02;
      sillSnow.scale.y = 0.02 + 0.3 * snowK;
      sillSnow.material.color.setRGB(0.93, 0.96, 1).multiply(mRGB);
    }
    if (Math.abs(openTo - openP) > 1e-4) {
      const st2 = openDur > 0 ? dtS / openDur : 1;
      openP += Math.max(-st2, Math.min(st2, openTo - openP));
      if (Math.abs(openTo - openP) < 1e-4) openP = openTo;
      const ee = openP * openP * (3 - 2 * openP);
      leaf.rotation.y = ang * ee;
    }
    requestAnimationFrame(tick);
  };
  tick();
  const openApi = { set(b, dur = 0.8) {
    b = !!b;
    if (b === (openTo === 1)) return b;
    openTo = b ? 1 : 0;
    openDur = dur;
    if (!dur) {
      openP = openTo;
      leaf.rotation.y = ang * openP;
    }
    try {
      window.dispatchEvent(new CustomEvent("viknochange", { detail: { open: b } }));
    } catch (_) {
    }
    return b;
  }, toggle() {
    return this.set(openTo !== 1);
  } };
  {
    const R = new THREE.Raycaster(), ndc = new THREE.Vector2();
    let dn = null;
    addEventListener("pointerdown", (e) => {
      dn = { x: e.clientX, y: e.clientY, t: performance.now() };
    }, true);
    addEventListener("pointerup", (e) => {
      if (!dn || document.documentElement.classList.contains("lock")) return;
      const d = Math.hypot(e.clientX - dn.x, e.clientY - dn.y), dt = performance.now() - dn.t;
      dn = null;
      if (d > 6 || dt > 450) return;
      if (e.target && e.target.closest && e.target.closest("#bar,#pgM,#spW,#exitui,#chatbox,button,input,select,textarea")) return;
      const cam = ctx.camera;
      if (!cam) return;
      const rc = ctx.renderer && ctx.renderer.domElement.getBoundingClientRect() || { left: 0, top: 0, width: innerWidth, height: innerHeight };
      ndc.set((e.clientX - rc.left) / rc.width * 2 - 1, -((e.clientY - rc.top) / rc.height) * 2 + 1);
      R.setFromCamera(ndc, cam);
      if (R.intersectObject(leaf, true).length || hqSash && R.intersectObject(hqSash, true).length) openApi.toggle();
    }, true);
  }
  window.__vikno20 = { get open() {
    return openTo === 1;
  }, set: (b, d) => openApi.set(b, d), toggle: () => openApi.toggle(), root, leaf, normal: n.toArray(), u: u.toArray(), v: v.toArray(), W, H, dev, pano: PN.st, krai: PN.kr };
  console.log("vikno20 W×H", W.toFixed(2), H.toFixed(2), "n", n.toArray().map((x) => +x.toFixed(4)), "відхил кутів від площини", dev.toFixed(3));
}
export {
  initVikno20
};
