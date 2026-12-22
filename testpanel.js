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
const reloadWith = (n, v) => {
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
const CAMN = [["диван", "!камера диван"], ["стіл", "!камера стіл"], ["стелаж", "!камера стелаж"], ["двері", "!камера двері"], ["екран", "!камера екран"], ["кімната", "!камера кімната"]];
const ecfg = () => {
  const o = { show: 1, w: 1, h: 10, sz: 1, proj: 0 };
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
const efirOn = () => !!(window.__efir && html.classList.contains("efir"));
const TABS = [
  ["cam", "Камера", I.cam, () => [
    { t: "seg", l: "Камера", o: [["Вільно", 1], ["Обліт", 2], ["За Нейтаном", 3], ["Очима Нейтана", 4]], get: () => window.__camMode && window.__camMode.get(), set: (v) => window.__camMode.set(v), c: "1 2 3 4" },
    { t: "btns", l: "Показати", b: [["вид зверху", () => {
      close();
      return import("./topview.js?v=1").then((m) => m.on());
    }]], c: "Esc — назад" },
    { t: "btns", l: "Огляд з місця", b: CAMN.map(([n, c]) => [n, () => say(c)]), c: "!камера" },
    { t: "btns", l: "Польоти", b: [["проліт", () => document.getElementById("bD1").click(), () => !!document.getElementById("bD1")], ["розворот", () => document.getElementById("bD2").click(), () => !!document.getElementById("bD2")], ["обліт столу", () => document.getElementById("bD3").click(), () => !!document.getElementById("bD3")], ["великий обліт", () => say("!обліт")], ["назад", () => document.getElementById("bD4").click(), () => !!document.getElementById("bD4")], ["зупинити", () => say("!стоп")]], c: "!дрон !обліт" },
    { t: "flag", l: "Тур-автопілот у простої", n: "tour", on: "1", off: "0" },
    { t: "rng", l: "Кут огляду", min: 35, max: 90, step: 1, get: () => Math.round(window.__app.camera.fov), set: (v) => window.__setFov && window.__setFov(+v), c: "" }
  ]],
  ["scene", "Сцена", I.scene, () => [
    /* mood0 19.12: блок «Настрій» прибрано */
    { t: "seg", l: "Освітлення", o: [["День", 0], ["Вечір", 1], ["Ніч", 2]], get: () => window.__light ? window.__light.NAMES.indexOf(window.__light.state) : 0, set: (v) => window.__light && window.__light.set(+v), c: "!день !вечір !ніч !світло" },
    { t: "tog", l: "Гірлянда", get: () => !!kst().girOn, set: () => {
      const on = !!kst().girOn;
      say(on ? "!гірлянда off" : "!гірлянда on");
    }, c: "!гірлянда" },
    { t: "btns", ok: () => !!window.__vikno20, l: "Стулка вікна", b: [["відкрити", () => window.__vikno20 && window.__vikno20.set(true)], ["закрити", () => window.__vikno20 && window.__vikno20.set(false)]], c: "!стулка" },
    { t: "btns", l: "Сніг", b: [["пішов сніг", () => say("!сніг")], ["назавжди", () => say("!сніг назавжди")], ["стоп", () => say("!сніг стоп")], ["струсити", () => say("!струсни")], ["кинути сніжку", () => say("!сніжка")]], c: "!сніг !сніжка" },
    { t: "btns", ok: () => !!(window.__ny && window.__ny.bliz), l: "Завірюха", b: [["завірюха", () => window.__ny && window.__ny.bliz(true)], ["тане", () => window.__ny && window.__ny.bliz(false)], ["прибрати", () => window.__ny && window.__ny.blizReset()], ["вітер: вікно", () => window.__ny && window.__ny.blizWind(1)], ["вітер: зверху", () => window.__ny && window.__ny.blizWind(0)]], c: "сніг по пояс, камера над ним" },
    { t: "rng", l: "Сніг: мало … завал", min: 0, max: 100, step: 1, get: () => {
      try {
        return window.__ny.snowAmount();
      } catch {
        return 50;
      }
    }, set: (v) => {
      try {
        window.__ny.snowAmount(+v);
      } catch {
      }
    }, c: "0 — майже нічого, 50 — звичайно, 100 — завал (до 60 см)" },
    { t: "rng", l: "Сніг: рівень", min: 0, max: 3, step: 1, get: () => {
      try {
        return window.__ny.level();
      } catch {
        return 0;
      }
    }, set: (v) => {
      try {
        window.__ny.set(+v);
      } catch {
      }
    }, c: "" },
    { t: "flag", l: "Вогонь", n: "fire", on: "1" },
    /* prybyr2: прибрано пункти, що не працюють під Atlas: туман, піаніно, пил, промінь, 3D-двері, монітори, кнопки дверей (?fog=1 ?piano=1 ?cine ?door3d=1 ?mon=1 лишаються для розробника) */
    { t: "flag", l: "3D-вікно", n: "v3d", on: "1", off: "0" },
    { t: "btns", ok: () => !!window.__vikno && new URLSearchParams(location.search).get("tram") === "1", l: "Вікно", b: [["трамвай", () => window.__vikno && window.__vikno.tram()]], c: "" }
  ]],
  ["dog", "Нейтан", I.dog, () => [
    { t: "btns", l: "Команди", b: [["покликати", () => say("!нейтан")], ["на диван", () => say("!нейтан диван")], ["у крісло", () => say("!нейтан крісло")], ["стрибнути", () => say("!нейтан стрибай")], ["прогнати", () => say("!геть нейтан")]], c: "!нейтан" },
    { t: "flag", l: "Показувати в кімнаті", n: "neytan", on: "1", off: "0", live: "neytan", truth: () => !!(window.__neytan && window.__neytan.root && window.__neytan.root.visible) }
  ]],
  ["ev", "Ефір", I.ev, () => [
    { t: "memo", ok: () => new URLSearchParams(location.search).get("mem") === "1", l: "Запис «пам'ятаю»" },
    { t: "btn", l: "Повідомлення в чат", v: "Надіслати", f: () => {
      const t = ["привіт!", "який кльовий кабінет", "Нейтан красунчик", "!сніжка"][Math.random() * 4 | 0];
      (window.__addMsg || (() => {
      }))(nick(), t, { color: "#" + (Math.random() * 16777215 | 0).toString(16).padStart(6, "0") });
    }, c: "" },
    { t: "jar", l: "Збір у банці" },
    { t: "flag", l: "Лічильник підписників", n: "subs", on: "1" },
    { t: "flag", l: "Підпис-бренд", n: "brand", on: "1" },
    { t: "efir", l: "Донат у банку", k: "1" },
    { t: "efir", l: "Підписка", k: "2" },
    { t: "efir", l: "Гіфт 5 сабів", k: "3" },
    { t: "efir", l: "Рейд", k: "4" },
    { t: "efir", l: "Мані трейн", k: "5" }
  ]],
  ["chat", "Чат", I.chat, () => [
    { t: "seg", l: "Команди з чату", o: [["Усі", "all"], ["Лише модери", "mods"], ["Вимкнено", "off"]], get: () => window.__cmdMode && window.__cmdMode.get(), set: (v) => window.__cmdMode && window.__cmdMode.set(v), c: "!команди усі | модери | вимк" },
    { t: "tog", ok: efirOn, l: "Наш чат в ефірі", get: () => !!ecfg().show, set: () => esave("show", ecfg().show ? 0 : 1), c: "вимкни, якщо лишаєте свій Twitch-чат" },
    { t: "seg", ok: efirOn, l: "Ширина", o: [["Вузький", 0], ["Середній", 1], ["Широкий", 2]], get: () => ecfg().w, set: (v) => esave("w", v), c: "" },
    { t: "seg", ok: efirOn, l: "Висота", o: [["6 рядків", 6], ["10", 10], ["14", 14], ["20", 20]], get: () => ecfg().h, set: (v) => esave("h", v), c: "" },
    { t: "seg", ok: efirOn, l: "Текст", o: [["Менший", 0], ["Звичайний", 1], ["Більший", 2]], get: () => ecfg().sz, set: (v) => esave("sz", v), c: "" },
    { t: "tog", l: "Чат на проектор", get: () => !!ecfg().proj, set: () => {
      const v = ecfg().proj ? 0 : 1;
      esave("proj", v);
      say(v ? "!полотно чат" : "!полотно авто");
    }, c: "!полотно чат" },
    { t: "tog", ok: () => !!window.__setNyr, l: "Відлік до Нового року", get: () => !!(window.__nyr && window.__nyr.on), set: () => window.__setNyr(!window.__nyr.on), c: "!відлік on | off" },
    /* k32c */
    { t: "tog", l: "Гримні на моніторі", get: () => {
      const p = qs.get("ek_hrymni");
      return p === "1" || p !== "0" && LS("ek_mon2") === "hrymni";
    }, set: () => {
      const p = qs.get("ek_hrymni"), on = p === "1" || p !== "0" && LS("ek_mon2") === "hrymni";
      LS("ek_mon2", on ? "chat2" : "hrymni");
      const u = new URL(location.href);
      u.searchParams.delete("ek_hrymni");
      location.href = u.href;
    }, c: "замість чату" },
    { t: "tog", l: "Тестовий чат (заглушка)", get: () => !!(window.__chatStub && window.__chatStub.on), set: () => import("./chat_zaglushka.js?v=1").then((m) => m.toggle()), c: "вигадані повідомлення для перевірки вигляду; у Twitch нічого не шле" }
  ]],
  ["mod", "Модератор", I.info, () => [
    { t: "btns", l: "Розмір чату", b: [["менше", () => say("!чат-")], ["більше", () => say("!чат+")]], c: "!чат- !чат+" },
    { t: "seg", l: "Де чат", o: [["Ліво", "ліво"], ["Центр", "центр"], ["Право", "право"]], get: () => null, set: (v) => say("!чат " + v), c: "!чат" },
    { t: "fold", l: "Екран: вигляд", items: [
      { t: "seg", l: "Тема", o: [["Темна", "темний"], ["Ніч", "ніч"], ["Прозора", "скло"]], get: () => (kst().bg || {}).m, set: (v) => say("!фон " + v), c: "!фон" },
      { t: "color", l: "Свій колір фону", set: (v) => say("!фон " + v), c: "!фон #hex" },
      { t: "rng", l: "Розмір шрифту чату", min: 0.6, max: 2, step: 0.1, get: () => window.__chatKk || 1, set: (v) => {
        window.__chatKk = +v;
        window.__chatScale && window.__chatScale(+v);
      }, c: "" },
      { t: "flag", l: "Сховати аватарку на картці", n: "noavatar", on: "1" }
    ] },
    { t: "seg", l: "Полотно", o: [["Картка", "картка"], ["Чат", "чат"], ["Авто", "авто"]], get: () => ({ картка: "картка", чат: "чат", авто: "авто" })[kst().canvas] || kst().canvas, set: (v) => say("!полотно " + v), c: "!полотно" },
    { t: "btns", l: "Розкладка", b: [["редагувати", () => {
      close();
      say("!редагувати");
    }], ["скинути", () => say("!скинути")]], c: "!редагувати" },
    { t: "tog", l: "Звук сайту", get: () => LS("sp_snd") === "1" || qs.get("snd") === "1", set: () => {
      LS("sp_snd", LS("sp_snd") === "1" ? "0" : "1");
      reloadWith("snd", LS("sp_snd") === "1" ? "1" : "0");
    }, c: "↻", rl: 1 },
    { t: "seg", l: "Якість", o: [["Низька", "low"], ["Авто", "auto"], ["Висока", "high"]], get: () => {
      if (qs.get("q") === "low" || qs.get("low") === "1") return "low";
      if (qs.get("q") === "high") return "high";
      try {
        return localStorage.getItem("tq") || "auto";
      } catch {
        return "auto";
      }
    }, set: (v) => {
      try {
        localStorage.setItem("tq", v);
        localStorage.removeItem("hi_try");
      } catch {
      }
      reloadWith("q", null);
    }, c: "↻", rl: 1 },
    { t: "flag", l: "Лічильник fps", n: "fps", on: "1" },
    { t: "fold", l: "Службове", items: [{ t: "flag", l: "Безпечна зона (затемнення країв)", n: "safe", on: "1" }, { t: "flag", l: "Клавіші команд на екрані", n: "keys", on: "1" }, { t: "flag", l: "Глядачі (viewers)", n: "viewers", on: "1" }, { t: "flag", l: "Автоматична черга (autoq)", n: "autoq", on: "1" }] },
    { t: "btn", l: "Повний екран", v: "Увімк/вимк", f: () => {
      document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen().catch(() => {
      });
    } },
    { t: "btn", l: "Посилання для OBS", v: "Копіювати", f: () => {
      const u = new URL(location.href);
      ["scene", "efir", "lock", "obs"].forEach((k) => u.searchParams.delete(k));
      u.searchParams.set("scene", document.documentElement.classList.contains("efir") ? "efir2" : "room");
      u.searchParams.set("lock", "1");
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
      alert("Скопійовано. Додай як Browser Source 1920×1080:\n" + t);
    } },
    { t: "btn", l: "Вийти зі спеціального режиму", v: "Вийти", f: () => {
      const u = new URL(location.href);
      ["efir", "scene", "lock", "obs", "test"].forEach((k) => u.searchParams.delete(k));
      location.href = u.href;
    } },
    { t: "btn", l: "Скинути всі налаштування", v: "Скинути", f: () => {
      for (const k of ["kr_lay", "kr_state", "sp_snd", "sp_mode", "ef_jar"]) {
        try {
          localStorage.removeItem(k);
        } catch {
        }
      }
      location.href = location.pathname + "?nointro=1&start=0";
    }, c: "" },
    { t: "info", l: "Команди глядачів: !сніжка !сніг !струсни !нейтан !камера <місце> !обліт !дрон " + (qs.get("mem") === "1" ? "!пам'ятаю <текст> " : "") + "!вечір !день. Клавіші: 1–4 камера, H сховати, кома — це вікно." }
  ]]
];
const CB = (l, list, c) => ({ t: "btns", l, b: list.map(([n, s]) => [n, () => say(s)]), c });
if (qs.get("cmdtab") !== "0") TABS.push(["cmds", "Команди чату", I.q, () => [
  ...qs.get("camcmd") === "0" ? [] : [CB("Камера: крок", [["ліво", "!кам ліво"], ["право", "!кам право"], ["вгору", "!кам вгору"], ["вниз", "!кам вниз"], ["ближче", "!кам ближче"], ["далі", "!кам далі"]], "!кам … N")],
  CB("Режим камери", [["вільно", "!режим 1"], ["обліт", "!режим 2"], ["за Нейтаном", "!режим 3"], ["очима", "!режим 4"], ["коло", "!режим 5"], ["панорама", "!режим 6"], ...qs.get("cam360") === "0" ? [] : [["оберт 360", "!режим 7"]]], "!режим N"),
  CB("Огляд", CAMN.concat([["обліт", "!обліт"], ["стоп", "!стоп"]]), "!камера"),
  CB("Сніг", [["сніг", "!сніг"], ["стоп", "!сніг стоп"], ["сніжка", "!сніжка"]], "!сніг !сніжка"),
  CB("Нейтан", [["покликати", "!нейтан"], ["сидіти", "!нейтан сидіти"], ["бігай", "!нейтан бігай"], ["струсись", "!нейтан струсись"]], "!нейтан"),
  { t: "info", l: "Модератори й власник каналу: !кам ліво|право|вгору|вниз [градуси, типово 15], !кам ближче|далі [N = N×0.1 м, типово 0.5 м, до 3 м], !режим 1-7." }
]]);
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
  const addRows = (list) => {
    for (const it of list) {
      if (it.ok && !it.ok()) continue;
      if (it.t === "efir" && !efirOn()) continue;
      if (it.t === "fold") {
        const h = el("div", "spr fold");
        const fb = el("button", "spb", (FOLD[it.l] ? "▾ " : "▸ ") + it.l);
        fb.onclick = () => {
          FOLD[it.l] = !FOLD[it.l];
          build();
        };
        h.appendChild(fb);
        BODY.appendChild(h);
        if (FOLD[it.l]) addRows(it.items);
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
          b.onclick = () => run(b, f);
          ctl.appendChild(b);
        }
      } else if (it.t === "tog" || it.t === "flag") {
        const b = el("button", "sps", "<i></i>");
        b.dataset.k = it.l;
        const get = it.t === "tog" ? it.get : it.truth || (() => LV[it.n] != null ? LV[it.n] : flagGet(it.n, it.on, it.off));
        const set = it.t === "tog" ? it.set : it.live ? () => {
          const nv = !get();
          LV[it.n] = nv;
          try {
            window.__live[it.live](nv);
          } catch (e) {
            LOGP.log.push("ERR live " + e.message);
            return false;
          }
        } : () => reloadWith(it.n, flagGet(it.n, it.on, it.off) ? it.off != null ? it.off : null : it.on);
        if (it.t === "flag" && !it.live) nm.insertAdjacentHTML("afterend", " <em>↻</em>");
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
          bs.forEach(([b, v]) => b.classList.toggle("on", c != null && String(c) === String(v)));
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
          } catch (e) {
            LOGP.log.push("ERR " + e.message);
          }
        };
        ctl.appendChild(r);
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
          setTimeout(() => location.reload(), 200);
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
      } else if (it.t === "info") {
        row.className = "spr info";
        row.innerHTML = it.l;
      }
      if (it.t !== "info") row.appendChild(ctl);
      BODY.appendChild(row);
    }
  };
  addRows(TABS.find((t) => t[0] === cur)[3]());
}
function open(tab) {
  if (tab) cur = tab;
  if (!W) return;
  W.classList.add("on");
  document.querySelectorAll("#spW .spt button").forEach((b) => b.classList.toggle("on", b.dataset.t === cur));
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
}
function init() {
  if (!document.querySelector("link[rel~=icon]")) {
    const l = document.createElement("link");
    l.rel = "icon";
    l.href = "data:,";
    document.head.appendChild(l);
  }
  const css = el("style", "", `
#spG{position:fixed;right:16px;top:16px;z-index:60;width:40px;height:40px;border-radius:50%;display:grid;place-items:center;color:rgba(240,228,207,.7);background:rgba(30,20,14,.42);border:1px solid rgba(240,228,207,.1);backdrop-filter:blur(16px) saturate(1.15);-webkit-backdrop-filter:blur(16px) saturate(1.15);cursor:pointer;opacity:.0;transition:opacity .2s,color .2s}
#spG svg{width:20px;height:20px}html:not(.obs):not(.ui-off):not(.efir) #spG,.efir #spG{opacity:.55}#spG:hover{opacity:1!important;color:#fff}.obs #spG,.ui-off #spG{display:none!important}
#spB{width:44px;height:44px;border-radius:50%;display:grid;place-items:center;color:rgba(240,228,207,.62);cursor:pointer}#spB svg{width:22px;height:22px;fill:none;stroke:currentColor;stroke-width:1.6;stroke-linecap:round;stroke-linejoin:round}#spB:hover{color:#fff}
#spW{position:fixed;z-index:70;right:16px;top:64px;width:min(560px,calc(100vw - 32px));height:min(640px,calc(100vh - 96px));display:none;flex-direction:row;border-radius:22px;background:linear-gradient(145deg,rgba(40,30,24,.72),rgba(22,16,12,.78));border:1px solid rgba(240,228,207,.14);box-shadow:0 18px 60px rgba(0,0,0,.45),inset 0 1px 0 rgba(255,255,255,.08);backdrop-filter:blur(28px) saturate(1.3);-webkit-backdrop-filter:blur(28px) saturate(1.3);color:#f0e4cf;font:500 13px/1.35 system-ui,-apple-system,sans-serif;overflow:hidden;pointer-events:auto}
#spW.on{display:flex}.ui-off #spW{display:none!important}
#spW .spt{display:flex;flex-direction:column;gap:2px;padding:10px 6px;border-right:1px solid rgba(240,228,207,.08);overflow-y:auto}
#spW .spt button{width:46px;height:46px;border-radius:14px;display:grid;place-items:center;color:rgba(240,228,207,.55);position:relative}#spW .spt svg{width:22px;height:22px}#spW .spt button.on{background:rgba(240,228,207,.12);color:#fff}#spW .spt button:hover{color:#fff}
#spW .spt button:hover::after{content:attr(data-n);position:absolute;left:52px;top:50%;transform:translateY(-50%);white-space:nowrap;background:rgba(20,14,10,.92);padding:4px 8px;border-radius:8px;font-size:12px;z-index:3;pointer-events:none}
#spW .sph{flex:1;display:flex;flex-direction:column;min-width:0}#spW .spx{position:absolute;right:10px;top:10px;width:32px;height:32px;border-radius:50%;display:grid;place-items:center;color:rgba(240,228,207,.6)}#spW .spx svg{width:18px;height:18px}#spW .spx:hover{color:#fff;background:rgba(240,228,207,.1)}
#spW h3{margin:0;padding:16px 18px 8px;font:700 15px system-ui;letter-spacing:.02em}#spW .spy{flex:1;min-height:0;overflow-y:auto;-webkit-overflow-scrolling:touch;overscroll-behavior:contain;touch-action:pan-y;padding:4px 14px 16px}
.spr{display:flex;align-items:center;justify-content:flex-start;gap:12px;padding:10px 4px;border-bottom:1px solid rgba(240,228,207,.06);flex-wrap:wrap}.spr.info{display:block;color:rgba(240,228,207,.7);font-size:12.5px}
.spl{display:flex;flex-direction:column;flex:0 0 112px;min-width:0;font-weight:600;font-size:13px}.spl small{color:rgba(240,228,207,.38);font-size:10.5px;margin-top:1px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:100%}.spl em{font-style:normal;color:rgba(240,228,207,.35);font-size:11px}
.spc{display:flex;gap:8px;flex-wrap:wrap;justify-content:flex-start;align-items:center;flex:1 1 220px;min-width:0}
#spW button{font:inherit;color:inherit;background:none;border:0;cursor:pointer;padding:0}
#spW .spb,#spW .spg button{padding:7px 13px;border-radius:999px;background:rgba(240,228,207,.07);border:1px solid rgba(240,228,207,.2);font-size:13px;line-height:1.1;white-space:nowrap}#spW .spb:hover,#spW .spg button:hover{background:rgba(240,228,207,.16)}#spW .spb:disabled{opacity:.35;cursor:default}
.spg{display:flex;gap:8px;flex-wrap:wrap;justify-content:flex-start}#spW .spg button.on{background:rgba(255,154,46,.16);color:#fff;font-weight:700;border-color:#ff9a2e}
.sps{width:40px;height:24px;border-radius:999px;background:rgba(0,0,0,.35);position:relative;border:1px solid rgba(240,228,207,.12)!important;transition:background .2s}.sps i{position:absolute;left:2px;top:2px;width:18px;height:18px;border-radius:50%;background:#cbbfa8;transition:transform .2s,background .2s}.sps.on{background:rgba(220,160,60,.6)}.sps.on i{transform:translateX(16px);background:#fff}
.spb.ok,.sps.ok,.spg .ok{outline:1px solid #7ad07a}.spb.bad,.sps.bad,.spg .bad{outline:1px solid #e06060}
#spW input[type=range]{width:150px;accent-color:#dca03c}#spW input.spi{background:rgba(0,0,0,.28);border:1px solid rgba(240,228,207,.12);border-radius:10px;color:inherit;padding:6px 9px;font:inherit;font-size:12px;width:190px}
@media (max-width:640px){#spW{left:0;right:0;top:auto;bottom:0;width:100%;height:92vh;border-radius:22px 22px 0 0;flex-direction:column}#spW .spt{flex-direction:row;border-right:0;border-bottom:1px solid rgba(240,228,207,.08);overflow-x:auto;overflow-y:hidden;padding:8px 44px 6px 8px;flex:none}#spW .spt button{flex:none}.spc{max-width:100%;justify-content:flex-start}.spl{min-width:100%}#spW .spt button:hover::after{display:none}#spG{top:10px;right:10px}}
/* команди з екрана прибрано: вони у вікні налаштувань (в OBS лишаються) */
html:not(.obs) #hud .pos:has(.tog){display:none!important}#kmode{display:none!important}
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
    const b = el("button", "", svg);
    b.dataset.t = id;
    b.dataset.n = n;
    b.title = n;
    b.setAttribute("aria-label", n);
    b.onclick = () => {
      cur = id;
      open();
    };
    tabs.appendChild(b);
  }
  const hd = el("div", "sph");
  const h3 = el("h3", "", "Налаштування");
  BODY = el("div", "spy");
  const x = el("button", "spx", I.x);
  x.title = "Закрити";
  x.onclick = close;
  hd.append(h3, BODY);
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
      if (N && N.root) N.root.visible = !!on;
    };
    L.door3d = (on) => {
      const g = window.__door && window.__door.D && window.__door.D.group;
      if (g) g.visible = !!on;
    };
  }
  window.__tp.flags = TABS.flatMap((t) => t[3]()).filter((i) => i.t === "flag").map((i) => ({ l: i.l, n: i.n, on: i.on, off: i.off }));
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
