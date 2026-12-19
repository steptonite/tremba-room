function initChat3d({ scene, THREE, camera, renderer, qs, CH }) {
  const LH = 46, BD = 30, EH = 38, FF = '"Fixel",system-ui,-apple-system,"Segoe UI",sans-serif', LAT = qs.get("chatlat") === "1";
  const WS = [640, 832, 1024], HS = [6, 10, 14, 20], SZ = [0.85, 1, 1.25];
  let cfg = { show: 1, w: 1, h: 10, sz: 1, proj: 0 }, W = 832, H = 530, FS = 33, PAD = 52, cap = 10;
  const readCfg = () => {
    try {
      Object.assign(cfg, JSON.parse(localStorage.getItem("ef_chat") || "{}"));
    } catch {
    }
    cfg.w = Math.max(0, Math.min(2, cfg.w | 0));
    cfg.sz = Math.max(0, Math.min(2, cfg.sz | 0));
    if (!HS.includes(+cfg.h)) cfg.h = 10;
  };
  const cv = document.createElement("canvas"), g = cv.getContext("2d");
  let tex = null;
  const imgs = /* @__PURE__ */ new Map(), msgs = [];
  let quiet = true, raf = 0;
  const pend = [];
  const NORM = () => `500 ${FS}px ${FF}`, BOLD = () => `700 ${FS}px ${FF}`;
  const sched = () => {
    if (raf) return;
    raf = requestAnimationFrame(() => {
      raf = 0;
      full();
    });
  };
  const getImg = (src) => {
    let r = imgs.get(src);
    if (!r) {
      r = { img: new Image(), ok: false, bad: false };
      r.img.crossOrigin = "anonymous";
      r.img.onload = () => {
        r.ok = true;
        sched();
      };
      r.img.onerror = () => {
        r.bad = true;
        sched();
      };
      r.img.src = src;
      imgs.set(src, r);
    }
    return r;
  };
  function parse(ro) {
    const row = ro.querySelector(".row"), items = [];
    if (!row) return items;
    for (const n of row.childNodes) {
      if (n.nodeType === 1 && n.tagName === "IMG" && n.classList.contains("bd")) {
        getImg(n.src);
        items.push({ k: "i", src: n.src, h: BD, w: BD, gap: 8 });
      } else if (n.nodeType === 1 && n.classList.contains("nk")) items.push({ k: "t", s: n.textContent, c: n.style.color || "#fff", b: 1 });
      else if (n.nodeType === 1 && n.classList.contains("t2")) items.push({ k: "t", s: ": ", c: "rgba(255,255,255,.7)" });
      else if (n.nodeType === 1 && n.classList.contains("tx")) {
        for (const c of n.childNodes) {
          if (c.nodeType === 3) (c.textContent.match(/\s+|\S+/g) || []).forEach((w) => items.push({ k: "t", s: w, c: "#fff" }));
          else if (c.nodeType === 1 && c.tagName === "IMG") {
            getImg(c.src);
            items.push({ k: "i", src: c.src, h: EH, w: EH, em: true, alt: c.alt || "" });
          }
        }
      }
    }
    return items;
  }
  function wrap(items) {
    const lines = [];
    let cur = [], x = PAD;
    for (const it of items) {
      let w, o = Object.assign({}, it);
      if (o.k === "t") {
        g.font = o.b ? BOLD() : NORM();
        w = g.measureText(o.s).width;
      } else {
        const r = getImg(o.src);
        if (o.em) {
          if (r.ok) o.w = Math.min(EH * 3, EH * r.img.naturalWidth / Math.max(1, r.img.naturalHeight));
          if (r.bad) {
            o.k = "t";
            o.s = o.alt;
            o.c = "#fff";
            g.font = NORM();
            w = g.measureText(o.s).width;
          } else w = o.w + 2;
        } else w = o.w + (o.gap || 2);
      }
      const space = o.k === "t" && /^\s+$/.test(o.s);
      if (x + w > W - PAD && cur.length && !space) {
        lines.push(cur);
        cur = [];
        x = PAD;
      }
      if (space && !cur.length) continue;
      o.x = x;
      cur.push(o);
      x += w;
    }
    if (cur.length) lines.push(cur);
    return lines;
  }
  const shadow = (on) => {
    g.shadowColor = on ? "rgba(0,0,0,.65)" : "transparent";
    g.shadowBlur = on ? 5 : 0;
    g.shadowOffsetY = on ? 1 : 0;
  };
  function drawLines(lines, yBottom) {
    shadow(true);
    g.textBaseline = "alphabetic";
    let y = yBottom - (lines.length - 1) * LH;
    for (const ln of lines) {
      for (const it of ln) {
        if (it.k === "t") {
          g.font = it.b ? BOLD() : NORM();
          g.fillStyle = it.c;
          g.fillText(it.s, it.x, y);
        } else {
          const r = getImg(it.src);
          if (r.ok) g.drawImage(r.img, it.x, y - it.h * 0.78, it.w, it.h);
        }
      }
      y += LH;
    }
    shadow(false);
  }
  function drawQuiet() {
    g.clearRect(0, 0, W, H);
    shadow(true);
    g.font = `500 ${Math.round(FS * 0.85)}px ${FF}`;
    g.fillStyle = "rgba(255,255,255,.55)";
    g.fillText("поки тихо", PAD, H - 30);
    shadow(false);
    tex.needsUpdate = true;
  }
  function full() {
    g.clearRect(0, 0, W, H);
    if (!msgs.length) {
      quiet = true;
      drawQuiet();
      return;
    }
    quiet = false;
    let all = [];
    msgs.forEach((m) => {
      all = all.concat(wrap(m.items));
    });
    drawLines(all.slice(-cap), H - 30);
    tex.needsUpdate = true;
  }
  function push(ro, t0) {
    const items = parse(ro);
    if (!items.length) return;
    msgs.push({ items });
    if (msgs.length > cap) msgs.shift();
    const nl = wrap(items);
    if (quiet || nl.length >= cap) {
      quiet = false;
      if (nl.length >= cap) {
        g.clearRect(0, 0, W, H);
        drawLines(nl.slice(-cap), H - 30);
      } else {
        full();
      }
    } else {
      const sh = nl.length * LH;
      g.globalCompositeOperation = "copy";
      g.drawImage(cv, 0, -sh);
      g.globalCompositeOperation = "source-over";
      drawLines(nl, H - 30);
    }
    tex.needsUpdate = true;
    if (LAT) {
      pend.push(t0 || window.__ircT0 || performance.now());
      if (pend.length > 50) pend.shift();
    }
  }
  function build() {
    readCfg();
    W = WS[cfg.w];
    cap = +cfg.h;
    H = Math.min(1024, 70 + cap * LH);
    FS = 33;
    PAD = 52;
    cv.width = W;
    cv.height = H;
    if (tex) tex.dispose();
    tex = new THREE.CanvasTexture(cv);
    tex.minFilter = THREE.LinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.generateMipmaps = false;
    if (mat) {
      mat.uniforms.uMap.value = tex;
      mat.uniforms.uSZ.value.set(W, H);
    }
    if (mesh) mesh.visible = !!cfg.show;
    document.documentElement.classList.toggle("efir-chat-off", !cfg.show);
  }
  const VS = "varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }";
  const FSH = `precision highp float; varying vec2 vUv; uniform sampler2D uMap; uniform float uFrost, uNight; uniform vec2 uSZ;
  float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3. - 2.*f); return mix(mix(h21(i), h21(i + vec2(1., 0.)), f.x), mix(h21(i + vec2(0., 1.)), h21(i + vec2(1., 1.)), f.x), f.y); }
  float fbm(vec2 p){ float a = .5, s = 0.; for (int i = 0; i < 4; i++){ s += a * vn(p); p *= 2.03; a *= .5; } return s; }
  float sdRR(vec2 p, vec2 b, float r){ vec2 q = abs(p) - b + r; return length(max(q, 0.)) + min(max(q.x, q.y), 0.) - r; }
  void main(){
    vec2 px = (vUv - .5) * uSZ;
    float sd = sdRR(px, uSZ * .5 - vec2(3.), 34.);
    float aa = 1. - smoothstep(-1., 1., sd); if (aa <= 0.) discard;
    float ed = -sd;
    vec3 col = mix(vec3(.05, .04, .04), vec3(.11, .085, .07), vUv.y);
    float a = .46;
    col += uNight * vec3(.10, .08, .05); a += uNight * .06;
    col += (1. - smoothstep(0., 3., ed)) * .30;
    float streak = (1. - smoothstep(0., .10, abs((vUv.x * .55 + vUv.y) - .93))) * .10 + smoothstep(.55, 1., vUv.y) * (1. - vUv.x * .7) * .06;
    col += streak;
    float F = uFrost;
    if (F > .004){
      float m = pow(clamp(1. - ed / (uSZ.x * .12), 0., 1.), 1.6);
      float n = fbm(px * .045 + 7.) * .6 + fbm(px * .17) * .4;
      float fr = clamp(F * m * 1.7 * (.45 + n * .9) - .10 * (1. - F), 0., 1.);
      float cr = 1. - abs(fbm(px * .085 + vec2(3., 1.)) * 2. - 1.);
      fr = clamp(fr + F * m * pow(cr, 6.) * .55, 0., 1.);
      col = mix(col, vec3(.86, .93, 1.), fr * .85); a = mix(a, .9, fr);
      float dt = uSZ.y * .5 - px.y;
      float hS = F * (12. + 24. * fbm(vec2(px.x * .013, 3.7)));
      float roll = (1. - smoothstep(hS - 7., hS, dt)) * step(.001, F);
      vec3 sn = mix(vec3(.80, .87, .97), vec3(1.), clamp(1. - dt / max(hS, 1.), 0., 1.));
      col = mix(col, sn, roll); a = mix(a, .97, roll);
    }
    vec4 t = texture2D(uMap, vUv);
    col = mix(col, t.rgb, t.a); a = max(a, t.a);
    gl_FragColor = vec4(col, a * aa);
  }`;
  let mat = null, mesh = null;
  build();
  mat = new THREE.ShaderMaterial({ uniforms: { uMap: { value: tex }, uFrost: { value: 0 }, uNight: { value: 0 }, uSZ: { value: new THREE.Vector2(W, H) } }, vertexShader: VS, fragmentShader: FSH, transparent: true, depthTest: false, depthWrite: false });
  mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mat);
  mesh.name = "efir-chat-glass";
  mesh.renderOrder = 9999;
  mesh.frustumCulled = false;
  const w3d = new THREE.Group();
  w3d.name = "efir-w3d";
  w3d.visible = false;
  mesh.add(w3d);
  scene.add(mesh);
  const D = 2, MAXA = 10 * Math.PI / 180, LAG = qs.get("c3lag") === "1", SPR = !LAG && qs.get("c3rigid") !== "1";
  mesh.frustumCulled = false;
  const prevW = new THREE.Vector3(), vel = new THREE.Vector3(), off = new THREE.Vector3();
  let init2 = false;
  const v3 = new THREE.Vector3(), tgt = new THREE.Vector3(), loc = new THREE.Vector3(), q = new THREE.Quaternion(), cq = new THREE.Quaternion();
  let init = false, last = performance.now(), frost = 0, night = 0, ftar = 0, lvT = 0;
  const forceF = qs.get("c3frost") != null ? Math.max(0, Math.min(1, +qs.get("c3frost"))) : null, forceN = qs.get("c3night") != null ? qs.get("c3night") === "1" ? 1 : 0 : null;
  mesh.onBeforeRender = () => {
    const now = performance.now(), dt = Math.min(0.1, (now - last) / 1e3);
    last = now;
    if (pend.length) {
      const L = window.__chatLat || (window.__chatLat = { n: 0, avg: 0, max: 0, last: 0 });
      for (const t0 of pend) {
        const d = now - t0;
        L.n++;
        L.avg += (d - L.avg) / L.n;
        L.max = Math.max(L.max, d);
        L.last = d;
        console.log("chatlat мс", d.toFixed(1));
      }
      pend.length = 0;
    }
    camera.updateMatrixWorld();
    const asp = camera.aspect || 16 / 9, halfH = D * Math.tan(camera.fov * Math.PI / 360), halfW = halfH * asp;
    const FR0 = 0.34 * (W / 832) * SZ[cfg.sz], FR = asp < 1 ? Math.min(0.95, FR0 * 1.9) : Math.min(0.6, FR0), wP = 2 * halfW * FR, hP = wP * H / W, m = 2 * halfW * (asp < 1 ? 0.03 : 0.0115);
    tgt.set(-halfW + m + wP / 2, -halfH + m + hP / 2, -D);
    camera.localToWorld(tgt);
    camera.getWorldQuaternion(cq);
    if (!init) {
      mesh.position.copy(tgt);
      mesh.quaternion.copy(cq);
      init = true;
    }
    const k = LAG ? 1 - Math.exp(-dt * 8) : 1;
    mesh.position.lerp(tgt, k);
    loc.copy(mesh.position);
    camera.worldToLocal(loc);
    v3.set(-halfW + m + wP / 2, -halfH + m + hP / 2, -D);
    loc.sub(v3);
    const lim = 2 * halfW * 0.05;
    if (loc.length() > lim) {
      loc.setLength(lim);
      loc.add(v3);
      camera.localToWorld(loc);
      mesh.position.copy(loc);
    }
    if (SPR) {
      if (!init2) {
        prevW.copy(tgt);
        vel.set(0, 0, 0);
        init2 = true;
      }
      loc.copy(prevW);
      camera.worldToLocal(loc);
      v3.set(-halfW + m + wP / 2, -halfH + m + hP / 2, -D);
      off.copy(loc).sub(v3);
      off.z = 0;
      const w = 7;
      vel.addScaledVector(off, -w * w * dt).multiplyScalar(Math.max(0, 1 - 2 * w * dt));
      off.addScaledVector(vel, dt);
      const lim2 = 2 * halfW * 0.07, Lo = off.length();
      if (Lo > 1e-6) off.setLength(lim2 * Math.tanh(Lo / lim2));
      loc.copy(v3).add(off);
      camera.localToWorld(loc);
      mesh.position.copy(loc);
      prevW.copy(loc);
      mesh.quaternion.copy(cq);
    } else if (!LAG) {
      mesh.position.copy(tgt);
      mesh.quaternion.copy(cq);
    } else {
      q.copy(mesh.quaternion);
      const ang = q.angleTo(cq);
      q.slerp(cq, k);
      if (ang > MAXA) q.copy(cq).slerp(mesh.quaternion, MAXA / ang);
      mesh.quaternion.copy(q);
    }
    mesh.scale.set(wP, hP, 1);
    mesh.updateMatrixWorld(true);
    if (now - lvT > 1e3) {
      lvT = now;
      try {
        const NY = window.__ny;
        ftar = NY && NY.level ? Math.max(0, Math.min(1, +NY.level() / 3)) * (NY.stat && NY.stat().level > 0 ? 1 : 0) : 0;
      } catch {
        ftar = 0;
      }
    }
    const tf = forceF != null ? forceF : ftar;
    frost += Math.max(-dt * 0.1, Math.min(dt * 0.083, tf - frost));
    mat.uniforms.uFrost.value = frost;
    const tn = forceN != null ? forceN : window.__vechir && window.__vechir.v > 0.3 ? 1 : 0;
    night += Math.max(-dt * 0.5, Math.min(dt * 0.5, tn - night));
    mat.uniforms.uNight.value = night;
  };
  try {
    document.querySelectorAll("#efChat .rows .ro").forEach((r) => {
      if (!r.classList.contains("out")) {
        const it = parse(r);
        if (it.length) msgs.push({ items: it });
      }
    });
    while (msgs.length > cap) msgs.shift();
  } catch {
  }
  full();
  try {
    document.fonts && document.fonts.load(NORM()).then(sched);
  } catch {
  }
  window.__c3push = push;
  window.__efirChatCfg = () => {
    build();
    full();
  };
  window.__efir = window.__efir || {};
  window.__efir.w3d = w3d;
  window.__efir.c3 = { mesh, redraw: full, frost: () => frost, mat };
  return { mesh, w3d };
}
export {
  initChat3d
};
