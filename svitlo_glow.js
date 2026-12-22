import { SplatEdit, SplatEditSdf, SplatEditRgbaBlendMode } from "./vendor/spark.module.min.js";
function svitloMul(recolor, edits, px, py, pz) {
  let r = recolor.r, g = recolor.g, b = recolor.b;
  for (const ed of edits) {
    let best = Infinity, bc = null;
    for (const sd of ed.sdfs) {
      const q = sd.q.set(px - sd.pos.x, py - sd.pos.y, pz - sd.pos.z).applyQuaternion(sd.qi);
      let d;
      if (sd.type === "sphere") d = q.length() - sd.radius;
      else if (sd.type === "ellipsoid") {
        const k0 = Math.hypot(q.x / sd.scale.x, q.y / sd.scale.y, q.z / sd.scale.z), dd = sd.scale.x * sd.scale.x + sd.scale.y * sd.scale.y + sd.scale.z * sd.scale.z, k1 = q.length() / dd;
        d = k0 * (k0 - 1) / k1;
      } else if (sd.type === "capsule") {
        const y = q.y - Math.max(-0.5 * sd.scale.y, Math.min(0.5 * sd.scale.y, q.y));
        d = Math.hypot(q.x, y, q.z) - sd.radius;
      } else if (sd.type === "box") {
        const ax = Math.abs(q.x) - sd.scale.x + sd.radius, ay = Math.abs(q.y) - sd.scale.y + sd.radius, az = Math.abs(q.z) - sd.scale.z + sd.radius;
        d = Math.hypot(Math.max(ax, 0), Math.max(ay, 0), Math.max(az, 0)) + Math.min(Math.max(ax, Math.max(ay, az)), 0) - sd.radius;
      } else continue;
      if (ed.invert) d = -d;
      if (d < best) {
        best = d;
        bc = sd.color;
      }
    }
    if (!bc) continue;
    const w = ed.soft === 0 ? best < 0 ? 1 : 0 : Math.max(0, Math.min(1, -best / ed.soft + 0.5));
    r *= 1 + (bc.r - 1) * w;
    g *= 1 + (bc.g - 1) * w;
    b *= 1 + (bc.b - 1) * w;
  }
  return [r, g, b];
}
const snapEdits = (splat) => {
  const out = [];
  for (const ch of splat.children) {
    if (!(ch instanceof SplatEdit)) continue;
    const sdfs = [];
    for (const sd of ch.children) {
      if (!(sd instanceof SplatEditSdf)) continue;
      sdfs.push({ type: sd.type, radius: sd.radius || 0, scale: sd.scale, pos: sd.position, qi: sd.quaternion.clone().invert(), color: sd.color, q: sd.position.clone() });
    }
    out.push({ sdfs, soft: ch.softEdge, invert: !!ch.invert });
  }
  return out;
};
let _snap = null, _snapKey = "";
window.__svitloAt = (x, y, z) => {
  const sp = window.__app && window.__app.splat;
  if (!sp) return [1, 1, 1];
  let key = "";
  for (const ch of sp.children) if (ch instanceof SplatEdit) key += ch.children.length + ",";
  if (key !== _snapKey || !_snap) {
    _snap = snapEdits(sp);
    _snapKey = key;
  }
  return svitloMul(sp.recolor, _snap, x, y, z);
};
const CENTR = { monitors: [-6.5, 2.93, -13.55], softbox_a: [-1.05, -0.72, -16.92], softbox_b: [3.37, 2.09, -16.78], panel_mon: [-10.16, -1.26, -12.11], shelf_lamp: [11.93, -1.03, -7.76], spot_wall: [12.21, 1.51, -14.03], spot_wall2: [12.9, 2, -10.77], door_lamp: [2.52, 3.4, 19.2] };
const STR = { day: 0.25, evening: 0.7, night: 1 };
const GAIN = { mon: 0.5, softbox: 0.55, panel: 0.45, lamp: 0.9, spot: 0.8 };
const HALO = { mon: 0.3, softbox: 0.45, panel: 0.28, lamp: 0.85, spot: 0.7 };
const RAD = { mon: 3.6, softbox: 3.4, panel: 3, lamp: 2.4, spot: 2.4 };
async function initSvitloGlow(ctx) {
  runGobo(ctx).catch((e) => console.warn("gobo ctl", e));
  try {
    await run(ctx);
  } catch (e) {
    console.warn("svitlo_glow", e);
  }
}
async function runGobo({ THREE, qs }) {
  for (let i = 0; i < 120 && !(window.__goboMesh && window.__goboInfo && window.__app && window.__app.splat); i++) await new Promise((r) => setTimeout(r, 100));
  const gm = window.__goboMesh, I = window.__goboInfo, splat = window.__app && window.__app.splat;
  if (!gm || !I || !splat) return;
  const R_DAY = Math.max(1, I.Lg / I.Lw * 1.05), PTS = [[1, R_DAY], [0.608, 3.6], [0.419, 6.5]];
  const ratio = (rl) => {
    if (rl >= PTS[0][0]) return PTS[0][1];
    if (rl <= PTS[2][0]) return PTS[2][1];
    const [a, b] = rl >= PTS[1][0] ? [PTS[0], PTS[1]] : [PTS[1], PTS[2]];
    const t = (rl - a[0]) / (b[0] - a[0]);
    return a[1] + (b[1] - a[1]) * t;
  };
  const Dn = [240 / 255, 180 / 255, 106 / 255], Dl = 0.2126 * Dn[0] + 0.7152 * Dn[1] + 0.0722 * Dn[2];
  const mul = [1, 1, 1];
  let last = [0, 0, 0], stable = 99, raf = 0, halo = null;
  const state = () => window.__light && window.__light.state || "day";
  const compute = () => {
    const rc = window.__svitloAt(I.center[0], I.center[1], I.center[2]), rl = 0.2126 * rc[0] + 0.7152 * rc[1] + 0.0722 * rc[2];
    const R = ratio(rl), s = R * I.Lw * rl / I.Lg, amt = Math.max(0, Math.min(1, (1 - rl) / 0.39)), tl = s * I.Lg;
    const m = [0, 1, 2].map((i) => {
      const T = (1 - amt) * I.rgb[i] * s + amt * Dn[i] * tl / Dl;
      return T / I.rgb[i];
    });
    const cap = Math.min(1, ...[0, 1, 2].map((i) => 238 / Math.max(1, I.p98[i] * m[i])));
    mul[0] = m[0] * cap;
    mul[1] = m[1] * cap;
    mul[2] = m[2] * cap;
    return { rl, R };
  };
  const apply = () => {
    const { rl, R } = compute();
    gm.recolor.setRGB(mul[0], mul[1], mul[2]);
    const dif = Math.abs(mul[0] - last[0]) + Math.abs(mul[1] - last[1]) + Math.abs(mul[2] - last[2]);
    if (dif > 2e-3) {
      last = mul.slice();
      stable = 0;
      window.__gobo = { mul: mul.slice(), k: R / (I.Lg / I.Lw), state: state(), rl };
      if (halo) {
        const g = Math.max(0, (1 - rl) / 0.58), hv = 0.15 * Math.min(1, g);
        halo.color.setRGB(1 + hv * 1, 1 + hv * 0.8, 1 + hv * 0.45);
      }
      try {
        window.dispatchEvent(new CustomEvent("lightchange", { detail: { state: state(), idx: window.__light ? window.__light.NAMES.indexOf(state()) : 0, v: window.__light ? window.__light.v : 0, target: window.__light ? window.__light.target : 0, after: true, gobo: true } }));
      } catch (_) {
      }
    } else stable++;
  };
  const loop = () => {
    raf = 0;
    apply();
    if (stable < 45) raf = requestAnimationFrame(loop);
  };
  const kick = () => {
    stable = 0;
    if (!raf) raf = requestAnimationFrame(loop);
  };
  window.addEventListener("lightchange", (e) => {
    if (!(e.detail && e.detail.after)) kick();
  });
  if (qs.get("glow") !== "0") {
    for (let i = 0; i < 80 && !(window.__svitloGlow && window.__svitloGlow.edit); i++) await new Promise((r) => setTimeout(r, 100));
    const ed = window.__svitloGlow && window.__svitloGlow.edit;
    if (ed) {
      halo = new SplatEditSdf({ type: "ellipsoid", color: new THREE.Color(1, 1, 1), opacity: 1 });
      const uc = (I.uRange[0] + I.uRange[1]) / 2, hu = (I.uRange[1] - I.uRange[0]) / 2 + 0.4, vc = (I.yRange[0] + I.yRange[1]) / 2, hv = (I.yRange[1] - I.yRange[0]) / 2 + 0.4;
      const uu = new THREE.Vector3(...I.u), nn = new THREE.Vector3(...I.n), vv = new THREE.Vector3().crossVectors(nn, uu).normalize();
      if (vv.y < 0) vv.negate();
      const nz = new THREE.Vector3().crossVectors(uu, vv);
      halo.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(uu, vv, nz));
      halo.position.set(I.center[0], I.center[1], I.center[2]);
      halo.scale.set(hu, hv, 0.5);
      ed.add(halo);
    }
  }
  kick();
}
async function run({ scene, THREE, camera, qs }) {
  if (qs.get("glow") === "0") return;
  let J;
  try {
    J = await (await fetch("./svitlo_dzherela.json?v=1")).json();
  } catch (e) {
    console.warn("svitlo_glow: нема svitlo_dzherela.json", e);
    return;
  }
  for (let i = 0; i < 80 && !(window.__app && window.__app.splat); i++) await new Promise((r) => setTimeout(r, 100));
  const splat = window.__app && window.__app.splat;
  if (!splat) return;
  const src = (J.sources || []).filter((s) => HALO[s.kind] !== void 0).map((s) => qs.get("centr") !== "0" && CENTR[s.id] ? { ...s, pos: CENTR[s.id] } : s);
  if (!src.length) return;
  const N = src.length, quad = new THREE.PlaneGeometry(2, 2), ig = new THREE.InstancedBufferGeometry();
  ig.index = quad.index;
  ig.setAttribute("position", quad.attributes.position);
  const aPos = new Float32Array(N * 3), aCol = new Float32Array(N * 3), aRS = new Float32Array(N * 2);
  src.forEach((s, i) => {
    aPos.set(s.pos, i * 3);
    const m = Math.max(s.rgb[0], s.rgb[1], s.rgb[2]) || 1;
    aCol.set([s.rgb[0] / m, s.rgb[1] / m, s.rgb[2] / m], i * 3);
    aRS[i * 2] = Math.min(2.4, Math.max(0.45, s.size * 1.1));
    aRS[i * 2 + 1] = HALO[s.kind];
  });
  ig.setAttribute("aPos", new THREE.InstancedBufferAttribute(aPos, 3));
  ig.setAttribute("aCol", new THREE.InstancedBufferAttribute(aCol, 3));
  ig.setAttribute("aRS", new THREE.InstancedBufferAttribute(aRS, 2));
  ig.instanceCount = N;
  const U = { uK: { value: 0 } };
  const mat = new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthTest: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, vertexShader: `
    attribute vec3 aPos, aCol; attribute vec2 aRS; uniform float uK; varying vec2 vU; varying vec3 vC; varying float vI;
    void main(){ vU = position.xy; vC = aCol; vI = aRS.y * uK; vec4 mv = viewMatrix * vec4(aPos, 1.0); mv.xy += position.xy * aRS.x; gl_Position = projectionMatrix * mv; }`, fragmentShader: `
    varying vec2 vU; varying vec3 vC; varying float vI; void main(){ float d = dot(vU, vU); float g = exp(-d * 4.5) * (1.0 - smoothstep(0.7, 1.0, d)); gl_FragColor = vec4(vC * g * vI, g); }` });
  const mesh = new THREE.Mesh(ig, mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = 41;
  mesh.name = "svitlo_glow";
  scene.add(mesh);
  const edit = new SplatEdit({ rgbaBlendMode: SplatEditRgbaBlendMode.MULTIPLY, softEdge: 2.4, sdfSmooth: 0 });
  splat.add(edit);
  const sds = src.map((s) => {
    const sd = new SplatEditSdf({ type: "sphere", radius: RAD[s.kind], color: new THREE.Color(1, 1, 1), opacity: 1 });
    sd.position.set(s.pos[0], s.pos[1], s.pos[2]);
    edit.add(sd);
    return sd;
  });
  const meta = window.__ctx && window.__ctx.meta || {};
  const sc = meta.screen_corners || [[23.35, 6.2, 13.19], [6, 6.1, 18.95], [6, -4.16, 18.93], [23.41, -4.08, 13.14]];
  const cen = [0, 1, 2].map((k) => sc.reduce((a, p) => a + p[k], 0) / sc.length);
  const proj = new SplatEditSdf({ type: "ellipsoid", color: new THREE.Color(1, 1, 1), opacity: 1 });
  proj.position.set(cen[0], cen[1] - 1.5, cen[2]);
  proj.scale.set(8.5, 6.5, 6.5);
  edit.add(proj);
  let cur = STR.day, tgt = STR.day, raf = 0;
  const apply = (k) => {
    cur = k;
    U.uK.value = k;
    src.forEach((s, i) => {
      const g = GAIN[s.kind] * k;
      const m = Math.max(s.rgb[0], s.rgb[1], s.rgb[2]) || 1;
      const t = [s.rgb[0] / m, s.rgb[1] / m, s.rgb[2] / m];
      sds[i].color.setRGB(1 + g * (0.25 + 0.75 * t[0]), 1 + g * (0.25 + 0.75 * t[1]), 1 + g * (0.25 + 0.75 * t[2]));
    });
    const pj = Math.max(0, (k - 0.25) / 0.75) * 0.35;
    proj.color.setRGB(1 + pj * 0.85, 1 + pj * 0.95, 1 + pj * 1.3);
    mesh.visible = k > 0.01;
  };
  const step = () => {
    raf = 0;
    const d = tgt - cur;
    if (Math.abs(d) < 4e-3) {
      apply(tgt);
      return;
    }
    apply(cur + d * 0.12);
    raf = requestAnimationFrame(step);
  };
  const setMode = (name) => {
    tgt = STR[name] !== void 0 ? STR[name] : STR.day;
    if (!raf) raf = requestAnimationFrame(step);
  };
  window.addEventListener("lightchange", (e) => setMode(e.detail && e.detail.state));
  apply(STR.day);
  setMode(window.__light ? window.__light.state : "day");
  window.__svitloGlow = { sources: src, edit, mesh, get k() {
    return cur;
  }, set: setMode };
  console.log("svitlo_glow: джерел", N, "edits +1, draw +1");
}
export {
  initSvitloGlow,
  svitloMul
};
