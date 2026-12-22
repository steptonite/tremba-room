const STR = { day: 0.12, evening: 0.18, night: 0.1 };
const Z = 3, X = 25.06 + 0.0634 * Z, Y = (-2.8 + 7.1) / 2;
const clamp = (v) => Math.max(0.95, Math.min(1.25, v));
async function initVidsvit({ THREE, splat, SplatEdit, SplatEditSdf, SplatEditSdfType, SplatEditRgbaBlendMode, qs }) {
  if (qs.get("vidsvit") === "0" || !splat) return;
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const ready = (t) => !!(t && t.image && t.image.width && t.image.complete !== false);
  let U = null;
  for (let i = 0; i < 60; i++) {
    if (!U && splat.parent) splat.parent.traverse((o) => {
      const u = o.material && o.material.uniforms;
      if (!U && u && u.uHasD && u.map && u.mapD) U = u;
    });
    if (U && ready(U.map.value) && (ready(U.mapD.value) || i > 20)) break;
    await sleep(500);
  }
  if (!U) {
    console.warn("vidsvit: нема неба vikno20");
    return;
  }
  const cv = document.createElement("canvas");
  cv.width = cv.height = 16;
  const g = cv.getContext("2d", { willReadFrequently: true });
  const cache = /* @__PURE__ */ new Map();
  const mean = (img) => {
    if (!cache.has(img)) {
      g.clearRect(0, 0, 16, 16);
      g.drawImage(img, 0, 0, 16, 16);
      const d = g.getImageData(0, 0, 16, 16).data, s = [0, 0, 0];
      for (let i = 0; i < d.length; i += 4) {
        s[0] += d[i];
        s[1] += d[i + 1];
        s[2] += d[i + 2];
      }
      cache.set(img, s.map((v) => v / 256));
    }
    return cache.get(img);
  };
  const edit = new SplatEdit({ rgbaBlendMode: SplatEditRgbaBlendMode.MULTIPLY, softEdge: 8, sdfSmooth: 0 });
  const sdf = new SplatEditSdf({ type: SplatEditSdfType.ELLIPSOID, color: new THREE.Color(1, 1, 1), opacity: 1 });
  sdf.position.set(X, Y, Z);
  sdf.scale.set(7, 7, 9);
  edit.add(sdf);
  splat.add(edit);
  let cur = [1, 1, 1], timer = 0, state = "day";
  const update = (name, instant) => {
    state = STR[name] !== void 0 ? name : "day";
    const tex = state === "day" && ready(U.mapD.value) ? U.mapD.value : U.map.value;
    if (!ready(tex)) return;
    const c = mean(tex.image), m = (c[0] + c[1] + c[2]) / 3 || 1, k = STR[state];
    const to = c.map((v) => clamp(1 + k * (1 + 2 * (v / m - 1))));
    const from = cur.slice();
    let n = instant ? 11 : 0;
    clearTimeout(timer);
    const step = () => {
      n++;
      const a = Math.min(1, n / 12);
      cur = to.map((v, i) => from[i] + (v - from[i]) * a);
      sdf.color.setRGB(cur[0], cur[1], cur[2]);
      if (a < 1) timer = setTimeout(step, 180);
    };
    step();
    window.__vidsvit = { state, rgb: c.map(Math.round), mul: to, edit, sdf };
  };
  window.addEventListener("lightchange", (e) => {
    const d = e.detail;
    if (d && !d.after && d.state !== state) update(d.state);
  });
  const first = window.__light && window.__light.state || "day";
  update(first, true);
  if (!ready(U.mapD.value)) {
    const t = setInterval(() => {
      if (ready(U.mapD.value)) {
        clearInterval(t);
        update(state);
      }
    }, 2e3);
    setTimeout(() => clearInterval(t), 6e4);
  }
  console.log("vikno_vidsvit: фото", window.__vidsvit && window.__vidsvit.rgb, "множники", window.__vidsvit && window.__vidsvit.mul.map((v) => +v.toFixed(3)));
}
export {
  initVidsvit
};
