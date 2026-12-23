(function() {
  "use strict";
  var w = window, d = document, obs = w.obsstudio;
  if (!obs) return;
  try {
    if (new URLSearchParams(location.search).get("son") === "0") return;
  } catch (e) {
  }
  var raf = w.requestAnimationFrame.bind(w), caf = w.cancelAnimationFrame.bind(w);
  var nget = null, hidden0 = false, own = false;
  try {
    var pd = Object.getOwnPropertyDescriptor(w.Document.prototype, "hidden");
    if (pd && pd.get) nget = pd.get;
  } catch (e) {
  }
  if (!nget) {
    try {
      hidden0 = d.hidden === true;
    } catch (e) {
    }
  }
  function nat() {
    return nget ? nget.call(d) === true : null;
  }
  var BASE = 1e9, seq = BASE, pend = /* @__PURE__ */ new Map();
  var hidden = false, loaded = false, asleep = false, shows = 0, wakeMs = null, wakeAt = null, why = "start", batch = 0;
  function report(e) {
    if (w.reportError) w.reportError(e);
    else console.error(e);
  }
  function disarm(x) {
    if (x.nid) {
      caf(x.nid);
      x.nid = 0;
    }
    if (x.tid) {
      clearTimeout(x.tid);
      x.tid = 0;
    }
  }
  function run(id, t) {
    var x = pend.get(id);
    if (!x) return;
    pend.delete(id);
    disarm(x);
    if (wakeAt !== null) {
      wakeMs = performance.now() - wakeAt;
      wakeAt = null;
    }
    x.cb(t);
  }
  function fire(id, t) {
    var x = pend.get(id);
    if (!x) return;
    if (asleep) {
      disarm(x);
      return;
    }
    run(id, t);
  }
  function backup(id, x) {
    if (!x.tid) x.tid = setTimeout(function() {
      x.tid = 0;
      fire(id, performance.now());
    }, 100);
  }
  w.requestAnimationFrame = function(cb) {
    if (typeof cb !== "function") return raf(cb);
    var id = ++seq, x = { cb, nid: 0, tid: 0 };
    pend.set(id, x);
    if (!asleep) {
      x.nid = raf(function(t) {
        x.nid = 0;
        fire(id, t);
      });
      if (hidden) backup(id, x);
    }
    return id;
  };
  w.cancelAnimationFrame = function(id) {
    if (!(id > BASE)) return caf(id);
    var x = pend.get(id);
    if (x) {
      disarm(x);
      pend.delete(id);
    }
  };
  function flush() {
    var ids = [];
    pend.forEach(function(x, id) {
      disarm(x);
      ids.push(id);
    });
    if (batch) caf(batch);
    batch = 0;
    if (!ids.length) return;
    batch = raf(function(t) {
      batch = 0;
      for (var i = 0; i < ids.length && !asleep; i++) {
        try {
          run(ids[i], t);
        } catch (e) {
          report(e);
        }
      }
    });
  }
  function emit() {
    try {
      w.dispatchEvent(new CustomEvent("son", { detail: { asleep } }));
    } catch (e) {
      report(e);
    }
    own = true;
    try {
      d.dispatchEvent(new Event("visibilitychange"));
    } catch (e) {
      report(e);
    }
    own = false;
  }
  function update(reason) {
    var next = hidden && loaded;
    if (next === asleep) return;
    asleep = next;
    why = reason;
    if (asleep) {
      wakeAt = null;
      pend.forEach(disarm);
      if (batch) {
        caf(batch);
        batch = 0;
      }
    } else {
      wakeAt = performance.now();
      flush();
    }
    emit();
  }
  function set(visible, reason) {
    var h = !visible;
    if (h === hidden) return;
    hidden = h;
    if (!h) shows++;
    if (asleep || h && loaded) return update(reason);
    why = h && reason !== "native" ? "loading" : reason;
    pend.forEach(function(x, id) {
      if (h) backup(id, x);
      else if (x.tid) {
        clearTimeout(x.tid);
        x.tid = 0;
      }
    });
  }
  function done(reason) {
    if (loaded) return;
    loaded = true;
    update(reason);
  }
  w.addEventListener("obsSourceVisibleChanged", function(e) {
    set(!!(e && e.detail && e.detail.visible), "event");
  });
  try {
    var prev = obs.onVisibilityChange;
    obs.onVisibilityChange = function(v) {
      set(!!v, "callback");
      if (typeof prev === "function") return prev.apply(this, arguments);
    };
  } catch (e) {
  }
  var seen = nat();
  d.addEventListener("visibilitychange", function() {
    if (own) return;
    var n = nat();
    if (n === null || n === seen) return;
    seen = n;
    set(!n, "native");
  });
  var poll = setInterval(function() {
    var h = d.documentElement;
    if (!h || !h.classList.contains("ready")) return;
    clearInterval(poll);
    setTimeout(function() {
      done("ready");
    }, 3e3);
  }, 500);
  setTimeout(function() {
    clearInterval(poll);
    done("ceiling");
  }, 18e4);
  var startHidden = nget ? seen : hidden0;
  Object.defineProperty(d, "hidden", { configurable: true, get: function() {
    return asleep;
  } });
  Object.defineProperty(d, "visibilityState", { configurable: true, get: function() {
    return asleep ? "hidden" : "visible";
  } });
  if (startHidden) set(false, "native");
  w.__son = {
    get asleep() {
      return asleep;
    },
    get why() {
      return why;
    },
    get shows() {
      return shows;
    },
    get wakeMs() {
      return wakeMs;
    },
    state: function() {
      return { asleep, hidden, loaded, why, shows, wakeMs, pending: pend.size };
    }
  };
})();
