import { SplatEdit, SplatEditSdf, SplatEditSdfType, SplatEditRgbaBlendMode } from "./vendor/spark.module.min.js";
async function createDoor3d({ THREE, scene, qs }) {
  const J = await (await fetch("wall_plate/wall.json")).json();
  const P = J.pos.map((p) => new THREE.Vector3(...p));
  const S = P[1].clone().sub(P[0]), T = P[3].clone().sub(P[0]);
  const ex = S.clone().normalize(), ez = S.clone().cross(T).normalize(), ey = ez.clone().cross(ex).normalize();
  const kx = S.length() / 1392, ky = T.length() / 922;
  const X0 = 158 * kx, X1 = 458 * kx, YB = (922 - 908) * ky, YT = (922 - 158) * ky, W = X1 - X0, H = YT - YB;
  const WPM = 5.884, THK = 0.04 * WPM, DEEP = +(qs.get("d3deep") || 2) * WPM;
  const CASW = 0.09 * WPM, CASP = 0.02 * WPM, JAMB = 0.12 * WPM, REC = 0.05 * WPM, GAP = 4e-3 * WPM;
  const g = new THREE.Group();
  g.name = "door3d";
  g.matrixAutoUpdate = false;
  g.matrix.makeBasis(ex, ey, ez).setPosition(P[0]);
  g.matrixWorldNeedsUpdate = true;
  scene.add(g);
  const tl = new THREE.TextureLoader();
  const gn = (qs.get("wgain") || "").split(",").map(Number), gr = gn.length === 3 && gn.every((x) => x > 0) ? gn : J.grade;
  const hole = await tl.loadAsync("wall_plate/wall_hole.png");
  const patchPlate = () => {
    const m = scene.getObjectByName("wallPlate");
    if (!m) return false;
    m.material.alphaMap = hole;
    m.material.needsUpdate = true;
    return true;
  };
  const lt0 = await tl.loadAsync("wall_plate/door_leaf.png");
  const cv = document.createElement("canvas");
  cv.width = lt0.image.width;
  cv.height = lt0.image.height;
  const cx = cv.getContext("2d");
  cx.drawImage(lt0.image, 0, 0);
  const sx = cv.width / 300, sy = cv.height / 750;
  cx.drawImage(cv, 0, 250 * sy, 100 * sx, 90 * sy, 0, 340 * sy, 100 * sx, 90 * sy);
  const avg = (() => {
    const d = cx.getImageData(120 * sx, 200 * sy, 100 * sx, 100 * sy).data;
    let r = 0, gg = 0, b = 0, n = d.length / 4;
    for (let i = 0; i < d.length; i += 4) {
      r += d[i];
      gg += d[i + 1];
      b += d[i + 2];
    }
    return [r / n / 255, gg / n / 255, b / n / 255];
  })();
  const lt = new THREE.CanvasTexture(cv);
  lt.colorSpace = THREE.SRGBColorSpace;
  lt.anisotropy = 8;
  const lb = lt.clone();
  lb.wrapS = THREE.RepeatWrapping;
  lb.repeat.x = -1;
  lb.offset.x = 1;
  lb.needsUpdate = true;
  const mk = (o) => {
    const m = new THREE.MeshBasicMaterial({ toneMapped: false, fog: false, ...o });
    if (o.map) m.color.setRGB(gr[0], gr[1], gr[2]);
    return m;
  };
  const edge = mk({ color: new THREE.Color(0.34 * 0.62, 0.32 * 0.4, 0.3 * 0.24) });
  const oakTex = (vert) => {
    const c = document.createElement("canvas");
    c.width = c.height = 128;
    const x = c.getContext("2d");
    x.fillStyle = `rgb(${avg.map((v) => Math.round(v * 255)).join(",")})`;
    x.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 90; i++) {
      const a = (Math.random() - 0.5) * 0.14;
      x.fillStyle = a > 0 ? `rgba(255,220,170,${a})` : `rgba(60,30,10,${-a})`;
      const p = Math.random() * 128, w = 0.5 + Math.random() * 2;
      if (vert) x.fillRect(p, 0, w, 128);
      else x.fillRect(0, p, 128, w);
    }
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    return t;
  };
  const oV = oakTex(true), oH = oakTex(false);
  const oakM = (t, k) => {
    const m = mk({ map: t });
    m.color.multiplyScalar(k);
    return m;
  };
  const LW = W - 2 * GAP, LH = H - GAP;
  const pivot = new THREE.Group();
  pivot.position.set(X1 - GAP, 0, -REC - THK / 2);
  g.add(pivot);
  const leaf = new THREE.Mesh(new THREE.BoxGeometry(LW, LH, THK), [edge, edge, edge, edge, mk({ map: lt }), mk({ map: lb })]);
  leaf.position.set(-LW / 2, YB + GAP + LH / 2, 0);
  leaf.frustumCulled = false;
  leaf.renderOrder = 3;
  pivot.add(leaf);
  const steel = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.16, 0.16, 0.17), toneMapped: false, fog: false });
  const steelHi = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.24, 0.24, 0.25), toneMapped: false, fog: false });
  const lcy = YB + GAP + LH / 2, hx = -LW / 2 + 22 * kx, hy = YT - 372 * ky - lcy, ky2 = YT - 399 * ky - lcy, cmU = 0.01 * WPM;
  const addHandle = (sd) => {
    const z0 = sd * THK / 2, grp = new THREE.Group();
    grp.position.set(hx, hy, z0);
    grp.rotation.x = sd > 0 ? Math.PI / 2 : -Math.PI / 2;
    const ros = new THREE.Mesh(new THREE.CylinderGeometry(2.6 * cmU, 2.6 * cmU, 0.8 * cmU, 24), steel);
    ros.position.y = 0.4 * cmU;
    grp.add(ros);
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.9 * cmU, 0.9 * cmU, 5.5 * cmU, 16), steelHi);
    stem.position.y = 3.2 * cmU;
    grp.add(stem);
    const lev = new THREE.Mesh(new THREE.CylinderGeometry(0.85 * cmU, 0.85 * cmU, 12 * cmU, 16), steelHi);
    lev.rotation.z = Math.PI / 2;
    lev.position.set(4.2 * cmU, 5.8 * cmU, 0);
    grp.add(lev);
    leaf.add(grp);
    const ks = new THREE.Mesh(new THREE.CylinderGeometry(1.3 * cmU, 1.3 * cmU, 0.5 * cmU, 20), steel);
    ks.rotation.x = grp.rotation.x;
    ks.position.set(hx, ky2, z0 + sd * 0.25 * cmU);
    leaf.add(ks);
  };
  addHandle(1);
  addHandle(-1);
  const cas = new THREE.Group();
  g.add(cas);
  const cbox = (w, h, x, y, vert) => {
    const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, CASP), [oakM(oV, 0.72), oakM(oV, 0.72), oakM(oH, 0.72), oakM(oH, 0.72), oakM(vert ? oV : oH, 1), oakM(oV, 0.5)]);
    b.position.set(x, y, CASP / 2);
    b.frustumCulled = false;
    b.renderOrder = 2;
    cas.add(b);
  };
  cbox(CASW, H + CASW, X0 - CASW / 2, YB + (H + CASW) / 2, true);
  cbox(CASW, H + CASW, X1 + CASW / 2, YB + (H + CASW) / 2, true);
  cbox(W + 2 * CASW, CASW, (X0 + X1) / 2, YT + CASW / 2, false);
  const jm = (t, k) => {
    const m = oakM(t, k);
    m.side = THREE.DoubleSide;
    return m;
  };
  const jp = (w, h, mat, pos, rx, ry) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
    m.position.set(...pos);
    m.rotation.set(rx, ry, 0);
    m.frustumCulled = false;
    m.renderOrder = 1;
    g.add(m);
  };
  const e = 0.01;
  jp(JAMB, H, jm(oH, 0.85), [X0 + e, YB + H / 2, -JAMB / 2], 0, Math.PI / 2);
  jp(JAMB, H, jm(oH, 0.85), [X1 - e, YB + H / 2, -JAMB / 2], 0, Math.PI / 2);
  jp(W, JAMB, jm(oH, 0.8), [(X0 + X1) / 2, YT - e, -JAMB / 2], Math.PI / 2, 0);
  const grad = (a, b, horiz) => {
    const c = document.createElement("canvas");
    c.width = c.height = 64;
    const x = c.getContext("2d");
    const q = horiz ? x.createLinearGradient(0, 0, 64, 0) : x.createLinearGradient(0, 0, 0, 64);
    q.addColorStop(0, a);
    q.addColorStop(1, b);
    x.fillStyle = q;
    x.fillRect(0, 0, 64, 64);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  };
  const cm = (t) => new THREE.MeshBasicMaterial({ map: t, side: THREE.BackSide, toneMapped: false, fog: false });
  const far = new THREE.MeshBasicMaterial({ color: 14191170, side: THREE.BackSide, toneMapped: false, fog: false });
  const cor = new THREE.Mesh(new THREE.BoxGeometry(W, H, DEEP), [cm(grad("#241a14", "#9a6330", false)), cm(grad("#241a14", "#9a6330", false)), cm(grad("#120e0b", "#3a281a", false)), cm(grad("#1a130e", "#4a3220", false)), far, far]);
  cor.position.set((X0 + X1) / 2, YB + H / 2, -DEEP / 2 - 0.02);
  cor.frustumCulled = false;
  cor.renderOrder = -1;
  g.add(cor);
  const lamp = new THREE.PointLight(16753226, 0, 0);
  g.add(lamp);
  const inv = new THREE.Matrix4().copy(g.matrix).invert();
  const U = { uInv: { value: inv }, uHole: { value: new THREE.Vector4(X0, X1, YB, YT) } };
  cor.material.forEach((m) => {
    m.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, U);
      sh.vertexShader = "varying vec3 vCW;\n" + sh.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\n vCW = (modelMatrix * vec4(transformed, 1.0)).xyz;");
      sh.fragmentShader = "varying vec3 vCW; uniform mat4 uInv; uniform vec4 uHole;\n" + sh.fragmentShader.replace("void main() {", "void main() {\n { vec3 a = (uInv * vec4(cameraPosition, 1.0)).xyz, b = (uInv * vec4(vCW, 1.0)).xyz; float tt = a.z / (a.z - b.z); vec3 q = a + (b - a) * tt; float e = 0.03; if (!(a.z > 0.0 && b.z < 0.0 && q.x > uHole.x - e && q.x < uHole.y + e && q.y > uHole.z - e && q.y < uHole.w + e)) discard; }");
    };
    m.customProgramCacheKey = () => "d3dCor";
    m.needsUpdate = true;
  });
  const patched = /* @__PURE__ */ new Set();
  const patchShell = () => {
    let n = 0;
    scene.traverse((o) => {
      if (!o.isMesh || !/^wall_/.test(o.name) || patched.has(o) || !o.material) return;
      patched.add(o);
      n++;
      const m = o.material;
      m.onBeforeCompile = (sh) => {
        Object.assign(sh.uniforms, U);
        sh.vertexShader = "varying vec3 vHW;\n" + sh.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\n vHW = (modelMatrix * vec4(transformed, 1.0)).xyz;");
        sh.fragmentShader = "varying vec3 vHW; uniform mat4 uInv; uniform vec4 uHole;\n" + sh.fragmentShader.replace("void main() {", "void main() {\n { vec3 l = (uInv * vec4(vHW, 1.0)).xyz; if (l.z < 0.3 && l.z > -DEEPF && l.x > uHole.x && l.x < uHole.y && l.y > uHole.z && l.y < uHole.w) discard; }".replace("DEEPF", (DEEP + 1).toFixed(2)));
      };
      m.customProgramCacheKey = () => "d3dHole";
      m.needsUpdate = true;
    });
    return n;
  };
  let hid = false;
  const hideSplat = async () => {
    let sp = null;
    for (let i = 0; i < 80 && !(sp = window.__app && window.__app.splat); i++) await new Promise((r) => setTimeout(r, 100));
    if (!sp || qs.get("dhide") === "0") return;
    try {
      const ed = new SplatEdit({ rgbaBlendMode: SplatEditRgbaBlendMode.SET_RGB, softEdge: 0.15, sdfSmooth: 0, invert: false });
      const sdf = new SplatEditSdf({ type: SplatEditSdfType.BOX, color: new THREE.Color(0, 0, 0), opacity: 0 });
      const c = new THREE.Vector3((X0 + X1) / 2, YB + H / 2, -DEEP / 2 + 0.1).applyMatrix4(g.matrix);
      sdf.position.copy(c);
      sdf.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(ex, ey, ez));
      sdf.scale.set(W / 2 - 0.15, H / 2, DEEP / 2 + 0.3);
      ed.add(sdf);
      sp.add(ed);
      hid = true;
    } catch (e2) {
      console.warn("door3d hide", e2);
    }
  };
  hideSplat();
  for (let i = 0; i < 100; i++) {
    const a = patchPlate(), b = patchShell();
    if (a && (b || patched.size)) break;
    await new Promise((r) => setTimeout(r, 150));
  }
  let vmid = 26.3, umid = 1.1;
  try {
    const f = (await (await fetch("shell_v2/planes.json")).json()).planes.floor, c = new THREE.Vector3((X0 + X1) / 2, 0, 0).applyMatrix4(g.matrix);
    const dx = c.x - f.origin[0], dz = c.z - f.origin[2];
    umid = dx * f.e1[0] + dz * f.e1[2];
    vmid = dx * f.e2[0] + dz * f.e2[2];
  } catch (e2) {
  }
  const OPEN = +(qs.get("dang") || 88) * Math.PI / 180, ease = (k) => k * k * (3 - 2 * k);
  const D = { t: 0, dir: 0, dur: 0.8, hid, group: g, pivot, vmid, umid, W, H, WPM, hinge: "right/Ⓐ(small v), opens into room", _last: performance.now() };
  D.open = (ms) => {
    if (ms) D.dur = ms / 1e3;
    D.dir = 1;
  };
  D.close = (ms) => {
    if (ms) D.dur = ms / 1e3;
    D.dir = -1;
  };
  const apply = () => {
    pivot.rotation.y = OPEN * ease(D.t);
  };
  D.tick = (dt) => {
    if (D.dir) {
      D.t = Math.max(0, Math.min(1, D.t + D.dir * dt / D.dur));
      if (D.t === 0 || D.t === 1) D.dir = 0;
    }
    apply();
  };
  D.update = () => {
    const n = performance.now(), dt = (n - D._last) / 1e3;
    if (dt < 2e-3) return;
    D._last = n;
    D.tick(Math.min(0.1, dt));
  };
  D.setAngle = (deg) => {
    D.t = Math.min(1, deg * Math.PI / 180 / OPEN);
    D.dir = 0;
    apply();
  };
  D.isOpen = () => D.t >= 1;
  D.isClosed = () => D.t <= 0 && !D.dir;
  D.angle = () => OPEN * ease(D.t);
  const loop = () => {
    requestAnimationFrame(loop);
    if (!document.hidden) D.update();
  };
  requestAnimationFrame(loop);
  window.__door = { open: (ms) => D.open(ms), close: (ms) => D.close(ms), setAngle: (d) => D.setAngle(d), D };
  return D;
}
export {
  createDoor3d
};
