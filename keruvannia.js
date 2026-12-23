const norm = (s) => String(s || "").toLowerCase().replace(/[ʼ’`´']/g, "'").replace(/\s+/g, " ").trim();
const LSS = "kr_state", LSL = "kr_lay";
const TG = [
  { id: "chat", sel: "#efChat", n: "Чат" },
  { id: "jar", sel: "#efJar", n: "Банка" },
  { id: "train", sel: "#efTrain", n: "Мані трейн" },
  { id: "subs", sel: "#efSubs", n: "Саби" },
  { id: "top", sel: "#efTop", n: "Багатій" },
  { id: "toast", sel: "#efToast", n: "Події" },
  { id: "state", sel: "#kcam", n: "Стан" },
  { id: "kmode", sel: "#kmode", n: "Режим" },
  { id: "notes", sel: "#hud .nt", up: ".pos", n: "Сповіщення" },
  { id: "keys", sel: "#hud .tog", up: ".pos", n: "Команди !" },
  { id: "bar", sel: "#bar", n: "Панель" }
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
  const parse = (c) => {
    const o = {};
    for (const p of String(c || "").split("~")) {
      const a = p.split(".");
      if (a.length < 5 || !/^[a-z]+$/.test(a[0])) continue;
      const n = a.slice(1, 5).map((x) => parseInt(x, 10));
      if (n.some((x) => !Number.isFinite(x))) continue;
      o[a[0]] = [clamp(n[0], -3e3, 3e3), clamp(n[1], -3e3, 3e3), clamp(n[2], 30, 400), n[3] ? 1 : 0];
    }
    return o;
  };
  const code = () => Object.entries(L).filter(([, v]) => v[0] || v[1] || v[2] !== 100 || v[3]).map(([k, v]) => k + "." + v.join(".")).join("~");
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
  const OLDCSS = typeof CSS !== "undefined" && !!CSS.supports && !CSS.supports("translate", "1px");
  const oldOne = (el, d, v) => {
    const mine = el.__krGot !== void 0 && el.style.transform === el.__krGot;
    if (!v) {
      if (mine) el.style.transform = el.__krPrev;
      el.__krGot = el.__krWant = void 0;
      el.classList.remove("kr-hide");
      return el;
    }
    if (!mine) {
      el.__krPrev = el.style.transform || "";
      const b = getComputedStyle(el).transform;
      el.__krBase = b && b !== "none" ? " " + b : "";
    }
    const want = "translate(" + (v[0] * d.w / 1e3).toFixed(1) + "px," + (v[1] * d.h / 1e3).toFixed(1) + "px) scale(" + v[2] / 100 + ")" + el.__krBase;
    if (!mine || el.__krWant !== want) {
      el.style.transform = el.__krWant = want;
      el.__krGot = el.style.transform;
    }
    el.classList.toggle("kr-hide", !!v[3]);
    return el;
  };
  const applyOne = (t) => {
    const el = elOf(t);
    if (!el) return null;
    const d = dims(), v = L[t.id];
    if (OLDCSS) return oldOne(el, d, v);
    if (!v) {
      if (el.style.translate) el.style.translate = "";
      if (el.style.scale) el.style.scale = "";
      el.classList.remove("kr-hide");
      return el;
    }
    el.style.translate = (v[0] * d.w / 1e3).toFixed(1) + "px " + (v[1] * d.h / 1e3).toFixed(1) + "px";
    el.style.scale = String(v[2] / 100);
    el.classList.toggle("kr-hide", !!v[3]);
    return el;
  };
  const applyAll = () => TG.forEach(applyOne);
  const css = document.createElement("style");
  css.textContent = `.kr-hide{visibility:hidden!important;opacity:0!important;pointer-events:none!important}
html.kr-edit .kr-hide{visibility:visible!important;opacity:.22!important}
html.kr-edit #efir .ew.off{opacity:.55!important;transform:none!important}
html.kr-edit #efToast{top:24px!important;opacity:.7!important;transform:none!important}
.krf{position:absolute;z-index:9998;box-sizing:border-box;border:2px dashed rgba(255,190,110,.95);border-radius:14px;background:rgba(255,160,60,.07);cursor:move;touch-action:none;font-family:var(--ui-font,Fixel,system-ui,sans-serif)}
html:not(.efir) .krf{position:fixed}
.krf .kl{position:absolute;left:8px;top:-13px;font:700 12px var(--ui-font,system-ui);color:#2a1604;background:#ffbf6b;padding:2px 9px;border-radius:999px;white-space:nowrap;pointer-events:none}
.krf .kx{position:absolute;right:6px;top:-13px;font:700 12px var(--ui-font,system-ui);color:#fff;background:rgba(20,13,9,.92);border:1px solid rgba(255,255,255,.4);padding:2px 9px;border-radius:999px;cursor:pointer}
.krf .kz{position:absolute;right:-8px;bottom:-8px;width:20px;height:20px;border-radius:6px;background:#ffbf6b;border:2px solid #2a1604;cursor:nwse-resize}
#krBar{position:fixed;left:50%;top:14px;transform:translateX(-50%);z-index:9999;display:flex;gap:8px;align-items:center;padding:6px 8px;border-radius:999px;background:var(--ui-glass-dk,rgba(20,13,9,.9));backdrop-filter:var(--ui-blur,blur(20px));box-shadow:var(--ui-edge,inset 0 0 0 1px rgba(255,255,255,.25)),var(--ui-drop,0 8px 24px rgba(0,0,0,.4));font:600 14px var(--ui-font,system-ui);color:#fff}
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
  let editing = false, frames = /* @__PURE__ */ new Map(), bar = null, raf = 0, inp = null;
  const frameOf = (t) => {
    let f = frames.get(t.id);
    if (f) return f;
    f = document.createElement("div");
    f.className = "krf";
    f.innerHTML = `<span class="kl"></span><span class="kx"></span><span class="kz"></span>`;
    f.firstChild.textContent = t.n;
    const kx = f.children[1], kz = f.children[2];
    frames.set(t.id, f);
    const d0 = dims();
    d0.cont.appendChild(f);
    const cur = () => L[t.id] || [0, 0, 100, 0];
    const upd = () => {
      saveL();
      if (inp) inp.value = code();
    };
    f.addEventListener("pointerdown", (e) => {
      if (e.target === kx || e.target === kz) return;
      e.preventDefault();
      f.setPointerCapture(e.pointerId);
      const d = dims(), v0 = cur().slice(), x0 = e.clientX, y0 = e.clientY;
      const mv = (ev) => {
        L[t.id] = [Math.round(v0[0] + (ev.clientX - x0) / d.s / d.w * 1e3), Math.round(v0[1] + (ev.clientY - y0) / d.s / d.h * 1e3), v0[2], v0[3]];
        applyOne(t);
      };
      const up = () => {
        f.removeEventListener("pointermove", mv);
        f.removeEventListener("pointerup", up);
        upd();
      };
      f.addEventListener("pointermove", mv);
      f.addEventListener("pointerup", up);
    });
    kz.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      e.stopPropagation();
      kz.setPointerCapture(e.pointerId);
      const d = dims(), v0 = cur().slice(), x0 = e.clientX, w0 = Math.max(40, f.getBoundingClientRect().width);
      const mv = (ev) => {
        L[t.id] = [v0[0], v0[1], Math.round(clamp(v0[2] * (w0 + (ev.clientX - x0)) / w0, 30, 400)), v0[3]];
        applyOne(t);
      };
      const up = () => {
        kz.removeEventListener("pointermove", mv);
        kz.removeEventListener("pointerup", up);
        upd();
      };
      kz.addEventListener("pointermove", mv);
      kz.addEventListener("pointerup", up);
    });
    kx.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      e.stopPropagation();
      const v = cur().slice();
      v[3] = v[3] ? 0 : 1;
      L[t.id] = v;
      applyOne(t);
      upd();
    });
    return f;
  };
  const loop = () => {
    if (!editing) return;
    const d = dims();
    if (bar && bar.parentNode !== d.cont) d.cont.appendChild(bar);
    for (const t of TG) {
      const el = elOf(t);
      const f = frameOf(t);
      if (f.parentNode !== d.cont) d.cont.appendChild(f);
      if (!el || !el.getClientRects().length) {
        f.style.display = "none";
        continue;
      }
      const r = el.getBoundingClientRect();
      const w = Math.max(r.width, 150 * d.s), h = Math.max(r.height, 44 * d.s);
      f.style.display = "";
      f.style.left = (r.left - d.ox) / d.s - 4 + "px";
      f.style.top = (r.top - d.oy) / d.s - 4 + "px";
      f.style.width = w / d.s + 8 + "px";
      f.style.height = h / d.s + 8 + "px";
      f.children[1].textContent = L[t.id] && L[t.id][3] ? "показати" : "сховати";
    }
    raf = requestAnimationFrame(loop);
  };
  const edit = (on) => {
    if (OBS) return false;
    on = !!on;
    if (on === editing) return editing;
    editing = on;
    html.classList.toggle("kr-edit", on);
    if (on) {
      const d = dims();
      bar = document.createElement("div");
      bar.id = "krBar";
      bar.innerHTML = `<span>Розкладка</span><input readonly><button class="rs">Скинути</button><button class="go">Готово</button>`;
      inp = bar.querySelector("input");
      inp.value = code();
      inp.placeholder = "код ?lay= (порожній = за замовчуванням)";
      bar.querySelector(".rs").onclick = () => {
        L = {};
        applyAll();
        saveL();
        inp.value = "";
        toast("Розкладку скинуто");
      };
      bar.querySelector(".go").onclick = () => edit(false);
      d.cont.appendChild(bar);
      loop();
    } else {
      cancelAnimationFrame(raf);
      saveL();
      const c = code();
      for (const f of frames.values()) f.style.display = "none";
      if (bar) {
        bar.remove();
        bar = null;
        inp = null;
      }
      toast(c ? "Розкладку збережено. Код: ?lay=" + c : "Розкладка за замовчуванням");
    }
    return editing;
  };
  const NEED = (cmd, arg) => ["!чат+", "!чат-", "!чат", "!фон", "!світло", "!свет", "!гірлянда", "!гирлянда", "!скинути", "!полотно", "!відлік", "!команди", "!редагувати", "!готово", "!ніч", "!ночь", "!стулка"].includes(cmd) || cmd === "!вікно" && /^(відчини|відкрий|зачини|закрий|open|close)$/.test(arg) || /* nich 20.12: !ніч і !стулка не проходили фільтр NEED */
  cmd === "!сніг" && /^(назавжди|навсегда|forever|стоп|stop|[0-3]|рівень [0-3]|уровень [0-3]|авто|auto)$/.test(arg) || cmd === "!нейтан" && /^(диван|крісло|кресло|стрибай|прыгай)$/.test(arg);
  const HELP = ["Команди модераторів", "!чат+  !чат-   розмір чату (60-200 %)", "!чат ліво | право | центр   місце скляного чату", "!фон ніч | темний | скло | #колір", "!світло   тепле/темне світло   !вечір   !день", "!гірлянда on | off | колір", "!сніг назавжди | стоп | 0-3 | авто   !полотно картка | чат | авто", "!нейтан диван | крісло | стрибай", "!режим 1-7   !камера місце   !кам ліво | право | вниз", "!ніч   !стулка (вікно)   !сніг вікно | зверху   !відлік on | off", "!редагувати   пересунути плашки   !скинути   усе як було"];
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
    const el = document.querySelector("#efChat");
    if (!el) {
      if (!OBS) toast("Чат: положення діє в режимі ефіру", false);
      return false;
    }
    const d = dims(), r = el.getBoundingClientRect(), vw = r.width / d.s, vl = (r.left - d.ox) / d.s;
    const target = w === "ліво" ? 22 : w === "право" ? 1920 - 22 - vw : (1920 - vw) / 2;
    const v = (L.chat || [0, 0, 100, 0]).slice();
    v[0] = Math.round(v[0] + (target - vl) / d.w * 1e3);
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
      if (c === "!сніг") {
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
          window.__chatNy && window.__chatNy.fix && window.__chatNy.fix(null);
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
    for (const f of window.__chatHooks) {
      try {
        f(nick, text, tags || {}, !!isMod);
      } catch (e) {
        console.warn(e);
      }
    }
  }, targets: TG.map((t) => t.id) };
  if (qs.has("edit") && qs.get("edit") !== "0") edit(true);
}
export {
  initKeruvannia
};
