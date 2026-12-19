const qs = new URLSearchParams(location.search);
if (qs.get("pokaz") === "1") {
  qs.set("nointro", "1");
  if (!qs.has("start")) qs.set("start", "0");
}
const AMB = "#e9a23b", PAPER = "#f0e4cf", DARK = "#150d0a";
function probeGpu() {
  let r = "", v = "", ok = false;
  try {
    const c = document.createElement("canvas"), gl = c.getContext("webgl2") || c.getContext("webgl");
    if (gl) {
      ok = true;
      const e = gl.getExtension("WEBGL_debug_renderer_info");
      r = e ? gl.getParameter(e.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
      v = e ? gl.getParameter(e.UNMASKED_VENDOR_WEBGL) : "";
      const x = gl.getExtension("WEBGL_lose_context");
      if (x) x.loseContext();
    }
  } catch (_) {
  }
  return { ok, r: String(r || ""), v: String(v || "") };
}
function classifyGpu(r) {
  const s = String(r).toLowerCase();
  if (!s) return "mid";
  if (/swiftshader|llvmpipe|software|softpipe|microsoft basic|mesa offscreen|lavapipe/.test(s)) return "sw";
  if (/rtx\s*(20[6-9]0|[3-9]\d{3})|rtx\s*a\d{3,4}|gtx\s*(10[7-8]0|16[5-9]0)|rx\s*(6[6-9]\d{2}|7\d{3}|9\d{3})|radeon\s*pro\s*w|arc\s*a[5-7]\d{2}|apple m\d.*(pro|max|ultra)/.test(s)) return "high";
  if (/intel.*(hd|uhd|iris|graphics)|radeon.*graphics|vega\s*\d|adreno|mali|powervr|apple (m\d|gpu|a\d)|gtx\s*(9\d{2}|10[0-6]0)|mx\s*\d{3}|llvm/.test(s)) return /apple m\d/.test(s) ? "mid" : "low";
  if (/nvidia|geforce|quadro|radeon|rx\s*\d/.test(s)) return "mid";
  return "mid";
}
const _p = probeGpu(), _mode = ["auto", "high", "low"].includes(qs.get("gpu")) ? qs.get("gpu") : "auto";
const _cls = classifyGpu(_p.r);
const _tier = _mode === "high" ? "high" : _mode === "low" ? "low" : _cls === "sw" ? "low" : _cls;
const PROF = { high: { q: "high", sortMs: 0, maxPx: 512, dpr: 2 }, mid: { q: "mid", sortMs: 0, maxPx: 256, dpr: 1.5 }, low: { q: "low", sortMs: 60, maxPx: 96, dpr: 1 } }[_tier];
const GPU = { mode: _mode, tier: _tier, cls: _cls, renderer: _p.r, vendor: _p.v, sw: _cls === "sw", ...PROF, warn: _cls === "sw" && _mode !== "high" };
window.__gpu = GPU;
const OFFMODE = qs.get("obs") === "1" || qs.has("pose") || qs.has("cam") || qs.has("test") || qs.get("nointro") === "1" || qs.get("gift") === "1" || qs.has("gifttest") || qs.get("sim") === "1" || qs.get("dir") === "1";
const NEED = qs.has("start") ? Math.max(0, Math.min(5e3, Math.round(+qs.get("start")) || 0)) : 0;
const CH = /^[a-z0-9_]{3,25}$/i.test(qs.get("ch") || "") ? qs.get("ch").toLowerCase() : "thetremba";
const KEY = "start1_" + CH + "_" + NEED;
const TTL = 6 * 36e5;
const S = { need: NEED, seen: /* @__PURE__ */ new Set(), opened: NEED === 0, t0: Date.now() };
let resolveOpen;
const whenOpen = new Promise((r) => {
  resolveOpen = r;
});
let ov = null, elNum, elBar, elFill, elHint;
function load() {
  if (qs.has("demo")) return;
  try {
    if (qs.get("startreset") === "1") {
      localStorage.removeItem(KEY);
      return;
    }
    const j = JSON.parse(localStorage.getItem(KEY) || "null");
    if (j && Date.now() - j.t < TTL) {
      if (j.o) S.opened = true;
      else (j.u || []).forEach((u) => S.seen.add(u));
    }
  } catch (_) {
  }
}
function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify({ t: Date.now(), o: S.opened, u: S.opened ? [] : [...S.seen].slice(0, 5e3) }));
  } catch (_) {
  }
}
function build() {
  const css = document.createElement("style");
  css.textContent = `
#startgate{position:fixed;inset:0;z-index:9000;background:${DARK};color:${PAPER};display:flex;align-items:center;justify-content:center;text-align:center;font-family:Fixel,system-ui,sans-serif;overflow:hidden;transition:opacity 1.8s cubic-bezier(.3,.7,.2,1),transform 1.8s cubic-bezier(.3,.7,.2,1),filter 1.8s;user-select:none}
#startgate::before{content:"";position:absolute;inset:-20%;background:radial-gradient(40% 36% at 50% 56%,rgba(233,162,59,.14),transparent 70%),radial-gradient(70% 50% at 50% -10%,rgba(233,162,59,.12),transparent 70%);animation:sgb 5.5s ease-in-out infinite alternate}
#startgate::after{content:"";position:absolute;inset:0;background:radial-gradient(120% 90% at 50% 50%,transparent 50%,rgba(0,0,0,.55) 100%);pointer-events:none}
@keyframes sgb{from{transform:scale(1);opacity:.75}to{transform:scale(1.06);opacity:1}}
#startgate.go{opacity:0;transform:scale(1.06);filter:blur(6px);pointer-events:none}
#startgate .arc{position:absolute;left:0;top:0;width:100%;height:auto;z-index:1;pointer-events:none;overflow:visible}
#startgate .arc .w{fill:none;stroke:#4a3524;stroke-width:3}
#startgate .arc .c{stroke:#4a3524;stroke-width:3}
#startgate .arc .b{fill:#3d2a1b;transition:fill .6s,filter .6s}
#startgate .arc .b.on{fill:#f6bf63;filter:drop-shadow(0 0 14px rgba(246,191,99,.85)) drop-shadow(0 0 34px rgba(233,162,59,.5))}
#startgate .arc .b.hot{animation:sgl .6s ease-out}
@keyframes sgl{0%{transform:scale(1.5)}100%{transform:scale(1)}}
#startgate .in{position:relative;z-index:2;padding:0 6vw;max-width:1100px;margin-top:8vh}
#startgate h1{margin:0 0 .3em;font-weight:700;font-size:clamp(34px,6.7vw,128px);line-height:1.05;letter-spacing:-.01em;color:#f0e4cf}
#startgate p{margin:0 auto;font-size:clamp(16px,2.4vw,46px);line-height:1.35;color:rgba(240,228,207,.82);max-width:34em}
#startgate p b{color:${AMB};font-weight:700}
#startgate .n{margin:clamp(20px,4.6vh,50px) 0 0;font-size:clamp(18px,2.8vw,54px);color:${PAPER};font-variant-numeric:tabular-nums;line-height:1.15}
#startgate .n b{color:${AMB};font-size:1.48em;font-weight:800}
#startgate .n.bump b{animation:sgp .35s ease-out;display:inline-block}
@keyframes sgp{0%{transform:scale(1.18)}100%{transform:scale(1)}}
#startgate .h{margin-top:18px;font-size:clamp(12px,1.3vw,22px);color:rgba(240,228,207,.5)}
#startgate .enter{display:none;margin:clamp(18px,3.4vh,40px) auto 0;padding:14px 34px;border-radius:999px;cursor:pointer;font:700 clamp(16px,1.9vw,30px) Fixel,system-ui,sans-serif;color:#2a1604;background:linear-gradient(135deg,#ffd08a,#e9a23b);border:0;box-shadow:0 6px 28px rgba(233,162,59,.35),inset 0 1px 0 rgba(255,255,255,.45);opacity:0;transition:opacity .9s,transform .2s}
#startgate .enter.on{display:block;opacity:1}
#startgate .enter:hover{transform:translateY(-1px)}#startgate .enter:active{transform:scale(.97)}
#startwarn{position:fixed;z-index:30;left:50%;bottom:16px;transform:translateX(-50%);max-width:92vw;padding:8px 14px;background:rgba(21,13,10,.92);border:1px solid rgba(233,162,59,.5);color:${PAPER};font:12px/1.35 Fixel,system-ui,sans-serif;border-radius:3px;text-align:center;transition:opacity .8s}`;
  document.head.appendChild(css);
  const M = S.need > 60 ? 30 : Math.max(1, S.need);
  S.M = M;
  const VW = 1920, sag = (x) => 250 - 175 * Math.pow((x - VW / 2) / (VW / 2 + 40), 2);
  let wire = "", bulbs = "";
  for (let x = -40; x <= VW + 40; x += 40) wire += (wire ? " L" : "M") + x + "," + sag(x).toFixed(1);
  for (let i = 0; i < M; i++) {
    const x = M === 1 ? VW / 2 : 70 + (VW - 140) * i / (M - 1), y = sag(x);
    bulbs += `<g><line class="c" x1="${x.toFixed(1)}" y1="${y.toFixed(1)}" x2="${x.toFixed(1)}" y2="${(y + 22).toFixed(1)}"/><ellipse class="b" cx="${x.toFixed(1)}" cy="${(y + 46).toFixed(1)}" rx="20" ry="26"/></g>`;
  }
  ov = document.createElement("div");
  ov.id = "startgate";
  ov.setAttribute("role", "status");
  ov.setAttribute("aria-live", "polite");
  ov.innerHTML = `<svg class="arc" viewBox="0 0 ${VW} 330" preserveAspectRatio="xMidYMin meet" aria-hidden="true"><path class="w" d="${wire}"/>${bulbs}</svg><div class="in"><h1>Тут щось готується</h1><p>Це сюрприз. Напишіть у чат <b>!старт</b></p><div class="n"><b id="sgk">0</b> з ${S.need} лампочок уже світяться</div><div class="h" id="sgh">Кожен глядач рахується один раз</div></div>`;
  document.body.appendChild(ov);
  {
    const local = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname) || qs.has("pokaz") || qs.has("test");
    if (local) {
      addEventListener("keydown", (e) => {
        if (e.key === "Escape" && !S.opened) open("manual");
      });
      const sb = document.createElement("button");
      sb.type = "button";
      sb.textContent = "пропустити";
      sb.setAttribute("aria-label", "Пропустити стартовий екран");
      sb.style.cssText = "position:absolute;right:16px;bottom:16px;padding:7px 14px;border-radius:999px;border:1px solid rgba(240,228,207,.4);background:rgba(20,14,10,.5);color:rgba(240,228,207,.85);font:600 14px Fixel,system-ui,sans-serif;cursor:pointer;z-index:3";
      sb.addEventListener("click", () => open("manual"));
      ov.appendChild(sb);
    }
    const lc = document.createElement("style");
    lc.textContent = "#startgate .arc .b{fill:rgba(255,255,255,.035);stroke:rgba(240,228,207,.5);stroke-width:1.4;filter:none}#startgate .arc .b.on{fill:#ffd89a;stroke:none;filter:drop-shadow(0 0 9px rgba(255,176,80,.95)) drop-shadow(0 0 26px rgba(255,150,50,.5))}";
    document.head.appendChild(lc);
  }
  {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "enter";
    b.textContent = "Увійти в кімнату";
    b.addEventListener("click", () => open("manual"));
    ov.querySelector(".in").appendChild(b);
    const show = () => {
      if (S.opened) return;
      b.style.display = "block";
      void b.offsetWidth;
      b.classList.add("on");
    };
    setTimeout(() => {
      try {
        if (!S.opened && !S.wrote && !(window.__chatOpen && window.__chatOpen())) show();
      } catch (_) {
        show();
      }
    }, 7e3);
    setTimeout(() => {
      if (!S.opened && !S.wrote) show();
    }, 25e3);
  }
  elNum = ov.querySelector(".n");
  elHint = ov.querySelector("#sgh");
  S.bulbs = [...ov.querySelectorAll(".b")];
  paint(false);
}
function paint(bump) {
  if (!ov) return;
  const k = Math.min(S.seen.size, S.need), M = S.M || 1;
  ov.querySelector("#sgk").textContent = k;
  const lit = S.need ? Math.min(M, Math.floor(k / S.need * M + 1e-9)) : M, was = S.lit || 0;
  S.lit = lit;
  (S.bulbs || []).forEach((b, i) => {
    b.classList.toggle("on", i < lit);
    if (i >= was && i < lit) {
      b.classList.remove("hot");
      void b.getBoundingClientRect();
      b.classList.add("hot");
    }
  });
  if (bump) {
    elNum.classList.remove("bump");
    void elNum.offsetWidth;
    elNum.classList.add("bump");
  }
  if (k >= S.need * 0.8 && k < S.need) elHint.textContent = "Ще трохи. Пишіть «!старт»";
}
function open(why) {
  if (S.opened && !ov) return;
  S.opened = true;
  save();
  if (ov) {
    elHint.textContent = "Починаємо";
    ov.classList.add("go");
    const o = ov;
    ov = null;
    setTimeout(() => o.remove(), 2e3);
  }
  document.documentElement.classList.add("start-open");
  resolveOpen(why || "count");
}
function feed(login, text, isMod) {
  if (S.opened) return;
  if (String(text || "").trim()) S.wrote = true;
  const t = String(text || "").trim().toLowerCase().replace(/[.!?…,\s]+$/g, "");
  const cmd = /^!\s*(старт|start)$/.test(t);
  if (cmd && isMod) {
    open("force");
    return;
  }
  if (!(cmd || /^(старт|start)$/.test(t))) return;
  const l = String(login).toLowerCase();
  if (S.seen.has(l)) return;
  S.seen.add(l);
  save();
  paint(true);
  if (S.seen.size >= S.need) setTimeout(() => open("count"), 700);
}
const gate = { get active() {
  return !S.opened;
}, need: NEED, whenOpen, feed, open, count: () => S.seen.size };
window.__start = gate;
function initStart() {
  if (S.need === 0) {
    S.opened = true;
    resolveOpen("off");
    return;
  }
  load();
  if (S.opened) {
    resolveOpen("saved");
    return;
  }
  build();
  if (S.seen.size >= S.need) {
    open("count");
    return;
  }
  if (qs.get("sim") === "1" || qs.get("startsim") === "1") {
    const rate = Math.max(0.2, Math.min(40, +qs.get("simrate") || 4));
    let i = 0;
    const id = setInterval(() => {
      if (S.opened) {
        clearInterval(id);
        return;
      }
      i++;
      feed("viewer" + i, i % 4 === 0 ? "привіт" : i % 7 === 0 ? "!старт" : "старт", false);
    }, 1e3 / rate);
  }
}
function warnSlow() {
  if (!GPU.warn) return;
  const d = document.createElement("div");
  d.id = "startwarn";
  d.textContent = "Відеоприскорення в браузері вимкнено: картинка буде спрощена. Увімкніть апаратне прискорення в налаштуваннях браузера.";
  document.body.appendChild(d);
  setTimeout(() => {
    d.style.opacity = 0;
    setTimeout(() => d.remove(), 900);
  }, 9e3);
}
export {
  GPU,
  classifyGpu,
  feed,
  gate,
  initStart,
  open,
  warnSlow
};
