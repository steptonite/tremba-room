const LS = "ek_ov", CAM_GAP = 2e3, SET_GAP = 700, VOL = 0.5;
const EFIR_ZONE = { nx: 0.497, ny: 0.482, fx: 0.484, fy: 0.484, fill: 0.86 };
const FULL_ZONE = { nx: 0, ny: 0, fx: 1, fy: 0.973, fill: 0.74 };
const KIND = { "кліпи": "clips", "клипи": "clips", "клипы": "clips", "чат": "chat", "картка": "card", "карточка": "card", "гримні": "hrymni", "авто": null };
const NAME = { clips: "кліпи", yt: "відео", chat: "чат", card: "картка", hrymni: "гримні", stub: "заставка", auto: "авто" };
const ON = /^(on|вкл|увімк|увімкнути|1)$/, OFF = /^(off|викл|вимк|вимкнути|0)$/;
const norm = (s) => String(s || "").toLowerCase().replace(/[ʼ’`´']/g, "'").replace(/\s+/g, " ").trim();
function parse(text) {
  const m = norm(text);
  if (m[0] !== "!") return null;
  const w = m.split(" "), mm = /^!(монітор|монитор)([1-9])?$/.exec(w[0]);
  if (mm) {
    const a = w.slice(1);
    if (mm[2]) a.unshift(mm[2]);
    if (!a.length) return { t: "mon", act: "next" };
    if (a.length === 1 && (a[0] === "авто" || a[0] === "назад")) return { t: "mon", act: "back" };
    if (/^(всі|усі|все)$/.test(a[0]) && a[1] === "звук" && a.length === 3) return ON.test(a[2]) ? { t: "mon", act: "sound", n: "all", on: true } : OFF.test(a[2]) ? { t: "mon", act: "sound", n: "all", on: false } : { t: "mon", act: "bad" };
    if (!/^\d{1,2}$/.test(a[0])) return { t: "mon", act: "bad" };
    const n = +a[0];
    if (a.length === 1) return { t: "mon", act: "go", n };
    if (a[1] === "звук") return a.length === 2 ? { t: "mon", act: "sound", n, on: null } : ON.test(a[2]) ? { t: "mon", act: "sound", n, on: true } : OFF.test(a[2]) ? { t: "mon", act: "sound", n, on: false } : { t: "mon", act: "bad" };
    return a.length === 2 && Object.prototype.hasOwnProperty.call(KIND, a[1]) ? { t: "mon", act: "kind", n, kind: KIND[a[1]] } : { t: "mon", act: "bad" };
  }
  if (w[0] === "!проєктор" || w[0] === "!проектор") {
    if (w[1] === "звук") return w.length === 2 ? { t: "proj", kind: "sound", on: null } : w.length === 3 && (ON.test(w[2]) || OFF.test(w[2])) ? { t: "proj", kind: "sound", on: ON.test(w[2]) } : { t: "proj", kind: "bad" };
    const k = KIND[w[1]];
    return w.length === 2 && (w[1] === "авто" || k === "clips" || k === "chat" || k === "card") ? { t: "proj", kind: w[1] === "авто" ? "auto" : k } : { t: "proj", kind: "bad" };
  }
  if (w[0] === "!полотно" && /^(чат|картка|карточка|авто)$/.test(w[1] || "")) return { t: "syn" };
  if (w[0] === "!скинути") return { t: "reset" };
  return null;
}
function order(screens) {
  return screens.slice().sort((a, b) => {
    const A = a.plate.center, B = b.plate.center;
    return Math.abs(A[0] - B[0]) < 1 ? B[1] - A[1] : A[0] - B[0];
  }).map((s) => s.idx);
}
const MONFRAC = [0.27, 0.19, 0.18, 0.11, 0.2, 0.29];
function fitDist(P, vfov, aspect, z) {
  const t = Math.tan(vfov * Math.PI / 360);
  if (P.frac) {
    const rim = P.w_m ? 0.024 * P.w / P.w_m : 0, h = (P.h + rim) / 2, w = (P.w + rim) / 2;
    let d = Math.max(h / (t * P.frac), w / (t * aspect * 0.9));
    if (z.fx < 1) d = Math.max(d, h / (t * 0.85 * z.fy), w / (t * aspect * 0.85 * z.fx));
    return d;
  }
  return Math.max(P.h / 2 / (t * z.fill * z.fy), P.w / 2 / (t * aspect * z.fill * z.fx));
}
function poseFor(P, vfov, aspect, z, az, k, aim, o) {
  const N = P.normal, C = P.center, d = fitDist(P, vfov, aspect, z) * k, ca = Math.cos(az), sa = Math.sin(az);
  const nx = N[0] * ca + N[2] * sa, ny = N[1], nz = -N[0] * sa + N[2] * ca, l = Math.hypot(nx, ny, nz) || 1;
  o.x = C[0] + nx / l * d;
  o.y = C[1] + ny / l * d;
  o.z = C[2] + nz / l * d;
  o.yaw = Math.atan2(nx, nz);
  o.pitch = -Math.asin(ny / l);
  if (aim) {
    const t = Math.tan(vfov * Math.PI / 360);
    o.yaw -= Math.atan(aim[0] * t * aspect);
    o.pitch += Math.atan(aim[1] * t);
  }
  return o;
}
function initMonitor(ctx, opt = {}) {
  const W = window;
  if (W.__monitor) return W.__monitor;
  const { camera, qs, OBS } = ctx, A = opt.api, aim = opt.ef2aim || null;
  const zone = qs.get("efir") === "1" ? EFIR_ZONE : FULL_ZONE;
  const ek = () => W.__ekrany && W.__ekrany.setKind ? W.__ekrany : null;
  const now = () => performance.now();
  const toast = (m, ok) => {
    try {
      W.__kr && W.__kr.toast(m, ok !== false);
    } catch (e) {
    }
  };
  const S = { active: false, phase: "", n: 0, az: 0, k: 1, t: 0, T: 1, lift: 0, stepped: false, saved: null, fov: 0, asp: 0, wait: 0, finishing: false };
  const from = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0 }, to = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0 }, out = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0 };
  let lx = 0, ly = 0, lensOn = false, lastCam = -1e9, lastSet = -1e9, lastDeny = -1e9;
  const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
  const copy = (d, s) => {
    d.x = s.x;
    d.y = s.y;
    d.z = s.z;
    d.yaw = s.yaw;
    d.pitch = s.pitch;
    return d;
  };
  const screenOf = (n) => {
    const e = ek();
    if (!e) return null;
    const idx = order(e.J.screens)[n - 1];
    return idx === void 0 ? null : e.J.screens.find((s) => s.idx === idx);
  };
  function clear(c, C) {
    try {
      if (W.__kol && W.__kol.inside(c, 0.12)) return false;
      const s = W.__surf;
      if (!s || !s.hasFloor) return true;
      for (let u = 0.08; u < 0.7; u += 0.04) {
        const x = c.x + (C[0] - c.x) * u, y = c.y + (C[1] - c.y) * u, z = c.z + (C[2] - c.z) * u;
        if (s.hasFloor(x, z) && s.heightAt(x, z) > y) return false;
      }
    } catch (e) {
    }
    return true;
  }
  function fits(P, az, k) {
    const t = Math.tan(camera.fov * Math.PI / 360), hw = P.w / 2, near = fitDist(P, camera.fov, camera.aspect, zone) * k - hw * Math.abs(Math.sin(az));
    return near > 0 && hw * Math.cos(az) <= 0.96 * zone.fx * t * camera.aspect * near && P.h / 2 <= 0.96 * zone.fy * t * near;
  }
  function choose(P, n) {
    const c = {}, K = [1, 1.02, 0.98], D = [0, 4, -4, 8, -8];
    for (const k of K) for (const deg of D) {
      const az = deg * Math.PI / 180;
      if (!fits(P, az, k)) continue;
      if (clear(poseFor(P, camera.fov, camera.aspect, zone, az, k, null, c), P.center)) return { az, k };
    }
    for (const k of K) for (const deg of D) {
      const az = deg * Math.PI / 180;
      if (!fits(P, az, k)) continue;
      poseFor(P, camera.fov, camera.aspect, zone, az, k, null, c);
      if (!(W.__kol && W.__kol.inside(c, 0.12))) return { az, k };
    }
    for (const k of K) for (const deg of D) {
      const az = deg * Math.PI / 180;
      if (!fits(P, az, k)) continue;
      poseFor(P, camera.fov, camera.aspect, zone, az, k, null, c);
      if (!(W.__kol && W.__kol.inside(c, 0.02))) return { az, k };
    }
    return { az: 0, k: 1 };
  }
  function liftFor(a, b) {
    const s = W.__surf;
    let need = 0;
    if (!s || !s.hasFloor) return 0;
    try {
      for (let u = 0.1; u < 0.95; u += 0.05) {
        const x = a.x + (b.x - a.x) * u, z = a.z + (b.z - a.z) * u;
        if (!s.hasFloor(x, z)) continue;
        const d = s.heightAt(x, z) + 0.25 * s.wpm - (a.y + (b.y - a.y) * u);
        if (d > 0) need = Math.max(need, d / Math.sin(Math.PI * u));
      }
    } catch (e) {
    }
    return Math.min(need, 1.5 * (s.wpm || 1));
  }
  function flight(target) {
    copy(from, A.pose());
    copy(out, from);
    copy(to, target);
    to.yaw = from.yaw + wrap(to.yaw - from.yaw);
    const d = Math.hypot(to.x - from.x, to.y - from.y, to.z - from.z), wpm = W.__surf && W.__surf.wpm || 5.9;
    S.T = Math.max(1.6, Math.min(4, 0.9 + d / (1.8 * wpm), 4));
    S.t = 0;
    S.path = W.__kol && W.__kol.shliakh ? W.__kol.shliakh(from, to) : null;
    S.lift = S.path ? 0 : liftFor(from, to);
  }
  const plateOf = (sc, n) => Object.assign({}, sc.plate, { frac: MONFRAC[n - 1] });
  function aimAt(sc) {
    const t = poseFor(plateOf(sc, S.n), camera.fov, camera.aspect, zone, S.az, S.k, aim, {});
    S.fov = camera.fov;
    S.asp = camera.aspect;
    return t;
  }
  const preset = {
    human: true,
    sticky: () => S.active && !S.finishing,
    polit: true,
    soft: true,
    roll: 0,
    step(dt) {
      S.stepped = true;
      if (S.phase === "fly" || S.phase === "back") {
        S.t += dt;
        const r = Math.min(1, S.t / S.T), u = r * r * (3 - 2 * r);
        out.x = from.x + (to.x - from.x) * u;
        out.y = from.y + (to.y - from.y) * u + S.lift * Math.sin(Math.PI * u);
        out.z = from.z + (to.z - from.z) * u;
        out.yaw = from.yaw + (to.yaw - from.yaw) * u;
        out.pitch = from.pitch + (to.pitch - from.pitch) * u;
        if (S.path) S.path(u, out);
        if (r >= 1) {
          if (S.phase === "back") return null;
          S.phase = "hold";
        }
      } else if (S.phase === "hold") {
        if (Math.abs(camera.fov - S.fov) > 0.05 || Math.abs(camera.aspect - S.asp) > 1e-3) {
          const sc = screenOf(S.n);
          if (sc) {
            const t = aimAt(sc);
            t.yaw = out.yaw + wrap(t.yaw - out.yaw);
            copy(to, t);
          }
        }
        const k = 1 - Math.exp(-dt * 5);
        out.x += (to.x - out.x) * k;
        out.y += (to.y - out.y) * k;
        out.z += (to.z - out.z) * k;
        out.yaw += (to.yaw - out.yaw) * k;
        out.pitch += (to.pitch - out.pitch) * k;
      }
      return out;
    },
    stop() {
      const done = S.finishing || S.phase === "back" && S.t >= S.T, sv = S.saved;
      S.active = false;
      S.phase = "";
      S.saved = null;
      S.finishing = false;
      if (done && sv && sv.lock) setTimeout(() => {
        if (W.__kamStop) W.__kamStop.set(true, { pose: sv.pose, saved: sv.prior });
      }, 0);
      if (done && sv && sv.er) setTimeout(() => {
        try {
          W.__efirER.start(sv.erT);
        } catch (e) {
        }
      }, 0);
    }
  };
  function capture() {
    const K = W.__kamStop;
    if (K && K.held()) return { pose: K.pose(), lock: true, prior: K.saved(), auto: false, mode: 0, soft: false, er: false, erT: 0, obsAuto: false };
    const P = W.__polit, M = W.__camMode, ER = W.__efirER;
    const st2 = P && P.state && P.state() || {};
    const er = !!(ER && ER.run && ER.run());
    return {
      pose: Object.assign({}, A.pose()),
      auto: !!st2.auto,
      mode: M ? M.get() : 0,
      soft: !!(M && M.soft && M.soft()),
      er,
      erT: er ? ER.t() : 0,
      obsAuto: !!(OBS && document.documentElement.classList.contains("auto"))
    };
  }
  function go(n) {
    const sc = screenOf(n);
    if (!sc) {
      toast("Моніторів: " + (ek() && ek().J.screens.length || 0), false);
      return false;
    }
    if (!S.active) {
      S.saved = capture();
      if (S.saved.lock) W.__kamStop.yield();
      try {
        W.__polit && W.__polit.stop();
      } catch (e) {
      }
      S.active = true;
    }
    S.n = n;
    const c = choose(plateOf(sc, n), n);
    S.az = c.az;
    S.k = c.k;
    flight(aimAt(sc));
    S.phase = "fly";
    S.stepped = true;
    A.run(preset);
    toast("Монітор " + n + ": " + label(sc.idx));
    return true;
  }
  function back() {
    if (!S.active || S.phase === "back" || S.phase === "wait") return false;
    const sv = S.saved;
    toast("Камера: назад");
    if (sv.lock || sv.er) {
      flight(sv.pose);
      S.phase = "back";
      return true;
    }
    if (sv.soft && sv.mode > 2) {
      S.phase = "wait";
      S.wait = 0;
      try {
        W.__camMode.set(sv.mode, { silent: true });
      } catch (e) {
      }
      return true;
    }
    if (sv.auto) {
      S.phase = "wait";
      S.wait = 0;
      try {
        if (sv.mode === 2 && W.__camMode) W.__camMode.set(2, { silent: true });
        else W.__polit.auto(true);
      } catch (e) {
      }
      return true;
    }
    if (sv.obsAuto) {
      S.finishing = true;
      A.stop();
      return true;
    }
    flight(sv.pose);
    S.phase = "back";
    return true;
  }
  W.__monFrame = (dt) => {
    if (S.active) {
      if (S.phase === "wait") {
        S.wait += dt;
        if (!S.stepped) {
          S.active = false;
          S.saved = null;
        } else if (S.wait > 6) {
          S.finishing = true;
          A.stop();
        }
      } else if (!S.stepped) {
        S.active = false;
        S.phase = "";
        S.saved = null;
      }
      S.stepped = false;
    }
    const held = S.active && (S.phase === "fly" || S.phase === "hold"), k = 1 - Math.exp(-dt * 3);
    lx += ((held ? zone.nx : 0) - lx) * k;
    ly += ((held ? zone.ny : 0) - ly) * k;
    if (S.active || Math.abs(lx) > 5e-4 || Math.abs(ly) > 5e-4) {
      const fw = 1e3 * camera.aspect;
      camera.setViewOffset(fw, 1e3, -lx * fw / 2, ly * 500, fw, 1e3);
      lensOn = true;
    } else if (lensOn) {
      lx = ly = 0;
      lensOn = false;
      camera.clearViewOffset();
    }
  };
  const snd = { m: /* @__PURE__ */ new Map(), proj: false, on: /* @__PURE__ */ new Set(), last: 0, timer: 0, hint: false, armed: false };
  const mute = (v) => {
    if (v) {
      try {
        v.muted = true;
        v.volume = 1;
      } catch (e) {
      }
    }
  };
  function arm() {
    if (!snd.hint) {
      snd.hint = true;
      toast("Клацни по сторінці, щоб увімкнути звук", false);
    }
    if (snd.armed) return;
    snd.armed = true;
    addEventListener("pointerdown", () => {
      snd.armed = false;
      snd.on.clear();
    }, { once: true, capture: true });
  }
  function unmute(v) {
    const ua = typeof navigator !== "undefined" && navigator.userActivation;
    if (!OBS && ua && !ua.hasBeenActive) {
      arm();
      return;
    }
    const no = () => {
      mute(v);
      try {
        const q = v.play();
        q && q.catch && q.catch(() => {
        });
      } catch (e) {
      }
      arm();
    };
    try {
      v.volume = 0;
      v.muted = false;
      const p = v.play();
      p && p.catch && p.catch((e) => {
        if (e && e.name === "AbortError") return;
        no();
      });
    } catch (e) {
      no();
    }
  }
  function keep() {
    const list = [...snd.m.keys()].sort((a, b) => a - b);
    if (list.length) st.s = list;
    else delete st.s;
    if (snd.proj) st.ps = 1;
    else delete st.ps;
    save();
  }
  function soundTick() {
    const e = ek(), want = /* @__PURE__ */ new Set();
    if (e) {
      for (const [n, q] of snd.m) {
        if (e.hasVideo(q.idx)) q.had = true;
        else if (q.had) {
          soundOff(n);
          continue;
        }
        const v = e.videoOf(q.idx);
        if (v) want.add(v);
      }
      if (snd.proj && projT) {
        const v = e.projEl();
        if (v) want.add(v);
      }
    }
    for (const v of snd.on) if (!want.has(v)) {
      mute(v);
      snd.on.delete(v);
    }
    const lvl = VOL / Math.sqrt(want.size || 1);
    for (const v of want) {
      if (!snd.on.has(v)) {
        snd.on.add(v);
        unmute(v);
      } else if (!v.muted && Math.abs(v.volume - lvl) > 1e-3) {
        try {
          v.volume = v.volume < lvl ? Math.min(lvl, v.volume + 0.05) : Math.max(lvl, v.volume - 0.05);
        } catch (e2) {
        }
      }
    }
    if (!snd.m.size && !snd.proj) {
      clearInterval(snd.timer);
      snd.timer = 0;
      snd.hint = false;
    }
  }
  const run = () => {
    if (!snd.timer) snd.timer = setInterval(soundTick, 100);
    soundTick();
  };
  function soundOff(n) {
    const q = snd.m.get(n);
    if (!q) return;
    snd.m.delete(n);
    const e = ek();
    if (e) e.hold(q.idx, false);
    if (snd.last === n) snd.last = [...snd.m.keys()].pop() || 0;
    keep();
    run();
  }
  const allOff = () => {
    for (const n of [...snd.m.keys()]) soundOff(n);
  };
  function soundOn(n, sc, quiet) {
    snd.m.set(n, { idx: sc.idx, had: false });
    snd.last = n;
    ek().hold(sc.idx, true);
    keep();
    run();
    if (!quiet) soundLabel(n);
  }
  function projSound(on) {
    if (snd.proj === !!on) return;
    snd.proj = !!on;
    keep();
    run();
  }
  function hasAudio(v) {
    if (!v) return null;
    if (v.audioTracks) return v.readyState ? v.audioTracks.length > 0 : null;
    if (typeof v.mozHasAudio === "boolean") return v.readyState ? v.mozHasAudio : null;
    if (typeof v.webkitAudioDecodedByteCount !== "number") return null;
    if (v.webkitAudioDecodedByteCount > 0) return true;
    return v.webkitVideoDecodedByteCount > 0 && v.currentTime > 0.5 ? false : null;
  }
  function soundLabel(n, left) {
    const q = snd.m.get(n);
    if (!q) return;
    const has = hasAudio(ek().videoOf(q.idx));
    if (has === null && (left === void 0 ? 30 : left) > 0) {
      setTimeout(() => soundLabel(n, (left === void 0 ? 30 : left) - 1), 200);
      return;
    }
    toast(has === false ? "Монітор " + n + ": у цьому кліпі нема звуку" : "Монітор " + n + ": звук on", has !== false);
  }
  const load = () => {
    try {
      const o = JSON.parse(localStorage.getItem(LS) || "{}");
      return o && typeof o === "object" ? o : {};
    } catch (e) {
      return {};
    }
  };
  let st = load();
  st.k = st.k || {};
  const save = () => {
    try {
      localStorage.setItem(LS, JSON.stringify(st));
    } catch (e) {
    }
  };
  const label = (idx) => {
    const e = ek();
    return e && NAME[e.what(idx)] || "екран";
  };
  let projT = 0;
  function projClips(on) {
    const e = ek();
    if (!e) return false;
    if (on && !e.projector(true)) return false;
    if (on) {
      W.__projVid = () => e.projVideo();
      const kl = new URLSearchParams(location.search).get("klfps") !== "0";
      if (!projT) projT = setInterval(() => {
        if (document.hidden) return;
        const v = kl && e.projEl();
        if (v && typeof v.requestVideoFrameCallback === "function") return;
        W.__chatDirty && W.__chatDirty();
      }, 66);
    } else {
      projSound(false);
      e.projector(false);
      W.__projVid = null;
      if (projT) {
        clearInterval(projT);
        projT = 0;
        W.__chatDirty && W.__chatDirty();
      }
    }
    return true;
  }
  function setKind(sc, kind) {
    const r = ek().setKind(sc.idx, kind);
    if (r !== "ok") return r;
    if (kind) st.k[sc.idx] = kind;
    else delete st.k[sc.idx];
    if (kind === "hrymni") {
      for (const i of Object.keys(st.k)) if (+i !== sc.idx && st.k[i] === "hrymni") st.k[i] = "chat";
    }
    save();
    return r;
  }
  function reset() {
    allOff();
    projSound(false);
    projClips(false);
    const e = ek();
    if (e) {
      for (const s of e.J.screens) if (st.k[s.idx]) e.setKind(s.idx, null);
    }
    st = { k: {} };
    try {
      localStorage.removeItem(LS);
    } catch (x) {
    }
    back();
  }
  let tries = 0;
  const boot = setInterval(() => {
    const e = ek();
    if (!e) {
      if (++tries > 240) clearInterval(boot);
      return;
    }
    clearInterval(boot);
    for (const i of Object.keys(st.k)) if (e.J.screens.some((s) => s.idx === +i) && Object.values(KIND).includes(st.k[i])) e.setKind(+i, st.k[i]);
    {
      const ps = !!(st.ps && st.p);
      for (const n of [].concat(st.s || [])) {
        const q = screenOf(n);
        if (q) soundOn(n, q, true);
      }
      snd.proj = ps;
      keep();
      if (ps) run();
    }
    if (st.p) {
      let n = 0;
      const w = setInterval(() => {
        if (!st.p || projClips(true) || ++n > 120) clearInterval(w);
      }, 1e3);
    }
  }, 500);
  function hook(login, text, tags, isMod) {
    try {
      const c = parse(text);
      if (!c) return;
      if (!isMod) {
        if (c.t !== "mon" && c.t !== "proj") return;
        const t2 = now();
        if (t2 - lastDeny > 1e4) {
          lastDeny = t2;
          toast("@" + String(login || "?") + ": лише модератор", false);
        }
        return;
      }
      if (c.t === "syn") {
        projClips(false);
        delete st.p;
        save();
        return;
      }
      if (c.t === "reset") return reset();
      if (!ek()) return toast("Монітори ще вантажаться", false);
      const t = now();
      if (tags && tags._test) lastCam = lastSet = -1e9;
      if (c.t === "proj") {
        if (c.kind === "bad") return toast("!проєктор кліпи, чат, картка або авто", false);
        if (t - lastSet < SET_GAP) return;
        lastSet = t;
        if (c.kind === "sound") {
          const on2 = c.on === null ? !snd.proj : c.on;
          if (on2 && !projT) return toast("Спершу увімкни кліпи на проєкторі", false);
          projSound(on2);
          return toast("Проєктор: звук " + (on2 ? "on" : "off"));
        }
        if (c.kind === "clips") {
          if (!projClips(true)) return toast("Спершу увімкни кліпи на якомусь моніторі", false);
          st.p = 1;
          save();
          return toast("Проєктор: кліпи");
        }
        projClips(false);
        delete st.p;
        save();
        if (W.__kr) W.__kr.say(login, "!полотно " + (c.kind === "chat" ? "чат" : c.kind === "card" ? "картка" : "авто"), true, tags);
        return;
      }
      if (c.act === "bad") return toast("!монітор N [кліпи|чат|картка|гримні|авто|звук on/off]", false);
      if (c.act === "back") {
        if (t - lastCam < CAM_GAP) return;
        lastCam = t;
        back();
        return;
      }
      if (c.act === "go" || c.act === "next") {
        if (t - lastCam < CAM_GAP) return;
        lastCam = t;
        go(c.act === "go" ? c.n : (S.active ? S.n : 0) % ek().J.screens.length + 1);
        return;
      }
      if (c.act === "sound" && c.n === "all") {
        if (t - lastSet < SET_GAP) return;
        lastSet = t;
        if (!c.on) {
          allOff();
          projSound(false);
          return toast("Увесь звук off");
        }
        let k = 0;
        order(ek().J.screens).forEach((idx, i) => {
          if (!ek().hasVideo(idx)) return;
          k++;
          if (!snd.m.has(i + 1)) soundOn(i + 1, screenOf(i + 1), true);
        });
        return toast(k ? "Звук моніторів: " + k : "На моніторах нема відео", k > 0);
      }
      const sc = screenOf(c.n);
      if (!sc) return toast("Моніторів: " + ek().J.screens.length, false);
      if (t - lastSet < SET_GAP) return;
      lastSet = t;
      if (c.act === "kind") {
        const r = setKind(sc, c.kind);
        if (r === "ok") {
          for (const [n, q] of [...snd.m]) if (!ek().hasVideo(q.idx)) soundOff(n);
        }
        return toast(r === "ok" ? "Монітор " + c.n + ": " + (c.kind ? NAME[c.kind] : "авто") : r === "limit" ? "Забагато відео: прибери кліпи з іншого монітора" : "Кліпи зараз вимкнені", r === "ok");
      }
      const on = c.on === null ? !snd.m.has(c.n) : c.on;
      if (!on) {
        soundOff(c.n);
        return toast("Монітор " + c.n + ": звук off");
      }
      if (!ek().hasVideo(sc.idx)) return toast("На моніторі " + c.n + " нема відео", false);
      if (!(S.active && S.n === c.n && (S.phase === "fly" || S.phase === "hold")) && t - lastCam >= CAM_GAP) {
        lastCam = t;
        if (!go(c.n)) return;
      }
      soundOn(c.n, sc);
    } catch (e) {
      console.warn("monitor", e);
    }
  }
  (W.__chatHooks = W.__chatHooks || []).push(hook);
  return W.__monitor = {
    hook,
    go,
    back,
    reset,
    capture,
    locked: () => S.active && S.phase !== "wait" && !S.finishing,
    saved: () => S.saved,
    drop: () => {
      S.active = false;
      S.phase = "";
      S.saved = null;
      S.finishing = false;
    },
    free: () => {
      S.active = false;
      S.phase = "";
      S.saved = null;
      S.finishing = false;
    },
    /* k32f: відпустити камеру, звук лишається */
    adopt: (sv) => {
      S.saved = sv;
      S.active = true;
      S.finishing = false;
      S.stepped = true;
      flight(A.pose());
      S.phase = "fly";
      A.run(preset);
      return back();
    },
    holding: () => S.active,
    wasAuto: () => S.active && !!S.saved && S.saved.auto,
    state: () => ({ active: S.active, phase: S.phase, n: S.n, sound: snd.last, sounds: [...snd.m.keys()], projSound: snd.proj, proj: !!projT, ov: Object.assign({}, st.k) }),
    table: () => {
      const e = ek();
      return e ? order(e.J.screens).map((idx, i) => {
        const s = e.J.screens.find((q) => q.idx === idx);
        return { n: i + 1, idx, slot: s.slot, now: label(idx) };
      }) : [];
    }
  };
}
export {
  EFIR_ZONE,
  FULL_ZONE,
  MONFRAC,
  fitDist,
  initMonitor,
  order,
  parse,
  poseFor
};
