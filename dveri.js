import { SplatEdit, SplatEditSdf, SplatEditSdfType, SplatEditRgbaBlendMode } from "./vendor/spark.module.min.js";
async function createDoor({ THREE, scene, FY, O, E1, E2, WPM, qs }) {
  const V0 = +(qs.get("dv0") || 20.2), V1 = +(qs.get("dv1") || 26.4), H = +(qs.get("dh") || 2) * WPM, T = 0.04 * WPM, OPEN = +(qs.get("dang") || 80) * Math.PI / 180;
  const DEEP = 1.6 * WPM, HIDE_BACK = 3 * WPM, HIDE_FRONT = 0.45 * WPM;
  const th = Math.atan2(-E1[2], E1[0]);
  const at = (u, v, y) => new THREE.Vector3(O[0] + E1[0] * u + E2[0] * v, FY + y, O[2] + E1[2] * u + E2[2] * v);
  let splat = null;
  for (let i = 0; i < 80 && !(splat = window.__app && window.__app.splat); i++) await new Promise((r) => setTimeout(r, 100));
  let hid = false;
  if (splat && qs.get("dhide") !== "0") {
    try {
      const ed = new SplatEdit({ rgbaBlendMode: SplatEditRgbaBlendMode.SET_RGB, softEdge: 0.15, sdfSmooth: 0, invert: false });
      const sdf = new SplatEditSdf({ type: SplatEditSdfType.BOX, color: new THREE.Color(0, 0, 0), opacity: 0 });
      const cu = (HIDE_FRONT - HIDE_BACK) / 2, hu = (HIDE_FRONT + HIDE_BACK) / 2, hv = (V1 - V0) / 2 - 0.15, hh = H / 2;
      sdf.position.copy(at(cu, (V0 + V1) / 2, H / 2));
      sdf.rotation.y = th;
      sdf.scale.set(hu, hh, hv);
      ed.add(sdf);
      splat.add(ed);
      hid = true;
    } catch (e) {
      console.warn("dveri hide", e);
    }
  }
  const cor = new THREE.Mesh(new THREE.BoxGeometry(DEEP, H, V1 - V0), new THREE.MeshBasicMaterial({ color: 1382170, side: THREE.BackSide, fog: false, toneMapped: false }));
  const g = new THREE.Group();
  g.rotation.y = th;
  g.position.copy(at(0, 0, 0));
  scene.add(g);
  cor.position.set(-DEEP / 2 - 0.02, H / 2, (V0 + V1) / 2);
  cor.frustumCulled = false;
  cor.renderOrder = -1;
  g.add(cor);
  const c = document.createElement("canvas");
  c.width = 128;
  c.height = 256;
  const x = c.getContext("2d");
  x.fillStyle = "#5b3b25";
  x.fillRect(0, 0, 128, 256);
  for (let i = 0; i < 90; i++) {
    x.fillStyle = `rgba(${40 + Math.random() * 30},${24 + Math.random() * 16},14,.18)`;
    x.fillRect(Math.random() * 128, 0, 1 + Math.random() * 2, 256);
  }
  x.strokeStyle = "#3d2616";
  x.lineWidth = 4;
  x.strokeRect(16, 18, 96, 98);
  x.strokeRect(16, 140, 96, 98);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.MeshBasicMaterial({ map: tex, toneMapped: false, fog: false });
  const pivot = new THREE.Group();
  pivot.position.set(0, 0, V0);
  g.add(pivot);
  const leaf = new THREE.Mesh(new THREE.BoxGeometry(T, H, V1 - V0 - 0.1), mat);
  leaf.position.set(T / 2, H / 2, (V1 - V0) / 2);
  leaf.frustumCulled = false;
  leaf.renderOrder = 3;
  pivot.add(leaf);
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.2, 10, 8), new THREE.MeshBasicMaterial({ color: 11569738 }));
  knob.position.set(T + 0.15, H * 0.47, V1 - V0 - 0.9);
  pivot.add(knob);
  const D = { t: 0, dir: 0, hid, group: g, pivot, V0, V1, H, WPM, vmid: (V0 + V1) / 2 };
  const ease = (k) => k * k * (3 - 2 * k);
  D.open = () => {
    D.dir = 1;
  };
  D.close = () => {
    D.dir = -1;
  };
  D.update = (dt) => {
    if (D.dir) {
      D.t = Math.max(0, Math.min(1, D.t + D.dir * dt / 0.7));
      if (D.t === 0 || D.t === 1) D.dir = 0;
    }
    pivot.rotation.y = OPEN * ease(D.t);
  };
  D.isOpen = () => D.t >= 1;
  D.isClosed = () => D.t <= 0 && !D.dir;
  D.angle = () => OPEN * ease(D.t);
  return D;
}
export {
  createDoor
};
