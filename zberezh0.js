(function() {
  "use strict";
  var FLAGS = ["tour", "fire", "v3d", "neytan", "noavatar", "fps", "safe", "keys", "viewers", "autoq"];
  var HIDE = ["fps", "safe", "keys", "viewers"];
  var KEYS = (
    /* karta n723 */
    ["sp_gpu", "sp_chsnd", "kr_state", "kr_lay", "ef_chat", "ef_jar", "ef_c3", "efir_pos", "ny_snow_amount", "ny_snow_dep", "nyr", "ek_mon2", "tq", "sp_snd", "sp_flags", "sp_set", "sp_view", "sp_kam", "sp_krai", "ek_ov", "sp_fps", "sp_nosubs", "sp_nobrand"]
  );
  var WIPE = ["sp_gpu", "sp_chsnd", "sp_flags", "sp_set", "sp_view", "sp_kam", "ef_chat", "ef_c3", "efir_pos", "nyr", "ek_mon2", "ny_snow_amount", "ny_snow_dep", "sp_krai", "ek_ov", "sp_fps", "sp_nosubs", "sp_nobrand", "ny_forever_v1"];
  var MAX = 20480, q0 = new URLSearchParams(location.search), on = q0.get("zber") !== "0", panelReload = false;
  var get = function(k) {
    try {
      return localStorage.getItem(k);
    } catch (e) {
      return null;
    }
  };
  var put = function(k, v) {
    try {
      localStorage.setItem(k, v);
      return true;
    } catch (e) {
      return false;
    }
  };
  var del = function(k) {
    try {
      localStorage.removeItem(k);
    } catch (e) {
    }
  };
  var obj = function(k) {
    try {
      var o = JSON.parse(get(k) || "{}");
      return o && typeof o === "object" && !Array.isArray(o) ? o : {};
    } catch (e) {
      return {};
    }
  };
  var enc = function(s) {
    var b = new TextEncoder().encode(s), r = "", i;
    for (i = 0; i < b.length; i++) r += String.fromCharCode(b[i]);
    return btoa(r).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  };
  var dec = function(s) {
    var r = atob(s.replace(/-/g, "+").replace(/_/g, "/")), b = new Uint8Array(r.length), i;
    for (i = 0; i < r.length; i++) b[i] = r.charCodeAt(i);
    if (b.length > MAX) throw new Error("big");
    return new TextDecoder().decode(b);
  };
  var print = function(s) {
    var h = 2166136261, i;
    for (i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619) >>> 0;
    return h.toString(36) + "." + s.length;
  };
  function importHash() {
    var m = /^#s=([A-Za-z0-9_-]+)$/.exec(location.hash || "");
    if (!m || m[1].length > MAX * 1.4) return false;
    var id = print(m[1]);
    if (get("sp_imp") === id) return false;
    var d = JSON.parse(dec(m[1])), k = d && d.k;
    if (!k || typeof k !== "object" || Array.isArray(k)) return false;
    var inObs = !!window.obsstudio;
    KEYS.forEach(function(n) {
      if (Object.prototype.hasOwnProperty.call(k, n)) {
        if (typeof k[n] === "string" && (inObs || n !== "ef_jar")) put(n, k[n]);
      } else if (inObs && n !== "tq") del(n);
    });
    try {
      sessionStorage.removeItem("cmdmode");
    } catch (e) {
    }
    put("sp_imp", id);
    return true;
  }
  function inject() {
    var saved = obj("sp_flags"), u = new URL(location.href), ch = false, frame = u.searchParams.get("obs") === "1" || u.searchParams.get("lock") === "1";
    FLAGS.forEach(function(n) {
      var v = saved[n];
      if (v !== "0" && v !== "1") return;
      if (u.searchParams.has(n) || frame && HIDE.indexOf(n) >= 0) return;
      u.searchParams.set(n, v);
      ch = true;
    });
    if (ch) history.replaceState(history.state, "", u.pathname + u.search + u.hash);
  }
  if (on) {
    try {
      importHash();
    } catch (e) {
    }
    try {
      inject();
    } catch (e) {
    }
    try {
      panelReload = !!sessionStorage.getItem("sp_open");
    } catch (e) {
    }
    try {
      var c = obj("sp_set").cmd;
      if ((c === "all" || c === "mods" || c === "off") && !sessionStorage.getItem("cmdmode")) sessionStorage.setItem("cmdmode", c);
    } catch (e) {
    }
  }
  var touched = false, MOVE = /^(Key[WASDQEC]|Arrow|Space|Shift|Digit[1-7])/;
  function watch() {
    addEventListener("keydown", function(e) {
      if (MOVE.test(e.code || "") && !(e.target && /INPUT|TEXTAREA/.test(e.target.tagName))) touched = true;
    }, true);
    var p = function(e) {
      var t = e.target;
      if (t && (t.id === "gl" || t.id === "stage")) touched = true;
    };
    ["pointerdown", "wheel", "touchstart"].forEach(function(n) {
      addEventListener(n, p, { capture: true, passive: true });
    });
  }
  if (on) watch();
  var note = function(row) {
    try {
      if (!row) return;
      var s = row.querySelector(".zbn");
      if (!s) {
        s = document.createElement("small");
        s.className = "zbn";
        (row.querySelector(".spl") || row).appendChild(s);
      }
      s.textContent = "збережено";
      clearTimeout(s._t);
      s._t = setTimeout(function() {
        s.remove();
      }, 1500);
    } catch (e) {
    }
  };
  var setVal = function(k, v) {
    var o = obj("sp_set");
    o[k] = v;
    put("sp_set", JSON.stringify(o));
  };
  var chatPct = function() {
    try {
      return window.__kr.st().chat;
    } catch (e) {
      return null;
    }
  };
  var READY = {
    cam: function() {
      return window.__camMode && window.__dron1Api && window.__polit;
    },
    fov: function() {
      return window.__setFov && window.__app;
    },
    chatkk: function() {
      return window.__chatScale && window.__kr;
    },
    snowlvl: function() {
      return window.__ny && window.__ny.set;
    }
  };
  function explicit(p, q) {
    if (p === "cam") return q.has("cam") || q.has("pose") && !panelReload;
    if (p === "fov") return q.has("fov");
    if (p === "snowlvl") return /^[0-3]$/.test(q.get("snow") || "");
    return false;
  }
  var flat = function(list) {
    return list.reduce(function(a, it) {
      return a.concat(it.t === "fold" ? flat(it.items) : [it]);
    }, []);
  };
  var isReady = function() {
    return document.documentElement.classList.contains("ready") && !!window.__app;
  };
  function parseView() {
    var v = (get("sp_view") || "").split(",").map(Number);
    return v.length === 5 && v.every(Number.isFinite) ? v : null;
  }
  function viewWanted(q) {
    if (q.has("pose") || q.has("cam") || q.has("dir") || q.has("gift") || q.get("obs") === "1" || q.get("tour") === "1") return false;
    var m = obj("sp_set").cam;
    return !(m && String(m) !== "1");
  }
  function startView() {
    var v = parseView(), q = new URLSearchParams(location.search);
    if (!v || !viewWanted(q)) return;
    var noIntro = q.get("nointro") === "1", flew = false, waited = 0, all = 0;
    var halt = function() {
      if (document.documentElement.classList.contains("auto")) {
        var b = document.getElementById("bAuto");
        if (b) b.click();
      }
    };
    var iv = setInterval(function() {
      if (touched || ++all > 3e3) return clearInterval(iv);
      if (!isReady() || window.__start && window.__start.active) return;
      ++waited;
      var A = window.__app;
      if (noIntro) {
        clearInterval(iv);
        halt();
        A.setPose(v[0], v[1], v[2], v[3], v[4]);
        return;
      }
      var fl = !!(A.intro && A.intro().flying);
      if (fl) {
        flew = true;
        return;
      }
      if (!flew && waited < 100) return;
      clearInterval(iv);
      glide(A, v, halt);
    }, 100);
  }
  function glide(A, v, halt) {
    halt();
    var D = 180 / Math.PI, c2 = A.cur, a = [c2.x, c2.y, c2.z, c2.yaw * D, c2.pitch * D], d = v.map(function(x, i) {
      return x - a[i];
    }), t0 = performance.now();
    d[3] = (d[3] % 360 + 540) % 360 - 180;
    (function step() {
      if (touched) return;
      var u = Math.min(1, (performance.now() - t0) / 1800), e = u * u * (3 - 2 * u), p = a.map(function(x, i) {
        return x + d[i] * e;
      });
      halt();
      A.setPose(p[0], p[1], p[2], p[3], p[4]);
      if (u < 1) requestAnimationFrame(step);
    })();
  }
  function restore(items) {
    if (!on) return;
    startView();
    var done = {}, n = 0, all = 0;
    var iv = setInterval(function() {
      var saved = obj("sp_set"), q = new URLSearchParams(location.search), left = 0;
      if (isReady()) flat(items()).forEach(function(it) {
        var p = it.p;
        if (!p || p === "cmd" || done[p] || saved[p] == null) return;
        if (explicit(p, q) || p === "cam" && (touched || window.__kamStop && window.__kamStop.holding()) || p === "chatkk" && saved.krc != null && chatPct() != null && saved.krc !== chatPct()) {
          done[p] = 1;
          return;
        }
        if (READY[p] && !READY[p]()) {
          left++;
          return;
        }
        try {
          if (p !== "chatkk" && String(it.get()) === String(saved[p])) {
            done[p] = 1;
            return;
          }
          if (it.set(saved[p]) === false) left++;
          else done[p] = 1;
        } catch (e) {
          left++;
        }
      });
      else left = 1;
      if (++all >= 600 || isReady() && (!left || ++n >= 40)) clearInterval(iv);
    }, 500);
  }
  window.__zber = {
    on,
    restore,
    note,
    flag: function(n, v, it) {
      if (!on || FLAGS.indexOf(n) < 0) return;
      var o = obj("sp_flags");
      if (v == null || it && it.off === "0" && v === it.on) delete o[n];
      else o[n] = v;
      put("sp_flags", JSON.stringify(o));
    },
    val: function(it, v, row) {
      if (!on || !it) return;
      if (!it.p) {
        if (/^(Скло чату|Розмір чату|Скільки снігу|Де чат|Заломлення|Ширина краю|Мутність|Затемнення)$/.test(it.l)) note(row);
        return;
      }
      setVal(it.p, v);
      if (it.p === "chatkk") setVal("krc", chatPct());
      note(row);
    },
    view: function() {
      if (!on || !window.__app) return false;
      var c2 = window.__app.cur, D = 180 / Math.PI;
      put("sp_view", [c2.x, c2.y, c2.z, c2.yaw * D, c2.pitch * D].map(function(x) {
        return +x.toFixed(3);
      }).join(","));
      var o = obj("sp_set");
      if (o.cam != null) {
        delete o.cam;
        put("sp_set", JSON.stringify(o));
      }
      var b = document.querySelector('[data-k^="Стартовий вид:"]');
      note(b && b.closest(".spr"));
      return true;
    },
    viewClear: function() {
      if (!on) return false;
      del("sp_view");
      return true;
    },
    link: function(u) {
      u.hash = "";
      u.searchParams.delete("zber");
      if (!on) return u;
      var f = obj("sp_flags"), k = {}, m = obj("sp_set").cam;
      FLAGS.forEach(function(n) {
        if (f[n] != null && u.searchParams.get(n) === f[n]) u.searchParams.delete(n);
      });
      if (get("sp_view") || m && String(m) !== "1") u.searchParams.delete("pose");
      KEYS.forEach(function(n) {
        var v = get(n);
        if (v != null) k[n] = v;
      });
      var s = enc(JSON.stringify({ v: 1, t: Date.now(), k }));
      if (s.length <= MAX * 1.3) u.hash = "s=" + s;
      return u;
    },
    wipe: function() {
      WIPE.forEach(del);
      addEventListener("pagehide", function() {
        del("ny_forever_v1");
      });
      try {
        sessionStorage.removeItem("cmdmode");
        sessionStorage.removeItem("sp_open");
      } catch (e) {
      }
    }
  };
})();
