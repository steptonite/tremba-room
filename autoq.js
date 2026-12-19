function initAutoq({ ROOM, qs }) {
  const aq = window.__aq;
  if (!aq) return;
  const LAD = [{ d: 0.6, fx: 1, snow: 0 }, { d: 0.75, fx: 1, snow: 1 }, { d: 1, fx: 0, snow: 2 }];
  const S = window.__autoq = { lvl: 2, ok: 0, bad: 0, t0: performance.now(), lastChg: performance.now(), lastDown: -1e9, log: [] };
  const apply = (i) => {
    const L = LAD[i];
    try {
      aq.dpr(L.d);
      aq.fx(!!L.fx);
      aq.snow(L.snow);
    } catch (e) {
      console.warn("autoq", e);
    }
    S.log.push([Math.round(performance.now()), i, window.__fps || 0]);
    S.lvl = i;
    S.lastChg = performance.now();
    S.ok = S.bad = 0;
  };
  setInterval(() => {
    if (document.hidden || window.__paused) {
      S.ok = S.bad = 0;
      return;
    }
    const now = performance.now();
    if (now - S.t0 < 6e3) return;
    const f = window.__fps || 0;
    S.bad = f < 40 ? S.bad + 1 : 0;
    S.ok = f >= 55 ? S.ok + 1 : 0;
    if (S.bad >= 2 && S.lvl > 0) {
      S.lastDown = now;
      apply(S.lvl - 1);
    } else if (S.ok >= 5 && S.lvl < LAD.length - 1 && now - S.lastChg > 8e3 && now - S.lastDown > 3e4) apply(S.lvl + 1);
  }, 1e3);
}
export {
  initAutoq
};
