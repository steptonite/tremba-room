import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";
import { makeFx, parseCmd } from "./neytan_cmd.js?v=cmd2";
const WPM = 5.884;
const MARGIN = 0.4 * WPM;
const HEIGHT_M = 0.36;
let S = null;
const normCmd = (t) => String(t || "!нейтан").toLowerCase().replace(/[\u2019\u02bc'`\u0060]/g, "").replace(/\s+/g, " ").trim();
function neytanCmd(name, text) {
  if (!S || !S.ready) return;
  const c = normCmd(text);
  if (!S.DV) {
    if (/^!(вигнати нейтана|нейтан геть|геть нейтан)$/.test(c)) cmdGo(name, () => S.kick());
    else if (/^!нейтан/.test(c)) cmdGo(name, () => S.out ? S.enter("nin") : S.enter("come"));
    return;
  }
  if (/^!(вигнати нейтана|нейтан геть|геть нейтан)$/.test(c)) cmdGo(name, () => S.kick());
  else if (/^!(позвати нейтана|нейтан сюди|нейтан)$/.test(c)) cmdGo(name, () => S.call());
}
function cmdGo(name, fn) {
  const now = performance.now();
  if (now - S.lastCmd < 6e3) return;
  S.lastCmd = now;
  S.cmdBy = String(name || "").slice(0, 24);
  fn();
}
async function initNeytan(ctx) {
  if (S || ctx.qs.get("neytan") === "0") return null;
  const { scene, THREE, camera, qs } = ctx;
  const pl = await (await fetch("shell_v2/planes.json")).json();
  const fl = pl.planes.floor, O = fl.origin.slice(), E1 = fl.e1.slice(), E2 = fl.e2.slice();
  let L1 = fl.L1, L2 = fl.L2, FY = fl.origin[1];
  let SM = false;
  {
    const t0 = performance.now();
    while (!(window.__ny && window.__ny.ready && window.__ny.ready()) && performance.now() - t0 < 25e3) await new Promise((r) => setTimeout(r, 200));
  }
  const NYG = window.__ny && window.__ny.ready && window.__ny.ready() ? window.__ny.grid : null;
  let gSig = "";
  const syncFrame = () => {
    if (!NYG) return false;
    const sig = NYG.ox + "," + NYG.oz + "," + NYG.nx + "," + NYG.floorY;
    if (sig === gSig) return false;
    gSig = sig;
    O[0] = NYG.ox;
    O[1] = NYG.floorY;
    O[2] = NYG.oz;
    E1[0] = 1;
    E1[1] = 0;
    E1[2] = 0;
    E2[0] = 0;
    E2[1] = 0;
    E2[2] = 1;
    L1 = NYG.nx * NYG.c;
    L2 = NYG.nz * NYG.c;
    FY = NYG.floorY;
    return true;
  };
  if (NYG) {
    SM = true;
    syncFrame();
  }
  const blockedW = (x, z) => {
    const k = window.__ny.cellOf(x, z);
    return k < 0 || NYG.blocked[k] === 1 || NYG.H[k] - NYG.floorY > 0.47;
  };
  const surfHit = (u, v, r) => {
    const x = O[0] + u, z = O[2] + v;
    if (blockedW(x, z)) return true;
    r *= 0.75;
    for (let a = 0; a < 8; a++) {
      const c = Math.cos(a * 0.785), s_ = Math.sin(a * 0.785);
      if (blockedW(x + c * r, z + s_ * r) || blockedW(x + c * r * 0.5, z + s_ * r * 0.5)) return true;
    }
    return false;
  };
  const spotSM = () => {
    let cx = 0, cz = 0, n = 0;
    const G = NYG;
    for (let q = 0; q < G.nvalid; q += 7) {
      const k = G.valid[q];
      if (G.H[k] - G.floorY < 0.47) {
        cx += k % G.nx;
        cz += k / G.nx | 0;
        n++;
      }
    }
    cx = G.ox + (cx / n + 0.5) * G.c;
    cz = G.oz + (cz / n + 0.5) * G.c;
    let best = null, bs = -1e9;
    for (let q = 0; q < G.nvalid; q += 3) {
      const k = G.valid[q];
      if (G.H[k] - G.floorY > 0.47) continue;
      const x = G.ox + (k % G.nx + 0.5) * G.c, z = G.oz + ((k / G.nx | 0) + 0.5) * G.c, sc2 = Math.min(G.dist[k], 3) * 2 - 0.15 * Math.hypot(x - cx, z - cz);
      if (sc2 > bs) {
        bs = sc2;
        best = [x - G.ox, z - G.oz];
      }
    }
    return best || [L1 / 2, L2 / 2];
  };
  const LB = { u0: MARGIN };
  const lo = [MARGIN, MARGIN], hi = [L1 - MARGIN, L2 - MARGIN];
  if (SM) {
    lo[0] = lo[1] = 0.4;
    hi[0] = L1 - 0.4;
    hi[1] = L2 - 0.4;
    LB.u0 = lo[0];
  }
  const toW = (u, v, out) => {
    out.set(O[0] + E1[0] * u + E2[0] * v, FY, O[2] + E1[2] * u + E2[2] * v);
    return out;
  };
  const toUV = (x, z) => {
    const dx = x - O[0], dz = z - O[2];
    return [dx * E1[0] + dz * E1[2], dx * E2[0] + dz * E2[2]];
  };
  const NMODEL = (qs.get("nmodel") || "tripo_r").replace(/[^a-z0-9_]/gi, "");
  const _cib = window.createImageBitmap;
  if (NMODEL) window.createImageBitmap = void 0;
  let gltf;
  try {
    gltf = await new GLTFLoader().loadAsync(NMODEL ? `models/neytan/neytan_${NMODEL}.glb` : "models/neytan/neytan.glb");
  } finally {
    window.createImageBitmap = _cib;
  }
  const model = gltf.scene;
  let hasSkin = false;
  model.traverse((o) => {
    if (o.isSkinnedMesh) hasSkin = true;
  });
  const NOSKIN = !!NMODEL && !hasSkin;
  const mc = document.createElement("canvas");
  mc.width = mc.height = 128;
  {
    const g = mc.getContext("2d"), r = g.createRadialGradient(50, 44, 4, 64, 64, 66);
    r.addColorStop(0, "#ffffff");
    r.addColorStop(0.55, "#d6d0ca");
    r.addColorStop(1, "#6f6862");
    g.fillStyle = r;
    g.fillRect(0, 0, 128, 128);
  }
  const mct = new THREE.CanvasTexture(mc);
  mct.colorSpace = THREE.SRGBColorSpace;
  const LOW = qs.get("low") === "1" || (navigator.hardwareConcurrency || 8) <= 4;
  const NSH = qs.has("nfur") ? Math.max(0, Math.min(12, +qs.get("nfur") | 0)) : LOW ? 3 : 9, FURLEN = qs.has("flen") ? +qs.get("flen") || 0.07 : 0.07;
  const BLK = new THREE.Color(1774865), TAN = new THREE.Color(12745262), TAILC = new THREE.Color(9404785), EYE = { Eyes_White: 5913118, Eyes_Pupil: 1182213, Eyes_Black: 0, Black: 920072 };
  const mkMat = (off, cut, shade, fine) => {
    const m = new THREE.MeshMatcapMaterial({ color: 16777215, matcap: mct, vertexColors: true });
    m.onBeforeCompile = (sh2) => {
      sh2.uniforms.uOff = { value: off };
      sh2.uniforms.uCut = { value: cut };
      sh2.uniforms.uShade = { value: shade };
      sh2.uniforms.uF = { value: fine };
      sh2.vertexShader = sh2.vertexShader.replace("#include <common>", "#include <common>\nattribute float aFl;\nuniform float uOff;\nvarying vec3 vRP;").replace("#include <skinning_vertex>", "#include <skinning_vertex>\ntransformed += normalize(objectNormal) * uOff * aFl * smoothstep(1.8, 5.5, distance(cameraPosition, (modelMatrix * vec4(transformed, 1.0)).xyz));\nvRP = position;");
      sh2.fragmentShader = sh2.fragmentShader.replace("#include <common>", "#include <common>\nuniform float uCut, uShade, uF;\nvarying vec3 vRP;").replace("#include <clipping_planes_fragment>", "#include <clipping_planes_fragment>\nif (uCut > 0.0){ vec3 c = floor(vRP * uF); float h = fract(sin(dot(c, vec3(12.9898, 78.233, 37.719))) * 43758.5453); if (h < uCut) discard; }").replace("#include <color_fragment>", "#include <color_fragment>\ndiffuseColor.rgb *= uShade;");
    };
    return m;
  };
  const PSM = qs.has("psm") ? Math.max(0, Math.min(12, +qs.get("psm") | 0)) : 4, PWH = qs.get("pwh") === "0" ? 0 : 1;
  const PBL = qs.has("pbl") ? +qs.get("pbl") || 0 : 0, PBLUR = PBL > 0 ? "{ vec2 e = " + PBL.toFixed(2) + " / vec2(textureSize(map, 0)); vec4 sd = texture2D(map, vMapUv) * 0.30 + (texture2D(map, vMapUv + vec2(e.x, 0.0)) + texture2D(map, vMapUv - vec2(e.x, 0.0)) + texture2D(map, vMapUv + vec2(0.0, e.y)) + texture2D(map, vMapUv - vec2(0.0, e.y))) * 0.14 + (texture2D(map, vMapUv + e) + texture2D(map, vMapUv - e)) * 0.07; diffuseColor *= sd; }" : "#include <map_fragment>";
  const CLAMPV = { lo: { value: new THREE.Vector3(-1e4, -1e4, -1e4) }, hi: { value: new THREE.Vector3(1e4, 1e4, 1e4) } };
  const pes3Mat = (m) => {
    if (!PWH) return m;
    const prev = m.onBeforeCompile;
    m.onBeforeCompile = (sh2, r) => {
      if (prev) prev.call(m, sh2, r);
      sh2.uniforms.uCLo = CLAMPV.lo;
      sh2.uniforms.uCHi = CLAMPV.hi;
      sh2.vertexShader = sh2.vertexShader.replace("#include <common>", "#include <common>\nuniform vec3 uCLo, uCHi;\nattribute float aNoWh;\nvarying float vNoWh;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvNoWh = aNoWh;").replace("#include <skinning_vertex>", "#include <skinning_vertex>\ntransformed = clamp(transformed, uCLo, uCHi);");
      sh2.fragmentShader = sh2.fragmentShader.replace("#include <common>", "#include <common>\nvarying float vNoWh;").replace("#include <map_fragment>", PBLUR + "\n{ vec3 tx = diffuseColor.rgb / max(diffuse, vec3(0.001)); float mn = min(min(tx.r, tx.g), tx.b); float wh = smoothstep(0.08, 0.30, mn) * (1.0 - vNoWh); diffuseColor.rgb = mix(diffuseColor.rgb, diffuse * vec3(0.13, 0.052, 0.015) * (0.7 + 0.6 * smoothstep(0.1, 0.8, mn)), wh * 0.95); }");
    };
    m.needsUpdate = true;
    return m;
  };
  const smoothSkin = (o, IT, lam) => {
    const g = o.geometry, si = g.attributes.skinIndex, sw = g.attributes.skinWeight, pos = g.attributes.position, ix = g.index && g.index.array, n = si.count, nj = o.skeleton.bones.length;
    if (!ix || !IT) return;
    const gid = new Int32Array(n), mp = /* @__PURE__ */ new Map();
    let ng = 0;
    for (let i = 0; i < n; i++) {
      const k = Math.round(pos.getX(i) * 1e5) + "," + Math.round(pos.getY(i) * 1e5) + "," + Math.round(pos.getZ(i) * 1e5);
      let q = mp.get(k);
      if (q === void 0) {
        q = ng++;
        mp.set(k, q);
      }
      gid[i] = q;
    }
    const deg = new Uint32Array(ng + 1);
    for (let i = 0; i < ix.length; i++) deg[gid[ix[i]] + 1] += 2;
    for (let i = 0; i < ng; i++) deg[i + 1] += deg[i];
    const adj2 = new Uint32Array(deg[ng]), fill = deg.slice(0, ng);
    for (let t = 0; t < ix.length; t += 3) {
      for (let e = 0; e < 3; e++) {
        const a = gid[ix[t + e]], b = gid[ix[t + (e + 1) % 3]];
        adj2[fill[a]++] = b;
        adj2[fill[b]++] = a;
      }
    }
    const cnt = new Float32Array(ng);
    let W = new Float32Array(ng * nj), V2 = new Float32Array(ng * nj);
    for (let i = 0; i < n; i++) {
      cnt[gid[i]]++;
      for (let k = 0; k < 4; k++) W[gid[i] * nj + si.getComponent(i, k)] += sw.getComponent(i, k);
    }
    for (let i = 0; i < ng; i++) {
      const c = 1 / cnt[i];
      for (let j = 0; j < nj; j++) W[i * nj + j] *= c;
    }
    for (let it = 0; it < IT; it++) {
      for (let i = 0; i < ng; i++) {
        const a0 = deg[i], a1 = deg[i + 1], c = a1 - a0, o_ = i * nj;
        if (!c) {
          for (let j = 0; j < nj; j++) V2[o_ + j] = W[o_ + j];
          continue;
        }
        for (let j = 0; j < nj; j++) V2[o_ + j] = (1 - lam) * W[o_ + j];
        const k = lam / c;
        for (let e = a0; e < a1; e++) {
          const q = adj2[e] * nj;
          for (let j = 0; j < nj; j++) V2[o_ + j] += k * W[q + j];
        }
      }
      const T = W;
      W = V2;
      V2 = T;
    }
    for (let i = 0; i < n; i++) {
      const o_ = gid[i] * nj;
      const b = [0, 0, 0, 0], bw = [0, 0, 0, 0];
      for (let j = 0; j < nj; j++) {
        const w = W[o_ + j];
        if (w <= bw[3]) continue;
        let p = 3;
        while (p > 0 && w > bw[p - 1]) {
          bw[p] = bw[p - 1];
          b[p] = b[p - 1];
          p--;
        }
        bw[p] = w;
        b[p] = j;
      }
      const sum = bw[0] + bw[1] + bw[2] + bw[3] || 1;
      for (let k = 0; k < 4; k++) {
        si.setComponent(i, k, b[k]);
        sw.setComponent(i, k, bw[k] / sum);
      }
    }
    si.needsUpdate = sw.needsUpdate = true;
  };
  const pes14Weights = (o) => {
    smoothSkin(o, qs.has("pws") ? +qs.get("pws") | 0 : 16, 0.7);
    const g = o.geometry, nm = o.skeleton.bones.map((b) => b.name), si = g.attributes.skinIndex, sw = g.attributes.skinWeight, n = si.count, mask = new Float32Array(n), isT = nm.map((x) => /^Tail/.test(x)), isR = nm.map((x) => /^Back(Leg|UpperLeg|Shoulder)/.test(x));
    for (let i = 0; i < n; i++) {
      let tw = 0, rw = 0, best = -1, bw = -1;
      for (let k = 0; k < 4; k++) {
        const b = si.getComponent(i, k), w = sw.getComponent(i, k);
        if (isT[b]) tw += w;
        else {
          if (isR[b]) rw += w;
          if (w > bw) {
            bw = w;
            best = b;
          }
        }
      }
      if (tw > 0 && tw < 0.5 && best >= 0) for (let k = 0; k < 4; k++) {
        if (isT[si.getComponent(i, k)]) si.setComponent(i, k, best);
      }
      mask[i] = Math.min(1, tw * 1.5 + rw * 0.6);
    }
    g.setAttribute("aNoWh", new THREE.BufferAttribute(mask, 1));
    si.needsUpdate = true;
  };
  const pes3Smooth = (g0, it) => {
    const g = g0.clone(), pos = g.attributes.position, n = pos.count, idx = g.index ? g.index.array : null, nt = idx ? idx.length : n, gid = new Int32Array(n), mp = /* @__PURE__ */ new Map();
    let ng = 0;
    for (let i = 0; i < n; i++) {
      const k = Math.round(pos.getX(i) * 1e5) + "," + Math.round(pos.getY(i) * 1e5) + "," + Math.round(pos.getZ(i) * 1e5);
      let q = mp.get(k);
      if (q === void 0) {
        q = ng++;
        mp.set(k, q);
      }
      gid[i] = q;
    }
    const nb = Array.from({ length: ng }, () => /* @__PURE__ */ new Set());
    for (let t = 0; t + 2 < nt; t += 3) {
      const a = gid[idx ? idx[t] : t], b = gid[idx ? idx[t + 1] : t + 1], c = gid[idx ? idx[t + 2] : t + 2];
      nb[a].add(b);
      nb[a].add(c);
      nb[b].add(a);
      nb[b].add(c);
      nb[c].add(a);
      nb[c].add(b);
    }
    let P2 = new Float32Array(ng * 3);
    for (let i = 0; i < n; i++) {
      P2[gid[i] * 3] = pos.getX(i);
      P2[gid[i] * 3 + 1] = pos.getY(i);
      P2[gid[i] * 3 + 2] = pos.getZ(i);
    }
    const nbA = nb.map((s) => Array.from(s));
    for (let r = 0; r < it * 2; r++) {
      const lam = r % 2 ? -0.53 : 0.5, Q = new Float32Array(ng * 3);
      for (let v = 0; v < ng; v++) {
        const L = nbA[v];
        if (!L.length) {
          Q[v * 3] = P2[v * 3];
          Q[v * 3 + 1] = P2[v * 3 + 1];
          Q[v * 3 + 2] = P2[v * 3 + 2];
          continue;
        }
        let ax = 0, ay = 0, az = 0;
        for (const u of L) {
          ax += P2[u * 3];
          ay += P2[u * 3 + 1];
          az += P2[u * 3 + 2];
        }
        const k = 1 / L.length;
        Q[v * 3] = P2[v * 3] + lam * (ax * k - P2[v * 3]);
        Q[v * 3 + 1] = P2[v * 3 + 1] + lam * (ay * k - P2[v * 3 + 1]);
        Q[v * 3 + 2] = P2[v * 3 + 2] + lam * (az * k - P2[v * 3 + 2]);
      }
      P2 = Q;
    }
    const np = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      np[i * 3] = P2[gid[i] * 3];
      np[i * 3 + 1] = P2[gid[i] * 3 + 1];
      np[i * 3 + 2] = P2[gid[i] * 3 + 2];
    }
    g.setAttribute("position", new THREE.BufferAttribute(np, 3));
    return g;
  };
  const furBase = [], plain = /* @__PURE__ */ new Map(), INNER = [];
  let hLoc = 0;
  model.traverse((o) => {
    if (!o.isMesh) return;
    if (NMODEL) {
      o.frustumCulled = false;
      o.castShadow = o.receiveShadow = false;
      const mm = Array.isArray(o.material) ? o.material[0] : o.material;
      if (mm && mm.map) {
        mm.map.colorSpace = THREE.SRGBColorSpace;
        try {
          mm.map.anisotropy = Math.max(1, Math.min(+qs.get("paniso") || 1, ctx.renderer.capabilities.getMaxAnisotropy()));
        } catch (e) {
        }
        o.material = pes3Mat(new THREE.MeshBasicMaterial({ map: mm.map, color: 16777215 }));
        if (PSM > 0) o.geometry = pes3Smooth(o.geometry, PSM);
        if (o.isSkinnedMesh) pes14Weights(o);
        if (o.isSkinnedMesh) INNER.push(o);
      }
      return;
    }
    o.frustumCulled = false;
    o.castShadow = o.receiveShadow = false;
    const mname = (Array.isArray(o.material) ? o.material[0] : o.material).name;
    if (mname in EYE) {
      if (!plain.has(mname)) plain.set(mname, new THREE.MeshMatcapMaterial({ color: EYE[mname], matcap: mct }));
      o.material = plain.get(mname);
      return;
    }
    let g = o.geometry.clone();
    g.deleteAttribute("normal");
    g = mergeVertices(g, 1e-6);
    g.computeVertexNormals();
    g.computeBoundingBox();
    const bbx = g.boundingBox;
    hLoc = Math.max(hLoc, bbx.max.y - bbx.min.y);
    const nm = o.skeleton.bones.map((b) => b.name), pos = g.attributes.position, ji = g.attributes.skinIndex, wt = g.attributes.skinWeight, n = pos.count;
    const fl2 = new Float32Array(n), col = new Float32Array(n * 3), c = new THREE.Color(), isTan = mname === "Main_Light";
    const flOf = (b) => /^Neck/.test(b) ? 2.1 : /^Head$/.test(b) ? 1.1 : /^(Torso|FrontShoulder)/.test(b) ? 1.9 : /^Tail/.test(b) ? 2.2 : /^(Back|Body)$/.test(b) ? 1.7 : /LowerLeg/.test(b) ? 0.9 : /Leg/.test(b) ? 1.4 : /^Ear/.test(b) ? 0.3 : 0.9;
    for (let i = 0; i < n; i++) {
      let fs = 0, ws = 0, tail = 0, low = 0, head = 0, neck = 0;
      for (let k = 0; k < 4; k++) {
        const w = wt.getComponent(i, k), b = nm[ji.getComponent(i, k)] || "";
        fs += w * flOf(b);
        ws += w;
        if (/^Tail/.test(b)) tail += w;
        if (/LowerLeg/.test(b)) low += w;
        if (b === "Head") head += w;
        if (/^Neck/.test(b)) neck += w;
      }
      fl2[i] = ws ? fs / ws : 1;
      const tn = Math.min(1, low * 1.3);
      c.copy(BLK).lerp(TAN, isTan ? 1 : tn);
      if (tail > 0.01) c.lerp(TAILC, Math.min(1, tail) * 0.75);
      if (head > 0.5) {
        const px = pos.getX(i) * 1e3, py = pos.getY(i) * 1e3, pz = pos.getZ(i) * 1e3;
        if (mname === "Main_Light") c.copy(py < -21.4 && pz > 24.4 ? TAN : BLK);
        else if (mname === "Main") c.copy(py > -20.7 && Math.abs(px) > 0.8 ? TAN : BLK);
        else c.copy(BLK);
        fl2[i] = pz > 25 ? 0.12 : 0.7;
      } else if (neck > 0.3) {
        c.copy(BLK).lerp(TAN, 0.12 * neck);
        fl2[i] = 1.9 * Math.min(1, neck + 0.2) + fl2[i] * 0.3;
      }
      col[i * 3] = c.r;
      col[i * 3 + 1] = c.g;
      col[i * 3 + 2] = c.b;
    }
    g.setAttribute("aFl", new THREE.BufferAttribute(fl2, 1));
    g.setAttribute("color", new THREE.BufferAttribute(col, 3));
    o.geometry = g;
    furBase.push(o);
  });
  for (const o of qs.get("pin") === "0" ? [] : INNER) {
    const mm = o.material, im = pes3Mat(new THREE.MeshBasicMaterial({ map: mm.map, color: 8020562, side: THREE.BackSide }));
    const imPrev = im.onBeforeCompile;
    im.onBeforeCompile = (sh2, r) => {
      if (imPrev) imPrev.call(im, sh2, r);
      sh2.vertexShader = sh2.vertexShader.replace("#include <skinning_vertex>", "#include <skinning_vertex>\ntransformed -= normalize(objectNormal) * 0.03;");
    };
    const sm = new THREE.SkinnedMesh(o.geometry, im);
    sm.bind(o.skeleton, o.bindMatrix);
    sm.frustumCulled = false;
    sm.position.copy(o.position);
    sm.quaternion.copy(o.quaternion);
    sm.scale.copy(o.scale);
    o.parent.add(sm);
  }
  const FINE = 150 / (hLoc || 0.03);
  for (const o of furBase) {
    o.material = mkMat(FURLEN * hLoc * 0.25, 0, 1, FINE);
    for (let i = 1; i <= NSH; i++) {
      const f = i / NSH, sm = new THREE.SkinnedMesh(o.geometry, mkMat(FURLEN * hLoc * (0.25 + 0.75 * f), 0.08 + 0.6 * f, 0.78 + 0.3 * f, FINE));
      sm.bind(o.skeleton, o.bindMatrix);
      sm.frustumCulled = false;
      sm.position.copy(o.position);
      sm.quaternion.copy(o.quaternion);
      sm.scale.copy(o.scale);
      o.parent.add(sm);
    }
  }
  const holder = new THREE.Group(), inner = new THREE.Group(), proc = new THREE.Group();
  inner.add(model);
  proc.add(inner);
  holder.add(proc);
  const mixer = new THREE.AnimationMixer(model);
  const clipBy = (n) => gltf.animations.find((c) => c.name === n);
  const A = {};
  const mkFake = () => ({ enabled: true, paused: false, time: 0, clampWhenFinished: false, ts: 1, setEffectiveWeight() {
    return this;
  }, setEffectiveTimeScale(t) {
    this.ts = t;
    return this;
  }, setLoop() {
    return this;
  }, crossFadeFrom() {
    return this;
  }, reset() {
    return this;
  }, play() {
    return this;
  }, stop() {
    return this;
  }, getClip() {
    return { duration: 1 };
  } });
  for (const [k, n] of Object.entries({ idle: "Idle", idle2: "Idle_2", head: "Idle_2_HeadLow", walk: "Walk", gallop: "Gallop", jump: "Gallop_Jump", land: "Jump_ToIdle", eat: "Eating", death: "Death", hitL: "Idle_HitReact_Left" })) {
    if (NOSKIN) {
      A[k] = mkFake();
      continue;
    }
    const c = clipBy(n);
    if (c) A[k] = mixer.clipAction(c);
  }
  A.idle.play();
  mixer.update(0);
  model.updateMatrixWorld(true);
  const tailRef = ["Tail1", "Tail2", "Tail3"].map((n) => {
    const b = model.getObjectByName(n);
    return b && [b, b.quaternion.clone()];
  }).filter(Boolean);
  const bb = new THREE.Box3().setFromObject(model);
  const hRaw = bb.max.y - bb.min.y || 1;
  const sc = HEIGHT_M * WPM / hRaw;
  if (NMODEL) inner.scale.set(sc, sc, sc);
  else inner.scale.set(sc, sc, sc);
  inner.position.y = -bb.min.y * sc;
  if (qs.get("pclamp") === "1") {
    const gb = new THREE.Box3();
    model.traverse((o) => {
      if (o.isMesh && o.geometry) {
        if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
        gb.union(o.geometry.boundingBox);
      }
    });
    const pad = 0.15 * WPM / sc;
    CLAMPV.lo.value.copy(gb.min).subScalar(pad);
    CLAMPV.hi.value.copy(gb.max).addScalar(pad);
  }
  const REST0 = [];
  model.traverse((o) => {
    if (o.isBone) REST0.push([o, o.position.clone(), o.quaternion.clone(), o.scale.clone()]);
  });
  const NYAW = qs.has("nyaw") ? +qs.get("nyaw") : -90;
  if (NOSKIN) {
    const bc = bb.getCenter(new THREE.Vector3());
    inner.rotation.y = NYAW * Math.PI / 180;
    const cx = bc.x * sc, cz = bc.z * sc, ca = Math.cos(inner.rotation.y), sa = Math.sin(inner.rotation.y);
    inner.position.x = -(cx * ca + cz * sa);
    inner.position.z = -(-cx * sa + cz * ca);
  }
  A.idle.stop();
  const feet = ["FrontLowerLegL_end", "FrontLowerLegR_end", "BackLowerLegL_end", "BackLowerLegR_end"].map((n) => model.getObjectByName(n)).filter(Boolean);
  const groundSpeed = (act, fb) => {
    if (!act || !feet.length) return fb;
    const N = 36, dur = act.getClip().duration, Z = feet.map(() => []), Y = feet.map(() => []), v = new THREE.Vector3();
    mixer.stopAllAction();
    act.reset().play();
    act.paused = true;
    for (let i = 0; i < N; i++) {
      act.time = dur * i / N;
      mixer.update(0);
      model.updateMatrixWorld(true);
      feet.forEach((f, k) => {
        f.getWorldPosition(v);
        Z[k].push(v.z);
        Y[k].push(v.y);
      });
    }
    let sum = 0, cnt = 0;
    feet.forEach((_, k) => {
      const y0 = Math.min(...Y[k]), y1 = Math.max(...Y[k]);
      for (let i = 0; i < N; i++) {
        if (Y[k][i] < y0 + 0.3 * (y1 - y0)) {
          const d = Z[k][i] - Z[k][(i + 1) % N];
          sum += d / (dur / N);
          cnt++;
        }
      }
    });
    act.stop();
    act.paused = false;
    const r = cnt ? sum / cnt : fb;
    return r > 0.2 ? r : fb;
  };
  const V = { walk: groundSpeed(A.walk, 1 * WPM * 0.5), gallop: groundSpeed(A.gallop, 2 * WPM * 0.5) };
  mixer.stopAllAction();
  mixer.update(0);
  const bone = (n) => model.getObjectByName(n);
  const LEGS = [];
  const PIK = qs.get("pik") === "1";
  if (hasSkin && PIK && !NOSKIN) {
    try {
      A.idle.reset().play();
      mixer.update(0);
      holder.updateMatrixWorld(true);
      model.updateMatrixWorld(true);
      const wp = (o) => holder.worldToLocal(o.getWorldPosition(new THREE.Vector3()));
      for (const [nm, front, side] of [["FrontUpperLeg.L", 1, -1], ["FrontUpperLeg.R", 1, 1], ["BackUpperLeg.L", 0, -1], ["BackUpperLeg.R", 0, 1]]) {
        const U = bone(nm), Lw = U && U.children.find((c) => /LowerLeg/.test(c.name)), E = Lw && Lw.children.find((c) => /_end$/.test(c.name));
        if (!U || !Lw || !E) throw new Error("leg " + nm);
        const h = wp(U), k = wp(Lw), f = wp(E), l1 = h.distanceTo(k), l2 = k.distanceTo(f), dir = f.clone().sub(h).normalize();
        let pole = k.clone().sub(h);
        pole.addScaledVector(dir, -pole.dot(dir));
        if (pole.length() < 1e-5) pole.set(0, 0, front ? 1 : -1);
        pole.normalize();
        LEGS.push({ U, Lw, E, front, side, l1, l2, F0: f, H0: h, pole, ph: 0 });
      }
      A.idle.stop();
      mixer.stopAllAction();
      mixer.update(0);
    } catch (e) {
      console.warn("legs", e);
      LEGS.length = 0;
    }
  }
  const GP = { ph: 0, w: 0, f: 1, name: "walk", lift: 0, drop: 0 };
  const B = { t1: bone("Tail1"), t2: bone("Tail2"), t3: bone("Tail3"), body: bone("Body"), torso: bone("Torso"), neck: bone("Neck1"), head: bone("Head"), earL: bone("Ear1.L"), earR: bone("Ear1.R") };
  const adj = /* @__PURE__ */ new Map();
  const qa = new THREE.Quaternion(), ea = new THREE.Euler();
  const setAdj = (b, x, y, z) => {
    if (b) adj.set(b, ea.set(x, y, z).clone());
  };
  const TAIL = qs.get("tail") === "0" ? { x: 0, t2: 0, t3: 0 } : qs.get("tail") === "1" ? { x: -1.1, t2: -0.9, t3: -0.9 } : { x: -0.6, t2: -0.5, t3: -0.45 }, TAIL_LIM = qs.get("tail") === "0" ? 3 : 0.5;
  const tailCurl = /* @__PURE__ */ new Map();
  tailRef.forEach(([b, q0], i) => tailCurl.set(b, q0.clone().multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler([TAIL.x, TAIL.t2, TAIL.t3][i], 0, 0)))));
  const applyAdj = () => {
    for (const [b, e] of adj) {
      qa.setFromEuler(e);
      b.quaternion.multiply(qa);
    }
  };
  const sh = (() => {
    const c = document.createElement("canvas");
    c.width = c.height = 64;
    const g = c.getContext("2d"), r = g.createRadialGradient(32, 32, 2, 32, 32, 30);
    r.addColorStop(0, "rgba(0,0,0,.45)");
    r.addColorStop(1, "rgba(0,0,0,0)");
    g.fillStyle = r;
    g.fillRect(0, 0, 64, 64);
    const t = new THREE.CanvasTexture(c);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, depthTest: true }));
    m.rotation.x = -Math.PI / 2;
    m.renderOrder = 1450;
    return m;
  })();
  sh.scale.set(HEIGHT_M * WPM * 1.5, HEIGHT_M * WPM * 2, 1);
  if (!qs.has("tin0")) {
    try {
      const oM = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: true, transparent: true, side: THREE.DoubleSide }), og = new THREE.Group();
      og.name = "neytanOcc";
      og.renderOrder = 1299;
      const DV = [[17.488, -7.384, 13.33, 5.695, 3.093, 3.167, 0.1602066606283188, 0.9870834946632385], [20.254, -7.197, -2.036, 2.835, 5.291, 3.541, 0.28595221042633057, 0.9582439064979553], [22.098, -7.135, 1.636, 4.055, 2.743, 3.663, 0.7071080207824707, 0.7071055173873901], [20.043, -7.447, 0.641, 1.805, 4.34, 3.041, 0.17066054046154022, 0.9853299260139465], [18.919, -7.81, 6.166, 1.56, 3.763, 2.315, 0.07622599601745605, 0.9970905780792236], [22.754, -7.095, 8.136, 3.5, 1.388, 3.744, 0.12219386547803879, 0.9925062656402588], [20.705, -7.115, 11.809, 1.273, 1.678, 3.705, 0.12219386547803879, 0.9925062656402588]];
      for (const d of DV) {
        const w = Math.max(0.2, d[3] - 0.48), dp = Math.max(0.2, d[4] - 0.48), h = Math.max(0.2, d[5] - 0.16), yb = d[1] - d[5] / 2;
        const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, dp), oM);
        m.position.set(d[0], yb + h / 2, d[2]);
        m.quaternion.set(0, d[6], 0, d[7]);
        m.frustumCulled = false;
        m.renderOrder = 1299;
        og.add(m);
      }
      scene.add(og);
      fetch("ny/okluder_scene.json?v=1").then((r) => r.ok ? r.json() : null).then((J) => {
        if (!J || !Array.isArray(J.objects)) return;
        for (const ob of J.objects) {
          if (ob.role === "floor") continue;
          let pp = ob.pos, ii = ob.idx;
          if (ob.role === "door") {
            const sdf = (x, z) => (x + 4.62) * -0.9856 + (z - 10.95) * 0.169, out = [];
            for (let t = 0; t < ii.length; t += 3) {
              const poly = [0, 1, 2].map((k) => {
                const v = ii[t + k] * 3;
                return [pp[v], pp[v + 1], pp[v + 2]];
              }), r = [];
              for (let k = 0; k < 3; k++) {
                const A2 = poly[k], B2 = poly[(k + 1) % 3], da = sdf(A2[0], A2[2]), db = sdf(B2[0], B2[2]);
                if (da <= 0) r.push(A2);
                if (da <= 0 !== db <= 0) {
                  const f = da / (da - db);
                  r.push([A2[0] + (B2[0] - A2[0]) * f, A2[1] + (B2[1] - A2[1]) * f, A2[2] + (B2[2] - A2[2]) * f]);
                }
              }
              for (let k = 1; k + 1 < r.length; k++) out.push(r[0], r[k], r[k + 1]);
            }
            pp = out.flat();
            ii = out.map((_, k) => k);
            if (!ii.length) continue;
          }
          const gg = new THREE.BufferGeometry();
          gg.setAttribute("position", new THREE.BufferAttribute(new Float32Array(pp), 3));
          gg.setIndex(ii);
          const mm = new THREE.Mesh(gg, oM);
          mm.frustumCulled = false;
          mm.renderOrder = 1299;
          mm.name = "neytanOcc_" + ob.name;
          og.add(mm);
        }
      }).catch(() => {
      });
    } catch (e) {
      console.warn("tinOcc", e);
    }
  }
  const root = new THREE.Group();
  root.add(holder, sh);
  sh.position.y = 0.04;
  root.visible = false;
  scene.add(root);
  const CLIP = new THREE.Plane(new THREE.Vector3(1, 0, 0), 1e5);
  {
    CLIP.normal.set(0.9856, 0, -0.169);
    let _c = 1e5;
    Object.defineProperty(CLIP, "constant", { get() {
      return _c;
    }, set(v) {
      _c = v > 1e4 ? v : 6.403 - 0.35;
    }, configurable: true });
  }
  try {
    ctx.renderer.localClippingEnabled = true;
  } catch (e) {
  }
  const DOOR = { z: +(qs.get("doorz") || 14.2), xout: -9.2, xin: -1.6, xcl: -4.6 };
  const CFG = {
    sit: { drop: 0.97, rot: { Back: -0.95, FrontUpperLegL: 0.31, FrontUpperLegR: 0.31, FrontLowerLegL: 0.46, FrontLowerLegR: 0.46, BackUpperLegL: 0.55, BackUpperLegR: 0.55, BackLowerLegL: -1.6, BackLowerLegR: -1.6 } },
    lie: { drop: 0.84, rot: { Back: -0.29, FrontUpperLegL: -0.67, FrontUpperLegR: -0.67, FrontLowerLegL: 0.32, FrontLowerLegR: 0.32, BackUpperLegL: -1.39, BackUpperLegR: -1.39, BackLowerLegL: -1.72, BackLowerLegR: -1.72 } }
  };
  if (NMODEL && hasSkin) {
    CFG.sit.rot = { Back: -0.45, FrontUpperLegL: 0.2, FrontUpperLegR: 0.2, FrontLowerLegL: 0.3, FrontLowerLegR: 0.3, BackUpperLegL: 0.55, BackUpperLegR: 0.55, BackLowerLegL: -1, BackLowerLegR: -1 };
    CFG.lie.rot = { Back: 0, FrontUpperLegL: -1.2, FrontUpperLegR: -1.2, FrontLowerLegL: -1.2, FrontLowerLegR: -1.2, BackUpperLegL: 0.6, BackUpperLegR: 0.6, BackLowerLegL: -0.8, BackLowerLegR: -0.8 };
  }
  const ORDER = ["Back", "BackUpperLegL", "BackUpperLegR", "BackLowerLegL", "BackLowerLegR", "FrontUpperLegL", "FrontUpperLegR", "FrontLowerLegL", "FrontLowerLegR"];
  const _q1 = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _ax = new THREE.Vector3(), _H = new THREE.Quaternion();
  const applyPose = (kS, kL) => {
    holder.getWorldQuaternion(_H);
    _ax.set(1, 0, 0).applyQuaternion(_H);
    for (const n of ORDER) {
      const a = (CFG.sit.rot[n] || 0) * kS + (CFG.lie.rot[n] || 0) * kL;
      if (!a) continue;
      const b = bone(n);
      if (!b) continue;
      b.parent.updateWorldMatrix(true, false);
      b.parent.getWorldQuaternion(_q1);
      _q2.setFromAxisAngle(_ax, a);
      b.quaternion.premultiply(_q1.clone().invert().multiply(_q2).multiply(_q1));
      b.updateWorldMatrix(false, false);
    }
  };
  if (!NOSKIN) {
    const act = A.idle2 || A.idle, dur = act.getClip().duration;
    const bx = new THREE.Box3();
    for (const key of ["sit", "lie"]) {
      const ms = [];
      for (let k = 0; k < 6; k++) {
        mixer.stopAllAction();
        act.reset().play();
        act.paused = true;
        act.time = dur * k / 6;
        mixer.update(0);
        holder.position.y = 0;
        holder.rotation.y = 0;
        root.updateMatrixWorld(true);
        applyPose(key === "sit" ? 1 : 0, key === "lie" ? 1 : 0);
        root.updateMatrixWorld(true);
        bx.setFromObject(model, true);
        ms.push(bx.min.y - root.position.y);
      }
      ms.sort((a, b) => a - b);
      CFG[key].drop = ms[3] / sc;
    }
    act.stop();
    act.paused = false;
    mixer.stopAllAction();
    mixer.update(0);
  }
  const HW = HEIGHT_M * WPM;
  let pPh = 0, pT = 0, pK = 0, pR = 0;
  const procUpdate = (dt) => {
    const sp = P.sp / WPM;
    pT += dt;
    const kT = Math.min(1, sp / 0.15), rT = Math.min(1, Math.max(0, (sp - 1) / 0.8));
    pK += (kT - pK) * Math.min(1, dt * 8);
    pR += (rT - pR) * Math.min(1, dt * 6);
    pPh += dt * 6.283 * (1.3 + 0.9 * sp) * (pK > 0.02 ? 1 : 0);
    const bounce = Math.abs(Math.sin(pPh)) * HW * (0.022 + 0.05 * pR) * pK;
    const roll = Math.sin(pPh) * (4 + 3 * pR) * Math.PI / 180 * pK, pit = Math.sin(2 * pPh + 1) * (3 + 4 * pR) * Math.PI / 180 * pK;
    const still = 1 - Math.max(pK, sitK, lieK);
    const breath = 1 + 0.015 * Math.sin(pT * 2.4) * still;
    proc.rotation.set(pit - 15 * Math.PI / 180 * sitK + 0.22 * sadK, 0, roll);
    proc.scale.set(1, 1, 1);
    proc.position.y = bounce - HW * (0.1 * sitK + 0.02 * lieK + 0.03 * sadK);
    holder.position.y = 0;
    toW(P.u, P.v, root.position);
    holder.rotation.y = P.yaw;
    fxApply();
  };
  let WK = null;
  const MW = window.__surf && window.__surf.wpm || WPM;
  const RC = (qs.has("rc") ? +qs.get("rc") : 0.18) * MW, RB = 0.11 * MW, ROFF = 0.12 * MW;
  const LEAF = qs.get("leaf") === "0" ? [0, 0, 0, 0] : [-4.85, 11.55, -0.85, 12.55];
  if (SM && window.__surf && window.__surf.hasFloor) {
    try {
      const J = await (await fetch("ny/surf.json?v=" + Date.now())).json(), SF = window.__surf;
      const cs = J.cell * 2, gx = Math.floor(J.nx / 2), gz = Math.floor(J.nz / 2), n = gx * gz, D = new Float32Array(n), blk = new Uint8Array(n), hmax = SF.floorY + 0.08 * MW;
      for (let j = 0; j < gz; j++) for (let i = 0; i < gx; i++) {
        let b = 0;
        for (let q = 0; q < 4 && !b; q++) {
          const x = J.x0 + (i * 2 + (q & 1) + 0.5) * J.cell, z = J.z0 + (j * 2 + (q >> 1) + 0.5) * J.cell;
          if (!SF.hasFloor(x, z) || SF.heightAt(x, z) > hmax || x > LEAF[0] && x < LEAF[2] && z > LEAF[1] && z < LEAF[3]) b = 1;
        }
        blk[j * gx + i] = b;
        D[j * gx + i] = b ? 0 : 1e6;
      }
      const FW = [[-1, 0, 1], [-1, -1, 1.4142], [0, -1, 1], [1, -1, 1.4142], [-2, -1, 2.2361], [-1, -2, 2.2361], [1, -2, 2.2361], [2, -1, 2.2361]];
      for (let j = 0; j < gz; j++) for (let i = 0; i < gx; i++) {
        const k = j * gx + i;
        for (const [a, b, w] of FW) {
          const ii = i + a, jj = j + b;
          if (ii < 0 || jj < 0 || ii >= gx || jj >= gz) continue;
          const v = D[jj * gx + ii] + w;
          if (v < D[k]) D[k] = v;
        }
      }
      for (let j = gz - 1; j >= 0; j--) for (let i = gx - 1; i >= 0; i--) {
        const k = j * gx + i;
        for (const [a, b, w] of FW) {
          const ii = i - a, jj = j - b;
          if (ii < 0 || jj < 0 || ii >= gx || jj >= gz) continue;
          const v = D[jj * gx + ii] + w;
          if (v < D[k]) D[k] = v;
        }
      }
      for (let k = 0; k < n; k++) D[k] = D[k] >= 1e5 ? 99 : D[k] * cs;
      WK = { gx, gz, cs, x0: J.x0, z0: J.z0, D, blk, RC, RB, ROFF, MW };
    } catch (e) {
      console.warn("walkmap", e);
    }
  }
  const wkIdx = (x, z) => {
    const i = Math.floor((x - WK.x0) / WK.cs), j = Math.floor((z - WK.z0) / WK.cs);
    return i < 0 || j < 0 || i >= WK.gx || j >= WK.gz ? -1 : j * WK.gx + i;
  };
  const wkD = (x, z) => {
    const k = wkIdx(x, z);
    return k < 0 ? 0 : WK.D[k];
  };
  const bodyOK = (u, v, yaw) => {
    if (!WK) return true;
    const x = O[0] + u, z = O[2] + v, sx = Math.sin(yaw), cz = Math.cos(yaw);
    for (let k = -1; k <= 1; k++) if (wkD(x + sx * ROFF * k, z + cz * ROFF * k) < RB + 0.5 * WK.cs) return false;
    return true;
  };
  const NAVFIX = qs.get("pesfix") !== "0";
  const cellXZ = (k) => [WK.x0 + (k % WK.gx + 0.5) * WK.cs, WK.z0 + ((k / WK.gx | 0) + 0.5) * WK.cs];
  const nearestFreeCell = (x, z, ok) => {
    const G = WK, i0 = Math.floor((x - G.x0) / G.cs), j0 = Math.floor((z - G.z0) / G.cs);
    let best = -1, bd = 1e18, found = -1;
    for (let r = 0; r < 260; r++) {
      if (found >= 0 && r > found + 2) break;
      for (let j = j0 - r; j <= j0 + r; j++) for (let i = i0 - r; i <= i0 + r; i++) {
        if (Math.max(Math.abs(i - i0), Math.abs(j - j0)) !== r) continue;
        if (i < 0 || j < 0 || i >= G.gx || j >= G.gz) continue;
        const k = j * G.gx + i;
        if (G.D[k] < RC || ok && !ok(k)) continue;
        const d = (i - i0) * (i - i0) + (j - j0) * (j - j0);
        if (d < bd) {
          bd = d;
          best = k;
          if (found < 0) found = r;
        }
      }
    }
    return best;
  };
  const snapFree = (a) => {
    if (!WK) return a;
    const x = O[0] + a[0], z = O[2] + a[1];
    if (wkD(x, z) >= RC) return a;
    const k = nearestFreeCell(x, z);
    if (k < 0) return a;
    const c = cellXZ(k);
    return [c[0] - O[0], c[1] - O[2]];
  };
  let REACH = { k: -2, set: null };
  const reachFrom = (k0) => {
    if (REACH.k === k0) return REACH.set;
    const G = WK, vis = new Uint8Array(G.gx * G.gz), q = [k0];
    vis[k0] = 1;
    for (let h = 0; h < q.length; h++) {
      const k = q[h], i = k % G.gx, j = k / G.gx | 0;
      for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
        if (!di && !dj) continue;
        const ii = i + di, jj = j + dj;
        if (ii < 0 || jj < 0 || ii >= G.gx || jj >= G.gz) continue;
        const kk = jj * G.gx + ii;
        if (vis[kk] || G.D[kk] < RC) continue;
        vis[kk] = 1;
        q.push(kk);
      }
    }
    REACH = { k: k0, set: vis, n: q.length };
    return vis;
  };
  const startCell = (u, v) => {
    const x = O[0] + u, z = O[2] + v, k = wkIdx(x, z);
    return k >= 0 && WK.D[k] >= RC ? k : nearestFreeCell(x, z);
  };
  const VIS = /* @__PURE__ */ new Map(), vkey = (x, z) => Math.floor(x / (0.5 * MW)) * 4096 + Math.floor(z / (0.5 * MW));
  const wkPick = (cu, cv, rmin, rmax) => {
    const k0 = startCell(cu, cv);
    if (k0 < 0) return null;
    const vis = reachFrom(k0), G = WK, cx = O[0] + cu, cz = O[2] + cv, cand = [];
    for (let k = 0; k < vis.length; k += 3) {
      if (!vis[k]) continue;
      const c2 = cellXZ(k), d = Math.hypot(c2[0] - cx, c2[1] - cz);
      if (d >= rmin && d <= rmax * (rmax >= 4 * WPM - 1e-6 ? 3.5 : 1)) cand.push(c2);
    }
    if (!cand.length) return null;
    let sw = 0;
    const wt = cand.map((c2) => {
      const w = 1 / Math.pow(1 + (VIS.get(vkey(c2[0], c2[1])) || 0) / 5, 2) * (0.35 + Math.min(1, Math.hypot(c2[0] - cx, c2[1] - cz) / (4 * MW)));
      sw += w;
      return w;
    });
    let r_ = Math.random() * sw, ci = 0;
    while (ci < cand.length - 1 && (r_ -= wt[ci]) > 0) ci++;
    const c = cand[ci];
    return [c[0] - O[0], c[1] - O[2]];
  };
  const wkPath = (k0, k1) => {
    const G = WK, n = G.gx * G.gz, g = new Float32Array(n).fill(1e9), from = new Int32Array(n).fill(-1), done = new Uint8Array(n), H = [];
    const ti = k1 % G.gx, tj = k1 / G.gx | 0;
    const push = (f, k) => {
      H.push([f, k]);
      let i = H.length - 1;
      while (i > 0) {
        const p = i - 1 >> 1;
        if (H[p][0] <= H[i][0]) break;
        [H[p], H[i]] = [H[i], H[p]];
        i = p;
      }
    };
    const pop = () => {
      const t = H[0], l = H.pop();
      if (H.length) {
        H[0] = l;
        let i = 0;
        for (; ; ) {
          let m = i;
          const L = 2 * i + 1, R = L + 1;
          if (L < H.length && H[L][0] < H[m][0]) m = L;
          if (R < H.length && H[R][0] < H[m][0]) m = R;
          if (m === i) break;
          [H[m], H[i]] = [H[i], H[m]];
          i = m;
        }
      }
      return t;
    };
    g[k0] = 0;
    push(0, k0);
    while (H.length) {
      const [, k] = pop();
      if (done[k]) continue;
      done[k] = 1;
      if (k === k1) break;
      const i = k % G.gx, j = k / G.gx | 0;
      for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
        if (!di && !dj) continue;
        const ii = i + di, jj = j + dj;
        if (ii < 0 || jj < 0 || ii >= G.gx || jj >= G.gz) continue;
        const q = jj * G.gx + ii;
        if (done[q]) continue;
        const d = G.D[q];
        if (d < RC) continue;
        if (di && dj && (G.D[j * G.gx + ii] < RC || G.D[jj * G.gx + i] < RC)) continue;
        const pen = d < 2 * RC ? Math.pow((2 * RC - d) / (2 * RC), 2) * 2 : 0, ng = g[k] + (di && dj ? 1.4142 : 1) * (1 + pen);
        if (ng < g[q]) {
          g[q] = ng;
          from[q] = k;
          push(ng + Math.hypot(ii - ti, jj - tj), q);
        }
      }
    }
    if (from[k1] < 0 && k0 !== k1) return null;
    const out = [];
    for (let k = k1; k >= 0; k = from[k]) {
      out.push(cellXZ(k));
      if (k === k0) break;
    }
    return out.reverse();
  };
  const wkLos = (a, b) => {
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]), m = Math.max(2, Math.ceil(L / (WK.cs * 0.5)));
    for (let i = 0; i <= m; i++) {
      const t = i / m;
      if (wkD(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t) < RC * 1.02) return false;
    }
    return true;
  };
  const wkShort = (pts) => {
    const out = [pts[0]];
    let i = 0;
    while (i < pts.length - 1) {
      let j = pts.length - 1;
      while (j > i + 1 && !wkLos(pts[i], pts[j])) j--;
      out.push(pts[j]);
      i = j;
    }
    return out;
  };
  const NAV = { kt: -9, pts: [], i: 0, t: 0, rem: 0 };
  const navWp = (u, v, tu, tv) => {
    const x = O[0] + u, z = O[2] + v, tx = O[0] + tu, tz = O[2] + tv, kt0 = wkIdx(tx, tz), now = performance.now();
    if (NAV.kt !== kt0 || now - NAV.t > 2500 || !NAV.pts.length) {
      NAV.kt = kt0;
      NAV.t = now;
      const k0 = startCell(u, v), kt = kt0 >= 0 && WK.D[kt0] >= RC ? kt0 : nearestFreeCell(tx, tz);
      const path = k0 >= 0 && kt >= 0 ? wkPath(k0, kt) : null;
      if (!path) {
        NAV.pts = [];
        return null;
      }
      const pts = wkShort(path);
      if (kt === kt0) pts[pts.length - 1] = [tx, tz];
      NAV.pts = pts;
      NAV.i = Math.min(1, pts.length - 1);
    }
    const P_ = NAV.pts;
    while (NAV.i < P_.length - 1 && Math.hypot(x - P_[NAV.i][0], z - P_[NAV.i][1]) < 0.15 * MW) NAV.i++;
    let rem = Math.hypot(x - P_[NAV.i][0], z - P_[NAV.i][1]);
    for (let q = NAV.i; q < P_.length - 1; q++) rem += Math.hypot(P_[q + 1][0] - P_[q][0], P_[q + 1][1] - P_[q][1]);
    return { wp: [P_[NAV.i][0] - O[0], P_[NAV.i][1] - O[2]], rem };
  };
  const SPOT = SM ? WK ? snapFree(spotSM()) : spotSM() : [11.5, 26];
  const P = { u: SPOT[0], v: SPOT[1], yaw: 0, sp: 0, w: 0 };
  const ACC = 3.5 * WPM, DEC = 7 * WPM;
  let gait = null;
  const rnd = (a, b) => a + Math.random() * (b - a);
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const obstacles = () => {
    if (!(qs.has("gift") && qs.get("gift") !== "0") && qs.get("sim") !== "1" && !qs.has("gifttest") && !window.__gift) return [];
    const b = (qs.get("box") || "5,5").split(",").map(Number), x = Number.isFinite(b[0]) ? b[0] : 5, z = Number.isFinite(b[1]) ? b[1] : 5;
    const [u, v] = toUV(x, z);
    return [{ u, v, r: 1.3 * 1.5 + 0.9 }];
  };
  let GR = null;
  try {
    GR = await (await fetch("dveri_obst.json")).json();
  } catch (e) {
  }
  if (SM) GR = GR || { C: 1.2, nu: 0, nv: 0, occ: [] };
  let RCR = [];
  if (/hq3/.test(qs.get("splat") || "")) {
    try {
      RCR = (await (await fetch("dveri_obst_hq3.json")).json()).rects || [];
    } catch (e) {
    }
  }
  const rectHit = (u, v, r) => RCR.some((q) => Math.hypot(u - clamp(u, q[0], q[2]), v - clamp(v, q[1], q[3])) < r);
  const gridHit = (u, v, r) => {
    if (SM) return surfHit(u, v, r);
    if (RCR.length && rectHit(u, v, r)) return true;
    if (!GR || u < 0) return false;
    const C = GR.C, i0 = Math.floor((u - r) / C), i1 = Math.floor((u + r) / C), j0 = Math.floor((v - r) / C), j1 = Math.floor((v + r) / C);
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) {
      if (i < 0 || j < 0 || i >= GR.nu || j >= GR.nv || GR.occ[i][j] !== "1") continue;
      const cu = clamp(u, i * C, (i + 1) * C), cv = clamp(v, j * C, (j + 1) * C);
      if (Math.hypot(u - cu, v - cv) < r) return true;
    }
    return false;
  };
  const obsHit = (u, v, pad = 0) => obstacles().some((o) => Math.hypot(u - o.u, v - o.v) < o.r + pad) || gridHit(u, v, 1.6 + pad);
  const pick = (cu, cv, rmin, rmax) => {
    if (WK) {
      const r_ = wkPick(cu, cv, rmin, rmax);
      if (r_) return r_;
    }
    for (let i = 0; i < 30; i++) {
      const a = rnd(0, 6.283), d = rnd(rmin, rmax), u = cu + Math.cos(a) * d, v = cv + Math.sin(a) * d;
      if (u > lo[0] && u < hi[0] && v > lo[1] && v < hi[1] && !obsHit(u, v, 0.6)) return [u, v];
    }
    return [(lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2];
  };
  const fade = 0.3;
  let cur = null;
  const play = (a, { ts = 1, once = false, f = fade } = {}) => {
    if (!a) return;
    a.enabled = true;
    a.setEffectiveWeight(1);
    a.setEffectiveTimeScale(ts);
    a.setLoop(once ? THREE.LoopOnce : THREE.LoopRepeat, Infinity);
    a.clampWhenFinished = once;
    if (cur && cur !== a) {
      a.reset();
      a.play();
      a.crossFadeFrom(cur, f, false);
    } else if (!cur) {
      a.reset().play();
    } else if (once) {
      a.reset().play();
    }
    cur = a;
  };
  const st = { name: "", t: 0, dur: 0, tgt: null, prev: "", jumps: 0, z: null, ph: 0, sitK: 0, lieK: 0 };
  let sitK = 0, lieK = 0, tailK = 1, sadK = 0, hdA = 0, wagK = 0, wagT = 0;
  const HDS = +(qs.get("hds") || 1), WAGY = qs.get("wagax") === "y";
  const camV = new THREE.Vector3();
  const heading = (du, dv) => Math.atan2(du * E1[0] + dv * E2[0], du * E1[2] + dv * E2[2]);
  S = { ready: false, lastCmd: -1e9, cmdBy: "", name: () => st.name, enter, DV: null, out: false };
  const CFX = makeFx();
  let CFXO = { active: false, lift: 0, pitch: 0, spin: 0, head: 0, wag: 0, bubble: null };
  S.cfx = CFX;
  const bub = /* @__PURE__ */ (() => {
    let el = null, tt = 0;
    return (txt) => {
      if (!txt) {
        if (el && tt) {
          tt = 0;
          el.style.opacity = "0";
        }
        return;
      }
      if (!el) {
        el = document.createElement("div");
        el.id = "nybub";
        el.style.cssText = "position:fixed;z-index:60;pointer-events:none;transform:translate(-50%,-100%);padding:6px 14px;border-radius:14px;background:rgba(255,255,255,.92);color:#222;font:800 20px/1 Fixel,system-ui,sans-serif;box-shadow:0 4px 14px rgba(0,0,0,.35);transition:opacity .15s";
        document.body.appendChild(el);
      }
      el.textContent = txt;
      tt = 1;
      el.style.opacity = "1";
      try {
        const v = new THREE.Vector3(root.position.x, root.position.y + 0.5 * WPM, root.position.z).project(camera), r = ctx.renderer.domElement.getBoundingClientRect();
        if (v.z < 1) {
          el.style.left = r.left + (v.x * 0.5 + 0.5) * r.width + "px";
          el.style.top = r.top + (-v.y * 0.5 + 0.5) * r.height + "px";
        } else el.style.opacity = "0";
      } catch (e) {
      }
    };
  })();
  const hrV = new THREE.Vector3(), hrM = new THREE.Matrix4();
  let hrB = null;
  function hindR() {
    if (!hrB) {
      hrB = [];
      model.traverse((b) => {
        if (b.isBone) hrB.push(b);
      });
    }
    if (!hrB.length) return 0.2 * WPM;
    holder.updateMatrixWorld(true);
    hrM.copy(proc.matrixWorld).invert();
    let lo_ = 1e9, hi_ = -1e9;
    const p_ = hrB.map((b) => {
      hrV.setFromMatrixPosition(b.matrixWorld).applyMatrix4(hrM);
      lo_ = Math.min(lo_, hrV.y);
      hi_ = Math.max(hi_, hrV.y);
      return [hrV.y, hrV.z];
    });
    let z_ = 0;
    for (const q of p_) if (q[0] < lo_ + 0.18 * (hi_ - lo_)) z_ = Math.min(z_, q[1]);
    return S.hindR = clamp(-z_, 0.03 * WPM, 0.2 * WPM);
  }
  function fxApply() {
    const o = CFXO;
    if (!o.active && !proc.position.z && !o.bubble) {
      bub(null);
      return;
    }
    const a = Math.max(0, -o.pitch), r = a > 1e-3 && NAVFIX && !NOSKIN ? hindR() : 0.2 * WPM;
    proc.rotation.x += o.pitch;
    proc.position.y += o.lift * WPM + r * Math.sin(a);
    proc.position.z = -r * (1 - Math.cos(a));
    if (o.spin) holder.rotation.y += o.spin;
    bub(o.bubble);
    if (!o.active) proc.position.z = 0;
  }
  (window.__chatHooks = window.__chatHooks || []).push((login, text) => {
    try {
      if (!S || !S.ready) return;
      const k = parseCmd(text);
      if (!k || S.out && k !== "come") return;
      const nm = String(login || "?");
      if (st.name === "nout") {
        if (!graced()) {
          S.cmdBy = nm.slice(0, 24);
          S.back();
        }
        return;
      }
      if (k === "come") {
        S.cmdBy = nm.slice(0, 24);
        S.call();
        return;
      }
      if (k === "sit" || k === "lie" || k === "sleep") {
        const now = performance.now();
        if (now - (S._stT || 0) < 1e3) return;
        S._stT = now;
        if (NAVFIX && st.name === "nin") S.pend = k === "sit" ? "sit" : "lie";
        if (!/^(drive|walk|come|zoom|sit|lie|sniff|wait|look|scratch|hop)$/.test(st.name)) return;
        enter(k === "sit" ? "sit" : "lie");
        st.dur = k === "sit" ? 10 : k === "lie" ? 9 : 40;
        return;
      }
      CFX.push(k, nm, performance.now());
    } catch (e) {
    }
  });
  const EXITS = /^(nin|nout|dcome|dkick)$/;
  S.back = () => {
    if (st.name !== "nout") return false;
    enter(st.ph >= 3 && O[0] + P.u < DOOR.xin - 0.5 ? "nin" : "come");
    return true;
  };
  const graced = () => performance.now() - (S.kickAt || -1e9) < 2500;
  const ext = (n) => () => {
    if (NAVFIX && st.name === "nin") S.pend = n;
    if (S.out || st.name === "nin") return;
    if (st.name === "nout") {
      if (!graced()) S.back();
      return;
    }
    enter(n);
  };
  S.call = () => {
    if (S.out) enter("nin");
    else if (!S.back() && !EXITS.test(st.name)) enter("come");
  };
  S.kick = () => {
    S.kickAt = performance.now();
    if (NAVFIX && st.name === "nin") S.pend = "nout";
    if (!S.out && !EXITS.test(st.name)) enter("nout");
  };
  const WEIGHTS = { walk: 1.8, sniff: 1.1, sit: 2.8, lie: 2.2, zoom: 0.45, look: 1.4, hop: 0.6, scratch: 0.5 };
  function nextState() {
    if (obstacles().length && Math.hypot(P.u - SPOT[0], P.v - SPOT[1]) > 0.6 * WPM) return "walk";
    const w = Object.assign({}, WEIGHTS);
    if (st.prev === "zoom" || st.name === "zoom") w.zoom = 0;
    if (obstacles().length) w.zoom = 0;
    w[st.name] = 0;
    if (st.name === "walk") w.walk = 0.3;
    if (st.name === "lie") {
      w.walk = 2.5;
      w.zoom = 0;
      w.sit = 0;
    }
    if (SM && window.__ny) {
      const NYa = window.__ny;
      if (NYa.cover() > 0.35) w.shake = 7;
      if (NYa.level() > 0) {
        const dp = NYa.deepSpot(root.position.x, root.position.z, 9);
        if (dp) {
          w.dive = 1.8;
          st.dive = dp;
        }
      }
    }
    let s = Object.values(w).reduce((a, b) => a + b, 0), r = Math.random() * s;
    for (const [k, v] of Object.entries(w)) {
      if ((r -= v) <= 0) return k;
    }
    return "walk";
  }
  function enter(name) {
    if (S.pend && st.name === "nin" && name !== "nin") {
      name = S.pend;
      S.pend = null;
    }
    if (/^hop[AJSD]$/.test(st.name) && !/^(hop[AJSD]|wait|nout)$/.test(name) && !(name === "sit" && S.out)) return;
    st.prev = st.name;
    st.name = name;
    st.t = 0;
    gait = null;
    st.run = 0;
    if (name !== "zoom") S.zoomTry = 0;
    if (/^n(in|out)$/.test(st.prev) && !/^n(in|out)$/.test(name)) {
      CLIP.constant = 1e5;
      st.free = false;
      st.tgt2 = null;
      if (O[0] + P.u < DOOR.xcl + 0.5) {
        P.u = DOOR.xin - O[0];
        P.v = DOOR.z - O[2];
        P.sp = 0;
        NAV.kt = -9;
      }
    }
    switch (name) {
      case "walk": {
        let [u, v] = pick(P.u, P.v, 1.2 * WPM, 4 * WPM);
        if (obstacles().length && Math.hypot(u - SPOT[0], v - SPOT[1]) > 0.5 * WPM) {
          const aa = rnd(0, 6.283), dd = rnd(0.05, 0.3) * WPM;
          [u, v] = [SPOT[0] + Math.cos(aa) * dd, SPOT[1] + Math.sin(aa) * dd];
        }
        ;
        st.tgt = [u, v];
        st.dur = 40;
        play(A.walk, { ts: 1 });
        gait = { act: A.walk, v: V.walk };
        break;
      }
      case "sit":
        st.dur = rnd(4, 7);
        play(A.idle2 || A.idle);
        break;
      case "sniff":
        st.dur = rnd(3, 5);
        play(A.head || A.eat);
        break;
      case "look":
        st.dur = rnd(2, 3.5);
        play(A.idle2 || A.idle);
        break;
      // стоїть і розглядається
      case "hop":
        st.dur = 0.9;
        st.jumps = 0;
        play(A.jump, { once: true, ts: 1.25 });
        break;
      // радісний підстрибок на місці
      case "scratch":
        st.dur = rnd(1.6, 2.4);
        play(A.eat || A.idle2 || A.idle, { ts: 1.6 });
        break;
      // дрібне «чухання»/метушня головою
      case "lie":
        st.dur = rnd(6, 10);
        play(A.idle2 || A.idle);
        break;
      case "zoom": {
        let R = 0.85 * WPM;
        let c = null;
        if (WK) {
          const k0 = startCell(P.u, P.v), vis = k0 >= 0 ? reachFrom(k0) : null;
          for (const RR of [0.85 * MW, 0.6 * MW]) {
            R = RR;
            let bs = -9;
            for (let i = 0; i < 80 && (NAVFIX || !c) && vis; i++) {
              const th = rnd(0, 6.283), u = P.u + Math.cos(th) * R, v = P.v + Math.sin(th) * R;
              let ok = true;
              for (let q = 0; q < 32 && ok; q++) {
                const a = q * 0.19635, x = O[0] + u + Math.cos(a) * R, z = O[2] + v + Math.sin(a) * R, k = wkIdx(x, z);
                if (k < 0 || !vis[k] || WK.D[k] < RC + 0.05 * MW) ok = false;
              }
              if (ok) {
                const sc2 = NAVFIX ? Math.cos(heading(Math.sin(th), -Math.cos(th)) - P.yaw) : 0;
                if (!c || sc2 > bs) {
                  bs = sc2;
                  c = [u, v];
                }
              }
            }
            if (c) break;
          }
        } else for (let i = 0; i < 40 && !c; i++) {
          const u = rnd(lo[0] + R, hi[0] - R), v = rnd(lo[1] + R, hi[1] - R);
          if (!obsHit(u, v, R + 0.3)) c = [u, v];
        }
        if (!c && NAVFIX && WK && !S.zoomTry) {
          const far = pick(P.u, P.v, 1.5 * WPM, 4 * WPM);
          if (far) {
            S.zoomTry = 1;
            st.name = "walk";
            st.run = 1;
            st.tgt = far;
            st.dur = 40;
            play(A.gallop, { ts: 1 });
            gait = { act: A.gallop, v: V.gallop };
            return;
          }
        }
        S.zoomTry = 0;
        if (!c) {
          enter("sit");
          return;
        }
        st.z = { c, R, a: Math.atan2(P.v - c[1], P.u - c[0]) };
        st.dur = rnd(3.2, 5);
        st.ph = 0;
        play(A.gallop, { ts: 1 });
        gait = { act: A.gallop, v: V.gallop };
        break;
      }
      case "come": {
        camera.getWorldPosition(camV);
        const d = new THREE.Vector3();
        camera.getWorldDirection(d);
        const [cu, cv] = toUV(camV.x, camV.z), [du, dv] = toUV(d.x + O[0], d.z + O[2]);
        const L = Math.hypot(du, dv) || 1;
        let u = cu + du / L * 1.6 * WPM, v = cv + dv / L * 1.6 * WPM;
        if (WK) {
          const k0 = startCell(P.u, P.v), vis = k0 >= 0 ? reachFrom(k0) : null, cx = camV.x, cz = camV.z;
          const k1 = vis ? nearestFreeCell(O[0] + u, O[2] + v, (k) => vis[k] && Math.hypot(cellXZ(k)[0] - cx, cellXZ(k)[1] - cz) >= 0.9 * MW) : -1;
          if (k1 >= 0) {
            const c = cellXZ(k1);
            u = c[0] - O[0];
            v = c[1] - O[2];
          } else {
            enter("sit");
            return;
          }
        } else {
          u = clamp(u, lo[0], hi[0]);
          v = clamp(v, lo[1], hi[1]);
          if (obsHit(u, v, 0.4)) {
            [u, v] = pick(cu, cv, 1.2 * WPM, 2.5 * WPM);
          }
        }
        st.tgt = [u, v];
        st.dur = 12;
        st.jumps = 0;
        play(A.gallop, { ts: 1 });
        gait = { act: A.gallop, v: V.gallop };
        break;
      }
      case "dcome": {
        const D = S.DV;
        LB.u0 = -2.2 * WPM;
        P.u = -1.3 * WPM;
        P.v = D.vmid;
        P.yaw = heading(1, 0);
        P.sp = 0;
        P.w = 0;
        st.ph = 0;
        st.dur = 99;
        gait = null;
        root.visible = false;
        D.open();
        play(A.gallop, { ts: 1 });
        break;
      }
      case "dkick": {
        LB.u0 = -2.2 * WPM;
        st.ph = 0;
        st.dur = 99;
        gait = null;
        play(A.head || A.idle2 || A.idle);
        break;
      }
      case "nin": {
        st.free = true;
        st.ph = 0;
        st.dur = 99;
        st.t2 = 0;
        st.tgt2 = null;
        st.turn = st.prev === "nout";
        if (!st.turn) {
          P.u = DOOR.xout - O[0];
          P.v = DOOR.z - O[2];
          P.yaw = heading(1, 0);
        }
        P.sp = 0;
        P.w = 0;
        root.visible = true;
        S.fade = 0;
        S.out = false;
        CLIP.constant = -DOOR.xcl;
        st.tgt = [DOOR.xin - O[0], DOOR.z - O[2]];
        play(A.gallop, { ts: 1 });
        gait = { act: A.gallop, v: V.gallop };
        break;
      }
      case "nout": {
        LIFT.y = 0;
        st.free = false;
        st.ph = 0;
        st.dur = 99;
        st.t2 = 0;
        gait = null;
        play(A.head || A.idle2 || A.idle);
        break;
      }
      case "jump":
        st.dur = 0.95;
        play(A.jump, { once: true, ts: 1 });
        break;
      case "shake":
        st.dur = 1.5;
        st.spr = 0;
        st.fk = -1;
        play(A.idle2 || A.idle);
        break;
      case "dive": {
        const dp = st.dive || window.__ny && window.__ny.deepSpot(root.position.x, root.position.z, 9);
        if (!dp) {
          enter("sit");
          return;
        }
        st.tgt = snapFree([dp[0] - O[0], dp[1] - O[2]]);
        st.ph = 0;
        st.dur = 14;
        st.t2 = 0;
        st.spr = 0;
        play(A.gallop, { ts: 1 });
        gait = { act: A.gallop, v: V.gallop };
        break;
      }
      case "wait":
        st.dur = rnd(0.7, 1.4);
        play(A.idle);
        break;
      case "hopA": {
        st.ph = 0;
        st.t2 = 0;
        st.dur = 40;
        st.free = false;
        LIFT.y = 0;
        const h = S.hp;
        st.tgt = [h.tx - O[0], h.tz - O[2]];
        NAV.kt = -9;
        play(A.gallop, { ts: 1 });
        gait = { act: A.gallop, v: V.gallop };
        break;
      }
      case "hopJ": {
        const h = S.hp;
        startFlight(P.u, P.v, h.x - O[0], h.z - O[2], 0, h.y1, 0.62, true);
        st.dur = 99;
        break;
      }
      case "hopS": {
        st.free = true;
        st.ph = 0;
        st.t2 = 0;
        st.pose = Math.random() < 0.5 ? "sit" : "lie";
        st.dur = rnd(5, 9);
        LIFT.y = S.hp.y1;
        gait = null;
        P.sp = 0;
        play(A.land || A.idle2 || A.idle, { once: true, f: 0.1 });
        break;
      }
      case "hopD": {
        const h = S.hp;
        st.t2 = 0;
        st.ph = 0;
        st.free = true;
        st.dur = 99;
        gait = null;
        P.sp = 0;
        play(A.idle2 || A.idle);
        break;
      }
    }
  }
  const wrapA = (d) => Math.atan2(Math.sin(d), Math.cos(d));
  const turnTo = (yaw, dt, rate) => {
    rate = /^hop[AJSD]$/.test(st.name) ? Math.min(rate, 6) : Math.min(rate, Math.PI, Math.max(0.04, P.sp / (0.3 * WPM)));
    const d = wrapA(yaw - P.yaw), wT = clamp(d * 6, -rate, rate);
    P.w += clamp(wT - P.w, -rate * 6 * dt, rate * 6 * dt);
    {
      const ny_ = P.yaw + P.w * dt;
      if (st.free || bodyOK(P.u, P.v, ny_)) P.yaw = ny_;
      else P.w = 0;
    }
    return Math.abs(d);
  };
  const eyes = () => {
    const M = window.__camMode;
    return !!(M && M.get() === 4 && M.soft && M.soft());
  };
  const DK = /* @__PURE__ */ new Set(), DKEY = /^(Key[WASD]|Arrow(Up|Down|Left|Right))$/;
  const drvIn = () => {
    if (!DK.size) return null;
    if (!eyes()) {
      DK.clear();
      return null;
    }
    const k = (a, b) => DK.has(a) || DK.has(b) ? 1 : 0;
    return { f: k("KeyW", "ArrowUp") - k("KeyS", "ArrowDown"), t: k("KeyA", "ArrowLeft") - k("KeyD", "ArrowRight"), run: DK.has("Shift") };
  };
  addEventListener("keydown", (e) => {
    if (e.key === "Shift") {
      if (eyes()) DK.add("Shift");
      return;
    }
    if (!DKEY.test(e.code) || e.ctrlKey || e.metaKey || e.altKey || !eyes() || S.out) return;
    if (e.target && e.target.closest && e.target.closest("input,textarea,select")) return;
    DK.add(e.code);
    e.preventDefault();
    e.stopImmediatePropagation();
  }, true);
  addEventListener("keyup", (e) => {
    DK.delete(e.code);
    if (e.key === "Shift") DK.delete("Shift");
  }, true);
  addEventListener("blur", () => DK.clear());
  const driveStep = (d, dt) => {
    st.t = d ? 0 : st.t;
    const run = d && d.run && d.f > 0;
    const want = !d ? 0 : d.f > 0 ? (run ? 1.7 : 0.85) * MW : d.f < 0 ? -0.35 * MW : 0;
    P.sp += clamp(want - P.sp, -DEC * 0.5 * dt, ACC * dt);
    P.w += clamp((d ? d.t * 1.5 : 0) - P.w, -8 * dt, 8 * dt);
    const okAt = (u, v, y) => bodyOK(u, v, y);
    P.yaw += P.w * dt;
    if (Math.abs(P.sp) > 1e-3) {
      const fu = Math.sin(P.yaw), fz = Math.cos(P.yaw), s_ = P.sp * dt, du = (fu * E1[0] + fz * E1[2]) * s_, dv = (fu * E2[0] + fz * E2[2]) * s_;
      if (okAt(P.u + du, P.v + dv, P.yaw)) {
        P.u += du;
        P.v += dv;
      } else if (okAt(P.u + du, P.v, P.yaw)) P.u += du;
      else if (okAt(P.u, P.v + dv, P.yaw)) P.v += dv;
      else P.sp = 0;
    }
    const mv = Math.abs(P.sp) > 0.05 * MW || Math.abs(P.w) > 0.3, anim = !mv ? "idle" : P.sp > 1.2 * MW ? "gallop" : "walk";
    if (anim !== st.anim) {
      st.anim = anim;
      play(anim === "idle" ? A.idle : A[anim]);
    }
    gait = mv ? { act: A[anim], v: V[anim], back: P.sp < 0 } : null;
    if (!d && st.t > 6) enter("wait");
  };
  const steer = (du, dv) => {
    for (const o of obstacles()) {
      const ou = P.u - o.u, ov = P.v - o.v, d = Math.hypot(ou, ov), R = o.r + 0.1 * WPM;
      if (d < R) {
        const k = (R - d) / R;
        du += ou / (d || 1) * k * 2.5;
        dv += ov / (d || 1) * k * 2.5;
      }
    }
    if (WK) {
      camera.getWorldPosition(camV);
      if (!eyes()) {
        const ou = P.u - (camV.x - O[0]), ov = P.v - (camV.z - O[2]), d = Math.hypot(ou, ov), R = 1 * MW;
        if (d < R) {
          const k = (R - d) / R;
          du += ou / (d || 1) * k * 3;
          dv += ov / (d || 1) * k * 3;
        }
      }
    }
    return [du, dv];
  };
  const moveToSM = (tu, tv, spd, dt, rate, direct) => {
    let wp, rem;
    if (direct) {
      wp = [tu, tv];
      rem = Math.hypot(tu - P.u, tv - P.v);
    } else {
      const r = navWp(P.u, P.v, tu, tv);
      if (!r) {
        P.sp = Math.max(0, P.sp - DEC * dt);
        const x_ = O[0] + P.u, z_ = O[2] + P.v, d0 = wkD(x_, z_);
        if (d0 < RC + 0.1 * MW) {
          let bd = d0, bx = 0, bz = 0;
          for (let q = 0; q < 16; q++) {
            const th = q * 0.3927, d1 = wkD(x_ + Math.cos(th) * 0.25 * MW, z_ + Math.sin(th) * 0.25 * MW);
            if (d1 > bd + 0.01) {
              bd = d1;
              bx = Math.cos(th);
              bz = Math.sin(th);
            }
          }
          if (bx || bz) {
            turnTo(heading(bx, bz), dt, rate);
            const st_ = 0.35 * MW * dt, nu2 = P.u + bx * st_, nv2 = P.v + bz * st_;
            if (bodyOK(nu2, nv2, P.yaw)) {
              P.u = nu2;
              P.v = nv2;
              P.sp = 0.3 * MW;
            }
          }
        }
        return 0;
      }
      wp = r.wp;
      rem = r.rem;
    }
    if (rem < 1e-4) {
      P.sp = 0;
      return 0;
    }
    let du = wp[0] - P.u, dv = wp[1] - P.v;
    const dw = Math.hypot(du, dv) || 1;
    du /= dw;
    dv /= dw;
    [du, dv] = steer(du, dv);
    const L = Math.hypot(du, dv) || 1;
    du /= L;
    dv /= L;
    if (NAVFIX && !direct && !st.free) {
      const dy = wrapA(heading(du, dv) - P.yaw), sx = Math.sin(P.yaw), cz = Math.cos(P.yaw);
      if (Math.abs(dy) < 0.3) st.tq = 0;
      else if (!st.tq && Math.abs(dy) > 0.6 && !(bodyOK(P.u + sx * 0.2 * MW, P.v + cz * 0.2 * MW, P.yaw) && bodyOK(P.u + sx * 0.45 * MW, P.v + cz * 0.45 * MW, P.yaw))) st.tq = 1;
      if (st.tq) {
        P.w = 0;
        P.sp = Math.max(0, P.sp - 2 * DEC * dt);
        const ny4 = P.yaw + clamp(dy * 5, -3, 3) * dt;
        if (bodyOK(P.u, P.v, ny4)) P.yaw = ny4;
        else {
          const x_ = O[0] + P.u, z_ = O[2] + P.v, k = nearestFreeCell(x_, z_, (q) => WK.D[q] >= RB + ROFF + 0.5 * WK.cs);
          if (k >= 0) {
            const c = cellXZ(k), dx = c[0] - x_, dz = c[1] - z_, d = Math.hypot(dx, dz), m = Math.min(d, 0.6 * MW * dt);
            if (d > 0.02) {
              P.u += dx / d * m;
              P.v += dz / d * m;
            } else P.yaw = ny4;
          }
        }
        return rem;
      }
    }
    const err = turnTo(heading(du, dv), dt, rate);
    if (rem < 0.5 * WPM && err > 0.9 && !st.free) {
      P.sp = Math.max(0, P.sp - 2 * DEC * dt);
      const dy = wrapA(heading(du, dv) - P.yaw), ny2 = P.yaw + clamp(dy * 4, -2.2, 2.2) * dt;
      if (bodyOK(P.u, P.v, ny2)) P.yaw = ny2;
      P.w = 0;
      return rem;
    }
    const want = err > 1.15 ? 0.5 * spd : spd * (1 - 0.65 * clamp(err / 1.15, 0, 1)), brake = Math.sqrt(2 * DEC * Math.max(0, rem - 0.04 * WPM));
    P.sp += clamp(Math.min(want, brake) - P.sp, -DEC * dt, ACC * dt);
    const step = Math.min(rem, P.sp * dt), fu = Math.sin(P.yaw), fz = Math.cos(P.yaw), nu = P.u + fu * step, nv = P.v + fz * step;
    if (st.free || bodyOK(nu, nv, P.yaw)) {
      P.u = nu;
      P.v = nv;
      st.blk = 0;
    } else {
      P.sp *= 0.4;
      st.blk = (st.blk || 0) + dt;
      if (NAVFIX && st.blk > 0.1) {
        const dy = wrapA(heading(du, dv) - P.yaw), ny3 = P.yaw + clamp(dy * 4, -2.2, 2.2) * dt;
        P.w = 0;
        if (Math.abs(dy) > 0.05 && bodyOK(P.u, P.v, ny3)) {
          P.yaw = ny3;
          st.blk = Math.max(0.11, st.blk - dt);
        } else {
          const x_ = O[0] + P.u, z_ = O[2] + P.v, k = nearestFreeCell(x_, z_, (q) => WK.D[q] >= RB + ROFF + 0.5 * WK.cs);
          if (k >= 0) {
            const c = cellXZ(k), dx = c[0] - x_, dz = c[1] - z_, d = Math.hypot(dx, dz), m = Math.min(d, 0.5 * MW * dt);
            if (d > 0.02) {
              P.u += dx / d * m;
              P.v += dz / d * m;
              st.blk = Math.max(0.11, st.blk - dt);
            } else if (Math.abs(dy) > 0.05) {
              P.yaw = ny3;
              st.blk = Math.max(0.11, st.blk - dt);
            } else if (wkD(O[0] + nu, O[2] + nv) >= RC) {
              P.u = nu;
              P.v = nv;
              P.sp = Math.max(P.sp, 0.2 * MW);
              st.sq = 0.5;
              st.blk = 0.11;
            }
          }
        }
      }
    }
    return rem - step;
  };
  const moveTo = (tu, tv, spd, dt, rate = 5, direct = false) => {
    spd *= 1 - 0.42 * (S.wade || 0);
    if (WK) return moveToSM(tu, tv, spd, dt, rate, direct);
    let du = tu - P.u, dv = tv - P.v;
    const dist = Math.hypot(du, dv);
    if (dist < 1e-4) {
      P.sp = 0;
      return 0;
    }
    du /= dist;
    dv /= dist;
    [du, dv] = steer(du, dv);
    const L = Math.hypot(du, dv) || 1;
    du /= L;
    dv /= L;
    if (GR && gridHit(P.u + du * 3, P.v + dv * 3, 1.6)) {
      for (const k of [0.5, -0.5, 1, -1, 1.5, -1.5]) {
        const c = Math.cos(k), s_ = Math.sin(k), a = du * c - dv * s_, b = du * s_ + dv * c;
        if (!gridHit(P.u + a * 3, P.v + b * 3, 1.6)) {
          du = a;
          dv = b;
          break;
        }
      }
    }
    const err = turnTo(heading(du, dv), dt, rate);
    const want = err > 1.15 ? 0.5 * spd : spd * (1 - 0.65 * clamp(err / 1.15, 0, 1));
    const brake = Math.sqrt(2 * DEC * Math.max(0, dist - 0.04 * WPM));
    P.sp += clamp(Math.min(want, brake) - P.sp, -DEC * dt, ACC * dt);
    const pu0 = P.u, pv0 = P.v;
    const step = Math.min(dist, P.sp * dt);
    const fu = Math.sin(P.yaw), fz = Math.cos(P.yaw);
    P.u += (fu * E1[0] + fz * E1[2]) * step;
    P.v += (fu * E2[0] + fz * E2[2]) * step;
    for (const o of obstacles()) {
      const ou = P.u - o.u, ov = P.v - o.v, d = Math.hypot(ou, ov);
      if (d < o.r - 0.3 && d > 1e-3) {
        P.u = o.u + ou / d * (o.r - 0.3);
        P.v = o.v + ov / d * (o.r - 0.3);
      }
    }
    P.u = clamp(P.u, LB.u0, hi[0]);
    P.v = clamp(P.v, lo[1], hi[1]);
    if (GR && gridHit(P.u, P.v, 0.9)) {
      P.u = pu0;
      P.v = pv0;
      P.sp *= 0.5;
    }
    return dist - step;
  };
  const HOPBOX = { divan: [17, -5.5, 22.6, 2.6], krislo: [19.8, 4.8, 23.6, 8.2] };
  const LIFT = { y: 0 };
  const relH = (x, z) => {
    const k = window.__ny.cellOf(x, z);
    return k < 0 ? 99 : NYG.H[k] - NYG.floorY;
  };
  const flatAt = (x, z, r, lo_, hi_) => {
    for (let a = 0; a < 8; a++) {
      const h = relH(x + Math.cos(a * 0.785) * r, z + Math.sin(a * 0.785) * r);
      if (h < lo_ || h > hi_) return false;
    }
    const h0 = relH(x, z);
    return h0 >= lo_ && h0 <= hi_;
  };
  const seatCache = {};
  const pickSeat = (nm) => {
    if (!WK || !NYG) return null;
    const B2 = HOPBOX[nm];
    if (!B2) return null;
    const k0 = startCell(P.u, P.v);
    if (k0 < 0) return null;
    const vis = reachFrom(k0), cands = [];
    for (let x = B2[0]; x <= B2[2]; x += 0.2) for (let z = B2[1]; z <= B2[3]; z += 0.2) {
      const h = relH(x, z);
      if (h < 2.2 || h > 3.9 || !flatAt(x, z, 0.9, 2.2, 3.9)) continue;
      for (let a = 0; a < 16; a++) {
        const dx = Math.cos(a * 0.3927), dz = Math.sin(a * 0.3927);
        let de = -1;
        for (let d = 0.3; d <= 3.2; d += 0.2) {
          if (relH(x + dx * d, z + dz * d) < 0.5) {
            de = d;
            break;
          }
        }
        if (de < 1.1 || de > 2) continue;
        const tkd = de + 1.7, tx = x + dx * tkd, tz = z + dz * tkd;
        let clear = true;
        for (let d = de; d <= tkd; d += 0.2) if (relH(x + dx * d, z + dz * d) > 0.45) clear = false;
        if (!clear) continue;
        const ik = wkIdx(tx, tz);
        if (ik < 0 || !vis[ik] || wkD(tx, tz) < RC) continue;
        let hs = relH(x, z);
        for (const [ox_, oz_] of [[0.5, 0], [-0.5, 0], [0, 0.5], [0, -0.5]]) hs += relH(x + ox_, z + oz_);
        hs /= 5;
        cands.push({ nm, x, z, dx, dz, de, tx, tz, tkd, y1: hs - 0.1 });
      }
    }
    seatCache[nm] = cands.length;
    if (!cands.length) return null;
    return cands[Math.random() * cands.length | 0];
  };
  const hopStart = (tg) => {
    if (!SM || !WK || !NYG || S.out || !root.visible || /^(nin|nout|dcome|dkick|out|hop[AJSD])$/.test(st.name)) return false;
    let t = String(tg || "random").toLowerCase();
    if (/див/.test(t)) t = "divan";
    else if (/крісл|кресл/.test(t)) t = "krislo";
    const order = t === "divan" ? ["divan"] : t === "krislo" ? ["krislo"] : Math.random() < 0.5 ? ["divan", "krislo"] : ["krislo", "divan"];
    for (const nm of order) {
      const sp = pickSeat(nm);
      if (sp) {
        S.hp = sp;
        S.hopN = (S.hopN || 0) + 1;
        st.free = false;
        enter("hopA");
        return nm;
      }
    }
    return false;
  };
  const startFlight = (u0, v0, u1, v1, y0, y1, T, up) => {
    const dist = Math.hypot(u1 - u0, v1 - v0) || 1, de = S.hp.de, se = Math.min(0.8, Math.max(0.15, up ? (S.hp.tkd - de - 1) / S.hp.tkd : (de - 0.9) / S.hp.tkd)), need = Math.max(y0, y1) + 0.3;
    const A_ = Math.min(2.2, Math.max(0.8, (need - y0 - (y1 - y0) * se) / (4 * se * (1 - se))));
    st.fl = { t: 0, T, u0, v0, u1, v1, y0, y1, A: A_ };
    st.free = true;
    gait = null;
    P.sp = 0;
    P.w = 0;
    try {
      const c = A.jump.getClip().duration;
      play(A.jump, { once: true, ts: Math.max(0.5, c / T), f: 0.08 });
    } catch (e) {
      play(A.jump, { once: true });
    }
  };
  const flightStep = (dt) => {
    const f = st.fl;
    f.t += Math.min(dt, 1 / 30);
    const q = Math.min(1, f.t / f.T), e = q;
    P.u = f.u0 + (f.u1 - f.u0) * e;
    P.v = f.v0 + (f.v1 - f.v0) * e;
    LIFT.y = f.y0 + (f.y1 - f.y0) * e + 4 * f.A * q * (1 - q);
    return q >= 1;
  };
  const FK = (() => {
    const N = 260, pos = new Float32Array(N * 3).fill(-1e4), vel = new Float32Array(N * 3), life = new Float32Array(N), g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    const cv = document.createElement("canvas");
    cv.width = cv.height = 32;
    {
      const g2 = cv.getContext("2d"), rg = g2.createRadialGradient(16, 16, 1, 16, 16, 15);
      rg.addColorStop(0, "rgba(255,255,255,1)");
      rg.addColorStop(1, "rgba(255,255,255,0)");
      g2.fillStyle = rg;
      g2.fillRect(0, 0, 32, 32);
    }
    const m = new THREE.PointsMaterial({ color: 16185855, size: 0.13, map: new THREE.CanvasTexture(cv), sizeAttenuation: true, transparent: true, opacity: 0.95, depthWrite: false, alphaTest: 0.05 });
    const pts = new THREE.Points(g, m);
    pts.frustumCulled = false;
    pts.renderOrder = 1500;
    scene.add(pts);
    let head = 0, alive = 0;
    return {
      get alive() {
        return alive;
      },
      emit(x, y, z, n, sp, up_) {
        for (let i = 0; i < n; i++) {
          const j = head;
          head = (head + 1) % N;
          const a = Math.random() * 6.283, r = Math.random() * 0.7, v = sp * (0.4 + Math.random() * 0.8);
          pos[j * 3] = x + Math.cos(a) * r;
          pos[j * 3 + 1] = y + (Math.random() - 0.3) * 0.5;
          pos[j * 3 + 2] = z + Math.sin(a) * r;
          vel[j * 3] = Math.cos(a) * v;
          vel[j * 3 + 1] = up_ * (0.3 + Math.random());
          vel[j * 3 + 2] = Math.sin(a) * v;
          life[j] = 0.7 + Math.random() * 0.8;
        }
      },
      update(dt) {
        alive = 0;
        for (let j = 0; j < N; j++) {
          if (life[j] <= 0) continue;
          life[j] -= dt;
          if (life[j] <= 0) {
            pos[j * 3 + 1] = -1e4;
            continue;
          }
          alive++;
          vel[j * 3 + 1] -= 5.5 * dt;
          const dr = Math.exp(-1.6 * dt);
          vel[j * 3] *= dr;
          vel[j * 3 + 2] *= dr;
          pos[j * 3] += vel[j * 3] * dt;
          pos[j * 3 + 1] += vel[j * 3 + 1] * dt;
          pos[j * 3 + 2] += vel[j * 3 + 2] * dt;
          if (pos[j * 3 + 1] < root.position.y - 0.05 && life[j] < 1.2) {
            life[j] = Math.min(life[j], 0.15);
            vel[j * 3 + 1] = 0;
          }
        }
        g.attributes.position.needsUpdate = true;
      }
    };
  })();
  const PARTS = [["head", bone("Head")], ["fL", bone("FrontLowerLeg.L_end") || bone("FrontLowerLegL_end")], ["fR", bone("FrontLowerLeg.R_end") || bone("FrontLowerLegR_end")], ["bL", bone("BackLowerLeg.L_end") || bone("BackLowerLegL_end")], ["bR", bone("BackLowerLeg.R_end") || bone("BackLowerLegR_end")], ["tail", bone("Tail3")], ["body", bone("Body")], ["neck", bone("Neck2")]];
  const HL = { frames: 0, hitC: 0, hitR: 0, maxOver: 0, hops: 0 };
  const _v1 = new THREE.Vector3(), _v2 = new THREE.Vector3(), _v3 = new THREE.Vector3(), _qa = new THREE.Quaternion(), _qb = new THREE.Quaternion(), _qc = new THREE.Quaternion();
  const GAITS = { walk: { b: 0.64, off: [0, 0.5, 0.06, 0.56], lift: 0.2, Ls: 0.85 }, trot: { b: 0.5, off: [0, 0.5, 0.5, 0], lift: 0.26, Ls: 1 }, gallop: { b: 0.38, off: [0, 0.1, 0.52, 0.62], lift: 0.34, Ls: 1.15 } };
  const aimBone = (b, from, to, cur2) => {
    _v1.copy(to).sub(from).normalize();
    _v2.copy(cur2).sub(from).normalize();
    _qa.setFromUnitVectors(_v2, _v1);
    b.getWorldQuaternion(_qb);
    _qb.premultiply(_qa);
    if (b.parent) {
      b.parent.getWorldQuaternion(_qc);
      _qc.invert();
      _qb.premultiply(_qc);
    }
    b.quaternion.copy(_qb);
    b.updateWorldMatrix(false, true);
  };
  const legIK = (dt) => {
    if (!LEGS.length) return;
    const moving = gait && P.sp > 0.12 * WPM && (gait.act === A.walk || gait.act === A.gallop), tw = moving ? 1 : 0;
    GP.w += (tw - GP.w) * Math.min(1, dt * (moving ? 9 : 6));
    if (GP.w < 0.01) return;
    const lenL = LEGS[0].l1 + LEGS[0].l2, v = P.sp, vr = v / lenL, gn = vr < 1.5 ? "walk" : vr < 3 ? "trot" : "gallop", G = GAITS[gn];
    GP.name = gn;
    const hipH = LEGS[0].H0.y - LEGS[0].F0.y, drop = 0.07 * lenL, reach = 0.97 * lenL, hh = Math.max(0.3 * lenL, hipH - drop), Lmax = 2 * Math.sqrt(Math.max(1e-4, reach * reach - hh * hh)) * 0.92;
    const Ls = Math.min(Lmax, G.Ls * lenL * Math.min(1, 0.5 + 0.5 * Math.min(1, vr / 1.2))), fr = Math.min(5.5, Math.max(0.3, v * G.b / Ls));
    GP.f = fr;
    GP.ph = (GP.ph + fr * dt) % 1;
    GP.drop = drop * GP.w;
    const dropTot = GP.drop + 0.012 * lenL * GP.w * (1 + Math.cos(4 * Math.PI * GP.ph)) * (gn === "walk" ? 0.7 : 1);
    holder.position.y -= dropTot;
    holder.updateWorldMatrix(true, true);
    LEGS.forEach((L, i) => {
      const u = (GP.ph + G.off[i]) % 1;
      let dz, dy = 0;
      if (u < G.b) {
        dz = Ls / 2 - Ls * (u / G.b);
      } else {
        const s_ = (u - G.b) / (1 - G.b), e = 0.5 - 0.5 * Math.cos(Math.PI * s_);
        dz = -Ls / 2 + Ls * e;
        dy = G.lift * lenL * Math.sin(Math.PI * s_);
      }
      const tgt = _v3.set(L.F0.x, L.F0.y + dy + dropTot / Math.max(0.01, holder.scale.y), L.F0.z + dz);
      holder.localToWorld(tgt);
      const hw = L.U.getWorldPosition(new THREE.Vector3()), tw_ = tgt.clone();
      const hl = holder.worldToLocal(hw.clone());
      const toT = tw_.clone().sub(hw);
      let d = toT.length();
      const dmax = (L.l1 + L.l2) * 0.999, dmin = Math.abs(L.l1 - L.l2) + 1e-3;
      if (d > dmax) {
        toT.setLength(dmax);
        d = dmax;
        tw_.copy(hw).add(toT);
      } else if (d < dmin) {
        d = dmin;
      }
      const dirT = toT.clone().normalize(), a = (L.l1 * L.l1 - L.l2 * L.l2 + d * d) / (2 * d), hgt = Math.sqrt(Math.max(0, L.l1 * L.l1 - a * a));
      const poleW = L.pole.clone().transformDirection(holder.matrixWorld);
      poleW.addScaledVector(dirT, -poleW.dot(dirT)).normalize();
      const K = hw.clone().addScaledVector(dirT, a).addScaledVector(poleW, hgt);
      const q0U = L.U.quaternion.clone(), q0L = L.Lw.quaternion.clone();
      aimBone(L.U, hw, K, L.Lw.getWorldPosition(new THREE.Vector3()));
      aimBone(L.Lw, K, tw_, L.E.getWorldPosition(new THREE.Vector3()));
      if (GP.w < 0.999) {
        L.U.quaternion.copy(q0U).slerp(L.U.quaternion, GP.w);
        L.Lw.quaternion.copy(q0L).slerp(L.Lw.quaternion, GP.w);
        L.U.updateWorldMatrix(false, true);
      }
    });
  };
  function update(dt) {
    if (S.entT && S.out && st.name === "out" && performance.now() > S.entT && document.documentElement.classList.contains("ready")) {
      S.entT = 0;
      enter("nin");
    }
    if (/^n(in|out)$/.test(st.name) && !S.hold) {
      const x_ = O[0] + P.u, z_ = O[2] + P.v;
      if (S._xs !== st.name) {
        S._xs = st.name;
        S._xa = [x_, z_];
        S._xi = 0;
        S._xt = 0;
      }
      S._xt += dt;
      if (Math.hypot(x_ - S._xa[0], z_ - S._xa[1]) > 0.1 * MW) {
        S._xa = [x_, z_];
        S._xi = 0;
      } else S._xi += dt;
      if (S._xi > 8 || S._xt > 90) {
        S._xs = null;
        S.exitResets = (S.exitResets || 0) + 1;
        P.sp = 0;
        gait = null;
        if (st.name === "nin") enter("wait");
        else {
          root.visible = false;
          S.out = true;
          st.name = "out";
          st.free = false;
          CLIP.constant = 1e5;
        }
      }
    } else S._xs = null;
    if (/^(walk|come|zoom)$/.test(st.name) && P.sp < 0.02 * WPM) {
      S._hg = (S._hg || 0) + dt;
      if (S._hg > 8) {
        S._hg = 0;
        S.hangResets = (S.hangResets || 0) + 1;
        P.sp = 0;
        NAV.kt = -9;
        gait = null;
        enter("wait");
      }
    } else S._hg = 0;
    if (WK && !S.out && /^(walk|wait)$/.test(st.name)) {
      const x_ = O[0] + P.u, z_ = O[2] + P.v;
      if (!S._a || Math.hypot(x_ - S._a[0], z_ - S._a[1]) > 0.25 * MW) {
        S._a = [x_, z_];
        S._at = 0;
      } else {
        S._at += dt;
        if (S._at > 8) {
          S._at = 0;
          const k_ = nearestFreeCell(x_, z_, (q) => {
            const c = cellXZ(q);
            return Math.hypot(c[0] - x_, c[1] - z_) > 1.5 * MW;
          });
          if (k_ >= 0) {
            const c = cellXZ(k_);
            P.u = c[0] - O[0];
            P.v = c[1] - O[2];
            P.sp = 0;
            NAV.kt = -9;
            S.unstuck = (S.unstuck || 0) + 1;
            S._a = null;
            enter("walk");
          }
        }
      }
    } else S._a = null;
    if (WK && !S.out) VIS.set(vkey(O[0] + P.u, O[2] + P.v), (VIS.get(vkey(O[0] + P.u, O[2] + P.v)) || 0) + dt);
    st.t += dt;
    if (S.hold) st.t = 0;
    {
      const still_ = !S.out && root.visible && /^(sit|lie|wait|look|sniff|scratch|hop)$/.test(st.name);
      if (CFX.q.length && !CFX.cur && !S.out && /^(walk|zoom)$/.test(st.name)) enter("wait");
      if (CFX.cur && !still_) CFX.abort();
      CFXO = CFX.step(dt, still_, performance.now());
      if (CFXO.active && still_) st.t = Math.max(0, st.t - dt);
    }
    if (!gait && P.sp > 0.01) {
      P.sp = Math.max(0, P.sp - DEC * 0.6 * dt);
      const fu = Math.sin(P.yaw), fz = Math.cos(P.yaw);
      if (WK) {
        const nu = P.u + fu * P.sp * dt, nv = P.v + fz * P.sp * dt;
        if (bodyOK(nu, nv, P.yaw)) {
          P.u = nu;
          P.v = nv;
        } else P.sp = 0;
      } else {
        P.u = clamp(P.u + (fu * E1[0] + fz * E1[2]) * P.sp * dt, LB.u0, hi[0]);
        P.v = clamp(P.v + (fu * E2[0] + fz * E2[2]) * P.sp * dt, lo[1], hi[1]);
      }
    }
    const wasSit = st.name === "sit", wasLie = st.name === "lie";
    if (WK) {
      const x_ = O[0] + P.u, z_ = O[2] + P.v;
      if (st.sq > 0) st.sq -= dt;
      const bad_ = NAVFIX && !st.free && !(st.sq > 0) && !bodyOK(P.u, P.v, P.yaw);
      if ((wkD(x_, z_) < RC * 0.8 || bad_) && !st.free) {
        const k = nearestFreeCell(x_, z_, bad_ ? (q) => WK.D[q] >= RB + ROFF + 0.5 * WK.cs : void 0);
        if (k >= 0) {
          const c = cellXZ(k), dx = c[0] - x_, dz = c[1] - z_, d = Math.hypot(dx, dz) || 1, m = Math.min(d, 0.9 * MW * dt);
          P.u += dx / d * m;
          P.v += dz / d * m;
        }
      }
      if ((st.blk || 0) > 1.5) {
        st.blk = 0;
        if (st.name === "hopA" || NAVFIX && st.name === "nout") NAV.kt = -9;
        else if (st.name !== "wait") enter("wait");
      }
    }
    {
      const d = drvIn();
      if (d && !S.out && root.visible && !EXITS.test(st.name) && !/^hop[AJD]$/.test(st.name) && st.name !== "drive") {
        enter(st.name === "hopS" ? "hopD" : "drive");
        st.anim = "";
      }
    }
    switch (st.name) {
      case "drive":
        driveStep(drvIn(), dt);
        break;
      case "walk": {
        if (obstacles().length && Math.hypot(st.tgt[0] - SPOT[0], st.tgt[1] - SPOT[1]) > 0.5 * WPM + 0.01 && performance.now() - (S.retgT || 0) > 1500) {
          S.retgT = performance.now();
          enter("walk");
          break;
        }
        const left = moveTo(st.tgt[0], st.tgt[1], st.run ? Math.min(1.9 * WPM, 1.6 * V.gallop) : Math.min(0.75 * WPM, 2 * V.walk), dt, st.run ? 7 : 4.5);
        if (left < 0.2 * WPM && P.sp < 0.6 * WPM) enter(st.run ? "zoom" : Math.random() < 0.35 ? "wait" : nextState());
        break;
      }
      case "sit":
      case "lie":
      case "sniff":
      case "wait":
      case "look":
      case "scratch":
      case "hop":
        if (st.t > st.dur) enter(st.name === "wait" ? "walk" : nextState());
        break;
      case "zoom": {
        const z = st.z, spd = Math.min(2.4 * WPM, 1.8 * V.gallop), w = spd / z.R;
        z.a += w * dt;
        const tu = z.c[0] + Math.cos(z.a + 0.25) * z.R, tv = z.c[1] + Math.sin(z.a + 0.25) * z.R;
        moveTo(tu, tv, spd, dt, 9, true);
        if (st.t > st.dur) enter("wait");
        break;
      }
      case "come": {
        const left = moveTo(st.tgt[0], st.tgt[1], Math.min(2 * WPM, 1.7 * V.gallop), dt, 8);
        if (left < 0.12 * WPM) {
          camera.getWorldPosition(camV);
          const [cu, cv] = toUV(camV.x, camV.z);
          const dd = heading(cu - P.u, cv - P.v);
          turnTo(dd, dt, 10);
          if (st.t > 0.05) {
            enter("jump");
            st.jumps = 1;
          }
        } else if (st.t > st.dur) enter("sit");
        break;
      }
      case "dcome": {
        const D = S.DV;
        if (st.ph === 0) {
          if (D.t > 0.25) root.visible = true;
          gait = { act: A.gallop, v: V.gallop };
          if (D.t >= 1) {
            st.ph = 1;
            st.tgt = [SPOT[0], SPOT[1]];
          } else {
            P.sp = 0;
            gait = null;
          }
        }
        if (st.ph === 1) {
          gait = { act: A.gallop, v: V.gallop };
          const left = moveTo(st.tgt[0], st.tgt[1], Math.min(2 * WPM, 1.7 * V.gallop), dt, 8);
          if (P.u > 2 * WPM) LB.u0 = lo[0];
          if (left < 0.12 * WPM) {
            st.ph = 2;
            st.t2 = 0;
            gait = null;
            play(A.jump, { once: true, ts: 1 });
          }
        } else if (st.ph === 2) {
          st.t2 += dt;
          P.sp = Math.max(0, P.sp - DEC * dt);
          if (st.t2 > 1) {
            D.close();
            st.ph = 3;
          }
        } else if (st.ph === 3) {
          if (D.isClosed()) {
            S.out = false;
            enter("walk");
          }
        }
        break;
      }
      case "dkick": {
        const D = S.DV, vm = D.vmid;
        if (st.ph === 0) {
          P.sp = Math.max(0, P.sp - DEC * dt);
          if (st.t > 1.8) {
            st.ph = 1;
            st.tgt = [0.5 * WPM, vm];
            play(A.walk, { ts: 0.6 });
          }
        }
        if (st.ph === 1) {
          gait = { act: A.walk, v: V.walk };
          const left = moveTo(st.tgt[0], st.tgt[1], 0.6 * V.walk, dt, 3);
          if (left < 0.15 * WPM && P.sp < 0.3 * WPM) {
            st.ph = 2;
            st.t2 = 0;
            gait = null;
            play(A.head || A.idle2 || A.idle);
          }
        } else if (st.ph === 2) {
          st.t2 += dt;
          P.sp = Math.max(0, P.sp - DEC * dt);
          turnTo(heading(1, 0), dt, 3);
          if (st.t2 > 1.1) {
            st.ph = 3;
            st.t2 = 0;
            D.open();
          }
        } else if (st.ph === 3) {
          st.t2 += dt;
          turnTo(heading(-1, 0), dt, 3);
          if (D.t >= 1 && st.t2 > 0.7) {
            st.ph = 4;
            play(A.walk, { ts: 0.6 });
            gait = { act: A.walk, v: V.walk };
          }
        } else if (st.ph === 4) {
          gait = { act: A.walk, v: V.walk };
          const left = moveTo(-1.4 * WPM, vm, 0.6 * V.walk, dt, 3);
          if (P.u < -0.6 * WPM && D.dir !== -1) D.close();
          if (left < 0.15 * WPM) {
            st.ph = 5;
            gait = null;
          }
        } else if (st.ph === 5) {
          if (D.isClosed()) {
            root.visible = false;
            S.out = true;
            st.name = "out";
            P.sp = 0;
          }
        }
        break;
      }
      case "nin": {
        if (st.turn) {
          const d = wrapA(heading(1, 0) - P.yaw);
          P.yaw += clamp(d, -3.5 * dt, 3.5 * dt);
          P.sp = 0;
          P.w = 0;
          if (Math.abs(d) < 0.2) st.turn = false;
          break;
        }
        if (st.ph === 0) {
          gait = { act: A.gallop, v: V.gallop };
          const left = moveTo(st.tgt[0], st.tgt[1], Math.min(1.5 * WPM, 1.2 * V.gallop), dt, 8, true);
          if (left < 0.15 * WPM) {
            st.ph = 1;
            st.free = false;
            CLIP.constant = 1e5;
            NAV.kt = -9;
          }
        } else if (st.ph === 1) {
          camera.getWorldPosition(camV);
          const d = new THREE.Vector3();
          camera.getWorldDirection(d);
          let tx = camV.x + d.x * 1.7 * MW, tz = camV.z + d.z * 1.7 * MW;
          const k0 = startCell(P.u, P.v), vis = k0 >= 0 ? reachFrom(k0) : null, cx = camV.x, cz = camV.z;
          if (!st.tgt2) {
            const k1 = vis ? nearestFreeCell(tx, tz, (k) => vis[k] && Math.hypot(cellXZ(k)[0] - cx, cellXZ(k)[1] - cz) >= 0.9 * MW) : -1;
            st.tgt2 = k1 >= 0 ? [cellXZ(k1)[0] - O[0], cellXZ(k1)[1] - O[2]] : [P.u, P.v];
          }
          gait = { act: A.gallop, v: V.gallop };
          const left = moveTo(st.tgt2[0], st.tgt2[1], Math.min(1.8 * WPM, 1.5 * V.gallop), dt, 8);
          if (left < 0.12 * WPM && P.sp < 0.5 * WPM || st.t > 14) {
            st.ph = 2;
            st.t2 = 0;
            gait = null;
            play(A.idle2 || A.idle);
          }
        } else {
          st.t2 += dt;
          P.sp = Math.max(0, P.sp - DEC * dt);
          camera.getWorldPosition(camV);
          turnTo(heading(camV.x - O[0] - P.u, camV.z - O[2] - P.v), dt, 6);
          wagK += (1 - wagK) * Math.min(1, dt * 6);
          if (st.t2 > 1.6) {
            st.tgt2 = null;
            enter("hop");
          }
        }
        break;
      }
      case "nout": {
        if (st.ph === 0) {
          P.sp = Math.max(0, P.sp - DEC * dt);
          if (st.t > 1.8) {
            st.ph = 1;
            play(A.walk, { ts: 0.6 });
          }
        } else if (st.ph === 1) {
          const far_ = NAVFIX && Math.hypot(DOOR.xin + 2 - O[0] - P.u, DOOR.z - O[2] - P.v) > 0.35 * WPM;
          gait = far_ ? { act: A.gallop, v: V.gallop } : { act: A.walk, v: V.walk };
          const left = moveTo(DOOR.xin + 2 - O[0], DOOR.z - O[2], far_ ? Math.min(0.6 * WPM, 1.2 * V.gallop) : 0.6 * V.walk, dt, far_ ? 4.5 : 3);
          if (left < 0.15 * WPM && P.sp < 0.3 * WPM) {
            st.ph = 2;
            st.t2 = 0;
            gait = null;
            play(A.head || A.idle2 || A.idle);
          }
        } else if (st.ph === 2) {
          st.t2 += dt;
          P.sp = Math.max(0, P.sp - DEC * dt);
          turnTo(heading(-1, 0), dt, 3);
          if (st.t2 > 0.9) {
            st.ph = 3;
            st.t2 = 0;
            st.free = true;
            CLIP.constant = -DOOR.xcl;
            gait = { act: A.walk, v: V.walk };
            play(A.walk, { ts: 0.6 });
          }
        } else if (st.ph === 3) {
          gait = { act: A.walk, v: V.walk };
          const left = moveTo(DOOR.xin - 1.6 - O[0], DOOR.z - O[2], NAVFIX ? Math.min(0.75 * WPM, 2 * V.walk) : 0.6 * V.walk, dt, 3, true);
          if (O[0] + P.u < DOOR.xin - 1.6 - 0.1) {
            st.ph = 4;
            st.t2 = 0;
            gait = null;
            P.sp = 0;
            play(A.head || A.idle2 || A.idle);
          }
        } else if (st.ph === 4) {
          st.t2 += dt;
          turnTo(heading(1, 0), dt, 3.5);
          if (st.t2 > 1.3) {
            st.ph = 5;
            st.t2 = 0;
            gait = { act: A.walk, v: V.walk };
            play(A.walk, { ts: 0.6 });
          }
        } else if (st.ph === 5) {
          gait = { act: A.walk, v: V.walk };
          const left = moveTo(DOOR.xout - O[0], DOOR.z - O[2], NAVFIX ? Math.min(0.75 * WPM, 2 * V.walk) : 0.7 * V.walk, dt, 3, true);
          if (O[0] + P.u < DOOR.xcl - 0.7) {
            root.visible = false;
            S.out = true;
            st.name = "out";
            st.free = false;
            CLIP.constant = 1e5;
            P.sp = 0;
            gait = null;
          }
        }
        break;
      }
      case "shake": {
        const NYa = window.__ny;
        if (NYa && st.t - (st.spr || 0) > 0.12) {
          st.spr = st.t;
          NYa.spray(root.position.x, root.position.y + HW * 0.55, root.position.z, 6, 3.4);
        }
        if (st.t > st.dur) {
          if (NYa) NYa.setCover(0);
          enter(nextState());
        }
        break;
      }
      case "dive": {
        const NYa = window.__ny;
        if (st.ph === 0) {
          gait = { act: A.gallop, v: V.gallop };
          const left = moveTo(st.tgt[0], st.tgt[1], Math.min(1.8 * WPM, 1.5 * V.gallop), dt, 8);
          if (left < 0.2 * WPM) {
            st.ph = 1;
            st.t2 = 0;
            gait = null;
            play(A.jump, { once: true, ts: 1 });
          } else if (st.t > st.dur) enter("sit");
        } else {
          st.t2 += dt;
          P.sp = Math.max(0, P.sp - DEC * dt);
          if (!st.spr && st.t2 > 0.35) {
            st.spr = 1;
            if (NYa) {
              NYa.spray(root.position.x, root.position.y + HW * 0.3, root.position.z, 80, 5);
              NYa.stamp(root.position.x, root.position.z, 1, 0.16);
              NYa.addCover(0.7);
            }
          }
          if (st.t2 > 1.3) enter("shake");
        }
        break;
      }
      case "hopA": {
        const h = S.hp;
        if (st.ph === 0) {
          const left = moveTo(st.tgt[0], st.tgt[1], Math.min(1.5 * WPM, 1.2 * V.gallop), dt, 8);
          if (left < 0.15 * WPM) {
            st.ph = 1;
            st.t2 = 0;
            gait = null;
            play(A.idle);
          } else if (st.t > st.dur) {
            LIFT.y = 0;
            enter("wait");
          }
        } else {
          st.t2 += dt;
          P.sp = Math.max(0, P.sp - DEC * dt);
          const err = turnTo(heading(h.x - O[0] - P.u, h.z - O[2] - P.v), dt, 9);
          LIFT.y = -0.25 * Math.min(1, st.t2 / 0.3);
          if (st.t2 > 0.35 && err < 0.12 || st.t2 > 1.5) {
            enter("hopJ");
          }
        }
        break;
      }
      case "hopJ": {
        const h = S.hp;
        if (flightStep(dt)) {
          LIFT.y = h.y1;
          P.u = h.x - O[0];
          P.v = h.z - O[2];
          HL.hops++;
          enter("hopS");
        }
        break;
      }
      case "hopS": {
        const h = S.hp;
        st.t2 += dt;
        P.sp = 0;
        const outYaw = heading(h.dx, h.dz);
        turnTo(outYaw, dt, 4);
        if (st.ph === 0 && st.t2 > 0.7) st.ph = 1;
        if (st.t > st.dur && Math.abs(wrapA(outYaw - P.yaw)) < 0.3) {
          enter("hopD");
        }
        break;
      }
      case "hopD": {
        const h = S.hp;
        st.t2 += dt;
        if (st.ph === 0) {
          LIFT.y = h.y1 - 0.2 * Math.min(1, st.t2 / 0.35);
          if (st.t2 > 0.45) {
            st.ph = 1;
            startFlight(P.u, P.v, h.tx - O[0], h.tz - O[2], h.y1 - 0.2, 0, 0.55, false);
          }
        } else if (flightStep(dt)) {
          LIFT.y = 0;
          P.u = h.tx - O[0];
          P.v = h.tz - O[2];
          st.free = false;
          NAV.kt = -9;
          S.hpLand = performance.now();
          enter("wait");
        }
        break;
      }
      case "jump": {
        camera.getWorldPosition(camV);
        const [cu, cv] = toUV(camV.x, camV.z);
        turnTo(heading(cu - P.u, cv - P.v), dt, 10);
        if (st.t > st.dur) {
          if (st.jumps < 3) {
            st.jumps++;
            st.t = 0;
            A.jump.reset().play();
          } else {
            enter("sit");
          }
        }
        break;
      }
    }
    const kS = st.name === "sit" || st.name === "hopS" && st.ph === 1 && st.pose === "sit" ? 1 : 0, kL = st.name === "lie" || st.name === "hopS" && st.ph === 1 && st.pose === "lie" ? 1 : 0;
    if (gait) {
      const dur_ = gait.act.getClip().duration;
      gait.act.setEffectiveTimeScale(Math.min(clamp(Math.abs(P.sp) / gait.v, 0.2, 2.5), 0.12 * dur_ / Math.max(dt, 1e-3)) * (gait.back ? -1 : 1));
    }
    sitK += ((CFXO.active ? 0 : kS) - sitK) * Math.min(1, dt * 5);
    lieK += ((CFXO.active ? 0 : kL) - lieK) * Math.min(1, dt * 5);
    mixer.update(dt);
    if (S.DV) S.DV.update(dt);
    adj.clear();
    sadK += ((st.name === "dkick" && st.ph < 4 || st.name === "nout" && st.ph < 4 ? 1 : 0) - sadK) * Math.min(1, dt * 4);
    if (sadK > 0.01) {
      setAdj(B.neck, 0.55 * sadK, 0, 0);
      setAdj(B.head, 0.35 * sadK, 0, 0);
    }
    {
      camera.getWorldPosition(camV);
      const dC = Math.hypot(camV.x - O[0] - P.u, camV.z - O[2] - P.v) / MW, idle = P.sp < 0.3 * WPM && /^(sit|look|wait|sniff|scratch|lie|hop)$/.test(st.name);
      const rel = dC < 2 && idle ? clamp(wrapA(heading(camV.x - O[0] - P.u, camV.z - O[2] - P.v) - P.yaw), -1, 1) : 0;
      hdA += (rel - hdA) * Math.min(1, dt * 4);
      if (Math.abs(hdA) > 0.01) setAdj(B.head, 0, 0, hdA * HDS);
      wagK += ((st.name === "nin" && st.ph === 2 || CFXO.wag ? 1 : 0) - wagK) * Math.min(1, dt * 3);
      if (wagK > 0.02) {
        wagT += dt;
        setAdj(B.t1, TAIL.x, 0, Math.sin(wagT * 15) * 0.45 * wagK);
      }
      const now_ = performance.now();
      S.dC = dC;
      if (dC < 0.9 && !eyes() && !(NAVFIX && (st.name === "zoom" || st.run)) && !/^(sit|lie|nin|nout|out|shake|dive|jump|come|dcome|dkick|hopA|hopJ|hopS|hopD)$/.test(st.name) && now_ - (S.seatT || 0) > 1e4) {
        S.seatT = now_;
        enter("sit");
      } else if (!S.selfT) S.selfT = now_ + rnd(45e3, 8e4);
      else if (now_ > S.selfT) {
        S.selfT = now_ + rnd(45e3, 8e4);
        if (dC < 5 && dC > 1.6 && /^(sit|look|wait|sniff|lie)$/.test(st.name) && !S.out) enter("come");
      }
      if (!S.hopT) S.hopT = now_ + rnd(6e4, 12e4);
      else if (now_ > S.hopT) {
        S.hopT = now_ + rnd(6e4, 12e4);
        if (dC > 1.2 && /^(sit|look|wait|sniff|lie|scratch)$/.test(st.name) && !S.out) hopStart("random");
      }
    }
    if (GP.w > 0.02) {
      const nod = Math.sin(2 * Math.PI * 2 * GP.ph + 1) * (GP.name === "gallop" ? 0.09 : 0.05) * GP.w;
      setAdj(B.neck, nod * 0.6, 0, 0);
      setAdj(B.head, nod, 0, 0);
    }
    if (CFXO.head) {
      const e_ = adj.get(B.head);
      if (e_) e_.x += CFXO.head;
      else setAdj(B.head, CFXO.head, 0, 0);
    }
    const wz_ = NAVFIX && wagK > 0.02 ? Math.sin(wagT * 15) * wagK : 0, wy_ = WAGY ? wz_ : 0, wzz_ = WAGY ? 0 : wz_;
    setAdj(B.t1, TAIL.x, wy_ * 0.45, wzz_ * 0.45);
    setAdj(B.t2, TAIL.t2, wy_ * 0.35, wzz_ * 0.35);
    setAdj(B.t3, TAIL.t3, wy_ * 0.3, wzz_ * 0.3);
    applyAdj();
    for (const [b, q0] of tailRef) {
      const qc = tailCurl.get(b);
      const an = b.quaternion.angleTo(qc);
      if (an > TAIL_LIM) b.quaternion.copy(qc).slerp(b.quaternion, TAIL_LIM / an);
    }
    if (!NMODEL) {
      if (B.earL) B.earL.scale.setScalar(0.8);
      if (B.earR) B.earR.scale.setScalar(0.8);
    }
    if (!NMODEL) {
      if (B.head) B.head.scale.set(1, 1, 1);
    }
    toW(P.u, P.v, root.position);
    holder.rotation.y = P.yaw;
    const kk = Math.max(sitK, lieK);
    if (NOSKIN) {
      procUpdate(dt);
      return;
    }
    if (kk > 0.01) {
      holder.updateMatrixWorld(true);
      applyPose(sitK, lieK);
    }
    holder.position.y = -(CFG.sit.drop * sitK + CFG.lie.drop * lieK) * sc;
    if (NAVFIX) {
      proc.rotation.set(0, 0, 0);
      proc.position.set(0, 0, 0);
      fxApply();
      if (wagK > 0.02) holder.rotation.y += Math.sin(wagT * 15) * 0.05 * wagK;
    }
    if (LEGS.length && kk < 0.05) {
      try {
        legIK(dt);
      } catch (e) {
        if (!S._ikw) {
          S._ikw = 1;
          console.warn("legIK", e);
        }
      }
    } else GP.w = 0;
    if (NMODEL && hasSkin) holder.scale.set(1, 1, 1);
  }
  S.wade = 0;
  S.wph = 0;
  const COVER = { value: 0 }, DIM = { value: new THREE.Vector3(1, 1, 1) };
  let dogY = FY, pAcc = 0, pSide = 1, wobPatched = false;
  const patchDog = () => {
    const OC = window.__nyOcc;
    if (!OC || wobPatched) return;
    wobPatched = true;
    const patchMat = (m) => {
      const prev = m.onBeforeCompile;
      m.onBeforeCompile = (sh2, r) => {
        if (prev) prev.call(m, sh2, r);
        for (const k of ["tH", "uO", "uC", "uN", "uCam"]) sh2.uniforms[k] = OC.U[k];
        sh2.uniforms.uCover = COVER;
        sh2.uniforms.uNear = NEAR;
        sh2.uniforms.uDim = DIM;
        sh2.uniforms.uXin = { value: DOOR.xcl - 0.4 };
        sh2.vertexShader = sh2.vertexShader.replace("void main() {", "varying vec3 vNyW; varying float vNyN;\nvoid main() {").replace("#include <project_vertex>", "#include <project_vertex>\nvNyW = (modelMatrix * vec4(transformed, 1.0)).xyz; vNyN = normalize(mat3(modelMatrix) * normal).y;");
        sh2.fragmentShader = sh2.fragmentShader.replace("void main() {", OC.glsl.replace("h - p.y", "h - p.y - 0.5").replace("vec3 p = mix(uCam, P, t);", "vec3 p = mix(uCam, P, t); if (length(p - P) < 1.4) continue; /* pes18: блок поруч (<~0.24 м) з фрагментом не різе пса: смуги/блоки на тілі */") + "\nuniform float uCover, uNear, uXin; uniform vec3 uDim; varying vec3 vNyW; varying float vNyN;\nvoid main() {\nif (uNear < 0.999 && fract(sin(dot(floor(gl_FragCoord.xy), vec2(12.9898, 78.233))) * 43758.5453) > uNear) discard;\n" + (qs.get("nyocc") === "0" ? "" : "if (vNyW.x > uXin && nyOcc(vNyW) > 0.93) discard;")).replace("#include <dithering_fragment>", "#include <dithering_fragment>\n{ float sn = min(uCover, 0.5) * smoothstep(0.6, 0.95, vNyN); gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(0.9, 0.9, 0.92), sn * 0.22); gl_FragColor.rgb *= uDim; }");
        m.needsUpdate = true;
      };
      m.needsUpdate = true;
    };
    root.traverse((o) => {
      if (o.isMesh && o !== sh && o.material) {
        (Array.isArray(o.material) ? o.material : [o.material]).forEach(patchMat);
      }
    });
  };
  let dogMats = null;
  const OFFY = qs.has("dogy") ? +qs.get("dogy") || 0 : 0;
  const postUpdate = (dt) => {
    const NYa = window.__ny;
    if (!SM || !NYa || !NYG) return;
    if (syncFrame()) {
      lo[0] = lo[1] = 0.4;
      hi[0] = L1 - 0.4;
      hi[1] = L2 - 0.4;
      const sp = WK ? snapFree(spotSM()) : spotSM();
      SPOT[0] = sp[0];
      SPOT[1] = sp[1];
      P.u = sp[0];
      P.v = sp[1];
    }
    if (WK && !S._spawned && !S.out && document.documentElement.classList.contains("ready") && !/^n(in|out)$/.test(st.name)) {
      S._spawned = true;
      try {
        const cp = new THREE.Vector3(), cd = new THREE.Vector3();
        camera.getWorldPosition(cp);
        camera.getWorldDirection(cd);
        const k0 = startCell(P.u, P.v), vis = k0 >= 0 ? reachFrom(k0) : null, hl = Math.hypot(cd.x, cd.z) || 1;
        let best = -1, bs = 1e9;
        if (vis) for (const [amax, dmin] of [[1.3, 2], [1, 1.7], [0.8, 1.7]]) {
          for (let k = 0; k < vis.length; k++) {
            if (!vis[k] || WK.D[k] < RC) continue;
            const c = cellXZ(k), dx = c[0] - cp.x, dz = c[1] - cp.z, d = Math.hypot(dx, dz) / MW;
            if (d < dmin || d > 4) continue;
            const ang = Math.acos(clamp((dx * cd.x + dz * cd.z) / (Math.hypot(dx, dz) * hl), -1, 1));
            if (ang < amax) continue;
            const sc2 = Math.abs(d - 3) - ang;
            if (sc2 < bs) {
              bs = sc2;
              best = k;
            }
          }
          if (best >= 0) break;
        }
        if (best >= 0) {
          const c = cellXZ(best);
          P.u = c[0] - O[0];
          P.v = c[1] - O[2];
          P.sp = 0;
          NAV.kt = -9;
          root.position.x = c[0];
          root.position.z = c[1];
        }
      } catch (e) {
        console.warn("spawn", e);
      }
    }
    patchDog();
    {
      const vv = window.__vechir && +window.__vechir.v || 0, f = 1 - 0.58 * vv;
      DIM.value.set(f, f * (1 - 0.06 * vv), f * (1 - 0.14 * vv));
      try {
        const sm = sh && sh.material;
        if (sm) {
          if (sm.userData.o0 === void 0) sm.userData.o0 = sm.opacity;
          sm.opacity = Math.min(1, sm.userData.o0 * (1 + 0.9 * vv));
        }
      } catch (_) {
      }
    }
    {
      const st2 = NYa.state, dust = st2 && st2.level > 0 ? 0.32 * Math.min(1, st2.act || 0) : 0;
      COVER.value += (Math.max(NYa.cover(), dust) - COVER.value) * Math.min(1, dt * 3);
    }
    const x = root.position.x, z = root.position.z;
    let hh = NYa.heightAt(x, z);
    if (!(hh > FY - 0.25 && hh < FY + 0.45)) hh = FY;
    dogY += (hh - dogY) * Math.min(1, dt * 5);
    let sn = NYa.snowAt(x, z);
    if (LIFT.y > 0.3 || /^hop[AJSD]$/.test(st.name) && st.name !== "hopA") sn = 0;
    {
      const wd = Math.max(0, Math.min(1, (sn - 0.05) / 0.12));
      S.wade += (wd - S.wade) * Math.min(1, dt * 4);
      S.wph += dt * (3 + 5 * Math.min(1, P.sp / WPM)) * (P.sp > 0.1 * WPM ? 1 : 0);
    }
    const wsink = S.wade * 0.16, wbob = S.wade * Math.abs(Math.sin(S.wph)) * 0.2 * Math.min(1, P.sp / (0.5 * WPM));
    const sink = -Math.min(0.2, sn * 0.7) + wsink - wbob;
    root.position.y = dogY + OFFY - sink + LIFT.y;
    sh.position.y = 0.05 + sn * 0.85 + sink;
    if (!dogMats) {
      dogMats = [];
      root.traverse((o) => {
        if (o.isMesh && o !== sh && o.material) {
          (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => {
            if (m.isMeshBasicMaterial && m.map) dogMats.push(m);
          });
        }
      });
    }
    {
      const lv = NYa.level(), k = 1 + 0.1 * lv;
      for (const m of dogMats) m.color.setRGB(k * 1.04, k, k * 0.94);
    }
    if (NYa.level() > 0 && !/^d?(out)$/.test(st.name) && st.name !== "shake") NYa.addCover(dt * 0.03 * NYa.level() * (NYa.stat === void 0 ? 0 : 1));
    else if (NYa.level() === 0) NYa.addCover(-dt * 0.01);
    if (P.sp > 0.35 * WPM && sn > 0.015) {
      pAcc += P.sp * dt;
      if (pAcc > 0.55 * WPM * 0.5) {
        pAcc = 0;
        pSide = -pSide;
        if (S.wade > 0.5) NYa.stamp(x - Math.sin(P.yaw) * 0.45, z - Math.cos(P.yaw) * 0.45, 0.4, 0.14 * S.wade);
        const fx = Math.sin(P.yaw), fz = Math.cos(P.yaw), rx = fz, rz = -fx;
        for (const [ds, df] of [[pSide, 0.45], [-pSide, -0.45]]) NYa.stamp(x + rx * ds * 0.32 + fx * df, z + rz * ds * 0.32 + fz * df, 0.32, 0.2);
      }
    }
    FK.update(dt);
    if (st.name === "shake" && !(st.fk > st.t - 0.03)) {
      st.fk = st.t;
      FK.emit(x, root.position.y + HW * 0.55, z, 5, 3.2, 2.4);
    }
    if (S.wade > 0.35 && P.sp > 0.3 * WPM && performance.now() - (S.wpuff || 0) > 260) {
      S.wpuff = performance.now();
      FK.emit(x, root.position.y + HW * 0.2, z, 4, 1.6, 1.8);
    }
    if (S.hpLand && performance.now() - S.hpLand < 100 && sn > 0.02) {
      S.hpLand = 0;
      FK.emit(x, root.position.y + 0.2, z, 22, 2.8, 2.2);
    }
    if (S.partLog && S.ready) {
      HL.parts = HL.parts || {};
      const pv = S._pv = S._pv || new THREE.Vector3();
      for (const [nm, b_] of PARTS) {
        if (!b_) continue;
        b_.getWorldPosition(pv);
        const h_ = relH(pv.x, pv.z);
        if (h_ < 90 && h_ - (pv.y - FY) > 0.45) {
          HL.parts[nm] = (HL.parts[nm] || 0) + 1;
          (HL.where = HL.where || []).length < 12 && HL.where.push([nm, +pv.x.toFixed(1), +pv.z.toFixed(1), +h_.toFixed(2), +(pv.y - FY).toFixed(2), st.name]);
        }
      }
    }
    {
      const hC = relH(x, z), over = hC - (LIFT.y + 0.45);
      HL.frames++;
      if (over > 0) {
        HL.hitC++;
        HL.maxOver = Math.max(HL.maxOver, over);
      }
      let ring = false;
      for (let a = 0; a < 8; a++) {
        if (relH(x + Math.cos(a * 0.785) * 0.5, z + Math.sin(a * 0.785) * 0.5) - (LIFT.y + 1) > 0) ring = true;
      }
      if (ring) HL.hitR++;
    }
    if (st.name === "shake") {
      const k = Math.max(0, 1 - st.t / st.dur), wy = Math.sin(st.t * 34) * 0.32 * k, wz = Math.sin(st.t * 27) * 0.14 * k;
      holder.rotation.y += wy;
      if (NOSKIN) proc.rotation.z += wz;
      else proc.rotation.z = wz;
    } else if (!NOSKIN) proc.rotation.z = 0;
  };
  const pushCam = () => {
    if (!root.visible) return;
    const c = camera.position, r = root.position, cy = r.y + 0.18 * WPM, dx = c.x - r.x, dy = c.y - cy, dz = c.z - r.z, d = Math.hypot(dx, dy, dz), R = 0.3 * WPM;
    if (d < R) {
      const k = d > 1e-4 ? R / d : 0;
      if (k) {
        c.x = r.x + dx * k;
        c.y = cy + dy * k;
        c.z = r.z + dz * k;
      } else c.x = r.x + R;
    }
  };
  const NEAR = { value: 1 };
  S.nearK = 1;
  const nearFade = (dt) => {
    camera.getWorldPosition(camV);
    const d = Math.hypot(camV.x - root.position.x, camV.z - root.position.z, camV.y - (root.position.y + 0.18 * WPM)) / WPM;
    NEAR.value = Math.max(0, Math.min(1, (d - 0.3) / 0.2));
    S.nearD = d;
    if (root.scale.x !== 1) root.scale.setScalar(1);
  };
  let sanF = 0;
  const _sv = new THREE.Vector3();
  const sanity = () => {
    if (++sanF % 10) return;
    model.updateMatrixWorld(true);
    let bad = false;
    for (const [, b_] of PARTS) {
      if (!b_) continue;
      b_.getWorldPosition(_sv);
      const dy = _sv.y - root.position.y;
      if (!isFinite(_sv.x + _sv.y + _sv.z) || Math.hypot(_sv.x - root.position.x, _sv.z - root.position.z) > 1 * WPM || dy > 1.5 * WPM || dy < -1 * WPM) {
        bad = true;
        break;
      }
    }
    if (bad) {
      S.nanResets = (S.nanResets || 0) + 1;
      mixer.stopAllAction();
      for (const [o, p_, q_, s_] of REST0) {
        o.position.copy(p_);
        o.quaternion.copy(q_);
        o.scale.copy(s_);
      }
      adj.clear();
      cur = null;
      gait = null;
      P.sp = 0;
      enter("wait");
    }
  };
  const vertCheck = () => {
    let mx = 0, nan = 0, n = 0;
    const v = new THREE.Vector3();
    model.updateMatrixWorld(true);
    model.traverse((o) => {
      if (o.isSkinnedMesh && o.visible && o.geometry.attributes.position) {
        o.skeleton.update();
        const c = o.geometry.attributes.position.count;
        for (let i = 0; i < c; i += 37) {
          o.getVertexPosition(i, v);
          v.applyMatrix4(o.matrixWorld);
          n++;
          if (!isFinite(v.x + v.y + v.z)) nan++;
          else mx = Math.max(mx, Math.hypot(v.x - root.position.x, v.y - root.position.y - 0.18 * WPM, v.z - root.position.z));
        }
      }
    });
    return { mx: mx / WPM, nan, n };
  };
  let last = performance.now();
  const DLOG = qs.get("doglog") === "1";
  S.fade = 1;
  const loop = (t) => {
    requestAnimationFrame(loop);
    if (document.hidden || S.paused) {
      last = t;
      return;
    }
    const dt = Math.min(0.1, (t - last) / 1e3);
    last = t;
    update(dt);
    postUpdate(dt);
    pushCam();
    nearFade(dt);
    if (S.gate > 0) {
      root.visible = false;
      try {
        mixer.update(0);
        root.updateMatrixWorld(true);
      } catch (_) {
      }
      if (--S.gate === 0) {
        root.visible = true;
        S.fade = 0;
        S.dlog = 0;
      }
    } else if (root.visible && S.fade === 0 && !S._fv) {
      S._fv = 1;
    }
    if (root.visible && S.fade < 1) {
      S.fade = Math.min(1, S.fade + dt / 0.3);
      const k = 0.9 + 0.1 * S.fade;
      root.scale.setScalar(k);
    } else if (root.visible && root.scale.x !== 1) root.scale.setScalar(1);
    if (DLOG && root.visible && (S.dlog = (S.dlog || 0) + 1) <= 10) console.debug("doglog", S.dlog, st.name, "visible", root.visible, "pos", root.position.x.toFixed(2), root.position.y.toFixed(2), root.position.z.toFixed(2), "scale", root.scale.x.toFixed(3), "fade", S.fade.toFixed(2));
    sanity();
  };
  if (qs.get("door3d") === "1") {
    try {
      S.DV = await window.__doorReady;
      if (!S.DV) S.DV = await (await import("./door3d.js")).createDoor3d({ THREE, scene, qs });
    } catch (e) {
      console.warn("door3d", e);
    }
  } else if (qs.get("dveri") === "1") {
    try {
      S.DV = await (await import("./dveri.js")).createDoor({ THREE, scene, FY, O, E1, E2, WPM, qs });
    } catch (e) {
      console.warn("dveri", e);
    }
  }
  S.ready = true;
  S.API = { V, A, B, P, st, adj, THREE, mixer, root, model, holder, inner, lo, hi, toW, toUV, TAIL, play, setAdj };
  root.traverse((o) => {
    if (o.isMesh && o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => {
      m.clippingPlanes = [CLIP];
      m.needsUpdate = true;
    });
  });
  if (qs.get("dogin") !== "0" && SM && WK) {
    root.visible = false;
    S.out = true;
    S._spawned = true;
    st.name = "out";
    S.entT = performance.now() + rnd(2e3, 4e3);
  } else {
    enter("walk");
    S.gate = 3;
    root.visible = false;
  }
  requestAnimationFrame(loop);
  window.__neytan = { cfx: CFX, nearD: () => S.nearD, GP, LEGS, GAITS, hop: hopStart, hopLog: () => Object.assign({ seats: seatCache, hopN: S.hopN || 0, wade: S.wade, flakes: FK.alive, lift: LIFT.y }, HL), hopResetLog: () => {
    HL.frames = HL.hitC = HL.hitR = HL.maxOver = HL.hops = 0;
  }, FK, LIFT, clip: CLIP, DOOR, info: () => ({ x: root.position.x, y: root.position.y, z: root.position.z, yaw: P.yaw, vis: root.visible, out: !!S.out, state: st.name, ph: st.ph, sp: P.sp / MW, dC: S.dC }), WK, bodyOK, wkD, O, step: (dt) => {
    update(dt);
    postUpdate(dt);
    pushCam();
    nearFade(dt);
    sanity();
  }, vertCheck, NEAR, scales: () => ({ root: root.scale.toArray(), holder: holder.scale.toArray(), proc: proc.scale.toArray(), inner: inner.scale.toArray() }), resets: () => ({ nan: S.nanResets || 0, hang: S.hangResets || 0 }), cov: () => {
    if (!WK) return null;
    const k0 = startCell(P.u, P.v), vis = k0 >= 0 ? reachFrom(k0) : null, acc = /* @__PURE__ */ new Set();
    if (vis) {
      for (let k = 0; k < vis.length; k++) if (vis[k]) {
        const c = cellXZ(k);
        acc.add(vkey(c[0], c[1]));
      }
    }
    return { acc: [...acc], vis: [...VIS.keys()].filter((q) => VIS.get(q) > 0.05), cs: 0.5 * MW, key: [...acc].slice(0, 3) };
  }, vkeyXZ: vkey, come: (nick) => {
    if (graced() || st.name === "nin") return;
    S.cmdBy = String(nick || "").slice(0, 24);
    if (S.out) enter("nin");
    else if (!S.back()) enter("come");
  }, sit: ext("sit"), run: ext("zoom"), shake: ext("shake"), dive: ext("dive"), SM, GR, call: () => S.call(), kick: () => S.kick(), door: () => S.DV, CFG, root, state: () => st.name, cmd: neytanCmd, force: (n) => enter(n), P, S, st, aim: (o) => {
    const t = (st.name === "come" || st.name === "jump") && st.tgt ? st.tgt : [P.u, P.v];
    return toW(t[0], t[1], o);
  }, place: (u, v, yaw) => {
    P.u = u;
    P.v = v;
    if (yaw != null) P.yaw = yaw;
  }, off: (b) => {
    S.paused = !!b;
    root.visible = !b;
  } };
  return S;
}
export {
  initNeytan,
  neytanCmd
};
