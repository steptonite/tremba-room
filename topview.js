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
  hint.style.cssText = "position:fixed;left:50%;bottom:calc(92px + env(safe-area-inset-bottom,0px));transform:translateX(-50%);width:max-content;max-width:calc(100vw - 24px);box-sizing:border-box;text-align:center;z-index:41;padding:6px 14px;border-radius:999px;background:rgba(18,12,9,.7);color:rgba(240,228,207,.8);font:500 12px system-ui;border:1px solid rgba(255,255,255,.12);pointer-events:none";
  hint.textContent = typeof matchMedia === "function" && matchMedia("(pointer:coarse)").matches ? "Вид зверху · два пальці — зум · палець — рух" : "Вид зверху · колесо — зум · перетягування — панорама · Esc — назад";
  ov.appendChild(hint);
  const x = document.createElement("button");
  x.type = "button";
  x.id = "tvClose";
  x.textContent = "✕ Закрити";
  x.style.cssText = "position:fixed;top:calc(12px + env(safe-area-inset-top,0px));right:calc(12px + env(safe-area-inset-right,0px));z-index:41;min-width:44px;min-height:44px;padding:10px 18px;border:0;cursor:pointer;font:700 var(--ui-fs,14px) var(--ui-font,system-ui);color:var(--ui-t1,#f0e4cf);background:var(--ui-glass-dk,rgba(18,12,9,.75));backdrop-filter:var(--ui-blur,blur(8px));-webkit-backdrop-filter:var(--ui-blur,blur(8px));box-shadow:var(--ui-edge,0 0 0 1px rgba(255,255,255,.12)),var(--ui-drop,0 4px 14px rgba(0,0,0,.35));border-radius:var(--ui-r-pill,999px)";
  x.addEventListener("pointerdown", (e) => e.stopPropagation());
  x.addEventListener("click", (e) => {
    e.stopPropagation();
    off();
  });
  ov.appendChild(x);
  let drag = null;
  const vis = () => 2 * H * Math.tan(ST.fov * Math.PI / 360);
  const pts = /* @__PURE__ */ new Map(), span = () => {
    const [a, b] = [...pts.values()];
    return Math.hypot(a[0] - b[0], a[1] - b[1]) || 1;
  };
  ov.addEventListener("pointerdown", (e) => {
    pts.set(e.pointerId, [e.clientX, e.clientY]);
    drag = pts.size === 1 ? [e.clientX, e.clientY] : null;
    ov.setPointerCapture(e.pointerId);
    ov.style.cursor = "grabbing";
  });
  const lift = (e) => {
    pts.delete(e.pointerId);
    drag = pts.size === 1 ? [...pts.values()][0].slice() : null;
    ov.style.cursor = "grab";
  };
  ov.addEventListener("pointerup", lift);
  ov.addEventListener("pointercancel", lift);
  ov.addEventListener("pointermove", (e) => {
    if (pts.has(e.pointerId)) {
      const two = pts.size === 2, was = two ? span() : 0;
      pts.set(e.pointerId, [e.clientX, e.clientY]);
      if (two) {
        ST.fov = Math.min(70, Math.max(5, ST.fov * was / span()));
        return;
      }
    }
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
