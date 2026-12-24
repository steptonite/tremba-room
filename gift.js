const AMB = "#e9a23b", PAPER = "#f0e4cf", DARK = "#150d0a";
const sm = (x) => {
  x = Math.max(0, Math.min(1, x));
  return x * x * (3 - 2 * x);
};
const wrapA = (a) => {
  while (a > Math.PI) a -= 2 * Math.PI;
  while (a < -Math.PI) a += 2 * Math.PI;
  return a;
};
const yawTo = (f, t) => ({ yaw: Math.atan2(-(t.x - f.x), -(t.z - f.z)), pitch: Math.atan2(t.y - f.y, Math.hypot(t.x - f.x, t.z - f.z)) });
const BDAY = /(^|[^а-яіїєґa-z])(з\s*др|з\s*днем|вітаю|hb|happy\s*birthday|bday)([^а-яіїєґa-z]|$)|🎂|🍰/i;
const PALN = ["#ff6a3d", "#1e90ff", "#2ecc71", "#daa520", "#ff69b4", "#9acd32", "#00ced1", "#b57cff"];
import * as GEO_ from "./gift_geo.js";
import { snd } from "./sound.js?v=2312_k32f";
function createGift(C) {
  const { THREE, scene, camera, scr, qs, stage } = C;
  const WUP = new THREE.Vector3(0, 1, 0);
  const num = (k, d, a, b) => {
    const v = qs.has(k) ? +qs.get(k) : d;
    return Number.isFinite(v) ? Math.max(a, Math.min(b, v)) : d;
  };
  const NEED = Math.round(num("need", 400, 1, 5e3)), AUTO = num("auto", 120, 0, 3600), ENDAFTER = num("endAfter", 0, 0, 600);
  const SIM = qs.get("sim") === "1", SIMRATE = num("simrate", 3, 0.2, 20);
  const MPU = 5.884;
  const _bz = (qs.get("box") || "5,5").split(",").map(Number), FLOOR = num("floor", GEO_.floorAt(Number.isFinite(_bz[0]) ? _bz[0] : 5, Number.isFinite(_bz[1]) ? _bz[1] : 5), -50, 50);
  const bxz = (qs.get("box") || "5,5").split(",").map(Number);
  const BOX = { x: Number.isFinite(bxz[0]) ? bxz[0] : 5, z: Number.isFinite(bxz[1]) ? bxz[1] : 5 };
  let J = { title: "", lines: [], from_a: { name: "", text: "" }, from_b: { name: "", text: "" }, studio: "", wish: "Бажання загадано" };
  let WISHES = ["Філіпе, з Новим роком! Нехай кожен стрім буде як перший: з драйвом і радістю.", "Бажаємо тобі міцного здоровʼя, гарного настрою і чату, який завжди поруч.", "Нехай усе, що ти задумав, виходить з першого разу!", "З Новим роком! Дякуємо за стріми, з якими тепло.", "Щастя, натхнення і багато нових історій на каналі!", "Ти найкращий! Хай цей рік принесе тільки класні сюрпризи.", "Хай ідей буде більше, ніж часу, а часу вистачає на все.", "З Новим роком, Філіпе! Хай збуваються навіть дрібні бажання.", "Тепла, світла і гарних людей навколо. З Новим роком!", "Нехай стрімів буде багато, а лагів жодного!", "Усього найкращого тобі, друже! Ми з тобою.", "Хай рік буде щедрим на добрі новини. З Новим роком!"];
  fetch("gift_wishes.json").then((r) => r.json()).then((j) => {
    const w = (j && j.wishes || []).map((x) => String(x).trim()).filter((x) => x && x.length < 200);
    if (w.length >= 3) WISHES = w;
  }).catch(() => {
  });
  const BAD = /(х[уyu]й|хуї|пизд|пізд|(?:^|[^а-яіїєґё])(?:за|на|у|ви|від|до|по|при|роз|з|пере|об|під|від)?[єеїё]б[аыуиеоі]|ёб|бл[яa]д|сук[аиу]\b|мудак|залуп|шлюх|педик|нахуй|нахер|говн|pidor|fuck|shit|nigg)/i, URLR = /(https?:\/\/|www\.|[a-z0-9-]+\.(com|net|org|ua|ru|io|gg|tv|me|co|ly|app|xyz)\b)/i;
  const okText = (s) => !BAD.test(s) && !URLR.test(s);
  fetch("gift.json").then((r) => r.json()).then((j) => {
    J = Object.assign(J, j);
  }).catch(() => {
  });
  const S = { phase: "off", T: 0, t0: 0, cover: 0, coverT: 0, prog: 0, count: 0, openers: /* @__PURE__ */ new Map(), seen: /* @__PURE__ */ new Set(), blown: /* @__PURE__ */ new Set(), out: 0, wishT: -99, studioT: 0, wallT: 0, pend: [], pauseUntil: 0, tp: null, tg: null, focus: null, cur: 0, wasPaused: false, lastFocus: 0, flash: 0, shake: 0, mile: 0, lastDraw: 0, simAcc: 0, autoT: 0, camHold: null, prismK: 1, hidden: [], tour: null, tourCard: null };
  S.q = [];
  S.hid = false;
  const root = new THREE.Group();
  root.visible = false;
  scene.add(root);
  const R = scr.Q[1].clone().sub(scr.Q[0]).normalize(), UP = scr.Q[0].clone().sub(scr.Q[3]).normalize(), N = scr.n.clone();
  const tex = (cv) => {
    const t = new THREE.CanvasTexture(cv);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = Math.min(16, C.renderer && C.renderer.capabilities && C.renderer.capabilities.getMaxAnisotropy() || 8);
    return t;
  };
  const mk = (w, h, f) => {
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    f(c.getContext("2d"), w, h);
    return c;
  };
  const BW = 2.6, BH = 2, LH = 0.42;
  const boxC = new THREE.Vector3(BOX.x, FLOOR + BH / 2, BOX.z);
  const kraft = (shade, mark) => tex(mk(256, 256, (x, w, h) => {
    x.fillStyle = shade;
    x.fillRect(0, 0, w, h);
    for (let i = 0; i < 700; i++) {
      x.fillStyle = `rgba(${60 + Math.random() * 40 | 0},${40 + Math.random() * 30 | 0},20,${Math.random() * 0.07})`;
      x.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 14, 1);
    }
    x.strokeStyle = "rgba(60,36,14,.35)";
    x.lineWidth = 3;
    x.strokeRect(2, 2, w - 4, h - 4);
    if (mark) {
      x.fillStyle = "rgba(20,12,8,.78)";
      x.font = "800 40px Fixel, system-ui, sans-serif";
      try {
        x.fontStretch = "condensed";
      } catch {
      }
      x.textAlign = "center";
      x.save();
      x.translate(w / 2, h * 0.7);
      x.rotate(-0.06);
      x.fillText("посилка", 0, 0);
      x.restore();
      x.strokeStyle = "rgba(20,12,8,.7)";
      x.lineWidth = 4;
      x.strokeRect(w / 2 - 78, h * 0.7 - 44, 156, 58);
    }
  }));
  const glowTop = new THREE.MeshBasicMaterial({ color: 3810322 });
  const sideMats = [kraft("#b98a56", 1), kraft("#a97c4a", 0), glowTop, kraft("#8c6538", 0), kraft("#b0824e", 1), kraft("#9a7142", 0)].map((m) => m.isTexture ? new THREE.MeshBasicMaterial({ map: m }) : m);
  const body = new THREE.Mesh(new THREE.BoxGeometry(BW, BH, BW), sideMats);
  body.position.copy(boxC);
  const lidMat = [kraft("#c39460", 0), kraft("#b5884f", 0), kraft("#c9996a", 0), kraft("#a97c4a", 0), kraft("#bd8e58", 0), kraft("#b0824e", 0)].map((t) => new THREE.MeshBasicMaterial({ map: t }));
  const lid = new THREE.Mesh(new THREE.BoxGeometry(BW + 0.24, LH, BW + 0.24), lidMat);
  const grp = new THREE.Group();
  grp.position.set(BOX.x, FLOOR, BOX.z);
  body.position.set(0, BH / 2, 0);
  grp.add(body);
  const lidHome = new THREE.Vector3(0, BH + LH / 2 - 0.02, 0);
  lid.position.copy(lidHome);
  grp.add(lid);
  const ribMat = new THREE.MeshBasicMaterial({ color: AMB, transparent: true });
  const bandA = new THREE.Mesh(new THREE.BoxGeometry(0.55, BH + LH + 0.1, BW + 0.3), ribMat), bandB = new THREE.Mesh(new THREE.BoxGeometry(BW + 0.3, BH + LH + 0.1, 0.55), ribMat);
  bandA.position.set(0, (BH + LH) / 2, 0);
  bandB.position.copy(bandA.position);
  grp.add(bandA, bandB);
  const bow = new THREE.Group();
  bow.position.set(0, BH + LH + 0.1, 0);
  for (const s of [-1, 1]) {
    const l = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.1, 6, 14), ribMat);
    l.position.x = s * 0.36;
    l.rotation.set(Math.PI / 2.4, 0, s * 0.5);
    bow.add(l);
  }
  bow.add(new THREE.Mesh(new THREE.SphereGeometry(0.17, 8, 6), ribMat));
  grp.add(bow);
  root.add(grp);
  const glowTex = tex(mk(64, 64, (x) => {
    const g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, "rgba(255,240,200,1)");
    g.addColorStop(0.35, "rgba(255,200,110,.5)");
    g.addColorStop(1, "rgba(255,170,60,0)");
    x.fillStyle = g;
    x.fillRect(0, 0, 64, 64);
  }));
  const beamTex = tex(mk(64, 256, (x, w, h) => {
    const g = x.createLinearGradient(0, h, 0, 0);
    g.addColorStop(0, "rgba(255,226,160,.95)");
    g.addColorStop(0.5, "rgba(255,200,120,.35)");
    g.addColorStop(1, "rgba(255,190,110,0)");
    x.fillStyle = g;
    x.fillRect(0, 0, w, h);
    const e = x.createLinearGradient(0, 0, w, 0);
    e.addColorStop(0, "rgba(0,0,0,1)");
    e.addColorStop(0.5, "rgba(0,0,0,0)");
    e.addColorStop(1, "rgba(0,0,0,1)");
    x.globalCompositeOperation = "destination-out";
    x.fillStyle = e;
    x.fillRect(0, 0, w, h);
  }));
  const addMat = (map, o) => new THREE.MeshBasicMaterial({ map, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: o || 0, side: THREE.DoubleSide });
  const beams = [0, Math.PI / 2].map((r) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(4, 16), addMat(beamTex));
    m.position.set(BOX.x, FLOOR + BH + 8, BOX.z);
    m.rotation.y = r + 0.4;
    m.renderOrder = 960;
    m.visible = false;
    root.add(m);
    return m;
  });
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, opacity: 0 }));
  halo.scale.set(9, 9, 1);
  halo.position.set(BOX.x, FLOOR + BH + 0.4, BOX.z);
  halo.renderOrder = 961;
  root.add(halo);
  const stripMat = new THREE.MeshBasicMaterial({ color: 16770736, transparent: true, opacity: 0.95 });
  const strip = new THREE.Mesh(new THREE.BoxGeometry(BW - 0.1, 1, BW - 0.1), stripMat);
  strip.visible = false;
  grp.add(strip);
  const floorGlow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: glowTex, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, opacity: 0 }));
  floorGlow.rotation.x = -Math.PI / 2;
  floorGlow.scale.set(BW * 4.2, BW * 4.2, 1);
  floorGlow.position.set(BOX.x, FLOOR + 0.06, BOX.z);
  floorGlow.renderOrder = 960;
  root.add(floorGlow);
  const LIFT_MAX = 0.62;
  const NC = 320, conf = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.28, 0.17), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), NC);
  conf.frustumCulled = false;
  conf.count = 0;
  conf.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  root.add(conf);
  const cp = Array.from({ length: NC }, () => ({ p: new THREE.Vector3(), v: new THREE.Vector3(), r: new THREE.Vector3(), s: 0, life: 0, on: false }));
  const CCOL = ["#e9a23b", "#f0e4cf", "#ff6a3d", "#ffd27a", "#7a3523", "#f7f1e3"].map((c) => new THREE.Color(c));
  for (let i = 0; i < NC; i++) conf.setColorAt(i, CCOL[i % CCOL.length]);
  conf.count = NC;
  const Z = new THREE.Matrix4().makeScale(0, 0, 0);
  for (let i = 0; i < NC; i++) conf.setMatrixAt(i, Z);
  let cnext = 0;
  const burst = (n, pos, spd, up) => {
    for (let k = 0; k < n; k++) {
      const o = cp[cnext++ % NC], a = Math.random() * 6.283, s = spd * (0.35 + Math.random());
      o.p.copy(pos);
      o.v.set(Math.cos(a) * s, up * (0.5 + Math.random()), Math.sin(a) * s);
      o.r.set(Math.random() * 8, Math.random() * 8, Math.random() * 8);
      o.s = 0.7 + Math.random() * 0.9;
      o.life = 3 + Math.random() * 3;
      o.on = true;
      o.rot = new THREE.Euler(Math.random() * 6, Math.random() * 6, 0);
    }
  };
  const dm = new THREE.Object3D();
  function confStep(dt) {
    let any = false;
    for (let i = 0; i < NC; i++) {
      const o = cp[i];
      if (!o.on) continue;
      any = true;
      o.v.y -= 7 * dt;
      o.v.multiplyScalar(1 - 0.35 * dt);
      o.p.addScaledVector(o.v, dt);
      o.life -= dt;
      if (o.p.y < FLOOR + 0.05) {
        o.p.y = FLOOR + 0.05;
        o.v.set(0, 0, 0);
        o.r.multiplyScalar(0.1);
      }
      o.rot.x += o.r.x * dt;
      o.rot.y += o.r.y * dt;
      dm.position.copy(o.p);
      dm.rotation.copy(o.rot);
      dm.scale.setScalar(o.life > 0.6 ? o.s : Math.max(0, o.life / 0.6) * o.s);
      dm.updateMatrix();
      conf.setMatrixAt(i, dm.matrix);
      if (o.life <= 0) {
        o.on = false;
        conf.setMatrixAt(i, Z);
      }
    }
    if (any || S.confDirty) {
      conf.instanceMatrix.needsUpdate = true;
      S.confDirty = any;
    }
  }
  const flyers = [];
  function addFlyer(name, color, delay) {
    if (flyers.length >= 14) return;
    const cv = mk(320, 72, (x, w, h) => {
      x.font = "800 44px Fixel, system-ui, sans-serif";
      try {
        x.fontStretch = "condensed";
      } catch {
      }
      x.textAlign = "center";
      x.shadowColor = "rgba(0,0,0,.8)";
      x.shadowBlur = 8;
      x.fillStyle = color;
      x.fillText(name.slice(0, 18), w / 2, 52);
    });
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex(cv), transparent: true, depthTest: false, opacity: 0 }));
    sp.scale.set(3.6, 0.8, 1);
    sp.renderOrder = 990;
    root.add(sp);
    flyers.push({ sp, t: -delay, a: boxC.clone().add(new THREE.Vector3(0, 1.5, 0)), b: scr.c.clone().addScaledVector(N, 2).addScaledVector(R, (Math.random() - 0.5) * scr.W * 0.7).addScaledVector(UP, (Math.random() - 0.5) * scr.H * 0.6), bend: new THREE.Vector3((Math.random() - 0.5) * 6, 5 + Math.random() * 5, (Math.random() - 0.5) * 6) });
  }
  function flyStep(dt) {
    for (let i = flyers.length - 1; i >= 0; i--) {
      const f = flyers[i];
      f.t += dt;
      if (f.t < 0) continue;
      const u = Math.min(1, f.t / 2.4), e = sm(u);
      const m = f.a.clone().lerp(f.b, 0.5).add(f.bend);
      const p = f.a.clone().multiplyScalar((1 - e) * (1 - e)).addScaledVector(m, 2 * (1 - e) * e).addScaledVector(f.b, e * e);
      f.sp.position.copy(p);
      f.sp.material.opacity = Math.min(1, f.t * 3) * (u > 0.85 ? (1 - u) / 0.15 : 1);
      if (f.t > 2.4) {
        root.remove(f.sp);
        f.sp.material.map.dispose();
        f.sp.material.dispose();
        flyers.splice(i, 1);
      }
    }
  }
  const CWW = GEO_.CARD_W * MPU, CHW = GEO_.CARD_H * MPU;
  const GT = Math.round(num("gifttest", 0, 0, 800));
  const rnd = /* @__PURE__ */ (() => {
    let s = 1234567;
    return () => {
      s = s * 1664525 + 1013904223 >>> 0;
      return s / 4294967296;
    };
  })();
  const A3 = (a) => new THREE.Vector3(a[0], a[1], a[2]);
  const GEO = GEO_.buildSlots({ c: [scr.c.x, scr.c.y, scr.c.z], n: [N.x, N.y, N.z], R: [R.x, R.y, R.z], UP: [UP.x, UP.y, UP.z], W: scr.W, H: scr.H }, { box: [BOX.x, BOX.z], floorY: FLOOR });
  const SLOTS = GEO.slots.map((s) => ({ g: s, kind: s.kind, wall: s.wall, c: A3(s.c), n: A3(s.n), r: A3(s.r), u: A3(s.u), prism: !!s.prism, sz: s.sz || 1 }));
  const NWALL = GEO.nWall, NCM = Math.min(SLOTS.length, 1400);
  const MAXA = Math.min(16, C.renderer && C.renderer.capabilities && C.renderer.capabilities.getMaxAnisotropy() || 8);
  const mipTex = (cv) => {
    const t = new THREE.CanvasTexture(cv);
    t.colorSpace = THREE.SRGBColorSpace;
    t.generateMipmaps = true;
    t.minFilter = THREE.LinearMipmapLinearFilter;
    t.magFilter = THREE.LinearFilter;
    t.anisotropy = MAXA;
    return t;
  };
  {
    const pa = [];
    GEO.ropes.forEach((r) => pa.push(r.p0[0], r.p0[1], r.p0[2], r.p1[0], r.p1[1], r.p1[2]));
    const lg = new THREE.BufferGeometry();
    lg.setAttribute("position", new THREE.Float32BufferAttribute(pa, 3));
    const ln = new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ color: 13215610 }));
    ln.frustumCulled = false;
    root.add(ln);
    const pins = new THREE.InstancedMesh(new THREE.BoxGeometry(0.025 * MPU, 0.045 * MPU, 0.03 * MPU), new THREE.MeshBasicMaterial({ color: 9200952 }), GEO.pins.length), pm = new THREE.Matrix4(), e2 = A3(GEO_.RM.e2), e1 = A3(GEO_.RM.e1);
    GEO.pins.forEach((p, i) => {
      pm.makeBasis(e1, WUP, e2);
      pm.setPosition(p[0], p[1] + 0.01 * MPU, p[2]);
      pins.setMatrixAt(i, pm);
    });
    pins.frustumCulled = false;
    root.add(pins);
  }
  const FCW = 64, FCH = 45, FCOL = 62, FAH = 1080, far = document.createElement("canvas");
  far.width = FCOL * FCW;
  far.height = FAH;
  const fx = far.getContext("2d");
  const farTex = mipTex(far);
  const cg = new THREE.BufferGeometry(), cpos = new Float32Array(NCM * 12), cuv = new Float32Array(NCM * 8), cidx = [];
  for (let i = 0; i < NCM; i++) {
    const c = i % FCOL, r = i / FCOL | 0, u0 = c / FCOL, u1 = (c + 1) / FCOL, v1 = 1 - r * FCH / FAH, v0 = 1 - (r + 1) * FCH / FAH;
    cuv.set([u0, v1, u1, v1, u1, v0, u0, v0], i * 8);
    cidx.push(i * 4, i * 4 + 2, i * 4 + 1, i * 4, i * 4 + 3, i * 4 + 2);
  }
  cg.setAttribute("position", new THREE.BufferAttribute(cpos, 3).setUsage(THREE.DynamicDrawUsage));
  cg.setAttribute("uv", new THREE.BufferAttribute(cuv, 2));
  cg.setIndex(cidx);
  const cardMesh = new THREE.Mesh(cg, new THREE.MeshBasicMaterial({ map: farTex, alphaTest: 0.5, side: THREE.FrontSide }));
  cardMesh.frustumCulled = false;
  cardMesh.visible = false;
  root.add(cardMesh);
  const cardArr = new Array(NCM).fill(null), byName = /* @__PURE__ */ new Map(), lastCardBy = /* @__PURE__ */ new Map();
  let seq = 0, farDirty = false, farUp = 0, posDirty = false;
  const PW = 512, PHH = 366;
  const poolTex = () => {
    const cv = document.createElement("canvas");
    cv.width = PW;
    cv.height = PW;
    const t = mipTex(cv);
    t.repeat.set(1, PHH / PW);
    t.offset.set(0, 1 - PHH / PW);
    return { cv, t };
  };
  const mkPlane = (p, side, fade) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(CWW, CHW), fade ? new THREE.MeshBasicMaterial({ map: p.t, transparent: true, opacity: 0, alphaTest: 0.01, side, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }) : new THREE.MeshBasicMaterial({ map: p.t, alphaTest: 0.5, side }));
    m.visible = false;
    root.add(m);
    return m;
  };
  const fliers = Array.from({ length: 12 }, () => {
    const p = poolTex();
    return { p, m: mkPlane(p, THREE.DoubleSide), card: null };
  });
  const nears = Array.from({ length: 24 }, () => {
    const p = poolTex();
    return { p, m: mkPlane(p, THREE.FrontSide, true), card: null, nk: 0 };
  });
  function wrapTxt(x, text, maxW, maxLines) {
    const words = text.split(/\s+/), out = [];
    let line = "";
    for (const w of words) {
      const t = line ? line + " " + w : w;
      if (x.measureText(t).width > maxW && line) {
        out.push(line);
        line = w;
      } else line = t;
    }
    if (line) out.push(line);
    if (out.length > maxLines) {
      out.length = maxLines;
      out[maxLines - 1] = out[maxLines - 1].replace(/.{0,2}$/, "") + "…";
    }
    return out;
  }
  function paintCard(x, x0, y0, w, h, name, color, text, k, num2, test, rev) {
    x.clearRect(x0, y0, w, h);
    const m = 8, cw = w - 2 * m, ch = h - 2 * m - 16 * k, R2 = 22 * k;
    for (let i = 2; i >= 1; i--) {
      x.fillStyle = "rgba(34,24,18," + (0.5 - i * 0.12) + ")";
      x.beginPath();
      x.roundRect(x0 + m + i * 14 * k, y0 + m + ch - 6 * k + i * 7 * k, cw - i * 28 * k, 18 * k, R2 * 0.6);
      x.fill();
    }
    x.save();
    x.shadowColor = "rgba(0,0,0,.55)";
    x.shadowBlur = 14 * k;
    x.shadowOffsetY = 4 * k;
    const g = x.createLinearGradient(0, y0 + m, 0, y0 + m + ch);
    g.addColorStop(0, "rgba(52,38,28,.86)");
    g.addColorStop(1, "rgba(26,18,13,.86)");
    x.fillStyle = g;
    x.beginPath();
    x.roundRect(x0 + m, y0 + m, cw, ch, R2);
    x.fill();
    x.restore();
    x.strokeStyle = "rgba(255,240,215,.3)";
    x.lineWidth = 1.5 * k;
    x.beginPath();
    x.roundRect(x0 + m, y0 + m, cw, ch, R2);
    x.stroke();
    const cx = x0 + m + 20 * k + 26 * k, cy = y0 + m + 20 * k + 26 * k;
    x.fillStyle = color && /^#/.test(color) ? color : AMB;
    x.beginPath();
    x.arc(cx, cy, 26 * k, 0, 6.283);
    x.fill();
    x.fillStyle = "#2a1608";
    x.textAlign = "center";
    x.font = "800 " + 30 * k + "px Fixel, system-ui, sans-serif";
    try {
      x.fontStretch = "normal";
    } catch {
    }
    x.fillText((String(name).trim()[0] || "?").toUpperCase(), cx, cy + 10 * k);
    x.textAlign = "left";
    x.fillStyle = "#f6ecd9";
    x.font = "800 " + 32 * k + "px Fixel, system-ui, sans-serif";
    x.fillText(String(name).slice(0, 16), cx + 38 * k, cy + 11 * k);
    if (test) {
      x.save();
      x.fillStyle = "#ffb4a8";
      x.font = "800 " + 20 * k + "px Fixel, system-ui, sans-serif";
      x.textAlign = "right";
      x.fillText("ТЕСТ", x0 + w - 24 * k, y0 + 34 * k);
      x.restore();
    }
    if (!text) {
      x.fillStyle = "rgba(246,236,217,.82)";
      x.font = "600 " + 25 * k + "px Fixel, system-ui, sans-serif";
      x.fillText("відкрив(ла) посилку · № " + (num2 || ""), x0 + m + 22 * k, y0 + 130 * k);
      return;
    }
    const sm_ = text.length > 44 ? 0.8 : 1;
    x.fillStyle = "#f6ecd9";
    x.font = "600 " + 28 * k * sm_ + "px Fixel, system-ui, sans-serif";
    {
      const L_ = wrapTxt(x, text, cw - 44 * k, sm_ < 1 ? 5 : 3), tot = L_.reduce((s_, l) => s_ + l.length, 0);
      let left = rev === void 0 || rev >= 1 ? 1e9 : Math.ceil(tot * Math.max(0, rev));
      L_.forEach((l, i) => {
        if (left <= 0) return;
        const n_ = Math.min(l.length, left);
        left -= n_;
        x.fillText(l.slice(0, n_), x0 + m + 22 * k, y0 + (118 + i * 32 * sm_) * k);
      });
    }
  }
  function paintFar(qi, c) {
    const x0 = qi % FCOL * FCW, y0 = (qi / FCOL | 0) * FCH;
    fx.save();
    fx.translate(x0, y0);
    fx.scale(FCW / 100, FCH / 72);
    fx.clearRect(0, 0, 100, 72);
    fx.fillStyle = PAPER;
    fx.beginPath();
    fx.roundRect(2, 2, 96, 68, 6);
    fx.fill();
    fx.fillStyle = AMB;
    fx.fillRect(2, 2, 96, 14);
    fx.fillStyle = "#2a1608";
    fx.font = "800 17px Fixel, system-ui, sans-serif";
    fx.textAlign = "left";
    fx.fillText(c.name.slice(0, 9), 8, 38);
    fx.fillStyle = c.color;
    fx.fillRect(8, 44, 22, 3);
    fx.fillStyle = "rgba(28,18,9,.45)";
    fx.fillRect(8, 53, 72, 3);
    fx.fillRect(8, 61, 56, 3);
    fx.restore();
    farDirty = true;
  }
  const _m = new THREE.Matrix4(), _qb = new THREE.Quaternion(), _o = new THREE.Vector3();
  const prismFor = () => S.phase === "wall" && performance.now() - S.wallT >= CALLMS ? 1 : 0;
  function writeQuad(card, sc) {
    const s = card.slot, o = card.qi * 12, hw = CWW / 2 * sc * (s.sz || 1), hh = CHW / 2 * sc * (s.sz || 1), c = s.c, r = s.r, u = s.u, P = [[-hw, hh], [hw, hh], [hw, -hh], [-hw, -hh]];
    for (let j = 0; j < 4; j++) {
      cpos[o + j * 3] = c.x + r.x * P[j][0] + u.x * P[j][1];
      cpos[o + j * 3 + 1] = c.y + r.y * P[j][0] + u.y * P[j][1];
      cpos[o + j * 3 + 2] = c.z + r.z * P[j][0] + u.z * P[j][1];
    }
    posDirty = true;
    card.sc = sc;
  }
  const wantSc = (c) => c.near && c.nk >= 1 ? 0 : (0.2 + 0.8 * sm(c.pop)) * (c.slot.prism ? S.prismK : 1) * c.hk;
  function land(card, pop) {
    card.state = "wall";
    card.pop = pop ? 0 : 1;
    writeQuad(card, wantSc(card));
    paintFar(card.qi, card);
    byName.set(card.name.toLowerCase(), card);
    byName.set(card.login, card);
    S.pend.push(card);
    if (S.pend.length > 40) S.pend.shift();
  }
  function dropCard(old) {
    if (!old) return;
    if (old.fl) {
      old.fl.card = null;
      old.fl.m.visible = false;
    }
    if (old.near) {
      old.near.card = null;
      old.near.m.visible = false;
      old.near.m.material.opacity = 0;
      old.near = null;
    }
    if (S.hidden) S.hidden = S.hidden.filter((x) => x !== old);
  }
  function addWallCard(name, color, text, login, instant, test) {
    if (text && !test && !instant && window.__hud) try {
      window.__hud.note(name, "додав привітання");
    } catch {
    }
    if (!instant && !S.draining && !fliers.some((f) => !f.card)) {
      if (S.q.length < 5e3) S.q.push([name, color, text, login, test]);
      return null;
    }
    const qi = seq % NCM;
    seq++;
    dropCard(cardArr[qi]);
    const slot = SLOTS[qi];
    const card = { qi, name, login: String(login || name).toLowerCase(), color, text: text.slice(0, 140), real: !!text && !test, test: !!test, num: S.openers.size || seq, slot, state: "fly", t: 0, dur: 1.2 + rnd() * 0.6, fl: null, near: null, seq: seq - 1, pop: 1, hk: 1, sc: 0, nk: 0, nOut: false, P: slot.c };
    cardArr[qi] = card;
    byName.set(card.login, card);
    const fl = instant ? null : fliers.find((f) => !f.card);
    if (!fl) {
      land(card, !instant);
      return card;
    }
    fl.card = card;
    card.fl = fl;
    paintCard(fl.p.cv.getContext("2d"), 0, 0, PW, PHH, card.name, card.color, card.text, 1.42, card.num, card.test);
    fl.p.t.needsUpdate = true;
    card.q0 = new THREE.Quaternion().setFromEuler(new THREE.Euler(rnd() * 6, rnd() * 6, rnd() * 6));
    card.A = boxC.clone().add(new THREE.Vector3(0, BH * 0.6, 0));
    card.M = card.A.clone().lerp(card.P, 0.5).add(new THREE.Vector3(0, 4 + rnd() * 3, 0)).addScaledVector(slot.n, 2);
    fl.m.visible = true;
    return card;
  }
  function setCardText(card, text) {
    card.text = text.slice(0, 140);
    card.real = true;
    try {
      if (card.fl) {
        paintCard(card.fl.p.cv.getContext("2d"), 0, 0, PW, PHH, card.name, card.color, card.text, 1.42, card.num, card.test);
        card.fl.p.t.needsUpdate = true;
      }
      if (card.near) {
        paintCard(card.near.p.cv.getContext("2d"), 0, 0, PW, PHH, card.name, card.color, card.text, 1.42, card.num, card.test);
        card.near.p.t.needsUpdate = true;
      }
    } catch {
    }
  }
  const cleanTxt = (raw) => String(raw || "").replace(/\u0001ACTION|\u0001/g, "").replace(URLR, "").replace(/\s+/g, " ").trim().slice(0, 140);
  function addCard(name, color, text, login) {
    const now = performance.now();
    if (now - (lastCardBy.get(name) ?? -1e9) < 15e3) return;
    lastCardBy.set(name, now);
    addWallCard(name, color, text, login);
  }
  const NEAR_IN = 1.5 * MPU, NEAR_OUT = 1.9 * MPU, FADE = 0.3;
  let lodAcc = 0;
  function nearFree(nr) {
    const c = nr.card;
    if (c) {
      c.rvT = void 0;
      c.rvDone = false;
      c.near = null;
      c.nk = 0;
      c.nOut = false;
      c.sc = -1;
    }
    nr.card = null;
    nr.nk = 0;
    nr.m.visible = false;
    nr.m.material.opacity = 0;
  }
  function nearAssign(card, force) {
    if (card.near) {
      card.nOut = false;
      return true;
    }
    let nr = nears.find((x) => !x.card);
    if (!nr && force) {
      const cm = S.last || { x: 0, y: 0, z: 0 };
      let w = -1;
      for (const x of nears) {
        const d = x.card === S.tourCard ? -1 : (x.card.nOut ? 1e6 : 0) + x.card.P.distanceTo(_o.set(cm.x, cm.y, cm.z));
        if (d > w) {
          w = d;
          nr = x;
        }
      }
      nearFree(nr);
    }
    if (!nr) return false;
    nr.card = card;
    card.near = nr;
    nr.nk = 0;
    card.nk = 0;
    card.nOut = false;
    try {
      paintCard(nr.p.cv.getContext("2d"), 0, 0, PW, PHH, card.name, card.color, card.text, 1.42, card.num, card.test, card === S.tourCard && !card.rvDone ? 0 : 1);
      nr.p.t.needsUpdate = true;
    } catch (e) {
      S.dbgErr = "paint " + String(e).slice(0, 200);
      nearFree(nr);
      return false;
    }
    const s = card.slot;
    _m.makeBasis(s.r, s.u, s.n);
    nr.m.quaternion.setFromRotationMatrix(_m);
    nr.m.position.copy(s.c).addScaledVector(s.n, 3e-3 * MPU);
    nr.m.scale.setScalar(s.sz || 1);
    nr.m.visible = true;
    nr.m.material.opacity = 0;
    return true;
  }
  function lodStep() {
    const cm = C.getCam ? C.getCam() : S.last;
    if (!cm) return;
    const cyw = Math.cos(cm.yaw), syw = Math.sin(cm.yaw), cpt = Math.cos(cm.pitch), spt = Math.sin(cm.pitch), fx_ = -syw * cpt, fy_ = spt, fz_ = -cyw * cpt, cand = [];
    for (const c of cardArr) {
      if (!c || c.state !== "wall" || c.slot.kind === "pile" || c.slot.prism && S.prismK < 0.99) continue;
      const P = c.P, n = c.slot.n, dx = P.x - cm.x, dy = P.y - cm.y, dz = P.z - cm.z, d = Math.hypot(dx, dy, dz);
      if (dx * n.x + dy * n.y + dz * n.z >= 0) continue;
      if (c === S.tourCard) {
        if (d < 2.5 * MPU) cand.push([-1, c]);
        continue;
      }
      const cs = (dx * fx_ + dy * fy_ + dz * fz_) / (d || 1);
      if (c.near ? d < NEAR_OUT && cs > 0 : d < NEAR_IN && cs > 0.25) cand.push([d, c]);
    }
    cand.sort((a, b) => a[0] - b[0]);
    const keep = new Set(cand.slice(0, nears.length).map((x) => x[1]));
    for (const nr of nears) {
      if (nr.card) nr.card.nOut = nr.card !== S.tourCard && !keep.has(nr.card);
    }
    let painted = 0;
    for (const c of keep) {
      const f = c === S.tourCard;
      if (c.near) {
        c.nOut = false;
        continue;
      }
      if (!f && painted >= 8) continue;
      if (nearAssign(c, f)) painted++;
    }
    S.nKeep = keep.size;
  }
  function cardsStep(dt, now) {
    for (const fl of fliers) {
      const c = fl.card;
      if (!c) continue;
      c.t += dt;
      const u = Math.min(1, c.t / c.dur), e = sm(u), a = 1 - e, s = c.slot;
      fl.m.position.set(c.A.x * a * a + c.M.x * 2 * a * e + c.P.x * e * e, c.A.y * a * a + c.M.y * 2 * a * e + c.P.y * e * e, c.A.z * a * a + c.M.z * 2 * a * e + c.P.z * e * e);
      _m.makeBasis(s.r, s.u, s.n);
      _qb.setFromRotationMatrix(_m);
      fl.m.quaternion.copy(c.q0).slerp(_qb, Math.min(1, e * 1.15));
      fl.m.scale.setScalar((0.4 + 0.6 * e) * (s.sz || 1));
      if (u >= 1) {
        fl.m.visible = false;
        fl.card = null;
        c.fl = null;
        land(c, false);
      }
    }
    if (S.q.length) {
      S.draining = true;
      try {
        let fast = S.q.length > 30 ? Math.ceil(S.q.length / 60) : 0;
        for (let g = 0; g < 4 && S.q.length && fliers.some((f) => !f.card); g++) {
          const a = S.q.shift();
          addWallCard(a[0], a[1], a[2], a[3], false, a[4]);
        }
        while (fast-- > 0 && S.q.length) {
          const a = S.q.shift();
          addWallCard(a[0], a[1], a[2], a[3], true, a[4]);
        }
      } finally {
        S.draining = false;
      }
    }
    S.prismK += (prismFor() - S.prismK) * (1 - Math.exp(-dt * 5));
    if (Math.abs(S.prismK - prismFor()) < 0.01) S.prismK = prismFor();
    for (const nr of nears) {
      const c = nr.card;
      if (!c) continue;
      nr.nk = Math.max(0, Math.min(1, nr.nk + (c.nOut ? -dt : dt) / FADE));
      c.nk = nr.nk;
      nr.m.material.opacity = nr.nk;
      if (c.nOut && nr.nk <= 0) nearFree(nr);
    }
    {
      const tc = S.tourCard;
      if (tc && tc.near && tc.nk > 0.2 && tc.text && !tc.rvDone) {
        if (tc.rvT === void 0) tc.rvT = now;
        const p = Math.min(1, (now - tc.rvT) / (350 + tc.text.length * 26));
        if (now - (tc.rvP || 0) > 50 || p >= 1) {
          tc.rvP = now;
          if (p >= 1) tc.rvDone = true;
          try {
            paintCard(tc.near.p.cv.getContext("2d"), 0, 0, PW, PHH, tc.name, tc.color, tc.text, 1.42, tc.num, tc.test, p);
            tc.near.p.t.needsUpdate = true;
          } catch {
          }
        }
      }
    }
    for (const c of cardArr) {
      if (!c || c.state !== "wall") continue;
      if (c.pop < 1) c.pop = Math.min(1, c.pop + dt * 4);
      const w = wantSc(c);
      if (Math.abs(w - c.sc) > 2e-3) writeQuad(c, w);
    }
    if (posDirty) {
      cg.attributes.position.needsUpdate = true;
      posDirty = false;
    }
    if (farDirty && now - farUp > 1e3) {
      farTex.needsUpdate = true;
      farDirty = false;
      farUp = now;
    }
    lodAcc += dt;
    if (lodAcc < 0.1) return;
    lodAcc = 0;
    try {
      S.dbgCalls = (S.dbgCalls || 0) + 1;
      lodStep();
    } catch (e) {
      S.dbgErr = String(e && e.stack || e).slice(0, 300);
    }
  }
  const cake = new THREE.Group();
  cake.visible = false;
  root.add(cake);
  const cakeBase = scr.c.clone().addScaledVector(N, 2.2);
  cakeBase.y = FLOOR + 3.2;
  cakeBase.x += (scr.Q[3].x - scr.Q[0].x) * 0;
  cake.position.copy(cakeBase);
  cake.scale.setScalar(1);
  const cmat = (c) => new THREE.MeshBasicMaterial({ color: c });
  const sideTex = (top, bot) => tex(mk(8, 64, (x, w, h) => {
    const gr = x.createLinearGradient(0, 0, 0, h);
    gr.addColorStop(0, top);
    gr.addColorStop(1, bot);
    x.fillStyle = gr;
    x.fillRect(0, 0, w, h);
  }));
  const tier = (r, h, y, top, bot, topc) => {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 28), [new THREE.MeshBasicMaterial({ map: sideTex(top, bot) }), cmat(topc), cmat(bot)]);
    m.position.y = y;
    cake.add(m);
    return m;
  };
  const plate = new THREE.Mesh(new THREE.CylinderGeometry(1.45, 1.45, 0.08, 28), cmat(2759184));
  plate.position.y = -0.04;
  cake.add(plate);
  tier(0.9, 0.55, 0.275, "#e2b97c", "#b98446", 15849896);
  const r1 = new THREE.Mesh(new THREE.TorusGeometry(0.9, 0.05, 6, 32), cmat(11817759));
  r1.rotation.x = Math.PI / 2;
  r1.position.y = 0.55;
  cake.add(r1);
  tier(0.58, 0.42, 0.76, "#d9a066", "#a96f3c", 15518614);
  const r2 = new THREE.Mesh(new THREE.TorusGeometry(0.58, 0.04, 6, 28), cmat(8008995));
  r2.rotation.x = Math.PI / 2;
  r2.position.y = 0.97;
  cake.add(r2);
  const flames = [];
  const flameTex = tex(mk(64, 64, (x) => {
    const g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, "rgba(255,248,220,1)");
    g.addColorStop(0.18, "rgba(255,214,120,.95)");
    g.addColorStop(0.5, "rgba(255,150,50,.3)");
    g.addColorStop(1, "rgba(255,110,20,0)");
    x.fillStyle = g;
    x.fillRect(0, 0, 64, 64);
  }));
  const topGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, depthTest: false, opacity: 0.35 }));
  topGlow.scale.set(3.2, 3.2, 1);
  topGlow.position.y = 1.3;
  topGlow.renderOrder = 969;
  cake.add(topGlow);
  for (let i = 0; i < 10; i++) {
    const a = i / 10 * Math.PI * 2, rx = Math.cos(a) * 0.4, rz = Math.sin(a) * 0.4;
    const cd = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.34, 6), cmat(i % 2 ? 15787215 : 15311419));
    cd.position.set(rx, 1.14, rz);
    cake.add(cd);
    const fl = new THREE.Sprite(new THREE.SpriteMaterial({ map: flameTex, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, depthTest: false }));
    fl.scale.set(0.5, 0.5, 1);
    fl.position.set(rx, 1.42, rz);
    fl.renderOrder = 970;
    cake.add(fl);
    flames.push({ sp: fl, on: true, k: 1, ph: Math.random() * 6, ph2: Math.random() * 6 });
  }
  const FWN = 6, FWP = 70, fwPos = new Float32Array(FWN * FWP * 3), fwCol = new Float32Array(FWN * FWP * 3), fwV = new Float32Array(FWN * FWP * 3), fwL = new Float32Array(FWN * FWP);
  const fwG = new THREE.BufferGeometry();
  fwG.setAttribute("position", new THREE.BufferAttribute(fwPos, 3).setUsage(THREE.DynamicDrawUsage));
  fwG.setAttribute("color", new THREE.BufferAttribute(fwCol, 3));
  const fw = new THREE.Points(fwG, new THREE.PointsMaterial({ size: 0.35, map: glowTex, vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false, sizeAttenuation: true }));
  fw.frustumCulled = false;
  fw.renderOrder = 975;
  root.add(fw);
  let fwQ = [];
  function fwBurst(c, col) {
    for (let i = 0; i < FWP; i++) {
      const j = (S.fwi = (S.fwi || 0) + 1) % (FWN * FWP) * 3, a = Math.random() * 6.283, b = Math.acos(2 * Math.random() - 1), s = 3 + Math.random() * 4;
      fwPos[j] = c.x;
      fwPos[j + 1] = c.y;
      fwPos[j + 2] = c.z;
      fwV[j] = Math.sin(b) * Math.cos(a) * s;
      fwV[j + 1] = Math.cos(b) * s;
      fwV[j + 2] = Math.sin(b) * Math.sin(a) * s;
      fwCol[j] = col.r;
      fwCol[j + 1] = col.g;
      fwCol[j + 2] = col.b;
      fwL[j / 3] = 1.8;
    }
    fwG.attributes.color.needsUpdate = true;
  }
  function fwStep(dt) {
    if (fwQ.length) {
      const nw = performance.now();
      while (fwQ.length && fwQ[0].at <= nw) {
        fwBurst(fwQ[0].c, fwQ[0].col);
        fwQ.shift();
      }
    }
    let any = false;
    for (let i = 0; i < FWN * FWP; i++) {
      const j = i * 3;
      if (fwL[i] <= 0) {
        fwPos[j + 1] = -999;
        continue;
      }
      any = true;
      fwL[i] -= dt;
      fwV[j + 1] -= 3 * dt;
      fwPos[j] += fwV[j] * dt;
      fwPos[j + 1] += fwV[j + 1] * dt;
      fwPos[j + 2] += fwV[j + 2] * dt;
      if (fwL[i] < 0.5) {
        fwCol[j] *= 0.9;
        fwCol[j + 1] *= 0.9;
        fwCol[j + 2] *= 0.9;
      }
    }
    if (any || S.fwDirty) {
      fwG.attributes.position.needsUpdate = true;
      fwG.attributes.color.needsUpdate = true;
      S.fwDirty = any;
    }
  }
  function celebrate() {
    S.wishT = performance.now();
    snd.play("pop");
    snd.play("fw", { delay: 0.6 });
    const cols = [new THREE.Color(AMB), new THREE.Color("#ffffff"), new THREE.Color("#ff6a3d"), new THREE.Color("#ffd27a")];
    for (let i = 0; i < 6; i++) {
      const c = scr.c.clone().addScaledVector(N, 4).addScaledVector(R, (Math.random() - 0.5) * scr.W * 1.3).addScaledVector(UP, scr.H * (0.2 + Math.random() * 0.5));
      fwQ.push({ at: performance.now() + i * 450, c, col: cols[i % 4] });
    }
    burst(120, cake.position.clone().add(new THREE.Vector3(0, 3, 0)), 5, 9);
  }
  function snuff(login) {
    if (S.phase !== "wall" || S.blown.has(login)) return;
    const f = flames.find((x) => x.on);
    if (!f) return;
    S.blown.add(login);
    f.on = false;
    S.out++;
    snd.play("puff");
    if (S.focus || S.tour) api.release(8e3);
    if (S.out >= flames.length) celebrate();
  }
  const pick = () => WISHES[Math.random() * WISHES.length | 0];
  const starTex = tex(mk(64, 64, (x) => {
    x.translate(32, 32);
    x.fillStyle = "#fff";
    x.beginPath();
    for (let i = 0; i < 10; i++) {
      const r = i % 2 ? 11 : 28, a = i * Math.PI / 5 - Math.PI / 2;
      x.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    x.closePath();
    x.shadowColor = "#fff";
    x.shadowBlur = 8;
    x.fill();
  }));
  const NST = 150, stP = new Float32Array(NST * 3), stV = new Float32Array(NST * 3), stL = new Float32Array(NST), stC = new Float32Array(NST * 3);
  const stG = new THREE.BufferGeometry();
  stG.setAttribute("position", new THREE.BufferAttribute(stP, 3).setUsage(THREE.DynamicDrawUsage));
  stG.setAttribute("color", new THREE.BufferAttribute(stC, 3));
  const stars = new THREE.Points(stG, new THREE.PointsMaterial({ size: 0.9, map: starTex, vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false, sizeAttenuation: true }));
  stars.frustumCulled = false;
  stars.renderOrder = 976;
  root.add(stars);
  const scrGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, opacity: 0 }));
  scrGlow.scale.set(scr.W * 1.9, scr.H * 1.9, 1);
  scrGlow.position.copy(scr.c).addScaledVector(N, 0.4);
  scrGlow.renderOrder = 400;
  root.add(scrGlow);
  let stI = 0, stAcc = 0;
  function starStep(dt, rate) {
    stAcc += dt * rate;
    while (stAcc >= 1) {
      stAcc -= 1;
      const i = stI++ % NST, j = i * 3, u = Math.random() - 0.5, v = Math.random() - 0.5, sp = 3 + Math.random() * 4, col = Math.random() < 0.6 ? [1, 0.64, 0.23] : [1, 0.95, 0.8];
      stP[j] = scr.c.x + R.x * u * scr.W + UP.x * v * scr.H + N.x * 0.5;
      stP[j + 1] = scr.c.y + R.y * u * scr.W + UP.y * v * scr.H + N.y * 0.5;
      stP[j + 2] = scr.c.z + R.z * u * scr.W + UP.z * v * scr.H + N.z * 0.5;
      stV[j] = N.x * sp + (Math.random() - 0.5) * 2;
      stV[j + 1] = N.y * sp + 1 + Math.random() * 2;
      stV[j + 2] = N.z * sp + (Math.random() - 0.5) * 2;
      stL[i] = 3.5;
      stC[j] = col[0];
      stC[j + 1] = col[1];
      stC[j + 2] = col[2];
    }
    let any = false;
    for (let i = 0; i < NST; i++) {
      const j = i * 3;
      if (stL[i] <= 0) {
        stP[j + 1] = -999;
        continue;
      }
      any = true;
      stL[i] -= dt;
      stP[j] += stV[j] * dt;
      stP[j + 1] += stV[j + 1] * dt;
      stP[j + 2] += stV[j + 2] * dt;
      if (stL[i] < 0.8) {
        stC[j] *= 0.92;
        stC[j + 1] *= 0.92;
        stC[j + 2] *= 0.92;
      }
    }
    if (any || S.stDirty) {
      stG.attributes.position.needsUpdate = true;
      stG.attributes.color.needsUpdate = true;
      S.stDirty = any;
    }
  }
  const dim = document.createElement("div");
  dim.style.cssText = "position:absolute;inset:0;z-index:3;pointer-events:none;opacity:0;background:radial-gradient(90% 80% at 50% 55%,rgba(8,5,3,0),rgba(8,5,3,.5))";
  stage.appendChild(dim);
  const flash = document.createElement("div");
  flash.style.cssText = "position:absolute;inset:0;z-index:4;pointer-events:none;opacity:0;background:#fff3d6";
  stage.appendChild(flash);
  const hud = document.createElement("div");
  hud.style.cssText = "position:absolute;z-index:5;left:50%;bottom:max(3%,112px);transform:translateX(-50%);pointer-events:none;text-align:center;opacity:0;transition:opacity .5s;font-family:Fixel,system-ui,sans-serif;font-stretch:75%;font-weight:800;color:" + AMB + ";text-shadow:0 2px 12px #000;white-space:nowrap";
  hud.innerHTML = '<div id="gh1" style="font-size:clamp(11px,1.8vw,24px);line-height:1.1"></div><div style="margin-top:6px;width:min(36vw,420px);height:4px;background:rgba(240,228,207,.18);border-radius:6px;overflow:hidden"><i id="gh2" style="display:block;height:100%;width:0;background:' + AMB + '"></i></div>';
  stage.appendChild(hud);
  const h1 = hud.querySelector("#gh1"), h2 = hud.querySelector("#gh2");
  const FIN = (() => {
    const d = scr.W / 2 / (0.52 * Math.tan(26 * Math.PI / 180) * 16 / 9);
    const p = scr.c.clone().addScaledVector(N, d);
    return { x: p.x, y: scr.c.y, z: p.z, yaw: Math.atan2(-(scr.c.x - p.x), -(scr.c.z - p.z)), pitch: 0, fov: 52 };
  })();
  const SCRA = Math.atan2(scr.c.z - BOX.z, scr.c.x - BOX.x);
  const ORBA = num("orba", 0.34, 0, 2), ORBC = num("orbc", -0.405, -2, 2);
  let ORBS = qs.has("orbs") ? num("orbs", 0, -1, 1) : null;
  window.__orbS = (v) => {
    ORBS = v;
  };
  const orbit = (t) => {
    const a = SCRA + Math.PI + (ORBS != null ? ORBS * 1.35 : ORBC + Math.sin(t * 0.13) * ORBA), rad = 1.9 * MPU, p = { x: BOX.x + Math.cos(a) * rad, y: FLOOR + 1.5 * MPU, z: BOX.z + Math.sin(a) * rad };
    const dx = scr.c.x - BOX.x, dz = scr.c.z - BOX.z, dl = Math.hypot(dx, dz) || 1, L = yawTo(p, { x: BOX.x + dx / dl * 0.35 * MPU, y: FLOOR + 0.45 * MPU, z: BOX.z + dz / dl * 0.35 * MPU });
    return { ...p, yaw: L.yaw, pitch: L.pitch, fov: 58 };
  };
  const ROOMC = A3(GEO_.RM.o).addScaledVector(A3(GEO_.RM.e1), GEO_.RM.L1 / 2).addScaledVector(A3(GEO_.RM.e2), GEO_.RM.L2 / 2);
  const HOLD = 3, HOLD_FOCUS = 5, MAXTURN = 100 * Math.PI / 180;
  const readFor = (card) => {
    const asp = camera.aspect || 16 / 9, P = GEO_.readPose(card.slot.g, 1, asp);
    return P ? { pos: A3(P.pos), yaw: P.yaw, pitch: P.pitch, fov: P.fov, dir: A3(P.dir) } : null;
  };
  function pickTarget() {
    const ref = S.tp || FIN, okc = (c) => c && cardArr[c.qi] === c && c.state === "wall" && c.slot.kind !== "pile";
    const cands = [];
    if (S.focus && okc(S.focus.card)) cands.push(S.focus.card);
    else {
      S.focus = null;
      while (S.pend.length && cands.length < 6) {
        const c = S.pend.shift();
        if (okc(c)) cands.push(c);
      }
      const lst = cardArr.filter(okc);
      if (!lst.length) return null;
      lst.sort((a, b) => a.seq - b.seq);
      for (let k = 0; k < Math.min(40, lst.length); k++) {
        S.cur = (S.cur + 1 + (rnd() * 6 | 0)) % lst.length;
        if (!cands.includes(lst[S.cur])) cands.push(lst[S.cur]);
      }
    }
    let best = null, bd = 1e9;
    for (const c of cands) {
      const P = readFor(c);
      if (!P) continue;
      const dy = Math.abs(wrapA(P.yaw - ref.yaw));
      if (S.focus || dy <= MAXTURN) {
        best = { c, P };
        break;
      }
      if (dy < bd) {
        bd = dy;
        best = { c, P };
      }
    }
    if (!best) return null;
    const dist = best.P.pos.distanceTo(new THREE.Vector3(ref.x, ref.y, ref.z)), fly = 1.5 + 0.5 * Math.min(1, dist / (6 * MPU));
    return { card: best.c, P: best.P, fly, hold: S.focus ? HOLD_FOCUS : HOLD };
  }
  function tourPose(dt, now) {
    if (!S.tp) S.tp = { ...FIN };
    if (now < S.pauseUntil) return { ...S.tp };
    let tr = S.tour;
    if (!tr) {
      const tg = pickTarget();
      if (!tg) return { ...S.tp };
      const a2 = { ...S.tp };
      tr = S.tour = { a: a2, tg, t: 0 };
      S.tourCard = tg.card;
      const nb = tg.P.dir || tg.card.slot.n, na = S.tpN || new THREE.Vector3(ROOMC.x - a2.x, 0, ROOMC.z - a2.z);
      tr.nA = new THREE.Vector3(na.x, 0, na.z).normalize();
      tr.nB = new THREE.Vector3(nb.x, 0, nb.z).normalize();
      if (tg.card.slot.kind === "gar") {
        const e2 = A3(GEO_.RM.e2), sg = Math.sign(ROOMC.clone().sub(tg.card.P).dot(e2)) || 1;
        tr.nB = e2.multiplyScalar(sg);
      }
      const K = 1.4 * MPU, Yc = FLOOR + 1.25 * MPU;
      tr.C1 = new THREE.Vector3(a2.x + tr.nA.x * K, Math.min(a2.y, Yc), a2.z + tr.nA.z * K);
      tr.C2 = new THREE.Vector3(tg.P.pos.x + tr.nB.x * K, Math.min(tg.P.pos.y, Yc), tg.P.pos.z + tr.nB.z * K);
    }
    if (S.tourCard && tr.t > 0.3 * tr.tg.fly) {
      const tc = S.tourCard;
      if (!tc.near || tc.nOut) {
        try {
          nearAssign(tc, true);
        } catch (e2) {
          S.dbgErr = String(e2).slice(0, 200);
        }
      }
    }
    tr.t += dt;
    const g = tr.tg, u = Math.min(1, tr.t / g.fly), e = u * u * u * (u * (6 * u - 15) + 10), a = tr.a, T = S.tp;
    const q = 1 - e, w0 = q * q * q, w1 = 3 * q * q * e, w2 = 3 * q * e * e, w3 = e * e * e, B = g.P.pos;
    T.x = a.x * w0 + tr.C1.x * w1 + tr.C2.x * w2 + B.x * w3;
    T.y = a.y * w0 + tr.C1.y * w1 + tr.C2.y * w2 + B.y * w3;
    T.z = a.z * w0 + tr.C1.z * w1 + tr.C2.z * w2 + B.z * w3;
    T.yaw = a.yaw + wrapA(g.P.yaw - a.yaw) * e;
    T.pitch = a.pitch + (g.P.pitch - a.pitch) * e;
    T.fov = a.fov + (g.P.fov - a.fov) * e;
    if (tr.t >= g.fly + g.hold) {
      S.tpN = tr.nB;
      S.tour = null;
      S.tourCard = null;
      S.hidden = [];
    }
    return { ...T };
  }
  let openPose = null;
  function pose(dt, now) {
    const t = S.T;
    if (S.phase === "closed") return orbit(performance.now() / 1e3);
    if (S.phase === "opening") {
      const s = sm((t - 1.4) / 3.2), a = openPose, b = FIN;
      const bulge = Math.sin(s * Math.PI) * 3;
      return { x: a.x + (b.x - a.x) * s, y: a.y + (b.y - a.y) * s + bulge, z: a.z + (b.z - a.z) * s, yaw: a.yaw + wrapA(b.yaw - a.yaw) * s, pitch: a.pitch + (b.pitch - a.pitch) * s, fov: a.fov + (b.fov - a.fov) * s };
    }
    if (S.phase === "wall" && now - S.wallT >= CALLMS) return tourPose(dt, now);
    if (S.phase === "studio") {
      const T = S.tp || (S.tp = { ...FIN }), k = 1 - Math.exp(-dt * 0.9);
      T.x += (FIN.x - T.x) * k;
      T.y += (FIN.y - T.y) * k;
      T.z += (FIN.z - T.z) * k;
      T.yaw += wrapA(FIN.yaw - T.yaw) * k;
      T.pitch += (FIN.pitch - T.pitch) * k;
      T.fov += (FIN.fov - T.fov) * k;
      return { ...T };
    }
    const w = performance.now() / 1e3;
    return { x: FIN.x + Math.sin(w * 0.23) * 0.5, y: FIN.y + Math.sin(w * 0.31) * 0.25, z: FIN.z + Math.cos(w * 0.19) * 0.4, yaw: FIN.yaw + Math.sin(w * 0.17) * 0.012, pitch: Math.sin(w * 0.21) * 6e-3, fov: FIN.fov };
  }
  function setPhase(p) {
    S.phase = p;
    S.T = 0;
    if (p === "opening") snd.play("open");
  }
  function start() {
    reset();
    root.visible = true;
    cardMesh.visible = true;
    setPhase("closed");
    S.t0 = performance.now();
    S.coverT = 1;
    dim.style.opacity = "0.7";
    hud.style.opacity = "1";
    if (GT > 0) {
      setPhase("wall");
      S.wallT = performance.now() - CALLMS - 1;
      S.coverT = 0;
      S.cover = 0;
      cake.visible = true;
      dim.style.opacity = "0.55";
      hud.style.opacity = "0";
      S.tp = { ...FIN };
      S.prismK = 1;
      for (let i = 0; i < GT; i++) addWallCard(SIMN[i % SIMN.length] + i, PALN[i % 8], pick(), "gt" + i, true, true);
    }
  }
  function cards_reset() {
    seq = 0;
  }
  function reset() {
    S.count = 0;
    S.prog = 0;
    S.openers.clear();
    S.seen.clear();
    S.blown.clear();
    S.out = 0;
    S.wishT = -99;
    S.cover = 0;
    S.coverT = 0;
    S.wallT = 0;
    S.studioT = 0;
    flames.forEach((f) => {
      f.on = true;
      f.k = 1;
    });
    cardArr.fill(null);
    cards_reset();
    byName.clear();
    lastCardBy.clear();
    seq = 0;
    S.pend = [];
    S.q = [];
    S.tp = null;
    S.tpN = null;
    S.tour = null;
    S.tourCard = null;
    S.hidden = [];
    S.prismK = 1;
    S.focus = null;
    S.wasPaused = false;
    fliers.forEach((f) => {
      f.card = null;
      f.m.visible = false;
    });
    nears.forEach((f) => {
      f.card = null;
      f.m.visible = false;
    });
    cpos.fill(0);
    cg.attributes.position.needsUpdate = true;
    fx.clearRect(0, 0, far.width, far.height);
    farTex.needsUpdate = true;
    flyers.splice(0).forEach((f) => root.remove(f.sp));
    for (let i = 0; i < NC; i++) {
      cp[i].on = false;
      conf.setMatrixAt(i, Z);
    }
    conf.instanceMatrix.needsUpdate = true;
    fwL.fill(0);
    fwQ = [];
    lid.position.copy(lidHome);
    lid.rotation.set(0, 0, 0);
    strip.visible = false;
    floorGlow.material.opacity = 0;
    bow.position.y = BH + LH + 0.1;
    bandA.position.y = bandB.position.y = (BH + LH) / 2;
    lid.visible = true;
    bandA.visible = bandB.visible = bow.visible = true;
    ribMat.opacity = 1;
    bandA.scale.set(1, 1, 1);
    bandB.scale.set(1, 1, 1);
    glowTop.color.set(3810322);
    grp.rotation.set(0, 0, 0);
    stL.fill(0);
    scrGlow.material.opacity = 0;
    beams.forEach((b) => {
      b.visible = false;
      b.material.opacity = 0;
    });
    halo.material.opacity = 0;
    cake.visible = false;
    cardMesh.visible = false;
    S.lidV = null;
    if (S.phase !== "off") setPhase("off");
    root.visible = false;
    dim.style.opacity = "0";
    hud.style.opacity = "0";
    S.camHold = null;
  }
  function openNow() {
    if (S.phase !== "closed") return;
    openPose = orbit(performance.now() / 1e3);
    setPhase("opening");
    S.lidV = null;
    S.did = {};
    S.openers.forEach((v, k) => {
    });
  }
  const nikaOn = () => {
    const b = J.from_b;
    return !!(b && (String(b.name || "").trim() || String(b.text || "").trim()));
  };
  const CALLMS = 9e3;
  function toStudio() {
    if (S.phase === "off" || S.phase === "studio") return;
    setPhase("studio");
    S.coverT = 1;
  }
  function finish() {
    const p = S.last;
    reset();
    if (C.release) C.release(p);
  }
  function onMsg(login, text, tags, hasEmote, isMod, cakeEmote) {
    login = String(login).toLowerCase();
    const t = String(text || "").trim().toLowerCase(), w0 = t.split(/\s+/)[0];
    if (isMod && (w0 === "!подарунок" || w0 === "!gift" || w0 === "!посилка")) {
      start();
      return;
    }
    if (isMod && /^(!прибрати|!hide|!сховати)$/.test(w0)) {
      hideGift(true);
      return;
    }
    if (isMod && /^(!повернути|!show|!показати)$/.test(w0)) {
      hideGift(false);
      return;
    }
    if (S.phase === "off") return;
    if (isMod && (w0 === "!чат" || w0 === "!chat")) {
      toStudio();
      return;
    }
    if (S.phase === "closed") {
      if (isMod && (w0 === "!відкрити" || w0 === "!open") && /(зараз|now)/.test(t)) {
        openNow();
        return;
      }
      if ((w0 === "!відкрити" || w0 === "!open" || hasEmote) && !S.openers.has(login)) {
        const nm = String(tags && tags["display-name"] || login).slice(0, 18), col = C.fixColor((tags || {}).color, login);
        S.openers.set(login, { name: nm, color: col });
        S.count = S.openers.size;
        if (window.__hud) try {
          window.__hud.note(nm, "відкрив подарунок");
        } catch {
        }
        if (S.count % 100 === 0) {
          S.mile = 1;
          snd.play("mile");
        }
        const rest = w0 === "!відкрити" || w0 === "!open" ? String(text || "").trim().split(/\s+/).slice(1).join(" ") : String(text || ""), ct = cleanTxt(rest);
        addWallCard(nm, col, ct && okText(ct) ? ct : "", login, false, SIM);
      } else if (S.openers.has(login) && (BDAY.test(t) || hasEmote)) {
        const c = byName.get(login), ct = cleanTxt(text);
        if (c && !c.real && !c.test && ct && okText(ct)) setCardText(c, ct);
      }
      return;
    }
    if (S.phase === "wall" || S.phase === "greet") {
      if (w0 === "!фу" || w0 === "!fu") {
        snuff(login);
        return;
      }
      if ((w0 === "!листівка" || w0 === "!card") && S.phase === "wall") {
        const q = t.slice(w0.length).trim().replace(/^@/, ""), c = byName.get(q), nw = performance.now();
        if (c && c.state === "wall" && nw - S.lastFocus > 8e3) {
          S.focus = { card: c };
          S.tour = null;
          S.lastFocus = nw;
        }
        return;
      }
      if (S.phase === "wall" && (w0 === "!вітаю" || w0 === "!bday" || w0 === "!hb" || BDAY.test(t) || cakeEmote)) {
        const name = String(tags && tags["display-name"] || login).slice(0, 18);
        let clean = String(text).replace(/\u0001ACTION|\u0001/g, "").trim();
        if (w0 === "!вітаю" || w0 === "!bday" || w0 === "!hb") clean = clean.split(/\s+/).slice(1).join(" ").trim();
        clean = cleanTxt(clean);
        if (!clean || !okText(clean)) return;
        const own = byName.get(login);
        if (own && own.state !== void 0 && !own.real && !own.test) {
          setCardText(own, clean);
          snd.play("card");
          if (C.onGreet) C.onGreet(name, clean);
          return;
        }
        addCard(name, C.fixColor((tags || {}).color, login), clean, login);
        snd.play("card");
        if (C.onGreet) C.onGreet(name, clean);
      }
    }
  }
  function hideGift(on) {
    if (S.phase === "off") return;
    S.hid = !!on;
    root.visible = !on;
    dim.style.opacity = "0";
    hud.style.opacity = "0";
    flash.style.opacity = "0";
    if (on) {
      S.cover = 0;
      S.coverT = 0;
    } else {
      dim.style.opacity = S.phase === "wall" ? "0.55" : S.phase === "closed" ? "0.7" : "0.55";
      if (S.phase === "closed") hud.style.opacity = "1";
      S.coverT = 1;
    }
    S.tp = null;
    S.tour = null;
    S.tourCard = null;
  }
  function tick(dt, now) {
    if (S.phase === "off") return null;
    if (S.hid) {
      S.cover = 0;
      return null;
    }
    S.T += dt;
    const t = S.T;
    const ps = pose(dt, now);
    S.last = ps;
    let starRate = 0;
    if (S.phase === "closed") {
      if (now - S.t0 > 18e4) {
        finish();
        return null;
      }
      const ramp = AUTO > 0 ? (now - S.t0) / 1e3 / AUTO : 0, p = Math.min(1, Math.max(S.count / NEED, ramp));
      S.prog += (p - S.prog) * (1 - Math.exp(-dt * 4));
      if (p >= 1 && S.prog > 0.985) openNow();
      if (S.mile) {
        S.mile = 0;
        S.shake = 1;
        burst(160, new THREE.Vector3(BOX.x, FLOOR + BH + 0.5, BOX.z), 6, 14);
        S.flash = Math.max(S.flash, 0.25);
      }
      S.shake = Math.max(0, S.shake - dt * 0.8);
      const sh = S.prog * S.prog * 0.1 * Math.sin(now * 0.04 * (1 + S.prog * 2)) + S.shake * 0.14 * Math.sin(now * 0.07);
      grp.rotation.z = sh;
      grp.rotation.x = sh * 0.7;
      grp.position.y = FLOOR + Math.abs(Math.sin(now * 0.02)) * 0.25 * S.prog * S.prog;
      bandA.scale.x = bandB.scale.z = 1 - S.prog * 0.7;
      ribMat.opacity = 1 - S.prog * 0.35;
      bow.scale.setScalar(1 - S.prog * 0.5);
      bow.rotation.y = S.prog * 1.2;
      S.coverT = 1;
      h1.innerHTML = 'пиши <b style="color:' + AMB + '">!відкрити</b> · ' + S.openers.size + " з " + NEED;
      h2.style.width = (S.prog * 100).toFixed(1) + "%";
      const lift = S.prog * LIFT_MAX;
      lid.position.y = lidHome.y + lift;
      lid.rotation.z = S.prog * 0.045;
      lid.rotation.x = S.prog * -0.03;
      strip.visible = S.prog > 0.015;
      strip.scale.y = Math.max(1e-3, lift);
      strip.position.y = BH - 0.02 + lift / 2;
      stripMat.opacity = 0.55 + S.prog * 0.45;
      bow.position.y = BH + LH + 0.1 + lift;
      bandA.position.y = bandB.position.y = (BH + LH) / 2 + lift / 2;
      bandA.scale.y = bandB.scale.y = 1 + lift / (BH + LH + 0.1);
      floorGlow.material.opacity = Math.min(0.85, S.prog * 0.95);
      halo.material.opacity = 0.12 + S.prog * 0.5;
      halo.position.y = FLOOR + BH + 0.1 + lift;
    } else if (S.phase === "opening") {
      const sh = t < 1 ? 0.12 * Math.sin(t * 80) * (0.5 + t) : 0;
      grp.rotation.z = sh;
      grp.rotation.x = sh * 0.6;
      if (t > 1 && !S.did.pop) {
        S.did.pop = 1;
        strip.visible = false;
        S.lidV = new THREE.Vector3(1.5, 12, -2);
        S.flash = 1;
        glowTop.color.set(16773312);
        burst(NC, new THREE.Vector3(BOX.x, FLOOR + BH + 0.5, BOX.z), 7, 16);
        beams.forEach((b) => b.visible = true);
        let k = 0;
        S.openers.forEach((v) => {
          addFlyer(v.name, v.color, 0.2 + k * 0.12);
          k++;
        });
        bandA.visible = bandB.visible = bow.visible = false;
      }
      if (S.lidV) {
        S.lidV.y -= 18 * dt;
        lid.position.addScaledVector(S.lidV, dt);
        lid.rotation.x += 2.2 * dt;
        lid.rotation.z += 1.4 * dt;
        if (lid.position.y < 0.2 - 0) {
          lid.position.y = 0.2;
          S.lidV.set(0, 0, 0);
          lid.rotation.x *= 0.99;
        }
        if (lid.position.y > 40) lid.visible = false;
      }
      const bo = Math.min(1, Math.max(0, (t - 1) / 0.6)) * 0.85;
      beams.forEach((b, i) => {
        b.material.opacity = bo;
        b.rotation.y += dt * (i ? -0.25 : 0.25);
      });
      halo.material.opacity = Math.min(1, (t - 0.8) * 2) * 0.9;
      halo.scale.setScalar(9 + Math.sin(t * 6) * 0.6);
      S.coverT = 1;
      h1.textContent = "відкриваємо…";
      h2.style.width = "100%";
      floorGlow.material.opacity = t < 1 ? 0.85 : Math.max(0, 0.85 - (t - 1) * 0.3);
      if (t > 4.8) {
        hud.style.opacity = "0";
        setPhase("greet");
        cake.visible = true;
      }
    } else if (S.phase === "greet") {
      const LT = num("greet", 14, 4, 120), NT = nikaOn() ? num("greetnika", 8, 2, 60) : 0, lyo = t < LT;
      S.coverT = 1;
      if (lyo) {
        starRate = 40;
        if (t % 0.5 < dt) burst(6, scr.c.clone().addScaledVector(N, 3).addScaledVector(R, (Math.random() - 0.5) * scr.W).addScaledVector(UP, scr.H * 0.5), 2, 3);
      } else starRate = 12;
      scrGlow.material.opacity = (lyo ? 0.28 : 0.16) * (0.85 + 0.15 * Math.sin(now * 4e-3)) * Math.min(1, t / 1.5);
      beams.forEach((b) => {
        b.material.opacity = Math.max(0, 0.85 - t * 0.12);
      });
      halo.material.opacity = Math.max(0, 0.9 - t * 0.12);
      if (t > LT + NT) {
        setPhase("wall");
        S.coverT = 1;
        S.wallT = now;
        S.tp = { ...FIN };
        S.tour = null;
        beams.forEach((b) => b.visible = false);
        dim.style.opacity = "0.55";
      }
    } else if (S.phase === "wall") {
      const inCall = now - S.wallT < CALLMS;
      S.coverT = inCall ? 1 : 0;
      scrGlow.material.opacity *= 0.95;
      if (inCall) starRate = 10;
      if (ENDAFTER > 0 && (now - S.wallT) / 6e4 > ENDAFTER) toStudio();
    } else if (S.phase === "studio") {
      S.coverT = t < 9 ? 1 : 0;
      if (t > 11) {
        finish();
        return null;
      }
    }
    if (S.phase === "wall" || S.phase === "greet" || S.phase === "studio") hud.style.opacity = "0";
    S.cover += (S.coverT - S.cover) * (1 - Math.exp(-dt * 3));
    if (S.phase === "greet" || S.phase === "opening") dim.style.opacity = "0.55";
    S.flash = Math.max(0, S.flash - dt * 2.2);
    flash.style.opacity = String(S.flash * 0.8);
    for (const f of flames) {
      if (f.on) f.k = 1;
      else f.k = Math.max(0, f.k - dt * 3);
      const fl = 0.8 + 0.12 * Math.sin(now * 0.021 + f.ph) + 0.08 * Math.sin(now * 0.057 + f.ph2);
      f.sp.material.opacity = f.k;
      f.sp.scale.set(0.42 * fl * f.k + 1e-3, 0.56 * fl * f.k + 1e-3, 1);
      f.sp.position.x += 0;
    }
    topGlow.material.opacity = 0.35 * Math.max(0.12, 1 - S.out / 10) * (0.92 + 0.08 * Math.sin(now * 0.013));
    confStep(dt);
    flyStep(dt);
    cardsStep(dt, now);
    fwStep(dt);
    starStep(dt, starRate);
    if (SIM) simStep(dt);
    if (S.phase === "wall" && now < S.pauseUntil) {
      S.wasPaused = true;
      return null;
    }
    if (S.wasPaused) {
      S.wasPaused = false;
      const cm = C.getCam && C.getCam();
      if (cm) S.tp = { x: cm.x, y: cm.y, z: cm.z, yaw: cm.yaw, pitch: cm.pitch, fov: camera.fov || 60 };
      S.tour = null;
    }
    return ps;
  }
  function fit(g, s, maxW, w0, f) {
    let px = w0;
    do {
      g.font = f(px);
      if (g.measureText(s).width <= maxW) break;
      px -= 4;
    } while (px > 24);
    return px;
  }
  function typeCenter(g, txt, x, y, p, alpha) {
    txt = String(txt);
    const n = txt.length, f = Math.max(0, Math.min(1, p)) * n, full = Math.floor(f), part = f - full, w = g.measureText(txt).width, x0 = x - w / 2, al = g.textAlign;
    g.textAlign = "left";
    const a0 = g.globalAlpha;
    g.globalAlpha = a0 * alpha;
    if (full > 0) g.fillText(txt.slice(0, full), x0, y);
    if (full < n) {
      const pre = g.measureText(txt.slice(0, full)).width;
      g.globalAlpha = a0 * alpha * part;
      g.fillText(txt[full], x0 + pre, y);
      if (p < 1 && Math.floor(performance.now() / 260) % 2 === 0) {
        const pw = g.measureText(txt.slice(0, full + 1)).width;
        g.globalAlpha = a0 * alpha * 0.8;
        g.fillRect(x0 + pw + 4, y - 40, 3, 46);
      }
    }
    g.globalAlpha = a0;
    g.textAlign = al;
  }
  const typeDur = (s_) => Math.min(1, 0.3 + String(s_).length * 0.022);
  function draw(g, W, H, now) {
    if (S.hid) return;
    if (S.phase === "off") return;
    const k = Math.min(1, S.cover);
    if (k > 4e-3) {
      g.globalCompositeOperation = "source-over";
      g.globalAlpha = k;
      const bg = g.createRadialGradient(W / 2, H / 2, 40, W / 2, H / 2, W * 0.6);
      bg.addColorStop(0, "#2b1c12");
      bg.addColorStop(1, "#0f0907");
      g.fillStyle = bg;
      g.fillRect(0, 0, W, H);
      g.textAlign = "center";
      g.textBaseline = "alphabetic";
      try {
        g.fontStretch = "condensed";
      } catch {
      }
      const t = S.T;
      if (S.phase === "closed" || S.phase === "opening") {
        const pulse = 0.5 + 0.5 * Math.sin(now / 420);
        g.save();
        g.shadowColor = "rgba(233,162,59,.55)";
        g.shadowBlur = 30;
        g.fillStyle = PAPER;
        g.font = "800 78px Fixel, system-ui, sans-serif";
        g.fillText("Чат, відкриваємо разом", W / 2, 130);
        g.restore();
        g.fillStyle = "rgba(240,228,207,.8)";
        g.font = "500 40px Fixel, system-ui, sans-serif";
        g.fillText("пиши", W / 2, 215);
        g.save();
        g.shadowColor = "rgba(233,162,59," + (0.45 + 0.3 * pulse) + ")";
        g.shadowBlur = 40;
        g.fillStyle = AMB;
        const pz = fit(g, "!відкрити", W * 0.84, 230, (p2) => "800 " + p2 + "px Fixel, system-ui, sans-serif");
        g.font = "800 " + pz + "px Fixel, system-ui, sans-serif";
        g.fillText("!відкрити", W / 2, 390);
        g.restore();
        const cx = W / 2 - 150, cy = 560, Rr = 66, p = S.phase === "opening" ? 1 : S.prog;
        g.lineWidth = 16;
        g.lineCap = "round";
        g.strokeStyle = "rgba(240,228,207,.16)";
        g.beginPath();
        g.arc(cx, cy, Rr, 0, 6.283);
        g.stroke();
        g.strokeStyle = AMB;
        g.beginPath();
        g.arc(cx, cy, Rr, -Math.PI / 2, -Math.PI / 2 + p * 6.283);
        g.stroke();
        g.fillStyle = PAPER;
        g.textAlign = "left";
        g.font = "800 110px Fixel, system-ui, sans-serif";
        g.fillText(S.openers.size + " / " + NEED, cx + 110, cy + 38);
        g.textAlign = "center";
      } else if (S.phase === "greet" || S.phase === "wall") {
        const a = (x) => Math.max(0, Math.min(1, x)), e = (x) => 1 - Math.pow(1 - a(x), 3);
        const LT = num("greet", 14, 4, 120);
        const frame = (tt) => {
          g.globalAlpha = k;
          const gl = g.createRadialGradient(W / 2, 260, 20, W / 2, 260, W * 0.6);
          gl.addColorStop(0, "rgba(233,162,59,.24)");
          gl.addColorStop(1, "rgba(233,162,59,0)");
          g.fillStyle = gl;
          g.fillRect(0, 0, W, H);
          g.globalAlpha = k * a(tt / 0.6);
          g.strokeStyle = AMB;
          g.lineWidth = 3;
          g.strokeRect(34, 34, W - 68, H - 68);
          g.lineWidth = 1;
          g.strokeStyle = "rgba(233,162,59,.5)";
          g.strokeRect(48, 48, W - 96, H - 96);
          g.fillStyle = AMB;
          for (const [x0, y0] of [[34, 34], [W - 34, 34], [34, H - 34], [W - 34, H - 34]]) {
            g.save();
            g.translate(x0, y0);
            g.rotate(Math.PI / 4);
            g.fillRect(-8, -8, 16, 16);
            g.restore();
          }
        };
        const shimmer = (txt, tt, y, px) => {
          const pop = e(tt / 0.9) + 0.1 * Math.sin(a(tt / 0.9) * Math.PI), sh = tt * 0.45 % 1.8 - 0.4;
          g.save();
          g.globalAlpha = k * e(tt / 0.7);
          g.translate(W / 2, y);
          g.scale(pop, pop);
          g.shadowColor = "rgba(233,162,59,.8)";
          g.shadowBlur = 40;
          g.font = "800 " + px + "px Fixel, system-ui, sans-serif";
          const w = g.measureText(txt).width, gr = g.createLinearGradient(-w / 2, 0, w / 2, 0);
          gr.addColorStop(0, AMB);
          gr.addColorStop(Math.max(0, Math.min(1, sh - 0.12)), AMB);
          gr.addColorStop(Math.max(0, Math.min(1, sh)), "#fff6dc");
          gr.addColorStop(Math.max(0, Math.min(1, sh + 0.12)), AMB);
          gr.addColorStop(1, AMB);
          g.fillStyle = gr;
          g.fillText(txt, 0, 0);
          g.restore();
        };
        const sign = (b, d, cx, y, u, big) => {
          g.globalAlpha = k * u;
          g.fillStyle = AMB;
          g.font = "800 " + (big ? 56 : 44) + "px Fixel, system-ui, sans-serif";
          const nm = String(b.name || "").trim() || d; if (!nm) return; g.fillText("— " + nm, cx, y);
        };
        if (S.phase === "greet" && t < LT) {
          frame(t);
          const tz = fit(g, J.title || "", W - 220, 140, (p) => "800 " + p + "px Fixel, system-ui, sans-serif");
          shimmer(String(J.title || ""), t, 175, tz);
          g.globalAlpha = k * a((t - 0.6) / 0.6);
          g.fillStyle = AMB;
          g.fillRect(W / 2 - 80, 205, 160, 3);
          (J.lines || []).slice(0, 4).forEach((l, i) => {
            const pp = a((t - 1.4 - i * 1.1) / typeDur(l));
            g.globalAlpha = k;
            g.fillStyle = PAPER;
            const z = fit(g, l, W - 220, 50, (p) => "600 " + p + "px Fixel, system-ui, sans-serif");
            g.font = "600 " + z + "px Fixel, system-ui, sans-serif";
            typeCenter(g, l, W / 2, 285 + i * 64, pp, 1);
          });
          const b = J.from_a || {};
          sign(b, "", W / 2, 585, e((t - 5.5) / 0.8), true);
          if (String(b.text || "").trim()) {
            g.globalAlpha = k * e((t - 6) / 0.8);
            g.fillStyle = "rgba(240,228,207,.85)";
            g.font = "400 28px Fixel, system-ui, sans-serif";
            g.fillText(String(b.text), W / 2, 628);
          }
        } else if (S.phase === "greet") {
          const tt = t - LT, b = J.from_b || {};
          frame(tt);
          const txt = String(b.text || "").trim();
          const tz = fit(g, txt, W - 240, 76, (p) => "800 " + p + "px Fixel, system-ui, sans-serif");
          if (txt) shimmer(txt, tt, 330, tz);
          sign(b, "", W / 2, 470, e((tt - 1) / 0.8), true);
        } else {
          const tt = (now - S.wallT) / 1e3;
          frame(tt + 9);
          const L = ["Чат, ви теж можете привітати Філіпа", "пишіть !вітаю і свої слова", "давайте його порадуємо!"];
          L.forEach((l, i) => {
            const u = e((tt - 0.3 - i * 0.9) / 0.7), pp = a((tt - 0.3 - i * 0.9) / typeDur(l));
            g.globalAlpha = k * Math.min(1, u * 3);
            g.save();
            g.shadowColor = "rgba(233,162,59,.6)";
            g.shadowBlur = i === 1 ? 36 : 14;
            g.fillStyle = i === 1 ? AMB : PAPER;
            const z = fit(g, l, W - 200, i === 1 ? 104 : 54, (p) => "800 " + p + "px Fixel, system-ui, sans-serif");
            g.font = "800 " + z + "px Fixel, system-ui, sans-serif";
            typeCenter(g, l, W / 2, 210 + i * 130, pp, 1);
            g.restore();
          });
        }
        g.globalAlpha = 1;
      } else if (S.phase === "studio") {
        g.fillStyle = PAPER;
        const s = String(J.studio || "");
        const wr = s.split(/\s+/);
        const lines = [];
        let ln = "";
        g.font = "700 40px Fixel, system-ui, sans-serif";
        for (const w of wr) {
          const tt = ln ? ln + " " + w : w;
          if (g.measureText(tt).width > W - 160 && ln) {
            lines.push(ln);
            ln = w;
          } else ln = tt;
        }
        if (ln) lines.push(ln);
        lines.slice(0, 4).forEach((l, i) => {
          g.fillStyle = i === 0 ? AMB : PAPER;
          g.fillText(l, W / 2, 120 + i * 58);
        });
      }
      g.globalAlpha = 1;
      g.textAlign = "left";
    }
    if (S.phase === "wall" || S.phase === "studio") {
      const w = (now - S.wishT) / 1e3;
      if (w >= 0 && w < 7) {
        const a = Math.min(1, w * 2) * Math.min(1, (7 - w) / 1);
        g.save();
        g.globalAlpha = a;
        g.textAlign = "center";
        g.fillStyle = "rgba(15,9,7,.72)";
        g.fillRect(0, H / 2 - 90, W, 150);
        g.fillStyle = AMB;
        try {
          g.fontStretch = "condensed";
        } catch {
        }
        g.font = "800 100px Fixel, system-ui, sans-serif";
        g.fillText(String(J.wish || "Бажання загадано"), W / 2, H / 2 + 28);
        g.restore();
      }
      if (S.phase === "wall") {
        g.save();
        for (let i = 0; i < flames.length; i++) {
          g.globalAlpha = flames[i].on ? 0.95 : 0.2;
          g.fillStyle = AMB;
          g.beginPath();
          g.arc(W - 40 - i * 22, H - 28, 7, 0, 6.283);
          g.fill();
        }
        g.restore();
      }
    }
  }
  const SIMN = ["Zoryana", "kit_kat", "Dmytro_88", "lunar_fox", "Oksa", "ptashka", "Vova_TV", "mykyta", "grim_reaper", "Sonya", "borsch", "Katrusya", "tolik", "Yarko", "nastya_g", "vitalik", "Lesya", "cheburek", "Max", "Iryna", "dobryi", "Taras", "foxy", "Olha", "ramen"];
  const SIMT = ["з Новим роком!", "вітаю!!", "hb 🎂", "з Новим роком, ти найкращий", "happy birthday", "🎂🎂🎂", "з днем, бажаю щастя", "вітаю з святом"];
  function simStep(dt) {
    S.simAcc += dt * SIMRATE;
    while (S.simAcc >= 1) {
      S.simAcc -= 1;
      const n = SIMN[Math.random() * SIMN.length | 0] + (Math.random() < 0.5 ? "" : Math.random() * 99 | 0), r = Math.random(), tg = { "display-name": n, color: PALN[Math.random() * PALN.length | 0], badges: "" };
      let tx;
      if (S.phase === "closed") tx = r < 0.7 ? "!відкрити" : "Kappa";
      else if (S.phase === "wall") tx = r < 0.55 ? SIMT[Math.random() * SIMT.length | 0] : r < 0.85 ? "!фу" : "круто";
      else tx = "оо";
      if (C.inject) C.inject(n.toLowerCase(), tx, tg);
    }
  }
  window.addEventListener("keydown", (e) => {
    if (e.shiftKey && e.code === "KeyG" && !/INPUT|TEXTAREA/.test((e.target || {}).tagName || "") && S.phase !== "off") {
      hideGift(!S.hid);
      return;
    }
  });
  window.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && S.phase === "closed" && !/INPUT|TEXTAREA/.test((e.target || {}).tagName || "")) openNow();
  });
  const api = {
    box: () => ({ x: BOX.x, z: BOX.z, hw: BW / 2 + 0.55, top: FLOOR + BH + LH + 0.8, floor: FLOOR }),
    hide: () => hideGift(true),
    show: () => hideGift(false),
    toggle: () => hideGift(!S.hid),
    flood: (n, test) => {
      for (let i = 0; i < n; i++) addWallCard(SIMN[i % SIMN.length] + i, PALN[i % 8], pick(), "fl" + i + "_" + seq, false, test !== false);
      return S.q.length;
    },
    pause: () => {
      if (S.phase === "wall") S.pauseUntil = performance.now() + 2e4;
    },
    release: (ms) => {
      if (S.phase !== "wall") return;
      S.focus = null;
      S.tour = null;
      S.tourCard = null;
      S.pauseUntil = performance.now() + (ms || 2e4);
    },
    /* fix1: !кам/!авто/!фокус/!фу перебивають фокус картки */
    start,
    reset,
    openNow,
    toStudio,
    state: () => ({ hid: S.hid, queue: S.q.length, phase: S.phase, count: S.openers.size, need: NEED, prog: S.prog, out: S.out, cards: cardArr.filter(Boolean).length, slots: SLOTS.length, wallSlots: NWALL, gar: GEO.nGar, pile: GEO.nPile, prism: GEO.nPrism, nearsOn: nears.filter((x) => x.card).length, tourNear: !!(S.tourCard && S.tourCard.near), tourSeq: S.tourCard ? S.tourCard.seq : -1, hidden: S.hidden.length, prismK: S.prismK }),
    force: (ph) => {
      if (ph === "greet") {
        if (S.phase === "closed") openNow();
      }
    }
  };
  api.cardPng = (login) => {
    const c = byName.get(String(login).toLowerCase());
    if (!c) return null;
    const cv = document.createElement("canvas");
    cv.width = PW;
    cv.height = PHH;
    paintCard(cv.getContext("2d"), 0, 0, PW, PHH, c.name, c.color, c.text, 1.42, c.num, c.test);
    return cv.toDataURL("image/png");
  };
  api.camClear = () => {
    const cm = S.last;
    if (!cm) return -1;
    let m = 1e9;
    for (const c of cardArr) {
      if (!c || c.state !== "wall" || c.slot.kind === "pile" || c.sc < 0.5) continue;
      const s = c.slot, d = _o.set(cm.x - s.c.x, cm.y - s.c.y, cm.z - s.c.z), x = Math.max(0, Math.abs(d.dot(s.r)) - CWW / 2), y = Math.max(0, Math.abs(d.dot(s.u)) - CHW / 2), z = Math.abs(d.dot(s.n));
      const dd = Math.hypot(x, y, z);
      if (dd < m) {
        m = dd;
        S.nearInfo = { seq: c.seq, kind: s.kind, wall: s.wall, sc: c.sc, x: x / MPU, y: y / MPU, z: z / MPU, near: !!c.near, camy: (cm.y - FLOOR) / MPU };
      }
    }
    return m / MPU;
  };
  api.lodInfo = () => {
    const c = S.tourCard;
    if (!c) return null;
    const nr = c.near, cm = S.last;
    return { near: !!nr, nearVisible: !!(nr && nr.m.visible), atlasScale: c.sc, dist: cm ? Math.hypot(c.P.x - cm.x, c.P.y - cm.y, c.P.z - cm.z) / MPU : -1, tex: nr ? nr.p.cv.width : 0, mip: nr ? nr.p.t.generateMipmaps && nr.p.t.minFilter === THREE.LinearMipmapLinearFilter : false, aniso: farTex.anisotropy, nearInfo: S.nearInfo, hold: S.tour ? S.tour.t - S.tour.tg.fly : -9, nk: c.nk, fov: camera.fov, aspect: camera.aspect, frac: (() => {
      const sl = c.slot, a = sl.c.clone().addScaledVector(sl.r, -CWW / 2).project(camera), b = sl.c.clone().addScaledVector(sl.r, CWW / 2).project(camera);
      return Math.abs(b.x - a.x) / 2;
    })(), seq: c.seq, name: c.name, cam: C.getCam ? C.getCam() : null, last: S.last ? { x: S.last.x, y: S.last.y, z: S.last.z, yaw: S.last.yaw } : null, P: [c.P.x, c.P.y, c.P.z], n: [c.slot.n.x, c.slot.n.y, c.slot.n.z], hk: c.hk, prismK: S.prismK, state: c.state, nearsFree: nears.filter((x) => !x.card).length, dbgCalls: S.dbgCalls, dbgErr: S.dbgErr, nearSeqs: nears.map((x) => x.card ? x.card.seq : -1).join(","), nr: nr ? nr.m.visible : null };
  };
  return { api, tick, draw, onMsg, get cover() {
    return S.phase === "off" ? 0 : S.cover;
  }, get big() {
    return S.phase === "wall" && S.cover < 0.5;
  }, get active() {
    return S.phase !== "off";
  }, get needDraw() {
    return S.phase !== "off" && (S.phase !== "wall" ? true : performance.now() - S.wishT < 8e3 || performance.now() - S.wallT < CALLMS + 2500);
  } };
}
export {
  createGift
};
