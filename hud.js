const qs = new URLSearchParams(location.search);
const html = document.documentElement;
const POS = ["lt", "lb", "rt", "rb", "top", "bottom"];
const hp = qs.get("hudpos");
const pick = (k, d, hd) => {
  const v = (qs.get(k) || "").toLowerCase();
  return POS.includes(v) ? v : hp === "left" || hp === "right" ? hd : d;
};
const KPOS = pick("keys", "lb", hp === "right" ? "rb" : "lb"), NPOS = pick("notes", "rt", hp === "right" ? "rt" : "rt");
const GIFTK = [["!відкрити", "подарунок", "closed"], ["!вітаю", "слова Філю", "wall"], ["!листівка", "нік", "wall"]];
const BASEK = [["!сніжка", "кинути", ""], ["!нейтан", "покликати", ""], ["!камера", "диван, стіл…", ""], ["!сніг", "разом", ""], ["!памʼятаю", "свій спогад", ""]];
const KEYS = BASEK;
function initHud() {
  if (qs.get("hud") === "0" || qs.get("dir") === "1") return;
  const css = document.createElement("style");
  css.textContent = `
/* ЄДИНА РОЗКЛАДКА: ліво-верх = стан (камера), право-верх = сповіщення, центр-верх = перемикач режиму, низ-центр = панель керування, низ-ліво = команди (одна кнопка, шухляда). Центр кадру й чат вільні. Токени: tokens.css */
#hud{position:fixed;inset:0;z-index:var(--z-hud);pointer-events:none;font-family:var(--ui-font);opacity:0;transition:opacity .8s var(--ui-ease);--ytop:clamp(14px,3.2vw,62px);--xin:max(7.3vw,64px)}
.ready:not(.dir) #hud{opacity:1}
#hud .br{position:absolute;width:clamp(22px,3.6vw,70px);height:clamp(22px,3.6vw,70px);border:clamp(2px,.2vw,4px) solid rgba(255,255,255,.55);border-radius:3px;filter:drop-shadow(0 1px 4px rgba(0,0,0,.5))}
#hud .pos{position:absolute;display:flex;flex-direction:column;gap:var(--ui-gap)}
#hud .p-lt{left:var(--xin);top:calc(var(--ytop) + 92px);align-items:flex-start}
#hud .p-rt{right:var(--xin);top:var(--ytop);align-items:flex-end}
#hud .p-lb{left:var(--xin);bottom:calc(18px + env(safe-area-inset-bottom));align-items:flex-start}
#hud .p-rb{right:var(--xin);bottom:calc(18px + env(safe-area-inset-bottom));align-items:flex-end}
#hud .p-top{left:50%;transform:translateX(-50%);top:calc(var(--ytop) + 56px);align-items:center}
#hud .p-bottom{left:50%;transform:translateX(-50%);bottom:calc(80px + env(safe-area-inset-bottom));align-items:center}
#hud .pos.p-rt .nt,#hud .pos.p-rb .nt{align-items:flex-end}
#hud .pos.p-top .nt,#hud .pos.p-bottom .nt{align-items:center}
#hud .pos.p-rt .n,#hud .pos.p-rb .n{animation-name:hudnr}
#hud .pos.p-top .n,#hud .pos.p-bottom .n{animation-name:hudnc}
@keyframes hudnr{0%{opacity:0;transform:translateX(24px)}4%{opacity:1;transform:none}92%{opacity:1}100%{opacity:0}}
@keyframes hudnc{0%{opacity:0;transform:translateY(10px)}4%{opacity:1;transform:none}92%{opacity:1}100%{opacity:0}}
@keyframes hudn{0%{opacity:0;transform:translateX(-24px)}4%{opacity:1;transform:none}92%{opacity:1}100%{opacity:0}}
/* команди: кнопка «!» + шухляда зі склом */
#hud .tog{pointer-events:auto;cursor:pointer;width:var(--ui-btn);height:var(--ui-btn);border-radius:50%;display:grid;place-items:center;font:800 20px var(--ui-font);color:var(--ui-t2);background:var(--ui-glass-dk);backdrop-filter:var(--ui-blur);-webkit-backdrop-filter:var(--ui-blur);box-shadow:var(--ui-edge),var(--ui-drop);border:0;transition:color var(--ui-t) var(--ui-ease),background var(--ui-t) var(--ui-ease),transform 160ms var(--ui-ease)}
#hud .tog:hover{color:var(--ui-t1);background-color:rgba(255,255,255,.10)}#hud .tog:active{transform:scale(.94)}
#hud.keys .tog{color:var(--ui-acc);background-color:var(--ui-acc-bg)}
#hud .tog::after{bottom:auto;top:50%;left:calc(100% + 10px);transform:translate(4px,-50%)}
#hud .tog:hover::after{transform:translate(0,-50%)}
#hud .rail{position:relative;display:flex;flex-direction:column;gap:6px;opacity:0;transform:translateY(10px);pointer-events:none;transition:opacity var(--ui-t) var(--ui-ease),transform var(--ui-t) var(--ui-ease)}
#hud .p-lt .rail,#hud .p-rt .rail,#hud .p-top .rail{transform:translateY(-10px)}
#hud.keys .rail{opacity:1;transform:none}
#hud.keys .key{pointer-events:auto}
#hud .rail.h{flex-direction:row}
#hud .key{position:relative;isolation:isolate;cursor:pointer;display:flex;align-items:baseline;gap:10px;white-space:nowrap;padding:8px 16px;border-radius:var(--ui-r-pill);background:var(--ui-glass-dk);backdrop-filter:var(--ui-blur);-webkit-backdrop-filter:var(--ui-blur);box-shadow:var(--ui-edge),var(--ui-drop);color:var(--ui-t1);transition:background var(--ui-t) var(--ui-ease),transform 160ms var(--ui-ease)}
#hud .key::before{content:"";position:absolute;inset:0;border-radius:inherit;background:var(--ui-shine);pointer-events:none;z-index:-1}
#hud .key:hover{background-color:rgba(255,255,255,.10)}#hud .key:active{transform:scale(.96)}
#hud .key b{font-size:var(--ui-fs);font-weight:700;line-height:1.2}
#hud .key span{font-size:var(--ui-fs-s);color:var(--ui-t2)}
#hud .key.hot{background-color:var(--ui-acc-bg);animation:hudk 1.4s ease-in-out infinite alternate}
@keyframes hudk{from{transform:translateY(0)}to{transform:translateY(-2px)}}
#hud .rail:not(.mo) .key.mod{display:none!important}
#hud .key.modh{border-radius:var(--ui-r-pill);margin-top:4px}#hud .key.modh span{color:var(--ui-acc)}
#hud .key.mod{pointer-events:none!important;padding:5px 14px;cursor:default}#hud .key.mod b{font-size:13px}#hud .key.mod span{font-size:11px}
/* сповіщення */
#hud .nt{position:relative;display:flex;flex-direction:column;gap:6px;align-items:flex-start}
#hud .n{position:relative;isolation:isolate;max-width:min(92vw,420px);background:var(--ui-glass-dk);backdrop-filter:var(--ui-blur);-webkit-backdrop-filter:var(--ui-blur);box-shadow:var(--ui-edge),var(--ui-drop);border-radius:var(--ui-r-pill);padding:8px 18px 8px 8px;display:flex;align-items:center;gap:10px;font-size:var(--ui-fs);color:var(--ui-t1);animation:hudn 7s forwards;white-space:nowrap;overflow:hidden}
#hud .n::before{content:"";position:absolute;inset:0;border-radius:inherit;background:var(--ui-shine);pointer-events:none;z-index:-1}
#hud .n i{width:28px;height:28px;border-radius:50%;background:linear-gradient(135deg,#ffd08a,#ff9a2e);color:#2a1604;font-style:normal;font-weight:800;font-size:14px;display:grid;place-items:center;flex:none}
#hud .n b{font-weight:700;overflow:hidden;text-overflow:ellipsis;max-width:9em}
#hud .n span{color:var(--ui-t2);overflow:hidden;text-overflow:ellipsis}
/* стан: мітка камери (тимчасова) під кнопкою режиму камери */
#ctag{left:var(--xin,max(7.3vw,64px))!important;top:calc(clamp(14px,3.2vw,62px) + 46px)!important;bottom:auto!important;font:600 var(--ui-fs-s) var(--ui-font)!important;letter-spacing:0!important;color:var(--ui-t1)!important;background:var(--ui-glass-dk);backdrop-filter:var(--ui-blur);-webkit-backdrop-filter:var(--ui-blur);box-shadow:var(--ui-edge);padding:6px 14px;border-radius:var(--ui-r-pill);text-shadow:none!important;z-index:var(--z-ctl)!important;transition:opacity var(--ui-t) var(--ui-ease)!important}
#ctag:empty{display:none}
#ctag.on{opacity:1!important}
.help #ctag{bottom:auto!important}
@media (max-width:760px){#hud{--xin:64px}#hud .br[style*="bottom"]{bottom:calc(80px + env(safe-area-inset-bottom))!important}#hud .p-lb{left:12px}#hud .tog{width:var(--ui-btn)}#hud .key span{display:none}#hud .p-lt{top:calc(var(--ytop) + 92px)}}
@media (max-height:520px){#hud .key{padding:5px 12px}}
/* fiksy1 18.12: «Сховати» ховає весь інтерфейс (HUD, мітку камери, тости), кімната лишається; повернення: H, подвійний клік або ця кнопка */
.ui-off #hud,.ui-off #kcam,.ui-off #kmode,.ui-off #nyhint,.ui-off #ctag{opacity:0!important;visibility:hidden!important;pointer-events:none!important}
#uiback{position:fixed;right:14px;bottom:calc(14px + env(safe-area-inset-bottom));z-index:var(--z-hud);display:none;pointer-events:auto;cursor:pointer;padding:8px 14px;border-radius:var(--ui-r-pill);font:600 var(--ui-fs-s) var(--ui-font);color:var(--ui-t2);background:var(--ui-glass-dk);backdrop-filter:var(--ui-blur);-webkit-backdrop-filter:var(--ui-blur);opacity:.4;transition:opacity .25s}
#uiback:hover{opacity:1}
.ui-off #uiback{display:block}`;
  document.head.appendChild(css);
  const h = document.createElement("div");
  h.id = "hud";
  h.innerHTML = '<i class="br" style="left:2.5vw;top:2.5vw;border-right:0;border-bottom:0"></i><i class="br" style="right:2.5vw;top:2.5vw;border-left:0;border-bottom:0"></i><i class="br" style="left:2.5vw;bottom:2.5vw;border-right:0;border-top:0"></i><i class="br" style="right:2.5vw;bottom:2.5vw;border-left:0;border-top:0"></i>';
  document.body.appendChild(h);
  {
    const ub = document.createElement("button");
    ub.id = "uiback";
    ub.type = "button";
    ub.textContent = "Показати інтерфейс";
    ub.addEventListener("click", (e) => {
      e.stopPropagation();
      window.dispatchEvent(new KeyboardEvent("keydown", { code: "KeyH", key: "h" }));
    });
    document.body.appendChild(ub);
  }
  const rail = document.createElement("div"), nt = document.createElement("div");
  rail.className = "rail" + (KPOS === "top" || KPOS === "bottom" ? " h" : "");
  nt.className = "nt";
  const wraps = {}, wrap = (pos) => wraps[pos] || (wraps[pos] = Object.assign(document.createElement("div"), { className: "pos p-" + pos }));
  const bot = (pos) => pos === "lb" || pos === "rb" || pos === "bottom";
  const kw = wrap(KPOS), nw = wrap(NPOS);
  if (kw === nw && bot(KPOS)) {
    kw.append(nt, rail);
  } else {
    kw.appendChild(rail);
    nw.appendChild(nt);
  }
  const tog = document.createElement("button");
  tog.type = "button";
  tog.className = "tog";
  tog.textContent = "!";
  tog.dataset.tip = "Команди чату";
  tog.setAttribute("aria-label", "Команди чату");
  tog.setAttribute("aria-expanded", "false");
  if (KPOS[0] === "t" || KPOS === "lt" || KPOS === "rt") kw.insertBefore(tog, rail);
  else kw.appendChild(tog);
  tog.addEventListener("click", () => {
    const on = !h.classList.contains("keys");
    h.classList.toggle("keys", on);
    tog.setAttribute("aria-expanded", on ? "true" : "false");
    hideAt = on ? performance.now() + 2e4 : 0;
  });
  Object.values(wraps).forEach((w) => h.appendChild(w));
  KEYS.forEach(([c, d, ph]) => {
    const k = document.createElement("div");
    k.className = "key";
    k.dataset.ph = ph;
    k.innerHTML = "<b></b><span></span>";
    k.firstChild.textContent = c;
    k.lastChild.textContent = d;
    rail.appendChild(k);
    k.addEventListener("click", () => {
      try {
        window.__chatNy && window.__chatNy.say("глядач", c === "!камера" ? "!камера " + ["диван", "стіл", "стелаж", "двері", "екран", "кімната"][k._ci = ((k._ci || 0) + 1) % 6] : c === "!памʼятаю" ? "!памʼятаю (клік)" : c, false);
      } catch {
      }
    });
  });
  {
    const MODK = [["!чат+ / !чат-", "розмір чату"], ["!чат ліво|право|центр", "де чат"], ["!фон …", "ніч, темний, скло, #колір"], ["!світло", "тепле або темне"], ["!гірлянда", "on, off, колір"], ["!лампа", "тепла лампа"], ["!вечір / !день", "світло в кімнаті"], ["!сніг назавжди", "або !сніг стоп"], ["!нейтан …", "диван, крісло, стрибай"], ["!полотно", "картка, чат, авто"], ["!редагувати", "пересунути плашки"], ["!скинути", "усе як було"], ["!команди", "список на полотні"]];
    const hd = document.createElement("div");
    hd.className = "key modh";
    hd.innerHTML = "<b>Для модераторів</b><span>›</span>";
    hd.setAttribute("role", "button");
    rail.appendChild(hd);
    MODK.forEach(([c, d]) => {
      const k = document.createElement("div");
      k.className = "key mod";
      k.innerHTML = "<b></b><span></span>";
      k.firstChild.textContent = c;
      k.lastChild.textContent = d;
      rail.appendChild(k);
    });
    hd.addEventListener("click", () => {
      const o = rail.classList.toggle("mo");
      hd.lastChild.textContent = o ? "‹" : "›";
      hideAt = performance.now() + 3e4;
    });
  }
  let t0 = 0, hideAt = 0, lastPh = null;
  const show = (sec) => {
    h.classList.add("keys");
    hideAt = Math.max(hideAt, performance.now() + sec * 1e3);
  };
  setInterval(() => {
    const now = performance.now();
    if (!document.getElementById("startgate") && html.classList.contains("ready")) {
      if (!t0) {
        t0 = now;
        show(30);
      }
    } else if (document.getElementById("startgate")) t0 = 0;
    let ph = null;
    try {
      ph = window.__gift && window.__gift.state().phase;
    } catch {
    }
    if (ph !== lastPh) {
      if (lastPh !== null && t0) show(12);
      lastPh = ph;
    }
    [...rail.children].forEach((k) => {
      const g = !!k.dataset.ph;
      k.style.display = g ? ph && ph !== "closed" || ph === "closed" && k.dataset.ph === "closed" ? "" : "none" : "";
      k.classList.toggle("hot", !!ph && ph === k.dataset.ph);
    });
    if (hideAt && now > hideAt) {
      h.classList.remove("keys");
      tog.setAttribute("aria-expanded", "false");
      hideAt = 0;
    }
  }, 500);
  window.__hud = { note(nick, text) {
    const n = document.createElement("div");
    n.className = "n";
    const i = document.createElement("i"), b = document.createElement("b"), s = document.createElement("span");
    const nk = String(nick || "?").slice(0, 18);
    i.textContent = (nk[0] || "?").toLowerCase();
    b.textContent = nk;
    s.textContent = text;
    n.append(i, b, s);
    nt.appendChild(n);
    while (nt.children.length > 3) nt.firstChild.remove();
    setTimeout(() => n.remove(), 7200);
  }, show };
}
export {
  initHud
};
