import * as THREE from "three";
import { snd } from "./sound.js?v=2312_k32f";
import { GPU, gate as START, initStart, warnSlow } from "./start.js?v=0d";
import { initHud } from "./hud.js?v=2112c";
initStart();
import { SparkRenderer, SplatMesh, SplatEdit, SplatEditSdf, SplatEditSdfType, SplatEditRgbaBlendMode } from "./vendor/spark.module.min.js";
const $ = (s) => document.querySelector(s);
const qs = new URLSearchParams(location.search);
const SHELL_DIR = qs.get("shell") === "v2" ? "shell_v2" : "shell_v3geo";
{
  const _f = window.fetch.bind(window);
  window.fetch = (u, o) => _f(typeof u === "string" ? u.replace(/^shell_v2\//, SHELL_DIR + "/") : u, o);
}
if (qs.get("pokaz") === "1") {
  qs.set("nointro", "1");
  if (!qs.has("start")) qs.set("start", "0");
}
qs.delete("demo");
const OBS = qs.get("obs") === "1";
const EFOBS = OBS && qs.get("efir") === "1";
const GPUAUTO = !qs.has("q") && GPU.mode !== "auto" || GPU.mode === "auto" && !qs.has("q") && !["obs", "pose", "cam", "test", "gifttest", "dir"].some((k) => qs.has(k)) && qs.get("obs") !== "1" && qs.get("gift") !== "1" && qs.get("sim") !== "1" && qs.get("nointro") !== "1";
const SPLQ = /^[\w.-]{1,80}\.(splat|ply|spz|ksplat)$/i.exec(qs.get("splat") || "");
const TQ = (() => {
  try {
    return localStorage.getItem("tq") || "auto";
  } catch (_) {
    return "auto";
  }
})();
const TELQ = qs.get("telq") !== "0" && !OBS && matchMedia("(pointer:coarse)").matches;
const HICRASH = (() => {
  if (!TELQ || TQ !== "high" || qs.has("q")) return false;
  try {
    const k = "hi_try", was = localStorage.getItem(k);
    if (was) {
      localStorage.removeItem(k);
      if (Date.now() - +was < 3e5) return true;
    }
    localStorage.setItem(k, String(Date.now()));
    const ok = () => {
      try {
        localStorage.removeItem(k);
      } catch (_) {
      }
    };
    addEventListener("pagehide", ok);
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) ok();
    });
    setTimeout(ok, 6e4);
  } catch (_) {
  }
  return false;
})();
const HIQ = TELQ && TQ === "high" && !qs.has("q") && !HICRASH;
if (HICRASH) setTimeout(() => {
  try {
    toast("Телефон не потягнув високу якість, поки середня");
  } catch (_) {
  }
}, 6e3);
const AUTOQ = !SPLQ && !qs.has("q") && !qs.has("room") && !OBS && qs.get("autoq") === "1" && TQ === "auto" && !["pose", "cam", "test", "dir", "gift", "sim"].some((k) => qs.has(k));
const PGQ = (() => {
  if (qs.has("q") || TQ !== "auto" || qs.get("perfgov") === "0" || OBS || SPLQ || qs.has("room") || qs.get("efir") === "1") return null;
  try {
    const v = localStorage.getItem("perfgov_q");
    if (v === "low") localStorage.removeItem("perfgov_q");
    else if (v === "mid") return v;
  } catch (_) {
  }
  const nav = navigator;
  return matchMedia("(pointer:coarse)").matches || Math.min(screen.width, screen.height) < 700 || (nav.hardwareConcurrency || 8) <= 4 || (nav.deviceMemory || 8) <= 4 ? "mid" : null;
})();
const QRANK = { low: 0, mid: 1, high: 2 }, QUAL0 = GPU.sw && GPU.mode !== "high" ? "low" : ["low", "mid", "high"].includes(qs.get("q")) ? qs.get("q") : AUTOQ ? "low" : !OBS && TQ === "low" ? "low" : !OBS && TQ === "high" ? "high" : "high";
const QUAL = HICRASH && QUAL0 === "high" ? "mid" : PGQ && QRANK[PGQ] < QRANK[QUAL0] ? PGQ : QUAL0;
const AQD = { cap: AUTOQ ? 1 : 9, f: 1, off: false };
const ROOM_0 = SPLQ && SPLQ[0] || qs.get("stina") === "1" && `room_at1ecv11_${QUAL}.splat` || /^room(_at1|_hq3pw|_hq3pdc|_hq3w7|_hq1|_hq3dw|_hq3dx|_hq3ex|_hq3fp|_hq3f|_hq3p|_hq3gp|_hq3g)?(_low|_mid|_high)?(_v4)?\.splat$/.test(qs.get("room") || "") && qs.get("room") || (AUTOQ ? "room_at1ecv9_low.splat" : OBS || qs.has("q") || GPUAUTO || TQ !== "auto" ? `room_at1ecv9_${QUAL}.splat` : PGQ ? `room_at1ecv9_${QUAL}.splat` : "room_at1ecv9_high.splat");
const ROOM = qs.get("clean") !== "0" && /^room_at1ecv9_(low|mid|high)\.splat$/.test(ROOM_0) ? ROOM_0.replace(".splat", qs.get("clean") === "3" ? "_clean3.splat" : qs.get("clean") === "2" ? "_clean2.splat" : qs.get("clean") === "1" ? "_clean1.splat" : qs.get("clean") === "4" ? "_clean4.splat" : qs.get("clean") === "5" ? "_clean5.splat" : qs.get("clean") === "6" ? "_clean6.splat" : qs.get("clean") === "7" ? "_clean7.splat" : "_clean8.splat") : ROOM_0;
const FOCUSP = ["chat", "free", "window"];
const FXQ = qs.has("fx") ? Math.max(0, Math.min(2, +qs.get("fx") | 0)) : OBS ? 1 : 2;
const FXL = QUAL === "low" ? Math.min(FXQ, 1) : FXQ;
document.documentElement.classList.add("fx" + FXQ);
const AP = { center: null, bl: [0, 0.45, 0.65, 0.55], br: [0.35, 0.45, 0.65, 0.55], tl: [0, 0, 0.65, 0.55], tr: [0.35, 0, 0.65, 0.55] };
const parseRect = (t) => {
  if (String(t) === "1") return [0.05, 0.05, 0.9, 0.9];
  const v = String(t || "").split(",").map(Number);
  return v.length === 4 && v.every(Number.isFinite) ? v.map((x) => Math.max(0, Math.min(1, x))) : null;
};
const ANCHOR = (() => {
  const a = qs.get("anchor") || "center";
  return a in AP ? AP[a] : parseRect(a);
})();
const SAFE = parseRect(qs.get("safe"));
let FOCUS = FOCUSP.includes(qs.get("focus")) ? qs.get("focus") : qs.get("dir") === "1" ? "free" : "chat";
let autoMode = OBS, lastInput = performance.now();
function fpsCap() {
  const q = qs.get("fps");
  if (q === "0" || q === "30" || q === "60") return +q;
  if (GPU.sw && GPU.mode !== "high") return 30;
  let s = null;
  try {
    s = localStorage.getItem("sp_fps");
  } catch (e) {
  }
  if (s === "30" || s === "60") return +s;
  if (window.obsstudio || qs.get("obs") === "1") return 30;
  if (navigator.webdriver || document.hasFocus()) {
    fpsCap.blur = 0;
    return 60;
  }
  if (!fpsCap.blur) fpsCap.blur = performance.now();
  return performance.now() - fpsCap.blur > 1e4 ? 30 : 60;
}
const PAUSE = { on: false, t: performance.now() };
if (!OBS && !navigator.webdriver && qs.get("pause") === "1") {
  const wake = () => {
    PAUSE.t = performance.now();
    if (PAUSE.on) {
      PAUSE.on = false;
      window.__paused = false;
    }
  };
  for (const e of ["focus", "pointermove", "pointerdown", "keydown", "touchstart", "wheel", "visibilitychange"]) addEventListener(e, wake, { passive: true });
  setInterval(() => {
    if (document.hasFocus() && !document.hidden) {
      PAUSE.t = performance.now();
      return;
    }
    if (!PAUSE.on && performance.now() - PAUSE.t > 1e4) {
      PAUSE.on = true;
      window.__paused = true;
    }
  }, 1e3);
}
const RES = OBS ? Math.max(0.5, Math.min(1, +qs.get("res") || (QUAL === "low" ? 0.75 : 1))) : 1;
const META = ROOM.replace(/\.[a-z]+$/, "") + ".meta.json";
const ROOM_EXT = (/\.([a-z]+)$/i.exec(ROOM) || [0, "splat"])[1].toLowerCase();
const SCRV = qs.get("scr") === "a" ? "a" : qs.get("scr") === "b" ? "b" : "n";
const MOBV = innerWidth / innerHeight < 0.8, MAXX0 = SCRV === "n" ? 1160 : MOBV ? 720 : 760;
const AT1 = /room_at1/.test(ROOM);
const SCRBEHIND = /room_at1e/.test(ROOM);
const SHELL_ON = qs.get("shell") === "v2" || qs.get("shell") === "v3geo" || qs.get("full") === "0";
const coarse = matchMedia("(pointer:coarse)").matches;
const html = document.documentElement;
const stage = $("#stage"), box = $("#box"), canvas = $("#gl");
const hud = { style: {} };
let dirMode = false;
const LD = { pct: 0, t: performance.now(), done: 0, tot: 0 };
function setPct(p, label) {
  const v = Math.round(Math.max(LD.pct, Math.min(100, p)));
  if (v !== LD.pct || label) {
    LD.t = performance.now();
    const sl = $("#ldslow");
    if (sl) sl.hidden = true;
  }
  LD.pct = v;
  $("#barfill").style.width = v + "%";
  const pe = $("#ldpct");
  if (pe) pe.innerHTML = v + "<small>%</small>";
  if (label) $("#lablt").textContent = label;
}
function extractGobo(bytes) {
  const n = [0.9633667172530141, 0.004363051833580189, -0.26815206855038237], d0 = 25.52125098564279, u = [0.26815462088788233, 0, 0.963375886814942], U0 = 13.74 + 0.3, BAND = 0.35, Y0 = -3.2, Y1 = 7.4;
  const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength), N = bytes.length / 32, idx = [];
  let wN = 0, wL = 0, gN = 0, gL = 0;
  const gSum = [0, 0, 0], cSum = [0, 0, 0], p98 = [[], [], []];
  let uMin = 1e9, uMax = -1e9, yMin = 1e9, yMax = -1e9;
  for (let i = 0; i < N; i++) {
    const o = i * 32, a = bytes[o + 27];
    if (a <= 51) continue;
    const x = dv.getFloat32(o, true), y = dv.getFloat32(o + 4, true), z = dv.getFloat32(o + 8, true);
    if (y < Y0 || y > Y1) continue;
    const dist = n[0] * x + n[1] * y + n[2] * z - d0;
    if (dist > BAND || dist < -BAND) continue;
    const uu = u[0] * x + u[2] * z;
    if (uu < U0) continue;
    const r = bytes[o + 24], g2 = bytes[o + 25], b = bytes[o + 26], L = 0.2126 * r + 0.7152 * g2 + 0.0722 * b;
    if (r > g2 && g2 > b && r - b >= 16 && g2 - b >= 6) {
      idx.push(i);
      gN++;
      gL += L;
      gSum[0] += r;
      gSum[1] += g2;
      gSum[2] += b;
      cSum[0] += x;
      cSum[1] += y;
      cSum[2] += z;
      p98[0].push(r);
      p98[1].push(g2);
      p98[2].push(b);
      if (uu < uMin) uMin = uu;
      if (uu > uMax) uMax = uu;
      if (y < yMin) yMin = y;
      if (y > yMax) yMax = y;
    } else if (Math.abs(dist) <= 0.15) {
      wN++;
      wL += L;
    }
  }
  if (gN < 500) throw new Error("gobo: замало сплатів " + gN);
  const out = new Uint8Array(gN * 32);
  idx.forEach((i, k) => {
    out.set(bytes.subarray(i * 32, i * 32 + 32), k * 32);
    bytes[i * 32 + 27] = 0;
  });
  const q = (arr) => {
    arr.sort((a, b) => a - b);
    return arr[Math.floor(arr.length * 0.98)];
  };
  const info = { count: gN, wallCount: wN, Lg: gL / gN, Lw: wL / Math.max(1, wN), rgb: gSum.map((v) => v / gN), p98: p98.map(q), center: cSum.map((v) => v / gN), n, u, v: [0, 1, 0], uRange: [uMin, uMax], yRange: [yMin, yMax] };
  console.log("gobo: сплатів", gN, "Lg", info.Lg.toFixed(1), "Lw", info.Lw.toFixed(1));
  return { bytes: out, info };
}
function ldSplat(got, total) {
  const mb = (n) => (n / 1048576).toFixed(n >= 10485760 ? 0 : 1).replace(".", ",");
  if (total && got <= total) {
    setPct(got / total * 85, "Завантажуємо кімнату · " + mb(got) + " з " + mb(total) + " МБ");
  } else {
    LD.t = performance.now();
    $("#lablt").textContent = "Завантажуємо кімнату · " + mb(got) + " МБ";
    const pe = $("#ldpct");
    if (pe) pe.innerHTML = "…";
  }
}
function fail(msg) {
  $("#loader").classList.add("err");
  $("#lablt").textContent = msg || "Не вдалось завантажити кімнату";
  const r = $("#ldretry");
  if (r) r.hidden = false;
  const sl = $("#ldslow");
  if (sl) sl.hidden = true;
  LD.failed = true;
}
{
  const r = $("#ldretry");
  if (r) r.addEventListener("click", () => location.reload());
  setInterval(() => {
    if (!LD.failed && !html.classList.contains("ready") && performance.now() - LD.t > 12e3) {
      const sl = $("#ldslow");
      if (sl) sl.hidden = false;
    }
  }, 1e3);
}
async function fetchProgress(url, onp) {
  const r = await fetch(url);
  if (!r.ok) throw new Error(url + " " + r.status);
  const _enc = (r.headers.get("content-encoding") || "").toLowerCase(), _SZ = { "room_at1ecv9_high_clean8.splat": 58550304, "room_at1ecv9_mid_clean8.splat": 38622560, "room_at1ecv9_low_clean8.splat": 19113184 }, _nm = String(url).split("?")[0].split("/").pop();
  const total = _SZ[_nm] || (_enc && _enc !== "identity" ? 0 : +r.headers.get("content-length") || 0);
  const rd = r.body.getReader();
  const chunks = [];
  let got = 0;
  for (; ; ) {
    const { done, value } = await rd.read();
    if (done) break;
    chunks.push(value);
    got += value.length;
    onp(total ? got / total : 0, got, total);
  }
  const out = new Uint8Array(got);
  let o = 0;
  for (const c of chunks) {
    out.set(c, o);
    o += c.length;
  }
  return out;
}
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: /[?&]ek_live=1/.test(location.search), powerPreference: window.__gpuPref = (() => {
  try {
    return localStorage.getItem("sp_gpu") === "low-power" ? "low-power" : "high-performance";
  } catch (_) {
    return "high-performance";
  }
})(), preserveDrawingBuffer: false });
try {
  const g2 = renderer.getContext(), e = g2.getExtension("WEBGL_debug_renderer_info");
  window.__gpuNow = String(g2.getParameter(e ? e.UNMASKED_RENDERER_WEBGL : g2.RENDERER) || "");
} catch (_) {
}
renderer.setClearColor(1182731, 1);
if (GPU.sw && GPU.mode !== "high") {
  const sw = () => {
    let e = document.getElementById("swwarn");
    if (!e) {
      e = document.createElement("div");
      e.id = "swwarn";
      e.style.cssText = "position:fixed;left:10px;bottom:10px;z-index:99999;pointer-events:none;font:600 13px system-ui,sans-serif;color:#150d0a;background:#e9a23b;padding:6px 10px;border-radius:8px;opacity:0;transition:opacity .4s";
      e.textContent = "⚠️ Малює процесор — увімкни апаратне прискорення браузерного джерела в OBS";
      document.body.appendChild(e);
    }
    e.style.opacity = 1;
    setTimeout(() => {
      e.style.opacity = 0;
    }, 4e3);
  };
  setTimeout(sw, 1500);
  setInterval(sw, 12e3);
}
canvas.addEventListener("webglcontextlost", (ev) => {
  try {
    ev.preventDefault();
  } catch (_) {
  }
  let ok = true;
  try {
    const t = +sessionStorage.getItem("ctxlost_t") || 0;
    if (Date.now() - t < 6e4) ok = false;
    else sessionStorage.setItem("ctxlost_t", String(Date.now()));
  } catch (_) {
  }
  console.warn("webglcontextlost", ok ? "reload 2s" : "skip (<60s)");
  if (ok) setTimeout(() => location.reload(), 2e3);
}, false);
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(61, 16 / 9, Math.max(0.05, Math.min(1.5, +qs.get("near") || 1.5)), 400);
camera.rotation.order = "YXZ";
const spark = new SparkRenderer({ renderer, minSortIntervalMs: OBS ? GPUAUTO ? GPU.sortMs : 0 : Math.max(GPUAUTO ? GPU.sortMs : 0, 80), ...GPUAUTO && !TELQ ? { maxPixelRadius: GPU.maxPx } : {}, ...AT1 ? { maxPixelRadius: Math.min(GPUAUTO && !TELQ ? GPU.maxPx : 512, +qs.get("mpx") || 160) } : {} });
{
  const _ds = spark.driveSort.bind(spark);
  {
    const GC = qs.has("gencut") ? +qs.get("gencut") : TELQ && qs.get("efir") !== "1" ? 0 : 5, GA = Math.cos((+qs.get("gena") || 1.5) * Math.PI / 180);
    if (GC > 0) {
      const _ui = spark.updateInternal.bind(spark);
      let lp = null, ld = null, lt = 0;
      window.__gcStat = { run: 0, skip: 0 };
      spark.updateInternal = function(o) {
        try {
          if (o && o.autoUpdate && o.camera) {
            const c = o.camera, p = c.getWorldPosition(new THREE.Vector3()), d = c.getWorldDirection(new THREE.Vector3()), now = performance.now();
            if (lp && now - lt < (+qs.get("genms") || 400) && p.distanceTo(lp) < GC * 0.01 * 5.884 && d.dot(ld) > GA) {
              window.__gcStat.skip++;
              return Promise.resolve();
            }
            lp = p;
            ld = d;
            lt = now;
            window.__gcStat.run++;
          }
        } catch (_) {
        }
        return _ui(o);
      };
    }
  }
  spark.driveSort = function() {
    if (qs.has("nosortcut")) return _ds();
    if (qs.has("nosort")) return Promise.resolve();
    try {
      const c = this.sortedCenter, cu = this.current;
      if (cu && c.x !== -Infinity && this.__mv === cu.mappingVersion && performance.now() - this.lastSortTime < (+qs.get("sortms") || 3e3) && cu.viewOrigin && cu.viewOrigin.distanceTo(c) < (+qs.get("sortcm") || 5) * 0.01 * 5.884) return Promise.resolve();
      if (cu) this.__mv = cu.mappingVersion;
    } catch (_) {
    }
    return _ds();
  };
}
scene.add(spark);
if (qs.get("pano") === "1" || qs.get("pano") === "clean") {
  new THREE.TextureLoader().load(qs.get("pano") === "clean" ? "pano/pano_clean.jpg?v=1" : "pano/pano.jpg?v=1", (tx) => {
    tx.mapping = THREE.EquirectangularReflectionMapping;
    tx.colorSpace = THREE.SRGBColorSpace;
    scene.background = tx;
    if (qs.get("panoenv") !== "0") {
      const pm = new THREE.PMREMGenerator(renderer);
      scene.environment = pm.fromEquirectangular(tx).texture;
      if ("environmentIntensity" in scene) scene.environmentIntensity = +qs.get("panoint") || 0.8;
      pm.dispose();
    }
    window.__pano = tx;
  }, void 0, (e) => console.warn("pano", e));
}
let meta = null, splat = null;
let vfovDir = 61.1;
let baseVfov = 61;
let userVfov = null;
window.__setFov = (v) => {
  userVfov = +v || null;
  if (userVfov) baseVfov = userVfov;
};
const CAM_LIMITS = {
  pitchMin: (AT1 && (!OBS || EFOBS) ? -85 : -25) * Math.PI / 180,
  pitchMax: (AT1 && (!OBS || EFOBS) ? 85 : 20) * Math.PI / 180,
  /* kamera2213: у ручному польоті погляд вільний */
  neyEye: 1.3,
  neyFov: -15,
  neyPitch: 22 * Math.PI / 180,
  MPU: 5.884
};
const CPITCH = (p) => Math.max(CAM_LIMITS.pitchMin, Math.min(CAM_LIMITS.pitchMax, p));
const PITCH_MAX = 85 * Math.PI / 180, ROLL_AUTO_MAX = 3 * Math.PI / 180;
const cam = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0 };
const cur = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0 };
const EF2AIM = (() => {
  if (qs.get("efir") !== "1" && qs.get("scene") !== "efir2") return null;
  const v = qs.get("ef2aim");
  if (v === "0") return null;
  const a = String(v || "").split(",").map(Number);
  return a.length === 2 && a.every(Number.isFinite) ? a.map((x) => Math.max(-0.9, Math.min(0.9, x))) : [0.42, 0.38];
})();
function applyCam(c) {
  applyCam0(c);
  if (!EF2AIM || dirMode) return;
  const v = camera.fov * Math.PI / 360, hh = Math.atan(Math.tan(v) * camera.aspect);
  camera.rotation.y += Math.atan(EF2AIM[0] * Math.tan(hh));
  camera.rotation.x -= Math.atan(EF2AIM[1] * Math.tan(v));
}
function applyCam0(c) {
  camera.position.set(c.x, c.y, c.z);
  if (D1P) {
    camera.rotation.set(c.pitch, c.yaw, D1P.roll || 0, "YXZ");
    return;
  }
  if (autoMode) {
    camera.rotation.set(CPITCH(c.pitch), c.yaw, Math.max(-ROLL_AUTO_MAX, Math.min(ROLL_AUTO_MAX, fx.roll)), "YXZ");
    return;
  }
  if (typeof fx === "undefined" || dirMode || flying) {
    camera.rotation.set(c.pitch, c.yaw, 0, "YXZ");
    return;
  }
  const a = 6e-4 * (0.35 + fx.speed * 1.6), t = fx.t;
  camera.rotation.set(CPITCH(c.pitch + fx.tilt + Math.sin(t * 23.1) * a + Math.sin(t * 9.7) * a * 0.6), c.yaw + Math.sin(t * 17.3 + 1) * a, 0, "YXZ");
}
function yawPitchFromQuat(q) {
  const f = new THREE.Vector3(0, 0, -1).applyQuaternion(q);
  return { yaw: Math.atan2(-f.x, -f.z), pitch: Math.asin(Math.max(-1, Math.min(1, f.y))) };
}
const TETHER_R = SHELL_ON ? 0.4 : +(qs.get("tr") || 1.5), TETHER_ANG = (SHELL_ON ? 30 : +(qs.get("ta") || 40)) * Math.PI / 180;
let FREE = qs.get("free") === "1" && !OBS || qs.has("razm");
let tp = null, tf = null;
function nearestOnPath(x, y, z) {
  let best = 1e9, bx = x, by = y, bz = z;
  for (let i = 0; i < tp.length - 1; i++) {
    const a = tp[i], b = tp[i + 1], abx = b[0] - a[0], aby = b[1] - a[1], abz = b[2] - a[2];
    const L = abx * abx + aby * aby + abz * abz || 1e-9;
    let t = ((x - a[0]) * abx + (y - a[1]) * aby + (z - a[2]) * abz) / L;
    t = Math.max(0, Math.min(1, t));
    const px = a[0] + abx * t, py = a[1] + aby * t, pz = a[2] + abz * t, d = (x - px) ** 2 + (y - py) ** 2 + (z - pz) ** 2;
    if (d < best) {
      best = d;
      bx = px;
      by = py;
      bz = pz;
    }
  }
  return { x: bx, y: by, z: bz, d: Math.sqrt(best) };
}
async function loadSurf() {
  try {
    const J = await (await fetch("ny/surf.json?v=" + Date.now())).json(), B = new Float32Array(await (await fetch("ny/surf.bin?v=" + Date.now())).arrayBuffer());
    const { x0, z0, cell, nx, nz } = J, N = nx * nz, wpm = J.web_per_m;
    const at = (a, x, z) => {
      const i = Math.max(0, Math.min(nx - 1, Math.floor((x - x0) / cell))), j = Math.max(0, Math.min(nz - 1, Math.floor((z - z0) / cell)));
      return B[a * N + j * nx + i];
    };
    const inBox = (x, z) => {
      const b = J.box, dx = x - b.O[0], dz = z - b.O[2], q1 = dx * b.e1[0] + dz * b.e1[2], q2 = dx * b.e2[0] + dz * b.e2[2];
      return q1 >= 0 && q1 <= b.hi[0] && q2 >= 0 && q2 <= b.hi[1];
    };
    window.__surf = {
      heightAt: (x, z) => at(0, x, z),
      roofAt: (x, z) => at(1, x, z),
      hasFloor: (x, z) => at(2, x, z) > 0.5,
      normalAt: (x, z) => {
        const e = cell * 2, gx = (at(0, x + e, z) - at(0, x - e, z)) / (2 * e), gz = (at(0, x, z + e) - at(0, x, z - e)) / (2 * e), l = Math.hypot(gx, 1, gz);
        return [-gx / l, 1 / l, -gz / l];
      },
      isOpen: (x, z) => inBox(x, z) && at(0, x, z) - J.floorY < 0.35 * wpm && at(1, x, z) - at(0, x, z) > 0.5 * wpm,
      floorY: J.floorY,
      ceilY: J.ceilY,
      bounds: J.bounds,
      cell,
      wpm
    };
  } catch (e) {
    console.warn("surf", e);
  }
}
let BOX = null;
const BOX_M = 0.25;
async function loadBox() {
  try {
    if (AT1) {
      const sj = await (await fetch("ny/surf.json?v=" + Date.now())).json(), b = sj.box, m2 = (+qs.get("bm") || 0.25) * sj.web_per_m;
      BOX = { O: b.O, e1: b.e1, e2: b.e2, lo: b.lo.map((x) => x + m2), hi: b.hi.map((x) => x - m2) };
      FREE = true;
      return;
    }
    const pl = await (await fetch(SHELL_DIR + "/planes.json")).json(), f = pl.planes.floor, wpm = pl.web_per_m || 5.884;
    const e1 = f.e1, e2 = f.e2, O = f.origin;
    let lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
    for (const p of Object.values(pl.planes)) {
      const a = p.e1.map((x) => x * p.L1), b = p.e2.map((x) => x * p.L2);
      for (const [i, j] of [[0, 0], [1, 0], [1, 1], [0, 1]]) {
        const P = [0, 1, 2].map((k) => p.origin[k] + a[k] * i + b[k] * j - O[k]);
        const q = [P[0] * e1[0] + P[2] * e1[2], P[0] * e2[0] + P[2] * e2[2], P[1]];
        for (let k = 0; k < 3; k++) {
          lo[k] = Math.min(lo[k], q[k]);
          hi[k] = Math.max(hi[k], q[k]);
        }
      }
    }
    if ((!OBS || EFOBS) && qs.get("tether") !== "1" && (AT1 || SHELL_ON || qs.get("free") === "1")) FREE = true;
    if (qs.has("razm")) FREE = true;
    const m = BOX_M * wpm;
    BOX = { O, e1, e2, lo: lo.map((x) => x + m), hi: hi.map((x) => x - m) };
  } catch (err) {
    console.warn("box", err);
  }
}
function surfGuard(c, v) {
  const S = window.__surf;
  if (!S || !S.hasFloor) return;
  const G = surfGuard;
  G.ok = G.ok || { x: c.x, z: c.z };
  if (!S.hasFloor(c.x, c.z)) {
    c.x = G.ok.x;
    c.z = G.ok.z;
    if (v) {
      v.x *= 0.3;
      v.z *= 0.3;
    }
  } else {
    G.ok.x = c.x;
    G.ok.z = c.z;
  }
  const h = S.heightAt(c.x, c.z), top = h + 0.12 * S.wpm;
  if (h > S.floorY + 0.25 * S.wpm && c.y < top && c.y > S.floorY + 0.1 * S.wpm) {
    c.y += Math.min(top - c.y, 0.18 * S.wpm * 0.1 + (top - c.y) * 0.2);
    if (v && v.y < 0) v.y = 0;
  }
}
function clampBox(c, v) {
  if (qs.has("razm")) return false;
  if (AT1 && qs.get("guard") === "1") surfGuard(c, v);
  if (!BOX) return false;
  const B = BOX, dx = c.x - B.O[0], dy = c.y - B.O[1], dz = c.z - B.O[2];
  const q = [dx * B.e1[0] + dz * B.e1[2], dx * B.e2[0] + dz * B.e2[2], dy], r = q.slice();
  let hit = false;
  const n = [[B.e1[0], 0, B.e1[2]], [B.e2[0], 0, B.e2[2]], [0, 1, 0]];
  for (let k = 0; k < 3; k++) {
    const w = Math.max(B.lo[k], Math.min(B.hi[k], q[k]));
    if (w === q[k]) continue;
    hit = true;
    r[k] = w;
    if (v) {
      const vn = v.x * n[k][0] + v.y * n[k][1] + v.z * n[k][2];
      if (q[k] < B.lo[k] && vn < 0 || q[k] > B.hi[k] && vn > 0) {
        v.x -= n[k][0] * vn;
        v.y -= n[k][1] * vn;
        v.z -= n[k][2] * vn;
      }
    }
  }
  if (hit) {
    c.x = B.O[0] + r[0] * B.e1[0] + r[1] * B.e2[0];
    c.z = B.O[2] + r[0] * B.e1[2] + r[1] * B.e2[2];
    c.y = B.O[1] + r[2];
  }
  return hit;
}
loadBox();
if (qs.has("test")) window.__t = () => ({ auto: autoMode, flying, cur: { x: cur.x, y: cur.y, z: cur.z, yaw: cur.yaw }, cam: { x: cam.x, y: cam.y, z: cam.z }, box: BOX, keys: [...keys], lastInput, now: performance.now() });
function clampPos(c) {
  if (!tp || FREE) return;
  const n = nearestOnPath(c.x, c.y, c.z);
  if (n.d > TETHER_R) {
    const k = TETHER_R / n.d;
    c.x = n.x + (c.x - n.x) * k;
    c.y = n.y + (c.y - n.y) * k;
    c.z = n.z + (c.z - n.z) * k;
  }
}
function clampLook(c) {
  if (!tp || FREE) return null;
  const dx = -Math.sin(c.yaw) * Math.cos(c.pitch), dy = Math.sin(c.pitch), dz = -Math.cos(c.yaw) * Math.cos(c.pitch);
  let best = null, ba = 9;
  for (let i = 0; i < tp.length; i++) {
    const p = tp[i];
    if ((p[0] - c.x) ** 2 + (p[1] - c.y) ** 2 + (p[2] - c.z) ** 2 > 0.64) continue;
    const f = tf[i], a = Math.acos(Math.max(-1, Math.min(1, f[0] * dx + f[1] * dy + f[2] * dz)));
    if (a < ba) {
      ba = a;
      best = f;
    }
  }
  if (!best) {
    const n = nearestOnPath(c.x, c.y, c.z);
    let bi = 0, bd = 1e9;
    tp.forEach((p, i) => {
      const d = (p[0] - n.x) ** 2 + (p[1] - n.y) ** 2 + (p[2] - n.z) ** 2;
      if (d < bd) {
        bd = d;
        bi = i;
      }
    });
    best = tf[bi];
    ba = Math.acos(Math.max(-1, Math.min(1, best[0] * dx + best[1] * dy + best[2] * dz)));
  }
  if (ba <= TETHER_ANG) return null;
  const dot = best[0] * dx + best[1] * dy + best[2] * dz;
  let ox = dx - best[0] * dot, oy = dy - best[1] * dot, oz = dz - best[2] * dot;
  const ol = Math.hypot(ox, oy, oz) || 1;
  ox /= ol;
  oy /= ol;
  oz /= ol;
  const cs = Math.cos(TETHER_ANG), sn = Math.sin(TETHER_ANG);
  const rx = best[0] * cs + ox * sn, ry = best[1] * cs + oy * sn, rz = best[2] * cs + oz * sn;
  let yaw = Math.atan2(-rx, -rz);
  while (yaw - c.yaw > Math.PI) yaw -= 2 * Math.PI;
  while (yaw - c.yaw < -Math.PI) yaw += 2 * Math.PI;
  return { yaw, pitch: Math.asin(Math.max(-1, Math.min(1, ry))) };
}
let intro = null;
const smooth = (a, w) => a.map((_, i) => {
  let s = 0, k = 0;
  for (let j = -w; j <= w; j++) {
    const t = a[Math.min(a.length - 1, Math.max(0, i + j))];
    const g2 = Math.exp(-(j * j) / (w * w * 0.5 + 0.01));
    s += t * g2;
    k += g2;
  }
  return s / k;
});
const INTRO_K = {
  wide: { p: [[-2.5, 2.36, -12], [-0.05, 0.71, -7.6]], yaw: [-118, -148], pitch: [-8, -2], T: 7 },
  tall: { p: [[-3, 2.96, -11.5], [1.2, 0.69, -5.6]], yaw: [-124, -148], pitch: [-8, -2], T: 7 }
};
function buildIntro() {
  if (qs.get("intro") === "old" || qs.has("i0") || qs.has("i1") || !/room_at1ecv9/.test(ROOM)) return buildIntroOld();
  const K = INTRO_K[innerWidth / innerHeight < 0.8 ? "tall" : "wide"];
  return { k32f: K, dur: 5.5, T: K.T };
}
function introKey(u) {
  const K = intro.k32f, t = Math.min(1, Math.max(0, u)), s = t * t * t * (10 - 15 * t + 6 * t * t);
  const l = (a, b) => a + (b - a) * s, D = Math.PI / 180;
  return { x: l(K.p[0][0], K.p[1][0]), y: l(K.p[0][1], K.p[1][1]), z: l(K.p[0][2], K.p[1][2]), yaw: l(K.yaw[0], K.yaw[1]) * D, pitch: l(K.pitch[0], K.pitch[1]) * D };
}
function buildIntroOld() {
  const C = meta.cams;
  const n = C.length;
  const i0 = +(qs.get("i0") ?? meta.intro?.from ?? 0), i1 = +(qs.get("i1") ?? meta.intro?.to ?? n - 1);
  const idx = [];
  const st = i1 >= i0 ? 1 : -1;
  for (let i = i0; i !== i1 + st; i += st) idx.push(i);
  const P = idx.map((i) => new THREE.Vector3(...C[i].p));
  const yp = idx.map((i) => yawPitchFromQuat(new THREE.Quaternion(...C[i].q)));
  const yaw = [];
  yp.forEach((o, k) => {
    let y = o.yaw;
    if (k) {
      while (y - yaw[k - 1] > Math.PI) y -= 2 * Math.PI;
      while (y - yaw[k - 1] < -Math.PI) y += 2 * Math.PI;
    }
    yaw.push(y);
  });
  const px = smooth(P.map((p) => p.x), 4), py = smooth(P.map((p) => p.y), 4), pz = smooth(P.map((p) => p.z), 4);
  const yw = smooth(yaw, 4), pt = smooth(yp.map((o) => o.pitch), 4);
  const lead = { back: 0.7, up: 0.25 };
  const f0 = new THREE.Vector3(-Math.sin(yw[0]), 0, -Math.cos(yw[0]));
  const startPos = new THREE.Vector3(px[0], py[0], pz[0]).addScaledVector(f0, -lead.back).add(new THREE.Vector3(0, lead.up, 0));
  const out = { pos: [startPos], yaw: [yw[0] + 0.1], pitch: [pt[0] - 0.12] };
  for (let k = 0; k < px.length; k++) {
    out.pos.push(new THREE.Vector3(px[k], py[k], pz[k]));
    out.yaw.push(yw[k]);
    out.pitch.push(pt[k]);
  }
  out.curve = new THREE.CatmullRomCurve3(out.pos, false, "centripetal");
  out.n = out.pos.length;
  return out;
}
const easeIO = (t) => t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
const easeOut = (t) => 1 - Math.pow(1 - t, 3);
function sampleIntro(u) {
  if (intro.k32f) return introKey(u);
  const p = intro.curve.getPointAt(Math.min(1, Math.max(0, u)));
  const f = u * (intro.n - 1);
  const i = Math.min(intro.n - 2, Math.floor(f));
  const t = f - i;
  const l = (a) => a[i] + (a[i + 1] - a[i]) * t;
  return { x: p.x, y: p.y, z: p.z, yaw: l(intro.yaw), pitch: l(intro.pitch) };
}
let flying = false, introT = 0, introDur = 7;
const keys = /* @__PURE__ */ new Set();
const vel = { x: 0, y: 0, z: 0 };
const fx = { roll: 0, tilt: 0, fov: 0, speed: 0, yawRate: 0, prevYaw: 0, t: 0 };
const stick = { L: null, R: null };
const ptrs = /* @__PURE__ */ new Map();
const LOOK_LOCK = 22e-4, LOOK_DRAG = 42e-4, VMAX = 3.2, VMAX2 = 8.5, STICK_R = 62;
let moved = false;
let introV = null;
function stopIntro() {
  if (!flying) return;
  flying = false;
  html.classList.remove("flying");
  Object.assign(cam, cur);
  vel.x = vel.y = vel.z = 0;
  const v = introV;
  introV = null;
  if (v) {
    vel.x = v.x;
    vel.y = v.y;
    vel.z = v.z;
    flyStep.yr = v.yaw;
    flyStep.pr = v.pitch;
    flyStep.brake = true;
  }
}
function gotInput() {
  lastInput = performance.now();
  if (D1P && !D1P.soft) dron1Stop();
  if (GIFT && GIFT.active) GIFT.api.pause();
  if (autoMode && (!OBS || EFOBS)) toManual();
  if (qs.get("efir") === "1") {
    const E = window.__efirER, P = window.__polit;
    if (E && E.user) E.user();
    if (P && P.state().auto) P.auto(false);
  }
  if (flying && introT > 0.8) stopIntro();
  if (!moved) {
    moved = true;
    html.classList.add("moved");
  }
}
const locked = () => document.pointerLockElement === stage;
function drawStick(s, el) {
  if (!s) {
    el.style.display = "none";
    return;
  }
  el.style.display = "block";
  el.style.left = s.ox + "px";
  el.style.top = s.oy + "px";
  const k = el.firstElementChild;
  k.style.transform = `translate(${s.x * STICK_R}px,${s.y * STICK_R}px)`;
}
function setStick(s, e) {
  let dx = (e.clientX - s.ox) / STICK_R, dy = (e.clientY - s.oy) / STICK_R;
  const l = Math.hypot(dx, dy);
  if (l > 1) {
    dx /= l;
    dy /= l;
  }
  s.x = dx;
  s.y = dy;
}
stage.addEventListener("pointerdown", (e) => {
  if (OBS && !EFOBS || e.target.closest("button")) return;
  gotInput();
  try {
    stage.setPointerCapture(e.pointerId);
  } catch {
  }
  if (e.pointerType === "touch") {
    const side = e.clientX < innerWidth / 2 ? "L" : "R";
    if (!stick[side]) {
      stick[side] = { id: e.pointerId, ox: e.clientX, oy: e.clientY, x: 0, y: 0 };
      drawStick(stick[side], $(side === "L" ? "#stkL" : "#stkR"));
    }
    return;
  }
  ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY, b: e.button });
  stage.classList.add("drag");
  if (e.button === 0 && !OBS && !locked()) {
    try {
      const r = stage.requestPointerLock();
      if (r && r.catch) r.catch(() => {
      });
    } catch {
    }
  }
});
stage.addEventListener("pointermove", (e) => {
  lastInput = performance.now();
  if (e.pointerType === "touch") {
    for (const side of ["L", "R"]) {
      const s = stick[side];
      if (s && s.id === e.pointerId) {
        setStick(s, e);
        drawStick(s, $(side === "L" ? "#stkL" : "#stkR"));
      }
    }
    return;
  }
  const p = ptrs.get(e.pointerId);
  if (locked()) {
    if (flying) return;
    const mx = Math.max(-150, Math.min(150, e.movementX)), my = Math.max(-150, Math.min(150, e.movementY));
    cam.yaw -= mx * LOOK_LOCK;
    cam.pitch = CPITCH(cam.pitch - my * LOOK_LOCK);
    return;
  }
  if (!p) return;
  const dx = e.clientX - p.x, dy = e.clientY - p.y;
  p.x = e.clientX;
  p.y = e.clientY;
  if (flying) return;
  const sg = AT1 ? -1 : 1;
  cam.yaw += sg * dx * LOOK_DRAG;
  cam.pitch = CPITCH(cam.pitch + sg * dy * LOOK_DRAG);
});
const up = (e) => {
  ptrs.delete(e.pointerId);
  if (!ptrs.size) stage.classList.remove("drag");
  for (const side of ["L", "R"]) {
    const s = stick[side];
    if (s && s.id === e.pointerId) {
      stick[side] = null;
      drawStick(null, $(side === "L" ? "#stkL" : "#stkR"));
    }
  }
};
stage.addEventListener("pointerup", up);
stage.addEventListener("pointercancel", up);
stage.addEventListener("contextmenu", (e) => e.preventDefault());
["gesturestart", "gesturechange"].forEach((n) => document.addEventListener(n, (e) => e.preventDefault()));
document.addEventListener("touchmove", (e) => {
  if (e.target.closest("#stage")) e.preventDefault();
}, { passive: false });
stage.addEventListener("wheel", (e) => {
  if (OBS && !EFOBS) return;
  e.preventDefault();
  gotInput();
  if (flying) return;
  const f = fwdVec();
  const k = -e.deltaY * (e.ctrlKey ? 0.02 : 6e-3);
  vel.x += f.x * k;
  vel.y += f.y * k;
  vel.z += f.z * k;
}, { passive: false });
function fwdVec() {
  return { x: -Math.sin(cam.yaw) * Math.cos(cam.pitch), y: Math.sin(cam.pitch), z: -Math.cos(cam.yaw) * Math.cos(cam.pitch) };
}
const MOVEK = ["KeyW", "KeyA", "KeyS", "KeyD", "KeyQ", "KeyE", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"];
addEventListener("keydown", (e) => {
  if (OBS) {
    if (qs.get("keys") === "1") {
      if (/^[1-9]$/.test(e.key)) obsAdmin("cam", +e.key);
      else if (e.key === "0") obsAdmin("auto");
    }
    if (!EFOBS || !(MOVEK.includes(e.code) || e.key === "Shift")) return;
  }
  if (e.code !== "Escape" && e.target.closest?.("input,textarea,select")) {
    const slid = e.target.tagName === "INPUT" && /^(range|checkbox|radio|color|button)$/.test(e.target.type);
    if (!slid || /^Arrow/.test(e.code)) return;
  }
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  if (e.code === "KeyH") {
    setUI(!html.classList.contains("ui-off"));
    return;
  }
  if (/^Digit[1-7]$/.test(e.code) && !e.shiftKey && !dirMode && AT1 && window.__camMode) {
    if (window.__camMode.set(+e.code.slice(5)) !== false) window.__zber && window.__zber.val({ p: "cam" }, +e.code.slice(5));
    return;
  }
  if (/^Digit[1-4]$/.test(e.code) && !e.shiftKey && !dirMode && DRON1) {
    DRON1.startPreset(+e.code.slice(5));
    return;
  }
  if (MOVEK.includes(e.code)) {
    if (D1P && D1P.soft) dron1Stop();
    gotInput();
    keys.add(e.code);
    e.preventDefault();
  }
  if (e.key === "Shift") keys.add("Shift");
  if (e.code === "Backquote") setDir(!dirMode);
  if (dirMode) {
    if (e.code === "KeyF") saveFrame();
    if (e.code === "KeyC") copyPose();
    if (e.code === "KeyR") restartIntro();
  }
});
addEventListener("keyup", (e) => {
  keys.delete(e.code);
  if (e.key === "Shift") keys.delete("Shift");
});
addEventListener("blur", () => keys.clear());
function flyStep(dt) {
  let fwd = 0, str = 0, vert = 0, yr = 0, pr = 0;
  if (keys.has("KeyW") || keys.has("ArrowUp")) fwd += 1;
  if (keys.has("KeyS") || keys.has("ArrowDown")) fwd -= 1;
  if (keys.has("KeyD")) str += 1;
  if (keys.has("KeyA")) str -= 1;
  if (keys.has("KeyE")) vert += 1;
  if (keys.has("KeyQ")) vert -= 1;
  if (keys.has("ArrowLeft")) yr += 1.4;
  if (keys.has("ArrowRight")) yr -= 1.4;
  const L = stick.L, R = stick.R;
  if (L) {
    fwd -= L.y;
    str += L.x;
  }
  if (R) {
    yr -= R.x * 2.1;
    pr -= R.y * 1.5;
  }
  const coast = flyStep.brake && !fwd && !str && !vert && !yr && !pr;
  if (!coast) flyStep.brake = false;
  {
    const ks = 1 - Math.exp(coast ? -dt / 0.25 : -dt * 7);
    flyStep.yr = (flyStep.yr || 0) + (yr - (flyStep.yr || 0)) * ks;
    flyStep.pr = (flyStep.pr || 0) + (pr - (flyStep.pr || 0)) * ks;
  }
  cam.yaw += flyStep.yr * dt;
  cam.pitch = CPITCH(cam.pitch + flyStep.pr * dt);
  const vmax = keys.has("Shift") ? VMAX2 : VMAX;
  const f = fwdVec(), rx = Math.cos(cam.yaw), rz = -Math.sin(cam.yaw);
  let tx = f.x * fwd + rx * str, ty = f.y * fwd + vert, tz = f.z * fwd + rz * str;
  const tl = Math.hypot(tx, ty, tz);
  if (tl > 1) {
    tx /= tl;
    ty /= tl;
    tz /= tl;
  }
  tx *= vmax;
  ty *= vmax;
  tz *= vmax;
  const on = tl > 0.01, k = 1 - Math.exp(-dt / (on ? 0.45 : coast ? 0.25 : 0.75));
  vel.x += (tx - vel.x) * k;
  vel.y += (ty - vel.y) * k;
  vel.z += (tz - vel.z) * k;
  if (tp && !FREE) {
    const n = nearestOnPath(cam.x, cam.y, cam.z), soft = TETHER_R * 0.55;
    if (n.d > soft) {
      const t = Math.min(1, (n.d - soft) / (TETHER_R - soft)), ox = (cam.x - n.x) / n.d, oy = (cam.y - n.y) / n.d, oz = (cam.z - n.z) / n.d;
      const vo = vel.x * ox + vel.y * oy + vel.z * oz;
      if (vo > 0) {
        const kk = 1 - Math.exp(-dt * (4 + 14 * t));
        vel.x -= ox * vo * kk;
        vel.y -= oy * vo * kk;
        vel.z -= oz * vo * kk;
      }
      const push = t * t * 9 * dt;
      vel.x -= ox * push;
      vel.y -= oy * push;
      vel.z -= oz * push;
    }
  }
  cam.x += vel.x * dt;
  cam.y += vel.y * dt;
  cam.z += vel.z * dt;
  clampPos(cam);
  clampBox(cam, vel);
  if (AT1 && window.__kol && FREE && !qs.has("razm")) window.__kol.resolve(cam, vel);
}
function fxStep(dt) {
  const act = !flying && !dirMode || autoMode;
  const sp = Math.hypot(vel.x, vel.y, vel.z), yr = Math.abs(dt) > 1e-4 ? (cur.yaw - fx.prevYaw) / dt : 0;
  fx.prevYaw = cur.yaw;
  fx.yawRate += (Math.max(-6, Math.min(6, yr)) - fx.yawRate) * (1 - Math.exp(-dt * 10));
  const rx = Math.cos(cam.yaw), rz = -Math.sin(cam.yaw), lat = vel.x * rx + vel.z * rz, f = fwdVec(), fw = vel.x * f.x + vel.y * f.y + vel.z * f.z;
  const rollT = autoMode ? Math.max(-ROLL_AUTO_MAX, Math.min(ROLL_AUTO_MAX, fx.yawRate * 0.012)) : 0;
  const tiltT = act ? -Math.max(-1, Math.min(1, fw / VMAX2)) * 0.02 : 0;
  const k = 1 - Math.exp(-dt * 4);
  fx.roll += (rollT - fx.roll) * k;
  fx.tilt += (tiltT - fx.tilt) * k;
  fx.speed += ((act ? sp / VMAX2 : 0) - fx.speed) * (1 - Math.exp(-dt * 4));
  fx.t += dt;
  const fv = act ? fx.speed * 9 : 0;
  fx.fov += (fv - fx.fov) * (1 - Math.exp(-dt * 5));
  if (!dirMode) {
    const want = GFOV != null ? GFOV : baseVfov + fx.fov + (autoMode ? OB.fovS : 0);
    if (Math.abs(camera.fov - want) > 0.03) {
      camera.fov = want;
      camera.updateProjectionMatrix();
    }
  }
}
const MOT = { f: 1, x: 0, y: 0, z: 0, yw: 0, pt: 0, t: 0, ms: 17, mv: -1e9, off: OBS || TELQ || qs.get("shvyd") === "0" };
if (!MOT.off) spark.minSortIntervalMs = Math.max(spark.minSortIntervalMs || 0, 200);
function motTick(now) {
  if (MOT.off) return;
  if (Math.hypot(cur.x - MOT.x, cur.y - MOT.y, cur.z - MOT.z) > 4e-3 || Math.abs(cur.yaw - MOT.yw) + Math.abs(cur.pitch - MOT.pt) > 15e-4) MOT.mv = now;
  MOT.x = cur.x;
  MOT.y = cur.y;
  MOT.z = cur.z;
  MOT.yw = cur.yaw;
  MOT.pt = cur.pitch;
}
const MAXDPR = TELQ ? HIQ ? 2 : TQ === "low" ? 1 : 1.5 : Math.min(coarse ? 1.5 : 2, GPUAUTO ? GPU.dpr : 9);
function layout() {
  const w = innerWidth, h = innerHeight;
  let bw, bh;
  if (dirMode) {
    const panelW = w > 760 && !html.classList.contains("ui-off") ? 280 : 0;
    const availW = w - panelW, availH = w > 760 ? h : h - ($("#panel").offsetHeight || 150);
    bw = Math.min(availW, availH * 16 / 9);
    bh = bw * 9 / 16;
    stage.style.width = bw + "px";
    stage.style.height = bh + "px";
  } else {
    stage.style.width = "100%";
    stage.style.height = "100%";
    bw = w;
    bh = h;
  }
  renderer.setPixelRatio(OBS ? RES * Math.min(devicePixelRatio || 1, MAXDPR) * AQD.f : Math.min(devicePixelRatio || 1, MAXDPR, AQD.cap) * AQD.f);
  MOT.f = 1;
  renderer.setSize(bw, bh, false);
  camera.aspect = bw / bh;
  baseVfov = userVfov || vfovFor(bw / bh);
  camera.fov = dirMode ? vfovDir : baseVfov;
  camera.updateProjectionMatrix();
}
function vfovFor(a) {
  const v = 62;
  if (a >= 1.2) return v;
  const h = 2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(70) / 2) / a);
  return Math.min(100, Math.max(v, THREE.MathUtils.radToDeg(h)));
}
addEventListener("resize", layout);
addEventListener("orientationchange", () => setTimeout(layout, 120));
function setDir(on) {
  dirMode = on;
  html.classList.toggle("dir", on);
  if (on) {
    if (!OBS) autoMode = false;
    html.classList.remove("words-in", "signoff-in");
    stopIntro();
    vfovDir = +$("#fov").value;
  } else {
    html.classList.add("words-in", "signoff-in");
  }
  layout();
  const u = new URL(location.href);
  on ? u.searchParams.set("dir", "1") : u.searchParams.delete("dir");
  history.replaceState(null, "", u);
}
$("#dirhint").addEventListener("click", () => {
});
$("#exit").addEventListener("click", () => setDir(false));
$("#skip").addEventListener("click", (e) => {
  e.stopPropagation();
  introT = introDur;
});
$("#fov").addEventListener("input", (e) => {
  vfovDir = +e.target.value;
  $("#fovo").textContent = Math.round(vfovDir) + "°";
  camera.fov = vfovDir;
  camera.updateProjectionMatrix();
});
$("#save").addEventListener("click", () => saveFrame());
$("#copy").addEventListener("click", () => copyPose());
function setUI(off) {
  html.classList.toggle("ui-off", off);
  if (off) html.classList.remove("ui-on");
  layout();
}
let barT;
const barShow = () => {
  if (OBS || locked() || html.classList.contains("ui-off")) return;
  html.classList.add("ui-on");
  clearTimeout(barT);
  barT = setTimeout(() => {
    if ($("#bar").matches(":hover")) return barShow();
    html.classList.remove("ui-on");
  }, 3200);
};
addEventListener("pointermove", barShow);
addEventListener("pointerdown", barShow);
stage.addEventListener("dblclick", () => {
  if (html.classList.contains("ui-off")) setUI(false);
});
$("#bAuto").addEventListener("click", () => {
  if (autoMode) toManual();
  else startAuto();
  barShow();
});
$("#bFocus").addEventListener("click", () => {
  FOCUS = FOCUS === "chat" ? "free" : "chat";
  $("#focussel").value = FOCUS;
  html.classList.toggle("fcfree", FOCUS !== "chat");
  toast(FOCUS === "chat" ? "Фокус: чат" : "Фокус: вільно");
  barShow();
});
$("#bQ").addEventListener("click", () => {
  const n = { auto: "low", low: "high", high: "auto" }[TQ];
  try {
    localStorage.setItem("tq", n);
  } catch (_) {
  }
  const u = new URL(location.href);
  u.searchParams.delete("q");
  const names = { auto: "авто", low: "низька", high: "висока" };
  if (window.__askReload) window.__askReload("Якість «" + names[n] + "» запрацює після перезавантаження.", () => {
    location.href = u.href;
  });
  else toast("Якість «" + names[n] + "»: онови сторінку");
});
if (!HIQ) import("./perfgov.js?v=2312_k32f").then((m) => setTimeout(() => m.initPerfgov({ qs, OBS, AUTOQ, aq: window.__aq, curQ: QUAL, room: ROOM, cap: fpsCap, inObs: !!window.obsstudio }), 0)).catch((e) => console.warn("perfgov", e));
window.__aq = { dpr(f) {
  AQD.f = f;
  layout();
}, fx(off) {
  AQD.off = !!off;
  html.classList.toggle("fx0", !!off);
}, snow(l) {
  try {
    window.__ny && window.__ny.set && window.__ny.set(l);
  } catch (_) {
  }
} };
$("#bHide").addEventListener("click", () => {
  setUI(true);
  toast("Двічі торкніться, щоб повернути");
});
$("#qlab").textContent = qs.has("q") ? { low: "L", mid: "M", high: "H" }[QUAL] : { auto: "A", low: "L", high: "H" }[TQ];
html.classList.toggle("fcfree", FOCUS !== "chat");
$("#focussel").value = FOCUS;
$("#focussel").addEventListener("change", (e) => {
  if (FOCUSP.includes(e.target.value)) FOCUS = e.target.value;
});
for (let i = 1; i <= 6; i++) {
  const b = document.createElement("button");
  b.className = "btn";
  b.type = "button";
  b.textContent = i;
  b.style.padding = "0";
  b.addEventListener("click", () => camSave(i));
  $("#slots").append(b);
}
function poseData(imgW, imgH, name) {
  camera.updateMatrixWorld(true);
  const M = meta.nerf_to_web;
  const m = camera.matrixWorld.elements;
  const Rw = [[m[0], m[4], m[8]], [m[1], m[5], m[9]], [m[2], m[6], m[10]]], pw = [m[12], m[13], m[14]];
  const MT = [[M[0][0], M[1][0], M[2][0]], [M[0][1], M[1][1], M[2][1]], [M[0][2], M[1][2], M[2][2]]];
  const mul = (A, B) => A.map((r) => [0, 1, 2].map((j) => r[0] * B[0][j] + r[1] * B[1][j] + r[2] * B[2][j]));
  const Rn = mul(MT, Rw);
  const pn = MT.map((r) => r[0] * pw[0] + r[1] * pw[1] + r[2] * pw[2]);
  const fov = camera.fov, fl = imgH / 2 / Math.tan(THREE.MathUtils.degToRad(fov) / 2);
  const q = camera.quaternion;
  const r5 = (v) => +v.toFixed(5);
  return {
    version: 1,
    saved_at: (/* @__PURE__ */ new Date()).toISOString(),
    image: { name, width: imgW, height: imgH },
    web: { note: "three.js, Y вгору, камера дивиться вздовж -Z", position: pw.map(r5), quaternion_xyzw: [q.x, q.y, q.z, q.w].map(r5), fov_vertical_deg: r5(fov), aspect: r5(imgW / imgH) },
    nerfstudio: {
      note: "світ transforms.json (ply * " + meta.scale + "), c2w у конвенції OpenGL, як у transforms.json",
      camera_model: "PINHOLE",
      w: imgW,
      h: imgH,
      fl_x: r5(fl),
      fl_y: r5(fl),
      cx: imgW / 2,
      cy: imgH / 2,
      transform_matrix: [[...Rn[0].map(r5), r5(pn[0])], [...Rn[1].map(r5), r5(pn[1])], [...Rn[2].map(r5), r5(pn[2])], [0, 0, 0, 1]]
    },
    room: { file: ROOM, splats: meta.count }
  };
}
function toast(t) {
  const el = $("#toast");
  el.textContent = t;
  el.classList.add("on");
  clearTimeout(toast.t);
  toast.t = setTimeout(() => el.classList.remove("on"), 1800);
}
function stamp() {
  const d = /* @__PURE__ */ new Date(), p = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}_${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`;
}
function dl(href, name) {
  const a = document.createElement("a");
  a.href = href;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
}
async function saveFrame() {
  if (!splat) return;
  const W = 1920, H = 1080, name = "tremba_kadr_" + stamp();
  const keepFov = camera.fov, keepAsp = camera.aspect, pr = renderer.getPixelRatio();
  const sz = renderer.getSize(new THREE.Vector2());
  hud.style.visibility = "hidden";
  renderer.setPixelRatio(1);
  renderer.setSize(W, H, false);
  camera.aspect = W / H;
  camera.fov = dirMode ? vfovDir : keepFov;
  camera.updateProjectionMatrix();
  applyCam(cur);
  renderer.render(scene, camera);
  await new Promise((r) => requestAnimationFrame(r));
  renderer.render(scene, camera);
  const url = canvas.toDataURL("image/png");
  const pose = poseData(W, H, name + ".png");
  window.__last = { png: url, pose };
  renderer.setPixelRatio(pr);
  renderer.setSize(sz.x, sz.y, false);
  camera.aspect = keepAsp;
  camera.fov = keepFov;
  camera.updateProjectionMatrix();
  hud.style.visibility = "";
  dl(url, name + ".png");
  setTimeout(() => dl(URL.createObjectURL(new Blob([JSON.stringify(pose, null, 2)], { type: "application/json" })), name + ".json"), 250);
  toast("Збережено: " + name);
}
async function copyPose() {
  const p = poseData(1920, 1080, "");
  const txt = JSON.stringify(p, null, 2);
  try {
    await navigator.clipboard.writeText(txt);
  } catch {
    const t = document.createElement("textarea");
    t.value = txt;
    document.body.appendChild(t);
    t.select();
    document.execCommand("copy");
    t.remove();
  }
  window.__lastPose = p;
  toast("Позу скопійовано");
}
const CH = /^[a-z0-9_]{3,25}$/i.test(qs.get("ch") || "") ? qs.get("ch").toLowerCase() : "thetremba";
const TRUSTMOD = /* @__PURE__ */ new Set(["steptonite"]);
const MODS = /* @__PURE__ */ new Set(["lizlovenni", "lavielay", "kitaychik_", "babooreh", "lightyear_x", "tetrartist", "netremba"]);
let MAXX = MAXX0, CHATBIG = false;
const NYR_T = Date.parse(qs.get("nyr_now") || ""), NYR_P = performance.now(), NYR = { off: false, s: null, c: 0 };
try {
  NYR.off = qs.get("nyr") === "0" || qs.get("nyr") !== "1" && localStorage.getItem("nyr") === "0";
} catch (_) {
}
const nyrNow = () => Number.isFinite(NYR_T) ? new Date(NYR_T + performance.now() - NYR_P) : /* @__PURE__ */ new Date();
const plUa = (n, a, b, c) => {
  const d = n % 10, h = n % 100;
  return d === 1 && h !== 11 ? a : d >= 2 && d <= 4 && (h < 12 || h > 14) ? b : c;
};
function nyrText(d = nyrNow()) {
  if (NYR.off) return "";
  const y = d.getFullYear(), mo = d.getMonth(), dn = d.getDate();
  if (mo === 0 && dn <= 7) return "❄  З Новим роком " + y;
  if (mo !== 11) return "";
  const ms = new Date(y + 1, 0, 1) - d;
  if (dn === 31) {
    const mi = Math.max(1, Math.ceil(ms / 6e4));
    if (mi <= 60) return "❄  до Нового року " + mi + " " + plUa(mi, "хвилина", "хвилини", "хвилин");
    const h = Math.ceil(ms / 36e5);
    return "❄  до Нового року " + h + " " + plUa(h, "година", "години", "годин");
  }
  const dd = Math.ceil(ms / 864e5);
  return "❄  до Нового року " + dd + " " + plUa(dd, "день", "дні", "днів");
}
const chatML = () => MAXLINES + (SCRV === "n" && !CHATBIG && !nyrText() ? Math.max(1, Math.floor(94 / LH)) : 0);
window.__setNyr = (on) => {
  NYR.off = !on;
  try {
    on ? localStorage.removeItem("nyr") : localStorage.setItem("nyr", "0");
  } catch (_) {
  }
  chat.dirty = true;
  return !NYR.off;
};
window.__nyr = { get on() {
  return !NYR.off;
}, text: (iso) => iso ? nyrText(new Date(iso)) : nyrText(), lines: chatML };
const CW = 1280, CHH = 720, PADX = 120, OFFLINE_MS = 18e5;
let FS = 34, LH = 47, MAXLINES = 10, CS = 0.74, MAXXK = MAXX0;
const cv = document.createElement("canvas");
cv.width = CW;
cv.height = CHH;
const g = cv.getContext("2d");
const outc = document.createElement("canvas");
outc.width = CW;
outc.height = CHH;
const go = outc.getContext("2d");
const SNG = { ok: SCRV === "n" && qs.get("polzal") !== "0", on: false, wait: false, hide: false, probe: false, re: true, fx: null, card: "", tc: 0, tr: 0, bakes: 0, draws: 0, u: { value: 0 }, m: { value: null }, f: { value: Array.from({ length: 30 }, () => new THREE.Vector4()) }, mc: null, mt: null };
function sngTick() {
  const tn = performance.now() / 1e3;
  for (let i = 0; i < 30; i++) {
    const sp = 6 + i * 7 % 9;
    SNG.f.value[i].set((i * 211 % 1280 + Math.sin(tn * 0.2 + i) * 22 + 1280) % 1280, (i * 137 % 760 + tn * sp) % 780 - 30, (2.5 + i % 5 * 1.5) * 2.2, 0.1 + i % 4 * 0.035);
  }
}
function sngMask() {
  if (!SNG.mc) {
    SNG.mc = document.createElement("canvas");
    SNG.mc.width = 640;
    SNG.mc.height = 360;
    SNG.mt = new THREE.CanvasTexture(SNG.mc);
    SNG.mt.generateMipmaps = false;
    SNG.mt.minFilter = THREE.LinearFilter;
    SNG.m.value = SNG.mt;
  }
  const x = SNG.mc.getContext("2d");
  SNG.probe = true;
  compose();
  SNG.probe = false;
  x.globalCompositeOperation = "copy";
  x.drawImage(outc, 0, 0, 640, 360);
  compose();
  x.globalCompositeOperation = "difference";
  x.drawImage(outc, 0, 0, 640, 360);
  x.globalCompositeOperation = "source-over";
  SNG.mt.needsUpdate = true;
  SNG.bakes++;
}
function sngMat(mat) {
  if (!SNG.ok) return mat;
  mat.onBeforeCompile = (s) => {
    s.uniforms.uSng = SNG.u;
    s.uniforms.uSngM = SNG.m;
    s.uniforms.uSngF = SNG.f;
    s.fragmentShader = `uniform float uSng; uniform sampler2D uSngM; uniform vec4 uSngF[30];
vec3 sngE(vec3 c){ return mix(c * 12.92, 1.055 * pow(max(c, vec3(0.0)), vec3(1.0 / 2.4)) - 0.055, step(vec3(0.0031308), c)); }
vec3 sngD(vec3 c){ return mix(c / 12.92, pow((max(c, vec3(0.0)) + 0.055) / 1.055, vec3(2.4)), step(vec3(0.04045), c)); }
` + s.fragmentShader.replace("#include <map_fragment>", `#include <map_fragment>
#ifdef USE_MAP
if (uSng > 0.5){
  vec2 sp = vec2(vMapUv.x * 1280.0, (1.0 - vMapUv.y) * 720.0);
  float t = clamp((length(sp - vec2(640.0, 345.0)) - 30.0) / 763.6, 0.0, 1.0);
  vec3 b0 = t < 0.4 ? mix(vec3(16.0, 33.0, 70.0), vec3(10.0, 21.0, 48.0), t / 0.4) : t < 0.75 ? mix(vec3(10.0, 21.0, 48.0), vec3(4.0, 7.0, 15.0), (t - 0.4) / 0.35) : mix(vec3(4.0, 7.0, 15.0), vec3(1.0, 1.0, 3.0), (t - 0.75) / 0.25);
  b0 = mix(b0, vec3(255.0, 170.0, 95.0), 0.13 * (1.0 - clamp((length(sp - vec2(640.0, -40.0)) - 10.0) / 694.0, 0.0, 1.0)));
  vec3 b1 = b0;
  for (int i = 0; i < 30; i++){ vec2 d = sp - uSngF[i].xy; float q = dot(d, d), rr = uSngF[i].z; if (q < rr * rr) b1 = mix(b1, vec3(210.0, 225.0, 255.0), uSngF[i].w * (1.0 - sqrt(q) / rr)); }
  vec3 dl = b1 - b0;
  if (dl.b > 0.0) diffuseColor.rgb = sngD(sngE(diffuseColor.rgb) + dl / 255.0 * min(texture2D(uSngM, vMapUv).rgb * (255.0 / 64.0), vec3(1.0)));
}
#endif`);
  };
  mat.customProgramCacheKey = () => "sng1";
  return mat;
}
window.__sng = SNG;
const chat = { rv: 0, msgs: [], last: 0, ws: null, open: false, retry: 0, dirty: true, scroll: 0, mode: "", total: 0, lastDraw: 0, emoteErr: 0, emoteOk: 0 };
const imgs = /* @__PURE__ */ new Map();
let GIFT = null, GFOV = null, GIFT_ON = false, giftLoading = null;
let MON = null, monLoading = null, monStatT = 0;
const GIFTQ = false;
function giftEnsure() {
  return Promise.resolve(null);
  if (GIFT) return Promise.resolve(GIFT);
  if (!scr) return Promise.resolve(null);
  if (!giftLoading) giftLoading = import("./gift.js?v=2312_k32f").then((m) => {
    GIFT = m.createGift({ THREE, scene, camera, scr, qs, stage, renderer, fixColor, getCam: () => ({ x: cur.x, y: cur.y, z: cur.z, yaw: cur.yaw, pitch: cur.pitch }), inject: (l, t, tg) => addMsg(l, t, tg || {}), onGreet: (n, t) => {
      if (MON) MON.push(n, t);
    } });
    window.__gift = GIFT.api;
    return GIFT;
  }).catch((e) => {
    console.warn("gift", e);
    giftLoading = null;
    return null;
  });
  return giftLoading;
}
function giftMsg(login, text, tags) {
  return;
  try {
    const t = String(text || "").trim().toLowerCase(), w0 = t.split(/\s+/)[0], l = String(login).toLowerCase();
    const isMod = l === CH || TRUSTMOD.has(l) || /(broadcaster|moderator)\//.test(tags && tags.badges || "") || tags && tags.mod === "1";
    const cmdGift = false;
    if (!GIFT && !cmdGift) return;
    const words = t.split(/\s+/), hasEmote = !!(tags && tags.emotes) || words.some((w) => EMN.has(w)), cakeEmote = words.some((w) => /cake|торт/i.test(w) && EMN.has(w));
    if (!GIFT) {
      giftEnsure().then((g2) => {
        if (g2) g2.onMsg(l, text, tags || {}, hasEmote, isMod, cakeEmote);
      });
      return;
    }
    GIFT.onMsg(l, text, tags || {}, hasEmote, isMod, cakeEmote);
  } catch (e) {
    console.warn("giftMsg", e);
  }
}
const OUT = { on: false, k: 0, pn: 0, src: null, video: null };
function setOutro(on) {
  OUT.on = !!on;
  chat.dirty = true;
  const v = OUT.video;
  if (v) {
    try {
      if (on) {
        v.currentTime = 0;
        v.muted = true;
        v.volume = 0;
        const p = v.play();
        if (p && p.catch) p.catch(() => {
        });
      } else v.pause();
    } catch {
    }
  }
}
window.__outro = setOutro;
window.__outroState = () => ({ on: OUT.on, k: OUT.k });
function outroDraw(now) {
  if (OUT.k <= 3e-3) return;
  const k = Math.min(1, OUT.k), v = OUT.video, vid = v && v.readyState >= 2 && !v.paused;
  go.globalCompositeOperation = "source-over";
  if (vid) {
    go.globalAlpha = k;
    go.drawImage(v, 0, 0, CW, CHH);
    go.globalAlpha = 1;
    return;
  }
  const rg = go.createRadialGradient(CW / 2, CHH / 2, 20, CW / 2, CHH / 2, CW * 0.55);
  rg.addColorStop(0, "rgba(46,29,17," + 0.97 * k + ")");
  rg.addColorStop(1, "rgba(20,12,7," + 0.98 * k + ")");
  go.fillStyle = rg;
  go.fillRect(0, 0, CW, CHH);
  go.textAlign = "center";
  go.textBaseline = "alphabetic";
  go.fillStyle = "rgba(240,228,207," + 0.86 * k + ")";
  go.font = "300 62px Fixel, system-ui, sans-serif";
  try {
    go.letterSpacing = "6px";
  } catch {
  }
  go.fillText("незабаром", CW / 2, CHH / 2 - 6);
  try {
    go.letterSpacing = "0px";
  } catch {
  }
  const cx = CW / 2, cy = CHH / 2 + 78, R = 24, p = now / 1e3 % 60 / 60;
  go.lineWidth = 3;
  go.lineCap = "round";
  go.strokeStyle = "rgba(240,228,207," + 0.16 * k + ")";
  go.beginPath();
  go.arc(cx, cy, R, 0, Math.PI * 2);
  go.stroke();
  go.strokeStyle = "rgba(233,162,59," + 0.92 * k + ")";
  go.beginPath();
  go.arc(cx, cy, R, -Math.PI / 2, -Math.PI / 2 + p * Math.PI * 2);
  go.stroke();
  go.fillStyle = "rgba(233,162,59," + 0.9 * k + ")";
  go.beginPath();
  go.arc(cx + Math.cos(-Math.PI / 2 + p * Math.PI * 2) * R, cy + Math.sin(-Math.PI / 2 + p * Math.PI * 2) * R, 4, 0, Math.PI * 2);
  go.fill();
  go.textAlign = "left";
}
const PAL = ["#ff6a3d", "#1e90ff", "#2ecc71", "#daa520", "#ff69b4", "#9acd32", "#00ced1", "#b57cff", "#ff4500", "#5f9ea0"];
const EMN = /* @__PURE__ */ new Map();
const EMU = (k) => (k === "88" ? k = "305954156" : 0, k[1] === ":" && k[0] === "7" ? "https://cdn.7tv.app/emote/" + k.slice(2) + "/2x.webp" : k[1] === ":" && k[0] === "b" ? "https://cdn.betterttv.net/emote/" + k.slice(2) + "/2x.webp" : k[1] === ":" && k[0] === "f" ? (
  /* tvchat4: префікс лише з двокрапкою, інакше нативні id Twitch на 7/b/f йшли в 7TV/BTTV/FFZ */
  "https://cdn.frankerfacez.com/emote/" + k.slice(2) + "/2"
) : "https://static-cdn.jtvnw.net/emoticons/v2/" + k + "/default/dark/2.0");
const EMBN = /* @__PURE__ */ new Map(), EMBT = /* @__PURE__ */ new Set();
function emBttvFb(id) {
  const w = EMBN.get(id);
  if (!w || EMBT.has(w)) return;
  EMBT.add(w);
  fetch("https://7tv.io/v3/gql", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ query: 'query($q:String!){emotes(query:$q,limit:5,filter:{exact_match:true,case_sensitive:true},sort:{value:"popularity",order:DESCENDING}){items{id name}}}', variables: { q: w } }) }).then((r) => r.json()).then((j) => {
    const it = (j?.data?.emotes?.items || []).find((x) => x.name === w);
    if (it) {
      EMN.set(w, "7:" + it.id);
      chat.msgs.forEach((m) => {
        retok(m);
        layout1(m);
      });
      chat.dirty = true;
    }
  }).catch(() => {
  });
}
const EMLZ = /* @__PURE__ */ new Set(), EMLZ_MAX = 500, EMBN_MAX = 2e3;
function emCap() {
  if (EMLZ.size <= EMLZ_MAX && EMBN.size <= EMBN_MAX) return;
  const vis = /* @__PURE__ */ new Set();
  for (const m of chat.msgs.slice(-40)) for (const t of m.toks) if (t.e) {
    vis.add(t.n);
    vis.add(t.e);
  }
  for (const w of EMLZ) {
    if (EMLZ.size <= EMLZ_MAX * 0.9) break;
    if (vis.has(w)) continue;
    EMLZ.delete(w);
    EMN.delete(w);
  }
  for (const k of EMBN.keys()) {
    if (EMBN.size <= EMBN_MAX) break;
    if (!vis.has(k)) EMBN.delete(k);
  }
}
const EMK = (c, k) => {
  EMLZ.delete(c);
  if (typeof c === "string" && /^[\w:-]{2,40}$/.test(c) && /^(7|b|f):[\w-]{1,40}$|^[\w-]{1,60}$/.test(k)) EMN.set(c, k);
  if (k[0] === "b" && k[1] === ":") EMBN.set(k, c);
};
async function loadChEmotes() {
  const J = async (u) => {
    try {
      const r = await fetch(u);
      return r.ok ? await r.json() : null;
    } catch {
      return null;
    }
  };
  const id = (await J("https://api.ivr.fi/v2/twitch/user?login=" + CH) || [])[0]?.id;
  if (!id || !/^\d{1,12}$/.test(id)) return;
  const [iv, sv, bt, ff] = await Promise.all([J("https://api.ivr.fi/v2/twitch/emotes/channel/" + CH), J("https://7tv.io/v3/users/twitch/" + id), J("https://api.betterttv.net/3/cached/users/twitch/" + id), J("https://api.frankerfacez.com/v1/room/id/" + id)]);
  try {
    for (const sp of iv?.subProducts || []) for (const e of sp.emotes || []) EMK(e.code, e.id);
    for (const g2 of [...iv?.localEmotes || [], ...iv?.bitEmotes || []]) for (const x of g2.emotes || []) EMK(x.code, x.id);
  } catch {
  }
  try {
    for (const e of sv?.emote_set?.emotes || []) EMK(e.name, "7:" + e.id);
  } catch {
  }
  try {
    for (const e of [...bt?.channelEmotes || [], ...bt?.sharedEmotes || []]) EMK(e.code, "b:" + e.id);
  } catch {
  }
  try {
    for (const st of Object.values(ff?.sets || {})) for (const e of st.emoticons || []) if (e.id && /^\d+$/.test(String(e.id))) EMK(e.name, "f:" + e.id);
  } catch {
  }
  try {
    const [g7, gb, gf] = await Promise.all([J("https://7tv.io/v3/emote-sets/global"), J("https://api.betterttv.net/3/cached/emotes/global"), J("https://api.frankerfacez.com/v1/set/global")]);
    for (const e of g7?.emotes || []) if (!EMN.has(e.name)) EMK(e.name, "7:" + e.id);
    for (const e of Array.isArray(gb) ? gb : []) if (!EMN.has(e.code)) EMK(e.code, "b:" + e.id);
    for (const st of Object.values(gf?.sets || {})) for (const e of st.emoticons || []) if (e.id && /^\d+$/.test(String(e.id)) && !EMN.has(e.name)) EMK(e.name, "f:" + e.id);
  } catch {
  }
  chat.msgs.forEach((m) => {
    retok(m);
    layout1(m);
  });
  chat.dirty = true;
}
const EMS = (() => {
  try {
    return JSON.parse(localStorage.getItem("emS") || "{}");
  } catch {
    return {};
  }
})(), EMS_BUSY = /* @__PURE__ */ new Set();
function emLazy(w) {
  if (!/^[a-z0-9]{2,12}[A-Z][A-Za-z0-9]{1,24}$/.test(w) || EMN.has(w)) return;
  if (w in EMS) {
    if (EMS[w]) {
      EMK(w, "7:" + EMS[w]);
      EMLZ.add(w);
      emCap();
    }
    return;
  }
  if (EMS_BUSY.has(w) || EMS_BUSY.size > 6) return;
  EMS_BUSY.add(w);
  fetch("https://7tv.io/v3/gql", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ query: 'query($q:String!){emotes(query:$q,limit:5,filter:{exact_match:true,case_sensitive:true},sort:{value:"popularity",order:DESCENDING}){items{id name}}}', variables: { q: w } }) }).then((r) => r.json()).then((j) => {
    const it = (j?.data?.emotes?.items || []).find((x) => x.name === w);
    EMS[w] = it ? it.id : 0;
    {
      const ks = Object.keys(EMS);
      if (ks.length > 600) for (const k of ks.slice(0, ks.length - 500)) delete EMS[k];
    }
    try {
      localStorage.setItem("emS", JSON.stringify(EMS));
    } catch {
    }
    if (it) {
      EMK(w, "7:" + it.id);
      EMLZ.add(w);
      emCap();
      chat.msgs.forEach((m) => {
        retok(m);
        layout1(m);
      });
      chat.dirty = true;
    }
  }).catch(() => {
  }).finally(() => EMS_BUSY.delete(w));
}
window.__EMN = EMN;
window.__animN = () => [...imgs.values()].filter((o) => o.fr).length;
function retok(m) {
  m.toks = m.toks.map((t) => t.t && EMN.has(t.t) ? { e: EMN.get(t.t), n: t.t } : t);
}
const ANI = { vis: false, pass: 0, bytes: 0, cap: 60 * 1024 * 1024, run: 0, maxRun: 2, wait: [], maxH: 64, maxF: 40, maxQ: 30, ev: 0 };
const ANIM = ANI;
const IMG_MAX = 600, IMG_KEEP = 450;
window.__animMem = () => ({ bytes: ANI.bytes, mb: +(ANI.bytes / 1048576).toFixed(1), anim: [...imgs.values()].filter((o) => o.fr).length, imgs: imgs.size, wait: ANI.wait.length, run: ANI.run, evicted: ANI.ev });
function aniFree(o) {
  if (o.fr) {
    for (const b of o.fr) {
      try {
        b.close();
      } catch {
      }
    }
    ANI.bytes -= o.bytes || 0;
    o.fr = null;
    o.bytes = 0;
    ANI.ev++;
  }
}
function aniEvict(keep) {
  if (ANI.bytes <= ANI.cap) return;
  const c = [];
  for (const o of imgs.values()) if (o.fr && o !== keep) c.push(o);
  c.sort((x, y) => (x.seen || 0) - (y.seen || 0));
  for (const o of c) {
    if (ANI.bytes <= ANI.cap) break;
    aniFree(o);
    chat.dirty = true;
  }
}
function imgsPurge() {
  if (imgs.size <= IMG_MAX) return;
  let n = imgs.size;
  for (const [k, o] of imgs) {
    if (n <= IMG_KEEP) break;
    if (!o.em || ANI.pass - (o.seen || 0) < 3) continue;
    aniFree(o);
    o.gone = true;
    try {
      o.im.onload = o.im.onerror = null;
      o.im.src = "";
    } catch {
    }
    imgs.delete(k);
    n--;
  }
}
function emoteImg(id) {
  let o = imgs.get(id);
  if (o) {
    o.seen = ANI.pass;
    if (o.anim && !o.fr && !o.dec && o.ok && !o.bad) aniQueue(o);
    return o;
  }
  const im = new Image();
  o = { im, ok: false, err: false, em: true, seen: ANI.pass, url: "", dec: false, anim: false, bad: false };
  imgs.set(id, o);
  im.crossOrigin = "anonymous";
  im.onload = () => {
    o.ok = true;
    chat.emoteOk++;
    chat.dirty = true;
  };
  im.onerror = () => {
    o.err = true;
    chat.emoteErr++;
    chat.dirty = true;
    if (id[0] === "b" && id[1] === ":") emBttvFb(id);
  };
  o.url = EMU(id);
  im.src = o.url;
  aniQueue(o);
  imgsPurge();
  return o;
}
function aniQueue(o) {
  if (o.dec || o.bad || !("ImageDecoder" in window)) return;
  o.dec = true;
  ANI.wait.push(o);
  while (ANI.wait.length > ANI.maxQ) {
    const d = ANI.wait.shift();
    d.dec = false;
  }
  aniPump();
}
function aniPump() {
  while (ANI.run < ANI.maxRun && ANI.wait.length) {
    const o = ANI.wait.pop();
    if (ANI.pass - (o.seen || 0) > 3 && o.anim) {
      o.dec = false;
      continue;
    }
    ANI.run++;
    decodeAnim(o, o.url).catch(() => {
    }).finally(() => {
      ANI.run--;
      o.dec = false;
      aniPump();
    });
  }
}
async function decodeAnim(o, url) {
  try {
    const r = await fetch(url);
    if (!r.ok) {
      o.bad = true;
      return;
    }
    const type = (r.headers.get("content-type") || "image/webp").split(";")[0].trim();
    if (!/^image\/(webp|gif|png|avif)$/.test(type) || !await ImageDecoder.isTypeSupported(type)) {
      o.bad = true;
      return;
    }
    const dec = new ImageDecoder({ data: await r.arrayBuffer(), type });
    await dec.tracks.ready;
    await dec.completed;
    const tr = dec.tracks.selectedTrack;
    if (!tr || !tr.animated || tr.frameCount < 2) {
      dec.close();
      o.bad = true;
      return;
    }
    o.anim = true;
    const FC = tr.frameCount, N = Math.min(FC, ANI.maxF), idx = [];
    for (let k = 0; k < N; k++) idx.push(Math.floor(k * FC / N));
    const fr = [], du = [];
    let tot = 0, bytes = 0;
    try {
      for (let k = 0; k < N; k++) {
        const { image } = await dec.decode({ frameIndex: idx[k] });
        const w0 = image.displayWidth || image.codedWidth || 64, h0 = image.displayHeight || image.codedHeight || 64, sc = Math.min(1, ANI.maxH / h0), w = Math.max(1, Math.round(w0 * sc)), h = Math.max(1, Math.round(h0 * sc));
        const span = (k + 1 < N ? idx[k + 1] : FC) - idx[k], d = Math.max(20, (image.duration || 1e5) / 1e3) * span;
        while (!window.createImageBitmap) await new Promise((r2) => setTimeout(r2, 100));
        const bm = await createImageBitmap(image, { resizeWidth: w, resizeHeight: h, resizeQuality: "medium" });
        image.close();
        fr.push(bm);
        du.push(d);
        tot += d;
        bytes += w * h * 4;
      }
    } catch (e) {
      dec.close();
      for (const b of fr) {
        try {
          b.close();
        } catch {
        }
      }
      o.bad = true;
      return;
    }
    dec.close();
    if (o.gone) {
      for (const b of fr) {
        try {
          b.close();
        } catch {
        }
      }
      return;
    }
    if (o.fr) aniFree(o);
    o.fr = fr;
    o.du = du;
    o.tot = tot;
    o.bytes = bytes;
    ANI.bytes += bytes;
    chat.dirty = true;
    aniEvict(o);
  } catch {
    o.bad = true;
  }
}
function emoteFrame(o, now) {
  if (!o.fr) return o.im;
  ANI.vis = true;
  let t = now % o.tot, f = o.fr[o.fr.length - 1];
  for (let i = 0; i < o.fr.length; i++) {
    t -= o.du[i];
    if (t < 0) {
      f = o.fr[i];
      break;
    }
  }
  if (!f.width) {
    o.fr = null;
    return o.im;
  }
  return f;
}
function fixColor(c, name) {
  if (!/^#[0-9a-f]{6}$/i.test(c || "")) {
    let h = 0;
    for (const ch of name) h = h * 31 + ch.charCodeAt(0) | 0;
    return PAL[Math.abs(h) % PAL.length];
  }
  let r = parseInt(c.slice(1, 3), 16), gg = parseInt(c.slice(3, 5), 16), b = parseInt(c.slice(5, 7), 16);
  const l = (0.2126 * r + 0.7152 * gg + 0.0722 * b) / 255;
  if (l < 0.42) {
    const k = (0.42 - l) * 1.1;
    r += (255 - r) * k;
    gg += (255 - gg) * k;
    b += (255 - b) * k;
  }
  return `rgb(${r | 0},${gg | 0},${b | 0})`;
}
function parseTags(s) {
  const o = {};
  for (const kv of s.split(";")) {
    const i = kv.indexOf("=");
    if (i > 0) o[kv.slice(0, i)] = kv.slice(i + 1).replace(/\\s/g, " ").replace(/\\:/g, ";").replace(/\\\\/g, "\\");
  }
  return o;
}
function onLine(line) {
  if (line.startsWith("PING")) {
    chat.ws.send("PONG :tmi.twitch.tv");
    return;
  }
  let tags = {}, rest = line;
  if (rest[0] === "@") {
    const i = rest.indexOf(" ");
    tags = parseTags(rest.slice(1, i));
    rest = rest.slice(i + 1);
  }
  const un = rest.match(/^:\S+ USERNOTICE #\S+/);
  if (un) {
    const id = tags["msg-id"], who = tags["display-name"] || tags.login || "Хтось";
    let tx = null;
    if (id === "sub") tx = who + " підписався";
    else if (id === "resub") tx = who + " продовжив підписку" + (tags["msg-param-cumulative-months"] ? ", " + tags["msg-param-cumulative-months"] + " міс." : "");
    else if (id === "subgift") tx = who + " подарував саб для " + (tags["msg-param-recipient-display-name"] || "глядача");
    else if (id === "submysterygift") tx = who + " подарував " + (+tags["msg-param-mass-gift-count"] || 1) + " сабів";
    else if (id === "raid") tx = "Рейд від " + (tags["msg-param-displayName"] || who) + ": " + (tags["msg-param-viewerCount"] || "?") + " глядачів";
    else if (id === "bitsbadgetier") tx = who + " отримав значок бітсів " + (tags["msg-param-threshold"] || "");
    if (tx) {
      const nw = performance.now(), msg = { name: "", color: "#ffbf6b", mod: false, act: true, agg: false, toks: [{ t: "★ " + tx }], lines: null, badges: [], id: "", login: "", born: nw };
      layout1(msg);
      chat.msgs.push(msg);
      if (chat.msgs.length > 400) chat.msgs.shift();
      chat.last = nw;
      chat.scroll += msg.lines.length * LH;
      chat.dirty = true;
    }
    return;
  }
  const cl = rest.match(/^:\S+ (CLEARMSG|CLEARCHAT) #\S+(?: :(.*))?$/);
  if (cl) {
    if (cl[1] === "CLEARMSG") {
      const id = tags["target-msg-id"];
      if (id) chat.msgs = chat.msgs.filter((m2) => m2.id !== id);
    } else {
      const u = (cl[2] || "").trim().toLowerCase();
      chat.msgs = u ? chat.msgs.filter((m2) => m2.login !== u) : [];
    }
    chat.scroll = 0;
    chat.dirty = true;
    return;
  }
  const m = rest.match(/^:([^!\s]+)!\S+ PRIVMSG #\S+ :(.*)$/);
  if (!m) return;
  addMsg(m[1], m[2].replace(/[\s\u{E0000}\u034F\u200B-\u200D\u2060\uFEFF]+$/u, ""), tags);
}
function linkDom(w) {
  const a = w.replace(/^https?:\/\//i, "").replace(/^www\./i, ""), h = a.split(/[\/?#]/)[0].replace(/[.,;:!)]+$/, "");
  return (h.length > 26 ? h.slice(0, 25) : h) + (h.length < a.length || h.length > 26 ? "…" : "");
}
function aggFlush(nw) {
  if (!chat.pend) return;
  chat.fl = (chat.fl || []).filter((x) => nw - x < 1e3);
  const last = chat.msgs[chat.msgs.length - 1], inPlace = last && last.agg;
  const toks = [{ t: "+" + chat.pend + " повідомлень" }];
  if (inPlace) {
    last.toks = toks;
    layout1(last);
    chat.dirty = true;
    chat.last = nw;
    return;
  }
  if (chat.fl.length >= 4) return;
  chat.fl.push(nw);
  const msg = { name: "", color: "#9aa0a8", mod: false, act: true, agg: true, toks, lines: null, badges: [], id: "", login: "", born: nw };
  layout1(msg);
  chat.msgs.push(msg);
  if (chat.msgs.length > 400) chat.msgs.shift();
  chat.last = nw;
  chat.scroll += msg.lines.length * LH;
  chat.dirty = true;
}
const HKB = { w: 0, n: 0, drop: 0 };
function hookOk() {
  const t = performance.now();
  if (t - HKB.w > 1e3) {
    HKB.w = t;
    HKB.n = 0;
  }
  if (++HKB.n <= 50) return true;
  HKB.drop++;
  return false;
}
const CMDM = (() => {
  let v = "all";
  try {
    const s = sessionStorage.getItem("cmdmode");
    if (s === "mods" || s === "off") v = s;
  } catch (_) {
  }
  const L = { all: "усі", mods: "лише модери", off: "вимкнено" };
  const api = { get: () => v, label: () => L[v], set(n) {
    if (!L[n]) return false;
    v = n;
    try {
      sessionStorage.setItem("cmdmode", n);
    } catch (_) {
    }
    try {
      showTag("команди з чату: " + L[n]);
    } catch (_) {
    }
    try {
      window.dispatchEvent(new Event("cmdmodechange"));
    } catch (_) {
    }
    return true;
  } };
  window.__cmdMode = api;
  return api;
})();
window.__cmdPoza = (login, text) => {
  const t = String(text || "").trim();
  if (!/^!дрон(\s|$)/i.test(t) || /^!дрон\s+(вкл|викл|on|off)\s*$/i.test(t)) return;
  if (GIFT && GIFT.api.release) GIFT.api.release(4e4);
  import("./dron.js?v=0912b").then((m) => m.dronCmd(login, text)).catch(() => {
  });
};
window.__cmdSplit = (text) => {
  const t = String(text || "").trim();
  if (t.charCodeAt(0) !== 33 || !/\s!\p{L}/u.test(t)) return null;
  const seen = /* @__PURE__ */ new Set(), out = [];
  for (const raw of t.split(/\s+(?=!\p{L})/u)) {
    const p = raw.replace(/[\s,;]+$/, ""), k = p.toLowerCase().replace(/\s+/g, " "), c = k.split(" ")[0];
    if (c === "!команди" || c === "!скинути" || seen.has(k)) continue;
    seen.add(k);
    if (out.length < 5) out.push(p);
  }
  return out;
};
window.__cmdHooks = (login, text, tags, isMod, parts) => {
  const hs = window.__chatHooks || [], call = (f, t) => {
    try {
      f(login, t, tags, isMod);
    } catch (e) {
      console.warn("chatHook", e);
    }
  };
  if (!parts) {
    for (const f of hs) call(f, text);
    return;
  }
  for (const p of parts) for (const f of hs) if (!f.__show) call(f, p);
  for (const f of hs) if (f.__show) call(f, text);
};
function addMsg(login, text, tags) {
  let _hk = true, _cb = false, _run = null;
  try {
    const _isMod = String(login).toLowerCase() === CH || TRUSTMOD.has(String(login).toLowerCase()) || /(broadcaster|moderator)\//.test(tags && tags.badges || "") || tags && tags.mod === "1";
    {
      const _t = String(text || "").trim().toLowerCase(), _bang = _t.charCodeAt(0) === 33, _cm = /^!команди\s+(усі|всі|все|all|модери|мод|mods|вимк|вимкнути|вимкнено|off)\s*$/.exec(_t);
      if (_cm && _isMod) {
        CMDM.set(/^(усі|всі|все|all)$/.test(_cm[1]) ? "all" : /^(модери|мод|mods)$/.test(_cm[1]) ? "mods" : "off");
        _cb = true;
      } else if (_bang && (CMDM.get() === "off" || CMDM.get() === "mods" && !_isMod)) _cb = true;
    }
    const _priv = _isMod || !!(tags && tags._test), _parts = _cb || !window.__cmdSplit ? null : window.__cmdSplit(text);
    if (_parts) _run = _parts.filter(() => _priv || hookOk());
    _hk = !_cb && (_parts ? !_parts.length || _run.length > 0 : _priv || hookOk());
    if (_hk && _run) window.__cmdHooks(login, text, tags, !!_isMod, _run);
    else if (_hk) for (const f of window.__chatHooks || []) {
      try {
        f(login, text, tags, !!_isMod);
      } catch (e) {
        console.warn("chatHook", e);
      }
    }
  } catch (_) {
  }
  const _each = _run || [text];
  if (OBS && !_cb) obsChat(login, _run ? _run[0] || "" : text, tags);
  if (OBS && !_cb && _run) for (const p of _run.slice(1)) obsChat(login, p, tags);
  if (_hk) for (const p of _each) giftMsg(login, p, tags);
  try {
    for (const p of _run && _run.length ? _run : [text]) START.feed(login, p, TRUSTMOD.has(String(login).toLowerCase()) || String(login).toLowerCase() === CH || /(broadcaster|moderator)\//.test(tags && tags.badges || "") || tags && tags.mod === "1");
  } catch (_) {
  }
  if (_hk) for (const p of _each) window.__cmdPoza(login, p);
  for (const p of _each) {
    if (!_cb && !window.__chatNy && /^!(нейтан|позвати нейтан)/i.test(String(p).trim())) {
      if (GIFT && GIFT.api.release) GIFT.api.release(9e3);
      OB.neyUntil = performance.now() + 7500;
    }
    if (!_cb && !window.__chatNy && /^!(нейтан|позвати нейтан|вигнати нейтан|геть нейтан)/i.test(String(p).trim())) (qs.get("neytan") === "1" ? import("./neytan_stary.js") : import("./neytan.js?v=2412_k32g")).then((m) => m.neytanCmd(login, p)).catch(() => {
    });
  }
  if (!_run && /^!(аутро|outro)(\s|$)/i.test(String(text).trim())) return;
  const nw = performance.now();
  chat.fl = (chat.fl || []).filter((x) => nw - x < 1e3);
  chat.pend = 0;
  if (chat.fl.length < 4) {
    chat.fl.push(nw);
    snd.play("msg");
  }
  let act = false;
  const am = text.match(/^\u0001ACTION (.*)\u0001$/);
  if (am) {
    text = am[1];
    act = true;
  }
  const name = String(tags["display-name"] || login).slice(0, 30), color = fixColor(tags.color, login);
  const badges = tags.badges || "", mod = MODS.has(login.toLowerCase()) || /moderator\//.test(badges) || tags.mod === "1";
  const chars = Array.from(text).slice(0, 500);
  const marks = [];
  if (tags.emotes) for (const part of tags.emotes.split("/")) {
    const [id, rs] = part.split(":");
    for (const r of (rs || "").split(",")) {
      const [a, b] = r.split("-").map(Number);
      if (b >= a && a < 500 && /^[a-z0-9_]{1,64}$/i.test(id)) marks.push({ a, b: Math.min(b, 499), id });
    }
  }
  marks.sort((x, y) => x.a - y.a);
  const toks = [];
  let buf = "", i = 0, mi = 0;
  const flush = () => {
    if (buf) {
      buf.split(/(\s+)/).forEach((w) => {
        if (w && EMN.has(w)) toks.push({ e: EMN.get(w), n: w });
        else if (w && (() => {
          const mm = /^([(\["'*]*)([A-Za-z0-9_]{2,40})([,.!?:;)\]"'*]+)$|^([(\["'*]+)([A-Za-z0-9_]{2,40})()$/.exec(w);
          if (!mm) return false;
          const c = mm[2] || mm[5];
          if (!EMN.has(c) && !/^[a-z0-9]{2,12}[A-Z]/.test(c)) return false;
          const pre = mm[1] || mm[4] || "", post = mm[3] || "";
          if (pre) toks.push({ t: pre });
          emLazy(c);
          toks.push(EMN.has(c) ? { e: EMN.get(c), n: c } : { t: c });
          if (post) toks.push({ t: post });
          return true;
        })()) {
        } else if (w) {
          emLazy(w);
          toks.push({ t: /^(https?:\/\/|www\.)|^[a-z0-9-]+\.(com|net|org|ua|ru|io|gg|tv|me|co|ly|app|xyz)(\/|$)/i.test(w) ? linkDom(w) : w });
        }
      });
      buf = "";
    }
  };
  while (i < chars.length) {
    if (mi < marks.length && i === marks[mi].a) {
      flush();
      toks.push({ e: marks[mi].id, n: chars.slice(marks[mi].a, marks[mi].b + 1).join("") });
      i = marks[mi].b + 1;
      mi++;
    } else {
      buf += chars[i];
      i++;
    }
  }
  flush();
  const msg = { name, color, mod, act, toks, lines: null, badges: badgeUrls(badges), id: String(tags.id || ""), login: login.toLowerCase(), born: performance.now() };
  layout1(msg);
  chat.msgs.push(msg);
  if (chat.msgs.length > 400) chat.msgs.shift();
  const wasOff = !chat.last || performance.now() - chat.last > OFFLINE_MS;
  if (wasOff) {
    chat.msgs = [msg];
    chat.scroll = 0;
  }
  chat.last = performance.now();
  chat.total++;
  chat.scroll += msg.lines.length * LH;
  chat.dirty = true;
  (chat.rec || (chat.rec = [])).push([chat.last, login.toLowerCase()]);
  if (chat.rec.length > 200) chat.rec.shift();
}
const wcache = /* @__PURE__ */ new Map();
function tw(s, f) {
  g.font = f;
  const k = f + s;
  let w = wcache.get(k);
  if (w === void 0) {
    w = g.measureText(s).width;
    if (wcache.size > 4e3) wcache.clear();
    wcache.set(k, w);
  }
  return w;
}
let FB = `600 ${FS}px Fixel, system-ui, sans-serif`, FT = `400 ${FS}px Fixel, system-ui, sans-serif`;
window.__chatScale = (k) => {
  k = Math.max(0.6, Math.min(2, +k || 1));
  CS = k * 0.74;
  FS = Math.round(34 * k);
  LH = Math.round(47 * k);
  MAXLINES = Math.max(3, Math.round(10 / k));
  MAXXK = k > 1 ? Math.min(CW - PADX, MAXX0 * (1 + (k - 1) * 0.55)) : MAXX0;
  MAXX = GIFT && GIFT.big ? MAXXK * 0.8 : MAXXK;
  FB = `600 ${FS}px Fixel, system-ui, sans-serif`;
  FT = `400 ${FS}px Fixel, system-ui, sans-serif`;
  chat.msgs.forEach(layout1);
  chat.dirty = true;
  return k;
};
let CARDM = false, CARDI = { logo: null, live: false, name: "", ok: false, t: 0 };
window.__setCard = (on) => {
  const v = !!on;
  if (v !== CARDM) {
    CARDM = v;
    chat.dirty = true;
  }
  if (v) cardLoad();
};
window.__chatSrc = () => ({ msgs: chat.msgs, open: chat.open, ev: chat.emoteOk + chat.emoteErr });
window.__chatEmo = (id) => imgs.get(id) || emoteImg(id);
window.__cardInfo = () => (cardEval(), { on: CARDM, live: CARDI.live, show: CARDI.show, sI: CARDI.sI, sD: CARDI.sD, ok: CARDI.ok, name: CARDI.name, ch: CH, logo: CARDI.ok ? CARDI.logo : null });
const CARD_FRESH = 18e4;
function chatActive() {
  const n = performance.now(), r = chat.rec || [], who = /* @__PURE__ */ new Set();
  let c = 0;
  for (let i = r.length - 1; i >= 0 && n - r[i][0] < 6e4; i--) {
    c++;
    who.add(r[i][1]);
  }
  return c >= 5 && who.size >= 5;
}
function cardEval() {
  const n = Date.now(), C = CARDI, fr = (t) => t && n - t < CARD_FRESH;
  const lv = fr(C.tI) && C.sI === true || fr(C.tD) && C.sD === true;
  let off = !lv && fr(C.tI) && C.sI === false && fr(C.tD) && C.sD === false;
  if (off && chatActive()) off = false;
  C.live = lv;
  C.show = lv || off;
  return C.show;
}
window.__cardEval = cardEval;
function cardLoad(force) {
  const now = performance.now();
  if (CARDI.t && now - CARDI.t < (force ? 8e3 : 4e4)) return;
  CARDI.t = now;
  if (!CARDI.name) CARDI.name = CH;
  const to = () => {
    try {
      return AbortSignal.timeout(9e3);
    } catch {
      return void 0;
    }
  };
  const fa = fetch("https://api.ivr.fi/v2/twitch/user?login=" + encodeURIComponent(CH), { cache: "no-store", signal: to() }).then((r) => r.ok ? r.json() : null).catch(() => null).then((j) => {
    const u = Array.isArray(j) ? j[0] : j;
    if (!u || typeof u !== "object") {
      CARDI.sI = null;
      return null;
    }
    CARDI.sI = !!u.stream;
    CARDI.tI = Date.now();
    CARDI.name = u.displayName || u.login || CH;
    chat.dirty = true;
    if (u.logo && /^https:\/\/static-cdn\.jtvnw\.net\//.test(u.logo) && qs.get("noavatar") !== "1" && u.logo !== (CARDI.src || "")) {
      CARDI.src = u.logo;
      const im = new Image();
      im.crossOrigin = "anonymous";
      im.onload = () => {
        CARDI.logo = im;
        CARDI.ok = true;
        chat.dirty = true;
      };
      im.onerror = () => {
        CARDI.ok = false;
      };
      im.src = u.logo;
    }
    return CARDI.sI;
  });
  fa.then((si) => {
    if (si === true) {
      CARDI.sD = null;
      cardEval();
      chat.dirty = true;
      return;
    }
    return fetch("https://decapi.me/twitch/uptime/" + encodeURIComponent(CH), { cache: "no-store", signal: to() }).then((r) => r.ok ? r.text() : "").catch(() => "").then((tx) => {
      tx = String(tx || "").trim().slice(0, 200);
      if (/\bis offline\b/i.test(tx)) {
        CARDI.sD = false;
        CARDI.tD = Date.now();
      } else if (/^\d+\s+(second|minute|hour|day|week|month|year)/i.test(tx)) {
        CARDI.sD = true;
        CARDI.tD = Date.now();
      } else CARDI.sD = null;
      cardEval();
      chat.dirty = true;
    });
  }).catch(() => {
  });
}
let CARDK = 0, CARDK_T = 0;
setInterval(() => cardLoad(true), 45e3);
setTimeout(() => cardLoad(true), 600);
document.addEventListener("visibilitychange", () => {
  if (!document.hidden) cardLoad(true);
});
function cardDraw(ck) {
  cardEval();
  const t = performance.now(), cx = CW / 2, cy = 268, R = 150;
  go.save();
  go.globalAlpha = ck;
  const glow = go.createRadialGradient(cx, cy, R * 0.8, cx, cy, R * 2);
  glow.addColorStop(0, CARDI.live ? "rgba(255,80,90,.22)" : "rgba(160,190,255,.18)");
  glow.addColorStop(1, "rgba(0,0,0,0)");
  go.fillStyle = glow;
  go.fillRect(0, 0, CW, CHH);
  go.save();
  go.beginPath();
  go.arc(cx, cy, R, 0, 7);
  go.closePath();
  go.clip();
  if (CARDI.ok && CARDI.logo && qs.get("noavatar") !== "1") {
    go.drawImage(CARDI.logo, cx - R, cy - R, R * 2, R * 2);
  } else {
    const fg = go.createLinearGradient(cx - R, cy - R, cx + R, cy + R);
    fg.addColorStop(0, "#ffd08a");
    fg.addColorStop(1, "#ff9a2e");
    go.fillStyle = fg;
    go.fillRect(cx - R, cy - R, R * 2, R * 2);
    go.fillStyle = "#2a1604";
    go.font = "700 180px Fixel, system-ui, sans-serif";
    go.textAlign = "center";
    go.textBaseline = "middle";
    go.fillText(((CARDI.name || CH)[0] || "?").toUpperCase(), cx, cy + 10);
  }
  go.restore();
  go.lineWidth = 7;
  go.strokeStyle = CARDI.live ? "rgba(255,90,100,.92)" : "rgba(255,255,255,.38)";
  go.beginPath();
  go.arc(cx, cy, R + 9, 0, 7);
  go.stroke();
  go.textAlign = "center";
  go.textBaseline = "alphabetic";
  go.fillStyle = "rgba(255,255,255,.97)";
  let nf = 76;
  go.font = "700 " + nf + "px Fixel, system-ui, sans-serif";
  while (nf > 40 && go.measureText(CARDI.name || CH).width > CW - 220) {
    nf -= 4;
    go.font = "700 " + nf + "px Fixel, system-ui, sans-serif";
  }
  go.shadowColor = "rgba(0,0,0,.6)";
  go.shadowBlur = 8;
  go.fillText(CARDI.name || CH, cx, cy + R + 96);
  go.shadowBlur = 0;
  const ga0 = go.globalAlpha;
  if (!CARDI.show) go.globalAlpha = 0;
  const lab = CARDI.live ? "наживо" : "офлайн", pu = CARDI.live ? 0.55 + 0.45 * Math.sin(t / 550) : 1;
  go.font = "600 34px Fixel, system-ui, sans-serif";
  const pw = go.measureText(lab).width + 92, ph = 60, py = cy + R + 124;
  go.fillStyle = CARDI.live ? "rgba(225,35,50,.9)" : "rgba(120,126,140,.6)";
  go.beginPath();
  go.roundRect(cx - pw / 2, py, pw, ph, 30);
  go.fill();
  if (CARDI.live) {
    go.shadowColor = "rgba(255,60,70," + pu + ")";
    go.shadowBlur = 16 * pu;
  }
  go.fillStyle = CARDI.live ? "rgba(255,255,255," + (0.45 + 0.55 * pu) + ")" : "rgba(205,210,222,.85)";
  go.beginPath();
  go.arc(cx - pw / 2 + 30, py + ph / 2, 9, 0, 7);
  go.fill();
  go.shadowBlur = 0;
  go.fillStyle = CARDI.live ? "#fff" : "rgba(235,238,245,.95)";
  go.textAlign = "left";
  go.fillText(lab, cx - pw / 2 + 52, py + 42);
  go.globalAlpha = ga0;
  go.restore();
}
let BG = { m: "", hex: "" };
window.__setBg = (m, hex) => {
  BG = { m: m || "", hex: hex || "" };
  chat.dirty = true;
};
window.__chatDirty = () => {
  chat.dirty = true;
};
function layout1(m) {
  const lines = [[]];
  let x = PADX, first = true;
  const push = (it, w) => {
    if (x + w > MAXX && lines[lines.length - 1].length) {
      lines.push([]);
      x = PADX;
      if (it.sp) return;
    }
    it.x = x;
    it.w = w;
    lines[lines.length - 1].push(it);
    x += w;
  };
  for (const u of m.badges) push({ bd: u }, Math.round(32 * CS));
  if (!m.badges.length && m.mod) push({ badge: 1 }, Math.round(36 * CS));
  if (!m.agg) push({ nick: m.name + ":", c: m.color }, tw(m.name + ":", FB) + 12);
  for (const t of m.toks) {
    if (t.e) push({ e: t.e, n: t.n }, Math.round(48 * CS));
    else if (/^\s+$/.test(t.t)) push({ sp: 1 }, tw(" ", FT));
    else {
      let s = t.t;
      while (s.length) {
        let n = s.length;
        while (n > 1 && x + tw(s.slice(0, n), FT) > MAXX && tw(s, FT) > MAXX - PADX) n--;
        if (n === s.length || n === 1) {
          push({ s: s.slice(0, n), act: m.act, c: m.color }, tw(s.slice(0, n), FT));
          s = s.slice(n);
        } else {
          push({ s: s.slice(0, n), act: m.act, c: m.color }, tw(s.slice(0, n), FT));
          s = s.slice(n);
        }
      }
    }
  }
  {
    const L1 = lines[lines.length - 1], P = lines[lines.length - 2];
    if (P && L1.length === 1 && L1[0].s && L1[0].s.length <= 3) {
      let k = P.length - 1;
      const w = P[k];
      if (w && w.s && k >= 2 && P[k - 1].sp) {
        P.splice(k - 1, 2);
        const sw = tw(" ", FT);
        let xx = PADX;
        w.x = xx;
        xx += w.w;
        const spc = { sp: 1, x: xx, w: sw };
        xx += sw;
        L1[0].x = xx;
        lines[lines.length - 1] = [w, spc, L1[0]];
      }
    }
  }
  m.lines = lines;
}
function drawSword(x, y) {
  g.save();
  g.translate(x, y);
  g.scale(1.18, 1.18);
  g.fillStyle = "#00ad03";
  g.beginPath();
  g.roundRect(0, -22, 26, 26, 5);
  g.fill();
  g.strokeStyle = "#fff";
  g.lineCap = "round";
  g.lineWidth = 2.6;
  g.beginPath();
  g.moveTo(6, -4);
  g.lineTo(19, -17);
  g.stroke();
  g.lineWidth = 2.4;
  g.beginPath();
  g.moveTo(5, -13);
  g.lineTo(13, -5);
  g.stroke();
  g.beginPath();
  g.moveTo(5.5, -3.5);
  g.lineTo(8, -6);
  g.stroke();
  g.restore();
}
function drawOffline(t) {
  g.clearRect(0, 0, CW, CHH);
}
function drawChatRaw(now) {
  ANIM.vis = false;
  ANI.pass++;
  chat.rv++;
  const off = !chat.last || now - chat.last > OFFLINE_MS;
  if (off && CARDK > 0.995) {
    drawOffline(now);
    return;
  }
  if (!chat.msgs.length) {
    drawOffline(now);
    return;
  }
  g.clearRect(0, 0, CW, CHH);
  if (false) {
    g.save();
    g.textBaseline = "alphabetic";
    g.font = "600 30px Fixel, system-ui, sans-serif";
    g.fillStyle = "rgba(255,255,255,.82)";
    g.fillText(CH, PADX, 66);
    const tw_ = g.measureText(CH).width, pu = 0.65 + 0.35 * Math.sin(now / 700);
    g.fillStyle = `rgba(255,70,80,${pu})`;
    g.shadowColor = "rgba(255,60,70,.9)";
    g.shadowBlur = 8;
    g.beginPath();
    g.arc(PADX + tw_ + 22, 56, 6, 0, 7);
    g.fill();
    g.shadowBlur = 0;
    g.font = "400 21px Fixel, system-ui, sans-serif";
    g.fillStyle = "rgba(255,255,255,.5)";
    g.fillText("наживо", PADX + tw_ + 36, 63);
    g.restore();
  }
  const extraL = Math.ceil(chat.scroll / LH), rows = [];
  for (let i = chat.msgs.length - 1; i >= 0 && rows.length < chatML() + 2 + extraL; i--) {
    const m = chat.msgs[i];
    for (let j = m.lines.length - 1; j >= 0; j--) rows.unshift({ m, j, ln: m.lines[j] });
  }
  const slice = rows.slice(-(chatML() + 1 + extraL));
  const base = SCRV === "n" ? 610 : CHH - 64;
  g.textBaseline = "alphabetic";
  g.shadowColor = "rgba(0,0,0,.85)";
  g.shadowBlur = 5;
  g.shadowOffsetY = 2;
  slice.forEach((r, i) => {
    const born = Math.min(1, (now - r.m.born) / 520), y = base - (slice.length - 1 - i) * LH + chat.scroll + Math.pow(1 - born, 2) * 22;
    const top = (SCRV === "n" ? 610 : CHH - 64) - chatML() * LH, a = Math.max(0, Math.min(1, (y - top) / (LH * 3)));
    if (a <= 0.01 || y > CHH + LH) return;
    g.globalAlpha = Math.pow(a, 1.2) * (r.j === 0 || true ? born : 1);
    if (SCRV === "n" && r.ln.length) {
      const l0 = r.ln[0], l1 = r.ln[r.ln.length - 1], bx = l0.x - 16, bw = l1.x + (l1.w || 40) - l0.x + 32;
      g.save();
      g.shadowBlur = 0;
      g.shadowOffsetY = 0;
      const gl = g.createLinearGradient(bx, 0, bx + bw, 0);
      gl.addColorStop(0, "rgba(170,190,235,.20)");
      gl.addColorStop(1, "rgba(170,190,235,.13)");
      g.fillStyle = gl;
      g.beginPath();
      g.roundRect(bx, y - 45 * CS, bw, 60 * CS, 18);
      g.fill();
      g.restore();
    }
    for (const it of r.ln) {
      if (it.badge) {
        drawSword(it.x, y);
      } else if (it.bd) {
        const o = badgeImg(it.bd);
        if (o.ok) {
          g.shadowBlur = 0;
          g.drawImage(o.im, it.x, y - 27 * CS, 28 * CS, 28 * CS);
          g.shadowBlur = 5;
        }
      } else if (it.nick) {
        g.font = FB;
        g.fillStyle = it.c;
        g.fillText(it.nick, it.x, y);
      } else if (it.s) {
        g.font = FT;
        g.fillStyle = it.act ? it.c : SCRV === "n" ? "rgba(255,255,255,.9)" : "#f4ece0";
        g.fillText(it.s, it.x, y);
      } else if (it.e) {
        const o = emoteImg(it.e);
        if (o.ok) {
          g.shadowBlur = 0;
          g.drawImage(emoteFrame(o, now), it.x, y - 38 * CS, 46 * CS, 46 * CS);
          g.shadowBlur = 5;
        } else {
          g.fillStyle = "rgba(255,255,255,.12)";
          g.beginPath();
          g.roundRect(it.x, y - 34, 44, 42, 6);
          g.fill();
        }
      }
    }
  });
  g.globalAlpha = 1;
  g.shadowColor = "transparent";
  g.shadowBlur = 0;
  g.shadowOffsetY = 0;
  const tx = SCRV === "n" ? nyrText() : "";
  if (tx) {
    g.save();
    g.font = "500 24px Fixel, system-ui, sans-serif";
    const pw = g.measureText(tx).width + 40, px = CW - PADX - pw, py = 22;
    const pg = g.createLinearGradient(px, py, px + pw, py + 48);
    pg.addColorStop(0, "rgba(255,255,255,.16)");
    pg.addColorStop(1, "rgba(255,255,255,.07)");
    g.fillStyle = pg;
    g.beginPath();
    g.roundRect(px, py, pw, 48, 24);
    g.fill();
    g.strokeStyle = "rgba(255,255,255,.22)";
    g.lineWidth = 1.5;
    g.stroke();
    g.fillStyle = "rgba(255,255,255,.86)";
    g.textBaseline = "alphabetic";
    g.fillText(tx, px + 20, py + 32);
    g.restore();
  }
}
const GLOWL = { sig: ["", "", ""], c: [null, null, null], f: ["blur(16px)", SCRV === "n" ? "blur(3px)" : "blur(5px)", "blur(0.7px)"] };
function glowL(i) {
  const sig = (qs.has("noglowcache") ? Math.random() + "|" : "") + chat.total + "|" + (chat.scroll | 0) + "|" + chat.msgs.length + "|" + chat.mode + "|" + nyrText() + "|" + chat.rv;
  if (GLOWL.sig[i] !== sig || !GLOWL.c[i]) {
    GLOWL.sig[i] = sig;
    if (!GLOWL.c[i]) {
      GLOWL.c[i] = document.createElement("canvas");
      GLOWL.c[i].width = CW;
      GLOWL.c[i].height = CHH;
    }
    const x = GLOWL.c[i].getContext("2d");
    x.clearRect(0, 0, CW, CHH);
    x.filter = GLOWL.f[i];
    x.drawImage(cv, 0, 0);
    x.filter = "none";
  }
  return GLOWL.c[i];
}
function compose() {
  go.globalCompositeOperation = "source-over";
  go.filter = "none";
  go.globalAlpha = 1;
  const offM = false;
  const rg = go.createRadialGradient(CW / 2, CHH * 0.46, 30, CW / 2, CHH / 2, CW * 0.62);
  if (offM) {
    rg.addColorStop(0, "#2b1d13");
    rg.addColorStop(0.55, "#1b130e");
    rg.addColorStop(1, "#0f0b08");
  } else if (SCRV === "n") {
    rg.addColorStop(0, "#102146");
    rg.addColorStop(0.4, "#0a1530");
    rg.addColorStop(0.75, "#04070f");
    rg.addColorStop(1, "#010103");
  } else if (SCRV === "b") {
    rg.addColorStop(0, "#272d36");
    rg.addColorStop(0.6, "#191d24");
    rg.addColorStop(1, "#0f1116");
  } else {
    rg.addColorStop(0, "#1a1f27");
    rg.addColorStop(0.6, "#12151b");
    rg.addColorStop(1, "#090b0f");
  }
  go.fillStyle = rg;
  go.fillRect(0, 0, CW, CHH);
  if (BG.m && !offM) {
    if (BG.m === "clear") {
      go.fillStyle = "#000";
      go.fillRect(0, 0, CW, CHH);
    } else {
      const bgr = go.createRadialGradient(CW / 2, CHH * 0.46, 30, CW / 2, CHH / 2, CW * 0.62);
      const st = BG.m === "dark" ? ["#1b1b22", "#0d0d11", "#050507"] : BG.m === "glass" ? ["#34506f", "#233a58", "#111d30"] : BG.m === "hex" ? [BG.hex, BG.hex, BG.hex] : null;
      if (st) {
        bgr.addColorStop(0, st[0]);
        bgr.addColorStop(0.6, st[1]);
        bgr.addColorStop(1, st[2]);
        go.fillStyle = bgr;
        go.fillRect(0, 0, CW, CHH);
        if (BG.m === "hex") {
          go.fillStyle = "rgba(0,0,0,.32)";
          go.fillRect(0, 0, CW, CHH);
          const hl = go.createRadialGradient(CW / 2, CHH * 0.46, 10, CW / 2, CHH * 0.46, CW * 0.5);
          hl.addColorStop(0, "rgba(255,255,255,.14)");
          hl.addColorStop(1, "rgba(255,255,255,0)");
          go.fillStyle = hl;
          go.fillRect(0, 0, CW, CHH);
        }
      }
    }
  }
  if (offM) {
    const bl = go.createLinearGradient(0, CHH, 0, CHH * 0.35);
    bl.addColorStop(0, "rgba(233,162,59,.16)");
    bl.addColorStop(1, "rgba(233,162,59,0)");
    go.fillStyle = bl;
    go.fillRect(0, CHH * 0.35, CW, CHH * 0.65);
    go.strokeStyle = "rgba(233,162,59,.42)";
    go.lineWidth = 3;
    go.strokeRect(CW * 0.035, CHH * 0.06, CW * 0.93, CHH * 0.88);
    go.strokeStyle = "rgba(233,162,59,.16)";
    go.lineWidth = 2;
    go.strokeRect(CW * 0.047, CHH * 0.08, CW * 0.906, CHH * 0.84);
    go.fillStyle = "rgba(233,162,59,.55)";
    go.fillRect(CW / 2 - 46, CHH / 2 + 78, 92, 3);
  }
  if (SCRV === "n" && !offM && !BG.m) {
    const wg = go.createRadialGradient(CW * 0.5, -40, 10, CW * 0.5, -40, CW * 0.55);
    wg.addColorStop(0, "rgba(255,170,95,.13)");
    wg.addColorStop(1, "rgba(255,170,95,0)");
    go.fillStyle = wg;
    go.fillRect(0, 0, CW, CHH);
    const tn = performance.now() / 1e3;
    go.save();
    if (SNG.probe) {
      go.globalCompositeOperation = "lighter";
      go.fillStyle = "rgb(64,64,64)";
      go.fillRect(0, 0, CW, CHH);
      go.globalCompositeOperation = "source-over";
    }
    if (!SNG.hide) for (let i = 0; i < 30; i++) {
      const sp = 6 + i * 7 % 9, x = (i * 211 % 1280 + Math.sin(tn * 0.2 + i) * 22 + 1280) % 1280, y = (i * 137 % 760 + tn * sp) % 780 - 30, rr = 2.5 + i % 5 * 1.5;
      const sg = go.createRadialGradient(x, y, 0, x, y, rr * 2.2);
      sg.addColorStop(0, `rgba(210,225,255,${0.1 + i % 4 * 0.035})`);
      sg.addColorStop(1, "rgba(210,225,255,0)");
      go.fillStyle = sg;
      go.beginPath();
      go.arc(x, y, rr * 2.2, 0, 7);
      go.fill();
    }
    go.restore();
  }
  const ck = 1 - Math.min(1, Math.max(OUT.k, GIFT ? Math.min(0.6, GIFT.cover) : 0));
  {
    const tgt = CARDM || chat.mode === "off" ? 1 : 0;
    if (Math.abs(CARDK - tgt) > 4e-3) {
      const nw2 = performance.now(), dtc = Math.min(0.1, (nw2 - (CARDK_T || nw2)) / 1e3);
      CARDK += (tgt - CARDK) * (1 - Math.exp(-dtc * 4));
      chat.dirty = true;
    } else CARDK = tgt;
    CARDK_T = performance.now();
  }
  if (ck > 0.01 && CARDK > 4e-3) cardDraw(ck * CARDK);
  if (ck > 0.01 && CARDK < 0.996) {
    const ck0 = ck;
    const ckc = ck0 * (1 - CARDK);
    go.save();
    if (CHATBIG) {
      go.translate(0, CHH);
      go.scale(1.25, 1.25);
      go.translate(0, -CHH);
    }
    go.globalCompositeOperation = "lighter";
    go.globalAlpha = (SCRV === "n" ? 0.08 : SCRV === "b" ? 0.26 : 0.2) * ckc;
    if (!AQD.off) {
      go.filter = "none";
      go.drawImage(glowL(0), 0, 0);
    }
    go.globalAlpha = (SCRV === "n" ? 0.5 : 0.34) * ckc;
    go.filter = "none";
    go.drawImage(glowL(1), 0, 0);
    go.globalCompositeOperation = "source-over";
    go.globalAlpha = ckc;
    go.filter = "none";
    go.drawImage(glowL(2), 0, 0);
    go.globalAlpha = 1;
    go.restore();
  }
  const vg = go.createRadialGradient(CW / 2, CHH / 2, CHH * 0.32, CW / 2, CHH / 2, CW * 0.62);
  vg.addColorStop(0, "rgba(0,0,0,0)");
  vg.addColorStop(1, "rgba(0,0,0,.18)");
  go.fillStyle = vg;
  go.fillRect(0, 0, CW, CHH);
  go.save();
  go.globalCompositeOperation = "lighter";
  go.fillStyle = offM ? "rgba(236,226,210,.15)" : SCRV === "n" ? "rgba(0,0,0,0)" : SCRV === "b" ? "rgba(200,208,222,.05)" : "rgba(200,208,222,.025)";
  go.fillRect(0, 0, CW, CHH);
  const hs = go.createRadialGradient(CW * 0.5, CHH * 0.46, 10, CW * 0.5, CHH * 0.46, CW * 0.52);
  hs.addColorStop(0, offM ? "rgba(255,240,220,.17)" : SCRV === "n" ? "rgba(120,150,230,.04)" : "rgba(214,226,255,.07)");
  hs.addColorStop(1, "rgba(214,226,255,0)");
  go.fillStyle = hs;
  go.fillRect(0, 0, CW, CHH);
  go.restore();
  go.save();
  go.globalCompositeOperation = "multiply";
  const vg2 = go.createRadialGradient(CW / 2, CHH / 2, CHH * 0.35, CW / 2, CHH / 2, CW * 0.66);
  vg2.addColorStop(0, "rgba(255,255,255,1)");
  vg2.addColorStop(0.55, "rgba(236,238,242,1)");
  vg2.addColorStop(1, offM ? "rgba(206,200,194,1)" : SCRV === "n" ? "rgba(60,64,78,1)" : "rgba(120,126,138,1)");
  go.fillStyle = vg2;
  go.fillRect(0, 0, CW, CHH);
  if (!compose.weave) {
    const wc = document.createElement("canvas");
    wc.width = wc.height = 96;
    const wx = wc.getContext("2d"), id = wx.createImageData(96, 96);
    for (let i = 0; i < 96 * 96; i++) {
      const x = i % 96, y = i / 96 | 0, v = 238 + (x % 3 === 0 ? -7 : 0) + (y % 3 === 0 ? -7 : 0) + (Math.random() * 8 | 0);
      id.data[i * 4] = v;
      id.data[i * 4 + 1] = v;
      id.data[i * 4 + 2] = v - 2;
      id.data[i * 4 + 3] = 255;
    }
    wx.putImageData(id, 0, 0);
    compose.weave = go.createPattern(wc, "repeat");
  }
  if (offM) {
    go.fillStyle = compose.weave;
    go.fillRect(0, 0, CW, CHH);
  } else {
    if (!compose.weaveL) {
      const wc = document.createElement("canvas");
      wc.width = wc.height = 96;
      const wx = wc.getContext("2d"), id = wx.createImageData(96, 96);
      for (let i = 0; i < 96 * 96; i++) {
        const x = i % 96, y = i / 96 | 0, v = (x % 3 === 0 ? 9 : 0) + (y % 3 === 0 ? 9 : 0) + (Math.random() * 9 | 0);
        id.data[i * 4] = 255;
        id.data[i * 4 + 1] = 255;
        id.data[i * 4 + 2] = 255;
        id.data[i * 4 + 3] = v;
      }
      wx.putImageData(id, 0, 0);
      compose.weaveL = go.createPattern(wc, "repeat");
    }
    go.globalCompositeOperation = "lighter";
    go.globalAlpha = SCRV === "n" ? 0.45 : 1;
    go.fillStyle = compose.weaveL;
    go.fillRect(0, 0, CW, CHH);
  }
  go.restore();
  {
    const pv = window.__projVid && window.__projVid();
    if (pv && pv.videoWidth) {
      const s = Math.max(CW / pv.videoWidth, CHH / pv.videoHeight), w = pv.videoWidth * s, h = pv.videoHeight * s;
      go.save();
      go.globalCompositeOperation = "source-over";
      go.globalAlpha = 1;
      try {
        go.drawImage(pv, (CW - w) / 2, (CHH - h) / 2, w, h);
      } catch (e) {
      }
      go.restore();
    }
  }
  outroDraw(performance.now());
  if (GIFT) GIFT.draw(go, CW, CHH, performance.now());
  {
    const kn = window.__krCanvas;
    if (kn && kn.until > performance.now()) {
      const L = kn.lines, lh = 50, pw = 1140, ph = 60 + L.length * lh, px = (CW - pw) / 2, py = 70;
      go.save();
      go.globalCompositeOperation = "source-over";
      go.globalAlpha = 1;
      go.filter = "none";
      go.fillStyle = "rgba(14,10,8,.82)";
      go.beginPath();
      go.roundRect(px, py, pw, ph, 28);
      go.fill();
      go.strokeStyle = "rgba(255,255,255,.28)";
      go.lineWidth = 2;
      go.stroke();
      go.textBaseline = "alphabetic";
      L.forEach((t, i) => {
        go.font = (i ? "500 35px" : "700 42px") + " Fixel, system-ui, sans-serif";
        go.fillStyle = i ? "rgba(255,255,255,.92)" : "#ffbf6b";
        go.fillText(t, px + 36, py + 58 + i * lh);
      });
      go.restore();
    }
  }
  go.globalCompositeOperation = "source-over";
  go.strokeStyle = "#0b0b0d";
  go.lineWidth = 14;
  go.strokeRect(0, 0, CW, CHH);
  go.globalCompositeOperation = "destination-out";
  const fe = CW * 3e-3;
  const ed = (x0, y0, x1, y1, rx, ry, rw, rh) => {
    const lg = go.createLinearGradient(x0, y0, x1, y1);
    lg.addColorStop(0, "rgba(0,0,0,1)");
    lg.addColorStop(1, "rgba(0,0,0,0)");
    go.fillStyle = lg;
    go.fillRect(rx, ry, rw, rh);
  };
  ed(0, 0, fe, 0, 0, 0, fe, CHH);
  ed(CW, 0, CW - fe, 0, CW - fe, 0, fe, CHH);
  ed(0, 0, 0, fe, 0, 0, CW, fe);
  ed(0, CHH, 0, CHH - fe, 0, CHH - fe, CW, fe);
  go.globalCompositeOperation = "source-over";
}
function drawChat(now) {
  drawChatRaw(now);
  compose();
}
const GB = { broadcaster: "5527c58c-fb7d-422d-b71b-f309dcb85cc1", lead_moderator: "0822047b-65e0-46f2-94a9-d1091d685d33", moderator: "3267646d-33f0-4b17-b3df-f923a41db1d0", vip: "b817aba4-fad8-49e2-b88a-7cc744dfa6ec", partner: "d12a2e27-16f6-41d0-ab77-b780518f00a3", staff: "d97c37bd-a6f5-4c38-8f57-4e4bef88af34", founder: "511b78a9-ab37-472f-9569-457753bbe7d3", subscriber: "5d9f2208-5dd8-11e7-8513-2ff4adfae661", premium: "bbbe0db0-a598-423e-86d0-f9fb98ca1933", turbo: "bd444ec6-8f34-4bf9-91f4-af1e3428d80f" };
const BORD = ["broadcaster", "lead_moderator", "moderator", "vip", "partner", "staff", "founder", "subscriber", "premium", "turbo"];
const chBadges = {};
const gBadges = {};
function badgeUrls(str) {
  const have = {};
  for (const part of String(str || "").split(",")) {
    const [k, v] = part.split("/");
    if (k && /^[a-z0-9_-]{1,40}$/.test(k)) have[k] = v;
  }
  const out = [];
  const order = BORD.concat(Object.keys(have).filter((k) => !BORD.includes(k)));
  for (const k of order) {
    if (!(k in have)) continue;
    const n = parseInt(have[k], 10) || 0;
    let u = null;
    for (const src of [chBadges[k], gBadges[k]]) {
      if (u || !src) continue;
      let best = null;
      for (const e of src) if (e.n <= n && (!best || e.n > best.n)) best = e;
      if (best) u = best.url;
    }
    if (!u && GB[k]) u = "https://static-cdn.jtvnw.net/badges/v1/" + GB[k] + "/2";
    if (!u) continue;
    out.push(u);
    if (out.length >= 3) break;
  }
  return out;
}
function badgeImg(url) {
  let o = imgs.get("b" + url);
  if (o) return o;
  const im = new Image();
  o = { im, ok: false };
  imgs.set("b" + url, o);
  im.crossOrigin = "anonymous";
  im.onload = () => {
    o.ok = true;
    chat.dirty = true;
  };
  im.src = url;
  return o;
}
async function loadGlobalBadges() {
  try {
    const r = await fetch("https://api.ivr.fi/v2/twitch/badges/global");
    if (!r.ok) return;
    const j = await r.json();
    if (!Array.isArray(j)) return;
    for (const b of j) {
      if (!/^[a-z0-9_-]{1,40}$/.test(b.set_id || "")) continue;
      const arr = [];
      for (const v of b.versions || []) {
        const n = parseInt(v.id, 10), u = v.image_url_2x;
        if (Number.isFinite(n) && /^https:\/\/static-cdn\.jtvnw\.net\/badges\/v1\/[0-9a-f-]{36}\/2$/.test(u || "")) arr.push({ n, url: u });
      }
      if (arr.length) gBadges[b.set_id] = arr;
    }
    chat.dirty = true;
  } catch {
  }
}
async function loadChBadges() {
  try {
    const r = await fetch("https://api.ivr.fi/v2/twitch/badges/channel?login=" + CH);
    if (!r.ok) return;
    const j = await r.json();
    if (!Array.isArray(j)) return;
    for (const b of j) {
      if (!/^[a-z0-9_-]{1,40}$/.test(b.set_id || "")) continue;
      const arr = [];
      for (const v of b.versions || []) {
        const n = parseInt(v.id, 10), u = v.image_url_2x;
        if (Number.isFinite(n) && /^https:\/\/static-cdn\.jtvnw\.net\/badges\/v1\/[0-9a-f-]{36}\/2$/.test(u || "")) arr.push({ n, url: u });
      }
      if (arr.length) chBadges[b.set_id] = arr;
    }
  } catch {
  }
}
window.__addMsg = (l, t, tg) => addMsg(l, t, tg || {});
window.__chatOpen = () => !!chat.open;
window.__chatCv = () => outc.toDataURL("image/png");
function connectChat() {
  clearTimeout(connectChat.t);
  let ws;
  try {
    ws = new WebSocket("wss://irc-ws.chat.twitch.tv:443");
  } catch {
    connectChat.t = setTimeout(connectChat, 5e3);
    return;
  }
  chat.ws = ws;
  let at = Date.now();
  const wd = setInterval(() => {
    if (Date.now() - at > 42e4) {
      at = Date.now();
      try {
        ws.close();
      } catch {
      }
    }
  }, 3e4);
  ws.onopen = () => {
    ws.send("CAP REQ :twitch.tv/tags twitch.tv/commands");
    ws.send("PASS SCHMOOPIIE");
    ws.send("NICK justinfan" + String(Math.floor(1e4 + Math.random() * 89999)));
    ws.send("JOIN #" + CH);
    chat.open = true;
    chat.retry = 0;
  };
  ws.onmessage = (e) => {
    at = Date.now();
    window.__ircT0 = performance.now();
    const bg = document.hidden && !OBS && qs.get("efir") !== "1";
    for (const ln of String(e.data).split("\r\n")) if (ln) {
      if (bg && !ln.startsWith("PING")) {
        const B = chat.buf || (chat.buf = []);
        B.push(ln);
        if (B.length > 300) B.shift();
      } else onLine(ln);
    }
  };
  const bad = () => {
    clearInterval(wd);
    if (chat.ws !== ws) return;
    chat.open = false;
    chat.retry++;
    connectChat.t = setTimeout(connectChat, Math.min(3e4, 1500 * chat.retry));
  };
  ws.onclose = bad;
  ws.onerror = () => {
    try {
      ws.close();
    } catch {
    }
  };
}
let screenTex = null, screenMesh = null, scr = null, OFF_SHELL = false;
async function addScreen() {
  try {
    const S = await (await fetch("screen.json")).json();
    if (S.outro && typeof S.outro.src === "string" && /^[\w./-]{1,80}\.(mp4|webm)$/.test(S.outro.src) && !S.outro.src.includes("..")) {
      const v = document.createElement("video");
      v.muted = true;
      v.volume = 0;
      v.playsInline = true;
      v.preload = "auto";
      v.src = S.outro.src;
      v.addEventListener("ended", () => {
        v.pause();
      });
      OUT.video = v;
    }
    const P = S.corners_web.map((a) => new THREE.Vector3(...a));
    const c = P.reduce((s, p) => s.add(p), new THREE.Vector3()).multiplyScalar(0.25);
    const n = new THREE.Vector3().crossVectors(P[1].clone().sub(P[0]), P[3].clone().sub(P[0])).normalize();
    const cc = new THREE.Vector3();
    meta.cams.forEach((m) => cc.add(new THREE.Vector3(...m.p)));
    cc.multiplyScalar(1 / meta.cams.length);
    if (n.dot(cc.clone().sub(c)) < 0) n.negate();
    const OFF = 0.1;
    const fit = S.fit || {}, cl = (v, a, b, d) => Number.isFinite(+v) && v !== void 0 ? Math.max(a, Math.min(b, +v)) : d;
    const U = P[1].clone().sub(P[0]).add(P[2].clone().sub(P[3])).multiplyScalar(0.5), V = P[3].clone().sub(P[0]).add(P[2].clone().sub(P[1])).multiplyScalar(0.5);
    const sx = cl(fit.sx, 0.8, 1.3, 0.985), sy = cl(fit.sy, 0.8, 1.3, 0.985), du = cl(fit.du, -0.2, 0.2, 0), dv = cl(fit.dv, -0.2, 0.2, 0);
    const Q = P.map((p, i) => c.clone().addScaledVector(U, (i === 1 || i === 2 ? 0.5 : -0.5) * sx + du).addScaledVector(V, (i >= 2 ? 0.5 : -0.5) * sy + dv).addScaledVector(n, OFF));
    if (SHELL_ON) {
      try {
        const pv = (await (await fetch(SHELL_DIR + "/planes.json")).json()).planes.wall_v1, O1 = new THREE.Vector3(...pv.origin), E1p = new THREE.Vector3(...pv.e1).normalize(), UPp = new THREE.Vector3(0, 1, 0);
        const Np = new THREE.Vector3().crossVectors(E1p, UPp).normalize();
        if (Np.dot(cc.clone().sub(O1)) < 0) Np.negate();
        const Rr = E1p.clone();
        if (Rr.dot(U) < 0) Rr.negate();
        const TW = pv.w || 1143, TH = pv.h || 765, uA = 335 / TW, uB = 1117 / TW, vA = 1 - 577 / TH, vB = 1 - 67 / TH;
        const W_ = (uB - uA) * pv.L1, H_ = (vB - vA) * pv.L2;
        c.copy(O1).addScaledVector(E1p, (uA + uB) / 2 * pv.L1).addScaledVector(UPp, (vA + vB) / 2 * pv.L2).addScaledVector(Np, 0.09);
        n.copy(Np);
        const sg = [[-1, 1], [1, 1], [1, -1], [-1, -1]];
        sg.forEach(([a_, b_], i) => Q[i].copy(c).addScaledVector(Rr, a_ * W_ / 2).addScaledVector(UPp, b_ * H_ / 2));
        OFF_SHELL = true;
      } catch (e) {
        console.warn("scr->v1", e);
      }
    }
    let SCRC = false;
    if (Array.isArray(meta.screen_corners) && meta.screen_corners.length === 4) {
      const K = meta.screen_corners.map((a) => new THREE.Vector3(...a)), kc = K.reduce((s_, p) => s_.add(p), new THREE.Vector3()).multiplyScalar(0.25);
      const kn = new THREE.Vector3().crossVectors(K[1].clone().sub(K[0]), K[3].clone().sub(K[0])).normalize();
      if (kn.dot(cc.clone().sub(kc)) < 0) kn.negate();
      const gx = +meta.screen_grow || 1.012;
      K.forEach((p, i) => Q[i].copy(kc).addScaledVector(p.clone().sub(kc), gx).addScaledVector(kn, SCRBEHIND ? 0.015 : 0.04));
      c.copy(kc);
      n.copy(kn);
      SCRC = true;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(Q.flatMap((p) => [p.x, p.y, p.z]), 3));
    geo.setAttribute("uv", new THREE.Float32BufferAttribute([0, 1, 1, 1, 1, 0, 0, 0], 2));
    geo.setIndex([0, 2, 1, 0, 3, 2]);
    screenTex = new THREE.CanvasTexture(outc);
    screenTex.colorSpace = THREE.SRGBColorSpace;
    screenTex.anisotropy = 8;
    screenMesh = new THREE.Mesh(geo, sngMat(new THREE.MeshBasicMaterial({ map: screenTex, side: THREE.DoubleSide, toneMapped: false, depthTest: true, depthWrite: SCRBEHIND, transparent: true, opacity: 1, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8 })));
    screenMesh.renderOrder = SCRBEHIND ? -5 : 999;
    scene.add(screenMesh);
    if (SCRBEHIND) {
      const c0 = Q.reduce((s_, p) => s_.add(p), new THREE.Vector3()).multiplyScalar(0.25), Uv = Q[1].clone().sub(Q[0]).add(Q[2].clone().sub(Q[3])).multiplyScalar(0.5), Vv = Q[3].clone().sub(Q[0]).add(Q[2].clone().sub(Q[1])).multiplyScalar(0.5);
      const ex = 1 + 0.3 / Uv.length(), ey = 1 + 0.3 / Vv.length(), nn_ = Uv.clone().cross(Vv).normalize();
      if (nn_.dot(cc.clone().sub(c0)) < 0) nn_.negate();
      const pts = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a_, b_]) => c0.clone().addScaledVector(Uv, a_ * 0.5 * ex).addScaledVector(Vv, b_ * 0.5 * ey).addScaledVector(nn_, -4e-3));
      const gg = new THREE.BufferGeometry();
      gg.setAttribute("position", new THREE.Float32BufferAttribute(pts.flatMap((p) => [p.x, p.y, p.z]), 3));
      gg.setIndex([0, 2, 1, 0, 3, 2]);
      const ul = new THREE.Mesh(gg, new THREE.MeshBasicMaterial({ color: 854794, side: THREE.DoubleSide, toneMapped: false, depthTest: true, depthWrite: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -6 }));
      ul.renderOrder = -6;
      scene.add(ul);
    }
    try {
      const mk = (pts, col, off) => {
        const gg = new THREE.BufferGeometry();
        gg.setAttribute("position", new THREE.Float32BufferAttribute(pts.flatMap((p) => [p.x, p.y, p.z]), 3));
        gg.setIndex([0, 2, 1, 0, 3, 2]);
        const mm = new THREE.Mesh(gg, new THREE.MeshBasicMaterial({ color: col, side: THREE.DoubleSide, toneMapped: false, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -4 }));
        mm.renderOrder = 997 + off;
        mm.frustumCulled = false;
        scene.add(mm);
        return mm;
      };
      const Uh = Q[1].clone().sub(Q[0]), Vh = Q[3].clone().sub(Q[0]), cq = c.clone(), grow = (ku, kv, dz) => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a_, b_]) => cq.clone().addScaledVector(Uh, a_ * 0.5 * ku).addScaledVector(Vh, -b_ * 0.5 * kv).addScaledVector(n, dz));
      if (!SCRC) cine.frame = mk(grow(1.05, 1.07, -0.03), 591880, 0);
      const bar = [[-1, 1], [1, 1], [1, -1], [-1, -1]].map(([a_, b_]) => cq.clone().addScaledVector(Uh, a_ * 0.5 * 1.06).addScaledVector(Vh, 0.5 * 1.07 + (b_ > 0 ? 0 : 0.035)).addScaledVector(n, -0.01));
      if (!SCRC) cine.bar = mk(bar, 1973274, 1);
    } catch (e) {
      console.warn("frame", e);
    }
    scr = { Q, c, n, W: SCRC ? Q[1].distanceTo(Q[0]) : U.length() * sx, H: SCRC ? Q[3].distanceTo(Q[0]) : V.length() * sy };
    try {
      await document.fonts.load("600 30px Fixel");
      await document.fonts.load("400 30px Fixel");
      await document.fonts.load("700 76px Fixel");
    } catch {
    }
    drawChat(performance.now());
    screenTex.needsUpdate = true;
    loadChBadges();
    loadGlobalBadges();
    loadChEmotes();
    connectChat();
  } catch (err) {
    console.warn("screen", err);
  }
}
var KLF = { on: qs.get("klfps") !== "0", v: null, n: -1, t: -1, at: 0, fr: null, m: null };
function klProj(now) {
  if (!KLF.on) return null;
  const pv = window.__projVid && window.__projVid();
  if (!pv || pv.paused || !pv.videoWidth || !screenMesh) return klLost();
  if (!KLF.fr) {
    KLF.fr = new THREE.Frustum();
    KLF.m = new THREE.Matrix4();
  }
  KLF.fr.setFromProjectionMatrix(KLF.m.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
  if (!KLF.fr.intersectsObject(screenMesh)) return klLost();
  const live = pv.__klf !== void 0 && now - pv.__klfAt < 200;
  const nov = pv !== KLF.v || (live ? pv.__klf !== KLF.n : now - KLF.at >= 28 && pv.currentTime !== KLF.t);
  return { pv, nov };
}
function klLost() {
  if (KLF.v) {
    KLF.v = null;
    chat.dirty = true;
  }
  return null;
}
function klTake(pv, now) {
  KLF.v = pv;
  KLF.n = pv.__klf === void 0 ? -1 : pv.__klf;
  KLF.t = pv.currentTime;
  KLF.at = now;
}
function chatTick(now) {
  if (!screenTex) return;
  {
    const tk = OUT.on ? 1 : 0, dtc = Math.min(0.1, (now - (OUT.pn || now)) / 1e3);
    OUT.pn = now;
    if (Math.abs(OUT.k - tk) > 3e-3) {
      OUT.k += (tk - OUT.k) * (1 - Math.exp(-dtc * 2.6));
      chat.dirty = true;
    } else OUT.k = tk;
    if (OUT.k > 3e-3) chat.dirty = true;
  }
  const off = !chat.last || now - chat.last > OFFLINE_MS;
  const mode = off ? "off" : "on";
  if (mode !== chat.mode) {
    chat.mode = mode;
    chat.dirty = true;
  }
  if (chat.pend) aggFlush(now);
  if (chat.scroll > 0.4) {
    chat.scroll *= Math.exp(-0.016 * (14 + chat.scroll / LH * 2.5));
    if (chat.scroll < 0.4) chat.scroll = 0;
    chat.dirty = true;
  }
  if (mode === "on" && now - chat.last < (SNG.ok ? 560 : 1200)) chat.dirty = true;
  if (GIFT && GIFT.needDraw) chat.dirty = true;
  {
    const bg = !!(GIFT && GIFT.big);
    if (bg !== CHATBIG) {
      CHATBIG = bg;
      MAXX = bg ? MAXXK * 0.8 : MAXXK;
      chat.msgs.forEach(layout1);
      chat.dirty = true;
    }
  }
  if (now - NYR.c > 1e3) {
    NYR.c = now;
    const s_ = nyrText();
    if (s_ !== NYR.s) {
      NYR.s = s_;
      chat.dirty = true;
    }
  }
  let calm = false;
  if (SNG.ok) {
    if (SNG.fx !== AQD.off) {
      SNG.fx = AQD.off;
      chat.dirty = true;
    }
    if (now - SNG.tc > 1e3) {
      SNG.tc = now;
      cardEval();
      const k_ = CARDI.live + "|" + CARDI.show + "|" + CARDI.ok + "|" + CARDI.name;
      if (k_ !== SNG.card) {
        SNG.card = k_;
        chat.dirty = true;
      }
    }
    if (now - SNG.tr > 3e4) {
      SNG.tr = now;
      chat.dirty = true;
    }
    const kn = window.__krCanvas;
    calm = !(chat.scroll > 0) && !(mode === "on" && now - chat.last < 560) && !OUT.on && OUT.k <= 3e-3 && Math.abs(CARDK - (CARDM || mode === "off" ? 1 : 0)) <= 4e-3 && !(GIFT && (GIFT.needDraw || GIFT.big || GIFT.cover > 1e-3)) && !(window.__projVid && window.__projVid()) && !(kn && kn.until > now);
    if (SNG.wait) {
      SNG.wait = false;
      if (calm && !chat.dirty) {
        SNG.on = true;
        SNG.u.value = 1;
        sngTick();
        screenTex.needsUpdate = true;
        return;
      }
      SNG.re = true;
      chat.dirty = true;
    }
    if (calm !== SNG.on) chat.dirty = true;
    if (SNG.on && !BG.m) sngTick();
    if (chat.dirty) SNG.re = true;
  }
  if (mode === "off" && now - chat.lastDraw > 250 && (!SNG.on || CARDI.live && CARDK > 4e-3)) chat.dirty = true;
  const kp = klProj(now);
  if (mode === "on" && SCRV === "n" && !SNG.on && !chat.dirty && now - (chat.lastSnow || 0) > (kp ? 50 : 30)) {
    chat.lastSnow = now;
    compose();
    screenTex.needsUpdate = true;
  }
  if (ANIM.vis && now - chat.lastDraw > 60) chat.dirty = true;
  if (kp && !SNG.on && !SNG.wait) {
    const full = chat.dirty && now - chat.lastDraw >= 33;
    if (full) klTake(kp.pv, now);
    else if (kp.nov && now - (chat.lastSnow || 0) >= 12) {
      klTake(kp.pv, now);
      chat.lastSnow = now;
      compose();
      screenTex.needsUpdate = true;
    }
  }
  if (!chat.dirty || now - chat.lastDraw < 33) return;
  chat.dirty = false;
  chat.lastDraw = now;
  SNG.draws++;
  if (calm && SNG.re && !BG.m) {
    SNG.hide = true;
    drawChatRaw(now);
    sngMask();
    SNG.hide = false;
    SNG.re = false;
    SNG.wait = true;
    return;
  }
  if (calm) {
    SNG.hide = true;
    drawChatRaw(now);
    compose();
    SNG.hide = false;
    SNG.re = false;
    SNG.on = true;
    SNG.u.value = BG.m ? 0 : 1;
    if (!BG.m) sngTick();
  } else {
    drawChat(now);
    SNG.on = false;
    SNG.u.value = 0;
  }
  screenTex.needsUpdate = true;
}
const D2R = Math.PI / 180, CAMKEY = "cams_v4";
const sm = (x) => {
  x = Math.max(0, Math.min(1, x));
  return x * x * (3 - 2 * x);
};
const wrapA = (a) => {
  while (a > Math.PI) a -= 2 * Math.PI;
  while (a < -Math.PI) a += 2 * Math.PI;
  return a;
};
const OB = { t: 0, ap: null, poi: null, cams: [], ready: false, viewers: qs.get("viewers") === "1", cmdOn: qs.get("cmd") !== "0", queue: [], cur: null, spec: null, end: 0, w: 0, wf: 0, fixed: null, last: null, fy: 0, cool: /* @__PURE__ */ new Map(), votes: /* @__PURE__ */ new Map(), voteEnd: 0, gS: 0, gW: 0, fovAdd: 0, fovS: 0, fovT: null, sm: null, lastA: { yaw: 0 } };
function camSave(n) {
  const v = [cur.x, cur.y, cur.z, cur.yaw / D2R, cur.pitch / D2R, dirMode ? vfovDir : camera.fov].map((x, i) => +x.toFixed(i < 3 ? 3 : 1));
  let arr = [];
  try {
    arr = JSON.parse(localStorage.getItem(CAMKEY) || "[]");
  } catch {
  }
  while (arr.length < 6) arr.push(null);
  arr[n - 1] = v;
  localStorage.setItem(CAMKEY, JSON.stringify(arr));
  const js = JSON.stringify({ name: "кам " + n, p: v.slice(0, 3), yaw: v[3], pitch: v[4], fov: v[5] });
  try {
    navigator.clipboard.writeText(js).catch(() => {
    });
  } catch {
  }
  toast("Збережено кам " + n);
  return js;
}
window.__camSave = camSave;
window.__camPose = () => {
  const v = [cur.x, cur.y, cur.z, cur.yaw / D2R, cur.pitch / D2R, dirMode ? vfovDir : camera.fov].map((x, i) => +x.toFixed(i < 3 ? 3 : 1));
  let th = "";
  try {
    renderer.render(scene, camera);
    const c = document.createElement("canvas");
    c.width = 192;
    c.height = 108;
    c.getContext("2d").drawImage(canvas, 0, 0, 192, 108);
    th = c.toDataURL("image/jpeg", 0.72);
  } catch {
  }
  return { p: v.slice(0, 3), yaw: v[3], pitch: v[4], fov: v[5], th };
};
window.__camGoto = (c) => {
  Object.assign(cam, { x: c.p[0], y: c.p[1], z: c.p[2], yaw: c.yaw * D2R, pitch: c.pitch * D2R });
  Object.assign(cur, cam);
  vel.x = vel.y = vel.z = 0;
  flyStep.yr = flyStep.pr = 0;
  if (dirMode) {
    vfovDir = c.fov;
    $("#fov").value = c.fov;
    $("#fovo").textContent = Math.round(c.fov) + "°";
    camera.fov = c.fov;
    camera.updateProjectionMatrix();
  }
};
let D1P = null, DRON1 = null;
const camVel = window.__camVel = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0 };
let camPrev = null;
function camVelStep(dt) {
  if (!(dt > 1e-4)) return;
  if (camPrev) {
    const a = (d) => Math.atan2(Math.sin(d), Math.cos(d));
    const x = (cur.x - camPrev.x) / dt, y = (cur.y - camPrev.y) / dt, z = (cur.z - camPrev.z) / dt, yw = a(cur.yaw - camPrev.yaw) / dt, pt = (cur.pitch - camPrev.pitch) / dt;
    if (Math.hypot(x, y, z) > 25 || Math.hypot(yw, pt) > 5) camVel.x = camVel.y = camVel.z = camVel.yaw = camVel.pitch = 0;
    else {
      const k = 1 - Math.exp(-dt / 0.1);
      camVel.x += (x - camVel.x) * k;
      camVel.y += (y - camVel.y) * k;
      camVel.z += (z - camVel.z) * k;
      camVel.yaw += (yw - camVel.yaw) * k;
      camVel.pitch += (pt - camVel.pitch) * k;
    }
  }
  camPrev = { x: cur.x, y: cur.y, z: cur.z, yaw: cur.yaw, pitch: cur.pitch };
}
function dron1Step(dt) {
  const s = D1P.step(dt);
  if (!s) return false;
  Object.assign(cam, s);
  Object.assign(cur, s);
  vel.x = vel.y = vel.z = 0;
  flyStep.yr = flyStep.pr = 0;
  flyStep.brake = false;
  return true;
}
function dron1Stop(done) {
  if (!D1P) return;
  if (!done && D1P.sticky && D1P.sticky()) return;
  const p = D1P;
  D1P = null;
  try {
    p.stop && p.stop();
  } catch (e) {
  }
  Object.assign(cam, cur);
  vel.x = camVel.x;
  vel.y = camVel.y;
  vel.z = camVel.z;
  flyStep.yr = camVel.yaw;
  flyStep.pr = camVel.pitch;
  flyStep.brake = true;
  lastInput = performance.now();
  if (!done) fx.prevYaw = cur.yaw;
  if (OBS && autoMode) {
    try {
      OB.retFrom = { x: cur.x, y: cur.y, z: cur.z, yaw: cur.yaw, pitch: cur.pitch, v: { ...camVel } };
      OB.retT = 0;
      OB.sm = null;
    } catch (_) {
    }
  }
}
const dron1Api = { cur: () => D1P, run(p) {
  if (OBS && !(p && p.polit) || dirMode) return;
  if (window.__kamStop && window.__kamStop.holding() && !(p && p.human)) return;
  if (OB.hold) {
    OB.hold = false;
    OB.fixed = null;
    OB.wf = 0;
  }
  if (flying) stopIntro();
  if (autoMode && !OBS) toManual();
  fx.prevYaw = cur.yaw;
  D1P = p;
  lastInput = performance.now();
}, stop() {
  dron1Stop();
}, pose: () => ({ x: cur.x, y: cur.y, z: cur.z, yaw: cur.yaw, pitch: cur.pitch }) };
function toManual() {
  autoMode = false;
  Object.assign(cam, cur);
  vel.x = vel.y = vel.z = 0;
}
function startAuto() {
  if (window.__kamStop && window.__kamStop.holding()) return;
  if (OBS || !OB.ready || dirMode || autoMode) return;
  flying = false;
  html.classList.remove("flying");
  OB.retFrom = { x: cur.x, y: cur.y, z: cur.z, yaw: cur.yaw, pitch: cur.pitch };
  OB.retT = 0;
  OB.sm = null;
  autoMode = true;
  fx.prevYaw = cur.yaw;
}
function focusTarget() {
  return FOCUS === "free" || !OB.poi ? null : OB.poi[FOCUS === "window" ? "window" : "screen"];
}
function focusYP(a) {
  const tg = focusTarget();
  if (!tg) return;
  const v = camera.fov * D2R, lh = Math.atan(Math.tan(v / 2) * camera.aspect) * 0.8, lv = v / 2 * 0.8, L = yawTo(a, tg), dy = wrapA(L.yaw - a.yaw), dp = L.pitch - a.pitch;
  if (Math.abs(dy) > lh) a.yaw += dy - Math.sign(dy) * lh;
  if (Math.abs(dp) > lv) a.pitch += dp - Math.sign(dp) * lv;
}
function anchorOn() {
  return OBS && ANCHOR && FOCUS === "chat" && !!OB.poi && !!scr && !OUT.on;
}
function anchorAim(a, w) {
  const tg = OB.poi.screen, d = Math.hypot(tg[0] - a.x, tg[1] - a.y, tg[2] - a.z) || 1, L = yawTo(a, tg);
  const [ax, ay, aw, ah] = ANCHOR, fr = Math.max(0.15, Math.min(aw, ah)), th = Math.atan(scr.W / 2 / d), hf = Math.atan(Math.tan(th) / fr);
  OB.fovT = Math.max(26, Math.min(84, 2 * Math.atan(Math.tan(hf) / camera.aspect) / D2R));
  const nx = (ax + aw / 2) * 2 - 1, ny = 1 - (ay + ah / 2) * 2;
  a.yaw += wrapA(L.yaw - a.yaw) * w;
  a.pitch += (L.pitch - a.pitch) * w;
  OB.lensT = { x: nx * w, y: ny * w };
}
const LENS = { x: 0, y: 0, on: false };
function lensApply(dt) {
  const t = OB.lensT && anchorOn() ? OB.lensT : { x: 0, y: 0 }, k = 1 - Math.exp(-dt * 3);
  LENS.x += (t.x - LENS.x) * k;
  LENS.y += (t.y - LENS.y) * k;
  if (Math.abs(LENS.x) < 5e-4 && Math.abs(LENS.y) < 5e-4 && t.x === 0 && t.y === 0) {
    if (LENS.on) {
      camera.clearViewOffset();
      LENS.on = false;
    }
    return;
  }
  const fw = 1e3 * camera.aspect, fh = 1e3;
  camera.setViewOffset(fw, fh, -LENS.x * fw / 2, LENS.y * fh / 2, fw, fh);
  LENS.on = true;
}
function focusNudge(c, dt) {
  if (AT1 && (!OBS || EFOBS)) return;
  if (!focusTarget()) return;
  const t = { x: c.x, y: c.y, z: c.z, yaw: c.yaw, pitch: c.pitch };
  focusYP(t);
  const k = 1 - Math.exp(-dt * 6);
  c.yaw += (t.yaw - c.yaw) * k;
  c.pitch += (t.pitch - c.pitch) * k;
}
async function loadObs() {
  OB.poi = await (await fetch("poi.json")).json();
  const cj = await (await fetch("cams.json")).json();
  OB.cams = cj.cams.map((c) => ({ p: c.p, yaw: c.yaw * D2R, pitch: c.pitch * D2R, fov: c.fov, name: c.name }));
  const cp = qs.get("cams");
  if (cp && cp.length < 9e3 && /^[A-Za-z0-9_-]+$/.test(cp)) try {
    const arr = JSON.parse(decodeURIComponent(escape(atob(cp.replace(/-/g, "+").replace(/_/g, "/")))));
    if (Array.isArray(arr)) arr.slice(0, 9).forEach((v, i) => {
      if (Array.isArray(v) && v.length >= 5 && v.slice(0, 5).every(Number.isFinite)) OB.cams[i] = { p: [v[0], v[1], v[2]].map((x) => CLP(x, 40)), yaw: CLP(v[3], 3600) * D2R, pitch: CLP(v[4], 89) * D2R, fov: Math.max(20, Math.min(100, +v[5] || 62)), drift: Math.max(0, Math.min(1, +v[6] || 0)), dur: Math.max(3, Math.min(60, +v[7] || 8)), name: String(v[8] || "").replace(/[<>]/g, "").slice(0, 24), custom: true };
    });
  } catch {
  }
  OB.tour = OB.cams.filter((c) => c && c.custom);
  OB.tourOn = qs.get("tour") !== "0" && OB.tour.length > 0;
  const C = meta.cams, idx = [];
  for (let i = 0; i < C.length; i += 6) idx.push(i);
  if (idx[idx.length - 1] !== C.length - 1) idx.push(C.length - 1);
  const P = idx.map((i) => new THREE.Vector3(...C[i].p));
  const yp = idx.map((i) => yawPitchFromQuat(new THREE.Quaternion(...C[i].q)));
  const yaw = [];
  yp.forEach((o, k) => {
    yaw.push(k ? yaw[k - 1] + wrapA(o.yaw - yaw[k - 1]) : o.yaw);
  });
  const px = smooth(P.map((p) => p.x), 3), py = smooth(P.map((p) => p.y), 3), pz = smooth(P.map((p) => p.z), 3);
  OB.ap = { curve: new THREE.CatmullRomCurve3(px.map((x, i) => new THREE.Vector3(x, py[i], pz[i])), false, "centripetal"), yaw: smooth(yaw, 3), pitch: smooth(yp.map((o) => o.pitch), 3), n: idx.length };
  OB.ready = true;
}
function tourAt(t) {
  const T = OB.tour, n = T.length, MV = 3.2, segs = T.map((c) => (c.dur || 8) + (n > 1 ? MV : 0)), tot = segs.reduce((x, y) => x + y, 0);
  let u = t % tot, i = 0;
  while (u >= segs[i]) {
    u -= segs[i];
    i++;
  }
  const A_ = T[i], B_ = T[(i + 1) % n], k = n > 1 && u > (A_.dur || 8) ? sm((u - (A_.dur || 8)) / MV) : 0;
  const dr = (c, tt) => {
    const d = c.drift || 0;
    return { x: c.p[0] + Math.sin(tt * 0.31) * d * 0.08, y: c.p[1] + Math.sin(tt * 0.43 + 1) * d * 0.05, z: c.p[2] + Math.cos(tt * 0.27) * d * 0.08, yaw: c.yaw + Math.sin(tt * 0.21) * d * 0.025, pitch: c.pitch + Math.sin(tt * 0.37) * d * 0.012 };
  };
  const a = dr(A_, t), b = dr(B_, t);
  return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, z: a.z + (b.z - a.z) * k, yaw: a.yaw + wrapA(b.yaw - a.yaw) * k, pitch: a.pitch + (b.pitch - a.pitch) * k, fov: (A_.fov || 62) + ((B_.fov || 62) - (A_.fov || 62)) * k };
}
function apAt(t) {
  const ph = t / 110 % 1, u0 = ph < 0.5 ? ph * 2 : 2 - ph * 2, u = 0.5 - 0.5 * Math.cos(Math.PI * u0);
  const A = OB.ap, p = A.curve.getPoint(u), f = u * (A.n - 1), i = Math.min(A.n - 2, Math.floor(f)), k = f - i, l = (a) => a[i] + (a[i + 1] - a[i]) * k;
  return { x: p.x, y: p.y, z: p.z, yaw: l(A.yaw), pitch: l(A.pitch) };
}
const yawTo = (f, to) => ({ yaw: Math.atan2(-(to[0] - f.x), -(to[2] - f.z)), pitch: Math.atan2(to[1] - f.y, Math.hypot(to[0] - f.x, to[2] - f.z)) });
const CLP = (v, m) => Math.max(-m, Math.min(m, v));
const NEY_CLEAN = [[-6.53, 0.15, -10.85], [-5.12, -1.32, -6.38], [-3.71, 0.15, -1.91], [-3.71, 1.62, -1.91], [-2.31, -1.32, 2.56], [-2.31, 0.15, 2.56], [-2.31, 1.62, 2.56], [-2.31, -1.32, 2.56], [-0.9, 1.62, 7.03], [-0.9, -1.32, 7.03], [-0.9, 0.15, 7.03], [0.51, 1.62, 11.5], [0.51, 0.15, 11.5], [0.51, 1.62, 11.5], [1.92, -1.32, 15.97], [1.92, 0.15, 15.97], [1.92, -1.32, 15.97], [-1.89, 1.62, -12.31], [-1.89, -1.32, -12.31], [-1.89, 0.15, -12.31], [-0.48, -1.32, -7.84], [0.93, -1.32, -3.37], [0.93, 1.62, -3.37], [2.34, 0.15, 1.1], [2.34, 0.15, 1.1], [3.75, 1.62, 5.57], [3.75, -1.32, 5.57], [3.75, 0.15, 5.57], [5.16, -1.32, 10.04], [5.16, 1.62, 10.04], [6.57, 0.15, 14.51], [6.57, 1.62, 14.51], [2.76, 1.62, -13.78], [2.76, -1.32, -13.78], [2.76, 0.15, -13.78], [2.76, 1.62, -13.78], [4.17, 0.15, -9.31], [4.17, -1.32, -9.31], [5.58, 0.15, -4.84], [5.58, -1.32, -4.84], [6.99, 1.62, -0.37], [6.99, -1.32, -0.37], [6.99, 1.62, -0.37], [8.39, 0.15, 4.1], [8.39, 1.62, 4.1], [9.8, 0.15, 8.57], [9.8, -1.32, 8.57], [9.8, 0.15, 8.57], [11.21, 1.62, 13.04], [11.21, -1.32, 13.04], [11.21, 1.62, 13.04], [7.4, 1.62, -15.24], [8.81, 0.15, -10.77], [8.81, 1.62, -10.77], [8.81, 0.15, -10.77], [10.22, -1.32, -6.3], [10.22, 0.15, -6.3], [11.63, -1.32, -1.83], [11.63, 1.62, -1.83], [11.63, -1.32, -1.83], [13.04, 1.62, 2.64], [13.04, 0.15, 2.64], [14.45, 1.62, 7.11], [14.45, -1.32, 7.11], [14.45, 0.15, 7.11], [15.49, -1.32, 10.94], [15.49, 0.15, 10.94], [15.49, 1.62, 10.94], [15.49, -1.32, 10.94], [0, 0, 0], [0, 0, 0], [0, 0, 4], [0, 0, 4], [0, 0, 0], [1.82, 0.49, -7.29], [-0.16, 0.14, -7.67], [0.33, 0.083, 0.357], [3.129, 0.492, -1.412], [1.818, 0.488, -7.286], [-1.885, -0.651, 1.725], [-0.159, 0.141, -7.668], [-0.598, -0.08, 1.353]];
function neyPose(b, rp) {
  const L = CAM_LIMITS, hold = window.__neytan.root.children[0];
  if (!OB.neyH || performance.now() - (OB.neyHt || 0) > 2e3) {
    try {
      const bx2 = new THREE.Box3().setFromObject(hold), h = bx2.max.y - bx2.min.y;
      if (h > 0.2 && h < 20) OB.neyH = h;
    } catch {
    }
    OB.neyHt = performance.now();
    if (!OB.neyH) OB.neyH = 1.5;
  }
  {
    const N = window.__neytan;
    if (N.aim) {
      const av = OB.neyAv || (OB.neyAv = new THREE.Vector3()), tg = N.aim(OB.neyAt || (OB.neyAt = new THREE.Vector3()));
      if (!OB.neyAi || performance.now() - OB.neyAi > 1500) av.copy(tg);
      const k = 1 - Math.exp(-0.05 * 2.5);
      av.lerp(tg, k);
      OB.neyAi = performance.now();
      rp = { x: av.x, y: tg.y, z: av.z };
    }
  }
  const ph = OB.neyH, ty = rp.y + ph * 0.5, MIND = 3 * L.MPU, WANT = 3.5 * L.MPU, bx = GIFT && GIFT.api && GIFT.api.box ? GIFT.api.box() : null;
  const hit = (c2) => {
    if (!bx) return false;
    let t02 = 0, t1 = 1;
    if (Math.hypot(c2[0] - bx.x, c2[2] - bx.z) < 2.5 * L.MPU) return true;
    const o = [c2[0], c2[1], c2[2]], dl2 = [rp.x - c2[0], ty - c2[1], rp.z - c2[2]], G = L.MPU, mn = [bx.x - bx.hw - G, bx.floor - 1, bx.z - bx.hw - G], mx = [bx.x + bx.hw + G, bx.top + G, bx.z + bx.hw + G];
    for (let k = 0; k < 3; k++) {
      if (Math.abs(dl2[k]) < 1e-9) {
        if (o[k] < mn[k] || o[k] > mx[k]) return false;
      } else {
        let a = (mn[k] - o[k]) / dl2[k], c22 = (mx[k] - o[k]) / dl2[k];
        if (a > c22) [a, c22] = [c22, a];
        t02 = Math.max(t02, a);
        t1 = Math.min(t1, c22);
        if (t02 > t1) return false;
      }
    }
    return true;
  };
  const dist = (c2) => Math.hypot(c2[0] - rp.x, c2[2] - rp.z), pit = (c2) => Math.atan2(ty - c2[1], Math.hypot(rp.x - c2[0], rp.z - c2[2]));
  const okP = (c2) => pit(c2) >= L.pitchMin && pit(c2) <= L.pitchMax;
  const okS = (c2) => pit(c2) >= -24 * Math.PI / 180 && pit(c2) <= L.pitchMax, valid = (c2) => dist(c2) >= MIND && !hit(c2) && okS(c2);
  let best = null, bd = 1e18;
  for (const c2 of NEY_CLEAN) {
    if (!valid(c2) || dist(c2) > 4.6 * L.MPU) continue;
    const d = Math.abs(dist(c2) - WANT);
    if (d < bd) {
      bd = d;
      best = c2;
    }
  }
  if (!best) {
    for (const c2 of NEY_CLEAN) {
      if (dist(c2) < MIND || hit(c2) || !okP(c2)) continue;
      const d = dist(c2);
      if (d < bd) {
        bd = d;
        best = c2;
      }
    }
  }
  if (!best) {
    for (const c2 of NEY_CLEAN) {
      if (dist(c2) < MIND) continue;
      const d = dist(c2);
      if (d < bd) {
        bd = d;
        best = c2;
      }
    }
  }
  if (!best) best = NEY_CLEAN[0];
  let pick = OB.neyP && valid(OB.neyP) && dist(OB.neyP) < 5.2 * L.MPU ? OB.neyP : best;
  OB.neyP = pick;
  const D = dist(pick), c = { x: pick[0], y: pick[1], z: pick[2] }, Y = yawTo(c, [rp.x, ty, rp.z]);
  OB.neyFovV = Math.max(32, Math.min(40, 2 * Math.atan(ph / 0.2 / 2 / Math.max(D, 1e-3)) * 180 / Math.PI));
  OB.neyD = D / L.MPU;
  return { x: c.x, y: c.y, z: c.z, yaw: b.yaw + wrapA(Y.yaw - b.yaw), pitch: CPITCH(Y.pitch) };
}
function obsStep(dt, now) {
  if (!OB.ready) return;
  OB.t += dt;
  const a = OB.tourOn ? tourAt(OB.t) : apAt(OB.t);
  const ph = OB.t % 40, kg = 1 - Math.exp(-dt * 0.8);
  OB.gS += ((!OB.tourOn && ph < 22 ? 0.85 : 0) - OB.gS) * kg;
  OB.gW += ((!OB.tourOn && ph >= 26 && ph < 33 ? 0.8 : 0) - OB.gW) * kg;
  const gs = yawTo(a, OB.poi.screen), gw = yawTo(a, OB.poi.window);
  const ny = a.yaw + CLP(wrapA(gs.yaw - a.yaw), 1.1) * OB.gS + CLP(wrapA(gw.yaw - a.yaw), 1.1) * OB.gW;
  const np = a.pitch + CLP(gs.pitch - a.pitch, 0.5) * OB.gS + CLP(gw.pitch - a.pitch, 0.5) * OB.gW;
  a.yaw = ny;
  a.pitch = np;
  if (!anchorOn() && !OB.tourOn) focusYP(a);
  if (OUT.on && !OB.tourOn) {
    const Lc = yawTo(a, OB.poi.screen);
    a.yaw += wrapA(Lc.yaw - a.yaw) * 0.95;
    a.pitch += (Lc.pitch - a.pitch) * 0.95;
  }
  OB.lastA = { yaw: a.yaw };
  OB.wf += ((OB.fixed ? 1 : 0) - OB.wf) * (1 - Math.exp(-dt * 1.6));
  const sf = sm(OB.wf);
  let b = a;
  if (OB.wf > 1e-3) {
    const F = OB.fixed || OB.last;
    const dd = F.drift || 0, tt = OB.t;
    b = { x: a.x + (F.p[0] + Math.sin(tt * 0.31) * dd * 0.08 - a.x) * sf, y: a.y + (F.p[1] + Math.sin(tt * 0.43 + 1) * dd * 0.05 - a.y) * sf, z: a.z + (F.p[2] + Math.cos(tt * 0.27) * dd * 0.08 - a.z) * sf, yaw: a.yaw + (OB.fy + Math.sin(tt * 0.21) * dd * 0.025 - a.yaw) * sf, pitch: a.pitch + (F.pitch + Math.sin(tt * 0.37) * dd * 0.012 - a.pitch) * sf };
    OB.fovAdd = ((F.fov || 62) - 62) * sf;
  } else OB.fovAdd = OB.tourOn ? (a.fov || 62) - 62 : 0;
  if (OB.cur && now > OB.end) OB.cur = null;
  if (OB.voteEnd && now > OB.voteEnd) {
    const cnt = {};
    let best = null, bn = 0;
    for (const v of OB.votes.values()) {
      const c = cnt[v] = (cnt[v] || 0) + 1;
      if (c > bn) {
        bn = c;
        best = v;
      }
    }
    OB.votes.clear();
    OB.voteEnd = 0;
    if (best && OB.queue.length < 5) OB.queue.push({ spec: SPEC[best], label: LBL[best], nick: null, count: bn });
  }
  if (!OB.cur && OB.queue.length && !OB.retFrom) {
    OB.cur = OB.queue.shift();
    OB.spec = OB.cur.spec;
    OB.end = now + 5500;
    showTag(OB.cur.label, OB.cur.count ? OB.cur.count + " " + vw(OB.cur.count) : OB.cur.nick, OB.cur.color);
  }
  OB.w += ((OB.cur ? 1 : 0) - OB.w) * (1 - Math.exp(-dt * 2.2));
  if (OB.hold && !OB.cur && !OB.queue.length && !OB.voteEnd && OB.w < 0.05) obsTourBack();
  if (OB.spec && OB.w > 1e-3) {
    const s = OB.spec, y = b.yaw, p = b.pitch, fw = [-Math.sin(y) * Math.cos(p), Math.sin(p), -Math.cos(y) * Math.cos(p)], rt = [Math.cos(y), 0, -Math.sin(y)], sw = sm(OB.w);
    let T;
    if (s.k === "n") T = { x: b.x + fw[0] * s.f + rt[0] * s.r, y: b.y + fw[1] * s.f + s.u, z: b.z + fw[2] * s.f + rt[2] * s.r, yaw: b.yaw + s.dy, pitch: b.pitch + s.dp };
    else {
      const tg = OB.poi[s.poi], d = Math.hypot(tg[0] - b.x, tg[1] - b.y, tg[2] - b.z) || 1, q = { x: b.x + (tg[0] - b.x) / d * s.mv, y: b.y + (tg[1] - b.y) / d * s.mv, z: b.z + (tg[2] - b.z) / d * s.mv }, L = yawTo(q, tg);
      T = { x: q.x, y: q.y, z: q.z, yaw: b.yaw + wrapA(L.yaw - b.yaw), pitch: L.pitch };
    }
    b = { x: b.x + (T.x - b.x) * sw, y: b.y + (T.y - b.y) * sw, z: b.z + (T.z - b.z) * sw, yaw: b.yaw + (T.yaw - b.yaw) * sw, pitch: b.pitch + (T.pitch - b.pitch) * sw };
  }
  if (OB.retFrom) {
    OB.retT += dt;
    const k = 1 - sm(
      OB.retT / (OB.retFrom.T || 7)
      /* oblit2 20.12: було 3 с - після вступу різкий розворот ~200°/с */
    ), f = OB.retFrom;
    if (f.v) {
      const d = Math.exp(-dt / 0.25);
      f.x += f.v.x * dt;
      f.y += f.v.y * dt;
      f.z += f.v.z * dt;
      f.yaw += f.v.yaw * dt;
      f.pitch += f.v.pitch * dt;
      for (const q in f.v) f.v[q] *= d;
    }
    b = { x: b.x + (f.x - b.x) * k, y: b.y + (f.y - b.y) * k, z: b.z + (f.z - b.z) * k, yaw: b.yaw + wrapA(f.yaw - b.yaw) * k, pitch: b.pitch + (f.pitch - b.pitch) * k };
    if (OB.retT >= (f.T || 7)) OB.retFrom = null;
  }
  OB.fovT = null;
  OB.lensT = null;
  if (anchorOn() && !OB.hold && !(OB.gN > 0.05)) anchorAim(b, 1 - sm(OB.w) * 0.85);
  let fT = OB.fovT != null ? OB.fovT - baseVfov : OB.fovAdd;
  if ((OB.gN || 0) > 0.01 && OB.neyFovV) fT = fT * (1 - OB.gN) + (OB.neyFovV - baseVfov) * OB.gN;
  OB.fovS += (fT - OB.fovS) * (1 - Math.exp(-dt * 1.8));
  if (tp && !FREE) clampPos(b);
  clampBox(b);
  b.pitch = CPITCH(b.pitch);
  {
    const nw = OB.neyUntil && now < OB.neyUntil && window.__neytan ? 1 : 0;
    OB.gN = (OB.gN || 0) + (nw - (OB.gN || 0)) * (1 - Math.exp(-dt * 3));
    if (OB.gN > 0.01) {
      const T = neyPose(b, window.__neytan.root.getWorldPosition(OB.nv || (OB.nv = new THREE.Vector3()))), g2 = OB.gN;
      b.x += (T.x - b.x) * g2;
      b.y += (T.y - b.y) * g2;
      b.z += (T.z - b.z) * g2;
      b.yaw += wrapA(T.yaw - b.yaw) * g2;
      b.pitch += (T.pitch - b.pitch) * g2;
      if (g2 > 0.3 && OB.retFrom) OB.retT = 7;
    } else {
      OB.neyA = null;
      OB.neyP = null;
    }
  }
  b.pitch = CPITCH(b.pitch);
  if (!OB.sm) OB.sm = { x: b.x, y: b.y, z: b.z, yaw: b.yaw, pitch: b.pitch };
  const ks = 1 - Math.exp(-dt * 6), S_ = OB.sm;
  S_.x += (b.x - S_.x) * ks;
  S_.y += (b.y - S_.y) * ks;
  S_.z += (b.z - S_.z) * ks;
  S_.yaw += wrapA(b.yaw - S_.yaw) * ks;
  S_.pitch += (b.pitch - S_.pitch) * ks;
  Object.assign(cam, S_);
  Object.assign(cur, S_);
  lensApply(dt);
}
const vw = (n) => n % 10 === 1 && n % 100 !== 11 ? "голос" : [2, 3, 4].includes(n % 10) && ![12, 13, 14].includes(n % 100) ? "голоси" : "голосів";
function showTag(label, nick, color) {
  const el = $("#ctag");
  el.textContent = "";
  const a = document.createElement("span");
  a.textContent = "→ " + label;
  el.append(a);
  if (nick) {
    const n = document.createElement("b");
    n.textContent = " · " + (String(nick).toLowerCase() === "mod" ? "модератор" : nick);
    n.style.color = color || "#f0e4cf";
    n.style.fontWeight = "600";
    el.append(n);
  }
  el.classList.add("on");
  clearTimeout(showTag.t);
  showTag.t = setTimeout(() => el.classList.remove("on"), 3e3);
}
function obsTake(hold) {
  const P = window.__polit, M = window.__camMode;
  if (!OBS || !P) return;
  if (EFOBS && !D1P && !autoMode) {
    OB.retFrom = { x: cur.x, y: cur.y, z: cur.z, yaw: cur.yaw, pitch: cur.pitch };
    OB.retT = 0;
    OB.sm = null;
    autoMode = true;
  }
  const auto = !!P.state().auto || !!(window.__monitor && window.__monitor.wasAuto());
  if (!D1P && !auto) return;
  OB.tourBack = auto;
  OB.modeBack = !auto && M && M.soft && M.soft() ? M.get() : 0;
  const v = { ...camVel };
  P.stop();
  if (D1P) dron1Stop();
  if (!hold || OB.fixed) return;
  const F = { p: [cur.x + v.x * 0.25, cur.y + v.y * 0.25, cur.z + v.z * 0.25], yaw: cur.yaw + v.yaw * 0.25, pitch: cur.pitch + v.pitch * 0.25, fov: 62 };
  OB.retFrom = null;
  OB.sm = { x: cur.x, y: cur.y, z: cur.z, yaw: cur.yaw, pitch: cur.pitch };
  OB.fy = F.yaw;
  OB.fixed = OB.last = F;
  OB.wf = 1;
  OB.w = 0;
  OB.cur = null;
  OB.hold = true;
}
function obsTourBack() {
  const P = window.__polit, M = window.__camMode, t = OB.tourBack, m = OB.modeBack;
  OB.tourBack = false;
  OB.modeBack = 0;
  if (t && P) P.auto(true);
  else if (m > 2 && M) M.set(m, { silent: true });
}
function obsFix(i) {
  const F = OB.cams[i];
  if (!F) return false;
  obsTake();
  if (OB.hold) {
    OB.hold = false;
    OB.wf = 0;
    OB.retFrom = { x: cur.x, y: cur.y, z: cur.z, yaw: cur.yaw, pitch: cur.pitch };
    OB.retT = 0;
    OB.sm = null;
  }
  const base = OB.lastA.yaw, ny = base + wrapA(F.yaw - base);
  if (OB.wf > 0.5) fx.prevYaw += (ny - OB.fy) * sm(OB.wf);
  OB.fy = ny;
  OB.fixed = F;
  OB.last = F;
  OB.queue.length = 0;
  OB.cur = null;
  return true;
}
function obsAuto() {
  if (OB.fixed) {
    const base = OB.lastA.yaw, ny = base + wrapA(OB.fy - base);
    fx.prevYaw += (ny - OB.fy) * sm(OB.wf);
    OB.fy = ny;
  }
  OB.fixed = null;
  OB.queue.length = 0;
  OB.cur = null;
  OB.hold = false;
  if (OBS && window.__polit) {
    const M = window.__camMode;
    if (M && M.soft && M.soft()) M.set(1, { silent: true });
    OB.tourBack = false;
    OB.modeBack = 0;
    window.__polit.auto(true);
  }
}
function obsAdmin(kind, n) {
  if (!OB.ready) return;
  if (kind === "cam") {
    if (obsFix(n - 1)) showTag("кам" + n);
  } else {
    obsAuto();
    showTag("авто");
  }
}
const VERB = { "вліво": "left", "left": "left", "вправо": "right", "right": "right", "вперед": "fwd", "forward": "fwd", "назад": "back", "back": "back", "вгору": "up", "up": "up", "вниз": "down", "down": "down", "екран": "screen", "screen": "screen", "вікно": "window", "window": "window", "диван": "sofa", "sofa": "sofa" };
const LBL = { left: "вліво", right: "вправо", fwd: "вперед", back: "назад", up: "вгору", down: "вниз", screen: "екран", window: "вікно", sofa: "диван" };
const A25 = 25 * D2R;
const SPEC = { left: { k: "n", f: 0, r: -0.3, u: 0, dy: A25, dp: 0 }, right: { k: "n", f: 0, r: 0.3, u: 0, dy: -A25, dp: 0 }, fwd: { k: "n", f: 0.4, r: 0, u: 0, dy: 0, dp: 0 }, back: { k: "n", f: -0.4, r: 0, u: 0, dy: 0, dp: 0 }, up: { k: "n", f: 0, r: 0, u: 0.3, dy: 0, dp: 0.3 }, down: { k: "n", f: 0, r: 0, u: -0.3, dy: 0, dp: -0.3 }, screen: { k: "p", poi: "screen", mv: 0 }, window: { k: "p", poi: "window", mv: 0 }, sofa: { k: "p", poi: "sofa", mv: 0.6 } };
function obsChat(login, text, tags, force) {
  if (!OBS || !OB.ready || !OB.cmdOn || text.charCodeAt(0) !== 33) return;
  const t = String(text).trim().toLowerCase();
  const w = t.split(/\s+/), cmd = w[0].slice(1);
  const isMod = force === "mod" || login.toLowerCase() === CH || TRUSTMOD.has(login.toLowerCase()) || /(broadcaster|moderator)\//.test(tags.badges || "") || tags.mod === "1";
  const nick = tags["display-name"] || login, color = fixColor(tags.color, login);
  if (isMod) {
    const cm = cmd.match(/^(кам|cam)([1-9])$/);
    if (cm) {
      if (GIFT && GIFT.api.release) GIFT.api.release(25e3);
      if (obsFix(+cm[2] - 1)) showTag("кам" + cm[2], nick, color);
      return;
    }
    if (cmd === "фокус" || cmd === "focus") {
      const v = { "чат": "chat", chat: "chat", "вільно": "free", free: "free", "вікно": "window", window: "window" }[w[1] || ""];
      if (!v) return;
      if (GIFT && GIFT.api.release) GIFT.api.release(25e3);
      FOCUS = v;
      $("#focussel").value = v;
      if (v === "free") {
        if (OB.tourBack && !OB.fixed) obsTourBack();
      } else obsTake();
      showTag("фокус " + w[1], nick, color);
      return;
    }
    if (cmd === "аутро" || cmd === "outro") {
      if (GIFT && GIFT.api.release) GIFT.api.release(6e4);
      obsTake();
      setOutro(true);
      return;
    }
    if ((cmd === "чат" || cmd === "chat") && !w[1]) {
      if (GIFT && GIFT.api.release) GIFT.api.release(8e3);
      const was = OUT.on;
      setOutro(false);
      if (was && OB.tourBack && !OB.fixed) obsTourBack();
      return;
    }
    if (cmd === "авто" || cmd === "auto") {
      if (GIFT && GIFT.api.release) GIFT.api.release(25e3);
      obsAuto();
      showTag("авто", nick, color);
      return;
    }
    if (cmd === "дрон" || cmd === "drone") {
      if (/^(вкл|on)$/.test(w[1] || "")) OB.viewers = true;
      else if (/^(викл|off)$/.test(w[1] || "")) OB.viewers = false;
      else return;
      showTag("дрон " + (OB.viewers ? "вкл" : "викл"), nick, color);
      return;
    }
  }
  if (moodChat(login, cmd, isMod)) return;
  const verb = cmd === "вікно" && w[1] ? null : VERB[cmd];
  if (!verb || !isMod && !OB.viewers) return;
  if (window.__kamStop && window.__kamStop.holding()) return;
  if (GIFT && GIFT.api.release) GIFT.api.release(15e3);
  obsTake(true);
  if (!isMod) {
    if (!OB.voteEnd) OB.voteEnd = performance.now() + 4e3;
    if (OB.votes.size < 5e3 || OB.votes.has(login)) OB.votes.set(login, verb);
    return;
  }
  if (OB.queue.length >= 5) return;
  OB.queue.push({ spec: SPEC[verb], label: LBL[verb], nick, color });
}
if (qs.has("test")) window.__addMsg = (l, t, tg) => addMsg(l, t, Object.assign({ "display-name": l }, tg || {}));
window.__obsCmd = (text, nick = "test", role = "mod") => obsChat(String(nick).toLowerCase(), text, { "display-name": nick }, role === "mod" ? "mod" : void 0);
window.__obsFlood = (n) => {
  const t = performance.now();
  for (let i = 0; i < n; i++) {
    const u = "u" + i;
    onLine("@badges=;color=#FF0000;display-name=" + u + ";id=f" + i + " :" + u + "!" + u + "@" + u + ".tmi.twitch.tv PRIVMSG #" + CH + " :" + (i % 3 ? "!диван" : "привіт"));
  }
  return performance.now() - t;
};
window.__ob = OB;
const MOOD_CMD = { "тепло": "warm", warm: "warm", "ніч": "night", night: "night", "кіно": "cinema", cinema: "cinema", "крик": "scream", scream: "scream" };
const MOOD_LBL = { warm: "тепло", night: "ніч", cinema: "кіно", scream: "крик" };
const MOOD = { cur: null, votes: /* @__PURE__ */ new Map(), voteEnd: 0, since: 0, last: -1e9, hold: (+qs.get("mood_hold") || 90) * 1e3, cool: (+qs.get("mood_cool") || 20) * 1e3 };
(function() {
  const st = document.createElement("style");
  st.textContent = `@property --mhole{syntax:"<number>";inherits:true;initial-value:0.001}
#mdM,#mdS,#mdV{position:fixed;inset:0;z-index:3;pointer-events:none;opacity:0;transition:opacity 1.3s ease-in-out,background-color 1.3s ease-in-out,--mhole 1.3s ease-in-out}
#mdM{mix-blend-mode:multiply;background-color:#fff}#mdS{mix-blend-mode:screen;background-color:#000}
#mdV{background:radial-gradient(ellipse 75% 75% at 50% 50%,transparent 45%,var(--mvc,#000) 130%)}
#mdM,#mdV{-webkit-mask-image:radial-gradient(ellipse calc(var(--msw,300px)*var(--mhole)) calc(var(--msh,160px)*var(--mhole)) at var(--msx,50%) var(--msy,50%),transparent 55%,#000 100%);mask-image:radial-gradient(ellipse calc(var(--msw,300px)*var(--mhole)) calc(var(--msh,160px)*var(--mhole)) at var(--msx,50%) var(--msy,50%),transparent 55%,#000 100%)}
html{--mhole:0.001}
html[data-mood=warm] #mdS{opacity:1;background-color:rgb(60,34,10)}html[data-mood=warm] #mdV{opacity:.38;--mvc:#2a1204}
html[data-mood=night] #mdM{opacity:1;background-color:rgb(112,134,205)}html[data-mood=night] #mdV{opacity:.62;--mvc:#02040e}
html[data-mood=cinema] #mdM{opacity:1;background-color:rgb(52,52,64)}html[data-mood=cinema] #mdV{opacity:.7;--mvc:#000}html[data-mood=cinema]{--mhole:1}
html[data-mood=scream] #mdM{opacity:1;background-color:rgb(190,78,84)}html[data-mood=scream] #mdV{opacity:.72;--mvc:#1a0003}`;
  document.head.appendChild(st);
  for (const id of ["mdM", "mdS", "mdV"]) {
    const d = document.createElement("div");
    d.id = id;
    document.body.appendChild(d);
  }
})();
function moodSet(m, label, who) {
  const html2 = document.documentElement;
  if (m) html2.dataset.mood = m;
  else delete html2.dataset.mood;
  MOOD.cur = m;
  MOOD.since = performance.now();
  MOOD.last = MOOD.since;
  const el = $("#ctag");
  if (!el) return;
  el.textContent = "";
  const a = document.createElement("span");
  a.textContent = "Світло: " + (m ? MOOD_LBL[m] : "звичайне") + (who ? " · " + who : "");
  el.append(a);
  el.classList.add("on");
  clearTimeout(showTag.t);
  showTag.t = setTimeout(() => el.classList.remove("on"), 3e3);
}
function moodChat(login, cmd, isMod) {
  if (qs.get("moodfx") !== "1") return false;
  const m = cmd === "світло" || cmd === "light" ? "reset" : MOOD_CMD[cmd];
  if (!m) return false;
  const now = performance.now();
  if (isMod) {
    MOOD.votes.clear();
    MOOD.voteEnd = 0;
    if (m === "reset") moodSet(null, "", "модератор");
    else moodSet(m, "", "модератор");
    return true;
  }
  if (m === "reset") return true;
  if (!MOOD.voteEnd) MOOD.voteEnd = now + 4e3;
  if (MOOD.votes.size < 5e3 || MOOD.votes.has(login)) MOOD.votes.set(login, m);
  return true;
}
function moodTick(now) {
  if (MOOD.voteEnd && now > MOOD.voteEnd) {
    const cnt = {};
    let best = null, bn = 0;
    for (const v of MOOD.votes.values()) {
      const c = cnt[v] = (cnt[v] || 0) + 1;
      if (c > bn) {
        bn = c;
        best = v;
      }
    }
    MOOD.votes.clear();
    MOOD.voteEnd = 0;
    if (best && now - MOOD.last >= MOOD.cool && best !== MOOD.cur) moodSet(best, "", bn + " " + vw(bn));
  }
  if (MOOD.cur && now - MOOD.since > MOOD.hold) {
    const html2 = document.documentElement;
    delete html2.dataset.mood;
    MOOD.cur = null;
    MOOD.last = now - MOOD.cool;
  }
  if (MOOD.cur === "cinema" && screenMesh) {
    const g2 = screenMesh.geometry;
    if (!g2.boundingBox) g2.computeBoundingBox();
    const b = g2.boundingBox, V = moodTick.v || (moodTick.v = new THREE.Vector3());
    let x0 = 9, x1 = -9, y0 = 9, y1 = -9, ok = true;
    for (let i = 0; i < 8; i++) {
      V.set(i & 1 ? b.max.x : b.min.x, i & 2 ? b.max.y : b.min.y, i & 4 ? b.max.z : b.min.z).applyMatrix4(screenMesh.matrixWorld).project(camera);
      if (V.z > 1 || V.z < -1) ok = false;
      x0 = Math.min(x0, V.x);
      x1 = Math.max(x1, V.x);
      y0 = Math.min(y0, V.y);
      y1 = Math.max(y1, V.y);
    }
    const s = document.documentElement.style, W = innerWidth, H = innerHeight;
    if (ok) {
      s.setProperty("--msx", ((x0 + x1) / 4 + 0.5) * W + "px");
      s.setProperty("--msy", (0.5 - (y0 + y1) / 4) * H + "px");
      s.setProperty("--msw", Math.max(40, (x1 - x0) / 2 * W * 0.5 * 1.9) + "px");
      s.setProperty("--msh", Math.max(30, (y1 - y0) / 2 * H * 0.5 * 2) + "px");
    }
  }
}
window.__mood = MOOD;
window.__moodChat = moodChat;
const cine = { shell: null, dust: null, dbase: null, dph: null, beams: [], halo: null, win: [], proj: null, n: 0, on: false };
function canvasTex(w, h, paint) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  paint(c.getContext("2d"), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
const CEIL_Y = qs.has("ceil") ? +qs.get("ceil") : 5.4, CEIL_SOFT = qs.has("csoft") ? +qs.get("csoft") : 1.6, CEIL_K = qs.has("ck") ? +qs.get("ck") : 0.22;
function addCeil() {
  if (CEIL_K >= 1) return;
  const ed = new SplatEdit({ rgbaBlendMode: SplatEditRgbaBlendMode.MULTIPLY, softEdge: CEIL_SOFT, sdfSmooth: 0, invert: false });
  const sdf = new SplatEditSdf({ type: SplatEditSdfType.PLANE, color: new THREE.Color(CEIL_K * 1, CEIL_K * 0.86, CEIL_K * 0.7), opacity: 1 });
  sdf.position.set(0, CEIL_Y, 0);
  sdf.rotation.x = Math.PI / 2;
  ed.add(sdf);
  splat.add(ed);
  cine.ceil = { ed, sdf };
}
async function addPlatesXL() {
  const J = await (await fetch("plates_xl/plates.json")).json(), tl = new THREE.TextureLoader(), maxA = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const sc = /hq3w7/.test(ROOM) ? "w7" : "p";
  for (const key of ["floor", "ceil"]) {
    if (qs.get("plate") && qs.get("plate") !== key && qs.get("plate") !== "both" && qs.get("plate") !== "1") continue;
    const P = J[key], g2 = new THREE.BufferGeometry(), idx = [], GR = qs.get("pgrade") !== "0" && J.grade && J.grade[sc] && J.grade[sc][key];
    g2.setAttribute("position", new THREE.Float32BufferAttribute(P.pos, 3));
    g2.setAttribute("uv", new THREE.Float32BufferAttribute(P.uv, 2));
    for (let i = 0; i < P.nu - 1; i++) for (let j = 0; j < P.nv - 1; j++) {
      const a = i * P.nv + j, b = (i + 1) * P.nv + j, c = (i + 1) * P.nv + j + 1, d = i * P.nv + j + 1;
      idx.push(a, b, c, a, c, d);
    }
    g2.setIndex(idx);
    const tex = await tl.loadAsync("plates_xl/" + P.tex);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = maxA;
    const mat = new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide, toneMapped: false, fog: false, polygonOffset: true, polygonOffsetFactor: 2, polygonOffsetUnits: 20 });
    if (GR) {
      const U = { uGain: { value: new THREE.Vector3(...GR.gain) }, uOff: { value: new THREE.Vector3(...GR.offset) }, uGam: { value: new THREE.Vector3(...GR.gamma) }, uNoise: { value: GR.noise || 0 }, uDim: { value: new THREE.Vector2(...J.dim_cm || [638, 828]) }, uFade: { value: key === "ceil" && J.fade_ceil_cm || J.fade_cm || 40 } };
      mat.onBeforeCompile = (sh) => {
        Object.assign(sh.uniforms, U);
        sh.fragmentShader = "uniform vec3 uGain; uniform vec3 uOff; uniform vec3 uGam; uniform float uNoise; uniform vec2 uDim; uniform float uFade;\n" + sh.fragmentShader.replace("#include <map_fragment>", "#include <map_fragment>\n  { vec3 c = max(uGain * diffuseColor.rgb + uOff, vec3(0.0)); c = pow(c, 1.0 / uGam); float h = fract(sin(dot(floor(vMapUv * 700.0), vec2(12.9898, 78.233))) * 43758.5453); diffuseColor.rgb = max(c * (1.0 + (h - 0.5) * 2.0 * uNoise), vec3(0.0)); float ed = min((vMapUv.x * uDim.x), min(vMapUv.y * uDim.y, (1.0 - vMapUv.y) * uDim.y)); diffuseColor.a *= smoothstep(0.0, 1.0, ed / uFade); }");
      };
      mat.customProgramCacheKey = () => "plateGrade";
      mat.transparent = true;
    }
    const m = new THREE.Mesh(g2, mat);
    m.name = "plateXL_" + key;
    m.frustumCulled = false;
    m.renderOrder = -10;
    scene.add(m);
  }
}
async function addPiano() {
  const J = await (await fetch("piano/piano.json")).json(), tl = new THREE.TextureLoader(), [U0, U1, V0, V1, HT, HB] = J.box;
  const gr = [0.34, 0.32, 0.3], M = new THREE.Matrix4(), c0 = new THREE.Vector3(...J.M[0]), c1 = new THREE.Vector3(...J.M[1]), c2 = new THREE.Vector3(...J.M[2]);
  M.makeBasis(c0, c1, c2);
  M.setPosition(new THREE.Vector3(...J.O));
  const grp = new THREE.Group();
  grp.name = "piano";
  grp.matrixAutoUpdate = false;
  grp.matrix.copy(M);
  grp.matrixWorldNeedsUpdate = true;
  const tex = async (f) => {
    const t = await tl.loadAsync("piano/" + f);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    return t;
  };
  const tTop = await tex("top.jpg"), tFr = await tex("front.jpg");
  const mk = (map, col) => {
    const m = new THREE.MeshBasicMaterial({ map: map || null, color: col || 16777215, side: THREE.DoubleSide, toneMapped: false, fog: false });
    if (map) m.color.setRGB(gr[0] * 1.5, gr[1] * 1.5, gr[2] * 1.5);
    return m;
  };
  const quad = (p, uv, mat) => {
    const g2 = new THREE.BufferGeometry();
    g2.setAttribute("position", new THREE.Float32BufferAttribute(p.flat(), 3));
    g2.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    g2.setIndex([0, 1, 2, 0, 2, 3]);
    const m = new THREE.Mesh(g2, mat);
    m.frustumCulled = false;
    grp.add(m);
    return m;
  };
  quad([[U0, V1, HT], [U0, V0, HT], [U1, V0, HT], [U1, V1, HT]], [0, 1, 1, 1, 1, 0, 0, 0], mk(tTop));
  quad([[U1, V1, HT], [U1, V0, HT], [U1, V0, HB], [U1, V1, HB]], [0, 1, 1, 1, 1, 0, 0, 0], (() => {
    const m = mk(tFr);
    m.color.multiplyScalar(0.45);
    return m;
  })());
  const dark = mk(null, 723724);
  dark.color.setRGB(8e-3, 7e-3, 7e-3);
  quad([[U0, V1, HB], [U0, V0, HB], [U0, V0, HT], [U0, V1, HT]], [0, 0, 1, 0, 1, 1, 0, 1], dark);
  quad([[U0, V1, HB], [U1, V1, HB], [U1, V1, HT], [U0, V1, HT]], [0, 0, 1, 0, 1, 1, 0, 1], dark);
  quad([[U0, V0, HB], [U1, V0, HB], [U1, V0, HT], [U0, V0, HT]], [0, 0, 1, 0, 1, 1, 0, 1], dark);
  quad([[U1, V1, HB], [U1, V0, HB], [U0, V0, HB], [U0, V1, HB]], [0, 0, 1, 0, 1, 1, 0, 1], dark);
  quad([[U0 + 2, V1 - 3, HT], [U0 + 2, V0 + 3, HT], [U0 + 6, V0 + 3, HT + 10], [U0 + 6, V1 - 3, HT + 10]], [0, 0, 1, 0, 1, 1, 0, 1], dark);
  const bar = (a, b, w = 1.5) => {
    const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), L = A.distanceTo(B), g2 = new THREE.BoxGeometry(w, w, L), m = new THREE.Mesh(g2, dark);
    m.position.copy(A).add(B).multiplyScalar(0.5);
    m.lookAt(B);
    m.frustumCulled = false;
    grp.add(m);
  };
  for (const ud of [-47, -58]) {
    bar([ud, V1 + 1, 0], [ud, V0 + 5, HB], 1.5);
    bar([ud, V0 - 1, 0], [ud, V1 - 5, HB], 1.5);
  }
  bar([-47, (V0 + V1) / 2, 28], [-58, (V0 + V1) / 2, 28], 1.6);
  grp.renderOrder = -5;
  scene.add(grp);
}
async function addWallPlate() {
  const J = await (await fetch("wall_plate/wall.json")).json(), tl = new THREE.TextureLoader();
  const tex = await tl.loadAsync("wall_plate/wall.jpg"), am = await tl.loadAsync("wall_plate/wall_a.png");
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const g2 = new THREE.BufferGeometry();
  g2.setAttribute("position", new THREE.Float32BufferAttribute(J.pos.flat(), 3));
  g2.setAttribute("uv", new THREE.Float32BufferAttribute(J.uv, 2));
  g2.setIndex([0, 1, 2, 0, 2, 3]);
  const gn = (qs.get("wgain") || "").split(",").map(Number), gr = gn.length === 3 && gn.every((x) => x > 0) ? gn : J.grade;
  const mat = new THREE.MeshBasicMaterial({ map: tex, alphaMap: am, transparent: true, side: THREE.DoubleSide, toneMapped: false, fog: false, polygonOffset: true, polygonOffsetFactor: 2, polygonOffsetUnits: 20 });
  mat.color.setRGB(gr[0], gr[1], gr[2]);
  const m = new THREE.Mesh(g2, mat);
  m.name = "wallPlate";
  m.frustumCulled = false;
  m.renderOrder = -11;
  scene.add(m);
  if (qs.get("wband") !== "0") {
    const P = J.pos.map((p) => new THREE.Vector3(...p)), dn = P[0].clone().sub(P[3]).multiplyScalar((+qs.get("wband") || 40) / 230), nrm = P[1].clone().sub(P[0]).cross(P[3].clone().sub(P[0])).normalize().multiplyScalar((+qs.get("wsl") || 40) * 0.0588 * (qs.get("wsg") === "-" ? -1 : 1)), q = [P[0].clone().add(dn).add(nrm), P[1].clone().add(dn).add(nrm), P[1], P[0]];
    const g22 = new THREE.BufferGeometry();
    g22.setAttribute("position", new THREE.Float32BufferAttribute(q.flatMap((x) => x.toArray()), 3));
    g22.setAttribute("uv", new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2));
    g22.setIndex([0, 1, 2, 0, 2, 3]);
    const m2 = new THREE.Mesh(g22, new THREE.MeshBasicMaterial({ color: new THREE.Color(qs.get("wcol") || "#241a16"), side: THREE.DoubleSide, toneMapped: false, fog: false }));
    m2.frustumCulled = false;
    m2.renderOrder = -11;
    scene.add(m2);
  }
}
function addFog() {
  const R = +(qs.get("fogr") || 30), K = +(qs.get("fogk") || 0.5), SOFT = +(qs.get("fogs") || 26);
  const ed = new SplatEdit({ rgbaBlendMode: SplatEditRgbaBlendMode.MULTIPLY, softEdge: SOFT, sdfSmooth: 0, invert: true });
  const sdf = new SplatEditSdf({ type: SplatEditSdfType.SPHERE, color: new THREE.Color(K * 1, K * 0.82, K * 0.66), opacity: 1, radius: R });
  ed.add(sdf);
  splat.add(ed);
  cine.fog = { ed, sdf };
}
async function addRoomShell() {
  const pl = await (await fetch(SHELL_DIR + "/planes.json")).json(), tl = new THREE.TextureLoader(), maxA = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const grp = new THREE.Group();
  grp.name = "roomShell";
  for (const [name, p] of Object.entries(pl.planes)) {
    const O = new THREE.Vector3(...p.origin), a = new THREE.Vector3(...p.e1).multiplyScalar(p.L1), b = new THREE.Vector3(...p.e2).multiplyScalar(p.L2);
    const v = [O, O.clone().add(a), O.clone().add(a).add(b), O.clone().add(b)];
    const g2 = new THREE.BufferGeometry();
    g2.setAttribute("position", new THREE.Float32BufferAttribute(v.flatMap((x) => x.toArray()), 3));
    g2.setAttribute("uv", new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2));
    g2.setIndex([0, 1, 2, 0, 2, 3]);
    const tex = await tl.loadAsync(SHELL_DIR + "/" + p.tex.replace(".jpg", "_s.jpg"));
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = maxA;
    tex.generateMipmaps = true;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    const m = new THREE.Mesh(g2, new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide, toneMapped: false, fog: false, polygonOffset: true, polygonOffsetFactor: 2, polygonOffsetUnits: 20 }));
    m.name = name;
    m.frustumCulled = false;
    grp.add(m);
  }
  if (qs.has("plinth")) {
    const f = pl.planes.floor, E1 = new THREE.Vector3(...f.e1), E2 = new THREE.Vector3(...f.e2), O = new THREE.Vector3(...f.origin), H = 0.07 * pl.web_per_m, T = 0.015 * pl.web_per_m;
    const mat = new THREE.MeshBasicMaterial({ color: 2829102, toneMapped: false, fog: false, depthWrite: false });
    const L1 = f.L1, L2 = f.L2, d0 = 0.645 * L2, d1 = 0.83 * L2;
    const seg = (axis, fixed, a, b, inward) => {
      const len = b - a, A = axis === "e2" ? E2 : E1, N = axis === "e2" ? E1 : E2, c = O.clone().addScaledVector(A, (a + b) / 2).addScaledVector(N, fixed + inward * T / 2);
      c.y += H / 2;
      const m = new THREE.Mesh(new THREE.BoxGeometry(axis === "e2" ? T : len, H, axis === "e2" ? len : T), mat);
      m.position.copy(c);
      m.rotation.y = Math.atan2(-E1.z, E1.x);
      m.name = "plinth";
      m.renderOrder = 1;
      m.frustumCulled = false;
      grp.add(m);
    };
    seg("e2", 0, 0, d0, 1);
    seg("e2", 0, d1, L2, 1);
    seg("e2", L1, 0, L2, -1);
    seg("e1", 0, 0, L1, 1);
    seg("e1", L2, 0, L1, -1);
  }
  scene.add(grp);
  cine.roomShell = grp;
}
function addShell() {
  const cc = new THREE.Vector3();
  meta.cams.forEach((m2) => cc.add(new THREE.Vector3(...m2.p)));
  cc.multiplyScalar(1 / meta.cams.length);
  const tex = canvasTex(4, 256, (x, w, h) => {
    const g_ = x.createLinearGradient(0, 0, 0, h);
    [[0, "#0d0807"], [0.34, "#1d130e"], [0.5, "#33241a"], [0.66, "#22160f"], [1, "#0f0a08"]].forEach(([o, c]) => g_.addColorStop(o, c));
    x.fillStyle = g_;
    x.fillRect(0, 0, w, h);
  });
  const m = new THREE.Mesh(new THREE.SphereGeometry(80, 24, 16), new THREE.MeshBasicMaterial({ map: tex, side: THREE.BackSide, depthWrite: false, fog: false }));
  m.position.copy(cc);
  m.renderOrder = -1e3;
  m.frustumCulled = false;
  scene.add(m);
  cine.shell = m;
  cine.cc = cc;
}
const BEAM_V = "varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }";
const BEAM_F = "varying vec2 vUv; uniform float uI; uniform vec3 uC; void main(){ float across = sin(3.14159 * clamp(vUv.x,0.,1.)); across = pow(across, 1.6); float along = smoothstep(0.,0.12,vUv.y) * pow(1.-vUv.y, 1.3); gl_FragColor = vec4(uC * uI * across * along, 1.0); }";
function beamMat(I, col) {
  return new THREE.ShaderMaterial({ vertexShader: BEAM_V, fragmentShader: BEAM_F, uniforms: { uI: { value: I }, uC: { value: new THREE.Color(col) } }, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false, side: THREE.DoubleSide });
}
function addCinema() {
  if (!scr || !OB.poi) return;
  const up2 = new THREE.Vector3(0, 1, 0), S = new THREE.Vector3(...OB.poi.screen), Wp = new THREE.Vector3(...OB.poi.window), cc = cine.cc;
  const I = FXL >= 2 ? 1 : 0.7;
  if (FXL >= 1) {
    const k = 2.3, Q = scr.Q.map((p) => scr.c.clone().add(p.clone().sub(scr.c).multiplyScalar(k)).addScaledVector(scr.n, -0.02));
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(Q.flatMap((p) => [p.x, p.y, p.z]), 3));
    geo.setAttribute("uv", new THREE.Float32BufferAttribute([0, 1, 1, 1, 1, 0, 0, 0], 2));
    geo.setIndex([0, 2, 1, 0, 3, 2]);
    const tx = canvasTex(128, 128, (x, w, h) => {
      const g_ = x.createRadialGradient(w / 2, h / 2, 4, w / 2, h / 2, w / 2);
      g_.addColorStop(0, "rgba(255,255,255,.55)");
      g_.addColorStop(0.5, "rgba(255,255,255,.16)");
      g_.addColorStop(1, "rgba(0,0,0,0)");
      x.fillStyle = g_;
      x.fillRect(0, 0, w, h);
    });
    const mm = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: tx, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false, opacity: 0.28 * I, side: THREE.DoubleSide, toneMapped: false }));
    mm.renderOrder = 990;
    scene.add(mm);
    cine.halo = mm;
    cine.haloI = 0.5 * I;
  }
  if (FXL < 1) return;
  const P = S.clone().add(cc.clone().sub(S).multiplyScalar(0.92)).add(new THREE.Vector3(0, 0.9, 0));
  const pos = [], kk = [], idx = [];
  pos.push(P.x, P.y, P.z);
  kk.push(0);
  scr.Q.forEach((q) => {
    pos.push(q.x, q.y, q.z);
    kk.push(1);
  });
  idx.push(0, 1, 2, 0, 2, 3, 0, 3, 4, 0, 4, 1);
  const pg = new THREE.BufferGeometry();
  pg.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  pg.setAttribute("k", new THREE.Float32BufferAttribute(kk, 1));
  pg.setIndex(idx);
  const pm = new THREE.ShaderMaterial({ vertexShader: "attribute float k; varying float vk; void main(){ vk = k; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }", fragmentShader: "varying float vk; uniform float uI; void main(){ float a = pow(vk, 2.2) * uI; gl_FragColor = vec4(vec3(.62,.72,.95) * a, 1.0); }", uniforms: { uI: { value: 0.12 * I } }, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false, side: THREE.DoubleSide });
  const pmesh = new THREE.Mesh(pg, pm);
  pmesh.renderOrder = 980;
  pmesh.frustumCulled = false;
  pmesh.visible = qs.has("beam");
  (window.__live = window.__live || {}).beam = (on) => {
    pmesh.visible = !!on;
  };
  scene.add(pmesh);
  cine.proj = pmesh;
  cine.P = P;
  const D = cc.clone().sub(Wp);
  D.y -= Math.abs(D.length()) * 0.28;
  D.normalize();
  cine.D = D;
  cine.Wp = Wp;
  if (FXL >= 2 && QUAL !== "low") {
    const lat = new THREE.Vector3().crossVectors(D, up2).normalize(), thick = new THREE.Vector3().crossVectors(D, lat).normalize();
    for (let i = 0; i < 4; i++) {
      const roll = i * Math.PI / 4 + 0.2, ax = lat.clone().multiplyScalar(Math.cos(roll)).addScaledVector(thick, Math.sin(roll));
      const off = lat.clone().multiplyScalar((i - 1.5) * 0.9), B = Wp.clone().add(off), E = B.clone().addScaledVector(D, 15);
      const w0 = 1.1, w1 = 2.6, q = [B.clone().addScaledVector(ax, -w0), B.clone().addScaledVector(ax, w0), E.clone().addScaledVector(ax, w1), E.clone().addScaledVector(ax, -w1)];
      const g2 = new THREE.BufferGeometry();
      g2.setAttribute("position", new THREE.Float32BufferAttribute(q.flatMap((p) => [p.x, p.y, p.z]), 3));
      g2.setAttribute("uv", new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2));
      g2.setIndex([0, 1, 2, 0, 2, 3]);
      const mt = beamMat(0.1, 16763018), ms = new THREE.Mesh(g2, mt);
      ms.renderOrder = 970;
      ms.frustumCulled = false;
      scene.add(ms);
      cine.beams.push(ms);
    }
  }
  const N = FXL >= 2 ? QUAL === "low" ? 150 : 420 : QUAL === "low" ? 120 : 220;
  const base = new Float32Array(N * 3), ph = new Float32Array(N * 4);
  for (let i = 0; i < N; i++) {
    let p;
    if (i % 2 === 0 || FXL < 2) {
      const t = 0.15 + Math.random() * 0.85, u = Math.random(), v = Math.random();
      const bq = scr.Q[0].clone().lerp(scr.Q[1], u), bq2 = scr.Q[3].clone().lerp(scr.Q[2], u), qq = bq.lerp(bq2, v);
      p = P.clone().lerp(qq, t);
    } else {
      const t = Math.random(), r = 0.2 + t * 2, a2 = Math.random() * Math.PI * 2;
      const lat = new THREE.Vector3().crossVectors(D, up2).normalize(), th2 = new THREE.Vector3().crossVectors(D, lat).normalize();
      p = Wp.clone().addScaledVector(D, t * 14).addScaledVector(lat, Math.cos(a2) * r * Math.random() * 1.6).addScaledVector(th2, Math.sin(a2) * r * Math.random());
    }
    base[i * 3] = p.x;
    base[i * 3 + 1] = p.y;
    base[i * 3 + 2] = p.z;
    ph[i * 4] = Math.random() * 6.28;
    ph[i * 4 + 1] = Math.random() * 6.28;
    ph[i * 4 + 2] = 0.05 + Math.random() * 0.12;
    ph[i * 4 + 3] = 0.06 + Math.random() * 0.14;
  }
  const dg = new THREE.BufferGeometry();
  dg.setAttribute("position", new THREE.BufferAttribute(new Float32Array(base), 3));
  const dtex = canvasTex(32, 32, (x, w, h) => {
    const g_ = x.createRadialGradient(16, 16, 0, 16, 16, 16);
    g_.addColorStop(0, "rgba(255,235,200,1)");
    g_.addColorStop(0.4, "rgba(255,215,160,.45)");
    g_.addColorStop(1, "rgba(255,200,140,0)");
    x.fillStyle = g_;
    x.fillRect(0, 0, w, h);
  });
  const dm = new THREE.PointsMaterial({ map: dtex, size: 0.06, sizeAttenuation: true, transparent: true, opacity: 0.7, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false, color: 16769716 });
  const pts = new THREE.Points(dg, dm);
  pts.visible = qs.has("dust");
  (window.__live = window.__live || {}).dust = (on) => {
    pts.visible = !!on;
  };
  pts.renderOrder = 975;
  pts.frustumCulled = false;
  scene.add(pts);
  cine.dust = pts;
  cine.dbase = base;
  cine.dph = ph;
  cine.n = N;
  cine.on = true;
}
function addAtlasLight() {
  if (FXL < 2 || QUAL === "low") return;
  const up2 = new THREE.Vector3(0, 1, 0), Wp = new THREE.Vector3(24.7, 1.975, 0.55), cc = new THREE.Vector3();
  meta.cams.forEach((m) => cc.add(new THREE.Vector3(...m.p)));
  cc.multiplyScalar(1 / meta.cams.length);
  const D = cc.clone().sub(Wp);
  D.y -= Math.abs(D.length()) * 0.28;
  D.normalize();
  cine.D = D;
  cine.Wp = Wp;
  cine.cc = cc;
  const lat = new THREE.Vector3().crossVectors(D, up2).normalize(), thick = new THREE.Vector3().crossVectors(D, lat).normalize(), live = window.__live = window.__live || {}, BQ = qs.get("beam") === "1", DQ = qs.get("dust") === "1";
  cine.uB = BQ;
  cine.uD = DQ;
  for (let i = 0; i < 4; i++) {
    const roll = i * Math.PI / 4 + 0.2, ax = lat.clone().multiplyScalar(Math.cos(roll)).addScaledVector(thick, Math.sin(roll));
    const off = lat.clone().multiplyScalar((i - 1.5) * 0.9), B = Wp.clone().add(off), E = B.clone().addScaledVector(D, 15);
    const w0 = 1.1, w1 = 2.6, q = [B.clone().addScaledVector(ax, -w0), B.clone().addScaledVector(ax, w0), E.clone().addScaledVector(ax, w1), E.clone().addScaledVector(ax, -w1)];
    const g2 = new THREE.BufferGeometry();
    g2.setAttribute("position", new THREE.Float32BufferAttribute(q.flatMap((p) => [p.x, p.y, p.z]), 3));
    g2.setAttribute("uv", new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2));
    g2.setIndex([0, 1, 2, 0, 2, 3]);
    const ms = new THREE.Mesh(g2, beamMat(0.24, 16763018));
    ms.renderOrder = 970;
    ms.frustumCulled = false;
    ms.visible = BQ;
    cine.bI = 0.24;
    scene.add(ms);
    cine.beams.push(ms);
  }
  const N = 260, base = new Float32Array(N * 3), ph = new Float32Array(N * 4);
  for (let i = 0; i < N; i++) {
    const t = Math.random(), r = 0.2 + t * 2, a2 = Math.random() * Math.PI * 2, p = Wp.clone().addScaledVector(D, t * 14).addScaledVector(lat, Math.cos(a2) * r * Math.random() * 1.6).addScaledVector(thick, Math.sin(a2) * r * Math.random());
    base[i * 3] = p.x;
    base[i * 3 + 1] = p.y;
    base[i * 3 + 2] = p.z;
    ph[i * 4] = Math.random() * 6.28;
    ph[i * 4 + 1] = Math.random() * 6.28;
    ph[i * 4 + 2] = 0.05 + Math.random() * 0.12;
    ph[i * 4 + 3] = 0.06 + Math.random() * 0.14;
  }
  const dg = new THREE.BufferGeometry();
  dg.setAttribute("position", new THREE.BufferAttribute(new Float32Array(base), 3));
  const dtex = canvasTex(32, 32, (x, w, h) => {
    const g_ = x.createRadialGradient(16, 16, 0, 16, 16, 16);
    g_.addColorStop(0, "rgba(255,235,200,1)");
    g_.addColorStop(0.4, "rgba(255,215,160,.45)");
    g_.addColorStop(1, "rgba(255,200,140,0)");
    x.fillStyle = g_;
    x.fillRect(0, 0, w, h);
  });
  const pts = new THREE.Points(dg, new THREE.PointsMaterial({ map: dtex, size: 0.1, sizeAttenuation: true, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false, color: 16769716 }));
  pts.visible = DQ;
  pts.renderOrder = 975;
  pts.frustumCulled = false;
  scene.add(pts);
  cine.dust = pts;
  cine.dbase = base;
  cine.dph = ph;
  cine.n = N;
  cine.on = true;
  live.beam = (on) => {
    cine.uB = !!on;
    cine.beams.forEach((m) => {
      m.visible = !!on && !(window.__vechir && window.__vechir.v > 0.3);
    });
  };
  live.dust = (on) => {
    cine.uD = !!on;
    pts.visible = !!on && !(window.__vechir && window.__vechir.v > 0.3);
  };
}
function haloSync(now) {
  if (!cine.halo || !outc || now - (haloSync.t || 0) < 2e3) return;
  haloSync.t = now;
  if (!haloSync.c) {
    haloSync.c = document.createElement("canvas");
    haloSync.c.width = 8;
    haloSync.c.height = 5;
    haloSync.x = haloSync.c.getContext("2d", { willReadFrequently: true });
  }
  try {
    haloSync.x.drawImage(outc, 0, 0, 8, 5);
    const d = haloSync.x.getImageData(0, 0, 8, 5).data;
    let r = 0, g_ = 0, b = 0;
    for (let i = 0; i < d.length; i += 4) {
      r += d[i];
      g_ += d[i + 1];
      b += d[i + 2];
    }
    const n_ = d.length / 4 * 255, lum = (r + g_ + b) / 3 / n_;
    const tgt = new THREE.Color(Math.min(1, r / n_ * 3.2 + 0.2), Math.min(1, g_ / n_ * 3.2 + 0.17), Math.min(1, b / n_ * 3.2 + 0.12));
    cine.halo.material.color.lerp(tgt, 0.5);
    cine.halo.material.opacity = (cine.haloI || 0.2) * (0.8 + Math.min(1.6, lum * 4));
  } catch {
  }
}
function cineTick(dt, now) {
  if (!cine.on || AQD.off) return;
  haloSync(now);
  const t = now / 1e3, a = cine.dust.geometry.attributes.position.array, b = cine.dbase, p = cine.dph;
  for (let i = 0; i < cine.n; i++) {
    const q = i * 4, am = p[q + 2];
    a[i * 3] = b[i * 3] + Math.sin(t * p[q + 3] + p[q]) * am;
    a[i * 3 + 1] = b[i * 3 + 1] + Math.sin(t * p[q + 3] * 0.8 + p[q + 1]) * am * 0.7 - t * 0.01 * (1 + p[q + 3]) % 0.3;
    a[i * 3 + 2] = b[i * 3 + 2] + Math.cos(t * p[q + 3] + p[q + 1]) * am;
  }
  cine.dust.geometry.attributes.position.needsUpdate = true;
  if (cine.uB !== void 0) {
    const nt = !!(window.__vechir && window.__vechir.v > 0.3);
    cine.beams.forEach((m) => {
      m.visible = cine.uB && !nt;
    });
    if (cine.uD !== void 0) cine.dust.visible = cine.uD && !nt;
  }
  const fl = 1 + 0.06 * Math.sin(t * 0.7) + 0.03 * Math.sin(t * 2.3);
  cine.beams.forEach((m, i) => {
    m.material.uniforms.uI.value = (cine.bI || 0.1) * fl * (0.8 + 0.2 * Math.sin(t * 0.4 + i));
  });
}
let t0 = performance.now(), tPrev = t0, tcFrames = 0;
const poseEl = $("#poseo");
let FPSV = !OBS && qs.get("fps") && qs.get("fps") !== "0" ? (() => {
  const e = document.createElement("div");
  e.id = "fpsv";
  e.style.cssText = "position:fixed;right:8px;top:8px;z-index:60;font:600 12px/1 ui-monospace,Menlo,monospace;color:#9f9;background:rgba(0,0,0,.55);padding:3px 6px;border-radius:4px;pointer-events:none";
  e.textContent = "-- fps";
  document.body.appendChild(e);
  return e;
})() : null;
if (SAFE) {
  const el = document.createElement("div");
  el.id = "safez";
  el.style.cssText = `position:fixed;z-index:3;pointer-events:none;left:${SAFE[0] * 100}%;top:${SAFE[1] * 100}%;width:${SAFE[2] * 100}%;height:${SAFE[3] * 100}%;background:radial-gradient(closest-side,rgba(18,12,11,.34),rgba(18,12,11,0));`;
  document.body.append(el);
}
{
  const L = window.__live = window.__live || {};
  L.qs = (n, v) => {
    if (v == null) qs.delete(n);
    else qs.set(n, v);
  };
  L.noavatar = (on) => {
    L.qs("noavatar", on ? "1" : null);
    CARDI.t = 0;
    if (!on) cardLoad(true);
    chat.dirty = true;
  };
  L.fps = (on) => {
    let e = document.getElementById("fpsv");
    if (on && !e) {
      e = document.createElement("div");
      e.id = "fpsv";
      e.style.cssText = "position:fixed;right:8px;top:8px;z-index:60;font:600 12px/1 ui-monospace,Menlo,monospace;color:#9f9;background:rgba(0,0,0,.55);padding:3px 6px;border-radius:4px;pointer-events:none";
      e.textContent = "-- fps";
      document.body.appendChild(e);
    }
    if (!on && e) e.remove();
    FPSV = on ? e : null;
  };
  L.safe = (on) => {
    let e = document.getElementById("safez");
    if (on && !e) {
      e = document.createElement("div");
      e.id = "safez";
      e.style.cssText = "position:fixed;z-index:3;pointer-events:none;left:5%;top:5%;width:90%;height:90%;background:radial-gradient(closest-side,rgba(18,12,11,.34),rgba(18,12,11,0));";
      document.body.append(e);
    }
    if (!on && e) e.remove();
  };
}
let frames = 0, fpsT = performance.now();
window.__fps = 0;
function restartIntro() {
  if (!intro) return;
  flying = true;
  introT = 0;
  html.classList.add("flying");
  html.classList.remove("signoff-in");
}
setInterval(() => {
  if (document.hidden && chat.buf && chat.buf.length) {
    const B = chat.buf.splice(0, 60);
    for (const ln of B) {
      try {
        onLine(ln);
      } catch (e) {
      }
    }
  }
}, 250);
function tick(now, noloop) {
  if (noloop !== 1 && !tick.manual) requestAnimationFrame(tick);
  if (PAUSE.on && noloop !== 1) return;
  if (document.hidden && !OBS && qs.get("efir") !== "1" && noloop !== 1) return;
  const fcap = noloop !== 1 ? fpsCap() : 0;
  if (fcap) {
    if (now - (tick.lr || 0) < (fcap >= 60 ? 15.5 : 1e3 / fcap - 4)) return;
    tick.lr = now;
  }
  if (now - tPrev > 500) tPrev = now - 16;
  if (chat.buf && chat.buf.length && noloop !== 1) {
    for (let q = 0; q < 6 && chat.buf.length; q++) onLine(chat.buf.shift());
    chat.scroll = Math.min(chat.scroll, 4 * LH);
  }
  const dtR = (now - tPrev) / 1e3, dt = Math.min(0.05, dtR);
  tPrev = now;
  let dtF = dt;
  moodTick(now);
  frames++;
  if (now - fpsT > 1e3) {
    window.__fps = Math.round(frames * 1e3 / (now - fpsT));
    frames = 0;
    fpsT = now;
    if (FPSV) FPSV.textContent = window.__fps + " fps";
  }
  if (!splat) return;
  if (window.__pgf && noloop !== 1 && (MOT.off || now - MOT.mv >= 600)) window.__pgf(now);
  if (D1P) {
    if (!dron1Step(dt)) dron1Stop(true);
  } else if (autoMode) {
    obsStep(dt, now);
  } else if (flying) {
    introT += dt;
    const u = Math.min(1, introT / introDur);
    const s = sampleIntro(intro.k32f ? u : easeIO(u));
    clampBox(s);
    introV = intro.k32f && dt > 1e-4 && introT > dt ? { x: (s.x - cur.x) / dt, y: (s.y - cur.y) / dt, z: (s.z - cur.z) / dt, yaw: (s.yaw - cur.yaw) / dt, pitch: (s.pitch - cur.pitch) / dt } : null;
    Object.assign(cam, s);
    Object.assign(cur, s);
    if (u >= 1) {
      flying = false;
      introV = null;
      html.classList.remove("flying");
      startAuto();
      if (intro.T && autoMode && OB.retFrom) OB.retFrom.T = intro.T;
    }
  } else {
    dtF = Math.max(dt, Math.min(0.15, dtR));
    for (let q = dtF; q > 1e-4; q -= 0.05) flyStep(Math.min(0.05, q));
    const k = 1 - Math.exp(-dt * 9);
    cur.x = cam.x;
    cur.y = cam.y;
    cur.z = cam.z;
    focusNudge(cam, dt);
    if (!OBS && OB.ready && !dirMode && !qs.has("cam") && !qs.has("pose") && !AT1 && now - lastInput > 2e4 && !keys.size && !stick.L && !stick.R && !ptrs.size) startAuto();
    const Lk = clampLook(cam);
    if (Lk) {
      const kb = 1 - Math.exp(-dt * 7);
      cam.yaw += (Lk.yaw - cam.yaw) * kb;
      cam.pitch += (Lk.pitch - cam.pitch) * kb;
    }
    cur.yaw += (cam.yaw - cur.yaw) * k;
    cur.pitch += (cam.pitch - cur.pitch) * k;
  }
  if (tick.am !== autoMode) {
    tick.am = autoMode;
    html.classList.toggle("auto", autoMode);
  }
  if (qs.has("razm") && !window.__razmOn) {
    window.__razmOn = 1;
    import("./razm3d.js?v=7").then((m) => m.initRazm());
  }
  if (!monLoading && scene && qs.has("mon")) monLoading = import("./monitors.js").then((m) => {
    MON = m.createMonitors({ THREE, scene, camera });
    window.__mon = MON;
  }).catch((e) => console.warn("monitors", e));
  if (MON) {
    if (GIFT && now - monStatT > 250) {
      monStatT = now;
      const s = GIFT.api.state();
      MON.setStats({ opened: s.count, need: s.need, greets: s.cards, phase: s.phase === "wall" || s.phase === "studio" ? "відкрито" : s.count >= s.need ? "на місці" : "у дорозі" });
    }
    MON.update(dt, now);
  }
  if (GIFT) {
    if (OUT.on && GIFT.api.release) GIFT.api.release(1500);
    const gp0 = GIFT.tick(dt, now), gp = window.__kamStop && window.__kamStop.holding() ? null : gp0;
    if (gp) {
      Object.assign(cam, { x: gp.x, y: gp.y, z: gp.z, yaw: gp.yaw, pitch: gp.pitch });
      Object.assign(cur, cam);
      vel.x = vel.y = vel.z = 0;
      GFOV = gp.fov;
      GIFT_ON = true;
    } else if (GIFT_ON) {
      GIFT_ON = false;
      if (GFOV != null) OB.fovS = GFOV - baseVfov;
      GFOV = null;
      if (autoMode) {
        OB.retFrom = { x: cur.x, y: cur.y, z: cur.z, yaw: cur.yaw, pitch: cur.pitch };
        OB.retT = 0;
        OB.sm = null;
      }
    }
  }
  chatTick(now);
  fxStep(dt);
  cineTick(dt, now);
  camVelStep(dtF);
  if (window.__monFrame) window.__monFrame(dtF);
  if (window.__kamStop) window.__kamStop.frame(dtF);
  applyCam(cur);
  motTick(now);
  if (cine.fog) cine.fog.sdf.position.copy(camera.position);
  if (frames % 4 === 0) {
    if (dirMode) poseEl.textContent = `x ${cur.x.toFixed(2)}  y ${cur.y.toFixed(2)}  z ${cur.z.toFixed(2)}
рискання ${(cur.yaw * 57.2958).toFixed(0)}°  нахил ${(cur.pitch * 57.2958).toFixed(0)}°`;
  }
  try {
    window.__nyTick?.(dt, now);
    window.__politTick?.(dt, now);
  } catch (e) {
    if (!tick.we) {
      tick.we = 1;
      console.warn("nyTick", e);
    }
  }
  renderer.render(scene, camera);
}
(async function boot() {
  try {
    layout();
    setPct(0);
    {
      const lt = qs.get("loadtest");
      if (lt) {
        if (lt === "err") {
          fail("Не вдалось завантажити кімнату");
        } else {
          const n = lt === "slow" ? 40 : +lt || 0;
          if (n < 85) ldSplat(n / 85 * 46 * 1048576, 46 * 1048576);
          else setPct(n, "Розставляємо вікно, гірлянду й сніг");
          if (lt === "slow") {
            LD.t -= 13e3;
            const sl = $("#ldslow");
            if (sl) sl.hidden = false;
          }
          LD.freeze = true;
        }
        await new Promise(() => {
        });
      }
    }
    const getJ = (u) => fetch(u).then((r) => {
      if (!r.ok) throw new Error(u);
      return r.json();
    });
    const metaP = getJ(META).catch(() => new Promise((z) => setTimeout(z, 700)).then(() => getJ(META))).catch(() => {
      if (!/room_at1ecv9/.test(ROOM)) throw 0;
      return getJ("room_at1ecv9_high_clean8.meta.json");
    }).catch(() => getJ("room.meta.json"));
    const FULL = !SHELL_ON;
    const FURN = `shell/room_${OBS || qs.has("q") ? QUAL : "high"}_furn.splat`;
    const STUB = new Uint8Array(32);
    STUB.set([255, 128, 128, 128], 28);
    let bytes = FULL || qs.has("furn") ? await fetchProgress(FULL ? ROOM : FURN, (f, got, tot) => ldSplat(got, tot)) : STUB;
    meta = await metaP;
    if (/room_at1ecv9/.test(ROOM) && !(Array.isArray(meta.screen_corners) && meta.screen_corners.length === 4)) {
      console.warn("meta: кути полотна запасні");
      meta.screen_corners = [[23.3505, 6.2047, 13.1902], [6.0073, 6.0984, 18.9538], [5.9939, -4.1647, 18.9271], [23.4134, -4.0845, 13.138]];
      meta.screen_grow = 1.002;
    }
    setPct(85, "Готуємо кімнату…");
    if (!FULL) {
      try {
        await addRoomShell();
      } catch (err) {
        console.warn("shell", err);
      }
    }
    try {
      await (await import("./brand.js")).initBrand({ scene, THREE, camera, renderer, canvas, qs });
    } catch (err) {
      console.warn("brand", err);
    }
    let goboBuf = null;
    if (FULL && qs.get("gobo") !== "0" && ROOM_EXT === "splat" && /room_at1ecv9/.test(ROOM) && bytes.length % 32 === 0) {
      try {
        goboBuf = extractGobo(bytes);
      } catch (err) {
        console.warn("gobo", err);
      }
    }
    splat = new SplatMesh({ fileBytes: bytes, fileType: (FULL || qs.has("furn")) && FULL ? ROOM_EXT : "splat" });
    if (qs.get("nosplat") !== "1") scene.add(splat);
    await splat.initialized;
    if (goboBuf) {
      try {
        const gm = new SplatMesh({ fileBytes: goboBuf.bytes, fileType: "splat" });
        gm.position.copy(splat.position);
        gm.quaternion.copy(splat.quaternion);
        gm.scale.copy(splat.scale);
        gm.name = "gobo";
        scene.add(gm);
        await gm.initialized;
        window.__goboMesh = gm;
        window.__goboInfo = goboBuf.info;
      } catch (err) {
        console.warn("gobo mesh", err);
      }
    }
    bytes = null;
    goboBuf = null;
    setPct(86, "Розставляємо вікно, гірлянду й сніг");
    try {
      if (!AT1) addCeil();
    } catch (err) {
      console.warn("ceil", err);
    }
    try {
      if (FULL && (!AT1 || qs.get("fog") === "1") && qs.get("fog") !== "0") addFog();
    } catch (err) {
      console.warn("fog", err);
    }
    try {
      if (FULL && /hq3p|hq3w7/.test(ROOM) && qs.get("plate") !== "0") await addPlatesXL();
    } catch (err) {
      console.warn("platesXL", err);
    }
    try {
      if (FULL && qs.get("wall") !== "0" && (qs.get("wall") === "1" || /_hq3pw/.test(ROOM))) await addWallPlate();
    } catch (err) {
      console.warn("wallPlate", err);
    }
    try {
      if (FULL && (!AT1 || qs.get("piano") === "1") && qs.get("piano") !== "0") await addPiano();
    } catch (err) {
      console.warn("piano", err);
    }
    if (qs.get("door3d") !== "0" && (!AT1 || qs.get("door3d") === "1")) window.__doorReady = import("./door3d.js").then((m) => m.createDoor3d({ THREE, scene, qs })).catch((err) => {
      console.warn("door3d", err);
      return null;
    });
    if (!AT1) addShell();
    await addScreen();
    try {
      await loadObs();
    } catch (err) {
      console.warn("obs", err);
    }
    try {
      if (!AT1) addCinema();
    } catch (err) {
      console.warn("cinema", err);
    }
    try {
      if (AT1) addAtlasLight();
    } catch (err) {
      console.warn("atlasLight", err);
    }
    intro = buildIntro();
    tp = meta.cams.map((c) => c.p);
    tf = meta.cams.map((c) => {
      const v = new THREE.Vector3(0, 0, -1).applyQuaternion(new THREE.Quaternion(...c.q));
      return [v.x, v.y, v.z];
    });
    const s0 = sampleIntro(0);
    Object.assign(cam, s0);
    Object.assign(cur, s0);
    applyCam(cur);
    if (qs.has("cam")) {
      const i = +qs.get("cam"), c = meta.cams[i];
      const yp = yawPitchFromQuat(new THREE.Quaternion(...c.q));
      Object.assign(cam, { x: c.p[0], y: c.p[1], z: c.p[2], yaw: yp.yaw, pitch: yp.pitch });
      Object.assign(cur, cam);
    }
    if (qs.has("pose")) {
      const v = qs.get("pose").split(",").map(Number);
      if (v.length >= 4 && v.slice(0, 4).every(Number.isFinite)) Object.assign(cam, { x: v[0], y: v[1], z: v[2], yaw: v[3] * Math.PI / 180, pitch: (v[4] || 0) * Math.PI / 180 });
      Object.assign(cur, cam);
    }
    if (qs.has("fov")) {
      vfovDir = +qs.get("fov");
      $("#fov").value = vfovDir;
      $("#fovo").textContent = Math.round(vfovDir) + "°";
    }
    if (qs.get("dir") === "1") setDir(true);
    if (OBS && OB.ready) {
      const s = apAt(0);
      Object.assign(cam, s);
      Object.assign(cur, s);
      applyCam(cur);
    }
    requestAnimationFrame(tick);
    await new Promise((r) => setTimeout(r, 350));
    initHud();
    if (AT1) await loadSurf();
    window.__chatHooks = window.__chatHooks || [];
    {
      const ctx = { scene, THREE, camera, renderer, qs, OBS, meta };
      window.__ctx = ctx;
      import("./kam_stop.js?v=2412_k32g").then((m) => m.initKamStop(ctx, { api: dron1Api })).catch((e) => console.warn("kam_stop", e));
      (qs.get("snow") === "v21" ? import("./ny.js") : import("./ny_v26.js?v=2412_k32j")).then((m) => m.initNy(ctx)).catch((e) => console.warn("ny", e));
      import("./kut.js?v=8").then((m) => m.initKut(ctx)).catch((e) => console.warn("kut", e));
      if (qs.get("vikno20") !== "0") import("./vikno20.js?v=2312_k32f").then((m) => m.initVikno20(ctx)).catch((e) => console.warn("vikno20", e));
      if (qs.get("stina") === "1") import("./stina1.js?v=1").then((m) => m.initStina(ctx)).catch((e) => console.warn("stina", e));
      import("./polit.js?v=2312_k32f").then((m) => m.initPolit(ctx)).catch((e) => console.warn("polit", e));
      import("./lampa.js?v=3").then((m) => m.initLampa({ THREE, scene, qs, room: ROOM })).catch((e) => console.warn("lampa", e));
      if (qs.get("ekrany") !== "0") import("./ekrany.js?v=2412_k32j").then((m) => m.initEkrany({ THREE, scene, camera, renderer, splat, SplatEdit, SplatEditSdf, SplatEditSdfType, SplatEditRgbaBlendMode, qs })).catch((e) => console.warn("ekrany", e));
      if (qs.get("koridor") !== "0") import("./koridor.js?v=2312_k32f").then((m) => m.initKoridor({ THREE, scene, splat, SplatEdit, SplatEditSdf, SplatEditSdfType, SplatEditRgbaBlendMode, qs })).catch((e) => console.warn("koridor", e));
      import("./linza.js?v=2312_k32f").then((m) => {
        const lt = m.initLinza({ scene, THREE, camera, meta: ctx.meta });
        if (lt) {
          const ll = () => {
            requestAnimationFrame(ll);
            if (!document.hidden) lt();
          };
          ll();
        }
      }).catch((e) => console.warn("linza", e));
      import("./kolizia.js?v=2412_k32g").then((m) => m.initKolizia()).catch((e) => console.warn("kolizia", e));
      import("./chat_ny.js?v=2412_k32i").then((m) => m.initChatNy(ctx)).catch((e) => console.warn("chat_ny", e));
      import("./testpanel.js?v=2412_k32g").then((m) => m.initTestpanel()).catch((e) => console.warn("testpanel", e));
      if (qs.get("monc") !== "0") import("./monitor_cmd.js?v=2412_k32j").then((m) => m.initMonitor(ctx, { api: dron1Api, ef2aim: EF2AIM })).catch((e) => console.warn("monitor_cmd", e));
      import("./keruvannia.js?v=2412_k32i").then((m) => m.initKeruvannia(ctx)).catch((e) => console.warn("keruvannia", e));
      if (qs.get("efir") === "1") import("./efir.js?v=2412_k32i").then((m) => m.initEfir(ctx)).catch((e) => console.warn("efir", e));
      import("./vikno.js?v=2212_k32e3").then((m) => m.initVikno(ctx)).catch((e) => console.warn("vikno", e));
      import("./fishky.js?v=2312_k32f").then((m) => m.initFishky(ctx)).catch((e) => console.warn("fishky", e));
      import("./svitlo_glow.js?v=4").then((m) => m.initSvitloGlow(ctx)).catch((e) => console.warn("svitlo_glow", e));
    }
    if (qs.get("vidsvit") !== "0") import("./vikno_vidsvit.js?v=2312_krai2").then((m) => m.initVidsvit({ THREE, splat, SplatEdit, SplatEditSdf, SplatEditSdfType, SplatEditRgbaBlendMode, qs })).catch((e) => console.warn("vidsvit", e));
    if (qs.get("krai") !== "0") import("./krai.js?v=2312_k32f").then((m) => m.initKrai({ THREE, scene, renderer, splat, SplatEdit, SplatEditSdf, SplatEditSdfType, SplatEditRgbaBlendMode, qs, lite: QUAL === "low" || matchMedia("(pointer:coarse)").matches })).catch((e) => console.warn("krai", e));
    if (qs.get("chystka") !== "0") import("./chystka.js?v=2").then((m) => m.initChystka({ THREE, splat, SplatEdit, SplatEditSdf, SplatEditSdfType, SplatEditRgbaBlendMode, qs })).catch((e) => console.warn("chystka", e));
    if (qs.get("dron") !== "0") import("./dron.js?v=0912b").then(async (m) => {
      await m.initDron({ scene, THREE, camera, qs, OBS, meta, home: { x: cur.x, y: cur.y, z: cur.z, yaw: cur.yaw, pitch: cur.pitch }, api: dron1Api });
      DRON1 = m;
    }).catch((err) => console.warn("dron", err));
    (window.__live = window.__live || {}).neytanLoad = () => import("./neytan.js?v=2412_k32g").then((m) => m.initNeytan({ scene, THREE, camera, renderer, qs })).catch((err) => console.warn("neytan", err));
    if (qs.get("neytan") !== "0") (qs.get("neytan") === "1" ? import("./neytan_stary.js") : import("./neytan.js?v=2412_k32g")).then((m) => m.initNeytan({ scene, THREE, camera, renderer, qs })).catch((err) => console.warn("neytan", err));
    if (GIFTQ) giftEnsure().then((g2) => {
      if (g2) g2.api.start();
    });
    if (qs.get("stres") === "1") window.__onLine = onLine;
    window.__chat = chat;
    {
      const h = $("#hint");
      if (OBS || qs.get("efir") === "1" || qs.has("pose")) {
        h.style.display = "none";
      } else {
        let shown = true, lastAct = performance.now(), tm = 0;
        const hide = () => {
          if (shown) {
            h.style.opacity = 0;
            shown = false;
          }
          clearTimeout(tm);
        };
        const show = () => {
          h.style.opacity = 0.85;
          shown = true;
          clearTimeout(tm);
          tm = setTimeout(hide, 8e3);
        };
        tm = setTimeout(hide, 8e3);
        for (const ev of ["pointermove", "pointerdown", "keydown", "wheel", "touchstart"]) addEventListener(ev, () => {
          lastAct = performance.now();
          hide();
        }, { passive: true });
        setInterval(() => {
          if (!shown && performance.now() - lastAct > 6e4) show();
        }, 5e3);
      }
    }
    $("#hint").textContent = coarse ? "лівий стік — рух · правий — погляд" : "Мишка — огляд, WASD — рух";
    window.__app = { screenMesh, cine, OB, setOutro, anchorOn, scr: () => scr, fx, vel, stick, keys, seek: (t) => {
      flying = true;
      introT = t;
      tick(performance.now(), 1);
    }, THREE, camera, cam, cur, meta, saveFrame, copyPose, setDir, restartIntro, spark, splat, scene, renderer, intro: () => ({ flying, introT }), tickAt: (n) => tick(n, 1), manual: (b) => {
      tick.manual = !!b;
    }, setPose: (x, y, z, yawDeg, pitchDeg) => {
      Object.assign(cam, { x, y, z, yaw: yawDeg * Math.PI / 180, pitch: (pitchDeg || 0) * Math.PI / 180 });
      Object.assign(cur, cam);
    } };
    import("./exitui.js?v=2312_k32f").then((m) => m.initExitUi({ qs, OBS, html })).catch((e) => console.warn("exitui", e));
    if (AUTOQ) import("./autoq.js").then((m) => m.initAutoq({ ROOM, qs })).catch((e) => console.warn("autoq", e));
    if (qs.get("fastready") !== "1") {
      const t02 = performance.now(), nap = (t) => new Promise((r) => setTimeout(r, t));
      setPct(86, "Розставляємо вікно, гірлянду й сніг");
      const need = ["__ny", "__fishky"];
      if (qs.get("vikno20") !== "0") need.push("__vikno20");
      if (qs.get("koridor") !== "0") need.push("__koridor");
      let n = -1, q = performance.now();
      performance.setResourceTimingBufferSize(2e3);
      while (performance.now() - t02 < 14e3) {
        setPct(86 + 13 * need.filter((g2) => window[g2]).length / need.length);
        const k = performance.getEntriesByType("resource").length;
        if (k !== n || need.some((g2) => !window[g2])) {
          n = k;
          q = performance.now();
        } else if (performance.now() - q > 700) break;
        await nap(100);
      }
      window.__loadMs = Math.round(performance.now() - t02);
    }
    setPct(100, "Готово");
    html.classList.add("ready");
    setTimeout(() => html.classList.add("words-in"), 900);
    const skipIntro = OBS || GIFTQ || qs.has("cam") || qs.has("pose") || qs.get("nointro") === "1" || dirMode;
    if (skipIntro) {
      html.classList.add("words-in", "signoff-in");
    } else {
      introDur = +(qs.get("dur") || intro.dur || meta.intro?.dur || 7);
      START.whenOpen.then(() => setTimeout(() => {
        restartIntro();
      }, 700));
    }
    START.whenOpen.then(() => warnSlow());
  } catch (err) {
    console.error(err);
    fail("Не вдалось завантажити кімнату");
  }
})();
