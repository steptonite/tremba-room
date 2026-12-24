const D2R = Math.PI / 180, clamp = (x, a, b) => Math.max(a, Math.min(b, x)), wrapPi = (a) => {
  a = (a + Math.PI) % (2 * Math.PI);
  if (a < 0) a += 2 * Math.PI;
  return a - Math.PI;
};
const NAMES = { 1: "Вільно", 2: "Обліт", 3: "За Нейтаном", 4: "Очима Нейтана", 5: "Коло", 6: "Панорама", 7: "Оберт" };
function camTarget(pose, base, dir, val, { surf, freeAt, obs } = {}) {
  const t = { x: base.x, y: base.y, z: base.z, yaw: base.yaw, pitch: base.pitch };
  if (dir === "left" || dir === "right") {
    const y = t.yaw + (dir === "left" ? 1 : -1) * val * D2R;
    t.yaw = pose.yaw + clamp(y - pose.yaw, -90 * D2R, 90 * D2R);
    return t;
  }
  if (dir === "up" || dir === "down") {
    const lo = (obs ? -25 : -85) * D2R, hi = (obs ? 20 : 85) * D2R;
    t.pitch = clamp(t.pitch + (dir === "up" ? 1 : -1) * val * D2R, Math.min(lo, t.pitch), Math.max(hi, t.pitch));
    return t;
  }
  if (dir !== "in" && dir !== "out" || !surf) return t;
  const w = surf.wpm, s = dir === "in" ? 1 : -1, cp = Math.cos(t.pitch), d = [-Math.sin(t.yaw) * cp * s, Math.sin(t.pitch) * s, -Math.cos(t.yaw) * cp * s];
  const ok = (p) => camFree(p, surf, freeAt), at = (k) => ({ x: base.x + d[0] * k * w, y: base.y + d[1] * k * w, z: base.z + d[2] * k * w });
  const near = (p) => Math.hypot(p.x - pose.x, p.y - pose.y, p.z - pose.z) <= 3 * w + 1e-6;
  let best = null;
  if (ok(base)) {
    for (let i = 1, N = Math.ceil(val / 0.05 - 1e-9); i <= N; i++) {
      const p = at(Math.min(val, i * 0.05));
      if (!ok(p) || !near(p)) break;
      best = p;
    }
  } else {
    const p = at(val);
    if (ok(p) && near(p)) best = p;
  }
  if (best) {
    t.x = best.x;
    t.y = best.y;
    t.z = best.z;
  }
  return t;
}
function camOut(p, surf, freeAt) {
  const w = surf.wpm;
  if (surf.hasFloor(p.x, p.z) && p.y > surf.heightAt(p.x, p.z) + 0.15 * w) return p;
  for (let r = 0.1; r <= 2.001; r += 0.1) for (let k = 0; k < 24; k++) {
    const a = k * Math.PI / 12, q = { ...p, x: p.x + Math.cos(a) * r * w, z: p.z + Math.sin(a) * r * w };
    if (camFree(q, surf, freeAt)) return q;
  }
  return p;
}
function camFree(p, surf, freeAt) {
  const w = surf.wpm;
  return surf.hasFloor(p.x, p.z) && p.y > surf.heightAt(p.x, p.z) + 0.15 * w && p.y < surf.roofAt(p.x, p.z) - 0.1 * w && (!freeAt || freeAt(p.x, p.z, 0.17) >= 0.15);
}
function initKamera(ctx) {
  window.__dogPos = () => {
    try {
      const r = window.__neytan && window.__neytan.root;
      if (!r) return null;
      const v = { x: 0, y: 0, z: 0, isVector3: true };
      r.updateWorldMatrix(true, false);
      const e = r.matrixWorld.elements;
      return [e[12], e[13], e[14]];
    } catch (_) {
      return null;
    }
  };
  window.__camAtDog = (dist = 3, height = 1.2, sideDeg = 60) => {
    try {
      const p = window.__dogPos(), N = window.__neytan;
      if (!p || !window.__camGoto) return null;
      const WM = 5.884, r = N.root;
      r.updateWorldMatrix(true, false);
      const e = r.matrixWorld.elements, fx = e[8], fz = e[10], fl = Math.hypot(fx, fz) || 1, fa = Math.atan2(fx / fl, fz / fl), az = fa + sideDeg * Math.PI / 180, d = dist * WM;
      const T = [p[0], p[1] + 0.25 * WM, p[2]], C = [p[0] + Math.sin(az) * d, p[1] + height * WM, p[2] + Math.cos(az) * d], dx = T[0] - C[0], dy = T[1] - C[1], dz = T[2] - C[2], yaw = Math.atan2(-dx, -dz) * 180 / Math.PI, pitch = Math.atan2(dy, Math.hypot(dx, dz)) * 180 / Math.PI;
      window.__camGoto({ p: C, yaw, pitch });
      return { p: C, yaw, pitch, dog: p };
    } catch (_) {
      return null;
    }
  };
  if (window.__camMode) return;
  const { camera, THREE } = ctx, OBS = !!ctx.OBS, qs = ctx.qs;
  if (qs && qs.get("cam360") === "0") delete NAMES[7];
  let mode = 1, soft = null, hint = null, lastHint = -1e9;
  const orbit = { yaw: 0, h: 0.5, d: 1.15 }, lastG = { dog: -1e9, chat: -1e9 };
  const A = () => window.__dron1Api, P = () => window.__polit, Ny = () => window.__neytan, SF = () => window.__surf;
  const css = document.createElement("style");
  css.textContent = "#kmode{position:fixed;left:50%;top:calc(clamp(14px,3.2vw,62px) + 0px);transform:translate(-50%,-6px);z-index:var(--z-note);pointer-events:none;font:700 var(--ui-fs-l) var(--ui-font);color:var(--ui-t1);background:var(--ui-glass-dk);backdrop-filter:var(--ui-blur);-webkit-backdrop-filter:var(--ui-blur);box-shadow:var(--ui-edge),var(--ui-drop);border-radius:var(--ui-r-pill);padding:10px 22px;opacity:0;transition:opacity var(--ui-t) var(--ui-ease),transform var(--ui-t) var(--ui-ease)}#kmode.on{opacity:1;transform:translate(-50%,0)}#nyhint{position:fixed;z-index:var(--z-note);pointer-events:none;font:700 var(--ui-fs) var(--ui-font);color:var(--ui-acc);background:var(--ui-glass-dk);backdrop-filter:var(--ui-blur);-webkit-backdrop-filter:var(--ui-blur);box-shadow:var(--ui-edge),var(--ui-drop);border-radius:var(--ui-r-pill);padding:8px 18px;opacity:0;transition:opacity var(--ui-t) var(--ui-ease);display:flex;align-items:center;gap:.5em;transform:translate(-50%,-50%)}#nyhint.on{opacity:1}#nyhint i{font-style:normal;display:inline-block}";
  document.head.appendChild(css);
  const tg = document.createElement("div");
  tg.id = "kmode";
  document.body.appendChild(tg);
  let tgT = 0;
  const toast = (t) => {
    tg.textContent = "Камера: " + t;
    tg.classList.add("on");
    clearTimeout(tgT);
    tgT = setTimeout(() => tg.classList.remove("on"), 1500);
  };
  const hEl = document.createElement("div");
  hEl.id = "nyhint";
  hEl.innerHTML = "<i>➤</i><span>Нейтан тут</span>";
  document.body.appendChild(hEl);
  let hT = 0;
  let hRun = 0, hInView = 0, hEnd = 0;
  const hV = new THREE.Vector3();
  const hTick = (t) => {
    if (!hRun) return;
    const N = Ny(), s = SF();
    if (!N || !s || performance.now() > hEnd) {
      hRun = 0;
      hEl.classList.remove("on");
      return;
    }
    const i = N.info();
    if (!i || !i.vis || i.out) {
      hEl.classList.remove("on");
      hRun = requestAnimationFrame(hTick);
      return;
    }
    hV.set(i.x, i.y + 0.3 * s.wpm, i.z);
    camera.updateMatrixWorld();
    hV.project(camera);
    let x = hV.x, y = hV.y;
    const behind = hV.z > 1;
    if (behind) {
      x = -x;
      y = -y;
    }
    const m0 = Math.max(Math.abs(x), Math.abs(y)), inV = !behind && m0 < (hEl.classList.contains("on") ? 0.92 : 1);
    if (inV) {
      hEl.classList.remove("on");
      hInView += 1 / 60;
      if (hInView > 0.35) {
        hRun = 0;
        return;
      }
    } else {
      hInView = 0;
      const k = 0.86 / Math.max(m0, 1e-3);
      x *= k;
      y *= k;
      hEl.firstChild.style.transform = "rotate(" + Math.atan2(-y, x) + "rad)";
      hEl.style.left = (x * 0.5 + 0.5) * 100 + "%";
      hEl.style.top = (-y * 0.5 + 0.5) * 100 + "%";
      hEl.classList.add("on");
    }
    hRun = requestAnimationFrame(hTick);
  };
  const html0 = document.documentElement;
  const noHint = () => OBS || html0.classList.contains("efir") || html0.classList.contains("obs") || /[?&](efir|obs)=1/.test(location.search);
  const showHint = () => {
    if (noHint()) return;
    hEnd = performance.now() + 3e3;
    hInView = 0;
    if (!hRun) hRun = requestAnimationFrame(hTick);
  };
  const info = () => {
    const N = Ny();
    return N && N.info ? N.info() : null;
  };
  const freeAt = (x, z, lvl) => P() && P().freeAt ? P().freeAt(x, z, lvl) : 9;
  function mkSoft(n) {
    const s = SF(), wpm = s.wpm, p0 = A().pose();
    let t = 0;
    const c = { x: p0.x, y: p0.y, z: p0.z, yaw: p0.yaw, pitch: p0.pitch };
    let hold = null;
    const V0 = window.__camVel || {}, v = { x: V0.x || 0, y: V0.y || 0, z: V0.z || 0, yaw: V0.yaw || 0, pitch: V0.pitch || 0 };
    const spring = (dt, tau, tgt, rate) => {
      if (!(dt > 0)) return;
      const w = 1.6 / tau, d = Math.exp(-w * dt);
      const axis = (q, e) => {
        const B = v[q] + w * e, step = (e + B * dt) * d - e, was = v[q];
        v[q] = (was - w * B * dt) * d;
        return [step, was];
      };
      for (const q of ["x", "y", "z"]) c[q] += axis(q, c[q] - tgt[q])[0];
      for (const q of ["yaw", "pitch"]) {
        const [step, was] = axis(q, q === "yaw" ? wrapPi(c.yaw - tgt.yaw) : c.pitch - tgt.pitch);
        const lim = Math.max(rate * D2R, Math.abs(was) * Math.exp(-dt / 0.3));
        v[q] = clamp(v[q], -lim, lim);
        c[q] += clamp(step, -lim * dt, lim * dt);
      }
    };
    const block = (ox, oz) => {
      c.x = ox;
      c.z = oz;
      v.x = v.z = 0;
    };
    const look = (px, py, pz) => {
      const dx = px - c.x, dz = pz - c.z;
      return { yaw: Math.atan2(-dx, -dz), pitch: clamp(Math.atan2(py - c.y, Math.hypot(dx, dz)), -0.9, 0.7) };
    };
    let ys = null, ph5 = Math.atan2(p0.z - 1.5, p0.x - 9), fr = 1;
    let w7 = V0.yaw || 0, p7 = null;
    const pr = {
      polit: true,
      soft: true,
      roll: 0,
      n,
      tgt: null,
      last: performance.now(),
      step(dt) {
        t += dt;
        pr.last = performance.now();
        if (n === "kam") {
          const g = pr.tgt, o = { x: c.x, y: c.y, z: c.z };
          spring(dt, 0.6, g, 60);
          if (!camFree(c, s, freeAt) && camFree(o, s, freeAt)) {
            c.x = o.x;
            c.y = o.y;
            c.z = o.z;
            v.x = v.y = v.z = 0;
          }
          if (!OBS && t > 0.5 && Math.hypot(c.x - g.x, c.y - g.y, c.z - g.z) < 0.02 * wpm && Math.abs(wrapPi(c.yaw - g.yaw)) < 5e-3 && Math.abs(c.pitch - g.pitch) < 5e-3) return null;
          return { x: c.x, y: c.y, z: c.z, yaw: c.yaw, pitch: c.pitch };
        }
        if (n === 7) {
          if (!p7) p7 = [[8, -1], [9, 1.5], [7, 1]].find(([x, z]) => freeAt(x, z, 0.17) >= 0.15) || [8, -1];
          const y0 = c.yaw, ox = c.x, oz = c.z;
          spring(dt, 1, { x: p7[0], y: s.floorY + 1.5 * wpm, z: p7[1], yaw: c.yaw, pitch: -4 * D2R }, 25);
          if (freeAt(c.x, c.z, 0.17) < 0.15 && freeAt(ox, oz, 0.17) >= 0.15) block(ox, oz);
          w7 += (2 * Math.PI / 75 - w7) * (1 - Math.exp(-1.4 * dt));
          c.yaw = y0 + w7 * dt;
          v.yaw = w7;
          return { x: c.x, y: c.y, z: c.z, yaw: c.yaw, pitch: c.pitch };
        }
        if (n === 5) {
          ph5 += 0.15 * dt;
          const cx0 = 9, cz0 = 1.5, rx = 9.5, rz = 8.5;
          let f = 1;
          for (const ff of [1, 0.88, 0.76, 0.64, 0.5, 0.36]) {
            f = ff;
            if (freeAt(cx0 + Math.cos(ph5) * rx * ff, cz0 + Math.sin(ph5) * rz * ff, 0.17) >= 0.25) break;
          }
          fr += (f - fr) * (1 - Math.exp(-dt / 1.2));
          const tgt = { x: cx0 + Math.cos(ph5) * rx * fr, y: s.floorY + (1.45 + Math.sin(t * 0.35) * 0.15) * wpm, z: cz0 + Math.sin(ph5) * rz * fr, ...look(cx0, s.floorY + 1 * wpm, cz0) };
          const ox = c.x, oz = c.z;
          spring(dt, 0.9, tgt, 25);
          if (freeAt(c.x, c.z, 0.17) < 0.15 && freeAt(ox, oz, 0.17) >= 0.15) block(ox, oz);
          return { x: c.x, y: c.y, z: c.z, yaw: c.yaw, pitch: c.pitch };
        }
        if (n === 6) {
          const tgt = { x: -1 + Math.sin(t * 0.12) * 5, y: s.floorY + (1.55 + Math.sin(t * 0.08) * 0.1) * wpm, z: 6.4 + Math.sin(t * 0.09) * 4, ...look(12 + Math.sin(t * 0.1) * 2.5, s.floorY + 1.1 * wpm, 0 + Math.cos(t * 0.07) * 2) };
          const ox = c.x, oz = c.z;
          spring(dt, 1, tgt, 20);
          if (freeAt(c.x, c.z, 0.17) < 0.15 && freeAt(ox, oz, 0.17) >= 0.15) block(ox, oz);
          return { x: c.x, y: c.y, z: c.z, yaw: c.yaw, pitch: c.pitch };
        }
        const i = info();
        if (!i) {
          spring(dt, 0.4, { ...c }, 110);
          return { ...c };
        }
        if (ys === null) ys = i.yaw;
        ys += wrapPi(i.yaw - ys) * (1 - Math.exp(-dt / 0.7));
        if (!i.vis || i.out) {
          spring(dt, 0.4, { ...c }, 110);
          return { ...c };
        }
        if (n === 3) {
          let best = null;
          const dd = clamp(orbit.d, 0.8, 2.4) * wpm;
          for (const off of [0, 0.5, -0.5, 1, -1, 1.6, -1.6, 2.4, -2.4, 3.14]) for (const f of [1, 0.75, 0.55]) {
            const phi = ys + Math.PI + 0.55 + orbit.yaw + off, x = i.x + Math.sin(phi) * dd * f, z = i.z + Math.cos(phi) * dd * f;
            if (freeAt(x, z, 0.17) >= 0.22 && freeAt((x + i.x) / 2, (z + i.z) / 2, 0.17) >= 0.12) {
              best = { x, z };
              break;
            }
            if (best) break;
          }
          if (best) {
            const tgt = { x: best.x, y: s.floorY + orbit.h * wpm, z: best.z, ...look(i.x, i.y + 0.2 * wpm, i.z) }, tau = 0.45 + 0.8 * Math.exp(-t / 0.8);
            const ox = c.x, oz = c.z;
            spring(dt, tau, tgt, 110);
            if (freeAt(c.x, c.z, 0.17) < 0.15 && freeAt(ox, oz, 0.17) >= 0.15) block(ox, oz);
          } else {
            const l = look(i.x, i.y + 0.2 * wpm, i.z);
            spring(dt, 0.5, { x: c.x, y: c.y, z: c.z, ...l }, 110);
          }
        } else {
          const sit = /^(sit|lie)$/.test(i.state) ? i.state === "lie" ? 0.5 : 0.78 : 1, eye = 0.3 * sit * wpm, bob = Math.sin(t * 9) * 4e-3 * wpm * Math.min(1, i.sp * 2);
          const fx = Math.sin(i.yaw), fz = Math.cos(i.yaw), tgt = { x: i.x + fx * 0.16 * wpm, y: i.y + eye + bob, z: i.z + fz * 0.16 * wpm, yaw: i.yaw + Math.PI + Math.sin(t * 1.1) * 0.6 * D2R, pitch: -3 * D2R + Math.sin(t * 1.7) * 0.8 * D2R };
          const up = i.y > s.floorY + 0.12 * wpm || /^hop/.test(i.state);
          if (!up) {
            for (const kf of [1, 0.6, 0.3, 0]) {
              const x = i.x + fx * 0.16 * wpm * kf, z = i.z + fz * 0.16 * wpm * kf;
              if (kf === 0 || freeAt(x, z, 0.12) >= 0.1) {
                tgt.x = x;
                tgt.z = z;
                break;
              }
            }
          }
          try {
            const cm = window.__ctx && window.__ctx.camera;
            if (cm && cm.near > 0.06 * 1) {
              cm.__nearOld = cm.near;
              cm.near = 0.05;
              cm.updateProjectionMatrix();
            }
          } catch {
          }
          spring(dt, 0.2 + 0.9 * Math.exp(-t / 0.9), tgt, 100);
          if (!up && freeAt(c.x, c.z, 0.12) < 0.08) {
            c.x = tgt.x;
            c.z = tgt.z;
            v.x = v.z = 0;
          }
        }
        return { x: c.x, y: c.y, z: c.z, yaw: c.yaw, pitch: c.pitch };
      },
      stop() {
        if (soft === pr && n === "kam") {
          soft = null;
          return;
        }
        if (soft === pr) {
          soft = null;
          restoreDog();
          mode = 1;
          setBtn();
          toast(NAMES[1]);
        }
      }
    };
    return pr;
  }
  const restoreDog = () => {
    restoreNear();
    try {
      const N = Ny();
      if (N && N.S && N.S.API) N.S.API.holder.visible = true;
    } catch {
    }
  };
  const restoreNear = () => {
    try {
      const cm = window.__ctx && window.__ctx.camera;
      if (cm && cm.__nearOld) {
        cm.near = cm.__nearOld;
        cm.__nearOld = 0;
        cm.updateProjectionMatrix();
      }
    } catch {
    }
  };
  const stopSoft = () => {
    if (soft) {
      soft = null;
    }
    restoreDog();
    restoreNear();
  };
  let btn = null;
  const setBtn = () => {
    if (btn) {
      const t = "Камера: " + NAMES[mode] + " (клавіші 1-6)";
      btn.title = t;
      btn.setAttribute("aria-label", t);
    }
  };
  function setMode(n, o = {}) {
    n = +n;
    if (!NAMES[n]) return false;
    if (n >= 2 && (window.__kamStop && window.__kamStop.holding())) {
      if (o.silent) return false;
      window.__kamStop.release({ noRestore: true });
    }
    if (n === mode && !(soft && soft.n === "kam") && !(n === 1 && P() && (P().state().playing || P().state().auto)) && !(n === 2 && !(P() && P().state().auto))) {
      toast(NAMES[n]);
      return true;
    }
    if ((n === 3 || n === 4) && !(A() && Ny() && SF() && P())) return false;
    if ((n === 5 || n === 6 || n === 7) && !(A() && SF() && P())) return false;
    if (n === 2 && !P()) return false;
    stopSoft();
    const was = mode;
    mode = n;
    if (n === 1) {
      if (P()) {
        if (o.fade && P().fade) P().fade();
        else P().stop();
      }
      if (!o.fade && A()) A().stop();
    } else if (n === 2) {
      P().stop();
      P().auto(true);
    } else {
      P().stop();
      soft = mkSoft(n);
      A().run(soft);
      if (n === 4) {
        try {
          Ny().S.API.holder.visible = false;
        } catch {
        }
      }
    }
    setBtn();
    if (!o.silent) toast(NAMES[n]);
    try {
      if (!o.silent && window.__hud && window.__hud.show) window.__hud.show(5);
    } catch {
    }
    return true;
  }
  function nudge(dir, val) {
    if (!(A() && SF() && P())) return false;
    if (mode === 3 && soft) {
      if (dir === "left" || dir === "right") orbit.yaw += (dir === "left" ? 1 : -1) * val * D2R;
      else if (dir === "up" || dir === "down") orbit.h = clamp(orbit.h + (dir === "up" ? 1 : -1) * val * 0.01, 0.3, 1);
      else orbit.d = clamp(orbit.d + (dir === "in" ? -val : val), 0.8, 2.4);
      return true;
    }
    const o = { surf: SF(), freeAt, obs: OBS }, alive = soft && soft.n === "kam" && performance.now() - soft.last < 500;
    if (alive) {
      soft.tgt = camTarget(A().pose(), soft.tgt, dir, val, o);
      return true;
    }
    const pose = A().pose();
    stopSoft();
    P().stop();
    mode = 1;
    setBtn();
    const pr = mkSoft("kam");
    pr.tgt = camTarget(pose, camOut(pose, SF(), freeAt), dir, val, o);
    soft = pr;
    A().run(pr);
    return true;
  }
  const release = () => {
    if (soft && soft.n === "kam") {
      soft = null;
      A() && A().stop();
    }
  };
  window.__camMode = { nudge, release, get: () => mode, set: (n, o) => {
    const r = setMode(n, o);
    if (n === 3) showHint();
    return r;
  }, list: () => Object.assign({}, NAMES), hint: showHint, soft: () => !!soft };
  const mkBtn = () => {
    if (btn) return true;
    if (!document.body) return false;
    const bar = document.getElementById("bar");
    if (!bar) return false;
    btn = document.createElement("button");
    btn.type = "button";
    btn.id = "kcam";
    btn.innerHTML = '<svg viewBox="0 0 24 24"><path d="M5 4l13 7-5.5 1.5L10 18z"/></svg>';
    btn.addEventListener("click", () => {
      if (setMode(mode % Object.keys(NAMES).length + 1) !== false) window.__zber && window.__zber.val({ p: "cam" }, mode);
    });
    bar.insertBefore(btn, bar.firstChild);
    setBtn();
    return true;
  };
  if (!OBS) {
    const iv = setInterval(() => {
      if (mkBtn()) clearInterval(iv);
    }, 600);
    setTimeout(() => clearInterval(iv), 12e4);
    const hideOld = () => {
      for (const id of ["bD1", "bD2", "bD3", "bD4"]) {
        const b = document.getElementById(id);
        if (b && SF()) b.style.display = "none";
      }
    };
    setInterval(hideOld, 2e3);
  }
  if (!OBS) {
    let mv = 0, mvT = 0;
    addEventListener("pointermove", (e) => {
      if (e.pointerType === "touch") return;
      const now = performance.now();
      if (now - mvT > 400) {
        mv = 0;
      }
      mvT = now;
      const d = Math.hypot(e.movementX || 0, e.movementY || 0);
      if (mode === 2) {
        mv += d;
        if (mv > 40) setMode(1, { fade: true });
      } else if (mode === 3 && (e.buttons & 1 || document.pointerLockElement)) {
        orbit.yaw -= (e.movementX || 0) * 5e-3;
        orbit.h = clamp(orbit.h + (e.movementY || 0) * 15e-4, 0.3, 1);
      }
    }, { passive: true, capture: true });
    addEventListener("wheel", (e) => {
      if (mode === 3) orbit.d = clamp(orbit.d + e.deltaY * 12e-4, 0.8, 2.4);
    }, { passive: true, capture: true });
    const stage = document.getElementById("stage") || document.body;
    const pick = (cx, cy) => {
      const s = SF();
      if (!s) return null;
      const r = stage.getBoundingClientRect(), nx = (cx - r.left) / r.width * 2 - 1, ny = -((cy - r.top) / r.height * 2 - 1);
      const rc = new THREE.Raycaster();
      camera.updateMatrixWorld();
      rc.setFromCamera({ x: nx, y: ny }, camera);
      const o = rc.ray.origin, d = rc.ray.direction, w = s.wpm;
      let last = null;
      for (let t = 0.1 * w; t < 14 * w; t += 0.03 * w) {
        const x = o.x + d.x * t, y = o.y + d.y * t, z = o.z + d.z * t;
        if (!s.hasFloor(x, z)) return last;
        if (y < s.heightAt(x, z) || y > s.roofAt(x, z)) return { x, y, z };
        last = { x, y, z };
      }
      return last;
    };
    const fly = (cx, cy) => {
      const s = SF(), p = P(), a = A();
      if (!s || !p || !a || !p.goTo) return;
      const T = pick(cx, cy);
      if (!T) return;
      const w = s.wpm, c = a.pose();
      let dx = c.x - T.x, dz = c.z - T.z;
      const dl = Math.hypot(dx, dz) || 1;
      dx /= dl;
      dz /= dl;
      const dist = clamp(dl / w, 0.9, 1.2), ym = clamp((T.y - s.floorY) / w, 0, 2.2);
      const def = { T: clamp(dl / (0.95 * w) + 1.6, 2.6, 6.5), hold: 2, label: "goto", stops: [{ p: [T.x + dx * dist * w, T.z + dz * dist * w], e: clamp(ym + 0.45, 0.8, 1.6), l: [T.x, ym, T.z], v: 0.5 }] };
      if (mode > 2) setMode(1, { silent: true });
      else if (mode === 2) {
        mode = 1;
        setBtn();
      }
      p.stop();
      p.goTo(def);
      toast("підліт");
    };
    stage.addEventListener("dblclick", (e) => {
      if (e.target.closest && e.target.closest("button")) return;
      fly(e.clientX, e.clientY);
    });
    let tapT = 0, tapX = 0, tapY = 0;
    stage.addEventListener("pointerup", (e) => {
      if (e.pointerType !== "touch") return;
      const now = performance.now();
      if (now - tapT < 380 && Math.hypot(e.clientX - tapX, e.clientY - tapY) < 28) {
        tapT = 0;
        fly(e.clientX, e.clientY);
      } else {
        tapT = now;
        tapX = e.clientX;
        tapY = e.clientY;
      }
    });
  }
  let lastSt = "", seen = /* @__PURE__ */ new Set();
  const EV = /^(come|zoom|dive|shake|nin|nout|hop)$/;
  setInterval(() => {
    const i = info();
    if (!i) return;
    if (i.state !== lastSt) {
      const ev = EV.test(i.state);
      lastSt = i.state;
      if (ev) dogEvent(i);
    }
    if (mode === 2 && P() && !P().state().auto && !P().state().playing) {
      mode = 1;
      setBtn();
      toast(NAMES[1]);
    }
  }, 250);
  function dogEvent(i) {
    const now = performance.now(), p = P();
    if (mode >= 3) return;
    const pl = p && p.state().playing;
    if (pl && pl !== "goto") {
      if (now - lastG.dog > 15e3 && p.glance("dog", 8.5 + Math.random() * 1.5)) lastG.dog = now;
    } else if (!OBS && !pl && /^(come|nin)$/.test(i.state) && now - lastHint > 8e3) {
      lastHint = now;
      showHint();
    }
  }
  (window.__chatHooks = window.__chatHooks || []).push((login, text) => {
    const t = String(text || "").trim().toLowerCase(), now = performance.now(), p = P();
    const nick = String(login || "").toLowerCase();
    const isNew = nick && !seen.has(nick);
    if (nick && seen.size < 3e3) seen.add(nick);
    if (!p || mode >= 3 || !p.state().playing || p.state().playing === "goto") return;
    if (now - lastG.chat < 25e3 || now - lastG.dog < 4e3) return;
    if (/^!(сніжка|снежка)/.test(t)) {
      if (p.glance("lookdog", 7)) lastG.chat = now;
    } else if (isNew && seen.size > 1) {
      if (p.glance([14.9, 1.6, 16.2], 6.5)) lastG.chat = now;
    }
  });
  const votes = /* @__PURE__ */ new Map();
  window.__chatHooks.push((login, text, tags, isMod) => {
    const t = String(text || "").trim().toLowerCase().replace(/\s+/g, " ");
    if (!/^!(вигнати( нейтана)?|нейтан геть|геть нейтан)$/.test(t)) return;
    const N = Ny();
    if (!N || !N.S) return;
    const now = performance.now();
    votes.set(String(login || "").toLowerCase(), now);
    for (const [k, v] of votes) if (now - v > 3e4) votes.delete(k);
    if (isMod || votes.size >= 3) {
      votes.clear();
      N.S.kick();
    }
  });
  try {
    P() && P().prepare && P().prepare();
  } catch {
  }
}
export {
  camFree,
  camOut,
  camTarget,
  initKamera
};
