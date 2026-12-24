const html = document.documentElement, qs = new URLSearchParams(location.search);
if (qs.get("lock") === "1") {
  html.classList.add("lock");
} else {
  const ic = (p) => '<svg viewBox="0 0 24 24">' + p + "</svg>";
  const I = {
    room: ic('<path d="M3.5 11.2L12 4.5l8.5 6.7"/><path d="M5.8 9.8V19.5h12.4V9.8"/><path d="M10 19.5v-5h4v5"/>'),
    efir: ic('<rect x="3.5" y="3.5" width="7.5" height="7.5" rx="1.4"/><rect x="13" y="3.5" width="7.5" height="7.5" rx="1.4"/><rect x="3.5" y="13" width="7.5" height="7.5" rx="1.4"/><rect x="13" y="13" width="7.5" height="7.5" rx="1.4"/>'),
    cam: '<svg class="im" viewBox="0 0 24 24"><path d="M5 4l13 7-5.5 1.5L10 18z"/></svg><svg class="ia" viewBox="0 0 24 24"><path d="M8.5 5.5v13l10-6.5z"/></svg>',
    sun: '<svg class="lt-day" viewBox="0 0 24 24"><circle cx="12" cy="12" r="3.6"/><path d="M12 3.5v2.2M12 18.3v2.2M3.5 12h2.2M18.3 12h2.2M6 6l1.5 1.5M16.5 16.5L18 18M6 18l1.5-1.5M16.5 7.5L18 6"/></svg><svg class="lt-evening" viewBox="0 0 24 24"><path d="M6.5 16.5a5.5 5.5 0 0 1 11 0"/><path d="M3 16.5h18M5.5 20h13M12 5.5v2.5M5.2 9.2l1.6 1.6M18.8 9.2l-1.6 1.6"/></svg><svg class="lt-night" viewBox="0 0 24 24"><path d="M19.5 14.2A7.8 7.8 0 0 1 9.8 4.5a7.8 7.8 0 1 0 9.7 9.7z"/></svg>',
    dots: ic('<circle cx="5.5" cy="12" r="1.1"/><circle cx="12" cy="12" r="1.1"/><circle cx="18.5" cy="12" r="1.1"/>')
  };
  const css = document.createElement("style");
  css.textContent = `#bar{max-width:calc(100vw - 16px)}#bar .sc.on{color:var(--amber,#ff9a2e);background:rgba(240,228,207,.09)}#bar .sc.on::after{content:'';position:absolute;left:50%;bottom:3px;width:4px;height:4px;margin-left:-2px;border-radius:50%;background:var(--amber,#ff9a2e)}
#bLight svg{display:none}html[data-light=day] #bLight .lt-day,html[data-light=evening] #bLight .lt-evening,html[data-light=night] #bLight .lt-night{display:block}
#bCam .ia{display:none}html.auto #bCam .im{display:none}html.auto #bCam .ia{display:block}
#pgM{display:none;position:fixed;z-index:70;min-width:230px;padding:6px;border-radius:14px;background:rgba(24,16,11,.9);border:1px solid rgba(255,255,255,.22);backdrop-filter:blur(16px);font:600 14px/1.2 Fixel,system-ui,sans-serif;color:#f0e4cf}
#pgM.open{display:block}#pgM h6{margin:6px 10px 2px;font:600 10px/1 var(--mono,monospace);letter-spacing:.08em;text-transform:uppercase;color:rgba(240,228,207,.5)}
#pgM button{display:flex;justify-content:space-between;width:100%;text-align:left;padding:9px 10px;border:0;border-radius:9px;background:none;color:inherit;font:inherit;cursor:pointer}#pgM button:hover{background:rgba(255,154,46,.28)}#pgM button.on{color:var(--amber,#ff9a2e)}#pgM button.on::after{content:'●';font-size:9px;align-self:center}
@media (max-width:760px){#pgM{min-width:200px}}
#bar{transition:opacity .15s ease,transform .15s ease!important}#bar button{transition:color .15s,background .15s!important}#bar .bdiv:last-child{display:none}`;
  document.head.appendChild(css);
  const mk = (id, cls, title, svg, fn) => {
    const b = document.createElement("button");
    b.type = "button";
    if (id) b.id = id;
    if (cls) b.className = cls;
    b.title = title;
    b.setAttribute("aria-label", title);
    b.innerHTML = svg;
    b.addEventListener("click", (e) => {
      e.stopPropagation();
      fn(e, b);
    });
    return b;
  };
  const go = (scene) => {
    if (scene === "efir2" === isEfir()) return;
    const u = new URL(location.href);
    u.searchParams.set("scene", scene);
    if (scene === "efir2") u.searchParams.set("efir", "1");
    else u.searchParams.delete("efir");
    location.href = u.href;
  };
  const isEfir = () => html.classList.contains("efir") || qs.get("efir") === "1" || qs.get("scene") === "efir2";
  const menu = document.createElement("div");
  menu.id = "pgM";
  document.body.appendChild(menu);
  const click = (id) => {
    const b = document.getElementById(id);
    if (b) b.click();
  };
  const camName = () => {
    const k = document.getElementById("kcam");
    const m = k && /Камера: (.+?) \(/.exec(k.title || "");
    return m ? m[1] : "Вільно";
  };
  const setCam = (name) => {
    for (let i = 0; i < 5 && camName() !== name; i++) click("kcam");
  };
  const build = () => {
    menu.innerHTML = "";
    const h = (t) => {
      const e = document.createElement("h6");
      e.textContent = t;
      menu.appendChild(e);
    };
    const add = (t, on, f, keep) => {
      const b = document.createElement("button");
      b.type = "button";
      b.textContent = t;
      if (on) b.className = "on";
      b.addEventListener("click", () => {
        f();
        if (keep) build();
        else menu.classList.remove("open");
      });
      menu.appendChild(b);
    };
    h("Камера");
    const CM = window.__camMode, L = CM && CM.list ? CM.list() : null;
    const S = window.__camState ? window.__camState() : {}, locked = !!(S.stoit || S.misce), free = () => {
      if (window.__camFree) window.__camFree();
    };
    if (locked) {
      h((S.misce || "Камера") + " · камера стоїть");
      add("Відпустити камеру", false, free, true);
    }
    if (L) Object.keys(L).forEach((k) => {
      if (+k && L[k]) add(L[k], !locked && String(CM.get()) === k, () => {
        if ((window.__camPick ? window.__camPick(+k) : CM.set(+k)) !== false) window.__zber && window.__zber.val({ p: "cam" }, +k);
      }, true);
    });
    else {
      const cur = camName();
      ["Вільно", "Обліт", "За Нейтаном", "Очима Нейтана"].forEach((n) => add(n, n === cur, () => setCam(n), true));
    }
    const FL = [["Проліт", "bD1"], ["Розворот", "bD2"], ["Обліт столу", "bD3"], ["Назад", "bD4"]].filter(([, id]) => document.getElementById(id));
    h("Польоти");
    FL.forEach(([n, id]) => add(n, false, () => click(id)));
    add("Великий обліт", false, () => {
      try {
        window.__kr.say("пігулка", "!обліт", true, { _test: "1", mod: "1" });
      } catch {
      }
    });
    h("Політ і фокус");
    add("Автополіт", !locked && html.classList.contains("auto"), () => {
      if (locked) {
        free();
        if (!html.classList.contains("auto")) click("bAuto");
      } else click("bAuto");
    }, true);
    add("Фокус на чаті", !locked && !html.classList.contains("fcfree"), () => {
      if (locked) {
        free();
        if (html.classList.contains("fcfree")) click("bFocus");
      } else click("bFocus");
    }, true);
  };
  const lt = mk("bLight", "", "Освітлення", I.sun, () => {
    if (window.__light) {
      const s = window.__light.cycle();
      lt.title = "Освітлення: " + window.__light.LABEL[s] + " (клік — далі)";
    }
  });
  const ltT = () => {
    if (window.__light) {
      lt.title = "Освітлення: " + window.__light.LABEL[window.__light.state] + " (клік — далі)";
      lt.setAttribute("aria-label", lt.title);
    }
  };
  ltT();
  addEventListener("lightchange", ltT);
  const cam = mk("bCam", "", "Камера: режим, автополіт, фокус", I.cam, (e, b) => {
    build();
    const r = b.getBoundingClientRect();
    menu.style.left = Math.max(8, Math.min(innerWidth - 240, r.left)) + "px";
    menu.style.bottom = innerHeight - r.top + 12 + "px";
    menu.classList.toggle("open");
  });
  addEventListener("pointerdown", (e) => {
    if (!menu.contains(e.target) && !cam.contains(e.target)) menu.classList.remove("open");
  });
  const bt = () => {
    const bar = document.getElementById("bar");
    if (!bar) return false;
    const sr = mk("bScRoom", "sc" + (!isEfir() ? " on" : ""), "Сцена: Кімната", I.room, () => go("room")), se = mk("bScEfir", "sc" + (isEfir() ? " on" : ""), "Сцена: Ефір, 2 вебки", I.efir, () => go("efir2"));
    const dv = document.createElement("span");
    dv.className = "bdiv";
    dv.style.cssText = "flex:none;width:1px;height:24px;align-self:center;margin:0 5px;background:rgba(240,228,207,.16)";
    bar.prepend(sr, se, dv, cam, lt);
    return true;
  };
  if (html.classList.contains("efir") || qs.get("efir") === "1" || qs.get("scene") === "efir2") {
    let ht = 0;
    const show = () => {
      html.classList.add("ui-on");
      clearTimeout(ht);
      ht = setTimeout(() => {
        const b = document.getElementById("bar");
        if (b && b.matches(":hover") || window.__pgStrip && window.__pgStrip.matches(":hover") || menu.classList.contains("open") || document.getElementById("spW")?.classList.contains("on")) return show();
        html.classList.remove("ui-on");
      }, 2e3);
    };
    ["pointermove", "pointerdown", "keydown", "touchstart"].forEach((t) => addEventListener(t, show, { passive: true }));
    html.classList.remove("ui-on");
    if (qs.get("obs") !== "1" && !html.classList.contains("obs")) {
      const st = document.createElement("div");
      st.id = "pgStrip";
      st.style.cssText = "position:fixed;left:0;right:0;bottom:0;height:80px;z-index:30;pointer-events:auto;background:transparent";
      document.body.appendChild(st);
      window.__pgStrip = st;
      ["pointerenter", "pointermove", "pointerdown"].forEach((t) => st.addEventListener(t, show, { passive: true }));
      const ps = document.createElement("style");
      ps.textContent = "html.efir #efir{pointer-events:none!important}html.efir #efir button,html.efir #efir #efTb,html.efir #efir #efTb *,html.efir #efir #spW,html.efir #efir #spW *,html.efir #efir #stage,html.efir #efir #gl{pointer-events:auto}";
      document.head.appendChild(ps);
    }
  }
  if (!bt()) {
    const iv = setInterval(() => {
      if (bt()) clearInterval(iv);
    }, 300);
    setTimeout(() => clearInterval(iv), 2e4);
  }
  new MutationObserver(() => {
    document.getElementById("bScRoom")?.classList.toggle("on", !isEfir());
    document.getElementById("bScEfir")?.classList.toggle("on", isEfir());
  }).observe(html, { attributes: true, attributeFilter: ["class"] });
}
