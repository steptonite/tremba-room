import { qrEncode } from "./brand_qr.js";
const WALLS = ["wall_u0", "wall_u1", "wall_v0", "wall_v1", "floor"];
const WALL_UA = { wall_u0: "Стіна з дверима", wall_u1: "Стіна праворуч від полотна", wall_v0: "Задня стіна", wall_v1: "Стіна з полотном", floor: "Підлога" };
const TYPES = { qr: "QR-код", jar: "Банка збору", banner: "Банер / реклама" };
const OFF = 0.08;
const LKEY = "brand_cfg", LIVE = "brand_live", FONT = '"Fixel", system-ui, -apple-system, "Segoe UI", sans-serif';
async function initBrand(ctx) {
  const { scene, THREE, camera, renderer, canvas, qs } = ctx;
  const EDIT = qs.get("brand") === "edit" || qs.get("brand") === "1", OBS = qs.get("obs") === "1";
  if (EDIT) {
    qs.set("nointro", "1");
    const iv = setInterval(() => {
      if (document.documentElement.classList.contains("ready")) {
        qs.set("pose", "edit");
        clearInterval(iv);
      }
    }, 400);
  }
  const planesJ = await (async () => {
    for (const u of ["shell_v3geo/planes.json", "shell_v2/planes.json"]) try {
      const r = await fetch(u);
      if (r.ok) return await r.json();
    } catch {
    }
    throw new Error("brand: planes.json не знайдено");
  })();
  const wpm = planesJ.web_per_m || 5.884, P = {};
  const center = new THREE.Vector3();
  {
    const f = planesJ.planes.floor, c = planesJ.planes.ceiling;
    center.set(...f.origin).addScaledVector(new THREE.Vector3(...f.e1), f.L1 / 2).addScaledVector(new THREE.Vector3(...f.e2), f.L2 / 2);
    center.y = (f.origin[1] + c.origin[1]) / 2;
  }
  for (const k of WALLS) {
    const p = planesJ.planes[k], O = new THREE.Vector3(...p.origin), e1 = new THREE.Vector3(...p.e1).normalize(), e2 = new THREE.Vector3(...p.e2).normalize();
    let n = new THREE.Vector3().crossVectors(e1, e2).normalize();
    if (n.dot(center.clone().sub(O)) < 0) n.negate();
    P[k] = { O, e1, e2, n, L1: p.L1, L2: p.L2, L1m: p.L1 / wpm, L2m: p.L2 / wpm };
  }
  const group = new THREE.Group();
  group.name = "brandLayer";
  scene.add(group);
  const state = { items: [], walls: {}, sel: null, live: loadLive() };
  const meshes = /* @__PURE__ */ new Map();
  const uid = (t) => t + Math.random().toString(36).slice(2, 6);
  function normalize(raw) {
    const items = [];
    for (const t of Object.keys(TYPES)) {
      const v = raw && raw[t];
      (Array.isArray(v) ? v : v ? [v] : []).forEach((o) => {
        if (o && typeof o === "object") items.push(Object.assign({ show: true }, o, { type: t, id: o.id || uid(t) }));
      });
    }
    return { items, walls: raw && raw.walls && typeof raw.walls === "object" ? raw.walls : {} };
  }
  function toJson() {
    const o = { _help: "Редагуйте через index.html?edit. Одиниці w/h — метри; u,v — 0..1 по стіні." };
    for (const t of Object.keys(TYPES)) {
      const a = state.items.filter((i) => i.type === t).map(({ type, ...r }) => r);
      if (a.length) o[t] = a.length === 1 ? a[0] : a;
    }
    o.walls = state.walls;
    return o;
  }
  function loadLive() {
    try {
      return JSON.parse(localStorage.getItem(LIVE) || "{}") || {};
    } catch {
      return {};
    }
  }
  async function fetchJson() {
    try {
      const r = await fetch("brand.json?t=" + Date.now(), { cache: "no-store" });
      if (!r.ok) return {};
      return await r.json();
    } catch {
      return {};
    }
  }
  function eff(it) {
    const o = Object.assign({}, it), L = state.live;
    if (!EDIT) {
      if (L.cur && L.cur[it.id] != null && it.type === "jar") o.current = +L.cur[it.id];
      if (L.hide && L.hide[it.id]) o.show = false;
      if (L.show && L.show[it.id]) o.show = true;
    }
    return o;
  }
  const mk = (w, h) => {
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    return [c, c.getContext("2d")];
  };
  const rr = (g, x, y, w, h, r) => {
    r = Math.min(r, w / 2, h / 2);
    g.beginPath();
    g.moveTo(x + r, y);
    g.arcTo(x + w, y, x + w, y + h, r);
    g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r);
    g.arcTo(x, y, x + w, y, r);
    g.closePath();
  };
  const ACC = "#ff9a2e", ACC2 = "#ffbf6b", T1 = "rgba(255,255,255,.96)", T2 = "rgba(255,255,255,.64)";
  const fontsReady = (async () => {
    try {
      await Promise.all([document.fonts.load('600 40px "Fixel"'), document.fonts.load('400 40px "Fixel"'), document.fonts.load('700 40px "Fixel"')]);
    } catch {
    }
  })();
  function fit(g, text, maxW, maxH, size, weight = 600, lh = 1.14) {
    for (let s2 = size; s2 >= 14; s2 -= 2) {
      g.font = `${weight} ${s2}px ${FONT}`;
      const lines = [];
      for (const para of String(text).split("\n")) {
        let cur = "";
        for (const w of para.split(/\s+/)) {
          const t = cur ? cur + " " + w : w;
          if (g.measureText(t).width > maxW && cur) {
            lines.push(cur);
            cur = w;
          } else cur = t;
        }
        lines.push(cur);
      }
      if (lines.length * s2 * lh <= maxH && lines.every((l) => g.measureText(l).width <= maxW + 1)) return { lines, s: s2, lh };
    }
    const s = 14;
    g.font = `${weight} ${s}px ${FONT}`;
    return { lines: String(text).split("\n"), s, lh };
  }
  function drawQr(g, url, x, y, size, r) {
    g.fillStyle = "#fff";
    rr(g, x, y, size, size, r);
    g.fill();
    let q;
    try {
      q = qrEncode(url);
    } catch (e) {
      g.fillStyle = "#900";
      g.font = `600 ${size / 12}px ${FONT}`;
      g.textAlign = "center";
      g.fillText(e.message.slice(0, 40), x + size / 2, y + size / 2);
      g.textAlign = "left";
      return;
    }
    const m = Math.floor(size / (q.size + 8)), full = m * (q.size + 8), ox = x + Math.floor((size - full) / 2), oy = y + Math.floor((size - full) / 2);
    g.fillStyle = "#000";
    for (let rw = 0; rw < q.size; rw++) for (let c = 0; c < q.size; c++) if (q.modules[rw * q.size + c]) g.fillRect(ox + (c + 4) * m, oy + (rw + 4) * m, m, m);
  }
  const dims = (it) => {
    const w = +it.w || (it.type === "jar" ? 1.1 : it.type === "qr" ? 0.55 : 1.2);
    let h = +it.h;
    if (!h) h = it.type === "jar" ? w * 0.5625 : it.type === "qr" ? w * (it.label ? 1.22 : 1) : 0.4;
    return { w, h };
  };
  const WCV = 1024;
  function paintGlass(W, H) {
    const [c, g] = mk(W, H), r = W * 0.055;
    rr(g, 0, 0, W, H, r);
    g.save();
    g.clip();
    g.fillStyle = "rgba(24,20,19,.56)";
    g.fillRect(0, 0, W, H);
    let gr = g.createLinearGradient(0, 0, W * 0.55, H);
    gr.addColorStop(0, "rgba(255,255,255,.22)");
    gr.addColorStop(0.45, "rgba(255,255,255,.07)");
    gr.addColorStop(1, "rgba(255,170,90,.05)");
    g.fillStyle = gr;
    g.fillRect(0, 0, W, H);
    gr = g.createRadialGradient(W * 0.18, -H * 0.05, 0, W * 0.18, -H * 0.05, W * 0.75);
    gr.addColorStop(0, "rgba(255,255,255,.24)");
    gr.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = gr;
    g.fillRect(0, 0, W, H);
    gr = g.createLinearGradient(0, H * 0.62, 0, H);
    gr.addColorStop(0, "rgba(0,0,0,0)");
    gr.addColorStop(1, "rgba(0,0,0,.28)");
    g.fillStyle = gr;
    g.fillRect(0, 0, W, H);
    let sd = 7;
    const rnd = () => (sd = sd * 16807 % 2147483647) / 2147483647;
    for (let i = 0; i < W * H / 260; i++) {
      g.fillStyle = rnd() > 0.5 ? "rgba(255,255,255,.035)" : "rgba(0,0,0,.05)";
      g.fillRect(rnd() * W, rnd() * H, 2, 2);
    }
    g.restore();
    const edge = (inset, a, lw) => {
      rr(g, inset, inset, W - 2 * inset, H - 2 * inset, r - inset);
      const e = g.createLinearGradient(0, 0, W, H);
      e.addColorStop(0, `rgba(255,255,255,${a})`);
      e.addColorStop(0.28, `rgba(255,255,255,${a * 0.28})`);
      e.addColorStop(0.62, `rgba(255,255,255,${a * 0.12})`);
      e.addColorStop(1, `rgba(255,255,255,${a * 0.55})`);
      g.strokeStyle = e;
      g.lineWidth = lw;
      g.stroke();
    };
    edge(1.5, 0.85, 3);
    edge(5, 0.16, 2);
    return c;
  }
  function paintShadow(W, H) {
    const sw = 256, sh = Math.max(32, Math.round(256 * H / W)), m = 56, [c, g] = mk(sw + 2 * m, sh + 2 * m);
    g.shadowColor = "rgba(0,0,0,.78)";
    g.shadowBlur = 38;
    g.shadowOffsetX = 4e3;
    g.shadowOffsetY = 0;
    rr(g, m - 4e3, m, sw, sh, sw * 0.055);
    g.fillStyle = "#000";
    g.fill();
    return { c, sx: (sw + 2 * m) / sw, sy: (sh + 2 * m) / sh };
  }
  function paintContent(it, W, H, done) {
    const [c, g] = mk(W, H), pad = Math.round(W * 0.075);
    if (it.type === "qr") {
      const qs_ = W - 2 * pad;
      drawQr(g, it.url || "", pad, pad, qs_, W * 0.035);
      const top = pad + qs_, hh = H - top;
      if (it.label || it.sub) {
        g.textAlign = "center";
        g.textBaseline = "middle";
        const f = fit(g, it.label || "", W * 0.84, hh * (it.sub ? 0.46 : 0.6), Math.round(W * 0.075), 600);
        const sub = it.sub ? fit(g, it.sub, W * 0.84, hh * 0.3, Math.round(W * 0.048), 400) : null;
        const tot = f.lines.length * f.s * f.lh + (sub ? sub.lines.length * sub.s * sub.lh + 6 : 0);
        let y = top + (hh - tot) / 2 + pad * 0.1;
        g.font = `600 ${f.s}px ${FONT}`;
        g.fillStyle = T1;
        f.lines.forEach((l) => {
          g.fillText(l, W / 2, y + f.s * f.lh / 2);
          y += f.s * f.lh;
        });
        if (sub) {
          y += 6;
          g.font = `400 ${sub.s}px ${FONT}`;
          g.fillStyle = T2;
          sub.lines.forEach((l) => {
            g.fillText(l, W / 2, y + sub.s * sub.lh / 2);
            y += sub.s * sub.lh;
          });
        }
      }
      return done(c);
    }
    if (it.type === "jar") {
      const qsz = Math.round(H * 0.56), px = Math.round(H * 0.095), tx = px, tw = W - qsz - px * 3;
      g.textBaseline = "alphabetic";
      const f = fit(g, it.title || "Банка", tw, H * 0.2, Math.round(H * 0.085), 600);
      g.fillStyle = T1;
      f.lines.forEach((l, i) => g.fillText(l, tx, px + f.s * 0.92 + i * f.s * f.lh));
      const cur = Math.max(0, +it.current || 0), goal = Math.max(0, +it.goal || 0), cs = it.currency || "₴", pc = goal ? Math.min(1, cur / goal) : 0;
      const ay = H * 0.575;
      g.font = `700 ${Math.round(H * 0.17)}px ${FONT}`;
      const num = cur.toLocaleString("uk-UA");
      g.fillStyle = T1;
      g.fillText(num, tx, ay);
      const nw = g.measureText(num).width;
      g.font = `500 ${Math.round(H * 0.095)}px ${FONT}`;
      g.fillStyle = T2;
      g.fillText(cs, tx + nw + H * 0.025, ay);
      const by = H * 0.67, bh = Math.round(H * 0.04);
      g.fillStyle = "rgba(255,255,255,.17)";
      rr(g, tx, by, tw, bh, bh / 2);
      g.fill();
      if (pc > 0) {
        const fw = Math.max(bh, tw * pc), gl = g.createLinearGradient(tx, 0, tx + fw, 0);
        gl.addColorStop(0, ACC);
        gl.addColorStop(1, ACC2);
        g.save();
        g.shadowColor = "rgba(255,154,46,.85)";
        g.shadowBlur = 26;
        g.fillStyle = gl;
        rr(g, tx, by, fw, bh, bh / 2);
        g.fill();
        g.restore();
        g.fillStyle = gl;
        rr(g, tx, by, fw, bh, bh / 2);
        g.fill();
      }
      g.font = `400 ${Math.round(H * 0.058)}px ${FONT}`;
      g.fillStyle = T2;
      g.fillText(goal ? `ціль ${goal.toLocaleString("uk-UA")} ${cs}  ·  ${Math.round(pc * 100)}%` : "", tx, by + bh + H * 0.095);
      if (it.url) {
        const qx = W - qsz - px, qy = Math.round((H - qsz) / 2) - H * 0.035;
        drawQr(g, it.url, qx, qy, qsz, qsz * 0.06);
        g.font = `600 ${Math.round(H * 0.052)}px ${FONT}`;
        g.fillStyle = T1;
        g.textAlign = "center";
        g.fillText("Підтримати", qx + qsz / 2, qy + qsz + H * 0.075);
        g.textAlign = "left";
      }
      if (it.example) {
        g.font = `400 ${Math.round(H * 0.042)}px ${FONT}`;
        g.fillStyle = "rgba(255,255,255,.4)";
        g.fillText("приклад, замініть у ?edit", tx, H - px * 0.55);
      }
      return done(c);
    }
    const text = () => {
      const lines = String(it.text || "").split("\n"), head = lines[0], rest = lines.slice(1).join("\n");
      g.textAlign = "center";
      g.textBaseline = "middle";
      const f = fit(g, head, W * 0.84, H * (rest ? 0.42 : 0.7), Math.round(H * 0.34), 600), sub = rest ? fit(g, rest, W * 0.84, H * 0.26, Math.round(H * 0.17), 400) : null;
      const th = f.lines.length * f.s * f.lh, sh = sub ? sub.lines.length * sub.s * sub.lh + H * 0.04 : 0;
      let y = (H - th - sh) / 2;
      g.font = `600 ${f.s}px ${FONT}`;
      g.fillStyle = T1;
      f.lines.forEach((l) => {
        g.fillText(l, W / 2, y + f.s * f.lh / 2);
        y += f.s * f.lh;
      });
      if (sub) {
        y += H * 0.04;
        g.font = `400 ${sub.s}px ${FONT}`;
        g.fillStyle = T2;
        sub.lines.forEach((l) => {
          g.fillText(l, W / 2, y + sub.s * sub.lh / 2);
          y += sub.s * sub.lh;
        });
      }
      g.fillStyle = ACC;
      rr(g, W / 2 - 28, H * 0.075, 56, 6, 3);
      g.fill();
      g.textAlign = "left";
      g.textBaseline = "alphabetic";
    };
    if (it.image) {
      const im = new Image();
      im.onload = () => {
        let hh = H;
        if (!it.h && im.height) {
          hh = Math.round(W * im.height / im.width);
          it._autoH = dims(it).w * im.height / im.width;
        }
        let c2 = c, g2 = g;
        if (hh !== H) {
          c.height = hh;
          g2 = c.getContext("2d");
        }
        const ins = W * 0.02;
        g2.save();
        rr(g2, ins, ins, W - 2 * ins, c.height - 2 * ins, W * 0.035);
        g2.clip();
        g2.drawImage(im, ins, ins, W - 2 * ins, c.height - 2 * ins);
        g2.restore();
        done(c2, it._autoH);
      };
      im.onerror = () => {
        text();
        g.fillStyle = "rgba(255,255,255,.5)";
        g.font = `400 ${Math.round(H * 0.07)}px ${FONT}`;
        g.fillText("картинку не знайдено: " + String(it.image).slice(0, 40), 24, H - 24);
        done(c);
      };
      im.src = /^https?:/i.test(it.image) ? it.image : it.image.replace(/^\.?\//, "");
      return;
    }
    text();
    done(c);
  }
  const sigOf = (it) => JSON.stringify([it.type, it.url, it.label, it.sub, it.title, it.goal, it.current, it.currency, it.text, it.image, it.w, it.h, it.example, it.anchor]);
  const tmpV = new THREE.Vector3();
  function frameOf(it) {
    if (it.anchor === "free") {
      const y = (+it.yaw || 0) * Math.PI / 180, n = new THREE.Vector3(Math.sin(y), 0, Math.cos(y)), up = new THREE.Vector3(0, 1, 0), right = new THREE.Vector3().crossVectors(up, n).normalize();
      return { pos: new THREE.Vector3(...(it.pos || [0, 0, 0]).map(Number)), right, up, n, free: true };
    }
    return null;
  }
  function place(entry, it, h) {
    const mesh = entry.mesh, { w } = dims(it);
    let fr = frameOf(it);
    if (!fr) {
      const pl = P[it.wall] || P.wall_u1, hw = w / 2, hh = h / 2, up = pl.e2.clone(), right = new THREE.Vector3().crossVectors(up, pl.n).normalize();
      const u = Math.min(Math.max(+it.u, 0), 1), v = Math.min(Math.max(+it.v, 0), 1);
      const clampA = (x, L, half) => L > 2 * half ? Math.min(Math.max(x * L, half), L - half) : L / 2;
      const a = clampA(u, pl.L1m, Math.abs(right.dot(pl.e1)) * hw + Math.abs(up.dot(pl.e1)) * hh), b = clampA(v, pl.L2m, Math.abs(right.dot(pl.e2)) * hw + Math.abs(up.dot(pl.e2)) * hh);
      const off = it.off != null && it.off !== "" ? Math.min(0.15, Math.max(0.05, +it.off / 100)) : OFF;
      entry.wallOff = off;
      fr = { pos: pl.O.clone().addScaledVector(pl.e1, a * wpm).addScaledVector(pl.e2, b * wpm).addScaledVector(pl.n, off * wpm), right, up, n: pl.n };
    } else entry.wallOff = 0.05;
    entry.fr = fr;
    entry.base = { x: w * wpm, y: h * wpm };
    mesh.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(fr.right, fr.up, fr.n));
    entry.shadow.position.z = -(fr.free ? 0.06 : Math.max(0.01, entry.wallOff - 4e-3)) * wpm;
    entry.shadow.material.userData.k = fr.free ? 0.42 : 0.9;
  }
  function build(it) {
    const sig = sigOf(it), old = meshes.get(it.id), { h } = dims(it);
    if (old && old.sig === sig) {
      old.want = !!it.show;
      place(old, it, old.h);
      return;
    }
    const seq = (old ? old.seq : 0) + 1;
    if (old) old.seq = seq;
    fontsReady.then(() => {
      const W = WCV, Hn = Math.max(64, Math.round(W * h / dims(it).w));
      paintContent(it, W, Hn, (cv, autoH) => {
        const hh = autoH || h, H = cv.height, ex = meshes.get(it.id);
        if (ex && ex.seq !== seq) return;
        const mkTex = (c, nearest) => {
          const t = new THREE.CanvasTexture(c);
          t.colorSpace = THREE.SRGBColorSpace;
          t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
          t.generateMipmaps = true;
          t.minFilter = THREE.LinearMipmapLinearFilter;
          t.magFilter = THREE.LinearFilter;
          return t;
        };
        const gt = mkTex(paintGlass(W, H)), ct = mkTex(cv), sh = paintShadow(W, H), st = mkTex(sh.c);
        const mat = (map, ro) => new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, toneMapped: false, fog: false, side: THREE.FrontSide, opacity: 0 });
        let entry = ex;
        if (!entry) {
          const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mat(gt, 1001));
          mesh.renderOrder = 1001;
          mesh.frustumCulled = false;
          mesh.userData.brandId = it.id;
          const content = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mat(ct, 1002));
          content.renderOrder = 1002;
          content.frustumCulled = false;
          content.raycast = () => {
          };
          const shadow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mat(st, 1e3));
          shadow.renderOrder = 1e3;
          shadow.frustumCulled = false;
          shadow.raycast = () => {
          };
          mesh.add(shadow, content);
          group.add(mesh);
          entry = { mesh, content, shadow, k: 0, want: true, phase: Math.random() * 6.28, hov: 0, seq };
          meshes.set(it.id, entry);
          mesh.visible = false;
        } else {
          for (const o of [entry.mesh, entry.content, entry.shadow]) o.material.map && o.material.map.dispose();
          entry.mesh.material.map = gt;
          entry.content.material.map = ct;
          entry.shadow.material.map = st;
          for (const o of [entry.mesh, entry.content, entry.shadow]) o.material.needsUpdate = true;
        }
        entry.sig = sig;
        entry.h = hh;
        entry.seq = seq;
        entry.want = !!eff(state.items.find((x) => x.id === it.id) || it).show;
        entry.shadow.scale.set(sh.sx, sh.sy, 1);
        entry.shadow.position.y = -0.03;
        entry.content.position.z = 3e-3 * wpm;
        place(entry, it, hh);
        startLoop();
      });
    });
  }
  let loopOn = false, tPrev = 0;
  const perf = { ms: 0, n: 0 };
  function startLoop() {
    if (loopOn) return;
    loopOn = true;
    tPrev = performance.now();
    requestAnimationFrame(tick);
  }
  const sstep = (a, b, x) => {
    const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
    return t * t * (3 - 2 * t);
  };
  function tick(now) {
    const t0 = performance.now(), dt = Math.min(0.1, (now - tPrev) / 1e3);
    tPrev = now;
    let any = false;
    for (const e of meshes.values()) {
      if (!e.fr) continue;
      e.k = Math.min(1, Math.max(0, e.k + (e.want ? 1 : -1) * dt / 0.5));
      const k = 1 - Math.pow(1 - e.k, 3);
      if (e.k <= 0 && !e.want) {
        e.mesh.visible = false;
        continue;
      }
      e.mesh.visible = true;
      any = true;
      const dist = tmpV.copy(camera.position).sub(e.fr.pos).length() / wpm, hv = sstep(3.6, 1.1, dist);
      e.hov += (hv - e.hov) * Math.min(1, dt * 4);
      const br = Math.sin(now / 1e3 * 1.26 + e.phase), s = 0.96 + 0.04 * k;
      e.mesh.position.copy(e.fr.pos).addScaledVector(e.fr.n, br * 15e-4 * wpm);
      e.mesh.scale.set(e.base.x * s, e.base.y * s, 1);
      const v = tmpV.copy(camera.position).sub(e.fr.pos).normalize(), px = Math.max(-1, Math.min(1, v.dot(e.fr.right))), py = Math.max(-1, Math.min(1, v.dot(e.fr.up)));
      e.content.position.x = px * 75e-4 * wpm / e.base.x;
      e.content.position.y = py * 75e-4 * wpm / e.base.y;
      const c = 0.8 + 0.2 * e.hov;
      e.mesh.material.color.setScalar(c);
      e.mesh.material.opacity = k * (0.9 + 0.1 * e.hov);
      e.content.material.opacity = k;
      e.shadow.material.opacity = k * (e.shadow.material.userData.k || 0.9) * (1 - 0.25 * e.hov);
    }
    perf.ms += performance.now() - t0;
    perf.n++;
    if (any || meshes.size) requestAnimationFrame(tick);
    else loopOn = false;
  }
  function sync() {
    const ids = new Set(state.items.map((i) => i.id));
    for (const [id, m] of meshes) if (!ids.has(id)) {
      group.remove(m.mesh);
      for (const o of [m.mesh, m.content, m.shadow]) {
        o.material.map && o.material.map.dispose();
        o.material.dispose();
        o.geometry.dispose();
      }
      meshes.delete(id);
    }
    state.items.forEach((it) => build(eff(it)));
  }
  const wallOrig = {};
  function applyWalls() {
    const shell = scene.getObjectByName("roomShell");
    if (!shell) return;
    const tl = new THREE.TextureLoader();
    for (const k of WALLS.concat(["ceiling"])) {
      const m = shell.getObjectByName(k);
      if (!m) continue;
      if (!(k in wallOrig)) wallOrig[k] = m.material.map;
      const path = state.walls[k];
      if (!path) {
        if (m.material.map !== wallOrig[k]) {
          m.material.map = wallOrig[k];
          m.material.needsUpdate = true;
        }
        continue;
      }
      if (m.userData.brandPath === path) continue;
      m.userData.brandPath = path;
      tl.load(/^https?:/i.test(path) ? path : path.replace(/^\.?\//, ""), (t) => {
        t.colorSpace = THREE.SRGBColorSpace;
        t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
        t.generateMipmaps = true;
        t.minFilter = THREE.LinearMipmapLinearFilter;
        m.material.map = t;
        m.material.needsUpdate = true;
      }, void 0, () => {
        m.userData.brandPath = null;
        console.warn("brand: стіна не завантажилась", path);
      });
    }
  }
  function setCfg(raw) {
    const n = normalize(raw);
    state.items = n.items;
    state.walls = n.walls;
    sync();
    applyWalls();
  }
  let json0 = await fetchJson(), draft = null;
  if (EDIT) {
    try {
      draft = JSON.parse(localStorage.getItem(LKEY) || "null");
    } catch {
    }
  }
  setCfg(draft || json0);
  let lastJ = JSON.stringify(json0);
  if (!EDIT) {
    setInterval(async () => {
      const j = await fetchJson(), s = JSON.stringify(j);
      if (s !== lastJ) {
        lastJ = s;
        setCfg(j);
      }
    }, 3e4);
    addEventListener("storage", (e) => {
      if (e.key === LIVE) {
        state.live = loadLive();
        sync();
      }
    });
  }
  const api = {
    items: () => state.items,
    config: toJson,
    refreshLive() {
      state.live = loadLive();
      sync();
    },
    setJar(id, current) {
      const L = loadLive();
      (L.cur = L.cur || {})[id] = +current;
      localStorage.setItem(LIVE, JSON.stringify(L));
      api.refreshLive();
    },
    setVisible(id, on) {
      const L = loadLive();
      (L.hide = L.hide || {})[id] = !on;
      localStorage.setItem(LIVE, JSON.stringify(L));
      api.refreshLive();
    },
    list: () => state.items.map((i) => ({ id: i.id, type: i.type, name: i.title || i.label || i.text || i.url || i.id, current: i.current, show: eff(i).show })),
    meshes,
    group,
    edit: EDIT,
    perf
  };
  window.__brand = api;
  if (EDIT) startEditor();
  else if (!OBS) startClicks();
  function ndc(e) {
    const r = canvas.getBoundingClientRect();
    return new THREE.Vector2((e.clientX - r.left) / r.width * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
  }
  const ray = new THREE.Raycaster();
  function pickItem(e) {
    ray.setFromCamera(ndc(e), camera);
    const vis = [...meshes.values()].map((m) => m.mesh).filter((m) => m.visible);
    const h = ray.intersectObjects(vis, false)[0];
    return h ? state.items.find((i) => i.id === h.object.userData.brandId) : null;
  }
  function hitWall(e) {
    ray.setFromCamera(ndc(e), camera);
    let best = null;
    for (const k of WALLS) {
      const p = P[k], den = ray.ray.direction.dot(p.n);
      if (Math.abs(den) < 1e-6) continue;
      const t = p.n.dot(p.O.clone().sub(ray.ray.origin)) / den;
      if (t <= 0) continue;
      const q = ray.ray.at(t, new THREE.Vector3()).sub(p.O), u = q.dot(p.e1) / p.L1, v = q.dot(p.e2) / p.L2;
      if (u < 0 || u > 1 || v < 0 || v > 1) continue;
      if (!best || t < best.t) best = { t, wall: k, u, v };
    }
    return best;
  }
  function startClicks() {
    let d0 = null;
    canvas.addEventListener("pointerdown", (e) => {
      d0 = { x: e.clientX, y: e.clientY };
    });
    canvas.addEventListener("pointerup", (e) => {
      if (!d0 || Math.hypot(e.clientX - d0.x, e.clientY - d0.y) > 6) return;
      const it = pickItem(e);
      const url = it && (it.link || it.url);
      if (url && /^https?:\/\//i.test(url)) window.open(url, "_blank", "noopener,noreferrer");
    });
  }
  function startEditor() {
    const css = document.createElement("style");
    css.textContent = `#bed{position:fixed;z-index:30;right:0;top:0;bottom:0;width:300px;overflow:auto;background:rgba(18,12,11,.94);border-left:1px solid rgba(233,162,59,.3);color:#f0e4cf;font:13px/1.35 "Fixel",system-ui,sans-serif;padding:14px;display:flex;flex-direction:column;gap:10px}
#bed h2{font-size:15px;font-weight:700;color:#e9a23b}#bed p{color:#8c7c64;font-size:12px}#bed .r{display:flex;gap:6px;flex-wrap:wrap}
#bed button{min-height:40px;padding:0 10px;border:1px solid rgba(233,162,59,.55);color:#e9a23b;border-radius:2px;font:600 11px ui-monospace,Menlo,monospace;letter-spacing:.08em;text-transform:uppercase;background:none;cursor:pointer;flex:1 1 auto}
#bed button:hover{background:rgba(233,162,59,.1)}#bed button.m{background:#e9a23b;color:#150d03}
#bed .it{padding:8px;border:1px solid rgba(240,228,207,.12);border-radius:2px;cursor:pointer;display:flex;gap:8px;align-items:center}#bed .it.on{border-color:#e9a23b;background:rgba(233,162,59,.08)}#bed .it span{flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
#bed label{display:flex;flex-direction:column;gap:3px;color:#8c7c64;font-size:11px}#bed input[type=text],#bed input[type=number],#bed select{height:36px;background:#150d0a;color:#f0e4cf;border:1px solid rgba(233,162,59,.4);font:inherit;font-size:13px;padding:0 8px;border-radius:2px}
#bed textarea{background:#150d0a;color:#f0e4cf;border:1px solid rgba(233,162,59,.4);font:inherit;font-size:13px;padding:6px 8px;border-radius:2px;min-height:54px}
#bst{color:#e9a23b;font-size:12px;min-height:16px}
@media (max-width:760px){#bed{width:auto;left:0;top:auto;max-height:46vh;border-left:0;border-top:1px solid rgba(233,162,59,.3)}}`;
    document.head.append(css);
    const el = document.createElement("aside");
    el.id = "bed";
    el.setAttribute("aria-label", "Бренд-шар");
    document.body.append(el);
    const $ = (s) => el.querySelector(s), esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
    const say = (t) => {
      $("#bst").textContent = t;
    };
    const name = (i) => i.title || i.label || i.text || i.url || TYPES[i.type];
    const dirty = () => {
      try {
        localStorage.setItem(LKEY, JSON.stringify(toJson()));
      } catch {
      }
    };
    function render() {
      const s = state.items.find((i) => i.id === state.sel);
      el.innerHTML = `<h2>Бренд у кімнаті</h2><p>Додайте елемент, потім клікніть по стіні. Перетягніть мишею, колесо над елементом змінює розмір.</p>
<div class="r"><button data-add="qr">+ QR</button><button data-add="jar">+ Банка</button><button data-add="banner">+ Банер</button></div>
<div id="lst"></div>${s ? form(s) : "<p>Оберіть елемент у списку або додайте новий.</p>"}
<div class="r"><button class="m" id="bsave">Зберегти</button><button id="bdl">Завантажити brand.json</button></div>
<div class="r"><button id="breset">Скинути чернетку</button><button id="bdone">Готово</button></div><div id="bst"></div>
<label>Нові стіни (файл у теці brand/)${WALLS.slice(0, 4).map((k) => `<span style="display:flex;gap:6px;margin-top:4px"><span style="width:90px">${k}</span><input type="text" data-wall="${k}" value="${esc(state.walls[k] || "")}" placeholder="brand/${k}.jpg" style="flex:1"></span>`).join("")}</label>`;
      const L = $("#lst");
      state.items.forEach((i) => {
        const d = document.createElement("div");
        d.className = "it" + (i.id === state.sel ? " on" : "");
        d.innerHTML = `<input type="checkbox" ${i.show ? "checked" : ""} title="Показувати" aria-label="Показувати"><span>${TYPES[i.type]}: ${esc(name(i))}</span>`;
        d.addEventListener("click", (e) => {
          if (e.target.tagName === "INPUT") {
            i.show = e.target.checked;
            dirty();
            sync();
            return;
          }
          state.sel = i.id;
          render();
        });
        L.append(d);
      });
      el.querySelectorAll("[data-add]").forEach((b) => b.addEventListener("click", () => add(b.dataset.add)));
      el.querySelectorAll("[data-f]").forEach((f) => f.addEventListener("input", () => {
        if (!s) return;
        const k = f.dataset.f;
        if (/^p[xyz]$/.test(k)) {
          s.pos = s.pos || [0, 0, 0];
          s.pos["xyz".indexOf(k[1])] = +f.value;
          dirty();
          sync();
          return;
        }
        s[k] = f.type === "number" ? f.value === "" ? "" : +f.value : f.value;
        dirty();
        sync();
      }));
      el.querySelectorAll("[data-f]").forEach((f) => f.addEventListener("change", () => {
        if (f.dataset.f === "wall") render();
        if (f.dataset.f === "anchor") {
          if (s.anchor === "free" && !s.pos) {
            const e = meshes.get(s.id);
            if (e && e.fr) {
              s.pos = e.fr.pos.toArray().map((x) => +x.toFixed(3));
              s.yaw = +(Math.atan2(e.fr.n.x, e.fr.n.z) * 180 / Math.PI).toFixed(1);
            }
          }
          dirty();
          sync();
          render();
        }
      }));
      el.querySelectorAll("[data-wall]").forEach((f) => f.addEventListener("change", () => {
        if (f.value.trim()) state.walls[f.dataset.wall] = f.value.trim();
        else delete state.walls[f.dataset.wall];
        dirty();
        applyWalls();
      }));
      $("#bsave").addEventListener("click", () => {
        dirty();
        say("Збережено у цьому браузері. Щоб побачили всі, натисніть «Завантажити brand.json» і замініть файл.");
      });
      $("#bdl").addEventListener("click", () => {
        const a = document.createElement("a");
        a.href = URL.createObjectURL(new Blob([JSON.stringify(toJson(), null, 2)], { type: "application/json" }));
        a.download = "brand.json";
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 2e3);
        say("Файл brand.json завантажено. Покладіть його в теку сайту замість старого.");
      });
      $("#breset").addEventListener("click", () => {
        if (confirm("Скинути чернетку і повернути brand.json?")) {
          localStorage.removeItem(LKEY);
          state.sel = null;
          setCfg(json0);
          render();
          say("Чернетку скинуто.");
        }
      });
      $("#bdone").addEventListener("click", () => {
        state.sel = null;
        render();
      });
      if (s) $("#bdel")?.addEventListener("click", () => {
        state.items = state.items.filter((i) => i !== s);
        state.sel = null;
        dirty();
        sync();
        render();
      });
    }
    function form(s) {
      const f = (k, lab, ty = "text") => `<label>${lab}<input type="${ty}" data-f="${k}" value="${esc(s[k])}" ${ty === "number" ? 'step="any"' : ""}></label>`;
      const sel = `<label>Де висить<select data-f="wall">${WALLS.map((k) => `<option value="${k}" ${s.wall === k ? "selected" : ""}>${WALL_UA[k]}</option>`).join("")}</select></label>`;
      let h = `<h2>${TYPES[s.type]}</h2>`;
      if (s.type === "qr") h += f("url", "Посилання (куди веде QR)") + f("label", "Підпис під кодом");
      if (s.type === "jar") h += f("title", "Назва банки") + f("url", "Посилання на банку (для QR)") + f("goal", "Ціль, грн", "number") + f("current", "Зібрано, грн", "number");
      if (s.type === "banner") h += `<label>Текст (Enter, новий рядок)<textarea data-f="text">${esc(s.text)}</textarea></label>` + f("image", "Або картинка (файл у brand/)") + f("link", "Посилання при кліку");
      const an = `<label>Режим<select data-f="anchor"><option value="wall" ${s.anchor !== "free" ? "selected" : ""}>На стіні (висить перед нею)</option><option value="free" ${s.anchor === "free" ? "selected" : ""}>Вільно в повітрі</option></select></label>`;
      const pz = (i, n) => `<label>${n}<input type="number" step="any" data-f="p${"xyz"[i]}" value="${esc(s.pos && s.pos[i])}"></label>`;
      h += an + (s.anchor === "free" ? pz(0, "x") + pz(1, "y") + pz(2, "z") + f("yaw", "Поворот, градуси", "number") : f("off", "Відступ від стіни, см (5..15)", "number")) + sel + f("w", "Ширина, м", "number") + (s.type === "banner" ? f("h", "Висота, м", "number") : "") + `<div class="r"><button id="bdel">Видалити елемент</button></div>`;
      return h;
    }
    function add(t) {
      const it = { id: uid(t), type: t, show: true, anchor: "wall", wall: "wall_u1", u: 0.5, v: 0.5 };
      if (t === "qr") {
        it.url = "https://www.twitch.tv/thetremba";
        it.label = "Підтримати";
        it.w = 0.55;
      }
      if (t === "jar") {
        it.title = "Банка збору";
        it.url = "";
        it.goal = 1e4;
        it.current = 0;
        it.currency = "₴";
        it.w = 1.1;
      }
      if (t === "banner") {
        it.text = "Ваш текст";
        it.link = "";
        it.w = 1.2;
        it.h = 0.4;
      }
      state.items.push(it);
      state.sel = it.id;
      dirty();
      sync();
      render();
      say("Клікніть по стіні, куди повісити.");
    }
    render();
    let drag = null, down = null;
    const onUI = (e) => el.contains(e.target) || !!e.target.closest("#bar,button,input,select,textarea");
    const onDown = (e) => {
      if (e.button !== 0 || onUI(e)) return;
      down = { x: e.clientX, y: e.clientY, moved: false };
      const it = pickItem(e);
      if (it) {
        state.sel = it.id;
        drag = it;
        render();
        e.stopPropagation();
        e.stopImmediatePropagation();
      }
    };
    const onMove = (e) => {
      if (down && Math.hypot(e.clientX - down.x, e.clientY - down.y) > 6) down.moved = true;
      if (!drag) return;
      const h = hitWall(e);
      if (!h) return;
      Object.assign(drag, { anchor: "wall", wall: h.wall, u: +h.u.toFixed(4), v: +h.v.toFixed(4) });
      build(eff(drag));
      e.stopPropagation();
      e.stopImmediatePropagation();
    };
    const onUp = (e) => {
      if (drag) {
        dirty();
        render();
        drag = null;
        down = null;
        e.stopPropagation();
        e.stopImmediatePropagation();
        return;
      }
      if (down && !down.moved && !onUI(e)) {
        const s = state.items.find((i) => i.id === state.sel), h = hitWall(e);
        if (s && h && !pickItem(e)) {
          Object.assign(s, { anchor: "wall", wall: h.wall, u: +h.u.toFixed(4), v: +h.v.toFixed(4) });
          dirty();
          build(eff(s));
          render();
          say("Поставлено. Можна перетягнути.");
        }
      }
      down = null;
    };
    const onWheel = (e) => {
      const it = pickItem(e) || null;
      if (!it || it.id !== state.sel) return;
      const d = dims(it), k = Math.pow(1.0015, -e.deltaY), w = Math.min(4, Math.max(0.15, d.w * k));
      it.w = +w.toFixed(3);
      if (it.h) it.h = +(d.h * w / d.w).toFixed(3);
      dirty();
      build(eff(it));
      e.preventDefault();
      e.stopPropagation();
      e.stopImmediatePropagation();
      render();
    };
    addEventListener("pointerdown", onDown, true);
    addEventListener("pointermove", onMove, true);
    addEventListener("pointerup", onUp, true);
    addEventListener("wheel", onWheel, { capture: true, passive: false });
    addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        state.sel = null;
        render();
      }
    }, true);
  }
  return api;
}
export {
  initBrand
};
