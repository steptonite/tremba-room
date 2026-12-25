import { initLive, SLOTS, CHANNEL } from "./ekrany/live.js?v=2";
import { create as createHrymni } from "./hrymni.js?v=1";
const PITCH = 11e-4;
const VS = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const FS = `
uniform sampler2D uMap; uniform vec2 uPix; uniform float uHas, uGlow, uGain, uT, uClean; varying vec2 vUv; /* k32f monitory: uClean = сторінка з текстом */
void main(){
  vec2 g = vUv * uPix; vec2 fw = fwidth(g); float f = max(fw.x, fw.y);
  float subV = 1.0 - smoothstep(0.07, 0.26, fw.x), rowV = 1.0 - smoothstep(0.22, 0.65, f);
  vec2 cell = fract(g); float s3 = cell.x * 3.0; float ch = floor(s3); float fx = fract(s3);
  float wx = smoothstep(0.0, 0.16, fx) * (1.0 - smoothstep(0.80, 0.97, fx));
  vec3 own = vec3(ch < 0.5 ? 1.0 : 0.0, (ch > 0.5 && ch < 1.5) ? 1.0 : 0.0, ch > 1.5 ? 1.0 : 0.0);
  vec3 tri = (vec3(0.07) + own * 0.93) * mix(0.35, 1.0, wx) * 2.3;   // середнє ~1: яскравість не просідає при згасанні
  float wy = smoothstep(0.0, 0.14, cell.y) * (1.0 - smoothstep(0.84, 1.0, cell.y));
  float gap = mix(1.0, mix(0.35, 1.0, wy) * 1.18, rowV);               // темні міжпіксельні щілини по вертикалі
  vec3 mask = mix(mix(vec3(1.0), tri, subV) * gap, vec3(1.0), uClean); // без тріад і щілин: на тексті вони дають муар
  vec3 c = texture2D(uMap, vUv).rgb;
  vec3 bloom = texture2D(uMap, vUv, 4.5).rgb;
  vec3 base = uHas > 0.5 ? c : vec3(0.010, 0.012, 0.016) + 0.012 * vec3(sin(vUv.y * 40.0 + uT) * 0.5 + 0.5);
  vec3 col = base * mask * uGain + bloom * uGlow * (1.0 - 0.8 * uClean) * (uHas > 0.5 ? 1.0 : 0.0);
  vec2 q = vUv - 0.5; col *= 1.0 - 0.35 * dot(q, q);                     // легке віньєтування скла
  col += (1.0 - uHas) * mask * 0.012;                                    // без контенту: ледь видима сітка
  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
}`;
const hash = (s) => {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = h * 31 + s.charCodeAt(i) | 0;
  return Math.abs(h);
};
const FF = '"Fixel",system-ui,-apple-system,"Segoe UI",sans-serif';
async function initEkrany(ctx) {
  const { THREE, scene, camera, splat, SplatEdit, SplatEditSdf, SplatEditSdfType, SplatEditRgbaBlendMode, qs, renderer } = ctx;
  let J;
  try {
    const r = await fetch("ny/ekrany_scene.json?v=" + Date.now());
    if (!r.ok) return;
    J = await r.json();
  } catch (e) {
    return;
  }
  const pitch = +(qs && qs.get("ek_pitch")) || PITCH, S = J.S;
  const cutMode = qs && qs.get("ek_cut");
  function cutOnce() {
    const ps = splat && splat.packedSplats;
    if (!ps || !ps.numSplats) return -1;
    console.time("ek_cut");
    const bx = J.screens.map((s) => {
      const q = new THREE.Quaternion(...s.obb.q).invert(), m = new THREE.Matrix4().makeRotationFromQuaternion(q).elements, c = s.obb.c, h = s.obb.h;
      const r = Math.hypot(h[0], h[1], h[2]);
      return { c, h, m, r2: r * r };
    });
    const hits = [], v = new THREE.Vector3(), pw = new THREE.Vector3();
    const W = splat.matrixWorld;
    const pl = J.screens.map((s) => {
      const P = s.plate, k = P.w / P.w_m;
      return { c: P.center, N: P.normal, R: P.right, U: P.up, hw: P.w / 2 + (+(qs && qs.get("ek_pad")) || 0.02) * k, hh: P.h / 2 + (+(qs && qs.get("ek_pad")) || 0.02) * k, dm: (+(qs && qs.get("ek_dm")) || 0.06) * k };
    });
    let nOb = 0, nPl = 0;
    const BACK = !(qs && qs.get("ek_back") === "0");
    ps.forEachSplat((i, c, s2) => {
      pw.copy(c);
      if (W) pw.applyMatrix4(W);
      for (const p of pl) {
        const dx = pw.x - p.c[0], dy = pw.y - p.c[1], dz = pw.z - p.c[2];
        const d = dx * p.N[0] + dy * p.N[1] + dz * p.N[2];
        const ms = Math.max(s2.x, s2.y, s2.z);
        if (d > 2 * ms + p.dm || d < 0 && (!BACK || -d > 2 * ms)) continue;
        const u = dx * p.R[0] + dy * p.R[1] + dz * p.R[2], vv = dx * p.U[0] + dy * p.U[1] + dz * p.U[2];
        if (Math.abs(u) > p.hw || Math.abs(vv) > p.hh) continue;
        if (d <= p.dm || d <= 2 * ms) {
          hits.push(i);
          nPl++;
          return;
        }
      }
      for (const b of bx) {
        const dx = pw.x - b.c[0], dy = pw.y - b.c[1], dz = pw.z - b.c[2];
        if (dx * dx + dy * dy + dz * dz > b.r2) continue;
        const e = b.m;
        const lx = e[0] * dx + e[4] * dy + e[8] * dz, ly = e[1] * dx + e[5] * dy + e[9] * dz, lz = e[2] * dx + e[6] * dy + e[10] * dz;
        if (Math.abs(lx) <= b.h[0] && Math.abs(ly) <= b.h[1] && Math.abs(lz) <= b.h[2]) {
          hits.push(i);
          nOb++;
          break;
        }
      }
    });
    if (hits.length) {
      const set = new Set(hits), cc = new THREE.Vector3(), ss = new THREE.Vector3(), qq = new THREE.Quaternion(), col = new THREE.Color();
      const rec = [];
      ps.forEachSplat((i, c, s2, q, o, k) => {
        if (set.has(i)) rec.push([i, c.clone(), s2.clone(), q.clone(), k.clone()]);
      });
      for (const [i, c, s2, q, k] of rec) ps.setSplat(i, c, s2, q, 0, k);
      ps.needsUpdate = true;
    }
    console.timeEnd("ek_cut");
    window.__ekCutN = hits.length;
    window.__ekCutPl = nPl;
    window.__ekCutOb = nOb;
    return hits.length;
  }
  if (cutMode === "sdf") {
    try {
      const ed = new SplatEdit({ rgbaBlendMode: SplatEditRgbaBlendMode.MULTIPLY, softEdge: +(qs.get("ek_soft") || 4e-3), sdfSmooth: 0, invert: false });
      for (const s of J.screens) {
        const b = new SplatEditSdf({ type: SplatEditSdfType.BOX, radius: 0, opacity: 0, color: new THREE.Color(1, 1, 1) });
        b.position.set(...s.obb.c);
        b.scale.set(...s.obb.h);
        b.quaternion.set(...s.obb.q);
        ed.add(b);
      }
      (splat || scene).add(ed);
      window.__ekEdit = ed;
    } catch (e) {
      console.warn("ekrany edit", e);
    }
  } else if (cutMode !== "0") {
    try {
      await splat.initialized;
      const t0 = performance.now(), n = cutOnce();
      window.__ekCutMs = performance.now() - t0;
      console.log("ekrany cut", n, "splats", Math.round(window.__ekCutMs), "ms");
      window.__ekCut = cutOnce;
    } catch (e) {
      console.warn("ekrany cut", e);
    }
  }
  const group = new THREE.Group();
  group.name = "ekrany";
  const out = [];
  const LIFT = 0.012;
  const mkTex = (cv) => {
    const t = new THREE.CanvasTexture(cv);
    t.colorSpace = THREE.SRGBColorSpace;
    t.generateMipmaps = true;
    t.minFilter = THREE.LinearMipmapLinearFilter;
    t.magFilter = THREE.LinearFilter;
    t.anisotropy = 8;
    return t;
  };
  for (const s of J.screens) {
    const P = s.plate, asp = P.w / P.h, H = P.h > P.w ? 640 : 360, W = Math.round(H * asp);
    const page = /YouTube/i.test(s.slot), ss = page ? 2.5 : 1;
    const cv = document.createElement("canvas");
    cv.width = Math.round(W * ss);
    cv.height = Math.round(H * ss);
    const g = cv.getContext("2d");
    g.scale(cv.width / W, cv.height / H);
    const tex = mkTex(cv);
    const mat = new THREE.ShaderMaterial({
      vertexShader: VS,
      fragmentShader: FS,
      toneMapped: false,
      depthWrite: true,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
      uniforms: { uMap: { value: tex }, uPix: { value: new THREE.Vector2(Math.round(P.w_m / pitch), Math.round(P.h_m / pitch)) }, uHas: { value: 1 }, uGlow: { value: 0.22 }, uGain: { value: 1 }, uT: { value: 0 }, uClean: { value: page ? 1 : 0 } }
    });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(P.w, P.h), mat);
    mesh.name = "ekran_" + s.idx;
    mesh.frustumCulled = false;
    mesh.renderOrder = 3;
    mesh.matrixAutoUpdate = false;
    const R = new THREE.Vector3(...P.right), U = new THREE.Vector3(...P.up), N = new THREE.Vector3(...P.normal);
    mesh.matrix.makeBasis(R, U, N).setPosition(P.center[0] + N.x * LIFT, P.center[1] + N.y * LIFT, P.center[2] + N.z * LIFT);
    mesh.matrixWorldNeedsUpdate = true;
    mesh.onBeforeRender = () => {
      rec.seen = performance.now();
    };
    group.add(mesh);
    if (!(qs && qs.get("ek_frame") === "0")) {
      const fw = (+(qs && qs.get("ek_frame_w")) || 0.012) * (P.w / P.w_m), a = P.w / 2, b = P.h / 2, sh = new THREE.Shape([[-a, -b], [a, -b], [a, b], [-a, b]].map((q) => new THREE.Vector2(...q)));
      sh.holes.push(new THREE.Path([[-a + fw, -b + fw], [-a + fw, b - fw], [a - fw, b - fw], [a - fw, -b + fw]].map((q) => new THREE.Vector2(...q))));
      const fr = new THREE.Mesh(new THREE.ShapeGeometry(sh), new THREE.MeshBasicMaterial({ color: 723726, toneMapped: false, fog: false }));
      fr.name = "ekran_ramka_" + s.idx;
      fr.matrixAutoUpdate = false;
      fr.matrix.makeBasis(R, U, N).setPosition(P.center[0] + N.x * (LIFT + 0.05), P.center[1] + N.y * (LIFT + 0.05), P.center[2] + N.z * (LIFT + 0.05));
      fr.matrixWorldNeedsUpdate = true;
      group.add(fr);
    }
    const rec = { idx: s.idx, name: s.name, slot: s.slot, mesh, mat, cv, g, tex, seen: 0, last: 0, W, H, kind: s.slot === "chat" ? "chat" : "stub", gain: 1 };
    if (page) {
      const fw = (+(qs && qs.get("ek_frame_w")) || 0.012) * (P.w / P.w_m);
      rec.inset = [W * (fw / P.w + 4e-3), H * (fw / P.h + 4e-3)];
    }
    out.push(rec);
  }
  const hc = document.createElement("canvas");
  hc.width = hc.height = 64;
  {
    const x = hc.getContext("2d"), gr = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, "rgba(255,255,255,0.55)");
    gr.addColorStop(0.5, "rgba(255,255,255,0.18)");
    gr.addColorStop(1, "rgba(255,255,255,0)");
    x.fillStyle = gr;
    x.fillRect(0, 0, 64, 64);
  }
  const htex = new THREE.CanvasTexture(hc);
  const halos = [], lightS = [];
  let glowEd = null;
  try {
    if (SplatEdit && splat && !(qs && qs.get("ek_glow") === "0")) {
      glowEd = new SplatEdit({ rgbaBlendMode: SplatEditRgbaBlendMode.MULTIPLY, softEdge: 1.6, sdfSmooth: 0 });
      splat.add(glowEd);
    }
  } catch (e) {
    glowEd = null;
  }
  for (const s of J.screens) {
    const P = s.plate, N = new THREE.Vector3(...P.normal), R = new THREE.Vector3(...P.right), Up = new THREE.Vector3(...P.up);
    const hm = new THREE.Mesh(new THREE.PlaneGeometry(P.w * 1.7, P.h * 1.7), new THREE.MeshBasicMaterial({ map: htex, color: new THREE.Color(0.55, 0.68, 1), transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, fog: false }));
    hm.matrixAutoUpdate = false;
    hm.matrix.makeBasis(R, Up, N).setPosition(P.center[0] + N.x * LIFT * 3, P.center[1] + N.y * LIFT * 3, P.center[2] + N.z * LIFT * 3);
    hm.matrixWorldNeedsUpdate = true;
    hm.renderOrder = 3.5;
    hm.frustumCulled = false;
    group.add(hm);
    halos.push(hm);
    if (glowEd) {
      const sd = new SplatEditSdf({ type: "sphere", radius: Math.max(P.w, P.h) * 0.7, color: new THREE.Color(1, 1, 1), opacity: 1 });
      sd.position.set(P.center[0] + N.x * 0.35, P.center[1] + N.y * 0.35, P.center[2] + N.z * 0.35);
      glowEd.add(sd);
      lightS.push(sd);
    }
  }
  const NK = { day: 0, evening: 0.6, night: 1 };
  let nk = 0, nkT = 0, nkRaf = 0;
  const applyNk = (k) => {
    nk = k;
    for (const r of out) {
      r.mat.uniforms.uGain.value = (1 + 0.45 * k) * r.gain;
      r.mat.uniforms.uGlow.value = (0.22 + 0.4 * k) * r.gain * r.gain;
    }
    for (const h of halos) h.material.opacity = 0.5 * k;
    for (const sd of lightS) {
      const g = 0.55 * k;
      sd.color.setRGB(1 + g * 0.55, 1 + g * 0.8, 1 + g * 1.25);
    }
  };
  const stepNk = () => {
    nkRaf = 0;
    const d = nkT - nk;
    if (Math.abs(d) < 5e-3) {
      applyNk(nkT);
      return;
    }
    applyNk(nk + d * 0.12);
    nkRaf = requestAnimationFrame(stepNk);
  };
  const setNk = (st) => {
    nkT = NK[st] !== void 0 ? NK[st] : 0;
    if (!nkRaf) nkRaf = requestAnimationFrame(stepNk);
  };
  window.addEventListener("lightchange", (e) => setNk(e.detail && e.detail.state));
  setNk(window.__light ? window.__light.state : "day");
  scene.add(group);
  if (qs && qs.get("ek_tint") === "1") for (const s of J.screens) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(2, 2, 2), new THREE.MeshBasicMaterial({ color: 16711935, wireframe: true }));
    m.position.set(...s.obb.c);
    m.scale.set(...s.obb.h);
    m.quaternion.set(...s.obb.q);
    group.add(m);
  }
  let hr = null, hrBorn = performance.now();
  {
    const p = qs && qs.get("ek_hrymni");
    let m = "";
    try {
      m = localStorage.getItem("ek_mon2") || "";
    } catch (e) {
    }
    const r = [...out].reverse().find((o) => o.kind === "chat");
    if (r && (p === "1" || p !== "0" && m === "hrymni")) {
      hr = createHrymni({ ff: FF });
      r.kind = "hrymni";
      r.last = 0;
    }
  }
  const hrFeed = () => {
    let s = null;
    try {
      s = window.__chatSrc && window.__chatSrc();
    } catch (e) {
    }
    const L = s && s.msgs || [];
    let i = L.length;
    while (i > 0 && L[i - 1].born > hrBorn) i--;
    for (; i < L.length; i++) {
      const q = L[i];
      hrBorn = q.born;
      if (q.login) hr.push(q.login, (q.toks || []).map((t) => t.e ? t.n : t.t).join(""), {});
    }
  };
  const chat = [];
  let chatDirty = true;
  const addMsg = (nick, text) => {
    nick = String(nick || "").trim().slice(0, 24);
    text = String(text || "").replace(/\s+/g, " ").trim().slice(0, 240);
    if (!text && !nick) return;
    chat.push({ nick, text, col: `hsl(${hash(nick) % 360},70%,68%)` });
    while (chat.length > 40) chat.shift();
    chatDirty = true;
  };
  const fromRow = (ro) => {
    try {
      const nk2 = ro.querySelector(".nk"), nick = nk2 ? nk2.textContent : "";
      let t = "";
      const t2 = ro.querySelector(".t2");
      let n = t2 ? t2.nextSibling : null;
      if (!n) t = ro.textContent.replace(nick, "").replace(/^\s*:\s*/, "");
      else for (; n; n = n.nextSibling) t += n.nodeType === 3 ? n.textContent : n.tagName === "IMG" ? (n.alt || "") + " " : n.textContent || "";
      addMsg(nick, t);
    } catch (e) {
    }
  };
  try {
    document.querySelectorAll("#efChat .rows .ro").forEach((r) => {
      if (!r.classList.contains("out")) fromRow(r);
    });
  } catch (e) {
  }
  const hook = () => {
    const f = window.__c3push;
    if (typeof f === "function" && !f.__ek) {
      const w = function(ro, t0) {
        try {
          fromRow(ro);
        } catch (e) {
        }
        return f.apply(this, arguments);
      };
      w.__ek = 1;
      window.__c3push = w;
    }
  };
  let hk = 0;
  if (!qs || qs.get("ek_n624") === "0") {
    hook();
    hk = setInterval(hook, 1e3);
  }
  const wrapText = (g, text, maxW) => {
    const words = text.split(" "), lines = [];
    let cur = "";
    for (const w of words) {
      const t = cur ? cur + " " + w : w;
      if (g.measureText(t).width > maxW && cur) {
        lines.push(cur);
        cur = w;
      } else cur = t;
    }
    if (cur) lines.push(cur);
    return lines;
  };
  function drawChat(r, now) {
    const { g, W, H } = r;
    g.fillStyle = "#0e0e10";
    g.fillRect(0, 0, W, H);
    const hh = Math.round(W * 0.115);
    g.fillStyle = "#18181b";
    g.fillRect(0, 0, W, hh);
    g.fillStyle = "#9146ff";
    g.fillRect(0, hh - 3, W, 3);
    g.textBaseline = "middle";
    g.fillStyle = "#efeff1";
    g.font = `700 ${Math.round(hh * 0.5)}px ${FF}`;
    g.textAlign = "center";
    g.fillText("ЧАТ  thetremba", W / 2, hh / 2);
    g.textAlign = "left";
    g.textBaseline = "alphabetic";
    const fs = Math.round(W * 0.062), lh = Math.round(fs * 1.32), pad = Math.round(W * 0.05);
    let y = H - pad;
    if (!chat.length) {
      g.fillStyle = "rgba(239,239,241,.55)";
      g.font = `500 ${fs}px ${FF}`;
      g.fillText(Math.floor(now / 600) % 2 ? "чекаємо повідомлень…" : "чекаємо повідомлень_", pad, hh + lh * 1.4);
      return;
    }
    for (let i = chat.length - 1; i >= 0 && y > hh + lh; i--) {
      const m = chat[i];
      g.font = `700 ${fs}px ${FF}`;
      const pw = g.measureText(m.nick + ": ").width;
      g.font = `500 ${fs}px ${FF}`;
      const lns = wrapText(g, m.text || " ", W - pad * 2 - pw);
      const yy = y - (lns.length - 1) * lh;
      g.font = `700 ${fs}px ${FF}`;
      g.fillStyle = m.col;
      g.fillText(m.nick + ":", pad, yy);
      g.font = `500 ${fs}px ${FF}`;
      g.fillStyle = "#efeff1";
      lns.forEach((l, k) => g.fillText(l, pad + pw, yy + k * lh));
      y = yy - lh * 1.15;
    }
  }
  const PAL = [["#ffb060", "#7a4bff", "#2b6bff"], ["#8a5cff", "#ff8a4d", "#3dd9ff"], ["#ff7a59", "#5b6bff", "#b45cff"], ["#ffc27a", "#4d7bff", "#9a4dff"]];
  function drawStub(r, now) {
    const { g, W, H } = r, t = now / 1e3, P = PAL[r.idx % PAL.length], m = Math.max(W, H);
    g.globalCompositeOperation = "source-over";
    g.fillStyle = "#07060c";
    g.fillRect(0, 0, W, H);
    g.globalCompositeOperation = "lighter";
    for (let k = 0; k < 4; k++) {
      const ph = r.idx * 1.7 + k * 1.9, x = W * (0.5 + 0.38 * Math.sin(t * (0.07 + k * 0.021) + ph)), y = H * (0.5 + 0.36 * Math.cos(t * (0.055 + k * 0.017) + ph * 1.3)), rad = m * (0.42 + 0.1 * Math.sin(t * 0.1 + ph));
      const gr = g.createRadialGradient(x, y, 0, x, y, rad);
      gr.addColorStop(0, P[k % 3] + "66");
      gr.addColorStop(0.5, P[k % 3] + "1c");
      gr.addColorStop(1, P[k % 3] + "00");
      g.fillStyle = gr;
      g.fillRect(0, 0, W, H);
    }
    g.globalCompositeOperation = "source-over";
    const v = g.createRadialGradient(W / 2, H / 2, m * 0.25, W / 2, H / 2, m * 0.75);
    v.addColorStop(0, "rgba(0,0,0,0)");
    v.addColorStop(1, "rgba(0,0,0,.55)");
    g.fillStyle = v;
    g.fillRect(0, 0, W, H);
    g.textAlign = "right";
    g.textBaseline = "alphabetic";
    g.font = `500 ${Math.round(Math.min(W, H) * 0.045)}px ${FF}`;
    g.fillStyle = "rgba(255,255,255,.38)";
    g.fillText("thetremba", W - W * 0.05, H - H * 0.05);
    g.textAlign = "left";
  }
  const mon = qs && qs.get("ek_n624") === "0" ? null : (() => {
    let fr = null, pm = null, fontsOk = false;
    const inView = (r) => {
      try {
        if (!fr) {
          fr = new THREE.Frustum();
          pm = new THREE.Matrix4();
        }
        pm.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
        fr.setFromProjectionMatrix(pm);
        return fr.intersectsObject(r.mesh);
      } catch (e) {
        return true;
      }
    };
    try {
      Promise.all(["500", "600", "700"].map((w) => document.fonts.load(w + " 30px Fixel"))).then(() => {
        fontsOk = true;
      }, () => {
      });
    } catch (e) {
    }
    const info = () => {
      try {
        return window.__cardInfo && window.__cardInfo() || {};
      } catch (e) {
        return {};
      }
    };
    const src = () => {
      try {
        return window.__chatSrc && window.__chatSrc() || null;
      } catch (e) {
        return null;
      }
    };
    const avatar = (g, c, cx, cy, R) => {
      g.save();
      g.beginPath();
      g.arc(cx, cy, R, 0, 7);
      g.clip();
      if (c.logo) g.drawImage(c.logo, cx - R, cy - R, R * 2, R * 2);
      else {
        const fg = g.createLinearGradient(cx - R, cy - R, cx + R, cy + R);
        fg.addColorStop(0, "#ffd08a");
        fg.addColorStop(1, "#ff9a2e");
        g.fillStyle = fg;
        g.fillRect(cx - R, cy - R, R * 2, R * 2);
        g.fillStyle = "#2a1604";
        g.font = `700 ${Math.round(R * 1.2)}px ${FF}`;
        g.textAlign = "center";
        g.textBaseline = "middle";
        g.fillText(((c.name || c.ch || CHANNEL)[0] || "?").toUpperCase(), cx, cy + R * 0.07);
      }
      g.restore();
    };
    function card(r, now) {
      const c = info(), name = c.name || c.ch || CHANNEL, live2 = !!c.live, show = !!c.show;
      const key = [live2, show, name, !!c.logo, fontsOk].join("|");
      if (r.key === key && !(show && live2 && now - r.last >= 125)) return;
      if (r.key !== void 0 && !inView(r)) return;
      r.key = key;
      r.last = now;
      const { g, W, H } = r, cx = W / 2, R = 75, cy = 118;
      g.fillStyle = "#101114";
      g.fillRect(0, 0, W, H);
      const gl = g.createRadialGradient(cx, cy, R * 0.8, cx, cy, R * 3.2);
      gl.addColorStop(0, live2 ? "rgba(255,80,90,.24)" : "rgba(160,190,255,.17)");
      gl.addColorStop(1, "rgba(0,0,0,0)");
      g.fillStyle = gl;
      g.fillRect(0, 0, W, H);
      avatar(g, c, cx, cy, R);
      g.lineWidth = 6;
      g.strokeStyle = live2 ? "rgba(255,90,100,.95)" : "rgba(255,255,255,.4)";
      g.beginPath();
      g.arc(cx, cy, R + 8, 0, 7);
      g.stroke();
      g.textAlign = "center";
      g.textBaseline = "alphabetic";
      g.fillStyle = "#fff";
      let nf = 58;
      g.font = `700 ${nf}px ${FF}`;
      while (nf > 34 && g.measureText(name).width > W - 60) {
        nf -= 4;
        g.font = `700 ${nf}px ${FF}`;
      }
      g.fillText(name, cx, cy + R + 66);
      if (show) {
        const lab = live2 ? "наживо" : "офлайн", pu = live2 ? 0.55 + 0.45 * Math.sin(now / 550) : 1;
        g.font = `600 34px ${FF}`;
        const pw = g.measureText(lab).width + 90, ph = 54, py = cy + R + 84;
        g.fillStyle = live2 ? "rgba(225,35,50,.95)" : "rgba(110,116,130,.75)";
        g.beginPath();
        g.roundRect(cx - pw / 2, py, pw, ph, ph / 2);
        g.fill();
        g.fillStyle = live2 ? `rgba(255,255,255,${0.4 + 0.6 * pu})` : "rgba(212,217,228,.9)";
        g.beginPath();
        g.arc(cx - pw / 2 + 30, py + ph / 2, 10, 0, 7);
        g.fill();
        g.fillStyle = "#fff";
        g.textAlign = "left";
        g.fillText(lab, cx - pw / 2 + 52, py + 39);
      }
      g.textAlign = "left";
      r.tex.needsUpdate = true;
    }
    const cache = /* @__PURE__ */ new WeakMap();
    const bdg = /* @__PURE__ */ new Map();
    let bver = 0;
    const MODB = "https://static-cdn.jtvnw.net/badges/v1/3267646d-33f0-4b17-b3df-f923a41db1d0/2";
    const badge = (u) => {
      let o = bdg.get(u);
      if (o) return o;
      const im = new Image();
      o = { im, ok: false, err: false };
      bdg.set(u, o);
      im.crossOrigin = "anonymous";
      im.onload = () => {
        o.ok = true;
        bver++;
      };
      im.onerror = () => {
        o.err = true;
        bver++;
      };
      im.src = u;
      return o;
    };
    function layout(r, m, s) {
      let per = cache.get(m);
      if (!per) cache.set(m, per = {});
      const hit = per[r.idx];
      if (hit && hit.toks === m.toks && hit.ev === s.ev && hit.f === fontsOk && hit.b === bver) return hit.lines;
      const { g } = r, { x0, x1, fs, lh, eh, bs, bgap, elh } = r.box, BOLD = `700 ${fs}px ${FF}`, NORM = `500 ${fs}px ${FF}`;
      const newLine = () => {
        const l = [];
        l.h = lh;
        return l;
      };
      const lines = [newLine()];
      let x = x0;
      const nl = () => {
        lines.push(newLine());
        x = x0;
      };
      const put = (it, w) => {
        if (x + w > x1 && x > x0) nl();
        it.x = x;
        const l = lines[lines.length - 1];
        l.push(it);
        if (it.em) l.h = elh;
        x += w;
      };
      const word = (t, col2, font) => {
        g.font = font;
        let w = g.measureText(t).width;
        if (x + w > x1 && x > x0 && w <= x1 - x0) nl();
        while (x + w > x1) {
          let n = t.length - 1;
          while (n > 0 && x + g.measureText(t.slice(0, n)).width > x1) n--;
          if (!n) {
            if (x > x0) {
              nl();
              continue;
            }
            n = 1;
          }
          if (/[\uD800-\uDBFF]/.test(t[n - 1])) n = n > 1 ? n - 1 : 2;
          put({ s: t.slice(0, n), col: col2, font }, g.measureText(t.slice(0, n)).width);
          t = t.slice(n);
          if (!t) return;
          nl();
          w = g.measureText(t).width;
        }
        put({ s: t, col: col2, font }, w);
      };
      const space = () => {
        if (x > x0) {
          g.font = NORM;
          x += g.measureText(" ").width;
        }
      };
      if (m.name) {
        const urls = m.badges && m.badges.length ? m.badges : m.mod ? [MODB] : [];
        for (const u of urls) {
          const o = badge(u);
          if (o.err) continue;
          put({ bd: o, w: bs }, bs);
          x += bgap;
        }
        const label = m.act ? m.name : m.name + ":";
        g.font = BOLD;
        const nw = g.measureText(label).width;
        word(label, m.color || "#efeff1", nw > x1 - x0 ? `700 ${Math.floor(fs * (x1 - x0) / nw)}px ${FF}` : BOLD);
        space();
      }
      const col = m.act && m.color ? m.color : "#efeff1";
      for (const t of m.toks || []) {
        if (t.e) {
          let o = null;
          try {
            o = window.__chatEmo && window.__chatEmo(t.e);
          } catch (e) {
          }
          if (o && o.ok && o.im.naturalHeight) {
            const w = Math.min(x1 - x0, eh * o.im.naturalWidth / o.im.naturalHeight);
            put({ im: o.im, w, em: 1 }, w);
          } else word(String(t.n || ""), col, NORM);
        } else if (/^\s+$/.test(t.t)) space();
        else word(String(t.t), col, NORM);
      }
      per[r.idx] = { toks: m.toks, ev: s.ev, f: fontsOk, b: bver, lines };
      return lines;
    }
    const NONE = [];
    const geom = (r) => {
      const P = J.screens.find((q) => q.idx === r.idx).plate, frame = Math.ceil(0.012 * r.W / P.w_m), fs = Math.round(Math.min(r.W, r.H) * 0.05), k = fs / 13, pad = frame + Math.round(12 * k);
      return { frame, pad, x0: pad, x1: r.W - pad, fs, lh: Math.round(20 * k), eh: Math.round(28 * k), elh: Math.round(30 * k), bs: Math.round(18 * k), bgap: Math.round(4 * k), gap: Math.round(8 * k), head: frame + Math.round(30 * k) };
    };
    function chatDraw(r, now) {
      const s = src(), msgs = s && s.msgs || NONE, last2 = msgs[msgs.length - 1];
      if (r.k && r.k[0] === msgs && r.k[1] === msgs.length && r.k[2] === last2 && r.k[3] === (last2 && last2.toks) && r.k[4] === (s && s.ev) && r.k[5] === (s && s.open) && r.k[6] === bver && r.k[7] === fontsOk) return;
      if (r.k && (now - r.last < 250 || !inView(r))) return;
      r.k = [msgs, msgs.length, last2, last2 && last2.toks, s && s.ev, s && s.open, bver, fontsOk];
      r.last = now;
      r.box = r.box || geom(r);
      const { g, W, H } = r, { frame, pad, fs, lh, eh, bs, gap, head } = r.box;
      g.fillStyle = "#18181b";
      g.fillRect(0, 0, W, H);
      let y = H - frame - gap;
      const top = head + gap;
      let drawn = 0;
      g.textAlign = "left";
      g.textBaseline = "middle";
      for (let i = msgs.length - 1; i >= 0 && y - lh / 2 >= top; i--) {
        const m = msgs[i];
        if (!m || !m.toks || !m.toks.length) continue;
        const lines = layout(r, m, s);
        for (let j = lines.length - 1; j >= 0; j--) {
          const l = lines[j], cy = y - l.h / 2;
          if (cy - l.h / 2 < top - gap) {
            y = 0;
            break;
          }
          for (let n = 0; n < l.length; n++) {
            const it = l[n];
            if (it.bd) {
              if (it.bd.ok) g.drawImage(it.bd.im, it.x, cy - bs / 2, bs, bs);
            } else if (it.im) {
              if (it.im.naturalHeight) g.drawImage(it.im, it.x, cy - eh / 2, it.w, eh);
            } else {
              g.font = it.font;
              g.fillStyle = it.col;
              g.fillText(it.s, it.x, cy);
            }
          }
          y -= l.h;
        }
        drawn++;
        y -= gap;
      }
      g.textAlign = "center";
      if (!drawn) {
        g.fillStyle = "rgba(239,239,241,.55)";
        g.font = `500 ${fs}px ${FF}`;
        g.fillText(s && s.open ? "поки тихо" : "чат підключається", W / 2, (head + H) / 2);
      }
      g.fillStyle = "#18181b";
      g.fillRect(0, 0, W, head);
      g.fillStyle = "#35353b";
      g.fillRect(0, head, W, Math.max(1, Math.round(fs / 13)));
      g.fillStyle = "#efeff1";
      g.font = `600 ${fs}px ${FF}`;
      g.fillText("Чат", W / 2, frame + (head - frame) / 2);
      g.textAlign = "left";
      g.textBaseline = "alphabetic";
      r.tex.needsUpdate = true;
    }
    return { card, chatDraw, n: () => {
      const s = src();
      return s ? s.msgs.length : 0;
    } };
  })();
  if (mon) {
    for (const r of out) if (SLOTS[r.idx] === "stream") r.kind = "card";
  }
  let lumX = null;
  let lumW = null, lumN = 0;
  const lumP = /* @__PURE__ */ new Map();
  function dimByLum(r) {
    try {
      if (!lumW) {
        lumW = new Worker(URL.createObjectURL(new Blob(["const g = new OffscreenCanvas(16, 16).getContext('2d', { willReadFrequently: true }); onmessage = (e) => { const { id, bm } = e.data; g.clearRect(0, 0, 16, 16); g.drawImage(bm, 0, 0, 16, 16); bm.close(); const d = g.getImageData(0, 0, 16, 16).data; let L = 0; for (let i = 0; i < d.length; i += 4) L += Math.pow((0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]) / 255, 2.2); postMessage({ id, L }); };"], { type: "text/javascript" })));
        lumW.onmessage = (e) => {
          const q = lumP.get(e.data.id);
          lumP.delete(e.data.id);
          if (q) {
            q.gain = Math.min(1, Math.max(0.3, 0.25 / Math.max(0.01, e.data.L / 256)));
            applyNk(nk);
          }
        };
      }
      if (!window.createImageBitmap) return dimSync(r);
      const id = ++lumN;
      lumP.set(id, r);
      createImageBitmap(r.cv).then((bm) => lumW.postMessage({ id, bm }, [bm])).catch(() => {
        lumP.delete(id);
        dimSync(r);
      });
    } catch (e) {
      dimSync(r);
    }
  }
  function dimSync(r) {
    try {
      if (!lumX) {
        const c = document.createElement("canvas");
        c.width = c.height = 16;
        lumX = c.getContext("2d", { willReadFrequently: true });
      }
      const x = lumX;
      x.clearRect(0, 0, 16, 16);
      x.drawImage(r.cv, 0, 0, 16, 16);
      const d = x.getImageData(0, 0, 16, 16).data;
      let L = 0;
      for (let i = 0; i < d.length; i += 4) L += Math.pow((0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]) / 255, 2.2);
      r.gain = Math.min(1, Math.max(0.3, 0.25 / Math.max(0.01, L / 256)));
      applyNk(nk);
    } catch (e) {
      console.warn("ekrany dim", e);
    }
  }
  const YT_EVERY = 6 * 36e5;
  const ytUrl = (() => {
    try {
      const p = qs?.get("ek_yt");
      if (p === "0") return null;
      if (p) {
        const u = new URL(p, location.href);
        return u.origin === new URL(location.href).origin ? u.href : null;
      }
      return location.host === "steptonite.github.io" ? "https://steptonite.github.io/tremba-klipy/yt.json" : null;
    } catch (e) {
      return null;
    }
  })();
  let ytFresh = null, ytFile = "", ytAt = 0, ytTimer = 0, ytBusy = false, ytGone = false;
  const ytPaint = (r, im) => {
    if (r.vidOwn || r.ov) return;
    const [ix, iy] = r.inset || [0, 0];
    const s = Math.min((r.W - 2 * ix) / im.width, (r.H - 2 * iy) / im.height);
    const w = im.width * s, h = im.height * s;
    r.g.globalCompositeOperation = "source-over";
    r.g.globalAlpha = 1;
    r.g.fillStyle = "#fff";
    r.g.fillRect(0, 0, r.W, r.H);
    r.g.imageSmoothingQuality = "high";
    r.g.drawImage(im, (r.W - w) / 2, (r.H - h) / 2, w, h);
    dimByLum(r);
    r.tex.needsUpdate = true;
    r.ext = true;
  };
  const loadYT = (r) => {
    r.back = () => loadYT(r);
    if (ytFresh) return ytPaint(r, ytFresh);
    const im = new Image();
    im.onload = () => {
      if (!ytFresh) ytPaint(r, im);
    };
    im.src = "ekrany/yt_tremba.jpg";
  };
  const ytCheck = () => {
    if (ytGone || ytBusy || document.hidden || Date.now() - ytAt < YT_EVERY) return;
    ytAt = Date.now();
    ytBusy = true;
    fetch(ytUrl, { cache: "no-cache" }).then((x) => x.ok ? x.json() : null).then((m) => {
      const file = m && m.file;
      if (ytGone || typeof file !== "string" || !/^yt-[0-9a-f]{12}\.jpg$/.test(file) || file === ytFile) {
        ytBusy = false;
        return;
      }
      const im = new Image();
      im.onerror = () => {
        ytBusy = false;
      };
      im.onload = () => {
        im.onload = im.onerror = null;
        ytBusy = false;
        if (ytGone || !im.width || !im.height) return;
        ytFresh = im;
        ytFile = file;
        for (const r of out) if (r.kind === "yt" && /YouTube/i.test(r.slot)) ytPaint(r, im);
      };
      im.src = new URL(file, new URL(ytUrl, location.href)).href;
    }).catch(() => {
      ytBusy = false;
    });
  };
  const ytStop = () => {
    ytGone = true;
    ytFresh = null;
    clearInterval(ytTimer);
    document.removeEventListener("visibilitychange", ytCheck);
  };
  for (const r of out) if (/YouTube/i.test(r.slot)) {
    r.kind = "yt";
    loadYT(r);
  }
  if (ytUrl && out.some((r) => /YouTube/i.test(r.slot))) {
    ytCheck();
    ytTimer = setInterval(ytCheck, 6e5);
    document.addEventListener("visibilitychange", ytCheck);
  }
  const slides = out.filter((r) => r.idx === 1 || r.idx === 4), slT = [];
  let slGone = false;
  if (slides.length && !(qs && qs.get("ek_slides") === "0")) fetch("ekrany/yt.json").then((r) => r.ok ? r.json() : []).then((L) => {
    if (slGone) return;
    L = (L || []).filter((v) => /^[\w-]{11}$/.test(v.id));
    if (!L.length) return;
    const show = (r, n) => {
      r.back = () => show(r, n);
      if (r.vidOwn || r.ov) return;
      const im = new Image();
      im.onload = () => {
        if (r.vidOwn || r.ov) return;
        const s = Math.max(r.W / im.width, r.H / im.height), w = im.width * s, h = im.height * s;
        r.g.globalCompositeOperation = "source-over";
        r.g.globalAlpha = 1;
        r.g.drawImage(im, (r.W - w) / 2, (r.H - h) / 2, w, h);
        r.kind = "yt";
        r.ext = true;
        dimByLum(r);
        r.tex.needsUpdate = true;
      };
      im.src = "ekrany/th/" + L[n % L.length].id + ".jpg";
    };
    slides.forEach((r, k) => {
      let n = k * (L.length >> 1);
      show(r, n);
      slT.push(setInterval(() => {
        if (!document.hidden && performance.now() - r.seen < 2e3) show(r, ++n);
      }, 14e3 + k * 3e3));
    });
  }).catch(() => {
  });
  let live = null;
  if (qs && qs.get("ek_live") === "1") try {
    live = initLive({ THREE, renderer, camera, qs, screens: out.map((r, i) => ({ idx: r.idx, kind: SLOTS[r.idx], mesh: r.mesh, plate: J.screens[i].plate, halo: halos[i], lift: LIFT })) });
  } catch (e) {
    console.warn("ekrany live", e);
  }
  const streams = out.filter((r) => SLOTS[r.idx] === "stream");
  let pvT = 0, pvGone = false;
  const pvOff = () => {
    for (const r of streams) if (r.pv && !r.ov) {
      r.pv = false;
      r.ext = false;
      r.gain = 1;
      r.last = 0;
      r.key = void 0;
      applyNk(nk);
    }
  };
  const isLive = () => {
    if (qs && qs.get("ek_live_live") === "1") return Promise.resolve(true);
    try {
      const c = window.__cardInfo && window.__cardInfo();
      if (c && c.show) return Promise.resolve(!!c.live);
    } catch (e) {
    }
    return fetch("https://decapi.me/twitch/uptime/" + CHANNEL, { cache: "no-store" }).then((r) => r.ok ? r.text() : "").then((t) => /^\d+\s+(second|minute|hour|day|week)/i.test(String(t).trim())).catch(() => false);
  };
  const preview = () => {
    if (document.hidden) return;
    isLive().then((on) => {
      if (pvGone) return;
      if (!on) {
        pvOff();
        return;
      }
      const im = new Image();
      im.crossOrigin = "anonymous";
      im.onload = () => {
        if (pvGone) return URL.revokeObjectURL(im.src);
        for (const r of streams) {
          if (r.ov) continue;
          const s = Math.max(r.W / im.width, r.H / im.height), w = im.width * s, h = im.height * s;
          r.g.globalCompositeOperation = "source-over";
          r.g.drawImage(im, (r.W - w) / 2, (r.H - h) / 2, w, h);
          r.pv = r.ext = true;
          dimByLum(r);
          r.tex.needsUpdate = true;
        }
        URL.revokeObjectURL(im.src);
      };
      im.onerror = () => URL.revokeObjectURL(im.src);
      fetch(`https://static-cdn.jtvnw.net/previews-ttv/live_user_${CHANNEL}-640x360.jpg?t=${Math.floor(Date.now() / 6e4)}`, { cache: "no-store" }).then((x) => x.ok ? x.blob() : null).then((b) => {
        if (b && !pvGone) im.src = URL.createObjectURL(b);
      }).catch(() => {
      });
    });
  };
  if (streams.length && !(qs && qs.get("ek_live") === "0") && (typeof mon === "undefined" || !mon || qs.get("ek_prev") === "1")) {
    preview();
    pvT = setInterval(preview, 6e4);
  }
  const initVid = () => {
    const LOCAL = "ekrany/", timersRe = [];
    const ytKeep = (r) => qs?.get("ek_yt") !== "0" && /YouTube/i.test(r.slot), LIVE = out.some(ytKeep) ? 1 : 2;
    const ytMerge = (M) => {
      const y = M.find((e) => out.some((o) => o.idx === e.slot && ytKeep(o)));
      return y ? M.map((e) => e.slot === 1 && e.base === y.base ? { ...e, files: [.../* @__PURE__ */ new Set([...e.files, ...y.files])] } : e) : M;
    };
    const remote = (() => {
      try {
        const p = qs?.get("ek_klipy");
        if (p === "0") return null;
        if (p) {
          const u = new URL(p, location.href);
          return u.origin === new URL(location.href).origin ? u.href : null;
        }
        return location.host === "steptonite.github.io" ? "https://steptonite.github.io/tremba-klipy/vid.json" : null;
      } catch (e) {
        return null;
      }
    })();
    const getList = (url, base, mayBeEmpty) => fetch(url, { cache: "no-cache" }).then((x) => {
      if (!x.ok) throw new Error("http");
      return x.json();
    }).then((L) => {
      if (!Array.isArray(L)) throw new Error("list");
      const M = [];
      for (const e of L) {
        const files = e && Array.isArray(e.files) ? e.files.filter((f) => typeof f === "string" && /^[\w-]{1,40}$/.test(f)) : [];
        if (files.length && out.some((o) => o.idx === e.slot && o.slot !== "chat")) M.push({ slot: e.slot, files, base });
      }
      if (!M.length && !(mayBeEmpty && !L.length)) throw new Error("empty");
      return M;
    });
    let localList = null;
    const getLocal = () => localList || (localList = getList(LOCAL + "vid.json", LOCAL).catch(() => {
      localList = null;
      return [];
    }));
    const remoteBase = remote && remote.slice(0, remote.lastIndexOf("/") + 1);
    const posters = [];
    const getRemote = () => getList(remote, remoteBase, true).then((N) => {
      const miss = (e) => !N.some((n) => n.slot === e.slot);
      return [1, 2, 4].some((s) => miss({ slot: s })) ? getLocal().then((Lc) => N.concat(Lc.filter(miss))) : N;
    });
    const coarse = matchMedia("(pointer:coarse)").matches && qs?.get("obs") !== "1", html = document.documentElement;
    const items = [], err = [], timers = [];
    let gone = false, poll = 0, watch = 0, fr = null, pm = null;
    const KL = qs?.get("klfps") !== "0";
    const cover = (r, src, sw, sh) => {
      const s = Math.max(r.W / sw, r.H / sh), w = sw * s, h = sh * s;
      r.g.globalCompositeOperation = "source-over";
      r.g.globalAlpha = 1;
      r.g.drawImage(src, (r.W - w) / 2, (r.H - h) / 2, w, h);
      r.tex.needsUpdate = true;
    };
    const release = (it) => {
      const v = it.v;
      if (!v) return;
      it.v = null;
      try {
        if (it.vfc !== void 0) v.cancelVideoFrameCallback(it.vfc);
      } catch (e) {
      }
      it.vfc = void 0;
      try {
        v.pause();
        v.removeAttribute("src");
        v.load();
      } catch (e) {
      }
    };
    const swap = (it) => {
      const q = it.next;
      if (!q) return false;
      it.next = null;
      it.files = q.files;
      it.base = q.base;
      it.n = 0;
      return true;
    };
    const fail = (it, why) => {
      if (gone || it.dead) return;
      err.push(it.r.idx + ":" + why);
      release(it);
      if (swap(it)) return;
      if (it.base !== LOCAL) {
        it.busy = true;
        getLocal().then((M) => {
          it.busy = false;
          if (gone) return;
          const e = M.find((m) => m.slot === it.r.idx);
          it.base = LOCAL;
          if (e) {
            it.files = e.files;
            it.n = 0;
          } else drop(it);
        });
        return;
      }
      drop(it);
    };
    const drop = (it) => {
      it.dead = true;
      const r = it.r;
      if (!r.vidOwn) return;
      r.vidOwn = false;
      if (r.back) r.back();
      else {
        r.ext = false;
        r.gain = 1;
        r.last = 0;
        applyNk(nk);
      }
    };
    const play = (it) => {
      const v = it.v;
      it.force = KL;
      try {
        const p = v.play();
        if (p && p.catch) p.catch((e) => {
          if (it.v !== v || e && e.name === "AbortError") return;
          if (e && e.name === "NotAllowedError" && !v.muted) {
            v.muted = true;
            return play(it);
          }
          fail(it, "play");
        });
      } catch (e) {
        fail(it, "play");
      }
    };
    const load = (it) => {
      it.v.loop = it.files.length === 1 && !it.next;
      it.v.src = it.base + "vid/" + it.files[it.n] + ".mp4";
      it.dimAt = 0;
      it.time = -1;
      it.force = KL;
      it.fresh = false;
    };
    const make = (it) => {
      const v = it.v = document.createElement("video");
      v.muted = true;
      v.defaultMuted = true;
      v.playsInline = true;
      v.setAttribute("muted", "");
      v.setAttribute("playsinline", "");
      v.preload = "metadata";
      v.addEventListener("error", () => {
        if (it.v === v) fail(it, "file");
      });
      v.addEventListener("ended", () => {
        if (it.v !== v || v.loop) return;
        if (!swap(it)) it.n = (it.n + 1) % it.files.length;
        load(it);
        play(it);
      });
      it.vfc = void 0;
      it.cbAt = 0;
      if (KL && typeof v.requestVideoFrameCallback === "function") {
        const arm = () => {
          it.vfc = v.requestVideoFrameCallback(() => {
            if (it.v !== v) return;
            it.fresh = true;
            it.cbAt = performance.now();
            v.__klfAt = it.cbAt;
            v.__klf = (v.__klf | 0) + 1;
            arm();
          });
        };
        v.__klf = 0;
        arm();
      }
      load(it);
    };
    const inView = (r) => {
      try {
        if (!fr) {
          fr = new THREE.Frustum();
          pm = new THREE.Matrix4();
        }
        pm.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
        fr.setFromProjectionMatrix(pm);
        return fr.intersectsObject(r.mesh);
      } catch (e) {
        return true;
      }
    };
    const step = () => {
      if (gone) return;
      const now = performance.now();
      for (const it of items) {
        if (it.dead || it.busy || !it.go || it.r.ov && it.r.ov !== "clips") continue;
        if (now - it.r.seen < 2e3 && inView(it.r)) it.inAt = now;
        const want = !document.hidden && (it.r.proj || it.r.snd || now - it.r.seen < 2e3 && now - it.inAt < 2e3);
        if (want) {
          if (!it.v) make(it);
          if (it.v && it.v.paused) play(it);
        } else if (it.v && !it.v.paused) it.v.pause();
      }
    };
    const draw = (now) => {
      for (const it of items) {
        const v = it.v, r = it.r;
        if (!v || it.dead || r.ov && r.ov !== "clips" || v.paused || v.readyState < 2 || !v.videoWidth) continue;
        if (!it.force) {
          const dt = now - it.drawn;
          if (!KL || now - it.inAt > 1100) {
            if (dt < 32 || v.currentTime === it.time) continue;
          } else if (it.vfc !== void 0 && now - it.cbAt < 200) {
            if (!it.fresh || dt < 12) continue;
          } else if (dt < 28 || v.currentTime === it.time) continue;
        }
        try {
          cover(r, v, v.videoWidth, v.videoHeight);
        } catch (e) {
          fail(it, "draw");
          continue;
        }
        it.drawn = now;
        it.time = v.currentTime;
        it.force = it.fresh = false;
        r.vidOwn = true;
        r.ext = true;
        r.kind = "yt";
        if (!it.dimAt || now - it.dimAt > 2e3) {
          it.dimAt = now;
          dimByLum(r);
        }
      }
    };
    const poster = (p) => {
      const im = new Image(), name = p.files[0], base = p.base;
      p.shown = base + name;
      im.onload = () => {
        if (gone || p.shown !== base + name || p.r.ov && p.r.ov !== "clips") return;
        p.r.vidOwn = true;
        p.r.ext = true;
        p.r.kind = "yt";
        cover(p.r, im, im.width, im.height);
        dimByLum(p.r);
      };
      im.onerror = () => {
        if (gone || base === LOCAL) return;
        getLocal().then((M) => {
          const e = M.find((m) => m.slot === p.r.idx);
          if (gone || !e) return;
          p.files = e.files;
          p.base = LOCAL;
          poster(p);
        });
      };
      im.src = base + "vid/" + name + ".jpg";
    };
    let k = 0;
    let lastM = [];
    const apply = (M) => {
      lastM = M;
      for (const e of ytMerge(M)) {
        const r = out.find((o) => o.idx === e.slot && o.slot !== "chat" && (o.k0 || o.kind) !== "card");
        if (!r || ytKeep(r) && r.ov !== "clips") continue;
        if (coarse && r.idx !== LIVE) {
          let p = posters.find((q) => q.r === r);
          if (!p) posters.push(p = { r, shown: "" });
          p.files = e.files;
          p.base = e.base;
          if (p.shown !== e.base + e.files[0]) poster(p);
          continue;
        }
        let it = items.find((q) => q.r === r);
        if (!it) {
          const x = it = { r, files: e.files, base: e.base, next: null, n: 0, v: null, dead: false, busy: false, go: false, inAt: -1e9, drawn: 0, time: -1, dimAt: 0, own: ytKeep(r) };
          items.push(x);
          timers.push(setTimeout(() => {
            x.go = true;
            step();
          }, 1500 + 2e3 * k++));
          continue;
        }
        if (it.base === e.base && it.files.join() === e.files.join()) {
          it.next = null;
          if (it.v) it.v.loop = it.files.length === 1;
          continue;
        }
        it.next = e;
        it.dead = false;
        if (it.v) it.v.loop = false;
        else swap(it);
      }
    };
    const start = () => (remote ? getRemote().catch(() => getLocal()) : getLocal()).then((M) => {
      if (gone) return;
      apply(M);
      for (const r of out) if (r.ov) sync(r);
      watch = setInterval(step, 500);
      if (remote) timersRe.push(setInterval(() => {
        getRemote().then((N) => {
          if (!gone) apply(N);
        }).catch(() => {
        });
      }, 36e5));
    });
    const sync = (r) => {
      for (const p of posters) if (p.r === r) p.shown = "";
      if (r.ov && r.ov !== "clips") {
        for (const it of items) if (it.r === r) release(it);
        for (const p of posters) if (p.r === r) p.shown = "";
      }
      const own = items.findIndex((q) => q.r === r && q.own);
      if (own >= 0 && r.ov !== "clips") {
        release(items[own]);
        items.splice(own, 1);
        for (const p of posters) if (p.r === r) p.shown = "";
      }
      if (lastM.length) {
        let it = items.find((q) => q.r === r);
        const slotE = lastM.find((e2) => e2.slot === r.idx), e = slotE || lastM[0];
        if (coarse && r.idx !== LIVE) {
          if (r.ov === "clips" || !r.ov && slotE && !ytKeep(r)) {
            let p = posters.find((q) => q.r === r);
            if (!p) posters.push(p = { r, shown: "" });
            p.files = e.files;
            p.base = e.base;
            if (p.shown !== e.base + e.files[0]) poster(p);
          }
        } else if (r.ov === "clips" && !it) items.push({ r, files: e.files, base: e.base, next: null, n: 0, v: null, dead: false, busy: false, go: true, inAt: -1e9, drawn: 0, time: -1, dimAt: 0, own: !slotE || ytKeep(r) });
        else if (it) {
          it.time = -1;
          it.dimAt = 0;
          it.force = KL;
        }
      }
      step();
    };
    const videoItem = (r) => items.find((q) => q.r === r && !q.dead && (!r.ov || r.ov === "clips"));
    const PREF = [1, 4, 2, 0, 3, 5];
    let projOn = false, projR = null;
    const projPick = () => {
      let found = null;
      for (let i = 0; i < PREF.length && !found; i++) for (const it of items) if (it.r.idx === PREF[i] && !it.dead && (!it.r.ov || it.r.ov === "clips")) {
        found = it;
        break;
      }
      const r = found && projOn ? found.r : null;
      if (r !== projR) {
        if (projR) projR.proj = false;
        projR = r;
        if (r) {
          r.proj = true;
          step();
        }
      }
      return found;
    };
    const projector = (on) => {
      projOn = !!on;
      const it = projPick();
      if (on && !it) projOn = false;
      return !on || !!it;
    };
    const projVideo = () => {
      const it = projPick();
      return it && it.v && it.v.readyState >= 2 ? it.v : null;
    };
    const projEl = () => {
      const it = projPick();
      return it && it.v || null;
    };
    document.addEventListener("visibilitychange", step);
    const sonStep = (e) => {
      const now = performance.now();
      for (const it of items) {
        if (e.detail.asleep) it.was = !!(it.v && !it.v.paused);
        else if (it.was) it.r.seen = it.inAt = now;
      }
      step();
    };
    window.addEventListener?.("son", sonStep);
    poll = setInterval(() => {
      if (!html.classList.contains("ready")) return;
      clearInterval(poll);
      start();
    }, 500);
    return {
      draw,
      sync,
      videoItem,
      projector,
      projVideo,
      projEl,
      count: () => items.filter((it) => !it.dead && (!it.r.ov || it.r.ov === "clips")).length,
      coarse,
      stats: () => ({ playing: items.filter((it) => it.v && !it.v.paused).length, slots: items.filter((it) => !it.dead).map((it) => it.r.idx), err: err.slice() }),
      dispose() {
        gone = true;
        clearInterval(poll);
        clearInterval(watch);
        timersRe.forEach(clearInterval);
        timers.forEach(clearTimeout);
        document.removeEventListener("visibilitychange", step);
        window.removeEventListener?.("son", sonStep);
        for (const it of items) release(it);
        for (const r of out) if (r.kind !== "chat" && (r.vidOwn || items.some((it) => it.r === r))) r.tex.dispose();
      }
    };
  };
  const vid = qs?.get("ek_vid") !== "0" && qs?.get("ek_live") !== "1" ? initVid() : null;
  let last = 0, frames = 0, fpsT = performance.now(), fps = 0;
  const tick = () => {
    requestAnimationFrame(tick);
    const now = performance.now();
    frames++;
    if (now - fpsT > 1e3) {
      fps = frames * 1e3 / (now - fpsT);
      frames = 0;
      fpsT = now;
    }
    if (vid) vid.draw(now);
    if (typeof hr !== "undefined" && hr) hrFeed();
    for (const r of out) {
      r.mat.uniforms.uT.value = now / 1e3;
      if (now - r.seen > 600 || r.ext) continue;
      if (r.kind === "hrymni") {
        if (now - r.last > 32 && (hr.dirty(now) || !r.last)) {
          hr.draw(r.g, r.W, r.H, now);
          r.tex.needsUpdate = true;
          r.last = now;
        }
        continue;
      }
      if (typeof mon !== "undefined" && mon && (r.kind === "chat" || r.kind === "card")) {
        r.kind === "card" ? mon.card(r, now) : mon.chatDraw(r, now);
        continue;
      }
      if (r.kind === "chat") {
        if (chatDirty || now - r.last > 1e3) {
          drawChat(r, now);
          r.tex.needsUpdate = true;
          r.last = now;
        }
      } else if (r.kind === "stub" && now - r.last > 70) {
        drawStub(r, now);
        r.tex.needsUpdate = true;
        r.last = now;
      }
    }
    chatDirty = false;
  };
  requestAnimationFrame(tick);
  const at = (i) => out.find((o) => o.idx === i);
  const setKind = (i, kind) => {
    const r = at(i);
    if (!r || kind && !["clips", "chat", "card", "hrymni"].includes(kind)) return "bad";
    if ((kind === "card" || kind === "chat") && !mon) return "bad";
    if (kind === "clips") {
      if (!vid) return "novid";
      if (!vid.coarse && r.ov !== "clips" && !vid.videoItem(r) && vid.count() >= 4) return "limit";
    }
    if (!r.ov && !kind) return "ok";
    if (r.k0 === void 0) r.k0 = r.kind;
    r.ov = kind || null;
    const want = kind ? kind === "clips" ? "yt" : kind : r.k0;
    r.vidOwn = false;
    r.ext = false;
    r.pv = false;
    r.gain = 1;
    r.last = 0;
    r.key = void 0;
    r.k = null;
    r.box = null;
    r.kind = want;
    if (want === "hrymni") {
      for (const o of out) if (o !== r && o.kind === "hrymni") {
        if (o.k0 === void 0) o.k0 = o.kind;
        o.ov = "chat";
        o.kind = "chat";
        o.k = null;
        o.box = null;
      }
      if (!hr) {
        hr = createHrymni({ ff: FF });
        hrBorn = performance.now();
      }
    }
    if (hr && !out.some((o) => o.kind === "hrymni")) {
      hr.dispose();
      hr = null;
    }
    r.g.globalCompositeOperation = "source-over";
    r.g.globalAlpha = 1;
    r.g.fillStyle = "#101114";
    r.g.fillRect(0, 0, r.W, r.H);
    r.tex.needsUpdate = true;
    applyNk(nk);
    if (vid) vid.sync(r);
    if (!kind && r.back) r.back();
    return "ok";
  };
  const ext = {
    setKind,
    what: (i) => {
      const r = at(i);
      return r ? r.ov || r.kind : "";
    },
    hasVideo: (i) => {
      const r = at(i);
      return !!(r && vid && vid.videoItem(r));
    },
    videoOf: (i) => {
      const r = at(i), it = r && vid && vid.videoItem(r);
      return it && it.v || null;
    },
    hold: (i, on) => {
      const r = at(i);
      if (r) r.snd = !!on;
    },
    projector: (on) => !!(vid && vid.projector(on)),
    projVideo: () => vid ? vid.projVideo() : null,
    projEl: () => vid ? vid.projEl() : null
  };
  const api = { ...ext, screens: out, group, J, live, setContent(i, texture) {
    const r = out[i];
    if (!r) return;
    r.ext = !!texture;
    r.mat.uniforms.uMap.value = texture || r.tex;
  }, setHas(i, v) {
    out[i].mat.uniforms.uHas.value = v ? 1 : 0;
  }, chatPush: addMsg, stats: () => ({ fps, n: out.length, chat: typeof mon !== "undefined" && mon ? mon.n() : chat.length, ...vid ? { vid: vid.stats() } : {}, ...typeof hr !== "undefined" && hr ? { hrymni: hr.stats() } : {} }), dispose() {
    ytStop();
    pvGone = true;
    slGone = true;
    slT.forEach(clearInterval);
    if (vid) vid.dispose();
    clearInterval(hk);
    clearInterval(pvT);
    if (live) live.dispose();
    if (typeof hr !== "undefined" && hr) hr.dispose();
    scene.remove(group);
  } };
  window.__ekrany = api;
  return api;
}
export {
  initEkrany
};
