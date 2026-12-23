import { camTarget, camFree, camOut } from "./kamera.js?v=2212_k32e5";
const STEP_M = 0.25;
const MAX_ACTS = 8, MAX_STEPS = 20, MAX_PAUSE = 10, DEG = 15, COOL = 1e3, SPEED = 2, KEY = "sp_kam";
const D2R = Math.PI / 180, wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k) ? o[k] : null;
const words = (s) => {
  const o = {};
  for (const [k, v] of Object.entries(s)) for (const w of v.split(" ")) o[w] = k;
  return o;
};
const DIRS = words({
  fwd: "вперед вперёд уперед вперід forward fwd",
  back: "назад back",
  left: "вліво ліво влево лево наліво налево left",
  right: "вправо право направо праворуч right",
  raise: "вище выше higher",
  lower: "нижче ниже lower",
  up: "вгору угору вверх up",
  down: "вниз донизу down",
  in: "ближче ближе closer in",
  out: "далі дальше out far"
});
const MARK = words({
  step: "крок кроки кроків крока кроку шаг шага шагов step steps",
  turn: "поворот повернути поверни повернись turn",
  deg: "° град градус градуси градусів градусов deg",
  skip: "рух руху на движение move камера камерою",
  mon: "монітор монитор monitor",
  pause: "пауза pause",
  sec: "с сек секунд секунди sec",
  stop: "стоп stop",
  go: "пуск go resume"
});
const PLACES = new Set("диван стіл стол стелаж двері екран кімната комната".split(" "));
const NAME = { fwd: "вперед", back: "назад", left: "вліво", right: "вправо", raise: "вище", lower: "нижче", up: "вгору", down: "вниз", in: "ближче", out: "далі" };
const pl = (n) => n % 10 === 1 && n % 100 !== 11 ? "крок" : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? "кроки" : "кроків";
function clean(text) {
  let s = String(text || "").replace(/[\u{E0000}-\u{E007F}\u{FE00}-\u{FE0F}\u00AD\u034F\u200B-\u200F\u2060-\u2064\uFEFF]/gu, "").replace(/[\u00A0\s]+/g, " ").trim();
  s = s.replace(/^(@[^\s,]+[,:]?\s+)+(?=!)/, "");
  for (let p = ""; p !== s; ) {
    p = s;
    s = s.replace(/\s*[\p{Extended_Pictographic}\p{Emoji_Modifier}\u20E3]+$/u, "").replace(/\s+(:\)|:\(|:[dp]|;\)|<3|xd|kappa|lul|kekw|omegalul|pog|pogchamp|pogu|sadge)$/i, "").replace(
      /\s+[A-Z][a-z0-9]*[A-Z][A-Za-z0-9]*$/,
      ""
      /* смайли 7TV/BTTV: PogU, KEKW */
    ).replace(/[\s.!…,;\'’ʼ`]+$/, "").trim();
  }
  return s.toLowerCase().replace(/[ʼ’`´']/g, "'");
}
function action(part, cmd) {
  const t = part.replace(/(\d)\s*°/g, "$1 ° ").replace(/°/g, " ° ").split(" ").filter(Boolean);
  if (!t.length) return null;
  let dir = null, num = null;
  const m = {};
  for (const w of t) {
    const d2 = own(DIRS, w), k = own(MARK, w);
    if (d2) {
      if (dir) return null;
      dir = d2;
    } else if (/^\d{1,3}$/.test(w)) {
      if (num !== null) return null;
      num = +w;
    } else if (k) m[k] = 1;
    else return null;
  }
  if (num === 0) return null;
  if (m.mon) return !dir && num !== null && !m.pause ? { a: "mon", n: num } : null;
  if (m.pause) return !dir ? { a: "pause", n: Math.min(MAX_PAUSE, num === null ? 1 : num), cut: num > MAX_PAUSE ? "пауза не довше " + MAX_PAUSE + " с" : "" } : null;
  if (m.stop || m.go) return !dir && num === null && !(m.stop && m.go) ? { a: m.stop ? "stop" : "go" } : null;
  if (!dir || m.sec) return null;
  const turnable = dir === "left" || dir === "right" || dir === "up" || dir === "down";
  if (m.turn || m.deg) {
    if (!turnable || m.step) return null;
    return { a: "turn", dir, n: Math.min(90, num === null ? DEG : num) };
  }
  if ((dir === "in" || dir === "out") && !m.step) return { a: "zoom", dir, n: num === null ? 0.5 : Math.min(30, num) / 10 };
  if (turnable && !m.step && (dir === "up" || dir === "down" || cmd === "kam")) return { a: "turn", dir, n: Math.min(90, num === null ? DEG : num) };
  const n = num === null ? 1 : num, d = m.step && dir === "up" ? "raise" : m.step && dir === "down" ? "lower" : dir;
  return { a: "step", dir: d, n: Math.min(MAX_STEPS, n), cut: n > MAX_STEPS ? NAME[d] + ": не більше " + MAX_STEPS + " кроків за раз" : "" };
}
function parseKamChain(text) {
  const s = clean(text);
  if (s[0] !== "!") return null;
  const sp = s.indexOf(" "), cmd = sp < 0 ? s : s.slice(0, sp), arg = sp < 0 ? "" : s.slice(sp + 1);
  if (cmd === "!стоп" || cmd === "!стопкамера") return { t: "stop" };
  if (cmd === "!заморозка") return { t: /^(off|вимк|викл|зняти)$/.test(arg) ? "go" : "stop" };
  if (cmd === "!авто" || cmd === "!auto") return { t: "go", quiet: true };
  if (cmd === "!дрон" || cmd === "!drone") return /^(вкл|викл|on|off)$/.test(arg) ? null : { t: "go", quiet: true };
  if (cmd === "!обліт" || cmd === "!облет") return { t: "free" };
  if (cmd === "!аутро" || cmd === "!outro" || cmd === "!фокус" || cmd === "!focus") return { t: "free", obs: true };
  const oc = /^!(?:кам|cam)([1-9])$/.exec(cmd);
  if (oc) return { t: "obscam", n: +oc[1] };
  if (cmd === "!камера") {
    if (arg === "стоп") return { t: "stop" };
    if (arg === "пуск") return { t: "go" };
    if (PLACES.has(arg)) return { t: "place" };
    const q = arg ? parseKamChain("!крок " + arg) : null;
    return q && q.t === "moves" ? q : null;
  }
  const kind = cmd === "!кам" || cmd === "!cam" ? "kam" : cmd === "!крок" || cmd === "!рух" || cmd === "!step" || cmd === "!шаг" ? "step" : null;
  if (!kind) return null;
  if (arg === "стоп" || arg === "stop") return { t: "stop" };
  if (arg === "пуск" || arg === "go") return { t: "go" };
  const alive = /^(жива|живая|alive)( (on|off|вкл|викл|увімк|вимк))?$/.exec(arg);
  if (alive) return { t: "alive", on: !/^(off|викл|вимк)$/.test(alive[3] || "on") };
  if (!arg) return { t: "err", msg: "напиши куди: !крок вперед 5, вправо 5" };
  const parts = arg.split(/\s*[,;]+\s*|\s+(?:потім|потом|і|и|then|and)\s+/).filter(Boolean), acts = [], notes = [];
  for (const p of parts) {
    const a = action(p, kind);
    if (!a) return { t: "err", msg: "не зрозумів «" + p.slice(0, 40) + "»" };
    acts.push(a);
  }
  if (!acts.length) return { t: "err", msg: "не зрозумів «" + arg.slice(0, 40) + "»" };
  if (acts.length > MAX_ACTS) {
    notes.push("не більше " + MAX_ACTS + " дій за раз, решту відкинуто");
    acts.length = MAX_ACTS;
  }
  for (const a of acts) if (a.cut) notes.push(a.cut);
  return { t: "moves", acts, notes };
}
const say = (a) => a.a === "step" ? NAME[a.dir] + " " + a.n + " " + pl(a.n) : a.a === "turn" ? NAME[a.dir] + " " + a.n + "°" : a.a === "zoom" ? NAME[a.dir] + " " + +a.n.toFixed(1) + " м" : a.a === "mon" ? "монітор " + a.n : a.a === "pause" ? "пауза " + a.n + " с" : a.a === "stop" ? "стоп" : "пуск";
function initKamStop(ctx, opt = {}) {
  const W = window;
  if (W.__kamStop) return W.__kamStop;
  const qs = ctx.qs, OBS = !!ctx.OBS, A = opt.api;
  const SF = () => W.__surf, MON = () => W.__monitor, P = () => W.__polit, M = () => W.__camMode;
  const toast = (m, ok) => {
    try {
      W.__kr && W.__kr.toast(m, ok !== false);
    } catch (e) {
    }
  };
  const freeAt = (x, z, l) => P() && P().freeAt ? P().freeAt(x, z, l) : 9;
  let held = false, saved = null, alive = false, lastMsg = -1e9, pend = null, pendT = 0;
  const c = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0 }, v = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0 }, out = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0 };
  let tgt = null, brake = 0, queue = [], next = null, pause = 0, monWait = 0, idle = 0, stuck = 0;
  const copy = (d, s) => {
    d.x = s.x;
    d.y = s.y;
    d.z = s.z;
    d.yaw = s.yaw;
    d.pitch = s.pitch;
    return d;
  };
  const zero = () => {
    v.x = v.y = v.z = v.yaw = v.pitch = 0;
  };
  const store = () => {
    try {
      if (!held && !alive) localStorage.removeItem(KEY);
      else localStorage.setItem(KEY, JSON.stringify({ on: held, alive, pose: held ? copy({}, tgt || c) : null }));
    } catch (e) {
    }
  };
  const free = (p) => {
    const s = SF();
    return !s || camFree(p, s, freeAt) && !(W.__kol && W.__kol.inside(p, 0.1));
  };
  const lineFree = (a, b) => {
    const s = SF();
    if (!s) return true;
    const d = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z), N = Math.ceil(d / (0.05 * s.wpm)) || 1;
    for (let i = 1; i <= N; i++) if (!free({ x: a.x + (b.x - a.x) * i / N, y: a.y + (b.y - a.y) * i / N, z: a.z + (b.z - a.z) * i / N })) return false;
    return true;
  };
  function aim(a, base, ref) {
    const s = SF(), w = s && s.wpm || 5.884;
    if (a.a === "turn" || a.a === "zoom") return camTarget(ref, base, a.dir, a.n, { surf: s, freeAt, obs: OBS });
    const t = copy({}, base), sy = Math.sin(base.yaw), cy = Math.cos(base.yaw);
    const d = a.dir === "fwd" ? [-sy, 0, -cy] : a.dir === "back" ? [sy, 0, cy] : a.dir === "left" ? [-cy, 0, sy] : a.dir === "right" ? [cy, 0, -sy] : [0, a.dir === "raise" ? 1 : -1, 0];
    const len = a.n * STEP_M, N = Math.round(len / 0.05);
    let done = 0;
    const was = free(base);
    for (let i = 1; i <= N; i++) {
      const k = i * 0.05 * w, p = { x: base.x + d[0] * k, y: base.y + d[1] * k, z: base.z + d[2] * k, yaw: base.yaw, pitch: base.pitch };
      if (was ? !free(p) : i === N && !free(p)) break;
      if (was || i === N) {
        copy(t, p);
        done = i * 0.05;
      }
    }
    if (done < len - 0.01) toast(NAME[a.dir] + ": " + Math.floor(done / STEP_M + 1e-6) + " з " + a.n + (d[1] > 0 ? ", далі стеля" : d[1] < 0 ? ", далі підлога чи меблі" : ", далі стіна чи меблі"), false);
    return t;
  }
  const walker = {
    polit: true,
    soft: true,
    roll: 0,
    human: true,
    kamLock: true,
    sticky: () => held,
    step(dt) {
      if (!(dt > 0)) return copy(out, c);
      const s = SF(), w = s && s.wpm || 5.884;
      if (brake > 0) {
        brake -= dt;
        const k2 = Math.exp(-dt / 0.15), o = copy({}, c);
        for (const q of ["x", "y", "z", "yaw", "pitch"]) {
          c[q] += v[q] * dt;
          v[q] *= k2;
        }
        if (!free(c) && free(o)) {
          copy(c, o);
          brake = 0;
        }
        if (brake <= 0) {
          zero();
          if (tgt === null) store();
        }
        return copy(out, c);
      }
      if (!tgt && !next && pause <= 0 && !monWait && queue.length) start();
      if (pause > 0) pause -= dt;
      if (tgt) {
        const g = tgt, o = copy({}, c), om = 1.6 / 0.6, dec = Math.exp(-om * dt), lim = 60 * D2R;
        const d = {};
        for (const q of ["x", "y", "z", "yaw", "pitch"]) {
          const e = q === "yaw" ? wrap(c.yaw - g.yaw) : c[q] - g[q], B = v[q] + om * e;
          d[q] = (e + B * dt) * dec - e;
          v[q] = (v[q] - om * B * dt) * dec;
        }
        const lin = Math.hypot(d.x, d.y, d.z), cap = SPEED * w * dt;
        if (lin > cap) {
          const k2 = cap / lin;
          d.x *= k2;
          d.y *= k2;
          d.z *= k2;
          const vv = Math.hypot(v.x, v.y, v.z), vm = SPEED * w;
          if (vv > vm) {
            v.x *= vm / vv;
            v.y *= vm / vv;
            v.z *= vm / vv;
          }
        }
        for (const q of ["x", "y", "z"]) c[q] += d[q];
        for (const q of ["yaw", "pitch"]) {
          v[q] = Math.max(-lim, Math.min(lim, v[q]));
          c[q] += Math.max(-lim * dt, Math.min(lim * dt, d[q]));
        }
        if (!free(c) && free(o)) {
          c.x = o.x;
          c.y = o.y;
          c.z = o.z;
          v.x = v.y = v.z = 0;
        }
        const dist = Math.hypot(c.x - g.x, c.y - g.y, c.z - g.z), ang = Math.abs(wrap(c.yaw - g.yaw)) + Math.abs(c.pitch - g.pitch);
        stuck = Math.hypot(c.x - o.x, c.y - o.y, c.z - o.z) < 1e-5 && Math.abs(wrap(c.yaw - o.yaw)) + Math.abs(c.pitch - o.pitch) < 1e-5 ? stuck + dt : 0;
        const q0 = queue[0];
        if (q0 && (q0.a === "step" || q0.a === "turn" || q0.a === "zoom") && dist < 0.2 * w && ang < 6 * D2R) {
          const n = aim(q0, g, g);
          if (lineFree(c, n)) {
            queue.shift();
            tgt = n;
            store();
          } else {
            next = n;
            queue.shift();
          }
        }
        if (tgt === g && (dist < 4e-3 * w && ang < 3e-3 && Math.hypot(v.x, v.y, v.z) < 0.02 * w || stuck > 0.6 || next && dist < 0.02 * w)) {
          if (!next && stuck <= 0.6) {
            copy(c, g);
            zero();
          }
          tgt = next;
          next = null;
          stuck = 0;
          if (!tgt) store();
        }
        idle = 0;
        return copy(out, c);
      }
      zero();
      if (!alive) {
        idle = 0;
        return copy(out, c);
      }
      idle += dt;
      const k = Math.min(1, idle / 2) * w, R = 6 * w, cp = Math.cos(c.pitch), L = { x: c.x - Math.sin(c.yaw) * cp * R, y: c.y + Math.sin(c.pitch) * R, z: c.z - Math.cos(c.yaw) * cp * R };
      out.x = c.x + k * 0.018 * Math.sin(idle * 0.5);
      out.y = c.y + k * 0.012 * Math.sin(idle * 0.37);
      out.z = c.z + k * 0.018 * Math.sin(idle * 0.29);
      const dx = L.x - out.x, dz = L.z - out.z;
      out.yaw = c.yaw + wrap(Math.atan2(-dx, -dz) - c.yaw);
      out.pitch = Math.atan2(L.y - out.y, Math.hypot(dx, dz));
      return out;
    },
    stop() {
    }
  };
  const install = (vel) => {
    const p = A.pose(), s = SF(), q = s ? camOut(p, s, freeAt) : p;
    copy(c, p);
    zero();
    tgt = null;
    next = null;
    brake = 0;
    idle = 0;
    stuck = 0;
    if (vel) {
      const V = W.__camVel || {};
      for (const k of ["x", "y", "z", "yaw", "pitch"]) v[k] = V[k] || 0;
      if (Math.hypot(v.x, v.y, v.z) > 1e-3 || Math.abs(v.yaw) + Math.abs(v.pitch) > 1e-4) brake = 0.6;
    }
    if (q.x !== p.x || q.z !== p.z) tgt = copy({}, q);
    A.run(walker);
  };
  function start() {
    const a = queue.shift();
    if (a.a === "pause") {
      pause = a.n;
      return;
    }
    if (a.a === "stop") {
      queue = [];
      return;
    }
    if (a.a === "go") {
      queue = [];
      release();
      return;
    }
    if (a.a === "mon") {
      if (MON() && MON().go(a.n)) monWait = 1;
      else {
        toast("монітор " + a.n + ": не вийшло", false);
        queue = [];
      }
      return;
    }
    tgt = aim(a, c, c);
    store();
  }
  const capture = () => {
    if (MON() && MON().capture) return MON().capture();
    const p = P(), m = M(), er = W.__efirER;
    const st = p && p.state && p.state() || {};
    return { pose: copy({}, A.pose()), auto: !!st.auto, mode: m ? m.get() : 0, soft: !!(m && m.soft && m.soft()), er: !!(er && er.run && er.run()), erT: er && er.t ? er.t() : 0, obsAuto: false };
  };
  const monLocked = () => !!(MON() && MON().locked && MON().locked());
  function lock(o = {}) {
    if (held) return;
    const mon = MON();
    let sv2 = o.saved;
    if (mon && mon.holding()) {
      const s = mon.saved();
      if (sv2 === void 0) sv2 = s && s.lock ? s.prior : s;
      mon.drop();
    } else {
      if (sv2 === void 0) sv2 = capture();
      try {
        if (M() && M().get() > 1) M().set(1, { silent: true });
      } catch (e) {
      }
    }
    try {
      P() && P().stop();
    } catch (e) {
    }
    saved = sv2 || null;
    held = true;
    queue = [];
    monWait = 0;
    pause = 0;
    install(!o.pose);
    if (o.pose) {
      brake = 0;
      zero();
      tgt = copy({}, o.pose);
    }
    store();
  }
  function restore(sv2) {
    const mon = MON(), auto = !!sv2 && (sv2.er || sv2.auto || sv2.soft && sv2.mode > 2 || sv2.obsAuto);
    if (auto && mon && mon.adopt) return mon.adopt(sv2);
    A.stop();
    if (auto) {
      if (sv2.er) W.__efirER && W.__efirER.start(sv2.erT);
      else if (sv2.soft && sv2.mode > 2) M().set(sv2.mode, { silent: true });
      else if (P()) P().auto(true);
    } else if (!sv2 && OBS && P()) P().auto(true);
  }
  function release(o = {}) {
    queue = [];
    monWait = 0;
    pause = 0;
    const mon = MON();
    if (mon && mon.holding() && !held) {
      const s = mon.saved();
      if (o.noRestore) {
        mon.drop();
        A.stop();
      } else if (s && s.lock) {
        mon.drop();
        restore(s.prior);
      } else if (s && (s.er || s.auto || s.obsAuto || s.soft && s.mode > 2)) mon.back();
      else {
        mon.drop();
        A.stop();
      }
      return true;
    }
    if (!held) return false;
    const sv2 = saved;
    held = false;
    saved = null;
    tgt = next = null;
    brake = 0;
    store();
    if (o.noRestore) A.stop();
    else restore(sv2);
    return true;
  }
  const holding = () => held || monLocked();
  const drop = () => {
    clearTimeout(pendT);
    pendT = 0;
    pend = null;
  };
  const flush = () => {
    pendT = 0;
    const p = pend;
    pend = null;
    if (p) {
      lastMsg = performance.now();
      try {
        run(p);
      } catch (e) {
        console.warn("kam_stop", e);
      }
    }
  };
  function run(p) {
    const m = M();
    if (!SF() || !A) return toast("Камера ще вантажиться", false);
    const moving = held && A.cur() === walker && (tgt || next);
    const base = moving ? copy({}, tgt || c) : null;
    lock();
    if (m && m.get() > 1) m.set(1, { silent: true });
    if (!moving) {
      copy(c, A.pose());
      zero();
    }
    if (A.cur() !== walker) install(false);
    queue = p.acts.slice();
    monWait = 0;
    pause = 0;
    next = null;
    brake = 0;
    tgt = null;
    const first = queue[0];
    if (first && (first.a === "step" || first.a === "turn" || first.a === "zoom")) {
      queue.shift();
      const pose = A.pose();
      const from = base && first.a !== "step" ? base : copy({}, pose);
      const s = SF();
      tgt = aim(first, s && !base ? camOut(from, s, freeAt) : from, pose);
      store();
    }
    const msg = p.acts.map(say).join(" → ");
    toast(p.notes.length ? msg + " (" + p.notes.join("; ") + ")" : msg, !p.notes.length);
  }
  function hook(login, text, tags, isMod) {
    try {
      const p = parseKamChain(text), may = isMod || !!(tags && tags._test);
      if (may && (p ? p.t !== "moves" && p.t !== "err" : /^!(монітор|монитор|режим|камера)/.test(clean(text)))) drop();
      if (!p) return;
      if (!(isMod || tags && tags._test)) return;
      if (qs.get("camcmd") === "0" && (p.t === "moves" || p.t === "err")) return;
      if (p.t === "obscam") {
        if (OBS) release({ noRestore: true });
        return;
      }
      if (p.t === "free") {
        if (!p.obs || OBS) release({ noRestore: true });
        return;
      }
      if (p.t === "go") {
        if (!release() && !p.quiet) toast("Камера й так вільна");
        else if (!p.quiet) toast("Камера: пуск");
        return;
      }
      if (p.t === "stop") {
        if (held) {
          queue = [];
          monWait = 0;
          pause = 0;
          next = null;
          tgt = null;
          stuck = 0;
          if (Math.hypot(v.x, v.y, v.z) > 1e-3 || Math.abs(v.yaw) + Math.abs(v.pitch) > 1e-4) brake = 0.6;
          else {
            zero();
            store();
          }
        } else lock();
        toast("Камера стоїть (!кам пуск)");
        return;
      }
      if (p.t === "place") {
        if (!held) {
          lock();
        } else {
          queue = [];
          tgt = next = null;
        }
        return;
      }
      if (p.t === "alive") {
        alive = p.on;
        idle = 0;
        store();
        toast("Легке зависання: " + (p.on ? "увімкнено" : "вимкнено"));
        return;
      }
      if (p.t === "err") return toast(p.msg, false);
      if (tags && tags._test) {
        drop();
        return run(p);
      }
      pend = p;
      if (!pendT) pendT = setTimeout(flush, Math.max(120, lastMsg + COOL - performance.now()));
    } catch (e) {
      console.warn("kam_stop", e);
    }
  }
  (W.__chatHooks = W.__chatHooks || []).unshift(hook);
  function frame() {
    if (monWait) {
      const s = MON().state();
      if (!s.active) {
        monWait = 0;
        queue = [];
      } else if (s.phase === "hold") {
        monWait = 0;
        if (queue.length) {
          const q = queue;
          lock();
          queue = q;
        }
      }
      return;
    }
    if (held && !A.cur()) install(false);
  }
  if (!OBS && typeof addEventListener === "function") {
    const take = () => {
      if (holding()) release({ noRestore: true });
    };
    const onStage = (e) => {
      const t = e.target;
      return !!(t && !(t.closest && t.closest("button,#spW,input")) && (t.id === "gl" || t.id === "stage" || t.closest && t.closest("#stage")));
    };
    addEventListener("keydown", (e) => {
      if (/^(Key[WASDQE]|Arrow(Up|Down|Left|Right))$/.test(e.code || "") && !(e.ctrlKey || e.metaKey) && !(e.target && /INPUT|TEXTAREA/.test(e.target.tagName))) take();
    }, true);
    addEventListener("wheel", (e) => {
      if (onStage(e)) take();
    }, { capture: true, passive: true });
    addEventListener("dblclick", (e) => {
      if (onStage(e)) take();
    }, true);
    let dx = null, dy = 0;
    addEventListener("pointerdown", (e) => {
      dx = onStage(e) ? e.clientX : null;
      dy = e.clientY;
    }, true);
    addEventListener("pointerup", () => {
      dx = null;
    }, true);
    addEventListener("pointermove", (e) => {
      if (dx !== null && Math.hypot(e.clientX - dx, e.clientY - dy) > 8) {
        dx = null;
        take();
      }
    }, { capture: true, passive: true });
    addEventListener("click", (e) => {
      if (e.target && e.target.closest && e.target.closest("#bD1,#bD2,#bD3,#bD4")) take();
    }, true);
  }
  const api = W.__kamStop = {
    frame,
    hook,
    release,
    holding,
    on: holding,
    set(on, o = {}) {
      if (on) {
        if (!held) lock(o);
        else if (o.pose) {
          brake = 0;
          tgt = copy({}, o.pose);
          store();
        }
      } else release(o);
    },
    held: () => held,
    saved: () => saved,
    pose: () => copy({}, held ? tgt || c : A.pose()),
    yield() {
      held = false;
      saved = null;
      tgt = next = null;
      brake = 0;
      store();
    },
    alive: (on) => {
      if (on !== void 0) {
        alive = !!on;
        idle = 0;
        store();
      }
      return alive;
    },
    state: () => ({ held, holding: holding(), alive, moving: held && !!(tgt || next || queue.length || brake > 0), queue: queue.length })
  };
  let sv = null;
  try {
    sv = JSON.parse(localStorage.getItem(KEY) || "null");
  } catch (e) {
  }
  alive = !!(sv && sv.alive);
  const force = qs.get("kamstop"), want = force === "1" || force !== "0" && !!(sv && sv.on);
  if (want) {
    let n = 0;
    const iv = setInterval(() => {
      if (++n > 240) return clearInterval(iv);
      if (!(SF() && SF().hasFloor && P() && M())) return;
      clearInterval(iv);
      const p = sv && sv.pose, ok = p && ["x", "y", "z", "yaw", "pitch"].every((k) => Number.isFinite(p[k]));
      lock(Object.assign({ saved: null }, ok ? { pose: p } : {}));
    }, 250);
  }
  return api;
}
export {
  STEP_M,
  clean,
  initKamStop,
  parseKamChain
};
