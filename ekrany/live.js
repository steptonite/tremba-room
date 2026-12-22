const CHANNEL = "thetremba";
const YT_UPLOADS = "UUX3zNLv5ZY1pAxUjPeCciuQ";
const SLOTS = { 1: "clips", 2: "yt", 3: "stream", 4: "clips" };
function makeUrl(kind, host, clip) {
  if (kind === "stream") return `https://player.twitch.tv/?channel=${CHANNEL}&parent=${host}&muted=true&autoplay=true`;
  if (kind === "yt") return `https://www.youtube-nocookie.com/embed/videoseries?list=${YT_UPLOADS}&autoplay=1&mute=1&loop=1&controls=0&playsinline=1&rel=0`;
  if (kind === "ytv" && clip) {
    const id = encodeURIComponent(clip);
    return `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&mute=1&loop=1&playlist=${id}&controls=0&playsinline=1&rel=0`;
  }
  if (kind === "clips" && clip) return `https://clips.twitch.tv/embed?clip=${encodeURIComponent(clip)}&parent=${host}&muted=true&autoplay=true`;
  return null;
}
function initLive({ THREE, renderer, camera, screens, qs, urlFor }) {
  const q = (k) => qs && qs.get(k) || null;
  const off = { enabled: false, stats: () => ({ enabled: false }), dispose() {
  } };
  if (q("ek_live") === "0") return off;
  const gl = renderer.getContext(), ca = gl.getContextAttributes && gl.getContextAttributes();
  if (!ca || !ca.alpha) {
    console.warn("ekrany live: renderer без alpha - живі екрани вимкнено (app.js: alpha: true)");
    return off;
  }
  const canvas = renderer.domElement, host = location.hostname;
  const phone = matchMedia("(pointer: coarse)").matches || innerWidth <= 820;
  const MAX = q("ek_live_max") !== null ? Math.max(0, +q("ek_live_max") | 0) : phone ? 1 : 2;
  const DIST = +q("ek_live_dist") || 16;
  const layer = document.createElement("div");
  layer.id = "ekLive";
  layer.setAttribute("aria-hidden", "true");
  layer.style.cssText = "position:absolute;inset:0;overflow:hidden;pointer-events:none;background:#120c0b";
  canvas.parentNode.insertBefore(layer, canvas);
  const punch = new THREE.ShaderMaterial({
    vertexShader: "void main(){ gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: "void main(){ gl_FragColor = vec4(0.0); }",
    blending: THREE.NoBlending,
    depthWrite: true,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2
  });
  let clips = [], vids = [], blocked = false, dead = false;
  const list = (url, ok) => fetch(url, { cache: "no-store" }).then((r) => r.ok ? r.json() : []).then((j) => (Array.isArray(j) ? j : []).filter((c) => c && ok(c))).catch(() => []);
  list("ekrany/clips.json", (c) => /^[A-Za-z0-9_-]+$/.test(c.slug || "")).then((j) => {
    clips = j;
  });
  list("ekrany/yt.json", (c) => /^[A-Za-z0-9_-]{11}$/.test(c.id || "")).then((j) => {
    vids = j;
  });
  const roll = () => vids.length && !(q("ek_clips") === "tw" && clips.length) ? vids : clips;
  const items = screens.filter((s) => s.kind && s.kind !== "stream").map((s, n) => {
    const P = s.plate, asp = P.w / P.h, W = asp >= 1 ? 960 : Math.round(720 * asp), H = asp >= 1 ? Math.round(960 / asp) : 720;
    const c = new THREE.Vector3(...P.center), R = new THREE.Vector3(...P.right), U = new THREE.Vector3(...P.up), N = new THREE.Vector3(...P.normal);
    const at = (a, b) => c.clone().addScaledVector(R, a * P.w / 2).addScaledVector(U, b * P.h / 2).addScaledVector(N, s.lift);
    return { ...s, W, H, c, N, corners: [at(-1, 1), at(1, 1), at(1, -1), at(-1, -1)], el: null, ready: false, base: s.mesh.material, clipI: n * 3, clipT: 0, timer: 0 };
  });
  const v = new THREE.Vector3();
  function project(it, cam) {
    const x0 = canvas.offsetLeft, y0 = canvas.offsetTop, w = canvas.clientWidth, h = canvas.clientHeight, out = [];
    for (const p of it.corners) {
      v.copy(p).applyMatrix4(cam.matrixWorldInverse);
      if (v.z > -cam.near) return null;
      v.applyMatrix4(cam.projectionMatrix);
      out.push([x0 + (v.x * 0.5 + 0.5) * w, y0 + (0.5 - v.y * 0.5) * h]);
    }
    return out;
  }
  function hide(it) {
    it.el.style.visibility = "hidden";
    it.mesh.material = it.base;
  }
  function place(it, cam) {
    const p = project(it, cam);
    if (!p) {
      hide(it);
      return;
    }
    const [p0, p1, p2, p3] = p, dx1 = p1[0] - p2[0], dx2 = p3[0] - p2[0], sx = p0[0] - p1[0] + p2[0] - p3[0], dy1 = p1[1] - p2[1], dy2 = p3[1] - p2[1], sy = p0[1] - p1[1] + p2[1] - p3[1];
    const den = dx1 * dy2 - dx2 * dy1;
    if (Math.abs(den) < 1e-6) {
      hide(it);
      return;
    }
    const g = (sx * dy2 - dx2 * sy) / den, k = (dx1 * sy - sx * dy1) / den;
    const a = (p1[0] - p0[0] + g * p1[0]) / it.W, d = (p1[1] - p0[1] + g * p1[1]) / it.W, b = (p3[0] - p0[0] + k * p3[0]) / it.H, e = (p3[1] - p0[1] + k * p3[1]) / it.H;
    it.el.style.visibility = "visible";
    if (it.ready) it.mesh.material = punch;
    it.el.style.transform = `matrix3d(${a},${d},0,${g / it.W},${b},${e},0,${k / it.H},0,0,1,0,${p0[0]},${p0[1]},0,1)`;
  }
  for (const it of items) {
    const prev = it.mesh.onBeforeRender;
    it.mesh.onBeforeRender = function(r, sc, cam) {
      prev.apply(this, arguments);
      if (it.el && cam === camera) place(it, cam);
    };
  }
  const srcOf = (it) => {
    if (urlFor) return urlFor(it.kind, host);
    if (it.kind === "clips") {
      const L = roll(), c = L.length ? L[it.clipI % L.length] : null;
      return c ? makeUrl(c.id ? "ytv" : "clips", host, c.id || c.slug) : null;
    }
    return makeUrl(it.kind, host);
  };
  function start(it) {
    const src = srcOf(it);
    if (!src) return;
    const f = document.createElement("iframe");
    f.title = it.kind;
    f.tabIndex = -1;
    f.allow = "autoplay; encrypted-media";
    f.referrerPolicy = "strict-origin-when-cross-origin";
    f.style.cssText = `position:absolute;left:0;top:0;width:${it.W}px;height:${it.H}px;border:0;background:#000;transform-origin:0 0;visibility:hidden;pointer-events:none`;
    f.addEventListener("load", () => {
      it.timer = setTimeout(() => {
        if (it.el === f && !blocked) {
          it.ready = true;
          it.mesh.material = punch;
          if (it.halo) it.halo.visible = false;
        }
      }, 900);
    });
    f.src = src;
    it.el = f;
    layer.appendChild(f);
    place(it, camera);
    const L = roll();
    if (it.kind === "clips" && L.length) it.clipT = performance.now() + 1e3 * Math.min(90, Math.max(8, +L[it.clipI % L.length].sec || 30));
  }
  function stop(it) {
    if (!it.el) return;
    clearTimeout(it.timer);
    it.el.remove();
    it.el = null;
    it.ready = false;
    it.mesh.material = it.base;
    if (it.halo) it.halo.visible = true;
  }
  const dirv = new THREE.Vector3();
  function score(it) {
    const d = dirv.copy(camera.position).sub(it.c), dist = d.length();
    if (dist > DIST * (it.el ? 1.25 : 1) || d.dot(it.N) < dist * 0.25) return 0;
    const p = project(it, camera);
    if (!p) return 0;
    const x0 = canvas.offsetLeft, y0 = canvas.offsetTop, w = canvas.clientWidth, h = canvas.clientHeight;
    const mx = (p[0][0] + p[1][0] + p[2][0] + p[3][0]) / 4 - x0, my = (p[0][1] + p[1][1] + p[2][1] + p[3][1]) / 4 - y0;
    if (mx < 0 || my < 0 || mx > w || my > h) return 0;
    let A = 0;
    for (let i = 0; i < 4; i++) {
      const a = p[i], b = p[(i + 1) % 4];
      A += a[0] * b[1] - b[0] * a[1];
    }
    A = Math.abs(A) / 2;
    return A < w * h * (it.el ? 8e-3 : 0.012) ? 0 : A * (it.el ? 1.2 : 1);
  }
  function tick() {
    if (dead) return;
    const now = performance.now();
    camera.updateMatrixWorld();
    const want = document.hidden || blocked ? [] : items.map((it) => [score(it), it]).filter((x) => x[0] > 0 && srcOf(x[1])).sort((a, b) => b[0] - a[0]).slice(0, MAX).map((x) => x[1]);
    for (const it of items) if (it.el && !want.includes(it)) stop(it);
    for (const it of want) {
      if (it.el && it.kind === "clips" && roll().length > 1 && now > it.clipT) {
        stop(it);
        it.clipI++;
      }
      if (!it.el) start(it);
    }
  }
  const onCsp = (e) => {
    if (/frame-src|child-src|default-src/.test(e.violatedDirective || "") && /twitch|youtube/.test(e.blockedURI || "")) {
      blocked = true;
      console.warn("ekrany live: CSP блокує iframe - потрібен frame-src в index.html");
      items.forEach(stop);
    }
  };
  document.addEventListener("securitypolicyviolation", onCsp);
  const iv = setInterval(tick, 500);
  return {
    enabled: true,
    max: MAX,
    tick,
    stats: () => ({ enabled: true, max: MAX, clips: clips.length, videos: vids.length, blocked, iframes: items.filter((i) => i.el).map((i) => ({ idx: i.idx, kind: i.kind, ready: i.ready })) }),
    dispose() {
      dead = true;
      clearInterval(iv);
      document.removeEventListener("securitypolicyviolation", onCsp);
      items.forEach(stop);
      layer.remove();
    }
  };
}
export {
  CHANNEL,
  SLOTS,
  YT_UPLOADS,
  initLive,
  makeUrl
};
