(() => {
  const HASH = "9c48650cff46a57fbefd1519716b2a61972bb5baf2bc28651a5e23d3c71ddc62", KEY = "cams_v4", $ = (s) => document.querySelector(s);
  const st = { gift: false, sim: false, q: "mid", fps: "30", focus: "chat", anchor: "center", fx: "1", ch: "thetremba", cmd: true, vw: false, help: false, dir: false, tour: true };
  const KEY5 = "cams_v5";
  const unlocked = () => sessionStorage.getItem("strimer") === "1";
  const load5 = () => {
    let a = [];
    try {
      a = JSON.parse(localStorage.getItem(KEY5) || "[]");
    } catch {
    }
    if (!Array.isArray(a)) a = [];
    while (a.length < 9) a.push(null);
    return a.slice(0, 9).map((c) => c && Array.isArray(c.p) ? c : null);
  };
  const save5 = (a) => {
    try {
      localStorage.setItem(KEY5, JSON.stringify(a));
    } catch {
    }
  };
  function camsParam() {
    const a = load5();
    if (!a.some(Boolean)) return "";
    const out = a.map((c) => c ? [...c.p, c.yaw, c.pitch, c.fov, c.drift || 0, c.dur || 8, c.n || ""].map((x) => typeof x === "number" ? +(+x).toFixed(3) : x) : null);
    while (out.length && !out[out.length - 1]) out.pop();
    return btoa(unescape(encodeURIComponent(JSON.stringify(out)))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  }
  function build(forObs) {
    const u = new URL("index.html", location.href), p = u.searchParams;
    if (st.dir) {
      p.set("dir", "1");
      p.set("q", "low");
      return u.href;
    }
    p.set("obs", "1");
    p.set("q", st.q);
    p.set("fps", st.fps);
    if (st.focus !== "chat") p.set("focus", st.focus);
    if (st.anchor === "bl") {
      p.set("anchor", "bl");
      p.set("safe", "0.82,0.05,0.16,0.25");
    } else if (st.anchor === "box") p.set("anchor", "0.1,0.1,0.8,0.8");
    p.set("fx", st.fx);
    if (/^[a-z0-9_]{3,25}$/i.test(st.ch) && st.ch.toLowerCase() !== "thetremba") p.set("ch", st.ch.toLowerCase());
    if (!st.cmd) p.set("cmd", "0");
    if (st.vw && st.cmd) p.set("viewers", "1");
    if (st.help) p.set("help", "1");
    if (st.gift) p.set("gift", "1");
    const c = camsParam();
    if (c) p.set("cams", c);
    if (c && !st.tour) p.set("tour", "0");
    return u.href;
  }
  let tm;
  function refresh() {
    $("#lnk").textContent = build();
    clearTimeout(tm);
    tm = setTimeout(() => {
      const h = build();
      if ($("#fr").dataset.h !== h) {
        $("#fr").dataset.h = h;
        $("#fr").src = st.sim && st.gift ? h + "&sim=1" : h;
      }
    }, 350);
    $("#resc").hidden = !camsParam();
  }
  function seg(id, key) {
    document.querySelectorAll(id + " button").forEach((b) => b.addEventListener("click", () => {
      st[key] = b.dataset.v;
      document.querySelectorAll(id + " button").forEach((x) => x.classList.toggle("on", x === b));
      refresh();
    }));
  }
  seg("#sq", "q");
  seg("#sa", "anchor");
  seg("#sfx", "fx");
  seg("#sf", "fps");
  seg("#sx", "focus");
  $("#ch").addEventListener("input", (e) => {
    st.ch = e.target.value.trim();
    refresh();
  });
  $("#cmd").addEventListener("change", (e) => {
    st.cmd = e.target.checked;
    $("#vw").disabled = !st.cmd;
    refresh();
  });
  $("#vw").addEventListener("change", (e) => {
    st.vw = e.target.checked;
    refresh();
  });
  $("#help").addEventListener("change", (e) => {
    st.help = e.target.checked;
    refresh();
  });
  function rows() {
    const a = load5(), L = $("#list");
    L.textContent = "";
    a.forEach((c, i) => {
      const r = document.createElement("div");
      r.className = "cr" + (c ? " has" : "");
      const mk = (t, att, par) => {
        const e = document.createElement(t);
        Object.assign(e, att || {});
        (par || r).append(e);
        return e;
      };
      mk("b", { textContent: i + 1 });
      if (c && c.th) {
        mk("img", { src: c.th, alt: "" });
      } else mk("div");
      const nm = mk("input", { type: "text", placeholder: "Назва", value: c ? c.n || "" : "", maxLength: 24, disabled: !c });
      nm.addEventListener("input", () => {
        c.n = nm.value;
        save5(a);
        refresh();
      });
      const num = (lab, key, min, max, step, def, type) => {
        const l = mk("label", { textContent: lab });
        const e = mk("input", { type, min, max, step, value: c ? c[key] ?? def : def, disabled: !c }, l);
        e.addEventListener("input", () => {
          c[key] = +e.value;
          save5(a);
          refresh();
        });
      };
      num("FOV", "fov", 20, 100, 1, 62, "range");
      num("Дрейф", "drift", 0, 1, 0.05, 0, "range");
      num("Секунд", "dur", 3, 60, 1, 8, "number");
      const ac = mk("div", { className: "acts" });
      const bt = (t, f) => {
        const e = mk("button", { className: "btn", type: "button", textContent: t }, ac);
        e.addEventListener("click", f);
        return e;
      };
      bt("Зберегти сюди", () => {
        try {
          const p = $("#fr").contentWindow.__camPose();
          const o = Object.assign(a[i] || { n: "" }, p);
          a[i] = o;
          save5(a);
          rows();
          refresh();
        } catch (e) {
          alert("Спершу натисніть «Поставити камеру»");
        }
      });
      if (c) {
        bt("Показати", () => {
          try {
            $("#fr").contentWindow.__camGoto(c);
          } catch {
          }
        });
        bt("↑", () => {
          if (i) {
            [a[i - 1], a[i]] = [a[i], a[i - 1]];
            save5(a);
            rows();
            refresh();
          }
        });
        bt("↓", () => {
          if (i < 8) {
            [a[i + 1], a[i]] = [a[i], a[i + 1]];
            save5(a);
            rows();
            refresh();
          }
        });
        bt("Видалити", () => {
          a[i] = null;
          save5(a);
          rows();
          refresh();
        });
      }
      L.append(r);
    });
  }
  $("#setc").addEventListener("click", () => {
    st.dir = true;
    $("#cpanel").hidden = false;
    rows();
    refresh();
  });
  $("#done").addEventListener("click", () => {
    st.dir = false;
    $("#cpanel").hidden = true;
    refresh();
  });
  $("#resc").addEventListener("click", () => {
    if (confirm("Скинути всі збережені ракурси?")) {
      localStorage.removeItem(KEY5);
      rows();
      refresh();
    }
  });
  $("#tour").addEventListener("change", (e) => {
    st.tour = e.target.checked;
    refresh();
  });
  $("#exp").addEventListener("click", async () => {
    const t = JSON.stringify(load5().map((c) => c ? { ...c, th: void 0 } : null));
    $("#io").value = t;
    try {
      await navigator.clipboard.writeText(t);
    } catch {
    }
  });
  $("#imp").addEventListener("click", () => {
    try {
      const v = JSON.parse($("#io").value);
      if (!Array.isArray(v)) throw 0;
      const a = v.slice(0, 9).map((c) => c && Array.isArray(c.p) && c.p.length === 3 && c.p.every(Number.isFinite) && [c.yaw, c.pitch, c.fov].every(Number.isFinite) ? { p: c.p, yaw: c.yaw, pitch: c.pitch, fov: c.fov, drift: +c.drift || 0, dur: +c.dur || 8, n: String(c.n || "").slice(0, 24) } : null);
      while (a.length < 9) a.push(null);
      save5(a);
      rows();
      refresh();
    } catch {
      alert("Не схоже на експорт ракурсів");
    }
  });
  const gcall = (f) => {
    try {
      const g = $("#fr").contentWindow.__gift;
      if (g) g[f]();
    } catch {
    }
  };
  $("#gstart").addEventListener("click", () => {
    if (!st.gift) {
      st.gift = true;
      refresh();
    } else gcall("start");
  });
  $("#gopen").addEventListener("click", () => gcall("openNow"));
  $("#greset").addEventListener("click", () => {
    gcall("reset");
    st.gift = false;
    refresh();
  });
  $("#gstudio").addEventListener("click", () => gcall("toStudio"));
  $("#gsim").addEventListener("change", (e) => {
    st.sim = e.target.checked;
    if (st.gift) {
      $("#fr").dataset.h = "";
      refresh();
    }
  });
  let outOn = false;
  $("#out").addEventListener("click", () => {
    outOn = !outOn;
    try {
      $("#fr").contentWindow.__outro(outOn);
    } catch {
    }
    $("#out").textContent = outOn ? "Повернути чат" : "Показати заглушку";
  });
  $("#cp").addEventListener("click", async () => {
    const t = build();
    try {
      await navigator.clipboard.writeText(t);
    } catch {
      const a = document.createElement("textarea");
      a.value = t;
      document.body.append(a);
      a.select();
      document.execCommand("copy");
      a.remove();
    }
    $("#ok").hidden = false;
    setTimeout(() => $("#ok").hidden = true, 2e3);
  });
  async function sha(t) {
    const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(t));
    return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("");
  }
  function show() {
    const on = unlocked();
    $("#locked").hidden = on;
    $("#open").hidden = !on;
  }
  async function tryCode() {
    const h = await sha($("#code").value.trim().toLowerCase());
    if (h === HASH) {
      sessionStorage.setItem("strimer", "1");
      $("#bad").hidden = true;
      show();
      refresh();
    } else $("#bad").hidden = false;
    $("#code").value = "";
  }
  $("#enter").addEventListener("click", tryCode);
  $("#code").addEventListener("keydown", (e) => {
    if (e.key === "Enter") tryCode();
  });
  show();
  refresh();
})();
(function() {
  const LIVE = "brand_live", box = document.querySelector("#blist");
  if (!box) return;
  const ld = () => {
    try {
      return JSON.parse(localStorage.getItem(LIVE) || "{}") || {};
    } catch {
      return {};
    }
  };
  const sv = (o) => {
    try {
      localStorage.setItem(LIVE, JSON.stringify(o));
    } catch {
    }
    try {
      document.querySelector("#fr").contentWindow.__brand.refreshLive();
    } catch {
    }
  };
  fetch("brand.json?t=" + Date.now(), { cache: "no-store" }).then((r) => r.ok ? r.json() : {}).catch(() => ({})).then((j) => {
    const L = [["qr", "QR"], ["jar", "Банка"], ["banner", "Банер"]];
    L.forEach(([t, nm]) => (Array.isArray(j[t]) ? j[t] : j[t] ? [j[t]] : []).forEach((it, n) => {
      const id = it.id || t + (n + 1), r = document.createElement("div");
      r.className = "gate";
      r.style.alignItems = "center";
      const lab = document.createElement("label");
      lab.className = "chk";
      const cb = document.createElement("input");
      cb.type = "checkbox";
      const st = ld();
      cb.checked = !(st.hide && st.hide[id]) && it.show !== false;
      lab.append(cb, nm + ": " + String(it.title || it.label || it.text || id).slice(0, 28));
      r.append(lab);
      cb.addEventListener("change", () => {
        const o = ld();
        o.hide = o.hide || {};
        o.show = o.show || {};
        o.hide[id] = !cb.checked;
        o.show[id] = cb.checked;
        sv(o);
      });
      if (t === "jar") {
        const inp = document.createElement("input");
        inp.type = "number";
        inp.min = 0;
        inp.step = "any";
        inp.placeholder = "Зібрано";
        inp.setAttribute("aria-label", "Банка: зібрано");
        inp.style.width = "120px";
        inp.value = st.cur && st.cur[id] != null ? st.cur[id] : it.current ?? "";
        inp.addEventListener("change", () => {
          const o = ld();
          o.cur = o.cur || {};
          o.cur[id] = +inp.value || 0;
          sv(o);
        });
        r.append(inp);
      }
      box.append(r);
    }));
    if (!box.children.length) box.textContent = "У brand.json поки нічого нема.";
  });
  document.querySelector("#breset").addEventListener("click", () => {
    try {
      localStorage.removeItem(LIVE);
    } catch {
    }
    try {
      document.querySelector("#fr").contentWindow.__brand.refreshLive();
    } catch {
    }
    location.reload();
  });
})();
