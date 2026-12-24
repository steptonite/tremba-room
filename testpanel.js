const qs = new URLSearchParams(location.search), html = document.documentElement, LS = (k, v) => {
  try {
    if (v === void 0) return localStorage.getItem(k);
    localStorage.setItem(k, v);
  } catch {
  }
};
const ic = (d) => '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">' + d + "</svg>";
const I = {
  gear: ic('<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>'),
  eye: ic('<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="3"/>'),
  x: ic('<path d="M6 6l12 12M18 6L6 18"/>'),
  mode: ic('<rect x="3.5" y="4" width="17" height="16" rx="2.5"/><path d="M12 4v16M3.5 12h17"/>'),
  cam: ic('<rect x="3" y="7" width="13" height="10" rx="2.5"/><path d="M16 11l5-3v8l-5-3"/>'),
  scene: ic('<path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2 2M16.4 16.4l2 2M18.4 5.6l-2 2M7.6 16.4l-2 2"/><circle cx="12" cy="12" r="3.2"/>'),
  dog: ic('<path d="M5 9l2-4 3 2h4l3-2 2 4v5a7 7 0 0 1-14 0z"/><circle cx="9.5" cy="12" r=".6"/><circle cx="14.5" cy="12" r=".6"/>'),
  ev: ic('<path d="M12 3l2.4 5.6 6.1.5-4.6 4 1.4 6-5.3-3.2-5.3 3.2 1.4-6-4.6-4 6.1-.5z"/>'),
  chat: ic('<path d="M4 5.5h16v10H10l-4.5 3.5v-3.5H4z"/>'),
  snd: ic('<path d="M4 9.5h3.5L12 6v12l-4.5-3.5H4z"/><path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11"/>'),
  lay: ic('<rect x="3.5" y="3.5" width="7" height="7" rx="1.5"/><rect x="13.5" y="3.5" width="7" height="4" rx="1.5"/><rect x="13.5" y="10.5" width="7" height="10" rx="1.5"/><rect x="3.5" y="13.5" width="7" height="7" rx="1.5"/>'),
  q: ic('<path d="M4.5 18v-4M10 18V9.5M15.5 18v-6.5M20.5 18V5"/>'),
  info: ic('<circle cx="12" cy="12" r="8.5"/><path d="M12 11v5M12 8v.1"/>'),
  free: ic('<path d="M5 4l13 7-5.5 1.5L10 18z"/>'),
  orbit: ic('<path d="M20 12a8 8 0 1 1-3-6.2"/><path d="M20 4v4h-4"/>'),
  follow: ic('<circle cx="12" cy="8" r="3"/><path d="M6 20a6 6 0 0 1 12 0"/>'),
  eyes: ic('<path d="M2.5 12S6 6 12 6s9.5 6 9.5 6-3.5 6-9.5 6-9.5-6-9.5-6z"/><circle cx="12" cy="12" r="2"/>')
};
let uid = 0;
const nick = () => "тест" + ++uid, LOGP = window.__tp = { log: [], items: [] };
const say = (text, tags) => {
  try {
    window.__kr.say(nick(), text, true, Object.assign({ _test: "1", mod: "1" }, tags || {}));
    return true;
  } catch (e) {
    LOGP.log.push("ERR " + text + " " + e.message);
    return false;
  }
};
const kst = () => {
  try {
    return window.__kr.st();
  } catch {
    return {};
  }
};
const flagGet = (n, on, off) => {
  const v = qs.get(n);
  return off === "0" ? v !== "0" : on === "1" ? v === "1" : qs.has(n) && v !== "0";
};
const askHide = () => {
  const e = document.getElementById("spAsk");
  if (e) e.remove();
};
const ask = (why, go) => {
  askHide();
  const box = document.createElement("div");
  box.id = "spAsk";
  box.setAttribute("role", "alertdialog");
  box.style.cssText = "position:fixed;left:50%;top:12px;transform:translateX(-50%);z-index:2147483000;display:flex;flex-wrap:wrap;gap:10px;align-items:center;justify-content:center;width:max-content;max-width:calc(100vw - 24px);box-sizing:border-box;padding:12px 16px;border-radius:14px;background:rgba(20,18,24,.94);color:#fff;font:600 14px/1.35 Fixel,system-ui,sans-serif;border:1px solid rgba(255,154,46,.7);pointer-events:auto";
  const t = document.createElement("span");
  t.textContent = why;
  box.appendChild(t);
  for (const [n, f, bg] of [["Перезавантажити зараз", () => {
    askHide();
    go();
  }, "#ff9a2e"], ["Не зараз", askHide, "#4a4650"]]) {
    const b = document.createElement("button");
    b.type = "button";
    b.textContent = n;
    b.style.cssText = "border:0;border-radius:10px;padding:10px 14px;min-height:40px;cursor:pointer;font:inherit;color:#fff;background:" + bg;
    b.onclick = (e) => {
      e.stopPropagation();
      f();
    };
    box.appendChild(b);
  }
  for (const ev of ["pointerdown", "click"]) box.addEventListener(ev, (e) => e.stopPropagation());
  document.body.appendChild(box);
};
window.__askReload = ask;
const urlSet = (n, v) => {
  const u = new URL(location.href);
  if (v == null) u.searchParams.delete(n);
  else u.searchParams.set(n, v);
  history.replaceState(history.state, "", u);
};
const camState = () => {
  const K = window.__kamStop;
  let s = {};
  try {
    s = Object.assign({}, K && K.state && K.state());
  } catch {
  }
  if (s.stoit === void 0) {
    s.stoit = !!(K && K.holding && K.holding());
    let m = {};
    try {
      m = window.__monitor.state();
    } catch {
    }
    s.misce = m.active ? "Монітор " + m.n : K && K.held && K.held() ? "Своє місце" : null;
  }
  return s;
};
const camLocked = () => {
  const s = camState();
  return !!(s.stoit || s.misce);
};
const camFree = () => {
  const K = window.__kamStop;
  if (K && K.release) K.release({ noRestore: true });
};
const camPick = (n) => {
  const M = window.__camMode;
  if (!M) return false;
  if (camLocked()) camFree();
  else if (String(M.get()) === String(n)) return true;
  return M.set(+n);
};
window.__camState = camState;
window.__camFree = camFree;
window.__camPick = camPick;
const lsOff = (k) => {
  try {
    return localStorage.getItem(k) === "1";
  } catch {
    return false;
  }
};
const subsApply = () => {
  if (!document.getElementById("spHideCss")) {
    const st = document.createElement("style");
    st.id = "spHideCss";
    st.textContent = "html.nosubs #efSubs{display:none!important}";
    document.head.appendChild(st);
  }
  html.classList.toggle("nosubs", lsOff("sp_nosubs"));
};
const brandGroup = () => {
  try {
    return window.__app.scene.getObjectByName("brandLayer");
  } catch {
    return null;
  }
};
{
  const iv = setInterval(() => {
    if (!document.body) return;
    subsApply();
    const g = brandGroup();
    if (g) {
      g.visible = !lsOff("sp_nobrand");
      clearInterval(iv);
    }
  }, 500);
  setTimeout(() => clearInterval(iv), 12e4);
}
const L_ = () => window.__live || {};
const FL = {
  tour: (on) => {
    const O = window.__app.OB;
    O.tourOn = on && !!(O.tour && O.tour.length);
  },
  viewers: (on) => {
    window.__app.OB.viewers = on;
  },
  fps: (on) => L_().fps(on),
  safe: (on) => L_().safe(on),
  keys: (on) => L_().qs("keys", on ? "1" : null),
  noavatar: (on) => L_().noavatar(on)
};
const reloadNow = (n, v) => {
  const u = new URL(location.href);
  if (v == null) u.searchParams.delete(n);
  else u.searchParams.set(n, v);
  u.searchParams.set("nointro", "1");
  u.searchParams.set("start", "0");
  try {
    const A = window.__app, c = A.cur;
    if (c && !u.searchParams.has("pose")) u.searchParams.set("pose", [c.x, c.y, c.z, c.yaw * 180 / Math.PI, c.pitch * 180 / Math.PI].map((x) => +x.toFixed(3)).join(","));
    sessionStorage.setItem("sp_open", cur);
  } catch {
  }
  html.style.transition = "opacity .25s";
  html.style.opacity = 0;
  setTimeout(() => {
    location.href = u.toString();
  }, 260);
};
const reloadWith = (n, v, why) => ask(why || "Зміна запрацює після перезавантаження сторінки.", () => reloadNow(n, v));
function makeKarta(env) {
  const SW = /swiftshader|llvmpipe|software|softpipe|microsoft basic|mesa offscreen|lavapipe/i;
  const short = (raw) => {
    let s = String(raw || "").trim();
    const a = /^ANGLE \((.*)\)$/.exec(s);
    if (a) {
      const vk = /Vulkan\s+[\d.]+\s*\((.*)\)[^)]*$/.exec(a[1]);
      if (vk) s = vk[1];
      else {
        const parts = [];
        let d = 0, from = 0;
        for (let i = 0; i < a[1].length; i++) {
          const c = a[1][i];
          if (c === "(") d++;
          else if (c === ")") d--;
          else if (c === "," && !d) {
            parts.push(a[1].slice(from, i));
            from = i + 1;
          }
        }
        parts.push(a[1].slice(from));
        s = parts.length > 1 ? parts[1] : parts[0];
      }
    }
    return s.replace(/ANGLE Metal Renderer:\s*/i, "").replace(/\s*\(0x[0-9a-f]+\)/gi, "").replace(/\((R|TM)\)/gi, "").replace(/\s*(Direct3D|D3D\d).*$/i, "").replace(/\/(PCIe|SSE2).*$/i, "").replace(/\s*\((radeonsi|LLVM|Subzero)\b.*$/i, "").replace(/\s*OpenGL Engine/i, "").replace(/,\s*or similar\s*$/i, "").replace(/^(\S+) \1 /, "$1 ").replace(/\s+/g, " ").trim();
  };
  const isSw = (raw) => SW.test(String(raw || ""));
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  const current = () => env.win.__gpuNow || env.win.__gpu && env.win.__gpu.renderer || "";
  const saved = () => {
    const v = env.ls("sp_gpu");
    return v === "low-power" || v === "high-performance" ? v : "auto";
  };
  let two = null;
  const ask1 = (powerPreference) => {
    try {
      const c = env.doc.createElement("canvas");
      c.width = c.height = 1;
      const g = c.getContext("webgl2", { powerPreference }) || c.getContext("webgl", { powerPreference });
      if (!g) return "";
      const e = g.getExtension("WEBGL_debug_renderer_info"), r = String(g.getParameter(e ? e.UNMASKED_RENDERER_WEBGL : g.RENDERER) || "");
      const x = g.getExtension("WEBGL_lose_context");
      if (x) x.loseContext();
      return r;
    } catch (_) {
      return "";
    }
  };
  const style = () => {
    try {
      if (env.doc.getElementById("kartaCss")) return;
      const s = env.doc.createElement("style");
      s.id = "kartaCss";
      s.textContent = '.spg button[data-k^="Відеокарта:"]{white-space:normal;overflow-wrap:anywhere;max-width:100%;min-width:0;text-align:left}';
      env.doc.head.appendChild(s);
    } catch (_) {
    }
  };
  const probe = () => {
    if (two !== null || isSw(current())) return;
    const h = ask1("high-performance"), l = ask1("low-power"), H = short(h), L = short(l);
    two = H && L && H !== L && !isSw(h) && !isSw(l) ? [H, L] : false;
    if (two) style();
  };
  const set = (v) => {
    if (v === saved()) return;
    env.ls("sp_gpu", v);
    if ((v === "low-power" ? "low-power" : "high-performance") === (env.win.__gpuPref || "high-performance")) return env.askHide();
    env.ask("Відеокарта зміниться після перезавантаження сторінки.");
  };
  const info = (h) => ({ t: "info", l: '<div style="overflow-wrap:anywhere;min-width:0">' + h + "</div>" });
  const rows = () => {
    const raw = current(), sw = isSw(raw);
    const name = sw ? "процесор (відеокарта вимкнена в браузері)" : short(raw) || "браузер не назвав";
    const out = [info('<b style="color:#f0e4cf">Зараз малює:</b> ' + esc(name))];
    if (sw) out.push(info("Щоб увімкнути відеокарту: налаштування браузера → «Система» → апаратне прискорення."));
    else if (two) out.push({ t: "seg", l: "Відеокарта", o: [["Авто", "auto"], [esc(two[0]), "high-performance"], [esc(two[1]), "low-power"]], get: saved, set });
    else if (two === false && /Windows/i.test(env.ua())) out.push(info("Браузер дає сайту одну карту. Якщо в комп'ютері їх дві: Параметри Windows → Дисплей → Графіка → вибери браузер (для трансляції OBS) → Висока продуктивність"));
    return out;
  };
  return { short, isSw, probe, rows, set, saved };
}
const KARTA = makeKarta({ win: window, doc: document, ls: LS, ua: () => navigator.userAgent, askHide: () => askHide(), ask: (why) => reloadWith("nointro", "1", why) });
const CAMN = [["диван", "!камера диван"], ["стіл", "!камера стіл"], ["стелаж", "!камера стелаж"], ["двері", "!камера двері"], ["проєктор", "!камера екран"], ["кімната", "!камера кімната"]];
const ecfg = () => {
  const o = { show: 1, w: 2, h: 14, sz: 0, proj: 0, gb: 24, gr: 40, ge: 51, gd: 0 };
  try {
    Object.assign(o, JSON.parse(LS("ef_chat") || "{}"));
  } catch {
  }
  return o;
}, esave = (k, v) => {
  const o = ecfg();
  o[k] = v;
  LS("ef_chat", JSON.stringify(o));
  try {
    window.__efirChatCfg && window.__efirChatCfg();
  } catch {
  }
};
const GLP = { liq: [24, 40, 51, 0], mat: [75, 35, 35, 50], clr: [0, 45, 40, 30] }, gls = (o) => {
  LS("ef_chat", JSON.stringify(Object.assign(ecfg(), o)));
  try {
    window.__efir.c3.glass();
  } catch {
  }
};
const glsV = () => {
  const e = ecfg();
  return [e.gb, e.gr, e.ge, e.gd];
}, glsN = () => Object.keys(GLP).find((n) => String(GLP[n]) === String(glsV())) || "own";
const glsP = (n) => {
  if (glsN() === "own") gls({ own: glsV() });
  const v = n === "own" ? ecfg().own : GLP[n];
  if (!Array.isArray(v)) {
    try {
      window.__kr.toast("Свого скла ще нема: посунь повзунок нижче, і воно збережеться тут", false);
    } catch {
    }
  }
  if (Array.isArray(v) && v.length === 4) gls({ gb: v[0], gr: v[1], ge: v[2], gd: v[3] });
  refresh.forEach((f) => f());
};
const glsR = (o) => {
  gls(o);
  gls({ own: glsV() });
  refresh.forEach((f) => f());
};
const c3On = () => efirOn() && !!(window.__efir.c3 && window.__efir.c3.glass);
const efirOn = () => !!(window.__efir && html.classList.contains("efir"));
const MONN = { 0: "лівий край", 1: "лівий", 2: "центр верх", 3: "центр", 4: "правий", 5: "правий край" };
const monList = () => {
  try {
    return window.__monitor.table().map((r) => [r.n, r.idx, MONN[r.idx] || "монітор"]);
  } catch {
    return [];
  }
};
const mst = () => {
  try {
    return window.__monitor.state();
  } catch {
    return { ov: {} };
  }
};
const monOk = () => monList().length > 0;
const msay = (cmd) => {
  const K = window.__kr, t = K && K.toast;
  if (!K) return false;
  const no = (m) => {
    try {
      t.call(K, m, false);
    } catch {
    }
    return false;
  };
  if (!window.__monitor) return no("Монітори ще вантажаться або вимкнені (?monc=0)");
  if (cmd === "!монітор назад" && !mst().active) return no("Камера й так не на моніторі");
  let said = null;
  K.toast = (m, ok) => {
    said = ok !== false;
    return t.call(K, m, ok);
  };
  try {
    say(cmd);
  } finally {
    K.toast = t;
  }
  const pr = /^!проєктор (чат|картка|авто)$/.exec(cmd);
  if (pr) return !mst().proj && kst().canvas === { "чат": "chat", "картка": "card", "авто": "auto" }[pr[1]] ? true : no("Зачекай мить і натисни ще раз");
  return said === null ? no("Зачекай 2 с і натисни ще раз") : said;
};
const MKIND = [["Кліпи", "кліпи"], ["Чат", "чат"], ["Картка", "картка"], ["Гримні", "гримні"], ["Авто", "авто"]], MKV = { clips: "кліпи", chat: "чат", card: "картка", hrymni: "гримні" };
const monCam = () => ({ t: "seg", ok: monOk, l: "Монітор", o: monList().map(([n, , s]) => [n + " · " + s, n]).concat([["наступний", "next"], ["назад", "назад"]]), get: () => mst().active ? mst().n : null, set: (v) => msay(v === "next" ? "!монітор" : "!монітор " + v), c: "!монітор N | назад" });
const monVid = (n) => {
  const r = monList().find(([k]) => k === n);
  try {
    return !!r && window.__ekrany.hasVideo(r[1]);
  } catch {
    return false;
  }
};
const monSnds = () => mst().sounds || [];
const monSound = () => ({ t: "seg", ok: monOk, l: "Звук монітора", vis: (v) => v === "off" || v === "all" || monSnds().includes(v) || monVid(v), has: (v) => {
  const s = monSnds();
  if (v === "off") return !s.length && !mst().projSound;
  if (v === "all") {
    const l = monList().filter(([n]) => monVid(n));
    return l.length > 0 && l.every(([n]) => s.includes(n));
  }
  return s.includes(v);
}, o: monList().map(([n]) => [String(n), n]).concat([["усі", "all"], ["вимк", "off"]]), get: () => monSnds().join() || "off", set: (v) => msay(v === "off" ? "!монітор всі звук off" : v === "all" ? "!монітор всі звук on" : "!монітор " + v + " звук " + (monSnds().includes(v) ? "off" : "on")), c: "!монітор N | всі звук on | off" });
const monProjSnd = () => ({ t: "seg", ok: monOk, l: "Звук проєктора", o: [["Увімк", 1], ["Вимк", 0]], get: () => mst().projSound ? 1 : 0, set: (v) => msay("!проєктор звук " + (+v ? "on" : "off")), c: "!проєктор звук on | off" });
const monProj = () => ({ t: "seg", ok: monOk, l: "На проєкторі", o: [["Кліпи", "кліпи"], ["Чат", "чат"], ["Картка", "картка"], ["Авто", "авто"]], get: () => mst().proj ? "кліпи" : { chat: "чат", card: "картка", auto: "авто" }[kst().canvas], set: (v) => msay("!проєктор " + v), c: "!проєктор" });
const monShow = () => monList().map(([n, idx, s]) => ({ t: "seg", ok: monOk, l: n + " · " + s, o: MKIND, get: () => MKV[(mst().ov || {})[idx]] || "авто", set: (v) => msay("!монітор " + n + " " + v), c: "!монітор " + n + " …" }));
const goScene = (s) => {
  if (s === (qs.get("efir") === "1" ? "efir2" : "room")) return;
  const u = new URL(location.href);
  ["obs", "lock", "test"].forEach((k) => u.searchParams.delete(k));
  u.searchParams.set("scene", s);
  if (s === "efir2") u.searchParams.set("efir", "1");
  else u.searchParams.delete("efir");
  location.href = u.href;
};
const Q0 = (() => {
  try {
    return localStorage.getItem("tq") || "auto";
  } catch {
    return "auto";
  }
})();
const layRow = () => ({ t: "btns", l: "Пересунути вікна", b: [["Редагувати", () => {
  close();
  if (window.__layEdit) window.__layEdit(true);
}], ["Скинути", () => window.__layReset && window.__layReset()]], c: "!редагувати · !редагувати скинути" });
const chSndRow = () => ({ t: "seg", l: "Звук повідомлень", o: [["Увімк", 1], ["Вимк", 0]], get: () => LS("sp_chsnd") === "1" ? 1 : 0, set: (v) => {
  if (window.__chatSnd) window.__chatSnd(!!+v);
  else LS("sp_chsnd", +v ? "1" : "0");
}, c: "!чат звук on | off" });
const TABS = [
  ["cam", "Камера", I.cam, () => [
    { t: "h", l: "Режим" },
    { t: "seg", l: "Камера", p: "cam", o: [["Вільно", 1], ["Обліт", 2], ["За Нейтаном", 3], ["Очима Нейтана", 4]], get: () => camLocked() ? null : window.__camMode && window.__camMode.get(), set: (v) => camPick(v), c: "1 2 3 4" },
    { t: "tog", l: "Камера стоїть", get: () => !!camState().stoit, set: () => say(camState().stoit ? "!кам пуск" : "!кам стоп"), c: "!кам стоп | пуск" },
    { t: "h", l: "Куди дивитись" },
    { t: "btns", l: "Місце", b: CAMN.map(([n, c]) => [n, () => say(c)]), c: "!камера" },
    monCam(),
    { t: "btns", l: "Вид зверху", b: [["показати", () => {
      close();
      return import("./topview.js?v=2312_k32f").then((m) => m.on());
    }]], c: "Esc — назад" },
    { t: "h", l: "Рух" },
    { t: "btns", l: "Крок", b: ["вперед", "назад", "вліво", "вправо", "вгору", "вниз"].map((d) => [d, () => say("!крок " + d + " 1")]), c: "!крок вперед 5, вправо 5" },
    { t: "btns", ok: () => qs.get("camcmd") !== "0", l: "Поворот", b: ["ліво", "право", "вгору", "вниз", "ближче", "далі"].map((d) => [d, () => say("!кам " + d)]), c: "!кам … N" },
    { t: "btns", l: "Політ", b: [["проліт", () => document.getElementById("bD1").click(), () => !!document.getElementById("bD1")], ["розворот", () => document.getElementById("bD2").click(), () => !!document.getElementById("bD2")], ["обліт столу", () => document.getElementById("bD3").click(), () => !!document.getElementById("bD3")], ["великий обліт", () => say("!обліт")], ["коло", () => say("!режим 5")], ["панорама", () => say("!режим 6")], ["оберт 360", () => say("!режим 7"), () => qs.get("cam360") !== "0"], ["назад", () => document.getElementById("bD4").click(), () => !!document.getElementById("bD4")], ["зупинити", () => say("!стоп")]], c: "!дрон !обліт" },
    { t: "fold", l: "Додатково", items: [
      { t: "tog", l: "Легке зависання", get: () => !!(window.__kamStop && window.__kamStop.alive()), set: () => say(window.__kamStop && window.__kamStop.alive() ? "!кам жива off" : "!кам жива on"), c: "!кам жива on | off" },
      { t: "rng", l: "Кут огляду", p: "fov", min: 35, max: 90, step: 1, get: () => Math.round(window.__app.camera.fov), set: (v) => window.__setFov && window.__setFov(+v), c: "" },
      { t: "btns", l: "Стартовий вид", b: [["запам'ятати цей", () => !!(window.__zber && window.__zber.view())], ["скинути", () => !!(window.__zber && window.__zber.viewClear())]], c: "звідки починати" },
      { t: "flag", l: "Тур-автопілот у простої", n: "tour", on: "1", off: "0" }
    ] }
  ]],
  ["scene", "Світло й вікно", I.scene, () => [
    { t: "h", l: "Світло" },
    { t: "seg", l: "Освітлення", o: [["День", 0], ["Вечір", 1], ["Ніч", 2]], get: () => window.__light ? window.__light.NAMES.indexOf(window.__light.state) : 0, set: (v) => window.__light && window.__light.set(+v), c: "!день !вечір !ніч !світло" },
    { t: "tog", l: "Гірлянда", get: () => !!kst().girOn, set: () => {
      const on = !!kst().girOn;
      say(on ? "!гірлянда off" : "!гірлянда on");
    }, c: "!гірлянда" },
    { t: "h", l: "Вікно" },
    { t: "tiles", ok: () => !!window.__krai, l: "За вікном", o: () => window.__krai.tiles(), get: () => window.__krai && window.__krai.get(), set: (v) => !!window.__krai && window.__krai.set(v), c: "!краєвид" },
    { t: "rng", ok: () => !!window.__krai, l: "Світло від краєвиду", min: 0, max: 100, step: 1, get: () => window.__krai ? window.__krai.strength() : 100, set: (v) => window.__krai && window.__krai.setStrength(+v), c: "0 — кімната як без краєвиду" },
    { t: "btns", ok: () => !!window.__vikno20, l: "Стулка вікна", b: [["відкрити", () => window.__vikno20 && window.__vikno20.set(true)], ["закрити", () => window.__vikno20 && window.__vikno20.set(false)]], c: "!стулка" },
    { t: "btns", ok: () => !!window.__vikno && new URLSearchParams(location.search).get("tram") === "1", l: "Вікно", b: [["трамвай", () => window.__vikno && window.__vikno.tram()]], c: "" }
  ]],
  ["snow", "Сніг і Нейтан", I.dog, () => [
    { t: "h", l: "Погода" },
    { t: "btns", l: "Сніг", b: [["пішов сніг", () => say("!сніг")], ["назавжди", () => say("!сніг назавжди")], ["стоп", () => say("!сніг стоп")], ["струсити", () => say("!струсни")], ["кинути сніжку", () => say("!сніжка")]], c: "!сніг !сніжка" },
    { t: "rng", l: "Скільки снігу", min: 0, max: 100, step: 1, nt: 1, get: () => {
      try {
        return window.__ny.depth();
      } catch {
        return 0;
      }
    }, set: (v) => {
      try {
        window.__ny.depth(+v);
      } catch {
      }
    }, c: "0 = прибрати, 50 = по коліно, 100 = понад пів кімнати · !сніг 70" },
    { t: "btns", ok: () => !!(window.__ny && window.__ny.bliz), l: "Завірюха", b: [["завірюха", () => window.__ny && window.__ny.bliz(true)], ["тане", () => window.__ny && window.__ny.bliz(false)], ["прибрати", () => window.__ny && window.__ny.blizReset()], ["вітер: вікно", () => window.__ny && window.__ny.blizWind(1)], ["вітер: зверху", () => window.__ny && window.__ny.blizWind(0)]], c: "сніг по пояс, камера над ним" },
    { t: "h", l: "Пес" },
    { t: "btns", l: "Нейтан", b: [["покликати", () => say("!нейтан")], ["на диван", () => say("!нейтан диван")], ["у крісло", () => say("!нейтан крісло")], ["сидіти", () => say("!нейтан сидіти")], ["стрибнути", () => say("!нейтан стрибай")], ["бігай", () => say("!нейтан бігай")], ["струсись", () => say("!нейтан струсись")], ["прогнати", () => say("!геть нейтан")]], c: "!нейтан" },
    { t: "flag", l: "Показувати в кімнаті", n: "neytan", on: "1", off: "0", live: "neytan" }
  ]],
  ["scr", "Екрани", I.lay, () => [
    { t: "h", l: "Проєктор" },
    monProj(),
    monProjSnd(),
    { t: "seg", ok: () => !monOk(), l: "На проєкторі", o: [["Чат", "чат"], ["Картка", "картка"], ["Авто", "авто"]], get: () => ({ chat: "чат", card: "картка", auto: "авто" })[kst().canvas] || kst().canvas, set: (v) => say("!полотно " + v), c: "!полотно" },
    { t: "tog", ok: () => !!window.__setNyr, l: "Відлік до Нового року", get: () => !!(window.__nyr && window.__nyr.on), set: () => window.__setNyr(!window.__nyr.on), c: "!відлік on | off" },
    /* k32c */
    { t: "fold", l: "Вигляд проєктора", items: [
      { t: "seg", l: "Тема", o: [["Темна", "темний"], ["Ніч", "ніч"], ["Прозора", "скло"]], get: () => ({ "": "ніч", dark: "темний", glass: "скло" })[(kst().bg || {}).m || ""], set: (v) => say("!фон " + v), c: "!фон" },
      { t: "color", l: "Свій колір фону", set: (v) => say("!фон " + v), c: "!фон #hex" },
      { t: "rng", l: "Розмір шрифту", p: "chatkk", min: 0.6, max: 2, step: 0.1, get: () => window.__chatKk || 1, set: (v) => {
        window.__chatKk = +v;
        window.__chatScale && window.__chatScale(+v);
      }, c: "" },
      { t: "flag", l: "Сховати аватарку на картці", n: "noavatar", on: "1" }
    ] },
    { t: "h", l: "Монітори на столі" },
    ...monShow(),
    monSound()
  ]],
  ["chat", "Чат", I.chat, () => [
    layRow(),
    chSndRow(),
    { t: "h", l: "Хто керує" },
    { t: "seg", l: "Команди з чату", p: "cmd", o: [["Усі", "all"], ["Лише модери", "mods"], ["Вимкнено", "off"]], get: () => window.__cmdMode && window.__cmdMode.get(), set: (v) => window.__cmdMode && window.__cmdMode.set(v), c: "!команди усі | модери | вимк" },
    { t: "h", l: "Розмір" },
    { t: "btns", l: "Розмір чату", b: [["менше", () => say("!чат-")], ["більше", () => say("!чат+")]], c: "!чат- !чат+ · в ефірі й на проєкторі" },
    { t: "h", l: "Чат в ефірі" },
    { t: "info", ok: () => !efirOn(), l: "Вигляд чату в ефірі з'явиться тут, коли ввімкнений «Ефір 2×2» (вкладка «Ефір»)." },
    { t: "tog", ok: efirOn, l: "Наш чат в ефірі", get: () => !!ecfg().show, set: () => esave("show", ecfg().show ? 0 : 1), c: "вимкни, якщо лишаєте свій Twitch-чат" },
    { t: "seg", ok: efirOn, l: "Де чат", o: [["Ліво", "ліво"], ["Центр", "центр"], ["Право", "право"]], get: () => ({ "-1": "ліво", 0: "центр", 1: "право" })[window.__chatSide ?? -1], set: (v) => say("!чат " + v.toLowerCase()), c: "!чат" },
    { t: "seg", ok: efirOn, l: "Ширина", o: [["Вузький", 0], ["Середній", 1], ["Широкий", 2]], get: () => ecfg().w, set: (v) => esave("w", v), c: "" },
    { t: "seg", ok: efirOn, l: "Висота", o: [["6 рядків", 6], ["10", 10], ["14", 14], ["20", 20]], get: () => ecfg().h, set: (v) => esave("h", v), c: "" },
    { t: "seg", ok: efirOn, l: "Текст", o: [["Менший", 0], ["Звичайний", 1], ["Більший", 2]], get: () => ecfg().sz, set: (v) => esave("sz", v), c: "" },
    { t: "seg", ok: c3On, l: "Скло чату", o: [["Рідке", "liq"], ["Матове", "mat"], ["Прозоре", "clr"], ["Своє", "own"]], get: glsN, set: glsP, c: "" },
    { t: "fold", ok: c3On, l: "Скло: точно", items: [
      { t: "rng", ok: c3On, l: "Заломлення", min: 0, max: 100, step: 1, get: () => ecfg().gr, set: (v) => glsR({ gr: +v }), c: "" },
      { t: "rng", ok: c3On, l: "Ширина краю", min: 0, max: 100, step: 1, get: () => ecfg().ge, set: (v) => glsR({ ge: +v }), c: "" },
      { t: "rng", ok: c3On, l: "Мутність", min: 0, max: 100, step: 1, get: () => ecfg().gb, set: (v) => glsR({ gb: +v }), c: "" },
      { t: "rng", ok: c3On, l: "Затемнення", min: 0, max: 100, step: 1, get: () => ecfg().gd, set: (v) => glsR({ gd: +v }), c: "більше = текст чіткіший" }
    ] },
    { t: "h", l: "Перевірка" },
    { t: "tog", l: "Тестовий чат", get: () => !!(window.__chatStub && window.__chatStub.on), set: () => import("./chat_zaglushka.js?v=1").then((m) => m.toggle()), c: "вигадані повідомлення для перевірки вигляду; у Twitch нічого не шле" },
    { t: "btn", l: "Повідомлення в чат", v: "Надіслати", f: () => {
      const t = [
        "привіт!",
        "який кльовий кабінет",
        "Нейтан красунчик",
        "затишно тут"
        /* n741 */
      ][Math.random() * 4 | 0];
      (window.__addMsg || (() => {
      }))(nick(), t, { color: "#" + (Math.random() * 16777215 | 0).toString(16).padStart(6, "0") });
    }, c: "" }
  ]],
  ["ev", "Ефір", I.ev, () => [
    layRow(),
    { t: "h", l: "Сцена" },
    { t: "seg", l: "Що на екрані", o: [["Кімната", "room"], ["Ефір 2×2", "efir2"]], get: () => efirOn() ? "efir2" : "room", set: (v) => {
      goScene(v);
    }, c: "сторінка перезавантажиться" },
    { t: "h", l: "OBS" },
    { t: "btn", l: "Посилання для OBS", v: "Копіювати", f: () => {
      const u = new URL(location.href);
      ["scene", "efir", "lock", "obs"].forEach((k) => u.searchParams.delete(k));
      u.searchParams.set("scene", document.documentElement.classList.contains("efir") ? "efir2" : "room");
      u.searchParams.set("lock", "1");
      window.__zber && window.__zber.link(u);
      const t = u.href;
      (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).catch(() => {
        const a = document.createElement("textarea");
        a.value = t;
        document.body.appendChild(a);
        a.select();
        try {
          document.execCommand("copy");
        } catch (_) {
        }
        a.remove();
      });
      alert("Скопійовано. Додай як Browser Source 1920×1080:\n" + t.split("#")[0] + (t.includes("#s=") ? "\n(разом із твоїми налаштуваннями)" : "") + "\nНе вмикай “Вимикати джерело, коли воно не видиме” і “Оновити браузер, коли сцена стає активною”: кімната засинає сама й прокидається одразу.\nВ інші сцени додавай це саме джерело, а не нове.");
    } },
    { t: "btn", ok: () => ["lock", "obs", "test"].some((k) => qs.has(k)), l: "Вийти зі спеціального режиму", v: "Вийти", f: () => ask("Вийти зі спеціального режиму (сторінка відкриється заново)?", () => {
      const u = new URL(location.href);
      ["efir", "scene", "lock", "obs", "test"].forEach((k) => u.searchParams.delete(k));
      location.href = u.href;
    }) },
    { t: "h", l: "Показати подію" },
    { t: "info", ok: () => !efirOn(), l: "Події запускаються в сцені «Ефір 2×2»: увімкни її вище." },
    { t: "btns", ok: efirOn, l: "Подія", b: [["Донат у банку", "1"], ["Підписка", "2"], ["Гіфт 5 сабів", "3"], ["Рейд", "4"], ["Мані трейн", "5"]].map(([n, k]) => [n, () => window.__efir.pokaz(k)]), c: "показує на екрані кілька секунд і прибирає" },
    { t: "h", l: "На екрані" },
    { t: "jar", ok: efirOn, l: "Збір у банці" },
    { t: "tog", ok: efirOn, l: "Лічильник підписників", get: () => !lsOff("sp_nosubs"), set: () => {
      LS("sp_nosubs", lsOff("sp_nosubs") ? "0" : "1");
      subsApply();
    } },
    { t: "tog", ok: () => !!brandGroup(), l: "Підпис-бренд", get: () => !lsOff("sp_nobrand"), set: () => {
      LS("sp_nobrand", lsOff("sp_nobrand") ? "0" : "1");
      brandGroup().visible = !lsOff("sp_nobrand");
    } },
    { t: "memo", ok: () => new URLSearchParams(location.search).get("mem") === "1", l: "Запис «пам'ятаю»" }
  ]],
  ["site", "Сайт", I.gear, () => [
    { t: "h", l: "Картинка і звук" },
    { t: "seg", l: "Якість", o: [["Низька", "low"], ["Авто", "auto"], ["Висока", "high"]], get: () => {
      if (qs.get("q") === "low" || qs.get("low") === "1") return "low";
      if (qs.get("q") === "high") return "high";
      try {
        return localStorage.getItem("tq") || "auto";
      } catch {
        return "auto";
      }
    }, set: (v) => {
      let c = "auto";
      try {
        c = localStorage.getItem("tq") || "auto";
      } catch {
      }
      const boot = qs.get("q") || (qs.get("low") === "1" ? "low" : null);
      if (v === (boot || c)) return;
      try {
        localStorage.setItem("tq", v);
        localStorage.removeItem("hi_try");
      } catch {
      }
      if (!boot && v === Q0) return askHide();
      urlSet("q", null);
      urlSet("low", null);
      reloadWith("q", null, "Якість зміниться після перезавантаження (інший файл кімнати).");
    }, c: "сторінка перезавантажиться", rl: 1 },
    ...KARTA.rows(),
    { t: "seg", l: "Плавність", o: [["Авто", "auto"], ["30", "30"], ["60", "60"]], get: () => {
      const v = LS("sp_fps");
      return v === "30" || v === "60" ? v : "auto";
    }, set: (v) => {
      LS("sp_fps", v);
    }, c: "Авто: 60 кадрів у вікні, 30 в OBS і коли вікно не активне" },
    { t: "tog", l: "Звук сайту", get: () => {
      const q = new URLSearchParams(location.search).get("snd");
      return q === "1" || q !== "0" && LS("sp_snd") === "1";
    }, set: () => {
      const q = new URLSearchParams(location.search).get("snd"), on = !(q === "1" || q !== "0" && LS("sp_snd") === "1");
      LS("sp_snd", on ? "1" : "0");
      urlSet("snd", null);
      window.dispatchEvent(new CustomEvent("sndset", { detail: on }));
    } },
    { t: "btn", l: "Повний екран", v: "Увімк/вимк", f: () => {
      document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen().catch(() => {
      });
    } },
    { t: "h", l: "Пам'ять" },
    { t: "info", l: "Усе, що міняєш тут, запам'ятовується в цьому браузері. Для OBS скопіюй посилання." },
    { t: "btn", l: "Скинути всі налаштування", v: "Скинути", f: () => ask("Скинути всі налаштування й почати з чистої сторінки? Якість не зміниться.", () => {
      window.__zber && window.__zber.wipe();
      for (const k of ["kr_lay", "kr_state", "sp_snd", "sp_mode", "ef_jar"]) {
        try {
          localStorage.removeItem(k);
        } catch {
        }
      }
      const q = new URLSearchParams(location.search), z = ["scene", "efir"].filter((k) => q.has(k)).map((k) => "&" + k + "=" + encodeURIComponent(q.get(k))).join("");
      location.href = location.pathname + "?nointro=1&start=0" + z;
    }), c: "" },
    { t: "fold", l: "Службове", items: [
      { t: "flag", l: "Лічильник fps", n: "fps", on: "1" },
      { t: "flag", l: "Безпечна зона (затемнення країв)", n: "safe", on: "1" },
      { t: "flag", ok: () => curMode() === "obs", l: "Клавіші команд на екрані", n: "keys", on: "1" },
      { t: "flag", ok: () => curMode() === "obs", l: "Глядачі (viewers)", n: "viewers", on: "1" },
      { t: "flag", l: "Автоматична черга (autoq)", n: "autoq", on: "1" },
      { t: "flag", l: "3D-вікно", n: "v3d", on: "1", off: "0" }
    ] }
  ]]
];
const CM = (l, d, s, ok) => ({ t: "cmd", l, d, say: s, ok });
const kamOk = () => qs.get("camcmd") !== "0", kraiOk = () => !!window.__krai;
if (qs.get("cmdtab") !== "0") TABS.push(["cmds", "Команди", I.q, () => [
  { t: "h", l: "Для всіх" },
  CM("!сніг", "пішов сніг; що більше ніків, то густіший", "!сніг"),
  CM("!сніжка", "кинути сніжку, раз на 20 с з ніка", "!сніжка"),
  CM("!нейтан", "покликати пса", "!нейтан"),
  CM("!нейтан сидіти | бігай | струсись", "пес виконує", "!нейтан сидіти"),
  CM("!геть нейтан", "прогнати: 3 голоси за 30 с, модератор одразу", "!геть нейтан"),
  CM("!дрон", "проліт дрона по кімнаті", "!дрон"),
  ...qs.get("mem") === "1" ? [CM("!пам'ятаю <текст>", "фраза на екрані, раз на 60 с з ніка", "!пам'ятаю привіт")] : [],
  { t: "h", l: "Модератори й стример" },
  CM("!камера <місце>", "диван, стіл, стелаж, двері, проєктор, кімната, нейтан, очима", "!камера диван"),
  CM("!обліт", "великий обліт кімнати", "!обліт"),
  CM("!стоп", "камера завмирає на місці, обліт теж; те саме, що !кам стоп або !заморозка", "!стоп"),
  /* dribne 2312 */
  CM("!крок вперед 5, вправо 5", "камера робить кроки; !рух працює так само", "!крок вперед 5, вправо 5", kamOk),
  CM("!кам стоп", "камера стоїть", "!кам стоп"),
  CM("!кам пуск", "камера знову вільна", "!кам пуск"),
  CM("!кам жива on | off", "легке зависання", "!кам жива on"),
  CM("!кам ліво | право | вгору | вниз | ближче | далі N", "повернути (градуси, типово 15); ближче й далі N×0,1 м, типово 0,5 м", "!кам ліво 15", kamOk),
  CM("!режим 1–7", "1 вільно, 2 обліт, 3 за Нейтаном, 4 очима, 5 коло, 6 панорама, 7 оберт 360", "!режим 1"),
  CM("!монітор N", "камера до монітора N", "!монітор 2", monOk),
  CM("!монітор", "наступний монітор", "!монітор", monOk),
  CM("!монітор назад", "повернутись від монітора", "!монітор назад", monOk),
  CM("!монітор N кліпи | чат | картка | гримні | авто", "що показує монітор N", "!монітор 2 авто", monOk),
  CM("!монітор N звук on | off", "звук монітора N", "!монітор 2 звук off", monOk),
  CM("!монітор всі звук on | off", "усі монітори з відео; off глушить і проєктор", "!монітор всі звук off", monOk),
  CM("!проєктор звук on | off", "звук кліпів на проєкторі", "!проєктор звук off", monOk),
  CM("!проєктор кліпи | чат | картка | авто", "що на проєкторі", "!проєктор авто", monOk),
  CM("!полотно картка | чат | авто", "що на проєкторі, без кліпів", "!полотно авто"),
  CM("!краєвид <слово>", "за вікном: " + (window.__krai && window.__krai.slova ? window.__krai.slova() : "двір, софія, кіт, кити, борщ, космос, фламінго, альпи, світанок, захід, шанхай, площа"), "!краєвид кіт", kraiOk),
  CM("!краєвид крінж", "випадковий із п'яти: кіт, кити, борщ, космос, фламінго", "!краєвид крінж", kraiOk),
  CM("!краєвид далі", "наступний краєвид", "!краєвид далі", kraiOk),
  CM("!день | !вечір | !ніч", "освітлення", "!вечір"),
  CM("!гірлянда on | off | колір", "гірлянда", "!гірлянда on"),
  CM("!стулка", "відчинити чи зачинити вікно", "!стулка"),
  CM("!струсни", "снігова куля", "!струсни"),
  CM("!сніг назавжди | стоп | 0–3 | авто", "скільки снігу", "!сніг авто"),
  CM("!сніг 4–100", "засипати кімнату: 100 найбільше, !сніг 0 прибирає", "!сніг 40"),
  CM("!сніг вікно | зверху", "звідки вітер у завірюху", "!сніг вікно"),
  CM("!нейтан диван | крісло | стрибай", "пес стрибає на місце", "!нейтан диван"),
  CM("!відлік on | off", "плашка до Нового року", "!відлік on"),
  CM("!фон ніч | темний | скло | #колір", "тло проєктора", "!фон ніч"),
  CM("!чат ліво | центр | право", "де чат в ефірі", "!чат центр"),
  CM("!чат- !чат+", "розмір чату", "!чат+"),
  CM("!команди", "список команд на екрані; !команди усі | модери | вимк міняє, хто керує", "!команди"),
  CM("!редагувати", "пересунути плашки; !редагувати скинути — місця як були", "!редагувати"),
  CM("!чат звук on | off", "звук повідомлень чату", "!чат звук off"),
  CM("!скинути", "усе як було", "!скинути"),
  { t: "info", l: "Клавіші: 1–4 камера, H сховати, кома відкриває це вікно." }
]]);
const ALIAS = { mod: "site", dog: "snow" };
let SPQ = "", H3 = null, SPI = null;
const spFlat = (list) => list.reduce((a, it) => a.concat(it.t === "fold" ? spFlat(it.items) : [it]), []);
const spNorm = (s) => String(s || "").toLowerCase().replace(/[ʼ’`´]/g, "'").replace(/\s+/g, " ").trim();
const spText = (it) => {
  let o = [];
  try {
    o = typeof it.o === "function" ? it.o() : it.o || [];
  } catch {
  }
  return spNorm([it.l, it.c, it.d, it.v].concat((it.b || []).map((x) => x[0]), o.map((x) => x[0])).join(" "));
};
const spFind = (q) => {
  const k = spNorm(q), rows = (list) => list.reduce((a, it) => it.t === "h" || it.ok && !it.ok() ? a : it.t === "fold" ? a.concat(rows(it.items)) : spText(it).includes(k) ? a.concat([it]) : a, []);
  return TABS.map((t) => [t[1], rows(t[3]())]).filter((x) => x[1].length);
};
function curMode() {
  return html.classList.contains("obs") || qs.get("obs") === "1" ? "obs" : qs.get("efir") === "1" ? "efir" : "room";
}
function setMode(v) {
  LS("sp_mode", v);
  const u = new URL(location.href);
  u.searchParams.delete("efir");
  u.searchParams.delete("obs");
  if (v === "efir") u.searchParams.set("efir", "1");
  if (v === "obs") u.searchParams.set("obs", "1");
  html.style.transition = "opacity .25s";
  html.style.opacity = 0;
  setTimeout(() => {
    location.href = u.toString();
  }, 260);
}
const FOLD = {}, LV = {};
let W = null, BODY = null, gear = null, cur = "mode", refresh = [];
const el = (tag, cls, h) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (h != null) e.innerHTML = h;
  return e;
};
function flash(b, ok) {
  b.classList.add(ok === false ? "bad" : "ok");
  setTimeout(() => b.classList.remove("ok", "bad"), 500);
}
function run(b, f) {
  let ok = true;
  try {
    const r = f();
    if (r === false) ok = false;
  } catch (e) {
    ok = false;
    LOGP.log.push("ERR " + e.message);
  }
  flash(b, ok);
}
function build() {
  BODY.innerHTML = "";
  refresh = [];
  let head = null;
  const addRows = (list) => {
    for (const it of list) {
      if (it.ok && !it.ok()) continue;
      if (it.t === "efir" && !efirOn()) continue;
      if (it.t === "h") {
        head = it.l;
        continue;
      }
      if (head) {
        BODY.appendChild(el("div", "spgh", head));
        head = null;
      }
      if (it.t === "fold") {
        const key = cur + ":" + it.l;
        const h = el("div", "spr fold");
        const fb = el("button", "spb", (FOLD[key] ? "▾ " : "▸ ") + it.l);
        fb.dataset.k = "fold:" + it.l;
        fb.setAttribute("aria-expanded", String(!!FOLD[key]));
        fb.onclick = () => {
          FOLD[key] = !FOLD[key];
          build();
        };
        h.appendChild(fb);
        BODY.appendChild(h);
        if (FOLD[key]) addRows(it.items);
        continue;
      }
      const row = el("div", "spr"), lab = el("div", "spl", "");
      const nm = el("span", "", it.l);
      lab.appendChild(nm);
      if (it.c) lab.appendChild(el("small", "", it.c));
      row.appendChild(lab);
      const ctl = el("div", "spc");
      if (it.t === "btn") {
        const b = el("button", "spb", it.v || "Натиснути");
        b.dataset.k = it.l;
        b.onclick = () => run(b, it.f);
        ctl.appendChild(b);
      } else if (it.t === "btns") {
        for (const [n, f, okf] of it.b) {
          if (okf && !okf()) continue;
          const b = el("button", "spb", n);
          b.dataset.k = it.l + ":" + n;
          b.onclick = () => run(b, () => {
            const r = f();
            if (r !== false && window.__zber) window.__zber.val(it, null, row);
            return r;
          });
          ctl.appendChild(b);
        }
      } else if (it.t === "tog" || it.t === "flag") {
        const b = el("button", "sps", "<i></i>");
        b.dataset.k = it.l;
        b.setAttribute("aria-label", it.l);
        const get = it.t === "tog" ? it.get : it.truth || (() => LV[it.n] != null ? LV[it.n] : flagGet(it.n, it.on, it.off));
        const set = it.t === "tog" ? it.set : it.live ? () => {
          const nv = !get();
          LV[it.n] = nv;
          window.__zber && window.__zber.flag(it.n, nv ? it.on : it.off, it);
          if (nv && !window.__neytan && qs.get(it.n) === "0") {
            urlSet(it.n, null);
            return L_().neytanLoad();
          }
          try {
            window.__live[it.live](nv);
          } catch (e) {
            LOGP.log.push("ERR live " + e.message);
            return false;
          }
        } : () => {
          const on = !get(), nv = on ? it.on : it.off != null ? it.off : null;
          window.__zber && window.__zber.flag(it.n, nv, it);
          if (FL[it.n]) {
            LV[it.n] = on;
            urlSet(it.n, nv);
            FL[it.n](on);
            return;
          }
          LV[it.n] = on;
          reloadWith(it.n, nv);
        };
        if (it.t === "flag" && !it.live && !FL[it.n]) lab.appendChild(el("small", "", "запитає про перезавантаження"));
        b.onclick = () => {
          run(b, set);
          setTimeout(upd, 150);
        };
        const upd = () => {
          let v = false;
          try {
            v = !!get();
          } catch {
          }
          b.classList.toggle("on", v);
          b.setAttribute("aria-pressed", String(v));
        };
        upd();
        refresh.push(upd);
        ctl.appendChild(b);
      } else if (it.t === "seg") {
        const g = el("div", "spg");
        const bs = it.o.map(([n, v]) => {
          const b = el("button", "", n);
          b.dataset.k = it.l + ":" + n;
          b.onclick = () => {
            run(b, () => {
              const r = it.set(v);
              if (r !== false && window.__zber) window.__zber.val(it, v, row);
              return r;
            });
            setTimeout(upd, 150);
          };
          g.appendChild(b);
          return [b, v];
        });
        const upd = () => {
          let c;
          try {
            c = it.get();
          } catch {
          }
          if (it.vis) bs.forEach(([b, v]) => {
            b.style.display = it.vis(v) ? "" : "none";
          });
          bs.forEach(([b, v]) => b.classList.toggle("on", it.has ? it.has(v) : c != null && String(c) === String(v)));
        };
        upd();
        refresh.push(upd);
        ctl.appendChild(g);
      } else if (it.t === "rng") {
        const r = el("input");
        r.type = "range";
        r.min = it.min;
        r.max = it.max;
        r.step = it.step;
        r.dataset.k = it.l;
        const upd = () => {
          try {
            if (document.activeElement !== r) r.value = it.get();
          } catch {
          }
        };
        upd();
        refresh.push(upd);
        r.oninput = () => {
          try {
            it.set(r.value);
            window.__zber && window.__zber.val(it, r.value, row);
          } catch (e) {
            LOGP.log.push("ERR " + e.message);
          }
        };
        ctl.appendChild(r);
      } else if (it.t === "tiles") {
        row.className = "spr sptr";
        const g = el("div", "sptg");
        const bs = it.o().map(([n, v, src]) => {
          const b = el("button", "sptl");
          b.type = "button";
          b.dataset.k = it.l + ":" + n;
          const im = el("img");
          im.alt = "";
          im.loading = "lazy";
          im.width = 240;
          im.height = 160;
          im.onerror = () => im.remove();
          im.src = src;
          b.appendChild(im);
          b.appendChild(el("span", "", n));
          b.onclick = () => {
            run(b, () => it.set(v));
            setTimeout(upd, 150);
          };
          g.appendChild(b);
          return [b, v];
        });
        const upd = () => {
          let c;
          try {
            c = it.get();
          } catch {
          }
          if (it.vis) bs.forEach(([b, v]) => {
            b.style.display = it.vis(v) ? "" : "none";
          });
          bs.forEach(([b, v]) => b.setAttribute("aria-pressed", String(c === v)));
        };
        upd();
        refresh.push(upd);
        ctl.appendChild(g);
        if (window.__krai && window.__krai.credits) ctl.appendChild(el("small", "spcr", window.__krai.credits));
      } else if (it.t === "color") {
        const r = el("input");
        r.type = "color";
        r.value = "#203050";
        r.dataset.k = it.l;
        r.onchange = () => it.set(r.value);
        ctl.appendChild(r);
      } else if (it.t === "memo") {
        const r = el("input", "spi");
        r.placeholder = "що запам'ятати (до 120 знаків)";
        r.maxLength = 120;
        const b = el("button", "spb", "показати");
        b.dataset.k = it.l;
        b.onclick = () => run(b, () => say("!пам'ятаю " + (r.value || "Привіт із тесту — це запис «пам'ятаю»")));
        nm.parentNode.appendChild(el("small", "", "Пишеш фразу, вона 8 с висить по центру екрана з ніком автора (!пам'ятаю <текст>, раз на 60 с з ніка)."));
        ctl.append(r, b);
      } else if (it.t === "jar") {
        let O = {};
        try {
          O = JSON.parse(LS("ef_jar") || "{}");
        } catch {
        }
        const mk = (ph, v, w) => {
          const r = el("input", "spi");
          r.placeholder = ph;
          r.value = v || "";
          r.style.width = w;
          return r;
        };
        const t1 = mk("підпис (Збір на ЗСУ)", O.title, "150px"), g1 = mk("ціль, ₴", O.goal, "80px"), u1 = mk("https://… посилання на банку", O.url, "190px");
        const b = el("button", "spb", "застосувати");
        b.dataset.k = it.l;
        b.onclick = () => run(b, () => {
          LS("ef_jar", JSON.stringify({ title: t1.value.trim(), goal: +g1.value || 0, url: u1.value.trim() }));
          if (window.__efirJar) window.__efirJar();
        });
        lab.appendChild(el("small", "", "QR з'являється лише коли задано справжнє посилання https://"));
        ctl.append(t1, g1, u1, b);
      } else if (it.t === "efir") {
        const b = el("button", "spb", "Запустити");
        b.dataset.k = it.l;
        const upd = () => {
          b.disabled = !efirOn();
          b.title = efirOn() ? "" : "лише в режимі Ефір 2×2";
        };
        upd();
        refresh.push(upd);
        b.onclick = () => run(b, () => window.__efir.key(it.k));
        ctl.appendChild(b);
        if (!efirOn()) lab.appendChild(el("small", "", "лише в режимі Ефір 2×2"));
      } else if (it.t === "code") {
        const r = el("input", "spi");
        r.readOnly = true;
        r.value = it.get();
        r.dataset.k = it.l;
        ctl.appendChild(r);
        refresh.push(() => {
          if (document.activeElement !== r) r.value = it.get();
        });
      } else if (it.t === "cmd") {
        row.className = "spr spcmd";
        nm.textContent = it.l;
        const d = el("small");
        d.textContent = it.d;
        lab.appendChild(d);
        const b = el("button", "spb", "спробувати");
        b.dataset.k = it.l;
        b.onclick = () => run(b, () => /^!(монітор|проєктор)/.test(it.say) ? msay(it.say) : say(it.say));
        ctl.appendChild(b);
      } else if (it.t === "info") {
        row.className = "spr info";
        row.innerHTML = it.l;
      }
      if (it.t !== "info") row.appendChild(ctl);
      BODY.appendChild(row);
    }
  };
  const tab = TABS.find((t) => t[0] === cur) || TABS[0];
  if (H3) H3.textContent = spNorm(SPQ) ? "Пошук" : tab[1];
  if (!spNorm(SPQ) && tab[0] === "site") KARTA.probe();
  if (!spNorm(SPQ)) return addRows(tab[3]());
  const found = spFind(SPQ);
  for (const [name, rows] of found) {
    head = name;
    addRows(rows);
  }
  if (!found.length) BODY.appendChild(el("div", "spr info", "Нічого не знайшлось"));
}
function open(tab) {
  if (tab) cur = ALIAS[tab] || tab;
  SPQ = "";
  if (SPI) SPI.value = "";
  if (!W) return;
  W.classList.add("on");
  mount();
  document.querySelectorAll("#spW .spt button").forEach((b) => {
    b.classList.toggle("on", b.dataset.t === cur);
    b.setAttribute("aria-pressed", String(b.dataset.t === cur));
  });
  build();
}
function close() {
  W && W.classList.remove("on");
}
function mount() {
  const root = html.classList.contains("efir") && document.getElementById("efir") || document.body;
  if (W && W.parentNode !== root) {
    root.appendChild(W);
    root.appendChild(gear);
  }
  if (html.classList.contains("efir")) gear.style.display = "";
  fit(root);
}
function fit(root) {
  if (!W || !W.style) return;
  const r = root !== document.body && root.getBoundingClientRect ? root.getBoundingClientRect() : null, s = r ? r.width / 1920 : 1, on = !!r && r.width >= 640 && s < 0.92;
  W.style.zoom = on ? String(1 / s) : "";
  W.style.width = on ? Math.min(660, r.width - 32) + "px" : "";
  const bar = on ? document.getElementById("bar") : null, br = bar && bar.getBoundingClientRect ? bar.getBoundingClientRect() : null, niz = !on ? 0 : br && br.height ? Math.min(br.top - 8, r.bottom - 16) : r.bottom - 16;
  W.style.height = on ? Math.min(640, niz - r.top - 64) + "px" : "";
}
function init() {
  if (!document.querySelector("link[rel~=icon]")) {
    const l = document.createElement("link");
    l.rel = "icon";
    l.href = "data:,";
    document.head.appendChild(l);
  }
  const css = el("style", "", `
html:not(.ui-off):not(.lock) body:has(#spW.on) #krToast{top:6px;bottom:auto;width:max-content;max-width:calc(100% - 24px);box-sizing:border-box;padding-top:8px;padding-bottom:8px}
#spW .sph{min-height:0}@media (max-width:640px){#spW{box-sizing:border-box}}@media (pointer:fine){#spW .spc,#spW .spc .spg{gap:7px}}
@media (pointer:coarse){#spW .spb,#spW .spg button{min-height:44px;min-width:44px}#spW input.spq,#spW input.spi{min-height:44px}#spW input[type=range]{height:44px}#spW.on .spx{width:44px;height:44px;right:4px;top:4px}#spW .sps::after{content:'';position:absolute;inset:-11px -3px}}#spW .sps.on{background:rgba(255,154,46,.16);border-color:#ff9a2e!important}@media (pointer:coarse) and (min-width:641px){#spW .spc,#spW .spc .spg{gap:6px}#spW .spc .spg button{padding-left:11px;padding-right:11px}}@media (max-width:640px){html body #krToast{white-space:normal;width:max-content;max-width:calc(100% - 24px);box-sizing:border-box;text-align:center;overflow-wrap:anywhere;border-radius:22px}}
@media (max-width:640px){#spW .spc input[type=range]{flex:1 1 150px;width:auto;min-width:0}}
#spG{position:fixed;right:16px;top:16px;z-index:60;width:40px;height:40px;border-radius:50%;display:grid;place-items:center;color:rgba(240,228,207,.7);background:rgba(30,20,14,.42);border:1px solid rgba(240,228,207,.1);backdrop-filter:blur(16px) saturate(1.15);-webkit-backdrop-filter:blur(16px) saturate(1.15);cursor:pointer;opacity:.0;transition:opacity .2s,color .2s}
#spG svg{width:20px;height:20px}html:not(.obs):not(.ui-off):not(.efir) #spG,.efir #spG{opacity:.55}#spG:hover{opacity:1!important;color:#fff}.obs #spG,.ui-off #spG{display:none!important}
#spB{width:44px;height:44px;border-radius:50%;display:grid;place-items:center;color:rgba(240,228,207,.62);cursor:pointer}#spB svg{width:22px;height:22px;fill:none;stroke:currentColor;stroke-width:1.6;stroke-linecap:round;stroke-linejoin:round}#spB:hover{color:#fff}
#spW{position:fixed;z-index:70;right:16px;top:64px;width:min(660px,calc(100vw - 32px));height:min(640px,calc(100vh - 96px));display:none;flex-direction:row;border-radius:22px;background:linear-gradient(145deg,rgba(40,30,24,.72),rgba(22,16,12,.78));border:1px solid rgba(240,228,207,.14);box-shadow:0 18px 60px rgba(0,0,0,.45),inset 0 1px 0 rgba(255,255,255,.08);backdrop-filter:blur(28px) saturate(1.3);-webkit-backdrop-filter:blur(28px) saturate(1.3);color:#f0e4cf;font:500 13px/1.35 system-ui,-apple-system,sans-serif;overflow:hidden;pointer-events:auto}
#spW.on{display:flex}.ui-off #spW{display:none!important}
#spW .spt{display:flex;flex-direction:column;gap:2px;padding:10px 8px;border-right:1px solid rgba(240,228,207,.08);overflow-y:auto;flex:0 0 150px;box-sizing:border-box}
#spW .spt button{width:100%;min-height:44px;border-radius:14px;display:flex;align-items:center;gap:10px;padding:0 10px;color:rgba(240,228,207,.55);font-size:13px;line-height:1.2;text-align:left;flex:none}#spW .spt svg{width:20px;height:20px;flex:none}#spW .spt button.on{background:rgba(240,228,207,.12);color:#fff}#spW .spt button:hover{color:#fff}
#spW .sph{flex:1;display:flex;flex-direction:column;min-width:0}#spW .spx{position:absolute;right:10px;top:10px;width:32px;height:32px;border-radius:50%;display:grid;place-items:center;color:rgba(240,228,207,.6)}#spW .spx svg{width:18px;height:18px}#spW .spx:hover{color:#fff;background:rgba(240,228,207,.1)}
#spW .sptop{display:flex;align-items:center;gap:10px;padding:10px 52px 6px 18px}#spW input.spq{width:170px;box-sizing:border-box;background:rgba(0,0,0,.28);border:1px solid rgba(240,228,207,.12);border-radius:10px;color:inherit;padding:6px 10px;font:inherit;font-size:13px}
#spW h3{flex:1;min-width:0;margin:0;padding:6px 0;font:700 15px system-ui;letter-spacing:.02em}#spW .spy{flex:1;min-height:0;overflow-y:auto;-webkit-overflow-scrolling:touch;overscroll-behavior:contain;touch-action:pan-y;padding:4px 14px 16px}
.spr{display:flex;align-items:center;justify-content:flex-start;gap:12px;padding:8px 4px;flex-wrap:wrap}.spgh{padding:0 4px 2px;margin-top:14px;font-size:11.5px;font-weight:700;letter-spacing:.04em;color:rgba(240,228,207,.66)}.spgh:not(:first-child){border-top:1px solid rgba(240,228,207,.1);padding-top:12px}.spgh:first-child{margin-top:4px}
.spr.spcmd{flex-wrap:nowrap}.spr.spcmd .spl{flex:1 1 auto;min-width:0}.spr.spcmd .spl span{font:600 12.5px ui-monospace,SFMono-Regular,Menlo,monospace;overflow-wrap:anywhere}.spr.spcmd .spc{flex:0 0 auto}#spW .spcmd .spb{padding:5px 10px;font-size:11.5px}.spr.info{display:block;color:rgba(240,228,207,.7);font-size:12.5px}
.spl{display:flex;flex-direction:column;flex:0 0 112px;min-width:0;font-weight:600;font-size:13px}.spl small{color:rgba(240,228,207,.38);font-size:10.5px;margin-top:1px;max-width:100%}.spl em{font-style:normal;color:rgba(240,228,207,.35);font-size:11px}
.spc{display:flex;gap:8px;flex-wrap:wrap;justify-content:flex-start;align-items:center;flex:1 1 220px;min-width:0}
#spW button{font:inherit;color:inherit;background:none;border:0;cursor:pointer;padding:0}
#spW .spb,#spW .spg button{padding:7px 13px;border-radius:999px;background:rgba(240,228,207,.07);border:1px solid rgba(240,228,207,.2);font-size:13px;line-height:1.1;white-space:nowrap}#spW .spb:hover,#spW .spg button:hover{background:rgba(240,228,207,.16)}#spW .spb:disabled{opacity:.35;cursor:default}
.spg{display:flex;gap:8px;flex-wrap:wrap;justify-content:flex-start}#spW .spg button.on{background:rgba(255,154,46,.16);color:#fff;font-weight:700;border-color:#ff9a2e}
.sps{width:40px;height:24px;border-radius:999px;background:rgba(0,0,0,.35);position:relative;border:1px solid rgba(240,228,207,.12)!important;transition:background .2s}.sps i{position:absolute;left:2px;top:2px;width:18px;height:18px;border-radius:50%;background:#cbbfa8;transition:transform .2s,background .2s}.sps.on{background:rgba(220,160,60,.6)}.sps.on i{transform:translateX(16px);background:#fff}
.spb.ok,.sps.ok,.spg .ok{outline:1px solid #7ad07a}.spb.bad,.sps.bad,.spg .bad{outline:1px solid #e06060}
#spW input[type=range]{width:150px;accent-color:#dca03c}#spW input.spi{background:rgba(0,0,0,.28);border:1px solid rgba(240,228,207,.12);border-radius:10px;color:inherit;padding:6px 9px;font:inherit;font-size:12px;width:190px}
@media (max-width:640px){#spW{left:0;right:0;top:auto;bottom:0;width:100%;height:92vh;border-radius:22px 22px 0 0;flex-direction:column}#spW .spt{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:4px;border-right:0;border-bottom:1px solid rgba(240,228,207,.08);overflow:visible;padding:8px 48px 6px 8px;flex:none}#spW .spt button{flex-direction:column;justify-content:center;gap:3px;min-height:50px;padding:4px 2px;font-size:11px;line-height:1.1;text-align:center}#spW .sptop{flex-direction:column;align-items:stretch;padding:8px 14px 4px}#spW input.spq{width:100%;font-size:16px}#spW h3{padding:0}.spc{max-width:100%;justify-content:flex-start}.spl{min-width:100%}#spG{top:10px;right:10px}}
.spr.sptr .spl{flex:1 1 100%}.spr.sptr .spc{flex:1 1 100%;flex-wrap:wrap}.spcr{display:block;width:100%;min-width:0;overflow-wrap:anywhere;font-size:10.5px;line-height:1.4;opacity:.65}.spcr a{color:inherit;text-decoration:underline}.sptg{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px;width:100%}
#spW .sptl{display:flex;flex-direction:column;gap:4px;min-width:0;padding:4px;border-radius:var(--ui-r-s,16px);background:rgba(240,228,207,.07);border:2px solid rgba(240,228,207,.12);font-size:12px;line-height:1.2;text-align:center}
#spW .sptl:hover{background:rgba(240,228,207,.16)}#spW .sptl:focus-visible{outline:2px solid var(--ui-acc,#ffbf6b);outline-offset:2px}
#spW .sptl[aria-pressed=true]{border-color:var(--ui-acc-d,#ff9a2e);background:rgba(255,154,46,.16);color:#fff;font-weight:700}
.sptl img{display:block;width:100%;height:auto;aspect-ratio:3/2;object-fit:cover;border-radius:10px}
@media (max-width:640px){.sptg{grid-template-columns:repeat(3,minmax(0,1fr))}}
/* команди з екрана прибрано: вони у вікні налаштувань (в OBS лишаються) */
html:not(.obs) #hud .tog,html:not(.obs) #hud .rail,html:not(.obs) #hud .rail~.nt,html:not(.obs) #hud .nt:not(:last-child){display:none!important}#kmode{display:none!important}
@media (max-width:640px){#nyhint{font-size:11px!important;padding:3px 9px!important;transform:scale(.8);transform-origin:left top}#bar{bottom:calc(10px + env(safe-area-inset-bottom))!important;max-width:94vw}}
#kcam{width:34px;height:34px;padding:0!important;display:grid!important;place-items:center;border-radius:50%!important}#kcam b{font-size:0!important;display:grid;place-items:center}#kcam svg{width:18px;height:18px}
/* око замість «Показати інтерфейс» */
#uiback{display:none!important}#bD1,#bD2,#bD3,#bD4{display:none!important}
#uiEye{position:fixed;right:18px;bottom:18px;z-index:80;width:44px;height:44px;border-radius:50%;display:none;place-items:center;color:rgba(240,228,207,.85);background:rgba(30,20,14,.55);border:1px solid rgba(240,228,207,.12);backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px);opacity:0;pointer-events:none;transition:opacity .2s;cursor:pointer}#uiEye svg{width:22px;height:22px}
.ui-off:not(.obs) #uiEye{display:grid}.ui-off #uiEye.on{opacity:1;pointer-events:auto}.ui-off.idle-c,.ui-off.idle-c *{cursor:none!important}
`);
  document.head.appendChild(css);
  gear = el("button", "", I.gear);
  gear.id = "spG";
  gear.type = "button";
  gear.title = "Налаштування (,)";
  gear.setAttribute("aria-label", "Налаштування");
  gear.onclick = (e) => {
    e.stopPropagation();
    W.classList.contains("on") ? close() : open();
  };
  W = el("div");
  W.id = "spW";
  W.setAttribute("role", "dialog");
  W.setAttribute("aria-label", "Налаштування");
  const tabs = el("div", "spt");
  for (const [id, n, svg] of TABS) {
    const b = el("button", "", svg + "<span>" + n + "</span>");
    b.type = "button";
    b.dataset.t = id;
    b.title = n;
    b.setAttribute("aria-pressed", "false");
    b.setAttribute("aria-label", n);
    b.onclick = () => {
      cur = id;
      open();
    };
    tabs.appendChild(b);
  }
  const hd = el("div", "sph");
  const top = el("div", "sptop");
  H3 = el("h3", "", "Камера");
  SPI = el("input", "spq");
  SPI.type = "search";
  SPI.placeholder = "Пошук";
  SPI.setAttribute("aria-label", "Пошук у налаштуваннях");
  SPI.oninput = () => {
    SPQ = SPI.value;
    build();
    BODY.scrollTop = 0;
  };
  SPI.onkeydown = (e) => {
    e.stopPropagation();
    if (e.key !== "Escape") return;
    e.preventDefault();
    if (SPI.value) {
      SPI.value = SPQ = "";
      build();
    } else close();
  };
  SPI.onkeyup = SPI.onkeypress = (e) => e.stopPropagation();
  top.append(H3, SPI);
  BODY = el("div", "spy");
  const x = el("button", "spx", I.x);
  x.title = "Закрити";
  x.onclick = close;
  hd.append(top, BODY);
  W.append(tabs, hd, x);
  document.body.append(W);
  if (!document.getElementById("bar")) document.body.append(gear);
  const bar = document.getElementById("bar");
  if (bar) {
    const b = el("button", "", I.gear);
    b.id = "spB";
    b.type = "button";
    b.title = "Налаштування";
    b.setAttribute("aria-label", "Налаштування");
    b.onclick = () => W.classList.contains("on") ? close() : open();
    bar.insertBefore(b, document.getElementById("bHide"));
    gear.style.display = "none";
    const mv = el("button", "sc", '<svg viewBox="0 0 24 24"><rect x="3.5" y="3.5" width="17" height="17" rx="2"/><path d="M12 7v10M7 12h10M10.2 8.8L12 7l1.8 1.8M10.2 15.2L12 17l1.8-1.8M8.8 10.2L7 12l1.8 1.8M15.2 10.2L17 12l-1.8 1.8"/></svg>');
    mv.id = "spE";
    mv.type = "button";
    mv.title = "Пересунути вікна";
    mv.setAttribute("aria-label", "Пересунути вікна");
    mv.setAttribute("aria-pressed", "false");
    bar.insertBefore(mv, document.getElementById("bHide"));
    let mvAt = 0;
    mv.onclick = (e) => {
      e.stopPropagation();
      if (Date.now() - mvAt < 700) return;
      close();
      if (window.__layEdit) window.__layEdit();
    };
    addEventListener("pointerdown", (e) => {
      if (!html.classList.contains("kr-edit")) return;
      const q = mv.getBoundingClientRect();
      if (!q.width || e.clientX < q.left || e.clientX > q.right || e.clientY < q.top || e.clientY > q.bottom) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      mvAt = Date.now();
      window.__layEdit(false);
    }, true);
    new MutationObserver(() => {
      const on = html.classList.contains("kr-edit");
      if (mv.classList.contains("on") !== on) {
        mv.classList.toggle("on", on);
        mv.setAttribute("aria-pressed", String(on));
      }
    }).observe(html, { attributes: true, attributeFilter: ["class"] });
  }
  addEventListener("keydown", (e) => {
    if (e.target && /INPUT|TEXTAREA/.test(e.target.tagName) && e.target.type !== "range") return;
    if (e.key === ",") {
      W.classList.contains("on") ? close() : open();
    } else if (e.key === "Escape") {
      if (W.classList.contains("on")) close();
      else if (html.classList.contains("ui-off")) window.dispatchEvent(new KeyboardEvent("keydown", { code: "KeyH", key: "h" }));
    }
  });
  document.addEventListener("pointerdown", (e) => {
    if (W.classList.contains("on") && !W.contains(e.target) && !gear.contains(e.target) && !(e.target.closest && e.target.closest("#spB"))) close();
  }, true);
  setInterval(() => {
    mount();
    if (W.classList.contains("on")) refresh.forEach((f) => {
      try {
        f();
      } catch {
      }
    });
  }, 600);
  const eye = el("button", "", I.eye);
  eye.id = "uiEye";
  eye.type = "button";
  eye.title = "Показати інтерфейс (H)";
  eye.setAttribute("aria-label", "Показати інтерфейс");
  document.body.appendChild(eye);
  eye.onclick = (e) => {
    e.stopPropagation();
    window.dispatchEvent(new KeyboardEvent("keydown", { code: "KeyH", key: "h" }));
  };
  let hov = false, tm = 0;
  eye.onmouseenter = () => {
    hov = true;
  };
  eye.onmouseleave = () => {
    hov = false;
    wake(false);
  };
  const wake = (show) => {
    clearTimeout(tm);
    if (html.classList.contains("idle-c")) html.classList.remove("idle-c");
    if (show) eye.classList.add("on");
    tm = setTimeout(() => {
      if (!hov) {
        eye.classList.remove("on");
        html.classList.add("idle-c");
      } else wake(false);
    }, 2e3);
  };
  const zone = (y) => y < innerHeight * 0.15 || y > innerHeight * 0.85;
  addEventListener("pointermove", (e) => {
    if (!html.classList.contains("ui-off")) return;
    wake(e.pointerType === "touch" || zone(e.clientY));
  }, { passive: true });
  addEventListener("pointerdown", (e) => {
    if (html.classList.contains("ui-off")) wake(true);
  }, { passive: true });
  let wasOff = html.classList.contains("ui-off");
  new MutationObserver(() => {
    const off = html.classList.contains("ui-off");
    if (off === wasOff) return;
    wasOff = off;
    if (!off) {
      eye.classList.remove("on");
      html.classList.remove("idle-c");
    } else wake(true);
  }).observe(html, { attributes: true, attributeFilter: ["class"] });
  setInterval(() => {
    const k = document.getElementById("kcam"), cm = window.__camMode;
    if (!k || !cm) return;
    const m = cm.get();
    if (k.dataset.m != m) {
      k.dataset.m = m;
      const nm = cm.list ? cm.list()[m] || "" : "";
      k.innerHTML = "<b>" + ([0, I.free, I.orbit, I.follow, I.eyes][m] || I.cam) + "</b>";
      k.title = "Камера: " + nm + " (клавіші 1 2 3 4)";
    }
  }, 400);
  try {
    localStorage.removeItem("sp_mode");
  } catch {
  }
  const sm = null;
  if (sm && sm !== "room" && !qs.has("efir") && !qs.has("obs") && !qs.has("pose") && !qs.has("test") && !qs.has("noer")) setMode(sm);
  try {
    cur = "cam";
    build();
    const so = sessionStorage.getItem("sp_open");
    if (so) {
      sessionStorage.removeItem("sp_open");
      setTimeout(() => open(so), 600);
    }
  } catch (e) {
    LOGP.log.push("ERR prebuild " + e.message);
  }
  {
    const bq = document.getElementById("bQ");
    if (bq) {
      bq.title = "Якість картинки: A — авто, L — низька, H — висока";
      bq.setAttribute("aria-label", bq.title);
    }
  }
  {
    let moved = false;
    addEventListener("pointermove", () => {
      moved = true;
    }, { once: true });
    const iv = setInterval(() => {
      if (html.classList.contains("ready")) {
        clearInterval(iv);
        if (!moved) {
          html.classList.add("ui-on");
          setTimeout(() => {
            if (!moved) html.classList.remove("ui-on");
          }, 4e3);
        }
      }
    }, 300);
  }
  {
    const L = window.__live = window.__live || {};
    L.neytan = (on) => {
      const N = window.__neytan;
      if (!N || !N.root) return;
      if (!N.off) {
        N.root.visible = !!on;
        return;
      }
      if (!on) {
        if (!N.__hid) {
          N.__hid = 1;
          N.__was = N.root.visible;
        }
        N.off(true);
      } else if (N.__hid) {
        N.__hid = 0;
        N.off(false);
        N.root.visible = N.__was;
      }
    };
    L.door3d = (on) => {
      const g = window.__door && window.__door.D && window.__door.D.group;
      if (g) g.visible = !!on;
    };
  }
  window.__tp.flags = spFlat(TABS.flatMap((t) => t[3]())).filter((i) => i.t === "flag").map((i) => ({ l: i.l, n: i.n, on: i.on, off: i.off }));
  window.__zber && window.__zber.restore(() => TABS.flatMap((t) => t[3]()));
  window.__tp.open = open;
  window.__tp.close = close;
  window.__tp.tabs = TABS.map((t) => t[0]);
  window.__tp.say = say;
}
function initTestpanel() {
  if (document.body) init();
  else addEventListener("DOMContentLoaded", init);
}
setInterval(() => {
  const w = document.getElementById("spW");
  if (w && !w._tm) {
    w._tm = 1;
    for (const ev of ["touchstart", "touchmove", "wheel"]) w.addEventListener(ev, (e) => e.stopPropagation(), { passive: true });
  }
}, 1e3);
export {
  initTestpanel
};
