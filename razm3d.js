const EL = [
  ["ukos", "Укоси — зовнішній контур прорізу", "#ff5a4e"],
  ["ukosIn", "Укоси — внутрішній край (біля рами)", "#ff9a3c"],
  ["ram", "Рама — зовнішній край", "#ffd24e"],
  ["glL", "Скло лівої стулки", "#4ea8ff"],
  ["glR", "Скло правої стулки (відчинена)", "#38d9c0"],
  ["imp", "Імпост (перемичка)", "#ff8cf0"],
  ["pidv", "Підвіконня (верхня площина)", "#9be36b"],
  ["korob", "Короб ролети", "#c69cff"],
  ["inshe", "Інше (підпиши в чаті)", "#ffffff"]
];
const ZN = [
  ["cut", "Зрізати сплати", "#ff3b3b"],
  ["bake", "Запекти в площину", "#ffd800"],
  ["keep", "Лишити об'єм", "#3ddc5a"]
];
const ZK = ZN.map((z) => z[0]);
const KEY = "razm3d_v1";
function initRazm() {
  const wait = setInterval(() => {
    const A = window.__app;
    if (A && A.splat && A.scene && A.camera) {
      clearInterval(wait);
      start(A);
    }
  }, 300);
}
function start(A) {
  const { THREE, scene, camera, splat } = A;
  const stage = document.getElementById("stage") || A.renderer.domElement;
  let S = {};
  try {
    S = JSON.parse(localStorage.getItem(KEY) || "{}");
  } catch {
  }
  EL.forEach(([k]) => S[k] = S[k] || []);
  ZN.forEach(([k]) => S[k] = Array.isArray(S[k]) ? S[k] : []);
  if (typeof S.depth !== "number") S.depth = 0.5;
  ZN.forEach(([k]) => {
    S[k] = S[k].map((P) => Array.isArray(P) ? { pts: P, front: S.depth, back: S.depth } : P);
  });
  S.erase = Array.isArray(S.erase) ? S.erase : [];
  S.floaters = Array.isArray(S.floaters) ? S.floaters : [];
  const nPoly = () => ({ pts: [], front: 0.5, back: 0.5 });
  let cj = -1;
  const isZ = (k) => ZK.includes(k), lab = (k) => (EL.find((x) => x[0] === k) || ZN.find((x) => x[0] === k))[1].split(" —")[0];
  const getP = (q) => q.j < 0 ? S[q.k][q.i] : S[q.k][q.j].pts[q.i], setP = (q, a) => {
    if (q.j < 0) S[q.k][q.i] = a;
    else S[q.k][q.j].pts[q.i] = a;
  };
  let cur = "ukos";
  const grp = new THREE.Group();
  grp.renderOrder = 999;
  scene.add(grp);
  const sph = new THREE.SphereGeometry(1, 12, 8);
  let hl = null;
  function planeOf(P) {
    const c = new THREE.Vector3();
    P.forEach((p) => c.add(new THREE.Vector3(p[0], p[1], p[2])));
    c.multiplyScalar(1 / P.length);
    const n = new THREE.Vector3();
    for (let i = 0; i < P.length; i++) {
      const a = P[i], b = P[(i + 1) % P.length];
      n.x += (a[1] - b[1]) * (a[2] + b[2]);
      n.y += (a[2] - b[2]) * (a[0] + b[0]);
      n.z += (a[0] - b[0]) * (a[1] + b[1]);
    }
    if (n.lengthSq() < 1e-12) n.set(0, 1, 0);
    n.normalize();
    if (new THREE.Vector3(2, -1, 0).sub(c).dot(n) < 0) n.negate();
    const t = Math.abs(n.y) < 0.9 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0), u = new THREE.Vector3().crossVectors(t, n).normalize(), v = new THREE.Vector3().crossVectors(n, u);
    return { c, n, u, v };
  }
  function rebuild() {
    while (grp.children.length) {
      const c = grp.children.pop();
      if (c.geometry && c.geometry !== sph) c.geometry.dispose();
      if (c.material) c.material.dispose();
    }
    const draw = (k, j, P, col, zone) => {
      if (!P.length) return;
      const m = new THREE.MeshBasicMaterial({ color: col, depthTest: false, transparent: true, opacity: 0.95 });
      P.forEach((p, i) => {
        const s = new THREE.Mesh(sph, m);
        s.position.set(p[0], p[1], p[2]);
        const f = hl && hl.k === k && hl.j === j && hl.i === i ? 0.02 : k === cur ? 0.011 : 7e-3;
        s.onBeforeRender = (r2, sc, cam) => s.scale.setScalar(Math.max(0.01, cam.position.distanceTo(s.position) * f));
        s.renderOrder = 1e3;
        grp.add(s);
      });
      if (P.length > 1) {
        const pts = P.map((p) => new THREE.Vector3(p[0], p[1], p[2]));
        if (P.length > 2) pts.push(pts[0].clone());
        const l = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: col, depthTest: false, transparent: true }));
        l.renderOrder = 1e3;
        grp.add(l);
      }
      if (zone && P.length >= 3) {
        const pl = planeOf(P), c2 = P.map((p) => {
          const d = new THREE.Vector3(p[0], p[1], p[2]).sub(pl.c);
          return new THREE.Vector2(d.dot(pl.u), d.dot(pl.v));
        });
        let fc = [];
        try {
          fc = THREE.ShapeUtils.triangulateShape(c2.map((q) => q.clone()), []);
        } catch {
        }
        if (fc.length) {
          const pos = new Float32Array(P.length * 3);
          P.forEach((p, i) => {
            pos[i * 3] = p[0];
            pos[i * 3 + 1] = p[1];
            pos[i * 3 + 2] = p[2];
          });
          const g = new THREE.BufferGeometry();
          g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
          g.setIndex(fc.flat());
          const hatch = k === "cut", fm = new THREE.ShaderMaterial({
            transparent: true,
            depthTest: false,
            depthWrite: false,
            side: THREE.DoubleSide,
            uniforms: { uC: { value: new THREE.Color(col) } },
            vertexShader: "varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
            fragmentShader: "uniform vec3 uC; varying vec3 vP; void main(){ float a = " + (hatch ? "mix(0.10, 0.55, step(0.5, fract((vP.x + vP.y + vP.z) * 14.0)))" : "0.30") + "; gl_FragColor = vec4(uC, a); }"
          });
          const fmesh = new THREE.Mesh(g, fm);
          fmesh.renderOrder = 998;
          grp.add(fmesh);
        }
      }
    };
    for (const [k, , col] of EL) draw(k, -1, S[k], col, false);
    for (const [k, , col] of ZN) S[k].forEach((P, j) => draw(k, j, P.pts, col, true));
  }
  const css = document.createElement("style");
  css.textContent = `#rz{position:fixed;left:10px;top:10px;width:250px;z-index:9999;background:#1d1b19ee;color:#eee;font:13px/1.35 -apple-system,system-ui,sans-serif;border-radius:10px;padding:10px;box-shadow:0 8px 30px #0007}
#rz .e{display:flex;gap:7px;align-items:center;padding:6px 7px;border-radius:6px;cursor:pointer;border:1px solid transparent}
#rz .e.on{border-color:#fff4;background:#fff1}#rz .sw{width:12px;height:12px;border-radius:3px;flex:none}#rz .n{margin-left:auto;opacity:.6}
#rz button{width:100%;margin:3px 0;padding:7px;border:0;border-radius:6px;background:#3a3633;color:#eee;font:inherit;cursor:pointer}#rz #rzok{background:#2f5d3a}
#rz p{margin:6px 0;opacity:.75;font-size:12px}#rzst{font-size:12px;opacity:.85;min-height:16px;margin-top:4px}
#rzx{position:fixed;left:50%;top:50%;width:14px;height:14px;margin:-7px 0 0 -7px;pointer-events:none;z-index:9998;display:none}
#rzx:before,#rzx:after{content:"";position:absolute;background:#fff;box-shadow:0 0 2px #000}#rzx:before{left:6px;top:0;width:2px;height:14px}#rzx:after{top:6px;left:0;height:2px;width:14px}`;
  document.head.appendChild(css);
  const box = document.createElement("div");
  box.id = "rz";
  box.innerHTML = `<b>Розмітка вікна в 3D</b> <a id="rzh" style="float:right;cursor:pointer;opacity:.7">згорнути</a><div id="rzb"><p>Перетягни мишею — крутиш камеру. Клік без руху — точка на поверхні. Перетягни мітку — посунути. Shift — прилипнути до скану. Колесо над міткою — глибина. Зона: повзунки «вперед/назад» окремо для кожного полігона. Гумка: веди з затиснутою кнопкою, Alt — відновити, Cmd+Z — мазок. WASD — рух, Q/E — вниз/вгору. Точки по колу, для прямокутника 4.</p><div id="rzl"></div>
<button id="rzu">Скасувати точку (Cmd+Z)</button><button id="rzc">Очистити елемент</button><button id="rzok">Готово — зберегти</button><div id="rzst"></div></div>`;
  document.body.appendChild(box);
  box.addEventListener("pointerdown", (e) => e.stopPropagation());
  const st = box.querySelector("#rzst");
  box.querySelector("#rzl").insertAdjacentHTML("afterend", `<div id="rzz"><button id="rzn">Нова зона (наступний полігон)</button><button id="rzs">Показати зріз: вимк.</button>
<label style="display:block;font-size:12px;margin:4px 0">вперед у кімнату <span id="rzfv"></span> од.<input id="rzf" type="range" min="0" max="3" step="0.05" style="width:100%"></label>
<label style="display:block;font-size:12px;margin:4px 0">назад у стіну <span id="rzbv"></span> од.<input id="rzb2" type="range" min="0" max="3" step="0.05" style="width:100%"></label>
<button id="rzg">Гумка: вимк.</button><label style="display:block;font-size:12px;margin:4px 0">радіус гумки <span id="rzrv"></span><input id="rzr" type="range" min="0.05" max="1" step="0.05" style="width:100%"></label>
<button id="rzfl">Чистка розкиду біля вікна: вимк.</button><label style="display:block;font-size:12px;margin:4px 0">агресивність <span id="rzav"></span><input id="rza" type="range" min="1" max="3" step="1" style="width:100%"></label></div>`);
  const fIn = box.querySelector("#rzf"), bIn = box.querySelector("#rzb2"), fV = box.querySelector("#rzfv"), bV = box.querySelector("#rzbv");
  const curPoly = () => {
    if (!isZ(cur) || !S[cur].length) return null;
    return S[cur][cj >= 0 && cj < S[cur].length ? cj : S[cur].length - 1];
  };
  function syncSl() {
    const p = curPoly();
    fIn.disabled = bIn.disabled = !p;
    fIn.value = p ? p.front : 0;
    bIn.value = p ? p.back : 0;
    fV.textContent = p ? (+p.front).toFixed(2) : "-";
    bV.textContent = p ? (+p.back).toFixed(2) : "-";
  }
  fIn.oninput = () => {
    const p = curPoly();
    if (!p) return;
    p.front = +fIn.value;
    fV.textContent = p.front.toFixed(2);
    prevRefresh();
    save();
  };
  bIn.oninput = () => {
    const p = curPoly();
    if (!p) return;
    p.back = +bIn.value;
    bV.textContent = p.back.toFixed(2);
    prevRefresh();
    save();
  };
  box.querySelector("#rzn").onclick = () => {
    if (!isZ(cur)) {
      st.textContent = "Спершу вибери тип зони.";
      return;
    }
    const P = S[cur];
    if (!P.length || P[P.length - 1].pts.length) P.push(nPoly());
    cj = P.length - 1;
    save();
    list();
    rebuild();
    st.textContent = "Новий полігон: " + lab(cur) + " №" + P.length;
  };
  box.querySelector("#rzh").onclick = () => {
    const b = box.querySelector("#rzb"), h = b.style.display === "none";
    b.style.display = h ? "" : "none";
    box.querySelector("#rzh").textContent = h ? "згорнути" : "розгорнути";
  };
  function list() {
    const d = box.querySelector("#rzl");
    d.innerHTML = "";
    for (const [k, l, col] of EL) {
      const r = document.createElement("div");
      r.className = "e" + (k === cur ? " on" : "");
      r.innerHTML = `<span class="sw" style="background:${col}"></span>${l}<span class="n">${S[k].length}</span>`;
      r.onclick = () => {
        cur = k;
        list();
        rebuild();
      };
      d.appendChild(r);
    }
    const h = document.createElement("div");
    h.textContent = "Зони сплату";
    h.style.cssText = "margin:8px 0 2px;font-weight:600;opacity:.8";
    d.appendChild(h);
    for (const [k, l, col] of ZN) {
      const r = document.createElement("div");
      r.className = "e" + (k === cur ? " on" : "");
      const np = S[k].filter((q) => q.pts.length).length;
      r.innerHTML = `<span class="sw" style="background:${col}"></span>${l}<span class="n">${np}</span>`;
      r.onclick = () => {
        cur = k;
        cj = S[k].length - 1;
        list();
        rebuild();
      };
      d.appendChild(r);
    }
    syncSl();
  }
  const save = () => {
    localStorage.setItem(KEY, JSON.stringify(S));
    window.__razm3d = { t: (/* @__PURE__ */ new Date()).toISOString(), els: S };
  };
  const undo = () => {
    if (tool && strokes.length) {
      undoStroke();
      return;
    }
    if (isZ(cur)) {
      const P = S[cur];
      while (P.length && !P[P.length - 1].pts.length) P.pop();
      if (P.length) {
        P[P.length - 1].pts.pop();
        if (!P[P.length - 1].pts.length) P.pop();
      }
    } else S[cur].pop();
    save();
    list();
    rebuild();
  };
  box.querySelector("#rzu").onclick = undo;
  box.querySelector("#rzc").onclick = () => {
    S[cur] = [];
    save();
    list();
    rebuild();
  };
  box.querySelector("#rzok").onclick = () => {
    save();
    st.textContent = "Збережено. Напиши в чаті «розмітив».";
  };
  addEventListener("keydown", (e) => {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "z") {
      e.preventDefault();
      undo();
    }
  }, true);
  const rc = new THREE.Raycaster(), nd = new THREE.Vector2();
  let CP = null;
  function cpuHit(ray) {
    const ps = splat.packedSplats;
    if (!ps) return null;
    if (!CP) {
      const n = ps.numSplats;
      CP = new Float32Array(n * 4);
      ps.forEachSplat((i, c, s2, q, o2) => {
        CP[i * 4] = c.x;
        CP[i * 4 + 1] = c.y;
        CP[i * 4 + 2] = c.z;
        CP[i * 4 + 3] = o2;
      });
    }
    const o = ray.origin, d = ray.direction;
    let best = 1e9;
    for (let k = 0; k < CP.length; k += 4) {
      if (CP[k + 3] < 0.1) continue;
      const vx = CP[k] - o.x, vy = CP[k + 1] - o.y, vz = CP[k + 2] - o.z;
      const t = vx * d.x + vy * d.y + vz * d.z;
      if (t < 0.3 || t >= best) continue;
      const px = vx - t * d.x, py = vy - t * d.y, pz = vz - t * d.z, r = 0.02 * t;
      if (px * px + py * py + pz * pz < r * r) best = t;
    }
    return best < 1e9 ? { point: o.clone().addScaledVector(d, best), distance: best } : null;
  }
  let tool = false, strokes = [], erEdit = null, erSdf = [], erDisc = null, fEdit = null, fOn = false;
  const erR = () => +box.querySelector("#rzr").value;
  import("./vendor/spark.module.min.js").then((m) => {
    prevMod = m;
    S.erase.forEach((d) => addSph(d));
  }).catch(() => {
  });
  function addSph(d) {
    if (!prevMod) return;
    if (!erEdit) {
      erEdit = new prevMod.SplatEdit({ rgbaBlendMode: prevMod.SplatEditRgbaBlendMode.MULTIPLY, sdfSmooth: 0.01 });
      scene.add(erEdit);
    }
    const s = new prevMod.SplatEditSdf({ type: prevMod.SplatEditSdfType.SPHERE, radius: d[3], opacity: 0, color: new THREE.Color(1, 1, 1) });
    s.position.set(d[0], d[1], d[2]);
    erEdit.add(s);
    erSdf.push({ d, s });
  }
  function delSph(d) {
    const k = erSdf.findIndex((x) => x.d === d);
    if (k >= 0) {
      erEdit.remove(erSdf[k].s);
      erSdf.splice(k, 1);
    }
    const q = S.erase.indexOf(d);
    if (q >= 0) S.erase.splice(q, 1);
  }
  function undoStroke() {
    const t = strokes.pop();
    if (!t) return;
    for (const d of t.add) delSph(d);
    for (const d of t.rem) {
      S.erase.push(d);
      addSph(d);
    }
    save();
    st.textContent = "Мазок скасовано. Сфер: " + S.erase.length;
  }
  function hitE(e) {
    ndc(e);
    let hit = null;
    try {
      hit = rc.intersectObject(splat, false)[0];
    } catch {
    }
    return hit || cpuHit(rc.ray);
  }
  function disc(p) {
    if (!erDisc) {
      erDisc = new THREE.Mesh(new THREE.CircleGeometry(1, 40), new THREE.MeshBasicMaterial({ color: 16777215, transparent: true, opacity: 0.28, depthTest: false, side: THREE.DoubleSide }));
      erDisc.renderOrder = 1001;
      scene.add(erDisc);
    }
    erDisc.visible = !!p && tool;
    if (p) {
      erDisc.position.copy(p);
      erDisc.scale.setScalar(erR());
      erDisc.quaternion.copy(camera.quaternion);
    }
  }
  let stroke = null, lt = 0;
  function applyAt(p, alt) {
    const R = erR();
    if (alt) {
      for (let i = S.erase.length - 1; i >= 0; i--) {
        const d2 = S.erase[i];
        if (Math.hypot(d2[0] - p.x, d2[1] - p.y, d2[2] - p.z) < d2[3] + R) {
          stroke.rem.push(d2);
          delSph(d2);
        }
      }
      return;
    }
    if (S.erase.length >= 600) {
      st.textContent = "Ліміт 600 сфер гумки (шейдер рахує всі SDF на кожен сплат).";
      return;
    }
    const d = [+p.x.toFixed(4), +p.y.toFixed(4), +p.z.toFixed(4), R];
    S.erase.push(d);
    stroke.add.push(d);
    addSph(d);
  }
  stage.addEventListener("pointerdown", (e) => {
    if (!tool || e.button !== 0 || e.pointerType === "touch") return;
    e.stopImmediatePropagation();
    e.preventDefault();
    try {
      stage.setPointerCapture(e.pointerId);
    } catch {
    }
    stroke = { id: e.pointerId, add: [], rem: [], last: null, alt: e.altKey };
    const h = hitE(e);
    if (h) {
      applyAt(h.point, stroke.alt);
      stroke.last = h.point.clone();
    }
  }, true);
  stage.addEventListener("pointermove", (e) => {
    if (!tool) return;
    const now = performance.now();
    if (now - lt < 55) {
      if (stroke) e.stopImmediatePropagation();
      return;
    }
    lt = now;
    const h = hitE(e);
    disc(h ? h.point : null);
    if (stroke && e.pointerId === stroke.id) {
      e.stopImmediatePropagation();
      if (h && (!stroke.last || stroke.last.distanceTo(h.point) >= erR() * 0.5)) {
        applyAt(h.point, stroke.alt);
        stroke.last = h.point.clone();
      }
    }
  }, true);
  const strokeEnd = (e) => {
    if (!stroke || e.pointerId !== stroke.id) return;
    e.stopImmediatePropagation();
    if (stroke.add.length || stroke.rem.length) strokes.push(stroke);
    stroke = null;
    save();
    st.textContent = "Гумка: сфер " + S.erase.length + (strokes.length ? " · Cmd+Z знімає мазок" : "");
  };
  stage.addEventListener("pointerup", strokeEnd, true);
  stage.addEventListener("pointercancel", strokeEnd, true);
  box.querySelector("#rzg").onclick = (e) => {
    tool = !tool;
    e.target.textContent = "Гумка: " + (tool ? "увімк. (Alt - відновити)" : "вимк.");
    stage.style.cursor = tool ? "crosshair" : "";
    if (!tool) disc(null);
  };
  const rv = box.querySelector("#rzrv");
  box.querySelector("#rzr").value = 0.3;
  rv.textContent = "0.30";
  box.querySelector("#rzr").oninput = (e) => {
    rv.textContent = (+e.target.value).toFixed(2);
  };
  const LV = [{ o: 0.15, s: 0.25, n: 2, rad: 0.06 }, { o: 0.25, s: 0.15, n: 4, rad: 0.08 }, { o: 0.35, s: 0.08, n: 6, rad: 0.12 }];
  const aIn = box.querySelector("#rza"), aV = box.querySelector("#rzav");
  aIn.value = 2;
  aV.textContent = "2";
  function floatRemove() {
    if (fEdit) {
      scene.remove(fEdit);
      fEdit = null;
    }
  }
  function floatScan() {
    floatRemove();
    const ps = splat.packedSplats;
    if (!ps) {
      st.textContent = "Сплат ще вантажиться.";
      return;
    }
    if (S.ukos.length < 3) {
      st.textContent = "Спершу познач укоси (4 точки).";
      return;
    }
    const T = LV[+aIn.value - 1], z = mkPrism(S.ukos, 2, 3), M = 0.2;
    let u0 = 1e9, u1 = -1e9, v0 = 1e9, v1 = -1e9;
    for (const p of z.q) {
      u0 = Math.min(u0, p[0]);
      u1 = Math.max(u1, p[0]);
      v0 = Math.min(v0, p[1]);
      v1 = Math.max(v1, p[1]);
    }
    const arr = [];
    ps.forEachSplat((i, c, s2, q, o) => {
      const dx = c.x - z.pl.c.x, dy = c.y - z.pl.c.y, dz = c.z - z.pl.c.z, dn2 = dx * z.pl.n.x + dy * z.pl.n.y + dz * z.pl.n.z;
      if (dn2 > z.fr + M || dn2 < -z.bk - M) return;
      const a = dx * z.pl.u.x + dy * z.pl.u.y + dz * z.pl.u.z, b = dx * z.pl.v.x + dy * z.pl.v.y + dz * z.pl.v.z;
      if (a < u0 - M || a > u1 + M || b < v0 - M || b > v1 + M) return;
      arr.push({ i, x: c.x, y: c.y, z: c.z, ms: Math.max(s2.x, s2.y, s2.z), o, ins: dn2 <= z.fr && dn2 >= -z.bk && in2(z.q, a, b) });
    });
    const H = /* @__PURE__ */ new Map(), key = (x, y, z2) => x + "," + y + "," + z2, cs = T.rad;
    for (const p of arr) {
      const k = key(Math.floor(p.x / cs), Math.floor(p.y / cs), Math.floor(p.z / cs));
      (H.get(k) || H.set(k, []).get(k)).push(p);
    }
    const out = [];
    for (const p of arr) {
      if (!p.ins) continue;
      let bad = p.o < T.o || p.ms > T.s;
      if (!bad) {
        let nb = 0;
        const cx = Math.floor(p.x / cs), cy = Math.floor(p.y / cs), cz = Math.floor(p.z / cs);
        for (let a = -1; a <= 1 && nb < T.n; a++) for (let b = -1; b <= 1 && nb < T.n; b++) for (let c = -1; c <= 1 && nb < T.n; c++) {
          const l = H.get(key(cx + a, cy + b, cz + c));
          if (!l) continue;
          for (const q of l) {
            if (q !== p && Math.hypot(q.x - p.x, q.y - p.y, q.z - p.z) < T.rad) nb++;
          }
        }
        bad = nb < T.n;
      }
      if (bad) out.push(p);
    }
    S.floaters = out.slice(0, 5e4).map((p) => p.i);
    save();
    if (out.length > 300) {
      st.textContent = "Розкид: " + out.length + " (з " + arr.length + ") - забагато для прев'ю, індекси в S.floaters.";
      return;
    }
    if (!prevMod) return;
    fEdit = new prevMod.SplatEdit({ rgbaBlendMode: prevMod.SplatEditRgbaBlendMode.MULTIPLY, sdfSmooth: 0.01 });
    for (const p of out) {
      const s = new prevMod.SplatEditSdf({ type: prevMod.SplatEditSdfType.SPHERE, radius: Math.max(0.03, p.ms * 1.5), opacity: 0, color: new THREE.Color(1, 1, 1) });
      s.position.set(p.x, p.y, p.z);
      fEdit.add(s);
    }
    scene.add(fEdit);
    st.textContent = "Розкид сховано: " + out.length + " (з " + arr.length + " у зоні)";
  }
  box.querySelector("#rzfl").onclick = (e) => {
    fOn = !fOn;
    e.target.textContent = "Чистка розкиду біля вікна: " + (fOn ? "увімк." : "вимк.");
    if (fOn) {
      try {
        floatScan();
      } catch (err) {
        st.textContent = "чистка: " + err.message;
      }
    } else {
      floatRemove();
      st.textContent = "Чистку вимкнено.";
    }
  };
  aIn.oninput = () => {
    aV.textContent = aIn.value;
    if (fOn) {
      try {
        floatScan();
      } catch (err) {
        st.textContent = "чистка: " + err.message;
      }
    }
  };
  const wpm = window.__surf && window.__surf.wpm || 5.884;
  let drag = null, hs = 0;
  function pickMark(e) {
    const r = stage.getBoundingClientRect();
    camera.updateMatrixWorld();
    let best = null, bd = 14;
    const v = new THREE.Vector3();
    const tst = (k, j, i, p) => {
      v.set(p[0], p[1], p[2]).project(camera);
      if (v.z < -1 || v.z > 1) return;
      const d = Math.hypot((v.x * 0.5 + 0.5) * r.width + r.left - e.clientX, (-v.y * 0.5 + 0.5) * r.height + r.top - e.clientY);
      if (d < bd) {
        bd = d;
        best = { k, j, i };
      }
    };
    for (const [k] of EL) S[k].forEach((p, i) => tst(k, -1, i, p));
    for (const [k] of ZN) S[k].forEach((P, j) => P.pts.forEach((p, i) => tst(k, j, i, p)));
    return best;
  }
  function ndc(e) {
    const r = stage.getBoundingClientRect();
    nd.set((e.clientX - r.left) / r.width * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    camera.updateMatrixWorld();
    rc.setFromCamera(nd, camera);
  }
  stage.addEventListener("pointerdown", (e) => {
    if (e.button !== 0 || e.pointerType === "touch") return;
    const pk = pickMark(e);
    if (!pk) return;
    e.stopImmediatePropagation();
    e.preventDefault();
    try {
      stage.setPointerCapture(e.pointerId);
    } catch {
    }
    const p = getP(pk), pos = new THREE.Vector3(p[0], p[1], p[2]), dir = camera.getWorldDirection(new THREE.Vector3());
    if (pk.j >= 0) cj = pk.j;
    drag = { id: e.pointerId, k: pk.k, j: pk.j, i: pk.i, plane: new THREE.Plane().setFromNormalAndCoplanarPoint(dir, pos) };
    cur = pk.k;
    hl = pk;
    stage.style.cursor = "grabbing";
    list();
    rebuild();
    st.textContent = "Тягни точку. Shift - прилипнути до скану.";
  }, true);
  stage.addEventListener("pointermove", (e) => {
    if (drag && e.pointerId === drag.id) {
      e.stopImmediatePropagation();
      const now = performance.now();
      if (e.shiftKey && now - hs < 90) return;
      ndc(e);
      let np = null;
      if (e.shiftKey) {
        hs = now;
        let hit = null;
        try {
          hit = rc.intersectObject(splat, false)[0];
        } catch {
        }
        if (!hit) hit = cpuHit(rc.ray);
        if (hit) np = hit.point;
      }
      if (!np) {
        np = new THREE.Vector3();
        if (!rc.ray.intersectPlane(drag.plane, np)) return;
      }
      setP(drag, [+np.x.toFixed(4), +np.y.toFixed(4), +np.z.toFixed(4)]);
      rebuild();
      return;
    }
    if (!dn) {
      const h = pickMark(e) ? "grab" : "";
      if (stage.style.cursor !== h) stage.style.cursor = h;
    }
  }, true);
  const dragEnd = (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    e.stopImmediatePropagation();
    drag = null;
    hl = null;
    stage.style.cursor = "";
    save();
    list();
    rebuild();
    prevRefresh();
    st.textContent = "Точку посунуто.";
  };
  stage.addEventListener("pointerup", dragEnd, true);
  stage.addEventListener("pointercancel", dragEnd, true);
  stage.addEventListener("wheel", (e) => {
    const pk = pickMark(e);
    if (!pk) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    const p = getP(pk), pos = new THREE.Vector3(p[0], p[1], p[2]), d = pos.clone().sub(camera.getWorldPosition(new THREE.Vector3())).normalize();
    pos.addScaledVector(d, (e.deltaY < 0 ? 1 : -1) * 0.02 * wpm);
    setP(pk, [+pos.x.toFixed(4), +pos.y.toFixed(4), +pos.z.toFixed(4)]);
    cur = pk.k;
    save();
    list();
    rebuild();
    prevRefresh();
    st.textContent = "Глибина: " + (e.deltaY < 0 ? "далі" : "ближче") + " на 2 см";
  }, { capture: true, passive: false });
  let dn = null;
  stage.addEventListener("pointerdown", (e) => {
    if (e.button !== 0 || e.pointerType === "touch") return;
    e.stopImmediatePropagation();
    e.preventDefault();
    try {
      stage.setPointerCapture(e.pointerId);
    } catch {
    }
    dn = { id: e.pointerId, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, mv: 0 };
  }, true);
  stage.addEventListener("pointermove", (e) => {
    if (!dn || e.pointerId !== dn.id) return;
    e.stopImmediatePropagation();
    const dx = e.clientX - dn.x, dy = e.clientY - dn.y;
    dn.x = e.clientX;
    dn.y = e.clientY;
    dn.mv = Math.max(dn.mv, Math.hypot(e.clientX - dn.x0, e.clientY - dn.y0));
    if (dn.mv < 5) return;
    const c = window.__app.cam, k = 42e-4;
    c.yaw -= dx * k;
    c.pitch = Math.max(-1.45, Math.min(1.45, c.pitch - dy * k));
  }, true);
  const upH = (e) => {
    if (!dn || e.pointerId !== dn.id) return;
    e.stopImmediatePropagation();
    const was = dn;
    dn = null;
    if (was.mv < 5) place(e);
  };
  stage.addEventListener("pointerup", upH, true);
  stage.addEventListener("pointercancel", (e) => {
    if (dn && e.pointerId === dn.id) dn = null;
  }, true);
  function place(e) {
    const r = stage.getBoundingClientRect();
    nd.set((e.clientX - r.left) / r.width * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    camera.updateMatrixWorld();
    rc.setFromCamera(nd, camera);
    let hit = null;
    try {
      hit = rc.intersectObject(splat, false)[0];
    } catch (err) {
      st.textContent = "raycast: " + err.message;
    }
    if (!hit) hit = cpuHit(rc.ray);
    if (!hit) {
      st.textContent = "Не влучив у поверхню — спробуй ближче.";
      return;
    }
    const p = hit.point, pt = [+p.x.toFixed(4), +p.y.toFixed(4), +p.z.toFixed(4)];
    let cnt;
    if (isZ(cur)) {
      const P = S[cur];
      if (!P.length) P.push(nPoly());
      const L = P[P.length - 1];
      L.pts.push(pt);
      cj = P.length - 1;
      cnt = L.pts.length;
    } else {
      S[cur].push(pt);
      cnt = S[cur].length;
    }
    save();
    list();
    rebuild();
    prevRefresh();
    st.textContent = `${lab(cur)}: точка ${cnt} · відстань ${hit.distance.toFixed(2)}`;
  }
  let prevOn = false, prevEdit = null, prevMod = null;
  function mkPrism(pts, fr, bk) {
    const pl = planeOf(pts), q = pts.map((p) => {
      const d = new THREE.Vector3(p[0], p[1], p[2]).sub(pl.c);
      return [d.dot(pl.u), d.dot(pl.v)];
    });
    return { pl, q, fr, bk };
  }
  function prisms(k) {
    return S[k].filter((P) => P.pts.length >= 3).map((P) => mkPrism(P.pts, P.front, P.back));
  }
  function in2(q, a, b) {
    let ins = false;
    for (let i = 0, j = q.length - 1; i < q.length; j = i++) {
      if (q[i][1] > b !== q[j][1] > b && a < (q[j][0] - q[i][0]) * (b - q[i][1]) / (q[j][1] - q[i][1]) + q[i][0]) ins = !ins;
    }
    return ins;
  }
  function inKeep(z, w) {
    const d = w.clone().sub(z.pl.c);
    {
      const dn2 = d.dot(z.pl.n);
      if (dn2 > z.fr || dn2 < -z.bk) return false;
    }
    return in2(z.q, d.dot(z.pl.u), d.dot(z.pl.v));
  }
  function prevRemove() {
    if (prevEdit) {
      scene.remove(prevEdit);
      prevEdit = null;
    }
  }
  async function prevApply() {
    if (!prevMod) prevMod = await import("./vendor/spark.module.min.js");
    const { SplatEdit, SplatEditSdf, SplatEditSdfType, SplatEditRgbaBlendMode } = prevMod;
    prevRemove();
    const cz = prisms("cut"), kz = prisms("keep");
    if (!cz.length) return 0;
    const ed = new SplatEdit({ rgbaBlendMode: SplatEditRgbaBlendMode.MULTIPLY, sdfSmooth: 0.01 }), G = 16;
    let nb = 0;
    for (const z of cz) {
      let u0 = 1e9, u1 = -1e9, v0 = 1e9, v1 = -1e9;
      for (const p of z.q) {
        u0 = Math.min(u0, p[0]);
        u1 = Math.max(u1, p[0]);
        v0 = Math.min(v0, p[1]);
        v1 = Math.max(v1, p[1]);
      }
      const du = (u1 - u0) / G, dv = (v1 - v0) / G;
      if (du <= 0 || dv <= 0) continue;
      const qn = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(z.pl.u, z.pl.v, z.pl.n));
      const okc = (a, b) => {
        if (!in2(z.q, a, b)) return false;
        if (kz.length) {
          for (const [ox, oy] of [[0, 0], [-du / 2, -dv / 2], [du / 2, -dv / 2], [-du / 2, dv / 2], [du / 2, dv / 2]]) {
            const w = z.pl.c.clone().addScaledVector(z.pl.u, a + ox).addScaledVector(z.pl.v, b + oy);
            for (const k of kz) if (inKeep(k, w)) return false;
          }
        }
        return true;
      };
      for (let i = 0; i < G; i++) {
        const a = u0 + (i + 0.5) * du;
        let j = 0;
        while (j < G) {
          if (!okc(a, v0 + (j + 0.5) * dv)) {
            j++;
            continue;
          }
          let e = j;
          while (e + 1 < G && okc(a, v0 + (e + 1.5) * dv)) e++;
          const vc = v0 + (j + e + 1) * 0.5 * dv, hv = (e - j + 1) * 0.5 * dv, s = new SplatEditSdf({ type: SplatEditSdfType.BOX, radius: 0, opacity: 0, color: new THREE.Color(1, 1, 1) });
          s.position.copy(z.pl.c).addScaledVector(z.pl.u, a).addScaledVector(z.pl.v, vc);
          s.position.addScaledVector(z.pl.n, (z.fr - z.bk) / 2);
          s.quaternion.copy(qn);
          s.scale.set(du * 0.5 + 1e-3, hv + 1e-3, (z.fr + z.bk) / 2 + 1e-3);
          ed.add(s);
          nb++;
          j = e + 1;
        }
      }
    }
    scene.add(ed);
    prevEdit = ed;
    return cz.length;
  }
  const prevRefresh = () => {
    if (prevOn) prevApply().then((n) => {
      st.textContent = "зріз показано: " + n + " зон";
    }).catch((err) => {
      st.textContent = "зріз: " + err.message;
    });
  };
  box.querySelector("#rzs").onclick = async (e) => {
    prevOn = !prevOn;
    e.target.textContent = "Показати зріз: " + (prevOn ? "увімк." : "вимк.");
    if (!prevOn) {
      prevRemove();
      st.textContent = "Зріз вимкнено.";
      return;
    }
    try {
      const n = await prevApply();
      st.textContent = "зріз показано: " + n + " зон";
    } catch (err) {
      st.textContent = "зріз: " + err.message;
      prevOn = false;
      e.target.textContent = "Показати зріз: вимк.";
    }
  };
  list();
  rebuild();
  save();
}
export {
  initRazm
};
