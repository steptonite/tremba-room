import { qrEncode } from "./brand_qr.js";
const $ = (s, r = document) => r.querySelector(s);
const el = (t, c, h) => {
  const e = document.createElement(t);
  if (c) e.className = c;
  if (h != null) e.innerHTML = h;
  return e;
};
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const fmt = (n) => Math.round(n).toLocaleString("uk-UA").replace(/ /g, " ");
const fj = async (u) => {
  try {
    const r = await fetch(u, { cache: "no-store" });
    return r.ok ? await r.json() : null;
  } catch {
    return null;
  }
};
const GB = {
  broadcaster: "5527c58c-fb7d-422d-b71b-f309dcb85cc1",
  /* znachok */
  lead_moderator: "0822047b-65e0-46f2-94a9-d1091d685d33",
  moderator: "3267646d-33f0-4b17-b3df-f923a41db1d0",
  vip: "b817aba4-fad8-49e2-b88a-7cc744dfa6ec",
  subscriber: "5d9f2208-5dd8-11e7-8513-2ff4adfae661",
  premium: "bbbe0db0-a598-423e-86d0-f9fb98ca1933",
  turbo: "bd444ec6-8f34-4bf9-91f4-af1e3428d80f",
  founder: "511b78a9-ab37-472f-9569-457753bbe7d3"
};
const BORD = ["broadcaster", "lead_moderator", "moderator", "vip", "founder", "subscriber", "premium", "turbo"];
const SVGB = {
  // запасні значки, якщо мережа з бейджами недоступна
  moderator: '<svg viewBox="0 0 22 22"><rect width="22" height="22" rx="4" fill="#00ad03"/><path d="M5 17L16 6M5 9l8 8" stroke="#fff" stroke-width="2.3" stroke-linecap="round"/></svg>',
  broadcaster: '<svg viewBox="0 0 22 22"><rect width="22" height="22" rx="4" fill="#e91916"/><circle cx="11" cy="11" r="4.5" fill="#fff"/></svg>',
  subscriber: '<svg viewBox="0 0 22 22"><rect width="22" height="22" rx="4" fill="#8a5cf5"/><path d="M11 4l2.1 4.6 5 .6-3.7 3.4 1 5-4.4-2.5-4.4 2.5 1-5L3.9 9.2l5-.6z" fill="#fff"/></svg>',
  vip: '<svg viewBox="0 0 22 22"><rect width="22" height="22" rx="4" fill="#e005b9"/><path d="M11 5l5 5-5 7-5-7z" fill="#fff"/></svg>',
  premium: '<svg viewBox="0 0 22 22"><rect width="22" height="22" rx="4" fill="#009cdc"/><path d="M5 9h12l-1 8H6z" fill="#fff"/></svg>'
};
SVGB.turbo = SVGB.premium;
SVGB.founder = SVGB.subscriber;
const rr = (g, x, y, w, h, r) => {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
};
function tween(from, to, ms, fn, done) {
  const t0 = performance.now();
  (function s(now) {
    const k = Math.min(1, (now - t0) / ms), e = 1 - Math.pow(1 - k, 3);
    fn(from + (to - from) * e);
    if (k < 1) requestAnimationFrame(s);
    else if (done) done();
  })(t0);
}
function lighten(c) {
  const m = /^#?([0-9a-f]{6})$/i.exec(c || "");
  if (!m) return "#ffd9a8";
  let r = parseInt(m[1].slice(0, 2), 16) / 255, g = parseInt(m[1].slice(2, 4), 16) / 255, b = parseInt(m[1].slice(4, 6), 16) / 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
  let h = 0, s = 0, l = (mx + mn) / 2;
  const d = mx - mn;
  if (d) {
    s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
    h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
    h *= 60;
  }
  l = Math.max(l, 0.66);
  s = Math.max(s, 0.55);
  return `hsl(${Math.round(h)} ${Math.round(s * 100)}% ${Math.round(l * 100)}%)`;
}
const PAL = ["#ff6b6b", "#ffa94d", "#ffd43b", "#8ce99a", "#66d9e8", "#74c0fc", "#b197fc", "#f783ac"];
async function initEfir(ctx) {
  if (window.__efir) return;
  const { renderer, camera, qs } = ctx, OBS = qs.get("obs") === "1", TEST = qs.get("test") === "1", MOVE = false;
  {
    if (qs.get("moneytrain") === "1") html.classList.add("mt");
    if (qs.get("tytuly") === "1") html.classList.add("ty");
    let w = qs.get("w") || "";
    if (!w) {
      try {
        w = localStorage.getItem("ef_w") || "";
      } catch {
      }
    }
    if (qs.get("test") === "1") w = "all";
    w.split(",").forEach((k) => k && document.documentElement.classList.add("w-" + k.trim()));
  }
  const CH = /^[a-z0-9_]{3,25}$/i.test(qs.get("ch") || "") ? qs.get("ch").toLowerCase() : "thetremba";
  const html = document.documentElement;
  const lk = el("link");
  lk.rel = "stylesheet";
  lk.href = "efir.css?v=2312_k32f";
  document.head.appendChild(lk);
  await new Promise((r) => {
    lk.onload = r;
    lk.onerror = r;
    setTimeout(r, 2e3);
  });
  html.classList.add("efir");
  if (OBS || qs.get("lock") === "1") html.classList.add("efir-obs");
  if (qs.get("checker") === "1") html.classList.add("efir-checker");
  const root = el("div");
  root.id = "efir";
  if (MOVE) root.classList.add("move");
  const camSvg = '<svg viewBox="0 0 64 64"><rect x="8" y="18" width="40" height="28" rx="6"/><path d="M48 28l10-6v20l-10-6"/></svg>';
  root.innerHTML = `<div class="grid">
   <div class="tile cam t-tl"></div>
   <div class="tile t-tr" id="efTR"></div>
   <div class="tile t-bl"><canvas class="snap2" width="480" height="270"></canvas></div>
   <div class="tile cam t-br"></div></div>
   <div class="ew glass off" id="efJar" data-id="jar"></div><div class="ew glass off" id="efTrain" data-id="train"></div>
   <div class="ew txt off" id="efSubs" data-id="subs"></div><div class="ew txt off" id="efTop" data-id="top"></div>
   <div class="ew glass" id="efChat" data-id="chat" data-anchor="b"><div class="rows"><div class="rin"></div></div></div>
   <div class="ew glass" id="efToast" data-id="toast"></div><canvas id="efFw" width="1920" height="1080"></canvas>`;
  document.body.appendChild(root);
  const stage = document.getElementById("stage");
  $("#efTR", root).appendChild(stage);
  if (TEST && qs.get("nobtn") !== "1") {
    const tb = el("div");
    tb.id = "efTb";
    tb.innerHTML = [["1", "донат"], ["2", "саб"], ["3", "гіфт 5"], ["4", "рейд"], ["5", "потяг"]].map(([k, t]) => `<button data-k="${k}">${k} ${t}</button>`).join("");
    root.appendChild(tb);
    tb.addEventListener("click", (e) => {
      const k = e.target.dataset && e.target.dataset.k;
      if (k) key(k);
    });
  }
  let DW = 1920, DH = 1080, S = 1, inRs = false;
  const TW0 = 0;
  const setS = () => {
    const port = false, nw = port ? 1080 : 1920, nh = port ? 1920 : 1080;
    S = Math.min(innerWidth / nw, innerHeight / nh);
    root.style.width = nw + "px";
    root.style.height = nh + "px";
    root.style.transform = `translate(-50%,-50%) scale(${S})`;
    html.classList.toggle("efir-v", port);
    if ((nw !== DW || nh !== DH) && !inRs) {
      DW = nw;
      DH = nh;
      inRs = true;
      dispatchEvent(new Event("resize"));
      inRs = false;
    } else {
      DW = nw;
      DH = nh;
    }
  };
  setS();
  addEventListener("resize", setS);
  if (html.classList.contains("efir-obs")) {
    const rr2 = (x, y, w, h, r) => `M${x + r} ${y}H${x + w - r}A${r} ${r} 0 0 1 ${x + w} ${y + r}V${y + h - r}A${r} ${r} 0 0 1 ${x + w - r} ${y + h}H${x + r}A${r} ${r} 0 0 1 ${x} ${y + h - r}V${y + r}A${r} ${r} 0 0 1 ${x + r} ${y}Z`;
    const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='1920' height='1080'><path fill-rule='evenodd' d='M0 0H1920V1080H0Z ${rr2(18, 18, 930, 523, 20)} ${rr2(972, 539, 930, 523, 20)}'/></svg>`;
    const u = `url("data:image/svg+xml;utf8,${encodeURIComponent(svg)}")`;
    const tr = root.querySelector("#efTR");
    tr.style.webkitMaskImage = u;
    tr.style.maskImage = u;
    tr.style.webkitMaskSize = tr.style.maskSize = "100% 100%";
  }
  const setSize0 = renderer.setSize.bind(renderer);
  const EQ = Math.max(0.5, Math.min(2, +qs.get("eq") || 0.85));
  renderer.setSize = (w, h) => {
    S = Math.min(innerWidth / DW, innerHeight / DH);
    const q8 = 1;
    setSize0(Math.max(2, Math.round(DW * S * EQ * q8)), Math.max(2, Math.round(DH * S * EQ * q8)), false);
  };
  {
    const sn = root.querySelector(".snap2"), sx = sn && sn.getContext("2d");
    let t0 = 0;
    const r0 = renderer.render.bind(renderer);
    renderer.render = (a, b) => {
      r0(a, b);
      const n = performance.now();
      if (false) {
        t0 = n;
        try {
          sx.drawImage(renderer.domElement, 0, 0, 480, 270);
          sn.classList.add("on");
        } catch (_) {
        }
      }
    };
  }
  {
    const RW = root.querySelector("#efChat .rows");
    if (RW) new MutationObserver(() => {
      while (RW.children.length > 8) RW.firstElementChild.remove();
    }).observe(RW, { childList: true });
  }
  try {
    Object.defineProperty(camera, "aspect", { get: () => DW / DH, set: () => {
    }, configurable: true });
  } catch {
  }
  dispatchEvent(new Event("resize"));
  const SH = [
    { n: "загальний з кута", a: { p: [-1, 8], e: 1.5, l: [14, 1.2, -3] }, b: { p: [1, 10], e: 1.5, l: [14, 1.3, -2] } },
    { n: "полотно й диван", a: { p: [11, -3], e: 1.5, l: [15, 1.7, 16.2] }, b: { p: [12, 2], e: 1.5, l: [15, 1.7, 16.2] } },
    { n: "стелаж", a: { p: [5, 0], e: 1.5, l: [9, 1.3, -12.5] }, b: { p: [10, -1], e: 1.5, l: [9, 1.3, -12.5] } },
    { n: "стіл здалеку", a: { p: [14, -1], e: 1.5, l: [2, 1.1, -14] }, b: { p: [12, 3], e: 1.5, l: [0, 1.1, -14] } },
    { n: "вікно", a: { p: [8, 6], e: 1.5, l: [26.4, 1.6, -0.7] }, b: { p: [10, 2], e: 1.5, l: [26.4, 1.5, -1.5] } },
    { n: "з боку дивана на полотно", a: { p: [15, -4], e: 0.95, l: [14.9, 1.5, 16.2] }, b: { p: [14, -2], e: 0.95, l: [14.9, 1.6, 16.2] } }
  ];
  const SHOT = +(qs.get("shot_dur") || 9), TRANS = 4.5;
  let wpm = 5.884, fy = 0, ER = null, erRun = false, erT = 0, erWant = true;
  if (qs.get("obs") !== "1") try {
    const m = (JSON.parse(localStorage.getItem("sp_set") || "{}") || {}).cam, view = localStorage.getItem("sp_view") && !["pose", "cam", "dir", "gift"].some((k) => qs.has(k)) && qs.get("tour") !== "1";
    if (m != null ? String(m) !== "2" : view) erWant = false;
  } catch (e) {
  }
  function buildER() {
    const S2 = window.__surf;
    wpm = S2 && S2.wpm || 5.884;
    fy = S2 && S2.floorY || 0;
    const pts = [];
    const snap = (q) => {
      const P = window.__polit;
      if (!P || !P.freeAt) return q.p;
      let best = q.p, bd = P.freeAt(q.p[0], q.p[1], 0.3);
      for (let r = 0.5; r <= 3; r += 0.5) for (let k = 0; k < 12; k++) {
        const x = q.p[0] + Math.cos(k * 0.5236) * r, z = q.p[1] + Math.sin(k * 0.5236) * r, d = P.freeAt(x, z, 0.3);
        if (d > bd + 0.05 && bd < 0.9) {
          bd = d;
          best = [x, z];
        }
      }
      return best;
    };
    let t = 0;
    for (let i = 0; i < SH.length; i++) {
      for (const k of ["a", "b"]) {
        const q = SH[i][k], p = snap(q);
        pts.push({ t, x: p[0] * 1, z: p[1], y: fy + q.e * wpm, lx: q.l[0], ly: fy + q.l[1] * wpm, lz: q.l[2], shot: i });
        t += k === "a" ? SHOT : TRANS;
      }
    }
    ER = { pts, T: t };
  }
  function erPose(t) {
    const P = ER.pts, n = P.length;
    t = (t % ER.T + ER.T) % ER.T;
    let i = 0;
    while (i < n - 1 && P[i + 1].t <= t) i++;
    const A = P[i], B = P[(i + 1) % n], tb = i + 1 < n ? B.t : ER.T, h = tb - A.t, u = (t - A.t) / h, Pm = P[(i - 1 + n) % n], Pn = P[(i + 2) % n];
    const tm = i > 0 ? Pm.t : Pm.t - ER.T, tn = i + 2 < n ? Pn.t : Pn.t + ER.T;
    const H = (k) => {
      const m0 = (B[k] - Pm[k]) / (tb - tm) * h, m1 = (Pn[k] - A[k]) / (tn - A.t) * h, u2 = u * u, u3 = u2 * u;
      return (2 * u3 - 3 * u2 + 1) * A[k] + (u3 - 2 * u2 + u) * m0 + (-2 * u3 + 3 * u2) * B[k] + (u3 - u2) * m1;
    };
    let x = H("x"), y = H("y"), z = H("z");
    const lx = H("lx"), ly = H("ly"), lz = H("lz"), Pl = window.__polit;
    if (Pl && Pl.freeAt) {
      const f = (a, b) => Pl.freeAt(a, b, 0.3), d = f(x, z);
      if (d < 0.6) {
        const gx = f(x + 0.4, z) - f(x - 0.4, z), gz = f(x, z + 0.4) - f(x, z - 0.4), gl = Math.hypot(gx, gz) || 1;
        x += gx / gl * (0.6 - d) * wpm;
        z += gz / gl * (0.6 - d) * wpm;
      }
    }
    const hd = Math.hypot(lx - x, lz - z) || 1e-3;
    return { x, y, z, yaw: Math.atan2(-(lx - x), -(lz - z)), pitch: Math.atan2(ly - y, hd), shot: A.shot };
  }
  function startER(t0) {
    const A = window.__dron1Api;
    if (!A || !window.__surf || !window.__surf.hasFloor) return false;
    if (!ER) {
      const Pp = window.__polit;
      if (!Pp) return false;
      Pp.prepare().then(() => {
        if (!ER) buildER();
      });
      if (!ER) return false;
    }
    try {
      window.__polit && window.__polit.stop();
    } catch {
    }
    erT = t0 || 0;
    erRun = true;
    A.run({ polit: true, roll: 0, step(dt) {
      erT += dt;
      return erPose(erT);
    }, stop() {
      erRun = false;
    } });
    return true;
  }
  const hookCam = () => {
    const M = window.__camMode;
    if (!M) return false;
    if (M.__er) return true;
    M.__er = true;
    const g = M.get, s = M.set;
    M.get = () => erRun ? 2 : g();
    M.set = (n, o) => {
      const k = +n;
      if (o && o.silent) {
        if (k === 1 && erRun && g() === 1) return true;
        return s(n, o);
      }
      if (!(k >= 1 && k <= 7)) return s(n, o);
      if (k === 2) {
        erWant = true;
        const K = window.__kamStop;
        if (K && K.holding()) K.release({ noRestore: true });
        if (g() !== 1) s(1, { silent: true });
        if (!erRun) startER(0);
        return true;
      }
      const was = erWant;
      erWant = false;
      if (erRun) {
        try {
          window.__dron1Api.stop();
        } catch {
        }
      }
      const r = s(n, o);
      if (r === false) erWant = was;
      return r;
    };
    return true;
  };
  if (!hookCam()) {
    const iv = setInterval(() => {
      if (hookCam()) clearInterval(iv);
    }, 300);
  }
  document.addEventListener("click", (e) => {
    if (e.target && e.target.closest && e.target.closest("#kcam")) erWant = false;
  }, true);
  (window.__chatHooks = window.__chatHooks || []).push((login, text, tags, isMod) => {
    if (!(isMod || tags && tags._test)) return;
    if (/^!(?:кам|cam)[1-9](?![\p{L}\d])/u.test(String(text || "").trim().toLowerCase())) erWant = false;
    if (!/^!(?:(?:кам|cam|камера) +(?:пуск|go|resume)|авто|auto)(?![\p{L}\d])/u.test(String(text || "").trim().toLowerCase())) return;
    const M = window.__camMode;
    if (!(M && M.soft && M.soft())) erWant = true;
  });
  setInterval(() => {
    const M = window.__camMode, P = window.__polit, st2 = P && P.state && P.state() || {};
    if (erWant && !erRun && !qs.has("noer") && !window.__paused && !(window.__monitor && window.__monitor.holding()) && !(window.__kamStop && window.__kamStop.holding()) && !(M && M.soft && M.soft()) && !(st2.playing && !st2.auto)) startER(0);
  }, 3e3);
  window.__efirER = { user: () => {
    erWant = false;
  }, run: () => erRun, t: () => erT, want: () => erWant, start: (t) => {
    erWant = true;
    return startER(t);
  }, shots: SH, pose: (t) => {
    if (!ER) buildER();
    return erPose(t);
  }, T: () => ER && ER.T, ER: () => ER };
  const POSK = "efir_pos";
  let pos = {};
  try {
    pos = JSON.parse(localStorage.getItem(POSK) || "{}") || {};
  } catch {
  }
  const applyPos = (n) => {
    const p = pos[n.dataset.id];
    if (!p) return;
    n.style.left = p[0] + "px";
    if (n.dataset.anchor === "b") {
      n.style.top = "auto";
      n.style.bottom = p[1] + "px";
    } else n.style.top = p[1] + "px";
  };
  root.querySelectorAll(".ew").forEach(applyPos);
  if (MOVE) root.querySelectorAll(".ew").forEach((n) => n.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    n.setPointerCapture(e.pointerId);
    const b = n.dataset.anchor === "b", x0 = e.clientX, y0 = e.clientY, l0 = n.offsetLeft, v0 = b ? 1080 - n.offsetTop - n.offsetHeight : n.offsetTop;
    const mv = (ev) => {
      const x = l0 + (ev.clientX - x0) / S, y = v0 + (b ? -1 : 1) * (ev.clientY - y0) / S;
      pos[n.dataset.id] = [Math.round(x), Math.round(y)];
      applyPos(n);
    };
    const up = () => {
      n.removeEventListener("pointermove", mv);
      n.removeEventListener("pointerup", up);
      try {
        localStorage.setItem(POSK, JSON.stringify(pos));
      } catch {
      }
    };
    n.addEventListener("pointermove", mv);
    n.addEventListener("pointerup", up);
  }));
  const st = { jar: { id: "jar1", title: "Банка на збір", cur: 0, goal: 1e4, url: "", example: false, has: false }, subs: { cur: +(qs.get("subs") || "").split("/")[0] || 0, goal: +(qs.get("subs") || "").split("/")[1] || 0, has: false }, top: { name: "", amount: 0 }, donors: {} };
  let brandSubs = null, shown = { jar: 0, subs: 0 };
  async function loadBrand(first) {
    let b = await fj("brand.json?t=" + Date.now()), jar = b && b.jar && (Array.isArray(b.jar) ? b.jar[0] : b.jar), qr = b && b.qr && (Array.isArray(b.qr) ? b.qr[0] : b.qr), ex = false;
    if (!jar && TEST) {
      const e = await fj("brand.example.json");
      if (e) {
        jar = e.jar && (Array.isArray(e.jar) ? e.jar[0] : e.jar);
        qr = qr || e.qr && (Array.isArray(e.qr) ? e.qr[0] : e.qr);
        ex = true;
      }
    }
    if (jar) {
      let cur = +jar.current || 0;
      try {
        const L = JSON.parse(localStorage.getItem("brand_live") || "{}");
        if (L.cur && L.cur[jar.id] != null) cur = +L.cur[jar.id];
      } catch {
      }
      const prev = st.jar.cur;
      st.jar.has = true;
      Object.assign(st.jar, { id: jar.id || "jar1", title: jar.title || "Збір на ЗСУ", goal: +jar.goal || 1e4, url: jar.url || !ex && qr && qr.url || "", example: ex || !!jar.example });
      try {
        const O = JSON.parse(localStorage.getItem("ef_jar") || "{}");
        if (O.title) st.jar.title = String(O.title).slice(0, 60);
        if (+O.goal > 0) st.jar.goal = +O.goal;
        if (typeof O.url === "string" && /^https:\/\//.test(O.url)) {
          st.jar.url = O.url;
          st.jar.example = false;
        }
      } catch {
      }
      if (first) st.jar.cur = cur;
      else if (!TEST && cur > prev) donate(cur - prev, "Новий донат", true);
      else if (!TEST) st.jar.cur = cur;
    }
    if (b && b.subs && !qs.get("subs")) {
      st.subs.cur = +b.subs.current || 0;
      st.subs.goal = +b.subs.goal || st.subs.goal;
    }
    if (st.subs.goal > 0) st.subs.has = true;
    if (TEST && !st.subs.has) {
      st.subs.cur = 6399;
      st.subs.goal = 6400;
      st.subs.has = true;
      shown.subs = 6399;
    }
    if (b && b.top && b.top.name) {
      st.top.name = b.top.name;
      st.top.amount = +b.top.amount || 0;
    }
    renderJar();
    renderSubs();
    renderTop();
  }
  const J = $("#efJar", root);
  J.innerHTML = `<svg class="jsvg" viewBox="0 0 58 96"><defs><clipPath id="jc"><path d="M9 22h40v58a10 10 0 0 1-10 10H19A10 10 0 0 1 9 80z"/></clipPath><linearGradient id="jl" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffbf6b"/><stop offset="1" stop-color="#ff8a1e"/></linearGradient></defs>
   <g clip-path="url(#jc)"><rect id="jfill" x="0" y="90" width="58" height="70" fill="url(#jl)"/><rect x="9" y="22" width="40" height="70" fill="rgba(255,255,255,.07)"/></g>
   <path d="M9 22h40v58a10 10 0 0 1-10 10H19A10 10 0 0 1 9 80z" fill="none" stroke="rgba(255,255,255,.7)" stroke-width="2.4"/><rect x="12" y="8" width="34" height="12" rx="4" fill="rgba(255,255,255,.28)" stroke="rgba(255,255,255,.7)" stroke-width="2"/>
   <path d="M15 30v36" stroke="rgba(255,255,255,.5)" stroke-width="3" stroke-linecap="round"/></svg>
   <div class="mid"><div class="jt"></div><div class="jc"></div><div class="jg"></div><div class="bar"><i></i></div></div><canvas width="192" height="192"></canvas>`;
  function renderJar() {
    const j = st.jar;
    J.classList.toggle("off", !j.has);
    if (!j.has) return;
    const v = shown.jar, p = Math.max(0, Math.min(1, v / j.goal));
    $(".jt", J).innerHTML = '<span class="tt">' + esc(j.title) + "</span>" + (j.example ? "<i>приклад</i>" : "");
    $(".jc", J).textContent = "₴ " + fmt(v);
    $(".jg", J).textContent = "з ₴ " + fmt(j.goal) + " · " + Math.round(p * 100) + "%";
    $(".bar i", J).style.width = p * 100 + "%";
    $("#jfill", J).setAttribute("y", String(90 - p * 68));
    if (j.url !== J._u) {
      J._u = j.url;
      const cv = $("canvas", J), g = cv.getContext("2d"), S2 = cv.width;
      cv.style.display = j.url ? "" : "none";
      g.clearRect(0, 0, S2, S2);
      let q = null;
      try {
        q = j.url && qrEncode(j.url);
      } catch {
      }
      g.fillStyle = "#fff";
      rr(g, 0, 0, S2, S2, 24);
      g.fill();
      if (q) {
        const n = q.size, pad = 16, c = (S2 - 2 * pad) / n;
        g.fillStyle = "#1b110a";
        for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.modules[y * n + x]) g.fillRect(Math.floor(pad + x * c), Math.floor(pad + y * c), Math.ceil(c), Math.ceil(c));
      }
    }
  }
  const SB = $("#efSubs", root), TP = $("#efTop", root);
  SB.innerHTML = `<div class="l1"></div><div class="bar"><i></i></div>`;
  TP.innerHTML = `<span class="l0">Багатій стріму: </span><span class="l1"></span>`;
  function renderSubs() {
    const s = st.subs;
    SB.classList.toggle("off", !s.has);
    if (!s.has) return;
    $(".l1", SB).innerHTML = `Саби: <span class="acc">${fmt(shown.subs)}</span>/${fmt(s.goal)}`;
    $(".bar i", SB).style.width = Math.min(100, shown.subs / s.goal * 100) + "%";
  }
  function renderTop() {
    const t = st.top;
    TP.classList.toggle("off", !t.name);
    $(".l1", TP).innerHTML = t.name ? `${esc(t.name)} – ₴${fmt(t.amount)}` : "";
  }
  const TR = $("#efTrain", root), T = { active: false, level: 1, prog: 0, left: 0, total: 0, done: 0 };
  const need = (l) => 500 * l;
  const locoSvg = '<svg class="loco" viewBox="0 0 36 30"><path d="M3 9h17v9h12v7H3z" fill="rgba(255,255,255,.85)"/><rect x="21" y="3" width="7" height="6" rx="1.5" fill="rgba(255,255,255,.85)"/><circle cx="10" cy="25" r="4" fill="#ff9a2e" stroke="#2a1604" stroke-width="1.5"/><circle cx="26" cy="25" r="4" fill="#ff9a2e" stroke="#2a1604" stroke-width="1.5"/></svg>';
  TR.innerHTML = `<div class="th"><span>МАНІ ТРЕЙН</span><span class="lv"></span></div><div class="wg">${locoSvg}${"<div class='wa'><i></i></div>".repeat(5)}</div><div class="tm"></div><div class="ts"></div>`;
  function renderTrain() {
    TR.classList.toggle("idle", !T.active);
    TR.classList.toggle("off", !T.active && !T.done);
    const lv = $(".lv", TR), tm = $(".tm", TR), ts = $(".ts", TR), was = [...TR.querySelectorAll(".wa i")];
    if (T.active) {
      lv.textContent = "рівень " + T.level;
      const n = need(T.level), f = T.prog / n * 5;
      was.forEach((w, i) => w.parentNode.style.setProperty("--f", String(Math.max(0, Math.min(1, f - i)))));
      const sec = Math.max(0, Math.ceil(T.left));
      tm.textContent = String(Math.floor(sec / 60)).padStart(2, "0") + ":" + String(sec % 60).padStart(2, "0");
      ts.textContent = "до наступного: ₴" + fmt(n - T.prog);
    } else if (T.done) {
      lv.textContent = "кінець";
      was.forEach((w) => w.parentNode.style.setProperty("--f", "1"));
      tm.textContent = "Прибув!";
      tm.style.fontSize = "24px";
      ts.textContent = "рівень " + T.done + " · ₴" + fmt(T.total);
    } else {
      lv.textContent = "чекає";
      was.forEach((w) => w.parentNode.style.setProperty("--f", "0"));
      tm.textContent = "старт від ₴100";
      tm.style.fontSize = "";
      ts.textContent = "вагони наповнюють донати";
    }
  }
  function startTrain() {
    Object.assign(T, { active: true, level: 1, prog: 0, left: 120, total: 0, done: 0 });
    $(".tm", TR).style.fontSize = "";
    renderTrain();
    toast("train", "🚂", "Мані трейн рушив!", "Кидайте донати: кожен наповнює вагон");
  }
  function trainFeed(sum) {
    if (!T.active) {
      if (sum >= 100 && !TEST) startTrain();
      else return;
    }
    T.prog += sum;
    T.total += sum;
    T.left = Math.min(300, T.left + Math.min(30, sum / 10));
    while (T.prog >= need(T.level)) {
      T.prog -= need(T.level);
      T.level++;
      T.left = Math.min(300, T.left + 45);
      TR.classList.remove("up");
      void TR.offsetWidth;
      TR.classList.add("up");
      toast("train", "▲", "Мані трейн: рівень " + T.level, "+45 секунд до кінця поїздки");
    }
    renderTrain();
  }
  function endTrain() {
    T.active = false;
    T.done = T.level;
    renderTrain();
    toast("train", "★", "Потяг прибув на станцію!", "Рівень " + T.level + " · зібрано ₴" + fmt(T.total));
    fireworks();
    setTimeout(() => {
      if (!T.active) {
        T.done = 0;
        renderTrain();
      }
    }, 12e3);
  }
  const TO = $("#efToast", root);
  let tq = [], tbusy = false, tT = 0;
  function toast(kind, icon, head, sub) {
    tq.push({ kind, icon, head, sub });
    if (tq.length > 40) tq.shift();
    if (!tbusy) nextToast();
  }
  function nextToast() {
    const n = tq.shift();
    if (!n) {
      tbusy = false;
      return;
    }
    tbusy = true;
    TO.className = "ew glass " + n.kind;
    TO.innerHTML = `<div class="ic">${n.icon}</div><div><div class="h">${esc(n.head)}</div><div class="s">${esc(n.sub || "")}</div></div>`;
    applyPos(TO);
    requestAnimationFrame(() => requestAnimationFrame(() => TO.classList.add("in")));
    tT = setTimeout(() => {
      TO.classList.remove("in");
      tT = setTimeout(nextToast, 650);
    }, 5e3);
  }
  const FW = $("#efFw", root), fg = FW.getContext("2d");
  let fwP = [], fwOn = false, fwUntil = 0;
  function fireworks() {
    if (qs.get("fw") !== "1") return;
    fwUntil = performance.now() + 4800;
    for (let b = 0; b < 7; b++) setTimeout(() => burst(1010 + Math.random() * 860, 50 + Math.random() * 380), b * 520);
    if (!fwOn) {
      fwOn = true;
      requestAnimationFrame(fwLoop);
    }
  }
  function burst(x, y) {
    const h = Math.random() * 360;
    for (let i = 0; i < 70; i++) {
      const a = Math.random() * 6.283, v = 1.5 + Math.random() * 6;
      fwP.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, l: 1, h: h + Math.random() * 40 });
    }
  }
  function fwLoop(now) {
    fg.globalCompositeOperation = "destination-out";
    fg.fillStyle = "rgba(0,0,0,.22)";
    fg.fillRect(0, 0, 1920, 1080);
    fg.globalCompositeOperation = "lighter";
    for (const p of fwP) {
      p.x += p.vx;
      p.y += p.vy;
      p.vy += 0.07;
      p.vx *= 0.985;
      p.l -= 0.012;
      fg.fillStyle = `hsla(${p.h},100%,62%,${Math.max(0, p.l)})`;
      fg.beginPath();
      fg.arc(p.x, p.y, 3, 0, 6.283);
      fg.fill();
    }
    fwP = fwP.filter((p) => p.l > 0);
    if (now < fwUntil || fwP.length) requestAnimationFrame(fwLoop);
    else {
      fwOn = false;
      fg.clearRect(0, 0, 1920, 1080);
    }
  }
  const DN = ["mari_kot", "dmytro88", "oksana_ua", "lonely_quark", "anniebaw", "crystal3508", "eerkaze"];
  function donate(sum, name, quiet) {
    sum = Math.max(1, Math.round(sum));
    const from = shown.jar;
    st.jar.cur += sum;
    tween(from, st.jar.cur, 1100, (v) => {
      shown.jar = v;
      renderJar();
    });
    const f = el("div", "fl", "+₴" + fmt(sum));
    J.appendChild(f);
    setTimeout(() => f.remove(), 2e3);
    J.classList.remove("hit");
    void J.offsetWidth;
    J.classList.add("hit");
    if (name) {
      st.donors[name] = (st.donors[name] || 0) + sum;
      if (st.donors[name] > st.top.amount) {
        st.top.name = name;
        st.top.amount = st.donors[name];
        renderTop();
      }
      {
        const ks = Object.keys(st.donors);
        if (ks.length > 600) {
          ks.sort((a, b) => st.donors[b] - st.donors[a]);
          for (const k of ks.slice(500)) delete st.donors[k];
        }
      }
    }
    toast("donate", "₴", (name || "Анонім") + " задонатив ₴" + fmt(sum), st.jar.title);
    trainFeed(sum);
  }
  function subs(n, head, sub) {
    if (!st.subs.has) {
      toast("sub", "★", head, sub);
      return;
    }
    const from = shown.subs;
    st.subs.cur += n;
    if (st.subs.cur > st.subs.goal) st.subs.goal = Math.ceil(st.subs.cur / 100) * 100 + (st.subs.cur % 100 ? 0 : 100);
    tween(from, st.subs.cur, 900, (v) => {
      shown.subs = v;
      renderSubs();
    });
    SB.classList.remove("hit");
    void SB.offsetWidth;
    SB.classList.add("hit");
    toast("sub", "★", head, sub);
  }
  const raid = (name, n) => toast("raid", "⚑", "Рейд від " + name, n + " глядачів вже на каналі");
  function key(k) {
    const nm = DN[Math.random() * DN.length | 0];
    if (k === "1") donate(80 + Math.round(Math.random() * 40) * 10, nm);
    else if (k === "2") subs(1, nm + " підписався", "Дякуємо за підтримку!");
    else if (k === "3") subs(5, nm + " подарував 5 сабів", "Спільноті стало веселіше");
    else if (k === "4") raid(nm, 40 + (Math.random() * 200 | 0));
    else if (k === "5") startTrain();
  }
  let pzT = 0, pzS = null;
  const PZ = ["p-toast", "p-jar", "p-train"], pzN = [];
  function pokazEnd() {
    clearTimeout(pzT);
    pzN.splice(0).forEach(clearTimeout);
    html.classList.remove(...PZ);
    if (!pzS) return;
    const s = pzS;
    pzS = null;
    Object.assign(st.jar, s.jar);
    shown.jar = st.jar.cur;
    Object.assign(st.subs, s.subs);
    shown.subs = st.subs.cur;
    Object.assign(st.top, s.top);
    st.donors = s.donors;
    renderJar();
    renderSubs();
    renderTop();
    if (s.train) {
      Object.assign(T, { active: false, level: 1, prog: 0, left: 0, total: 0, done: 0 });
      renderTrain();
    }
  }
  function pokaz(k) {
    k = String(k);
    if (!/^[1-5]$/.test(k)) return false;
    pokazEnd();
    clearTimeout(tT);
    tbusy = false;
    const rest = tq.splice(0);
    pzS = { jar: { ...st.jar }, subs: { ...st.subs }, top: { ...st.top }, donors: { ...st.donors }, train: !T.active };
    html.classList.add("p-toast");
    let ms = 6400;
    if (k === "1") {
      html.classList.add("p-jar");
      if (!st.jar.has) {
        Object.assign(st.jar, { has: true, cur: Math.round(st.jar.goal * 0.42) });
        shown.jar = st.jar.cur;
        renderJar();
      }
    }
    if (k === "5" && !T.active) {
      html.classList.add("p-train");
      ms = 16500;
      startTrain();
      [[1800, 240], [3600, 180], [5600, 420]].forEach(([t, v]) => pzN.push(setTimeout(() => trainFeed(v), t)));
      pzN.push(setTimeout(() => {
        if (T.active) endTrain();
      }, 9500));
    } else key(k);
    tq.push(...rest);
    pzT = setTimeout(pokazEnd, ms);
    return true;
  }
  if (TEST) addEventListener("keydown", (e) => {
    if (!e.ctrlKey && !e.metaKey && !e.altKey && /^[1-5]$/.test(e.key)) key(e.key);
  });
  const CHT = $("#efChat", root), ROWS = $(".rows", CHT), RIN = $(".rin", ROWS), badgeMap = {}, emoMap = /* @__PURE__ */ new Map();
  async function loadBadges() {
    for (const u of ["https://api.ivr.fi/v2/twitch/badges/global", "https://api.ivr.fi/v2/twitch/badges/channel?login=" + CH]) {
      const j = await fj(u);
      if (!Array.isArray(j)) continue;
      for (const b of j) for (const v of b.versions || []) {
        const url = v.image_url_2x || v.image_url_1x;
        if (typeof url === "string" && url.startsWith("https://static-cdn.jtvnw.net/badges/")) badgeMap[b.setID + "/" + v.id] = url;
      }
    }
  }
  async function loadEmotes() {
    const u = await fj("https://api.ivr.fi/v2/twitch/user?login=" + CH), id = u && u[0] && u[0].id;
    const add = (c, k) => {
      if (typeof c === "string" && /^[\w:-]{2,40}$/.test(c)) emoMap.set(c, k);
    };
    const sv = id && await fj("https://7tv.io/v3/users/twitch/" + id);
    try {
      for (const e of sv?.emote_set?.emotes || []) add(e.name, "https://cdn.7tv.app/emote/" + e.id + "/2x.webp");
    } catch {
    }
    const bt = id && await fj("https://api.betterttv.net/3/cached/users/twitch/" + id);
    try {
      for (const e of [...bt?.channelEmotes || [], ...bt?.sharedEmotes || []]) add(e.code, "https://cdn.betterttv.net/emote/" + e.id + "/2x.webp");
    } catch {
    }
    setTimeout(() => {
      if (new URLSearchParams(location.search).get("emglob") === "0") return;
      for (const [n, k] of window.__EMN || []) if (!emoMap.has(n)) add(n, k[1] === ":" ? k[0] === "7" ? "https://cdn.7tv.app/emote/" + k.slice(2) + "/2x.webp" : k[0] === "b" ? "https://cdn.betterttv.net/emote/" + k.slice(2) + "/2x.webp" : "https://cdn.frankerfacez.com/emote/" + k.slice(2) + "/2" : "https://static-cdn.jtvnw.net/emoticons/v2/" + k + "/default/dark/2.0");
    }, 8e3);
  }
  let infoMonths = "";
  function badgeHtml(str) {
    const have = {};
    for (const p of String(str || "").split(",")) {
      const [k, v] = p.split("/");
      if (k) have[k] = v;
    }
    let out = "", n = 0;
    for (const k of [...new Set(BORD.concat(Object.keys(have)))]) {
      if (!(k in have) || n >= 3) continue;
      let u = badgeMap[k + "/" + have[k]] || badgeMap[k + "/1"] || GB[k] && "https://static-cdn.jtvnw.net/badges/v1/" + GB[k] + "/2";
      if (!u && !SVGB[k]) continue;
      out += u ? `<img class="bd" data-k="${esc(k)}" src="${esc(u)}" alt="" title="${esc(k + (k === "subscriber" && infoMonths ? ", " + infoMonths + " міс." : ""))}">` : `<span class="bd">${SVGB[k]}</span>`;
      n++;
    }
    return out;
  }
  ROWS.addEventListener("error", (e) => {
    const t = e.target;
    if (t.tagName !== "IMG") return;
    if (t.classList.contains("bd") && SVGB[t.dataset.k]) {
      const s = el("span", "bd", SVGB[t.dataset.k]);
      t.replaceWith(s);
    } else if (t.classList.contains("em")) {
      t.replaceWith(document.createTextNode(t.alt || ""));
    }
  }, true);
  const CQ = { q: [], last: -1e9, off: 0, raf: 0, tm: 0, dropped: 0, lt: 0 }, CQ_MS = 300, CQ_MAX = 12, CQ_TAU = 0.095, RMOT = !!(window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches);
  window.__efirQ = CQ;
  function cqTrim() {
    const vh = ROWS.clientHeight;
    if (!vh) {
      while (RIN.children.length > 8) RIN.firstElementChild.remove();
      return;
    }
    const H = RIN.offsetHeight;
    let k = RIN.firstElementChild;
    while (k && RIN.children.length > 2 && vh - H + CQ.off + k.offsetTop + k.offsetHeight <= 0) {
      const nx = k.nextElementSibling;
      k.remove();
      k = nx;
    }
    while (RIN.children.length > 60) RIN.firstElementChild.remove();
  }
  function cqTick(now) {
    CQ.raf = 0;
    const dt = Math.min(0.1, (now - (CQ.lt || now)) / 1e3);
    CQ.lt = now;
    if (CQ.off > 0) {
      CQ.off *= Math.exp(-dt / CQ_TAU);
      if (CQ.off < 0.3) CQ.off = 0;
      RIN.style.transform = CQ.off ? "translate3d(0," + CQ.off.toFixed(2) + "px,0)" : "";
    }
    if (CQ.off > 0) CQ.raf = requestAnimationFrame(cqTick);
    else CQ.lt = 0;
  }
  function cqFlush() {
    CQ.tm = 0;
    if (!CQ.q.length) return;
    const now = performance.now();
    CQ.last = now;
    const batch = CQ.q;
    CQ.q = [];
    const vh = ROWS.clientHeight, still = RMOT || document.hidden || !vh;
    const h0 = RIN.offsetHeight;
    for (const ro of batch) RIN.appendChild(ro);
    if (still) {
      CQ.off = 0;
      RIN.style.transform = "";
    } else {
      const h1 = RIN.offsetHeight;
      CQ.off += Math.max(0, h1 - h0);
      RIN.style.transform = "translate3d(0," + CQ.off.toFixed(2) + "px,0)";
      if (!CQ.raf) {
        CQ.lt = 0;
        CQ.raf = requestAnimationFrame(cqTick);
      }
    }
    requestAnimationFrame(() => requestAnimationFrame(() => {
      for (const ro of batch) ro.classList.add("in");
    }));
    cqTrim();
  }
  function cqAdd(ro) {
    if (html.classList.contains("efir-c3") && !window.__c3push || !ROWS.clientHeight || document.hidden) {
      CQ.q.push(ro);
      cqFlush();
      return;
    }
    CQ.q.push(ro);
    while (CQ.q.length > CQ_MAX) {
      CQ.q.shift();
      CQ.dropped++;
    }
    if (!CQ.tm) {
      const w = Math.max(0, CQ_MS - (performance.now() - CQ.last));
      CQ.tm = setTimeout(cqFlush, w);
    }
  }
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden && CQ.q.length) {
      clearTimeout(CQ.tm);
      cqFlush();
    }
  });
  function addChat(login, text, tags) {
    window.__efirN = (window.__efirN || 0) + 1;
    tags = tags || {};
    infoMonths = (String(tags["badge-info"] || "").match(/subscriber\/(\d+)/) || [])[1] || "";
    const name = tags["display-name"] || login, color = /^#[0-9a-f]{6}$/i.test(tags.color || "") ? tags.color : PAL[[...login].reduce((a, c) => a + c.charCodeAt(0), 0) % PAL.length];
    let act = false;
    if (/^\u0001ACTION /.test(text)) {
      act = true;
      text = text.slice(8).replace(/\u0001$/, "");
    }
    const chars = Array.from(text).slice(0, 220), marks = [];
    if (tags.emotes) for (const part of String(tags.emotes).split("/")) {
      const [id, rs] = part.split(":");
      for (const r of (rs || "").split(",")) {
        const [a, b] = r.split("-").map(Number);
        if (b >= a && /^\w{1,64}$/.test(id)) marks.push({ a, b, id });
      }
    }
    marks.sort((x, y) => x.a - y.a);
    let h = "", buf = "", i = 0, mi = 0;
    const flush = () => {
      if (!buf) return;
      h += buf.split(/(\s+)/).map((w) => emoMap.has(w) ? `<img class="em" alt="${esc(w)}" src="${esc(emoMap.get(w))}">` : esc(w)).join("");
      buf = "";
    };
    while (i < chars.length) {
      if (mi < marks.length && i === marks[mi].a) {
        flush();
        const m = marks[mi];
        h += `<img class="em" alt="${esc(chars.slice(m.a, m.b + 1).join(""))}" src="https://static-cdn.jtvnw.net/emoticons/v2/${m.id}/default/dark/2.0">`;
        i = m.b + 1;
        mi++;
      } else buf += chars[i++];
    }
    flush();
    const ro = el("div", "ro"), ri = el("div", "ri"), row = el("div", "row" + (act ? " act" : ""), `${badgeHtml(tags.badges)}<span class="nk" style="color:${lighten(color)}">${esc(name)}</span><span class="t2">: </span><span class="tx">${h}</span>`);
    ri.appendChild(row);
    ro.appendChild(ri);
    ro.dataset.id = tags.id || "";
    ro.dataset.login = String(login).toLowerCase();
    CHT.classList.add("has");
    try {
      window.__c3push && window.__c3push(ro, window.__ircT0);
    } catch (e) {
    }
    (window.__efirB = window.__efirB || []).length < 300 && window.__efirB.push({ b: tags.badges || "", n: row.querySelectorAll(".bd").length });
    cqAdd(ro);
  }
  const seen = /* @__PURE__ */ new Set();
  window.__chatHooks = window.__chatHooks || [];
  window.__chatHooks.push((login, text, tags) => {
    tags = tags || {};
    if (tags._test && !tags.id && String(text).charCodeAt(0) === 33) return;
    if (tags.id) {
      if (seen.has(tags.id)) return;
      seen.add(tags.id);
      if (seen.size > 400) seen.clear();
    }
    addChat(login, text, tags);
    if (+tags.bits > 0) toast("bits", "◆", (tags["display-name"] || login) + ": " + tags.bits + " бітсів", "Дякуємо!");
  });
  window.__chatHooks[window.__chatHooks.length - 1].__show = true;
  {
    const EMU = (k) => k[1] === ":" && k[0] === "7" ? "https://cdn.7tv.app/emote/" + k.slice(2) + "/2x.webp" : k[1] === ":" && k[0] === "b" ? "https://cdn.betterttv.net/emote/" + k.slice(2) + "/2x.webp" : k[1] === ":" && k[0] === "f" ? "https://cdn.frankerfacez.com/emote/" + k.slice(2) + "/2" : "https://static-cdn.jtvnw.net/emoticons/v2/" + k + "/default/dark/2.0";
    const fromApp = (m) => {
      if (m.id) {
        if (seen.has(m.id)) return;
        seen.add(m.id);
      }
      const bd = (m.badges || []).map((u) => `<img class="bd" data-k="x" src="${esc(u)}" alt="">`).join("") || (m.mod ? `<span class="bd">${SVGB.moderator}</span>` : "");
      const tx = (m.toks || []).map((t) => t.e ? `<img class="em" alt="${esc(t.n || "")}" src="${esc(EMU(String(t.e)))}">` : esc(t.t || "")).join("");
      const ro = el("div", "ro in"), ri = el("div", "ri"), row = el("div", "row" + (m.act ? " act" : ""), `${bd}<span class="nk" style="color:${lighten(m.color)}">${esc(m.name || m.login)}</span><span class="t2">: </span><span class="tx">${tx}</span>`);
      ri.appendChild(row);
      ro.appendChild(ri);
      ro.dataset.id = m.id || "";
      ro.dataset.login = m.login || "";
      RIN.appendChild(ro);
    };
    try {
      for (const m of (window.__chat && window.__chat.msgs || []).slice(-8)) fromApp(m);
    } catch (e) {
      console.warn("efir hist", e);
    }
  }
  {
    CHT.classList.add("has");
    const st2 = el("div", "row t2", "");
    st2.id = "efChatSt";
    st2.style.cssText = "opacity:.8;font-size:20px;line-height:28px";
    CHT.appendChild(st2);
    const upd = () => {
      const n = RIN.children.length + CQ.q.length;
      st2.style.display = n ? "none" : "";
      if (!n) st2.textContent = TEST ? "демо-чат зараз почнеться…" : window.__chat && window.__chat.open ? "поки тихо" : "підключення до чату…";
    };
    setInterval(upd, 1500);
    upd();
  }
  function parseTags(s) {
    const o = {};
    for (const kv of s.split(";")) {
      const i = kv.indexOf("=");
      if (i > 0) o[kv.slice(0, i)] = kv.slice(i + 1).replace(/\\s/g, " ").replace(/\\:/g, ";").replace(/\\\\/g, "\\");
    }
    return o;
  }
  function onLine(line, ws2) {
    if (line.startsWith("PING")) {
      try {
        ws2.send("PONG :tmi.twitch.tv");
      } catch {
      }
      return;
    }
    let tags = {}, rest = line;
    if (rest[0] === "@") {
      const i = rest.indexOf(" ");
      tags = parseTags(rest.slice(1, i));
      rest = rest.slice(i + 1);
    }
    let m = rest.match(/^:([^!\s]+)!\S+ PRIVMSG #\S+ :(.*)$/);
    if (m) return;
    m = rest.match(/^:\S+ (CLEARMSG|CLEARCHAT) #\S+(?: :(.*))?$/);
    if (m) {
      const kill = (o) => {
        o.classList.add("out");
      };
      CQ.q = CQ.q.filter((o) => !(m[1] === "CLEARCHAT" ? !m[2] || o.dataset.login === String(m[2]).toLowerCase() : tags["target-msg-id"] && o.dataset.id === tags["target-msg-id"]));
      for (const o of [...RIN.children]) {
        if (m[1] === "CLEARCHAT" ? !m[2] || o.dataset.login === String(m[2]).toLowerCase() : tags["target-msg-id"] && o.dataset.id === tags["target-msg-id"]) kill(o);
      }
      return;
    }
    m = rest.match(/^:\S+ USERNOTICE #\S+/);
    if (!m) return;
    const id = tags["msg-id"], who = tags["display-name"] || tags.login || "Хтось";
    if (id === "sub" || id === "resub") subs(1, who + (id === "resub" ? " продовжив підписку" : " підписався"), id === "resub" && tags["msg-param-cumulative-months"] ? tags["msg-param-cumulative-months"] + " міс. поспіль" : "Дякуємо!");
    else if (id === "subgift") subs(1, who + " подарував саб", "для " + (tags["msg-param-recipient-display-name"] || "глядача"));
    else if (id === "submysterygift") {
      const n = +tags["msg-param-mass-gift-count"] || 1;
      subs(n, who + " подарував " + n + " сабів", "Спільноті стало веселіше");
    } else if (id === "bitsbadgetier") toast("bits", "◆", who + " отримав новий значок бітсів", "Рівень " + (tags["msg-param-threshold"] || ""));
    else if (id === "raid") raid(tags["msg-param-displayName"] || who, tags["msg-param-viewerCount"] || "?");
  }
  let ws, retry = 0;
  function connect() {
    try {
      ws = new WebSocket("wss://irc-ws.chat.twitch.tv:443");
    } catch {
      setTimeout(connect, 8e3);
      return;
    }
    const w = ws;
    let at = Date.now();
    const wd = setInterval(() => {
      if (Date.now() - at > 42e4) {
        at = Date.now();
        try {
          w.close();
        } catch {
        }
      }
    }, 3e4);
    w.onopen = () => {
      retry = 0;
      w.send("CAP REQ :twitch.tv/tags twitch.tv/commands");
      w.send("PASS SCHMOOPIIE");
      w.send("NICK justinfan" + (1e4 + (Math.random() * 89999 | 0)));
      w.send("JOIN #" + CH);
    };
    w.onmessage = (e) => {
      at = Date.now();
      for (const l of String(e.data).split("\r\n")) if (l) {
        try {
          onLine(l, w);
        } catch (er) {
          console.warn("efir irc", er);
        }
      }
    };
    w.onclose = () => {
      clearInterval(wd);
      setTimeout(connect, Math.min(3e4, 1500 * ++retry));
    };
    w.onerror = () => {
      try {
        w.close();
      } catch {
      }
    };
  }
  loadBadges();
  loadEmotes();
  if (!TEST) connect();
  if (TEST) {
    const MS = [
      ["mari_kot", "Привіт зі Львова! Kappa", "#FF69B4", "subscriber/12,moderator/1"],
      ["dmytro88", "А ананас буде?????", "#1E90FF", "subscriber/3"],
      ["lonely_quark", "Круто виглядає, Філіпе <3", "#9ACD32", "vip/1,subscriber/6"],
      ["oksana_ua", "Kappa це справді твоя кімната?", "#FF4500", "broadcaster/1"],
      ["anniebaw", "Філе, привіт! LUL", "#00FF7F", "subscriber/1"],
      ["crystal3508", "Підтримайте мене завтра на контрольній", "#DAA520", "premium/1"],
      ["eerkaze", "Банка вже майже повна, ще трошки", "#8A2BE2", "subscriber/24,moderator/1"],
      ["tima2063", "дуже гарний обліт камери", "#5F9EA0", ""]
    ];
    const EID = { Kappa: 25, LUL: 425618, "<3": 9 };
    const mkE = (t) => {
      const o = [];
      let i = 0;
      for (const w of t.split(" ")) {
        if (EID[w]) o.push(EID[w] + ":" + i + "-" + (i + Array.from(w).length - 1));
        i += Array.from(w).length + 1;
      }
      return o.join("/");
    };
    let mi = 0;
    const feed = () => {
      const m = MS[mi++ % MS.length];
      const tg = { "display-name": m[0], color: m[2], badges: m[3], emotes: mkE(m[1]) };
      addChat(m[0], m[1], tg);
      try {
        window.__addMsg && window.__addMsg(m[0], m[1], tg);
      } catch {
      }
    };
    for (let k = 0; k < 6; k++) setTimeout(feed, 300 + k * 350);
    setInterval(feed, 2600);
  }
  let last = performance.now();
  (function loop(now) {
    const dt = Math.min(0.25, (now - last) / 1e3);
    last = now;
    if (T.active) {
      T.left -= dt;
      if (T.left <= 0) endTrain();
      else {
        const tm = $(".tm", TR), sec = Math.ceil(T.left), s = String(Math.floor(sec / 60)).padStart(2, "0") + ":" + String(sec % 60).padStart(2, "0");
        if (tm.textContent !== s) tm.textContent = s;
      }
    }
    requestAnimationFrame(loop);
  })(last);
  window.__efirJar = () => loadBrand(false);
  await loadBrand(true);
  shown.jar = st.jar.cur;
  shown.subs = st.subs.cur;
  renderJar();
  renderSubs();
  renderTop();
  renderTrain();
  if (!TEST) setInterval(() => loadBrand(false), 3e4);
  window.__efirLine = (l) => onLine(l, { send() {
  } });
  {
    let on = qs.get("chat3d") !== "0";
    if (on) {
      html.classList.add("efir-c3");
      import("./chat3d.js?v=2312_k32f").then((m) => m.initChat3d({ scene: ctx.scene, THREE: ctx.THREE, camera, renderer, qs, CH })).catch((e) => {
        console.warn("chat3d", e);
        html.classList.remove("efir-c3");
      });
    }
  }
  window.__efir = { toastIdle: () => !tbusy && !tq.length, test: TEST, key, pokaz, pokazEnd, donate, subs, raid, startTrain, trainFeed, endTrain, toast, fireworks, addChat, st, T, fps: () => window.__fps };
}
export {
  initEfir
};
