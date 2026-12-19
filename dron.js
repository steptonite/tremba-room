const WPM = 5.884;
const D2R = Math.PI / 180;
const ease = (u) => u * u * u * (u * (6 * u - 15) + 10);
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const lerp = (a, b, t) => a + (b - a) * t;
const wrapPi = (a) => {
  a = (a + Math.PI) % (2 * Math.PI);
  if (a < 0) a += 2 * Math.PI;
  return a - Math.PI;
};
const angLerp = (a, b, t) => a + wrapPi(b - a) * t;
const rampK = (dt, tau) => 1 - Math.exp(-dt / tau);
let S = null;
async function makeSticker(THREE) {
  const N = 256, cv = document.createElement("canvas");
  cv.width = cv.height = N;
  const g = cv.getContext("2d");
  let img = null;
  try {
    const r = new URLSearchParams(location.search).has("dronavatar") ? await fetch("models/dron/avatar.png", { method: "HEAD" }) : { ok: false };
    if (r.ok) img = await new Promise((res) => {
      const im = new Image();
      im.onload = () => res(im);
      im.onerror = () => res(null);
      im.src = "models/dron/avatar.png";
    });
  } catch (e) {
  }
  g.beginPath();
  g.arc(N / 2, N / 2, N / 2 - 2, 0, 7);
  g.closePath();
  g.save();
  g.clip();
  if (img) {
    const s = Math.min(img.width, img.height);
    g.drawImage(img, (img.width - s) / 2, (img.height - s) / 2, s, s, 0, 0, N, N);
    g.restore();
  } else {
    const grd = g.createRadialGradient(N * 0.4, N * 0.35, 10, N / 2, N / 2, N * 0.75);
    grd.addColorStop(0, "#2a1c14");
    grd.addColorStop(1, "#0d0807");
    g.fillStyle = grd;
    g.fillRect(0, 0, N, N);
    g.restore();
    try {
      await document.fonts.load('800 190px "Fixel"');
    } catch (e) {
    }
    g.fillStyle = "#e9a23b";
    g.font = '800 190px "Fixel", system-ui, sans-serif';
    g.textAlign = "center";
    g.textBaseline = "alphabetic";
    g.fillText("T", N / 2, N * 0.68);
    g.fillRect(N * 0.3, N * 0.76, N * 0.4, 9);
  }
  g.beginPath();
  g.arc(N / 2, N / 2, N / 2 - 7, 0, 7);
  g.lineWidth = 11;
  g.strokeStyle = "#e9a23b";
  g.stroke();
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return { tex: t, real: !!img };
}
async function buildDrone(THREE) {
  const mc = document.createElement("canvas");
  mc.width = mc.height = 64;
  {
    const g = mc.getContext("2d"), r = g.createRadialGradient(24, 20, 2, 32, 32, 36);
    r.addColorStop(0, "#ffffff");
    r.addColorStop(0.5, "#b9b2ab");
    r.addColorStop(1, "#4b4540");
    g.fillStyle = r;
    g.fillRect(0, 0, 64, 64);
  }
  const matcap = new THREE.CanvasTexture(mc);
  matcap.colorSpace = THREE.SRGBColorSpace;
  const M = (c) => new THREE.MeshMatcapMaterial({ color: c, matcap });
  const carbon = M(2367775), duct = M(3420205), rim = M(4867135), dark = M(1118224), alum = M(9276038);
  const ledMat = new THREE.MeshBasicMaterial({ color: 16747038 }), ledMat2 = new THREE.MeshBasicMaterial({ color: 16756810 });
  const root = new THREE.Group();
  root.name = "dron1";
  const body = new THREE.Group();
  root.add(body);
  const box = (w, h, d, mat, x = 0, y = 0, z = 0) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    body.add(m);
    return m;
  };
  box(0.056, 4e-3, 0.092, carbon, 0, -0.012, 4e-3);
  box(0.052, 4e-3, 0.08, carbon, 0, 0.016, 4e-3);
  box(0.034, 0.02, 0.058, M(1776153), 0, 3e-3, 0.012);
  box(0.02, 0.012, 0.012, alum, 0, 3e-3, 0.046);
  const PX = 0.043, PZ = 0.043, R = 0.034, props = [];
  const tubeG = new THREE.CylinderGeometry(R, R, 0.03, 20, 1, true), ringG = new THREE.TorusGeometry(R + 1e-3, 32e-4, 6, 20);
  tubeG.translate(0, 2e-3, 0);
  ringG.rotateX(Math.PI / 2);
  const bladeG = new THREE.BoxGeometry(0.06, 12e-4, 75e-4);
  const discG = new THREE.CircleGeometry(R - 2e-3, 20);
  discG.rotateX(-Math.PI / 2);
  const discMat = new THREE.MeshBasicMaterial({ color: 14275272, transparent: true, opacity: 0.16, depthWrite: false, side: THREE.DoubleSide });
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    const tube = new THREE.Mesh(tubeG, duct);
    tube.material = duct.clone();
    tube.material.side = THREE.DoubleSide;
    tube.position.set(sx * PX, 0, sz * PZ);
    body.add(tube);
    const r1 = new THREE.Mesh(ringG, rim);
    r1.position.set(sx * PX, 0.0175, sz * PZ);
    body.add(r1);
    const r2 = new THREE.Mesh(ringG, rim);
    r2.position.set(sx * PX, -0.0135, sz * PZ);
    body.add(r2);
    const ax = (PX - 0.02) * 0.5 * sx, az = PZ * sz * 0.5 + (sz > 0 ? 4e-3 : 0);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(PX - 0.016, 8e-3, 0.01), carbon);
    arm.position.set(sx * (PX * 0.5 + 8e-3), 1e-3, sz * PZ * 0.62);
    arm.rotation.y = Math.atan2(sz * (PZ - 0) * 0, 1);
    body.add(arm);
    const motor = new THREE.Mesh(new THREE.CylinderGeometry(6e-3, 6e-3, 0.01, 10), alum);
    motor.position.set(sx * PX, 4e-3, sz * PZ);
    body.add(motor);
    const pg = new THREE.Group();
    pg.position.set(sx * PX, 0.011, sz * PZ);
    const b1 = new THREE.Mesh(bladeG, M(15787215));
    const b2 = b1.clone();
    b2.rotation.y = Math.PI / 2;
    pg.add(b1, b2);
    b1.material.transparent = b2.material.transparent = true;
    b1.material.opacity = b2.material.opacity = 0.55;
    const disc = new THREE.Mesh(discG, discMat);
    disc.position.y = 5e-4;
    pg.add(disc);
    pg.userData = { dir: sx * sz > 0 ? 1 : -1 };
    body.add(pg);
    props.push(pg);
  }
  const cam = new THREE.Group();
  cam.position.set(0, 4e-3, -0.05);
  cam.rotation.x = 22 * D2R;
  body.add(cam);
  const cbox = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.024, 0.02), dark);
  cam.add(cbox);
  const lens = new THREE.Mesh(new THREE.CylinderGeometry(74e-4, 74e-4, 0.01, 12), M(328965));
  lens.rotation.x = Math.PI / 2;
  lens.position.z = -0.013;
  cam.add(lens);
  const glint = new THREE.Mesh(new THREE.CircleGeometry(42e-4, 10), new THREE.MeshBasicMaterial({ color: 5930920 }));
  glint.position.z = -0.0185;
  glint.rotation.y = Math.PI;
  cam.add(glint);
  for (const sx of [-1, 1]) {
    const l = new THREE.Mesh(new THREE.SphereGeometry(42e-4, 8, 6), sx < 0 ? ledMat : ledMat2);
    l.position.set(sx * 0.024, 0, 0.05);
    body.add(l);
  }
  const ant = new THREE.Mesh(new THREE.CylinderGeometry(13e-4, 13e-4, 0.06, 5), dark);
  ant.position.set(8e-3, 0.04, 0.058);
  ant.rotation.x = -35 * D2R;
  body.add(ant);
  const tip = new THREE.Mesh(new THREE.SphereGeometry(25e-4, 6, 5), ledMat);
  tip.position.set(8e-3, 0.063, 0.074);
  body.add(tip);
  const st = await makeSticker(THREE);
  const stk = new THREE.Mesh(new THREE.CircleGeometry(0.023, 28), new THREE.MeshBasicMaterial({ map: st.tex, side: THREE.DoubleSide }));
  stk.rotation.x = -Math.PI / 2;
  stk.rotation.z = Math.PI;
  stk.position.set(0, 0.0185, 6e-3);
  body.add(stk);
  root.scale.setScalar(WPM);
  let tris = 0;
  root.traverse((o) => {
    if (o.isMesh) {
      const g = o.geometry;
      tris += (g.index ? g.index.count : g.attributes.position.count) / 3;
    }
  });
  return { root, body, props, tris: Math.round(tris), realAvatar: st.real, matcap };
}
async function loadRoom() {
  const pl = await (await fetch("shell_v2/planes.json")).json(), f = pl.planes.floor, c = pl.planes.ceiling;
  return { O: f.origin, E1: f.e1, E2: f.e2, L1: f.L1, L2: f.L2, FY: f.origin[1], CY: c.origin[1] };
}
function planFlight(R, cam, THREE) {
  const cp = cam.position.clone(), fwd = new THREE.Vector3(0, 0, -1).applyQuaternion(cam.quaternion);
  fwd.y = 0;
  if (fwd.lengthSq() < 1e-4) fwd.set(0, 0, -1);
  fwd.normalize();
  const right = new THREE.Vector3(-fwd.z, 0, fwd.x).multiplyScalar(1);
  const toUV = (x, z) => {
    const dx = x - R.O[0], dz = z - R.O[2];
    return [dx * R.E1[0] + dz * R.E1[2], dx * R.E2[0] + dz * R.E2[2]];
  };
  const toW = (u, v, y) => new THREE.Vector3(R.O[0] + R.E1[0] * u + R.E2[0] * v, y, R.O[2] + R.E1[2] * u + R.E2[2] * v);
  const M = 0.9 * WPM;
  const clampW = (p) => {
    const [u, v] = toUV(p.x, p.z);
    const uu = clamp(u, M, R.L1 - M), vv = clamp(v, M, R.L2 - M);
    if (uu !== u || vv !== v) {
      const q = toW(uu, vv, p.y);
      p.x = q.x;
      p.z = q.z;
    }
    return p;
  };
  const yMin = R.FY + 1.05 * WPM, yMax = R.CY - 0.6 * WPM;
  const Y = (h) => clamp(cp.y + h * WPM, yMin, yMax);
  return { cp, fwd, right, toUV, toW, clampW, Y, yMin, yMax };
}
async function initDron(ctx) {
  try {
    window.__dron1Api = ctx.api;
  } catch (e) {
  }
  if (S || ctx.qs.get("dron") === "0") return null;
  const { scene, THREE, camera, qs, OBS, api, meta } = ctx;
  const R = await loadRoom().catch(() => null);
  if (!R) return null;
  const drone = await buildDrone(THREE);
  drone.root.visible = false;
  scene.add(drone.root);
  S = { THREE, scene, camera, qs, OBS, api, meta, R, drone, home: ctx.home, flight: null, preset: null, lastCmd: -1e9, paused: false, ready: true };
  if (!OBS) {
    const st = document.createElement("style");
    st.textContent = "#bar button.d1on{color:var(--amber)}#bar button.d1on::after{content:'';position:absolute;left:50%;bottom:2px;width:4px;height:4px;margin-left:-2px;border-radius:50%;background:var(--amber)}";
    document.head.appendChild(st);
    const icons = [
      ["Проліт", '<path d="M3.5 17c4-9 7 4 10-4s5-5 7-9"/><path d="M17 4h3.5v3.5"/>'],
      ["Розворот", '<path d="M19.5 12a7.5 7.5 0 1 1-2.6-5.7"/><path d="M18 3v4h-4"/><circle cx="12" cy="12" r="1.5"/>'],
      ["Облет столу", '<ellipse cx="12" cy="12" rx="9" ry="4.2"/><rect x="9.5" y="10" width="5" height="3" rx=".6"/><circle cx="21" cy="12" r="1.3"/>'],
      ["Повернутись", '<path d="M4 12.5l8-7 8 7"/><path d="M6.5 11v8h11v-8"/><path d="M10 19v-5h4v5"/>']
    ];
    const anchor = document.getElementById("bAuto");
    if (anchor) {
      let after = anchor;
      S.btns = [];
      icons.forEach(([name, svg], i) => {
        const b = document.createElement("button");
        b.type = "button";
        b.id = "bD" + (i + 1);
        b.title = i + 1 + " · " + name;
        b.setAttribute("aria-label", "Пресет польоту: " + name);
        b.innerHTML = '<svg viewBox="0 0 24 24">' + svg + "</svg>";
        b.addEventListener("click", () => startPreset(i + 1));
        after.after(b);
        after = b;
        S.btns.push(b);
      });
    }
  }
  loop();
  window.__dron = {
    S,
    tris: drone.tris,
    cmd: () => dronCmd("test", "!дрон"),
    preset: startPreset,
    state: () => ({ flight: !!S.flight, preset: S.preset && S.preset.n, vis: drone.root.visible }),
    place(p) {
      S.flight = null;
      drone.root.visible = true;
      drone.root.position.set(p.x, p.y, p.z);
      drone.root.rotation.set(p.pitch || 0, p.yaw || 0, p.roll || 0, "YXZ");
      S.frozen = true;
    },
    unfreeze() {
      S.frozen = false;
      drone.root.visible = !!S.flight;
    },
    sim(n) {
      const pr = startPreset(n, true);
      if (!pr) return null;
      const out = [];
      let r;
      for (let i = 0; i < 4e3 && (r = pr.step(1 / 30)); i++) out.push({ x: r.x, y: r.y, z: r.z, yaw: r.yaw, pitch: r.pitch, roll: pr.roll });
      return { T: pr.T, poses: out };
    },
    step(dt) {
      S.manual = true;
      if (S.flight) stepFlight(dt, performance.now());
      return S.flight ? { ph: S.flight.ph, t: +S.flight.t.toFixed(2), u: +S.flight.u.toFixed(3), x: S.flight.pos.x, y: S.flight.pos.y, z: S.flight.pos.z } : null;
    }
  };
  return S;
}
function dronCmd(name, text) {
  if (!S || !S.ready) return;
  const now = performance.now();
  if (S.flight || now - S.lastCmd < 5e3) return;
  S.lastCmd = now;
  S.cmdBy = String(name || "").slice(0, 24);
  const THREE = S.THREE, R = S.R, cam = S.camera;
  cam.updateMatrixWorld();
  const B = planFlight(R, cam, THREE);
  let sc = S.meta && S.meta.screen_corners, s0;
  if (sc && sc.length === 4) {
    const bl = sc[3], br = sc[2], mid = [(bl[0] + br[0]) / 2, (bl[1] + br[1]) / 2, (bl[2] + br[2]) / 2];
    const tl = sc[0], tr = sc[1];
    const ex = [tr[0] - tl[0], tr[2] - tl[2]], l = Math.hypot(ex[0], ex[1]) || 1;
    let nx = ex[1] / l, nz = -ex[0] / l;
    const toRoom = [R.O[0] + R.E1[0] * R.L1 * 0.5 + R.E2[0] * R.L2 * 0.5 - mid[0], R.O[2] + R.E1[2] * R.L1 * 0.5 + R.E2[2] * R.L2 * 0.5 - mid[2]];
    if (nx * toRoom[0] + nz * toRoom[1] < 0) {
      nx = -nx;
      nz = -nz;
    }
    s0 = new THREE.Vector3(mid[0] + nx * 0.3 * WPM, mid[1] - 0.1 * WPM, mid[2] + nz * 0.3 * WPM);
    S.sn = [nx, nz];
  } else s0 = B.toW(R.L1 * 0.5, R.L2 - 1.2 * WPM, R.FY + 1.3 * WPM);
  const H = (h) => B.Y(h);
  const ctr = B.clampW(B.cp.clone().addScaledVector(B.fwd, 1.9 * WPM));
  const rad = 1.2 * WPM;
  const a0 = Math.atan2(s0.z - ctr.z, s0.x - ctr.x);
  const pts = [s0.clone(), new THREE.Vector3(s0.x + (S.sn ? S.sn[0] : 0) * 0.7 * WPM, s0.y + 0.18 * WPM, s0.z + (S.sn ? S.sn[1] : 0) * 0.7 * WPM), B.clampW(new THREE.Vector3(s0.x + (S.sn ? S.sn[0] : 0) * 1.7 * WPM, H(-0.3), s0.z + (S.sn ? S.sn[1] : 0) * 1.7 * WPM))];
  const hs = [-0.35, -0.1, 0.25, 0.05, -0.2, 0.1];
  for (let i = 0; i < 6; i++) {
    const a = a0 + (i + 1) * (Math.PI * 2 / 7) * (S.dir = 1);
    pts.push(B.clampW(new THREE.Vector3(ctr.x + Math.cos(a) * rad, H(hs[i]), ctr.z + Math.sin(a) * rad)));
  }
  const curve = new THREE.CatmullRomCurve3(pts, false, "centripetal");
  const len = curve.getLength();
  S.flight = { t: 0, B, curve, len, ph: "lap", u: 0, v: 0, s0: s0.clone(), pos: s0.clone(), yaw: 0, pitch: 0, roll: 0, vel: new THREE.Vector3(), speed: 0, lapT: len / (1.15 * WPM), peekT: 0, leaveT: 0, peekFrom: null, leaveFrom: null, phase0: Math.random() * 7 };
  S.drone.root.visible = true;
  S.drone.root.position.copy(s0);
  S.flight.yaw = Math.atan2(-(pts[1].x - s0.x), -(pts[1].z - s0.z));
}
function loop() {
  const THREE = S.THREE;
  let last = performance.now();
  const f = (t) => {
    requestAnimationFrame(f);
    const dt = Math.min(0.1, (t - last) / 1e3);
    last = t;
    if (document.hidden) return;
    spin(dt);
    if (S.frozen) return;
    if (S.flight && !S.manual) stepFlight(dt, t);
  };
  requestAnimationFrame(f);
}
function spin(dt) {
  const d = S.drone;
  if (!d.root.visible) return;
  S.spinT = (S.spinT || 0) + dt;
  for (let i = 0; i < d.props.length; i++) {
    const p = d.props[i];
    p.rotation.y += p.userData.dir * 61 * dt * (1 + 0.04 * Math.sin(S.spinT * 3 + i));
  }
}
const smoothstepT = (x) => {
  x = clamp(x, 0, 1);
  return x * x * (3 - 2 * x);
};
function stepFlight(dt, now) {
  const THREE = S.THREE, F = S.flight, d = S.drone, B = F.B, cam = S.camera, R = S.R;
  F.t += dt;
  const prev = F.pos.clone();
  cam.updateMatrixWorld();
  const cf = new THREE.Vector3(0, 0, -1).applyQuaternion(cam.quaternion);
  const faceYaw = Math.atan2(-cf.x, -cf.z);
  let target = null, faceMix = 0, pitchBias = 0, rollBias = 0, scl = 1;
  if (F.ph === "lap") {
    const ramp = smoothstepT(F.t / 1.6);
    const vmod = 1 + 0.26 * Math.sin(F.t * 0.9 + F.phase0) + 0.1 * Math.sin(F.t * 2.1);
    F.speed = lerp(F.speed, 1.2 * WPM * vmod * (0.3 + 0.7 * ramp), rampK(dt, 0.7));
    F.u = Math.min(1, F.u + F.speed * dt / F.len);
    target = F.curve.getPointAt(F.u);
    if (F.u >= 0.995) {
      F.ph = "peek";
      F.peekT = 0;
      F.peekFrom = F.pos.clone();
    }
  } else if (F.ph === "peek") {
    F.peekT += dt;
    const dist = 0.8 * WPM, tgt = new THREE.Vector3(cam.position.x + cf.x * dist, cam.position.y + cf.y * dist - 0.03 * WPM, cam.position.z + cf.z * dist);
    const arrive = 2.8, hold = 2.6, k = smoothstepT(F.peekT / arrive);
    target = F.peekFrom.clone().lerp(tgt, k).addScaledVector(B.right, Math.sin(k * Math.PI) * 0.35 * WPM);
    const turn = smoothstepT((F.peekT - arrive * 0.5) / (arrive * 0.5 + 0.4));
    faceMix = turn;
    pitchBias = 66 * D2R * turn;
    if (F.peekT > arrive) {
      const hp = F.peekT - arrive;
      target = tgt.clone();
      target.y += Math.sin(hp * 2.3) * 0.01 * WPM;
      target.addScaledVector(B.right, Math.sin(hp * 1.7 + 1) * 8e-3 * WPM);
      pitchBias += Math.sin(hp * 3.1) * 4 * D2R;
      rollBias = Math.sin(hp * 2) * 7 * D2R;
      if (hp > hold) {
        F.ph = "leave";
        F.leaveT = 0;
        F.leaveV = new THREE.Vector3();
        F.leaveDir = new THREE.Vector3(cf.x, 0, cf.z).normalize();
      }
    }
  } else if (F.ph === "leave") {
    F.leaveT += dt;
    const u = F.leaveT;
    const sp = WPM * (0.35 + 2.4 * smoothstepT(u / 2.2));
    const dirv = F.leaveDir.clone().addScaledVector(B.right, 0.6 * smoothstepT(u / 1.6)).normalize();
    F.leaveV.lerp(dirv.multiplyScalar(sp), rampK(dt, 0.45));
    target = F.pos.clone().addScaledVector(F.leaveV, dt);
    target.y += 0.25 * WPM * dt * smoothstepT(u / 1.6);
    const [uu, vv] = B.toUV(target.x, target.z), m = 0.25 * WPM;
    if (uu < m || uu > R.L1 - m || vv < m || vv > R.L2 - m) {
      F.leaveV.multiplyScalar(0);
      target.copy(F.pos);
    }
    pitchBias = lerp(66 * D2R, 0, smoothstepT(u / 0.7));
    faceMix = 1;
    scl = 1 - smoothstepT((u - 1.9) / 1.1);
    if (u > 3.1) {
      endFlight();
      return;
    }
  }
  F.pos.copy(target);
  F.vel.copy(F.pos).sub(prev).divideScalar(Math.max(dt, 1e-3));
  const hs = Math.hypot(F.vel.x, F.vel.z);
  const velYaw = hs > 0.12 * WPM ? Math.atan2(-F.vel.x, -F.vel.z) : F.yaw;
  const yawT = angLerp(velYaw, faceYaw, faceMix), yawPrev = F.yaw;
  F.yaw = angLerp(F.yaw, yawT, rampK(dt, 0.32));
  const yawRate = wrapPi(F.yaw - yawPrev) / Math.max(dt, 1e-3);
  const pitchT = -clamp(hs / WPM * 0.17, 0, 0.4) * (1 - faceMix * 0.8) + pitchBias;
  F.pitch = lerp(F.pitch, pitchT, rampK(dt, 0.3));
  const rollT = clamp(yawRate * 0.34, -0.5, 0.5) * (1 - faceMix * 0.7) + rollBias + Math.sin(now * 21e-4 + F.phase0) * 0.012;
  F.roll = lerp(F.roll, rollT, rampK(dt, 0.22));
  d.root.position.copy(F.pos);
  d.root.position.y += Math.sin(now * 0.011 + F.phase0) * 12e-4 * WPM;
  d.root.rotation.set(F.pitch + Math.sin(now * 0.017) * 4e-3, F.yaw, F.roll + Math.sin(now * 0.013 + 2) * 4e-3, "YXZ");
  d.root.scale.setScalar(WPM * Math.max(1e-3, scl));
  d.root.visible = true;
}
function endFlight() {
  S.flight = null;
  S.drone.root.visible = false;
  S.drone.root.scale.setScalar(WPM);
}
const poseOf = (p) => ({ x: p.x, y: p.y, z: p.z, yaw: p.yaw, pitch: p.pitch });
function unwrapSeq(a) {
  const o = [a[0]];
  for (let i = 1; i < a.length; i++) {
    let d = wrapPi(a[i] - a[i - 1]);
    o.push(o[i - 1] + d);
  }
  return o;
}
function camPoses(meta, THREE) {
  const out = [];
  for (const c of meta.cams || []) {
    if (!c.q || c.p[1] < -1.1) continue;
    const q = new THREE.Quaternion(...c.q), f = new THREE.Vector3(0, 0, -1).applyQuaternion(q);
    out.push({ x: c.p[0], y: c.p[1], z: c.p[2], yaw: Math.atan2(-f.x, -f.z), pitch: Math.asin(clamp(f.y, -1, 1)) });
  }
  return out;
}
function pickPoints(cams, n) {
  if (!cams.length) return [];
  const sel = [0], dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
  while (sel.length < Math.min(n, cams.length)) {
    let bi = -1, bd = -1;
    for (let i = 0; i < cams.length; i++) {
      const m = Math.min(...sel.map((j) => dist(cams[i], cams[j])));
      if (m > bd) {
        bd = m;
        bi = i;
      }
    }
    sel.push(bi);
  }
  const order = [sel[0]], rest = sel.slice(1);
  while (rest.length) {
    const l = cams[order[order.length - 1]];
    let bi = 0, bd = 1e9;
    rest.forEach((j, k) => {
      const d = dist(l, cams[j]);
      if (d < bd) {
        bd = d;
        bi = k;
      }
    });
    order.push(rest.splice(bi, 1)[0]);
  }
  return order.map((i) => cams[i]);
}
const wob = (t, a = 1) => ({ p: Math.sin(t * 5.3) * 22e-4 * a + Math.sin(t * 11.7 + 1) * 12e-4 * a, y: Math.sin(t * 4.1 + 2) * 26e-4 * a + Math.sin(t * 9.3) * 13e-4 * a, r: Math.sin(t * 3.7) * 4e-3 * a + Math.sin(t * 8.9 + 3) * 2e-3 * a });
function mkBlend(from, to, T) {
  return (t) => {
    const k = ease(clamp(t / T, 0, 1));
    return { x: lerp(from.x, to.x, k), y: lerp(from.y, to.y, k), z: lerp(from.z, to.z, k), yaw: angLerp(from.yaw, to.yaw, k), pitch: lerp(from.pitch, to.pitch, k) };
  };
}
function startPreset(n, sim) {
  if (!S || S.OBS && !sim || !S.api) return;
  const THREE = S.THREE, api = S.api, start = api.pose();
  let T = 8, fn = null;
  if (n === 1) {
    const pts = pickPoints(camPoses(S.meta, THREE), 7);
    if (pts.length < 3) return;
    const ys = unwrapSeq([start.yaw, ...pts.map((p) => p.yaw)]);
    const P = [{ x: start.x, y: start.y, z: start.z, yaw: ys[0], pitch: start.pitch }, ...pts.map((p, i) => ({ ...p, yaw: ys[i + 1] }))];
    const posC = new THREE.CatmullRomCurve3(P.map((p) => new THREE.Vector3(p.x, p.y, p.z)), false, "centripetal");
    const angC = new THREE.CatmullRomCurve3(P.map((p) => new THREE.Vector3(p.yaw, p.pitch, 0)), false, "centripetal");
    const L = posC.getLength();
    T = clamp(L / (0.9 * WPM), 9, 22);
    fn = (t2) => {
      const k = t2 / T, prof = ease(clamp(k * 1, 0, 1));
      let u = prof + 0.035 * Math.sin(k * Math.PI * 4) * Math.sin(k * Math.PI);
      u = clamp(u, 0, 1);
      const tt = posC.getUtoTmapping(u), p = posC.getPoint(tt), a = angC.getPoint(tt), w = wob(t2);
      return { x: p.x, y: p.y, z: p.z, yaw: a.x, pitch: clamp(a.y, -0.5, 0.5) + w.p, roll: w.r, _y: a.x };
    };
  } else if (n === 2) {
    const hy = (S.home || start).yaw, Cc = hy + 177 * D2R, half = 40 * D2R, mar = 10 * D2R, cap = 150 * D2R;
    const dd = ((Cc - start.yaw) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI);
    const A1 = clamp(dd - half - mar, 0, cap), A2 = clamp(2 * Math.PI - dd - half - mar, 0, cap);
    const vmax = 41 * D2R, L1 = 1.875 * A1 / vmax, L2 = 1.875 * A2 / vmax, Pz = 0.6;
    const Lb = 1.875 * (A1 + A2) / vmax;
    const Ld = 1.875 * A2 / vmax;
    const tA = L1, tB = tA + Pz, tC = tB + Lb, tD = tC + Pz;
    T = tD + Ld;
    const ang = (t2) => {
      if (t2 < tA) return A1 * ease(t2 / L1);
      if (t2 < tB) return A1;
      if (t2 < tC) return A1 - (A1 + A2) * ease((t2 - tB) / Lb);
      if (t2 < tD) return -A2;
      return -A2 + A2 * ease(clamp((t2 - tD) / Ld, 0, 1));
    };
    fn = (t2) => {
      const w = wob(t2, 1.2);
      return { x: start.x + Math.sin(t2 * 0.7) * 0.012 * WPM, y: start.y + w.y * WPM * 0.6, z: start.z + Math.cos(t2 * 0.55) * 0.012 * WPM, yaw: start.yaw + ang(t2), pitch: lerp(start.pitch, -0.03, ease(clamp(t2 / 2, 0, 1))) + w.p, roll: w.r };
    };
  } else if (n === 3) {
    const c = S.table || (S.table = tableCenter(S));
    const r = c.r, a0 = c.arc ? frontAz(S, c) : Math.atan2(start.z - c.z, start.x - c.x), a1 = a0 + (S.orbitDir = S.orbitDir === 1 ? -1 : 1) * 2 * Math.PI * 0.92;
    const arcH = Math.min(c.arc || 0, 32) * Math.PI / 180, dirA = S.orbitDir;
    const dist0 = Math.hypot(start.x - c.x, start.z - c.z), Tin = c.arc ? clamp(Math.abs(dist0 - r) / (0.9 * WPM) + 1.8, 2.4, 7) : 2.4, Torb = 13;
    T = Tin + Torb + 1.4;
    const lookAt = (x, y, z) => ({ yaw: Math.atan2(-(c.x - x), -(c.z - z)), pitch: Math.atan2(c.y - y, Math.hypot(c.x - x, c.z - z)) });
    const orb = (t2) => {
      const k = ease(clamp((t2 - Tin * 0.4) / (Torb + Tin * 0.6), 0, 1));
      const a = c.arc ? a0 + dirA * arcH * Math.sin(2 * Math.PI * k) : a0 + (a1 - a0) * k;
      return { x: c.x + Math.cos(a) * r, y: c.y + (c.arc ? Math.max(c.h, 5) : c.h) + Math.sin(t2 * 0.5) * 0.05 * WPM, z: c.z + Math.sin(a) * r };
    };
    fn = (t2) => {
      const o = orb(t2), la = lookAt(o.x, o.y, o.z), w = wob(t2);
      const kin = ease(clamp(t2 / Tin, 0, 1));
      const yawA = start.yaw + wrapPi(la.yaw - start.yaw), kk = kin;
      const k1 = clamp(t2 / Tin, 0, 1), px = lerp(start.x, o.x, ease(k1)), py = lerp(start.y, o.y, ease(k1)), pz = lerp(start.z, o.z, ease(k1));
      const dtt = 0.05, o2 = orb(t2 + dtt), yr = wrapPi(lookAt(o2.x, o2.y, o2.z).yaw - la.yaw) / dtt;
      return { x: px, y: py, z: pz, yaw: angLerp(start.yaw, la.yaw, kk), pitch: lerp(start.pitch, la.pitch, kk) + w.p, roll: clamp(-yr * 0.25, -0.12, 0.12) + w.r };
    };
  } else if (n === 4) {
    const h = S.home || start;
    T = clamp(Math.hypot(h.x - start.x, h.y - start.y, h.z - start.z) / (0.9 * WPM) + 2.2, 3.5, 12);
    const toH = { ...h, yaw: start.yaw + wrapPi(h.yaw - start.yaw) };
    const bl = mkBlend(start, toH, T);
    fn = (t2) => {
      const p = bl(t2), w = wob(t2, 0.7), side = Math.sin(clamp(t2 / T, 0, 1) * Math.PI) * 0.4;
      return { ...p, pitch: p.pitch + w.p, roll: w.r - side * 0 };
    };
  } else return;
  const rollSm = { v: 0 };
  let t = 0, prevYaw = start.yaw;
  const preset = { n, T, step(dt) {
    t += dt;
    if (t >= T) {
      const e = fn(T);
      setBtn(0);
      this.roll = 0;
      api.lastPose = e;
      return null;
    }
    const s = fn(t);
    const yr = wrapPi(s.yaw - prevYaw) / Math.max(dt, 1e-3);
    prevYaw = s.yaw;
    const rollT = clamp((s.roll || 0) + yr * 0.12, -0.105, 0.105);
    rollSm.v = lerp(rollSm.v, rollT, rampK(dt, 0.25));
    this.roll = rollSm.v;
    return { x: s.x, y: s.y, z: s.z, yaw: s.yaw, pitch: s.pitch };
  }, roll: 0, stop() {
    setBtn(0);
    if (S.preset === preset) S.preset = null;
  } };
  if (sim) return preset;
  S.preset = preset;
  setBtn(n);
  api.run(preset);
}
function setBtn(n) {
  if (!S || !S.btns) return;
  S.btns.forEach((b, i) => b.classList.toggle("d1on", i + 1 === n));
}
function stopPreset() {
  setBtn(0);
  if (S) S.preset = null;
}
function frontAz(S2, c) {
  const THREE = S2.THREE;
  let sx = 0, sz = 0, n = 0;
  for (const p of camPoses(S2.meta, THREE)) {
    const dx = c.x - p.x, dz = c.z - p.z, d = Math.hypot(dx, dz);
    if (d < 8 || d > 20) continue;
    if (Math.abs(wrapPi(Math.atan2(-dx, -dz) - p.yaw)) > 25 * D2R) continue;
    const a = Math.atan2(-dz, -dx);
    sx += Math.cos(a);
    sz += Math.sin(a);
    n++;
  }
  return n ? Math.atan2(sz, sx) : Math.atan2(S2.home.z - c.z, S2.home.x - c.x);
}
function tableCenter(S2) {
  const t = S2.meta && S2.meta.table;
  if (t && t.c) return { x: t.c[0], y: t.c[1], z: t.c[2], r: t.r || 1.7, h: t.h || 0.05, arc: t.arc || 0 };
  const THREE = S2.THREE, h = S2.home, cams = camPoses(S2.meta, THREE);
  let cx = 0, cz = 0, n = 0;
  for (const c of cams) {
    cx += c.x;
    cz += c.z;
    n++;
  }
  cx /= n || 1;
  cz /= n || 1;
  return { x: cx, y: h ? h.y : 0, z: cz, r: 1.7, h: 0.05 };
}
export {
  dronCmd,
  initDron,
  startPreset,
  stopPreset
};
