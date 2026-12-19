const CEIL = 7.3, H = 40;
let ST = null;
function bbox(A) {
  const m = A.meta || {}, b = m.bbox_web;
  let mn, mx;
  try {
    if (Array.isArray(b) && b.length === 2) {
      mn = b[0];
      mx = b[1];
    } else if (Array.isArray(b) && b.length === 6) {
      mn = b.slice(0, 3);
      mx = b.slice(3);
    } else if (b && b.min) {
      mn = b.min;
      mx = b.max;
    }
  } catch {
  }
  if (!mn || !mn.every(Number.isFinite)) return { cx: A.cur.x, cz: A.cur.z, w: 24 };
  return { cx: (mn[0] + mx[0]) / 2, cz: (mn[2] + mx[2]) / 2, w: Math.max(mx[0] - mn[0], mx[2] - mn[2]) };
}
function isOn() {
  return !!(ST && ST.on);
}
function off() {
  if (!ST || !ST.on) return;
  ST.on = false;
  ST.ov.remove();
  ST.ov = null;
  document.documentElement.classList.remove("topview");
}
function toggle() {
  if (isOn()) off();
  else on();
}
function on() {
  const A = window.__app;
  if (!A || !A.renderer) return false;
  const cam = A.camera, R = A.renderer, B = bbox(A);
  if (!ST) {
    ST = { on: false, orig: R.render.bind(R) };
    R.render = function(s, c) {
      if (!ST.on || c !== cam) return ST.orig(s, c);
      const p = cam.position.clone(), r = cam.rotation.clone(), fov = cam.fov, near = cam.near, far = cam.far, up = cam.up.clone();
      cam.position.set(ST.x, H, ST.z);
      cam.rotation.set(-Math.PI / 2, 0, 0, "YXZ");
      cam.fov = ST.fov;
      cam.near = H - CEIL;
      cam.far = H + 60;
      cam.updateProjectionMatrix();
      cam.updateMatrixWorld(true);
      try {
        return ST.orig(s, c);
      } finally {
        cam.position.copy(p);
        cam.rotation.copy(r);
        cam.fov = fov;
        cam.near = near;
        cam.far = far;
        cam.up.copy(up);
        cam.updateProjectionMatrix();
        cam.updateMatrixWorld(true);
      }
    };
  }
  ST.x = B.cx;
  ST.z = B.cz;
  ST.w = B.w * 1.1;
  ST.fov = 0.62 * Math.min(70, Math.max(10, 2 * Math.atan(ST.w / 2 / (H - 0)) * 180 / Math.PI));
  ST.on = true;
  const ov = document.createElement("div");
  ov.id = "tvOv";
  ov.style.cssText = "position:fixed;inset:0;z-index:40;cursor:grab;touch-action:none;background:transparent";
  const hint = document.createElement("div");
  hint.style.cssText = "position:fixed;left:50%;bottom:18px;transform:translateX(-50%);z-index:41;padding:6px 14px;border-radius:999px;background:rgba(18,12,9,.7);color:rgba(240,228,207,.8);font:500 12px system-ui;border:1px solid rgba(255,255,255,.12);pointer-events:none";
  hint.textContent = "Вид зверху · колесо — зум · перетягування — панорама · Esc — назад";
  ov.appendChild(hint);
  let drag = null;
  const vis = () => 2 * H * Math.tan(ST.fov * Math.PI / 360);
  ov.addEventListener("pointerdown", (e) => {
    drag = [e.clientX, e.clientY];
    ov.setPointerCapture(e.pointerId);
    ov.style.cursor = "grabbing";
  });
  ov.addEventListener("pointerup", () => {
    drag = null;
    ov.style.cursor = "grab";
  });
  ov.addEventListener("pointermove", (e) => {
    if (!drag) return;
    const k = vis() / innerHeight;
    ST.x -= (e.clientX - drag[0]) * k;
    ST.z -= (e.clientY - drag[1]) * k;
    drag = [e.clientX, e.clientY];
  });
  ov.addEventListener("wheel", (e) => {
    e.preventDefault();
    ST.fov = Math.min(70, Math.max(5, ST.fov * Math.exp(e.deltaY * 12e-4)));
  }, { passive: false });
  document.body.appendChild(ov);
  ST.ov = ov;
  document.documentElement.classList.add("topview");
  const esc = (e) => {
    if (e.key === "Escape" && isOn()) {
      e.stopImmediatePropagation();
      e.preventDefault();
      off();
      removeEventListener("keydown", esc, true);
    } else if (!isOn()) removeEventListener("keydown", esc, true);
  };
  addEventListener("keydown", esc, true);
  window.__topview = { on, off, toggle, isOn, st: () => ST && { x: ST.x, z: ST.z, fov: ST.fov, bbox: B } };
  return true;
}
export {
  isOn,
  off,
  on,
  toggle
};
