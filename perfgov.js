function initPerfgov({ qs, OBS, AUTOQ, aq, curQ, room }) {
  if (qs.get("perfgov") === "0" || OBS || AUTOQ || qs.get("efir") === "1" || navigator.webdriver || !aq) return;
  const WIN = 2e3, WARM = 1e4, UP_MS = 1e4, TEL = qs.get("telq") !== "0" && matchMedia("(pointer:coarse)").matches, DOWN_P90 = TEL ? 45 : 22, UP_P90 = TEL ? 36 : 12;
  const dpr0 = Math.min(devicePixelRatio || 1, 2);
  const steps = [];
  if (dpr0 > 1) steps.push({ name: "dpr1.0", apply: () => aq.dpr(1 / Math.min(dpr0, 1.5)), undo: () => aq.dpr(1) });
  if (!TEL) steps.push({ name: "dpr0.8", apply: () => aq.dpr(0.8 / Math.min(dpr0, 1.5)), undo: () => aq.dpr(dpr0 > 1 ? 1 / Math.min(dpr0, 1.5) : 1) });
  let snowSaved = null;
  steps.push({
    name: "snow-1",
    apply: () => {
      try {
        const ny = window.__ny;
        if (!ny) return;
        const l = ny.stat().level | 0;
        if (l > 1) {
          snowSaved = l;
          ny.set(l - 1);
        }
      } catch (_) {
      }
    },
    undo: () => {
      try {
        if (snowSaved) {
          window.__ny.set(snowSaved);
          snowSaved = null;
        }
      } catch (_) {
      }
    }
  });
  let idx = 0, persisted = false, t0 = 0, wStart = 0, last = 0, buf = [], bad = 0, goodMs = 0, lastP = 0;
  const p90 = (a) => {
    a = a.slice().sort((x, y) => x - y);
    return a[Math.floor(a.length * 0.9)] || 0;
  };
  let heavyMs = 0, calmUntil = 0;
  const persist = (p) => {
    if (persisted || curQ !== "high") return;
    if (p > 40 && document.visibilityState === "visible" && document.hasFocus()) {
      heavyMs += WIN;
      if (heavyMs >= 6e4) {
        persisted = true;
        try {
          localStorage.setItem("perfgov_q", "mid");
        } catch (_) {
        }
      }
    } else heavyMs = 0;
  };
  let wrapped = false;
  const wrapNy = () => {
    const ny = window.__ny;
    if (wrapped || !ny) return;
    wrapped = true;
    for (const k of ["set", "burst", "throwBall", "melt", "reset", "spray"]) {
      const f = ny[k];
      if (typeof f === "function") ny[k] = function() {
        calmUntil = performance.now() + 1e4;
        return f.apply(this, arguments);
      };
    }
  };
  window.__pgf = (now) => {
    if (!t0) {
      t0 = now;
      last = now;
      return;
    }
    const d = now - last;
    last = now;
    wrapNy();
    if (now - t0 < WARM || now < calmUntil || d > 250 || document.hidden) {
      wStart = 0;
      buf.length = 0;
      return;
    }
    if (!wStart) wStart = now;
    buf.push(d);
    if (now - wStart < WIN) return;
    const p = lastP = p90(buf);
    buf.length = 0;
    wStart = 0;
    if (p > DOWN_P90) {
      goodMs = 0;
      if (++bad >= 2) {
        bad = 0;
        if (idx < steps.length) {
          steps[idx++].apply();
        } else persist(p);
      }
    } else {
      bad = 0;
      if (p < UP_P90) {
        goodMs += WIN;
        if (goodMs >= UP_MS && idx > 0) {
          goodMs = 0;
          steps[--idx].undo();
        }
      } else goodMs = 0;
    }
  };
  window.__pg = { state: () => ({ idx, persisted, p90: lastP, q: curQ, room, saved: (() => {
    try {
      return localStorage.getItem("perfgov_q");
    } catch (_) {
      return null;
    }
  })() }) };
}
export {
  initPerfgov
};
