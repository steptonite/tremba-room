const qs = new URLSearchParams(location.search);
let OFF = qs.get("snd") === "0" || qs.get("snd") !== "1" && (() => {
  try {
    return localStorage.getItem("sp_snd") !== "1";
  } catch {
    return true;
  }
})();
const vol = Math.max(0, Math.min(1, qs.has("sndvol") && Number.isFinite(+qs.get("sndvol")) ? +qs.get("sndvol") : 1));
const db = (x) => Math.pow(10, x / 20);
const EV = {
  open: { file: "open", g: -6, gap: 3e3, max: 4, pv: 0, dur: 5 },
  card: { file: "card", g: -9, gap: 1200, max: 20, pv: 0.03, dur: 1.5 },
  msg: { file: "msg", g: -14, gap: 450, max: 14, pv: 0.03, dur: 0.5 },
  mile: { file: "mile", g: -8, gap: 5e3, max: 6, pv: 0, dur: 3 },
  puff: { file: "puff", g: -9, gap: 1500, max: 12, pv: 0.03, dur: 2.5 },
  pop: { file: "pop", g: -8, gap: 3e3, max: 4, pv: 0, dur: 1 },
  fw: { file: "fw", g: -14, gap: 8e3, max: 3, pv: 0, dur: 14 }
};
const ROOM = { file: "room", g: -14, fade: 4 };
let ctx = null, master = null, avail = null, started = false, resumeIt = false;
const sleeping = () => !!(window.__son && window.__son.asleep);
const hush = () => {
  if (ctx && ctx.state !== "suspended" && ctx.state !== "closed") {
    resumeIt = true;
    ctx.suspend().catch(() => {
    });
  }
};
window.addEventListener("son", (e) => {
  if (e.detail.asleep) hush();
  else if (resumeIt && ctx) {
    resumeIt = false;
    ctx.resume().catch(() => {
    });
  }
});
const bufs = /* @__PURE__ */ new Map(), loading = /* @__PURE__ */ new Map(), last = /* @__PURE__ */ new Map(), hist = /* @__PURE__ */ new Map();
let roomSrc = null, roomGain = null;
function init() {
  if (OFF || ctx) return ctx;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  try {
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = db(-18) * vol;
    master.connect(ctx.destination);
    if (sleeping()) hush();
  } catch (e) {
    ctx = null;
  }
  return ctx;
}
async function manifest() {
  if (avail) return avail;
  try {
    const r = await fetch("snd/index.json", { cache: "no-cache" });
    const j = r.ok ? await r.json() : {};
    avail = new Set((j.files || []).map(String));
  } catch (e) {
    avail = /* @__PURE__ */ new Set();
  }
  return avail;
}
async function load(id) {
  if (bufs.has(id)) return bufs.get(id);
  if (loading.has(id)) return loading.get(id);
  const p = (async () => {
    const a = await manifest();
    if (!a.has(id) || !init()) return null;
    for (const ext of ["mp3", "ogg"]) {
      try {
        const r = await fetch("snd/" + id + "." + ext);
        if (!r.ok) continue;
        const b = await ctx.decodeAudioData(await r.arrayBuffer());
        bufs.set(id, b);
        return b;
      } catch (e) {
      }
    }
    return null;
  })();
  loading.set(id, p);
  return p;
}
function allowed(name, e, now) {
  if (now - (last.get(name) || 0) < e.gap) return false;
  const h = (hist.get(name) || []).filter((t) => now - t < 6e4);
  if (h.length >= e.max) return false;
  h.push(now);
  hist.set(name, h);
  last.set(name, now);
  return true;
}
const chatOn = () => {
  try {
    return localStorage.getItem("sp_chsnd") === "1";
  } catch {
    return false;
  }
};
window.__chatSnd = (on) => {
  if (on !== void 0) try {
    localStorage.setItem("sp_chsnd", on ? "1" : "0");
  } catch {
  }
  return chatOn();
};
async function play(name, opt) {
  if (OFF || sleeping() || name === "msg" && !chatOn()) return;
  const e = EV[name];
  if (!e) return;
  const now = performance.now();
  if (!allowed(name, e, now)) return;
  const b = await load(e.file);
  if (!b || !ctx || sleeping()) return;
  if (ctx.state === "suspended") {
    try {
      await ctx.resume();
    } catch (er) {
    }
  }
  if (ctx.state !== "running") return;
  const s = ctx.createBufferSource(), g = ctx.createGain(), o = opt || {};
  s.buffer = b;
  s.playbackRate.value = 1 + (e.pv ? (Math.random() * 2 - 1) * e.pv : 0);
  const t = ctx.currentTime + (o.delay || 0), dur = Math.min(b.duration / s.playbackRate.value, e.dur || b.duration);
  const recent = (hist.get(name) || []).filter((x) => now - x < 1e4).length;
  g.gain.setValueAtTime(db(e.g + (o.db || 0) - (recent > 6 ? 6 : 0)), t);
  g.gain.setValueAtTime(g.gain.value, t + Math.max(0, dur - 0.08));
  g.gain.linearRampToValueAtTime(0, t + dur);
  s.connect(g);
  g.connect(master);
  s.start(t, 0, dur);
}
async function room(on) {
  if (OFF) return;
  if (on) {
    if (roomSrc) return;
    const b = await load(ROOM.file);
    if (!b || !ctx || roomSrc) return;
    if (!sleeping()) {
      if (ctx.state === "suspended") {
        try {
          await ctx.resume();
        } catch (er) {
          return;
        }
      }
      if (ctx.state !== "running") return;
    }
    roomSrc = ctx.createBufferSource();
    roomGain = ctx.createGain();
    roomSrc.buffer = b;
    roomSrc.loop = true;
    roomGain.gain.setValueAtTime(0, ctx.currentTime);
    roomGain.gain.linearRampToValueAtTime(db(ROOM.g), ctx.currentTime + ROOM.fade);
    roomSrc.connect(roomGain);
    roomGain.connect(master);
    roomSrc.start();
  } else if (roomSrc) {
    const s = roomSrc, g = roomGain;
    roomSrc = roomGain = null;
    g.gain.setValueAtTime(g.gain.value, ctx.currentTime);
    g.gain.linearRampToValueAtTime(0, ctx.currentTime + 2);
    s.stop(ctx.currentTime + 2.1);
  }
}
window.addEventListener("sndset", (e) => {
  OFF = !e.detail;
  if (OFF) {
    if (ctx && ctx.state !== "closed") ctx.suspend().catch(() => {
    });
    return;
  }
  if (ctx && ctx.state !== "closed" && !sleeping()) ctx.resume().catch(() => {
  });
  if (!started) kick();
  else {
    init();
    room(true);
  }
});
function kick() {
  if (started || OFF) return;
  started = true;
  init();
  room(true);
}
{
  ["pointerdown", "keydown"].forEach((ev) => window.addEventListener(ev, () => {
    kick();
    if (ctx && ctx.state === "suspended") ctx.resume().catch(() => {
    });
  }, { once: false, passive: true }));
  setTimeout(kick, 1500);
}
const snd = { play, room, get enabled() {
  return !OFF;
}, state: () => ({ off: OFF, vol, ctx: ctx && ctx.state, avail: avail && [...avail], loaded: [...bufs.keys()] }) };
var stdin_default = snd;
export {
  stdin_default as default,
  snd
};
