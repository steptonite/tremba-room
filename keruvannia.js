const norm = (s) => String(s || "").toLowerCase().replace(/[ʼ’`´']/g, "'").replace(/\s+/g, " ").trim();
const LSS = "kr_state", LSL = "kr_lay";
const TG = [
  { id: "chat", sel: "#efChat", n: "Чат", view: "e", def: [0.012, 0.5, 0.33, 0.47] },
  { id: "jar", sel: "#efJar", n: "Банка", view: "e", def: [0.51, 0.34, 0.23, 0.14] },
  { id: "train", sel: "#efTrain", n: "Мані трейн", view: "e", def: [0.83, 0.34, 0.16, 0.14] },
  { id: "subs", sel: "#efSubs", n: "Лічильник підписників", view: "e", def: [0.16, 0.51, 0.33, 0.055] },
  { id: "top", sel: "#efTop", n: "Багатій", view: "e", def: [0.16, 0.575, 0.33, 0.035] },
  { id: "toast", sel: "#efToast", n: "Плашка подій", view: "e", def: [0.53, 0.025, 0.45, 0.085] },
  { id: "camone", sel: "#efir .t-tl", n: "Вебка 1", view: "e", def: [0.01, 0.017, 0.48, 0.48] },
  { id: "camtwo", sel: "#efir .t-br", n: "Вебка 2", view: "e", def: [0.506, 0.5, 0.48, 0.48] },
  { id: "notes", sel: "#hud .nt", up: ".pos", n: "Сповіщення", view: "r", def: [0.74, 0.06, 0.22, 0.1] },
  { id: "keys", sel: "#hud .tog", up: ".pos", n: "Підказки команд", view: "r", def: [0.03, 0.62, 0.2, 0.3] },
  { id: "tag", sel: "#ctag", n: "Підпис камери", view: "r", def: [0.026, 0.91, 0.24, 0.05] },
  { id: "hint", sel: "#hint", n: "Підказка керування", view: "r", def: [0.3, 0.83, 0.4, 0.04], tx: -0.5 },
  { id: "memo", sel: "#memo", n: "Фраза «пам'ятаю»", view: "r", def: [0.2, 0.32, 0.6, 0.14], tx: -0.5, ty: -0.5 },
  { id: "bar", sel: "#bar", n: "Панель", view: "re", def: [0.35, 0.9, 0.3, 0.06], tx: -0.5 }
];
const COL = { червона: "#ff3b3b", красная: "#ff3b3b", зелена: "#37d67a", зеленая: "#37d67a", синя: "#3d8bff", синяя: "#3d8bff", жовта: "#ffd23b", желтая: "#ffd23b", рожева: "#ff6bb5", розовая: "#ff6bb5", фіолетова: "#a46bff", біла: "#ffffff", белая: "#ffffff", помаранчева: "#ff8a2b", тепла: "", теплая: "", звичайна: "" };
for (const [k, v] of Object.entries({ червоний: "#ff3b3b", красный: "#ff3b3b", зелений: "#37d67a", зеленый: "#37d67a", синій: "#3d8bff", синий: "#3d8bff", голубий: "#6fc3ff", блакитний: "#6fc3ff", блакитна: "#6fc3ff", голубой: "#6fc3ff", голубая: "#6fc3ff", жовтий: "#ffd23b", желтый: "#ffd23b", рожевий: "#ff6bb5", розовый: "#ff6bb5", фіолетовий: "#a46bff", фиолетовый: "#a46bff", фиолетовая: "#a46bff", білий: "#ffffff", белый: "#ffffff", помаранчевий: "#ff8a2b", оранжевый: "#ff8a2b", оранжевая: "#ff8a2b", теплий: "", теплый: "", звичайний: "" })) COL[k] = v;
const HEXRE = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i;
const hex6 = (h) => {
  h = h.replace("#", "");
  if (h.length === 3) h = h.split("").map((c) => c + c).join("");
  return "#" + h.toLowerCase();
};
const DEF = () => ({ chat: 100, bg: { m: "", hex: "" }, svit: 0, light: "day", viknoOpen: 1, girOn: 1, girCol: "", lamp: 0, forever: 0, canvas: "auto" });
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
function krAnchor(x, y, w, h, W, H) {
  const th = (c, L) => c < L / 3 ? 0 : c > L * 2 / 3 ? 2 : 1;
  const ax = th(x + w / 2, W), ay = th(y + h / 2, H);
  const off = (a, p, s, L) => Math.round((a === 0 ? p : a === 2 ? L - p - s : p + s / 2 - L / 2) * 10) / 10;
  return [ax * 3 + ay, off(ax, x, w, W), off(ay, y, h, H)];
}
function krPlace(v, n, W, H) {
  const s = v[2] / 100, k = Math.max(0.05, Math.min(s, (W - 8) / Math.max(1, n.w), (H - 8) / Math.max(1, n.h))), w = n.w * k, h = n.h * k;
  let x, y;
  if (v.length > 6) {
    const ax = v[4] / 3 | 0, ay = v[4] % 3, at = (a, o, sz, L) => a === 0 ? o : a === 2 ? L - o - sz : L / 2 + o - sz / 2;
    x = at(ax, v[5], w, W);
    y = at(ay, v[6], h, H);
  } else {
    x = n.x + n.w / 2 + v[0] * W / 1e3 - w / 2;
    y = n.y + n.h / 2 + v[1] * H / 1e3 - h / 2;
  }
  return { x: Math.max(0, Math.min(W - w, x)), y: Math.max(0, Math.min(H - h, y)), w, h, k };
}
function krFree(b, placed, W, H) {
  const hit = (p, q) => p.x < q.x + q.w - 0.5 && q.x < p.x + p.w - 0.5 && p.y < q.y + q.h - 0.5 && q.y < p.y + p.h - 0.5;
  if (!placed.some((q) => hit(b, q))) return b;
  let best = null, bd = Infinity;
  const xs = [b.x], ys = [b.y];
  for (const q of placed) {
    xs.push(q.x + q.w + 4, q.x - b.w - 4);
    ys.push(q.y + q.h + 4, q.y - b.h - 4);
  }
  for (const x of xs) for (const y of ys) {
    if (x < 0 || y < 0 || x + b.w > W || y + b.h > H) continue;
    const c = { x, y, w: b.w, h: b.h, k: b.k }, d = (x - b.x) ** 2 + (y - b.y) ** 2;
    if (d < bd && !placed.some((q) => hit(c, q))) {
      bd = d;
      best = c;
    }
  }
  return best || b;
}
function krParse(c) {
  const o = {};
  for (const p of String(c || "").split("~")) {
    const a = p.split(".");
    if (a.length < 5 || !/^[a-z0-9]+$/.test(a[0])) continue;
    const n = a.slice(1).map(Number);
    if (n.slice(0, 4).some((x) => !Number.isInteger(x))) continue;
    const cl = (x, lo, hi) => Math.max(lo, Math.min(hi, x)), v = [cl(n[0], -3e3, 3e3), cl(n[1], -3e3, 3e3), cl(n[2], 30, 400), n[3] ? 1 : 0];
    if (n.length >= 9 && n.slice(4, 9).every(Number.isFinite)) v.push(cl(Math.round(n[4]), 0, 8), cl(Math.round(n[5]), -2e4, 2e4), cl(Math.round(n[6]), -2e4, 2e4), Math.round(n[7]), Math.round(n[8]));
    o[a[0]] = v;
  }
  return o;
}
function krCode(L) {
  return Object.entries(L).filter(([, v]) => v.length > 4 || v[0] || v[1] || v[2] !== 100 || v[3]).map(([k, v]) => k + "." + v.map((x) => Math.round(x)).join(".")).join("~");
}
function initKeruvannia(ctx) {
  if (window.__kr) return;
  const qs = ctx.qs, OBS = qs.get("obs") === "1", html = document.documentElement;
  const EFIR = () => document.getElementById("efir");
  const dims = () => {
    const r = EFIR();
    if (r) {
      const b = r.getBoundingClientRect();
      return { w: 1920, h: 1080, s: b.width / 1920 || 1, ox: b.left, oy: b.top, cont: r, ef: true };
    }
    return { w: innerWidth, h: innerHeight, s: 1, ox: 0, oy: 0, cont: document.body, ef: false };
  };
  let st = DEF();
  try {
    st = Object.assign(DEF(), JSON.parse(localStorage.getItem(LSS) || "{}"));
    st.bg = Object.assign({ m: "", hex: "" }, st.bg);
  } catch {
  }
  const saveSt = () => {
    try {
      localStorage.setItem(LSS, JSON.stringify(st));
    } catch {
    }
  };
  {
    const GQ = qs.get("girlianda");
    if (GQ === "0" || GQ === "1") st.girOn = +GQ;
  }
  let L = {};
  const parse = krParse, code = () => krCode(L);
  const saveL = () => {
    try {
      localStorage.setItem(LSL, code());
    } catch {
    }
  };
  const qlay = qs.get("lay");
  L = parse(qlay != null ? qlay : (() => {
    try {
      return localStorage.getItem(LSL);
    } catch {
      return "";
    }
  })());
  const elOf = (t) => {
    const e = document.querySelector(t.sel);
    return e && t.up ? e.closest(t.up) : e;
  };
  const c3 = () => !!(html.classList && html.classList.contains("efir-c3") && window.__c3rect);
  const inView = (t) => t.view.indexOf(EFIR() ? "e" : "r") >= 0;
  const natural = (t, el, d) => {
    if (t.id === "chat" && c3()) {
      const r = window.__c3rect;
      return r.w > 0 ? { x: r.x * d.w, y: r.y * d.h, w: r.w * d.w, h: r.h * d.h, c3: true } : null;
    }
    if (!el || !el.offsetWidth || !el.offsetHeight) return null;
    let x = 0, y = 0;
    for (let e = el; e && e !== d.cont; e = e.offsetParent) {
      x += e.offsetLeft;
      y += e.offsetTop;
    }
    return { x: x + (t.tx || 0) * el.offsetWidth, y: y + (t.ty || 0) * el.offsetHeight, w: el.offsetWidth, h: el.offsetHeight };
  };
  const dimsOf = (t) => {
    const d = dims();
    if (!d.ef || !d.cont.contains) return d;
    const el = elOf(t);
    return el && !d.cont.contains(el) ? { w: innerWidth, h: innerHeight, s: 1, ox: 0, oy: 0, cont: d.cont, ef: false, out: true } : d;
  };
  const OLDCSS = typeof CSS !== "undefined" && !!CSS.supports && !CSS.supports("translate", "1px");
  const paint = (el, tx, ty, k) => {
    if (OLDCSS) {
      const mine = el.__krGot !== void 0 && el.style.transform === el.__krGot;
      if (k == null) {
        if (mine) el.style.transform = el.__krPrev;
        el.__krGot = el.__krWant = void 0;
        return;
      }
      if (!mine) {
        el.__krPrev = el.style.transform || "";
        const b = getComputedStyle(el).transform;
        el.__krBase = b && b !== "none" ? " " + b : "";
      }
      const want = "translate(" + tx.toFixed(1) + "px," + ty.toFixed(1) + "px) scale(" + k.toFixed(4) + ")" + el.__krBase;
      if (!mine || el.__krWant !== want) {
        el.style.transform = el.__krWant = want;
        el.__krGot = el.style.transform;
      }
      return;
    }
    if (k == null) {
      if (el.__krT !== void 0) {
        el.style.translate = "";
        el.style.scale = "";
        el.__krT = void 0;
      }
      return;
    }
    const tr = tx.toFixed(1) + "px " + ty.toFixed(1) + "px", sc = k.toFixed(4);
    if (el.__krT !== tr + sc || el.style.translate === "") {
      el.style.translate = tr;
      el.style.scale = sc;
      el.__krT = tr + sc;
    }
  };
  let holes = "";
  const moveHoles = (d) => {
    if (!html.classList || !html.classList.contains("efir-obs") || !(L.camone || L.camtwo || holes)) return;
    const tr = document.querySelector("#efTR");
    if (!tr) return;
    let p = "M0 0H1920V1080H0Z";
    for (const id of ["camone", "camtwo"]) {
      const t = TG.find((q) => q.id === id), el = elOf(t), n = natural(t, el, d);
      if (!n || L[id] && L[id][3]) continue;
      const b = L[id] ? krPlace(L[id], n, d.w, d.h) : n;
      p += "M" + [b.x, b.y].map(Math.round).join(" ") + "h" + Math.round(b.w) + "v" + Math.round(b.h) + "h" + -Math.round(b.w) + "Z";
    }
    if (p === holes) return;
    holes = p;
    const u = 'url("data:image/svg+xml;utf8,' + encodeURIComponent("<svg xmlns='http://www.w3.org/2000/svg' width='1920' height='1080'><path fill-rule='evenodd' d='" + p + "'/></svg>") + '")';
    tr.style.webkitMaskImage = u;
    tr.style.maskImage = u;
  };
  const applyOne = (t, placed) => {
    const el = elOf(t), v = L[t.id], is3 = t.id === "chat" && c3();
    if (t.id === "chat" && !(v && is3)) window.__chatBox = null;
    if (!v) {
      if (el) {
        paint(el, 0, 0, null);
        el.classList.remove("kr-hide");
      }
      return el;
    }
    if (el) el.classList.toggle("kr-hide", !!v[3]);
    const d = dimsOf(t), n = natural(t, el, d);
    if (!n) {
      if (is3) window.__chatBox = null;
      return el;
    }
    let b = krPlace(v, n, d.w, d.h);
    if (placed && !d.out) {
      if (v.length > 6 && (d.w < v[7] - 1 || d.h < v[8] - 1)) b = krFree(b, placed, d.w, d.h);
      if (!v[3]) placed.push(b);
    }
    if (n.c3) {
      window.__chatBox = { x: (b.x + b.w / 2) / d.w, y: (b.y + b.h / 2) / d.h, k: b.k, hide: !!v[3] && !html.classList.contains("kr-edit") };
      return el;
    }
    const tx0 = (t.tx || 0) * n.w, ty0 = (t.ty || 0) * n.h, ox = n.x - tx0 + n.w / 2, oy = n.y - ty0 + n.h / 2;
    paint(el, b.x + b.w / 2 - ox - b.k * tx0, b.y + b.h / 2 - oy - b.k * ty0, b.k);
    return el;
  };
  const applyAll = () => {
    const placed = [];
    for (const t of TG) if (inView(t)) applyOne(t, placed);
    moveHoles(dims());
  };
  const css = document.createElement("style");
  css.textContent = `.kr-hide{visibility:hidden!important;opacity:0!important;pointer-events:none!important}
html.kr-edit .kr-hide{visibility:visible!important;opacity:.22!important}
html.kr-edit #efir .ew.off{opacity:.55!important;transform:none!important}
html.kr-edit #efToast{opacity:.7!important;transform:none!important}
html.kr-edit.efir #efir .krf,html.kr-edit.efir #efir .krf *,html.kr-edit.efir #efir #krBar,html.kr-edit.efir #efir #krBar *{pointer-events:auto!important}
html.kr-edit #pgStrip{pointer-events:none!important}
/* клік повз рамку не має діставатись кімнаті: інакше вона захоплює мишу (pointer lock) і «Готово» не натиснути */
html.kr-edit #stage,html.kr-edit #stage *{pointer-events:none!important}
html.kr-edit:not(.obs) #bar{opacity:1!important;transform:translate(-50%,0)!important}html.kr-edit:not(.obs) #bar.kr-hide{opacity:.22!important}
/* в ефірі #bar лежить над полотном з рамками: у режимі редагування миша проходить крізь нього до рамки */
html.kr-edit:not(.obs) #bar,html.kr-edit:not(.obs) #bar *{pointer-events:none!important}
.krf.ghost{background:rgba(20,13,9,.55)}.krf.ghost .kl::after{content:" (зараз не видно)";font-weight:500}
.krf{position:absolute;z-index:9998;box-sizing:border-box;border:2px dashed rgba(255,190,110,.95);border-radius:14px;background:rgba(255,160,60,.07);cursor:move;touch-action:none;font-family:var(--ui-font,Fixel,system-ui,sans-serif)}
html:not(.efir) .krf{position:fixed}
.krf .kl{position:absolute;left:8px;top:-13px;font:700 12px var(--ui-font,system-ui);color:#2a1604;background:#ffbf6b;padding:2px 9px;border-radius:999px;white-space:nowrap;pointer-events:none}
.krf .kx{touch-action:none;position:absolute;right:6px;top:-13px;min-height:26px;font:700 12px var(--ui-font,system-ui);color:#fff;background:rgba(20,13,9,.92);border:1px solid rgba(255,255,255,.4);padding:2px 9px;border-radius:999px;cursor:pointer}
.krf .kz{touch-action:none;position:absolute;right:-14px;bottom:-14px;width:44px;height:44px;box-sizing:border-box;border-radius:14px;background:#ffbf6b;background-clip:content-box;padding:11px;border:0;cursor:nwse-resize}
#krBar{position:fixed;left:50%;top:14px;transform:translateX(-50%);z-index:9999;max-width:calc(100% - 16px);width:max-content;box-sizing:border-box;flex-wrap:wrap;justify-content:center;display:flex;gap:8px;align-items:center;padding:6px 8px;border-radius:999px;background:var(--ui-glass-dk,rgba(20,13,9,.9));backdrop-filter:var(--ui-blur,blur(20px));box-shadow:var(--ui-edge,inset 0 0 0 1px rgba(255,255,255,.25)),var(--ui-drop,0 8px 24px rgba(0,0,0,.4));font:600 14px var(--ui-font,system-ui);color:#fff}
#efir #krBar{position:absolute}
#krBar button{font:700 14px var(--ui-font,system-ui);color:#fff;background:rgba(255,255,255,.10);border:0;border-radius:999px;padding:8px 16px;cursor:pointer}
#krBar button.go{background:#ffbf6b;color:#2a1604}
#krBar input{width:210px;font:500 12px ui-monospace,monospace;color:#ffd9a8;background:rgba(0,0,0,.35);border:0;border-radius:999px;padding:7px 12px}
#krToast{position:fixed;left:50%;bottom:104px;transform:translate(-50%,8px);z-index:9997;opacity:0;pointer-events:none;transition:opacity .25s,transform .25s;padding:10px 20px;border-radius:999px;background:var(--ui-glass-dk,rgba(20,13,9,.9));backdrop-filter:var(--ui-blur,blur(20px));box-shadow:var(--ui-edge,inset 0 0 0 1px rgba(255,255,255,.25)),var(--ui-drop,0 8px 24px rgba(0,0,0,.4));font:600 18px var(--ui-font,system-ui);color:#fff;white-space:nowrap}
#efir #krToast{position:absolute;bottom:60px;font-size:26px}
#krToast.on{opacity:1;transform:translate(-50%,0)}#krToast.no{color:#ffb4a8}`;
  document.head.appendChild(css);
  let tEl = null, tT = 0;
  const toast = (msg, ok = true) => {
    const d = dims();
    if (!tEl || tEl.parentNode !== d.cont) {
      tEl && tEl.remove();
      tEl = document.createElement("div");
      tEl.id = "krToast";
      d.cont.appendChild(tEl);
    }
    tEl.textContent = msg;
    tEl.classList.toggle("no", !ok);
    tEl.classList.add("on");
    clearTimeout(tT);
    tT = setTimeout(() => tEl && tEl.classList.remove("on"), 3200);
  };
  const BGM = { "ніч": "", "темний": "dark", "скло": "glass" };
  const apply = {
    card() {
      const on = st.canvas === "card" || st.canvas === "auto" && !!document.getElementById("efir");
      try {
        window.__setCard && window.__setCard(on);
      } catch {
      }
    },
    chat() {
      const k = st.chat / 100;
      window.__chatPct = k;
      window.__chatSide = st.side ?? -1;
      html.style.setProperty("--krc", String(k));
      try {
        window.__chatScale && window.__chatScale(k);
      } catch {
      }
    },
    bg() {
      try {
        window.__setBg && window.__setBg(st.bg.m, st.bg.hex);
      } catch {
      }
    },
    svit() {
      const L2 = window.__light;
      if (!L2 || !window.__fishkyKr || !window.__fishkyKr.light) return false;
      applied.svit = st.svit;
      L2.set(L2.NAMES[st.svit] || "day", 0);
      return true;
    },
    /* svitlo1: весь стан світла — window.__light */
    gir() {
      const f = window.__fishkyKr;
      if (!f) return false;
      f.girlianda(!!st.girOn);
      f.color(st.girCol || "");
      f.lamp(!!st.lamp);
      return true;
    },
    forever() {
      const n = window.__ny;
      if (!n || typeof n.forever !== "function") return false;
      n.forever(!!st.forever);
      return true;
    }
  };
  const applied = { svit: 0, gir: 0, forever: 0, vik: 1 };
  addEventListener("viknochange", (e) => {
    const o = e.detail.open ? 1 : 0;
    if (st.viknoOpen !== o) {
      st.viknoOpen = o;
      applied.vik = o;
      saveSt();
    }
  });
  addEventListener("lightchange", (e) => {
    if (e.detail.after) return;
    const i = e.detail.idx;
    if (st.svit !== i || st.light !== e.detail.state) {
      st.svit = i;
      st.light = e.detail.state;
      applied.svit = i;
      saveSt();
    }
  });
  const applyLate = () => {
    if (st.viknoOpen !== applied.vik && window.__vikno20) {
      window.__vikno20.set(!!st.viknoOpen, 0);
      applied.vik = st.viknoOpen;
    }
    if (!applied.gir && apply.gir()) applied.gir = 1;
    if (st.svit !== applied.svit) apply.svit();
    if ((st.forever || applied.forever) && apply.forever()) applied.forever = st.forever ? 1 : 0;
  };
  apply.chat();
  apply.bg();
  applyAll();
  apply.card();
  let tries = 0;
  const lateT = setInterval(() => {
    applyAll();
    apply.card();
    applyLate();
    if (++tries > 90) clearInterval(lateT);
  }, 1e3);
  setInterval(() => {
    for (const k in L) {
      applyAll();
      break;
    }
  }, 500);
  addEventListener("resize", () => {
    applyAll();
    sync();
    setTimeout(() => {
      applyAll();
      sync();
    }, 120);
  });
  window.__layEdit = (on) => edit(on === void 0 ? !editing : on);
  window.__layReset = () => layReset();
  let editing = false, frames = /* @__PURE__ */ new Map(), bar = null, inp = null, tick = 0, showGhost = false;
  const boxOf = (t, d) => {
    const el = elOf(t), n = natural(t, el, d), v = L[t.id];
    const ghost = !n || el && !n.c3 && ((getComputedStyle(el).visibility === "hidden" || getComputedStyle(el).opacity === "0") && !(v && v[3]));
    const m = n || { x: t.def[0] * d.w, y: t.def[1] * d.h, w: t.def[2] * d.w, h: t.def[3] * d.h };
    const b = v ? krPlace(v, m, d.w, d.h) : { x: m.x, y: m.y, w: m.w, h: m.h, k: 1 };
    b.ghost = ghost;
    b.nw = m.w;
    b.nh = m.h;
    return b;
  };
  const put = (t, x, y, s, h, d) => {
    const b0 = boxOf(t, d), k = Math.min(s, (d.w - 8) / b0.nw, (d.h - 8) / b0.nh), w = b0.nw * k, hh = b0.nh * k, px = Math.max(0, Math.min(d.w - w, x)), py = Math.max(0, Math.min(d.h - hh, y)), an = krAnchor(px, py, w, hh, d.w, d.h);
    L[t.id] = [0, 0, Math.round(s * 100), h, an[0], Math.round(an[1]), Math.round(an[2]), Math.round(d.w), Math.round(d.h)];
    applyOne(t);
    sync();
  };
  const frameOf = (t) => {
    let f = frames.get(t.id);
    if (f) return f;
    f = document.createElement("div");
    f.className = "krf";
    f.dataset.k = t.id;
    f.innerHTML = `<span class="kl"></span><span class="kx"></span><span class="kz"></span>`;
    f.firstChild.textContent = t.n;
    const kx = f.children[1], kz = f.children[2];
    frames.set(t.id, f);
    dims().cont.appendChild(f);
    const upd = () => {
      saveL();
      if (inp) inp.value = code();
    };
    const drag = (node, e, mv) => {
      e.preventDefault();
      e.stopPropagation();
      node.setPointerCapture(e.pointerId);
      const x0 = e.clientX, y0 = e.clientY;
      let moved = false;
      const m = (ev) => {
        if (!moved && Math.abs(ev.clientX - x0) + Math.abs(ev.clientY - y0) < 3) return;
        moved = true;
        mv(ev.clientX - x0, ev.clientY - y0);
      };
      const up = () => {
        node.removeEventListener("pointermove", m);
        node.removeEventListener("pointerup", up);
        node.removeEventListener("pointercancel", up);
        if (moved) {
          applyAll();
          upd();
        }
      };
      node.addEventListener("pointermove", m);
      node.addEventListener("pointerup", up);
      node.addEventListener("pointercancel", up);
    };
    f.addEventListener("pointerdown", (e) => {
      if (e.target === kx || e.target === kz) return;
      const d = dimsOf(t), b = boxOf(t, d), h = L[t.id] ? L[t.id][3] : 0, s = L[t.id] ? L[t.id][2] / 100 : 1;
      drag(f, e, (dx, dy) => put(t, b.x + dx / d.s, b.y + dy / d.s, s, h, d));
    });
    kz.addEventListener("pointerdown", (e) => {
      const d = dimsOf(t), b = boxOf(t, d), h = L[t.id] ? L[t.id][3] : 0;
      drag(kz, e, (dx) => {
        const k = clamp(b.k * (b.w + dx / d.s) / b.w, 0.3, 4);
        put(t, b.x, b.y, k, h, d);
      });
    });
    kx.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      e.stopPropagation();
      if (!L[t.id]) {
        const d = dimsOf(t), b = boxOf(t, d);
        put(t, b.x, b.y, 1, 1, d);
      } else {
        L[t.id][3] = L[t.id][3] ? 0 : 1;
        applyOne(t);
      }
      upd();
      sync();
    });
    return f;
  };
  const sync = () => {
    if (!editing) return;
    const d = dims();
    if (bar && bar.parentNode !== d.cont) d.cont.appendChild(bar);
    const ds = TG.map(dimsOf), bx = TG.map((t, i) => inView(t) ? boxOf(t, ds[i]) : null), ng = bx.filter((b) => b && b.ghost).length, many = !EFIR() && ng > 2;
    if (bar) {
      const g = bar.querySelector(".gh");
      g.style.display = many ? "" : "none";
      g.textContent = showGhost ? "Сховати невидиме" : "Показати приховане";
    }
    TG.forEach((t, i) => {
      const f = frameOf(t), b = bx[i];
      if (!b || many && !showGhost && b.ghost) {
        f.style.display = "none";
        return;
      }
      if (f.parentNode !== d.cont) d.cont.appendChild(f);
      const q = ds[i], w = Math.max(b.w, 150, 44 / q.s), h = Math.max(b.h, 44, 44 / q.s), x = clamp(b.x, 0, Math.max(0, q.w - w)), y = clamp(b.y, 0, Math.max(0, q.h - h));
      const z = q.out ? d.s : 1, zx = q.out ? d.ox : 0, zy = q.out ? d.oy : 0;
      f.style.display = "";
      f.classList.toggle("ghost", !!b.ghost);
      f.style.left = (x - zx) / z + "px";
      f.style.top = (y - zy) / z + "px";
      f.style.width = w / z + "px";
      f.style.height = h / z + "px";
      f.style.zIndex = String(9e3 + Math.round(900 * (1 - Math.min(1, w * h / (q.w * q.h)))));
      f.children[1].textContent = L[t.id] && L[t.id][3] ? "показати" : "сховати";
    });
  };
  const layReset = () => {
    L = {};
    applyAll();
    saveL();
    if (inp) inp.value = "";
    sync();
    toast("Розкладку скинуто");
    return true;
  };
  const onEsc = (e) => {
    if (editing && e.key === "Escape") {
      e.preventDefault();
      e.stopImmediatePropagation();
      edit(false);
    }
  };
  addEventListener("keydown", onEsc, true);
  const edit = (on) => {
    if (OBS) return false;
    on = !!on;
    if (on === editing) return editing;
    editing = on;
    html.classList.toggle("kr-edit", on);
    if (on && document.pointerLockElement && document.exitPointerLock) document.exitPointerLock();
    if (on) {
      const d = dims();
      bar = document.createElement("div");
      bar.id = "krBar";
      bar.innerHTML = `<span>Тягни рамки</span><input readonly><button class="gh">Показати приховане</button><button class="rs">Скинути</button><button class="go">Готово</button>`;
      inp = bar.querySelector("input");
      inp.value = code();
      inp.placeholder = "код ?lay= (порожній = за замовчуванням)";
      bar.querySelector(".rs").onclick = layReset;
      showGhost = false;
      bar.querySelector(".gh").onclick = () => {
        showGhost = !showGhost;
        sync();
      };
      bar.querySelector(".go").onclick = () => edit(false);
      d.cont.appendChild(bar);
      applyAll();
      sync();
      clearInterval(tick);
      tick = setInterval(sync, 150);
    } else {
      clearInterval(tick);
      saveL();
      applyAll();
      const c = code();
      for (const f of frames.values()) f.style.display = "none";
      if (bar) {
        bar.remove();
        bar = null;
        inp = null;
      }
      toast(c ? "Розкладку збережено" : "Розкладка за замовчуванням");
    }
    return editing;
  };
  const NEED = (cmd, arg) => ["!чат+", "!чат-", "!чат", "!фон", "!світло", "!свет", "!гірлянда", "!гирлянда", "!скинути", "!полотно", "!відлік", "!команди", "!редагувати", "!готово", "!ніч", "!ночь", "!стулка"].includes(cmd) || cmd === "!вікно" && /^(відчини|відкрий|зачини|закрий|open|close)$/.test(arg) || /* nich 20.12: !ніч і !стулка не проходили фільтр NEED */
  cmd === "!сніг" && /^(назавжди|навсегда|forever|стоп|stop|[0-9]|[1-9][0-9]|100|рівень [0-3]|уровень [0-3]|авто|auto)$/.test(arg) || cmd === "!нейтан" && /^(диван|крісло|кресло|стрибай|прыгай)$/.test(arg);
  const HELP = ["Команди модераторів", "!чат+  !чат-   розмір чату (60-200 %)", "!чат ліво | право | центр   місце скляного чату", "!фон ніч | темний | скло | #колір", "!світло   тепле/темне світло   !вечір   !день", "!гірлянда on | off | колір", "!сніг назавжди | стоп | 0-3 | авто   !сніг 4-100 (скільки в кімнаті)   !полотно картка | чат | авто", "!нейтан диван | крісло | стрибай", "!режим 1-7   !камера місце   !кам ліво | право | вниз", "!ніч   !стулка (вікно)   !сніг вікно | зверху   !відлік on | off", "!редагувати   пересунути плашки   !скинути   усе як було", "!чат звук on | off   звук повідомлень"];
  let helpT = 0;
  const showHelp = () => {
    window.__krCanvas = { lines: HELP, until: performance.now() + 8e3 };
    const kick = () => {
      try {
        window.__chatDirty && window.__chatDirty();
      } catch {
      }
    };
    clearInterval(helpT);
    kick();
    helpT = setInterval(() => {
      kick();
      if (performance.now() > window.__krCanvas.until + 400) {
        clearInterval(helpT);
      }
    }, 250);
  };
  const chatPos = (w) => {
    st.side = w === "ліво" ? -1 : w === "право" ? 1 : 0;
    saveSt();
    window.__chatSide = st.side;
    if (L.chat) {
      delete L.chat;
      window.__chatBox = null;
      applyOne(TG[0]);
      saveL();
    }
    const el = document.querySelector("#efChat");
    if (el && !el.getBoundingClientRect().width) return true;
    if (!el) {
      if (!OBS) toast("Чат: положення діє в режимі ефіру", false);
      return false;
    }
    const d = dims(), r = el.getBoundingClientRect(), vw = r.width / d.s, vl = (r.left - d.ox) / d.s;
    const target = w === "ліво" ? 22 : w === "право" ? 1920 - 22 - vw : (1920 - vw) / 2;
    const v = [Math.round((target - vl) / d.w * 1e3), 0, 100, 0];
    L.chat = v;
    applyOne(TG[0]);
    saveL();
    return true;
  };
  const hook = (login, text, tags, isMod) => {
    try {
      const m = norm(text);
      if (m[0] !== "!") return;
      const sp = m.indexOf(" ");
      let c = sp < 0 ? m : m.slice(0, sp), arg = sp < 0 ? "" : m.slice(sp + 1);
      const mm = /^(!чат)([+-])(.*)$/.exec(c);
      if (mm) {
        c = mm[1] + mm[2];
        if (mm[3]) arg = mm[3] + (arg ? " " + arg : "");
      }
      if (c === "!чат" && (arg === "+" || arg === "-")) {
        c = "!чат" + arg;
        arg = "";
      }
      if (c === "!вечір" || c === "!вечер" || c === "!день") {
        if (isMod) toast(c === "!день" ? "День" : "Вечір");
        return;
      }
      if (!NEED(c, arg)) return;
      if (!isMod) {
        const nw = performance.now();
        if (nw - (hook.lastDeny || -1e9) > 1e4) {
          hook.lastDeny = nw;
          toast("@" + String(login || "?") + ": лише модератор", false);
        }
        return;
      }
      if (c === "!чат+" || c === "!чат-") {
        st.chat = clamp(st.chat + (c === "!чат+" ? 15 : -15), 60, 200);
        saveSt();
        apply.chat();
        toast("Чат " + st.chat + " %");
        return;
      }
      if (c === "!чат" && /^(звук|sound)( |$)/.test(arg)) {
        const w = arg.split(" ")[1] || "", on = /^(on|вкл|увімк|увімкни|1)$/.test(w) ? true : /^(off|викл|вимк|вимкни|0)$/.test(w) ? false : null;
        if (on === null) {
          toast("!чат звук on або off", false);
          return;
        }
        window.__chatSnd(on);
        let site = true;
        try {
          site = localStorage.getItem("sp_snd") === "1";
        } catch {
        }
        toast("Звук повідомлень: " + (on ? site ? "увімкнено" : "увімкнено (а звук сайту вимкнений)" : "вимкнено"));
        return;
      }
      if (c === "!чат") {
        if (/^(ліво|лево|право|центр)$/.test(arg)) {
          const w = arg === "лево" ? "ліво" : arg;
          if (chatPos(w)) toast("Чат: " + w);
        } else toast("!чат ліво, право або центр", false);
        return;
      }
      if (c === "!фон") {
        let a = arg.replace(/\s+/g, "");
        if (a === "") a = "ніч";
        if (a in BGM) {
          st.bg = { m: BGM[a], hex: "" };
          toast("Фон: " + a);
        } else if (HEXRE.test(a)) {
          st.bg = { m: "hex", hex: hex6(a) };
          toast("Фон: " + hex6(a));
        } else {
          toast("Фон: ніч, темний, скло або #колір", false);
          return;
        }
        saveSt();
        apply.bg();
        return;
      }
      if (c === "!світло" || c === "!свет") {
        const L2 = window.__light;
        if (!L2) return;
        const nx = /^(on|вкл|увімк|1)$/.test(arg) ? "evening" : /^(off|викл|вимк|0)$/.test(arg) ? "night" : /^(день|day)$/.test(arg) ? "day" : /^(вечір|вечер|evening)$/.test(arg) ? "evening" : /^(ніч|ночь|night)$/.test(arg) ? "night" : L2.NAMES[(L2.NAMES.indexOf(L2.state) + 1) % 3];
        L2.set(nx);
        toast("Освітлення: " + L2.LABEL[nx]);
        return;
      }
      if (c === "!стулка" || c === "!вікно" && /^(відчини|відкрий|зачини|закрий|open|close)$/.test(arg)) {
        const V = window.__vikno20;
        if (!V) return;
        if (isMod) {
          const o = /^(відчини|відкрий|open)$/.test(arg) ? true : /^(зачини|закрий|close)$/.test(arg) ? false : !V.open;
          V.set(o);
          toast("Стулка вікна: " + (o ? "відчинена" : "зачинена"));
        }
        return;
      }
      if (c === "!ніч" || c === "!ночь") {
        if (isMod && window.__light) {
          window.__light.set("night");
          toast("Освітлення: Ніч");
        }
        return;
      }
      if (c === "!гірлянда" || c === "!гирлянда") {
        if (/^(off|викл|вимк|0)$/.test(arg)) st.girOn = 0;
        else if (!arg || /^(on|вкл|увімк|1)$/.test(arg)) {
          st.girOn = 1;
          if (/^(on|вкл|увімк|1)$/.test(arg)) st.girCol = "";
        } else if (arg in COL) {
          st.girOn = 1;
          st.girCol = COL[arg];
        } else if (HEXRE.test(arg.replace(/\s+/g, ""))) {
          st.girOn = 1;
          st.girCol = hex6(arg.replace(/\s+/g, ""));
        } else {
          toast("Гірлянда: on, off або колір", false);
          return;
        }
        saveSt();
        applied.gir = 0;
        applyLate();
        toast("Гірлянда: " + (!st.girOn ? "вимкнена" : st.girCol ? arg in COL ? arg : st.girCol : "тепла"));
        return;
      }
      if (c === "!лампа") {
        return;
      }
      if (false) {
        st.lamp = /^(off|викл|вимк|0)$/.test(arg) ? 0 : /^(on|вкл|увімк|1)$/.test(arg) ? 1 : st.lamp ? 0 : 1;
        saveSt();
        applied.gir = 0;
        applyLate();
        toast("Лампа: " + (st.lamp ? "світить" : "вимкнена"));
        return;
      }
      if (c === "!сніг" && /^([4-9]|[1-9][0-9]|100)$/.test(arg)) {
        if (st.forever) {
          st.forever = 0;
          saveSt();
          applied.forever = 1;
          apply.forever();
        }
        const N = window.__ny;
        if (N && N.depth) {
          N.depth(+arg);
          toast("Сніг у кімнаті: " + N.depthCm(+arg) + " см");
        }
        return;
      }
      if (c === "!сніг") {
        if (/^(0|стоп|stop)$/.test(arg)) try {
          window.__ny && window.__ny.depth && window.__ny.depth() && window.__ny.depth(0);
        } catch {
        }
        const lv = /^(?:(?:рівень|уровень) )?([0-3])$/.exec(arg);
        if (lv || /^(авто|auto)$/.test(arg)) {
          if (st.forever) {
            st.forever = 0;
            saveSt();
            applied.forever = 1;
            apply.forever();
          }
          const C = window.__chatNy;
          if (C && C.fix) C.fix(lv ? +lv[1] : null);
          toast(lv ? "Сніг: рівень " + lv[1] + " з 3" : "Сніг: від чату");
          return;
        }
      }
      if (c === "!сніг") {
        st.forever = /^(назавжди|навсегда|forever)$/.test(arg) ? 1 : 0;
        saveSt();
        applied.forever = 1;
        apply.forever();
        toast(st.forever ? "Сніг іде назавжди" : "Сніг: стоп");
        return;
      }
      if (c === "!нейтан") {
        const Y = window.__neytan;
        if (!Y || typeof Y.hop !== "function") return;
        const ok = Y.hop(/^(диван)$/.test(arg) ? "divan" : /^(крісло|кресло)$/.test(arg) ? "krislo" : "random");
        toast(ok ? "Нейтан: " + arg : "Нейтан зараз не може стрибнути", !!ok);
        return;
      }
      if (c === "!скинути") {
        st = DEF();
        try {
          localStorage.removeItem(LSS);
          localStorage.removeItem(LSL);
        } catch {
        }
        L = {};
        apply.chat();
        apply.bg();
        applyAll();
        apply.card();
        if (window.__setNyr) window.__setNyr(true);
        applied.gir = 0;
        applyLate();
        apply.svit();
        applied.forever = 1;
        apply.forever();
        try {
          window.__chatNy && window.__chatNy.clear && window.__chatNy.clear();
          window.__ny && window.__ny.defaults && window.__ny.defaults();
          localStorage.removeItem("ny_snow_dep");
          localStorage.removeItem("ny_snow_amount");
        } catch {
        }
        toast("Усе скинуто до початкового");
        return;
      }
      if (c === "!відлік") {
        const on = /^(on|увімкни|увімк|так|1)$/.test(arg) ? true : /^(off|вимкни|вимк|ні|0)$/.test(arg) ? false : null;
        if (on === null) {
          toast("!відлік on або off", false);
          return;
        }
        if (window.__setNyr) window.__setNyr(on);
        toast(on ? "Плашка Нового року: є" : "Плашка Нового року: сховано");
        return;
      }
      if (c === "!полотно") {
        const a = arg === "чат" ? "chat" : arg === "картка" || arg === "карточка" ? "card" : arg === "авто" ? "auto" : "";
        if (!a) {
          toast("!полотно картка, чат або авто", false);
          return;
        }
        st.canvas = a;
        saveSt();
        apply.card();
        toast("Полотно: " + arg);
        return;
      }
      if (c === "!команди") {
        showHelp();
        return;
      }
      if (c === "!редагувати" && /^(скинути|reset)$/.test(arg)) {
        layReset();
        return;
      }
      if (c === "!редагувати") {
        if (OBS) {
          toast("На OBS редагувати не можна", false);
          return;
        }
        toast(edit(!editing) ? "Режим редагування: тягни плашки" : "Готово");
        return;
      }
      if (c === "!готово") {
        if (editing) edit(false);
        return;
      }
    } catch (e) {
      console.warn("keruvannia", e);
    }
  };
  (window.__chatHooks = window.__chatHooks || []).push(hook);
  window.__kr = { st: () => JSON.parse(JSON.stringify(st)), lay: () => code(), edit, editing: () => editing, toast, say: (nick, text, isMod, tags) => {
    const parts = window.__cmdSplit ? window.__cmdSplit(text) : null;
    if (window.__cmdHooks) window.__cmdHooks(nick, text, tags || {}, !!isMod, parts);
    else for (const f of window.__chatHooks) {
      try {
        f(nick, text, tags || {}, !!isMod);
      } catch (e) {
        console.warn(e);
      }
    }
    if (window.__cmdPoza) for (const p of parts || [text]) window.__cmdPoza(nick, p);
  }, targets: TG.map((t) => t.id) };
  if (qs.has("edit") && qs.get("edit") !== "0") edit(true);
}
export {
  initKeruvannia,
  krAnchor,
  krCode,
  krFree,
  krParse,
  krPlace
};
