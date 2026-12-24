function initExitUi({ qs, OBS, html }) {
  if (OBS || document.getElementById("exitui")) return;
  const MODES = ["efir", "pokaz", "demo", "dir", "cam", "pose", "test", "gift", "gifttest", "sim", "edit", "move", "hud", "nointro", "start", "startsim", "dron", "top", "eyes", "cine"];
  const inMode = () => {
    const q = new URLSearchParams(location.search);
    return MODES.some((k) => q.has(k)) && !(q.get("hud") === "1" && [...q.keys()].length === 1);
  };
  const home = () => {
    const q = new URLSearchParams(location.search), u = new URL(location.href);
    u.search = "";
    if (q.get("ch")) u.searchParams.set("ch", q.get("ch"));
    return u.href;
  };
  const showUi = () => {
    const st = document.getElementById("stage");
    if (st) st.dispatchEvent(new MouseEvent("dblclick", { bubbles: true }));
  };
  const bar = document.getElementById("bar");
  const css = document.createElement("style");
  css.textContent = `#bar .bdiv{flex:none;width:1px;height:24px;align-self:center;margin:0 5px;background:rgba(240,228,207,.16)}#exitui{position:fixed;left:0;top:0;width:0;height:0;z-index:60;font:600 15px/1.2 Fixel,system-ui,sans-serif;color:#f0e4cf}
#exitui>button{width:34px;height:34px;border-radius:50%;border:1px solid rgba(255,255,255,.3);background:rgba(20,14,10,.62);backdrop-filter:blur(10px);color:#f0e4cf;font-size:17px;cursor:pointer;opacity:.55;transition:opacity .4s}
#exitui:hover>button,#exitui.show>button{opacity:1}.ui-off #exitui:not(.show)>button{opacity:0}
#exitui .m{display:none;position:fixed;min-width:210px;padding:6px;border-radius:14px;background:rgba(24,16,11,.88);border:1px solid rgba(255,255,255,.22);backdrop-filter:blur(16px)}
#exitui.open .m{display:block}#exitui .m button{display:block;width:100%;text-align:left;padding:9px 12px;border:0;border-radius:9px;background:none;color:#f0e4cf;font:inherit;cursor:pointer}#exitui .m button:hover{background:rgba(255,154,46,.28)}`;
  document.head.appendChild(css);
  const box = document.createElement("div");
  box.id = "exitui";
  const COG = `<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>`;
  box.innerHTML = `<div class="m"></div>`;
  document.body.appendChild(box);
  const gb = document.createElement("button");
  gb.type = "button";
  gb.id = "exitB";
  gb.setAttribute("aria-label", "Налаштування й вихід з режиму");
  gb.title = "Налаштування / вихід (Esc)";
  gb.innerHTML = COG;
  if (bar) {
    const dv = document.createElement("span");
    dv.className = "bdiv";
    bar.append(gb);
  } else {
    gb.style.cssText = "position:fixed;right:10px;top:10px;z-index:60;width:34px;height:34px;border-radius:50%;border:1px solid rgba(255,255,255,.3);background:rgba(20,14,10,.62);color:#f0e4cf";
    document.body.appendChild(gb);
  }
  const menu = box.querySelector(".m"), place = () => {
    const r = gb.getBoundingClientRect();
    menu.style.right = Math.max(8, innerWidth - r.right) + "px";
    menu.style.bottom = bar ? Math.max(8, innerHeight - r.top + 12) + "px" : "auto";
    menu.style.top = bar ? "auto" : r.bottom + 6 + "px";
    menu.style.left = "auto";
  }, TQ = () => {
    try {
      return localStorage.getItem("tq") || "auto";
    } catch {
      return "auto";
    }
  };
  const lbl = { auto: "авто", low: "низька", high: "висока" };
  const build = () => {
    menu.innerHTML = "";
    const add = (t, f) => {
      const b = document.createElement("button");
      b.type = "button";
      b.textContent = t;
      b.addEventListener("click", () => {
        box.classList.remove("open");
        f();
      });
      menu.appendChild(b);
    };
    if (inMode()) add("Звичайний режим", () => {
      location.href = home();
    });
    if (html.classList.contains("ui-off")) add("Показати інтерфейс", showUi);
    add(document.fullscreenElement ? "Вийти з повного екрана" : "Повний екран", () => {
      document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen().catch(() => {
      });
    });
    if (html.classList.contains("efir")) {
      const on = html.classList.contains("efir-c3");
      add(on ? "Чат: вимкнути 3D-скло" : "Чат: увімкнути 3D-скло", () => {
        try {
          localStorage.setItem("ef_c3", on ? "0" : "1");
        } catch {
        }
        const u = new URL(location.href);
        u.searchParams.delete("chat3d");
        location.href = u.href;
      });
    }
    {
      const p = new URLSearchParams(location.search).get("ek_hrymni");
      let m = "";
      try {
        m = localStorage.getItem("ek_mon2") || "";
      } catch {
      }
      const on = p === "1" || p !== "0" && m === "hrymni";
      add("Монітор: " + (on ? "гримні" : "другий чат") + " (змінити)", () => {
        try {
          localStorage.setItem("ek_mon2", on ? "chat2" : "hrymni");
        } catch {
        }
        const u = new URL(location.href);
        u.searchParams.delete("ek_hrymni");
        location.href = u.href;
      });
    }
    if (window.__nyr) add("Плашка Нового року: " + (window.__nyr.on ? "є" : "схована") + " (змінити)", () => window.__setNyr(!window.__nyr.on));
    add("Якість: " + lbl[TQ()] + " (змінити)", () => {
      const n = { auto: "low", low: "high", high: "auto" }[TQ()];
      try {
        localStorage.setItem("tq", n);
      } catch {
      }
      const u = new URL(location.href);
      u.searchParams.delete("q");
      location.href = u.href;
    });
  };
  gb.addEventListener("click", (e) => {
    e.stopPropagation();
    build();
    place();
    box.classList.toggle("open");
  });
  addEventListener("pointerdown", (e) => {
    if (!box.contains(e.target) && !gb.contains(e.target)) box.classList.remove("open");
  });
  let hideT = 0;
  addEventListener("pointermove", () => {
    box.classList.add("show");
    html.classList.add("exit-show");
    clearTimeout(hideT);
    hideT = setTimeout(() => {
      box.classList.remove("show");
      html.classList.remove("exit-show");
    }, 3e3);
  }, { passive: true });
  addEventListener("keydown", (e) => {
    if (e.key !== "Escape") return;
    if (box.classList.contains("open")) {
      box.classList.remove("open");
      return;
    }
    if (document.fullscreenElement) return;
    if (html.classList.contains("ui-off")) {
      showUi();
      return;
    }
    const a = document.getElementById("spAsk");
    if (a) {
      a.remove();
      return;
    }
    const q = new URLSearchParams(location.search);
    if (!["pokaz", "demo", "dir", "gift", "gifttest", "sim", "edit", "move", "startsim", "eyes", "cine"].some((k) => q.has(k))) return;
    const go = () => {
      location.href = home();
    };
    if (window.__askReload) window.__askReload("Вийти зі спеціального режиму в звичайну кімнату?", go);
  });
}
export {
  initExitUi
};
