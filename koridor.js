async function initKoridor(ctx) {
  const { THREE, scene, splat, SplatEdit, SplatEditSdf, SplatEditSdfType, SplatEditRgbaBlendMode, qs } = ctx;
  const DX = -4.8, Z0 = 11.95, Z1 = 15.75, Y0 = -8.97, Y1 = 3, WPM = 5.884, LEN = +(qs && qs.get("kor_len")) || 2.5 * WPM, SEG = 14, EPS = 0.04;
  const REV = +(qs && qs.get("kor_rev")) || 0.12 * WPM;
  const ZC = (Z0 + Z1) / 2, HW = (Z1 - Z0) / 2, YC = Y1 + 0.3 * WPM;
  const xa = DX + REV, xb = DX - LEN, za = ZC - HW, zb = ZC + HW, ya = Y0, yb = YC, PL = 0.07 * WPM, PT = 0.012 * WPM;
  const lightK = (t) => 0.03 + 0.4 * Math.exp(-3 * t);
  const mats = [];
  const mk = (map, tint) => {
    const m = new THREE.MeshBasicMaterial({ map: map || null, vertexColors: true, side: THREE.DoubleSide, toneMapped: false, fog: false });
    m.userData.tint = tint || [1, 1, 1];
    mats.push(m);
    return m;
  };
  const loadTex = (url, rep) => {
    const t = new THREE.TextureLoader().load(url);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.colorSpace = THREE.SRGBColorSpace;
    t.repeat.set(rep[0], rep[1]);
    t.anisotropy = 4;
    return t;
  };
  const plaster = (() => {
    const c = document.createElement("canvas");
    c.width = c.height = 128;
    const g = c.getContext("2d");
    g.fillStyle = "#cfc6b8";
    g.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 1400; i++) {
      const v = 175 + Math.random() * 55 | 0;
      g.fillStyle = `rgba(${v},${v - 6},${v - 16},.28)`;
      g.fillRect(Math.random() * 128, Math.random() * 128, 1 + Math.random() * 2, 1 + Math.random() * 2);
    }
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.colorSpace = THREE.SRGBColorSpace;
    t.repeat.set(4, 2);
    return t;
  })();
  const mFloor = mk(loadTex("./shell_v3geo/floor.jpg", [LEN / 40, (zb - za) / 40]), [0.95, 1, 1.1]), mWall = mk(plaster, [0.8, 0.8, 0.82]), mCeil = mk(plaster, [0.92, 0.92, 0.9]), mWood = mk(null, [0.42, 0.33, 0.26]), mDark = mk(null, [0.02, 0.016, 0.012]);
  const groupOf = (mat) => ({ mat, pos: [], uv: [], col: [], idx: [] });
  const G = { floor: groupOf(mFloor), wall: groupOf(mWall), ceil: groupOf(mCeil), wood: groupOf(mWood), dark: groupOf(mDark) };
  let korU3 = null;
  const D3 = !(qs && qs.get("kor_d3") === "0");
  const D3T = { floor: [0.2, 0.205, 0.22], wall: [0.058, 0.062, 0.07], ceil: [0.14, 0.145, 0.145], wood: [0.06, 0.042, 0.022], dark: [0.02, 0.016, 0.012] };
  const paint = (() => {
    const c = document.createElement("canvas");
    c.width = c.height = 256;
    const g = c.getContext("2d");
    g.fillStyle = "#c9cacd";
    g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 90; i++) {
      const x = Math.random() * 256, y = Math.random() * 256, r = 20 + Math.random() * 50, v = 175 + Math.random() * 50 | 0, gr = g.createRadialGradient(x, y, 0, x, y, r);
      gr.addColorStop(0, `rgba(${v},${v},${v + 4},.20)`);
      gr.addColorStop(1, "rgba(0,0,0,0)");
      g.fillStyle = gr;
      for (const ox of [-256, 0, 256]) for (const oy of [-256, 0, 256]) {
        g.save();
        g.translate(ox, oy);
        g.fillRect(x - r, y - r, 2 * r, 2 * r);
        g.restore();
      }
    }
    for (let i = 0; i < 5e3; i++) {
      const v = 150 + Math.random() * 90 | 0;
      g.fillStyle = `rgba(${v},${v},${v + 3},.22)`;
      g.fillRect(Math.random() * 256, Math.random() * 256, 1 + Math.random() * 1.6, 1 + Math.random() * 1.6);
    }
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    return t;
  })();
  const d3setup = (KM, SJ2) => {
    mWall.map = paint;
    mCeil.map = paint;
    mWall.needsUpdate = mCeil.needsUpdate = true;
    const lam = new THREE.TextureLoader().load("./ny/floor_lam.jpg");
    lam.wrapS = lam.wrapT = THREE.MirroredRepeatWrapping;
    lam.colorSpace = THREE.SRGBColorSpace;
    lam.anisotropy = 8;
    mFloor.map = lam;
    mFloor.needsUpdate = true;
    const E = SJ2.edits && SJ2.edits[0];
    if (!E) return;
    const q = new THREE.Quaternion(...E.q), R = new THREE.Matrix4().makeRotationFromQuaternion(q), RT = new THREE.Matrix3().setFromMatrix4(R).transpose();
    const U3 = { uC: { value: new THREE.Vector3(...E.c) }, uH: { value: new THREE.Vector3(E.h[0] - 0.12, E.h[1] - 0.12, E.h[2] - 0.12) }, uRT: { value: RT }, uNt: { value: 1 } };
    korU3 = U3;
    for (const m of [mFloor, mWall, mCeil, mWood]) {
      m.polygonOffset = true;
      m.polygonOffsetFactor = m === mWood ? -2 : 1;
      m.polygonOffsetUnits = m === mWood ? -2 : 1;
      m.onBeforeCompile = (sh) => {
        Object.assign(sh.uniforms, U3);
        sh.vertexShader = sh.vertexShader.replace("void main() {", "varying vec3 vWP;\nvoid main() {").replace("#include <begin_vertex>", "#include <begin_vertex>\n vWP = (modelMatrix * vec4(transformed, 1.0)).xyz;");
        sh.fragmentShader = sh.fragmentShader.replace("void main() {", "varying vec3 vWP; uniform vec3 uC, uH; uniform mat3 uRT; uniform float uNt;\nvoid main() {").replace(
          "#include <dithering_fragment>",
          `{ vec3 a = max(uH - abs(uRT * (vWP - uC)), vec3(0.0)); const float W = 0.85; vec3 p = vec3(1.0) - smoothstep(0.0, W, a); float e = p.x * p.y + p.y * p.z + p.x * p.z; float ao = 1.0 - 0.55 * clamp(e, 0.0, 1.0);
            float dm = max((-3.0 - vWP.x) / 5.884, 0.0); float dk = exp(-1.6 * dm) * (1.0 - smoothstep(1.2, 2.0, dm)) * uNt; /* d5 N570: з 2 м повністю чорно, дальнього кінця не видно */ gl_FragColor.rgb *= ao * dk; }
          #include <dithering_fragment>`
        );
      };
      m.customProgramCacheKey = () => "kor_d3";
    }
    const bd = new THREE.Mesh(new THREE.BoxGeometry(E.h[0] * 2, E.h[1] * 2, E.h[2] * 2), new THREE.MeshBasicMaterial({ color: 0, side: THREE.BackSide, toneMapped: false, fog: false }));
    bd.position.set(...E.c);
    bd.quaternion.copy(q);
    bd.renderOrder = -6;
    bd.frustumCulled = false;
    bd.name = "kor_backdrop";
    root.add(bd);
  };
  const X = (t) => xa + (xb - xa) * t;
  const strip = (grp, f, kind, uvs) => {
    const n = grp.pos.length / 3;
    for (let i = 0; i <= SEG; i++) {
      const t = i / SEG;
      for (let j = 0; j <= 1; j++) {
        const p = f(t, j);
        grp.pos.push(p[0], p[1], p[2]);
        grp.uv.push(uvs ? uvs(t, j)[0] : t, uvs ? uvs(t, j)[1] : j);
        let k = lightK(t);
        if (kind === "floor") k += 0.1 * Math.exp(-7 * t) * Math.max(0, 1 - Math.abs(j - 0.5) * 1.7);
        if (kind === "wallhi") k *= 0.8 + 0.2 * j;
        const tn = grp.mat.userData.tint;
        grp.col.push(k * tn[0], k * tn[1], k * tn[2]);
      }
    }
    for (let i = 0; i < SEG; i++) {
      const a = n + i * 2;
      grp.idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  };
  strip(G.floor, (t, j) => [X(t), ya, za + (zb - za) * j], "floor");
  strip(G.ceil, (t, j) => [X(t), yb, za + (zb - za) * j], "ceil");
  strip(G.wall, (t, j) => [X(t), ya + (yb - ya) * j, za], "wallhi", (t, j) => [t * 3, j * 2]);
  strip(G.wall, (t, j) => [X(t), ya + (yb - ya) * j, zb], "wallhi", (t, j) => [t * 3, j * 2]);
  strip(G.wood, (t, j) => [X(t), ya + PL * j, za + PT * (1 - j) * 0 + 0.01], "wall");
  strip(G.wood, (t, j) => [X(t), ya + PL * j, zb - 0.01], "wall");
  {
    const quad = (grp, p, kk) => {
      const n = grp.pos.length / 3;
      for (const q of p) {
        grp.pos.push(...q);
        grp.uv.push(0, 0);
        const k = lightK(1) * (kk || 1), tn = grp.mat.userData.tint;
        grp.col.push(k * tn[0], k * tn[1], k * tn[2]);
      }
      grp.idx.push(n, n + 1, n + 2, n, n + 2, n + 3);
    };
    const dz0 = ZC - (Z1 - Z0) / 2, dz1 = ZC + (Z1 - Z0) / 2, dy1 = Y1;
    quad(G.wall, [[xb, ya, za], [xb, ya, dz0], [xb, yb, dz0], [xb, yb, za]]);
    quad(G.wall, [[xb, ya, dz1], [xb, ya, zb], [xb, yb, zb], [xb, yb, dz1]]);
    quad(G.wall, [[xb, dy1, dz0], [xb, dy1, dz1], [xb, yb, dz1], [xb, yb, dz0]]);
    quad(G.dark, [[xb - 0.01, ya, dz0], [xb - 0.01, ya, dz1], [xb - 0.01, dy1, dz1], [xb - 0.01, dy1, dz0]]);
    const xd = xb - WPM;
    quad(G.dark, [[xb, ya, dz0], [xd, ya, dz0], [xd, dy1, dz0], [xb, dy1, dz0]]);
    quad(G.dark, [[xb, ya, dz1], [xd, ya, dz1], [xd, dy1, dz1], [xb, dy1, dz1]]);
    quad(G.dark, [[xb, dy1, dz0], [xd, dy1, dz0], [xd, dy1, dz1], [xb, dy1, dz1]]);
    quad(G.dark, [[xd, ya, dz0], [xd, ya, dz1], [xd, dy1, dz1], [xd, dy1, dz0]]);
    const fz = 0.03 * WPM;
    quad(G.wood, [[xb + 0.02, ya, dz0 - fz], [xb + 0.02, ya, dz0], [xb + 0.02, dy1 + fz, dz0], [xb + 0.02, dy1 + fz, dz0 - fz]]);
    quad(G.wood, [[xb + 0.02, ya, dz1], [xb + 0.02, ya, dz1 + fz], [xb + 0.02, dy1 + fz, dz1 + fz], [xb + 0.02, dy1 + fz, dz1]]);
    quad(G.wood, [[xb + 0.02, dy1, dz0 - fz], [xb + 0.02, dy1, dz1 + fz], [xb + 0.02, dy1 + fz, dz1 + fz], [xb + 0.02, dy1 + fz, dz0 - fz]]);
  }
  const root = new THREE.Group();
  root.name = "koridor";
  for (const k of Object.keys(G)) {
    const grp = G[k], g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(grp.pos, 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(grp.uv, 2));
    g.setAttribute("color", new THREE.Float32BufferAttribute(grp.col, 3));
    g.setIndex(grp.idx);
    const m = new THREE.Mesh(g, grp.mat);
    m.frustumCulled = false;
    m.renderOrder = -5;
    root.add(m);
  }
  let SJ = null;
  try {
    if (!(qs && qs.get("dveri_scene") === "0")) {
      const rr = await fetch("ny/dveri_scene.json?v=" + Date.now());
      if (rr.ok) {
        SJ = await rr.json();
        if (!SJ || !Array.isArray(SJ.objects) || !SJ.objects.length) SJ = null;
      }
    }
  } catch (e) {
    SJ = null;
  }
  if (SJ) {
    while (root.children.length) root.remove(root.children[0]);
    const KM = { floor: mFloor, wall: mWall, ceil: mCeil, wood: mWood, dark: mDark };
    if (mFloor.map) mFloor.map.repeat.set(1, 1);
    for (const o of SJ.objects) {
      const m = KM[o.mat] || mWood, n = o.pos.length / 3, col = new Float32Array(n * 3), tn = D3 && D3T[o.mat] || SJ.tint && SJ.tint[o.mat] || m.userData.tint || [1, 1, 1];
      if (D3 && o.mat === "floor") {
        const u2 = [];
        for (let i = 0; i < n; i++) u2.push(o.pos[i * 3] / 11.77, o.pos[i * 3 + 2] / 4.5);
        o.uv = u2;
      }
      for (let i = 0; i < n; i++) {
        const t = SJ.version >= 2 ? Math.max(0, Math.min(1, (-3 - o.pos[i * 3]) / 15.9)) : Math.max(0, Math.min(1, (xa - o.pos[i * 3]) / (xa - xb))), k = D3 ? 1 : o.mat === "dark" ? lightK(1) : SJ.version >= 2 ? 0.2 + 0.8 * Math.exp(-2.6 * t) : lightK(t);
        col[i * 3] = k * tn[0];
        col[i * 3 + 1] = k * tn[1];
        col[i * 3 + 2] = k * tn[2];
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.Float32BufferAttribute(o.pos, 3));
      g.setAttribute("uv", new THREE.Float32BufferAttribute(o.uv, 2));
      g.setAttribute("color", new THREE.BufferAttribute(col, 3));
      g.setIndex(o.idx);
      const me = new THREE.Mesh(g, m);
      me.name = o.name;
      me.frustumCulled = false;
      me.renderOrder = -5;
      root.add(me);
    }
    if (D3) {
      try {
        d3setup(KM, SJ);
      } catch (e) {
        console.warn("koridor d3", e);
      }
    }
  }
  scene.add(root);
  const mesh = root;
  let ed = null;
  const zadK = [];
  try {
    ed = new SplatEdit({ rgbaBlendMode: SplatEditRgbaBlendMode.MULTIPLY, softEdge: 0.08, sdfSmooth: 0, invert: false });
    const s = new SplatEditSdf({ type: SplatEditSdfType.BOX, radius: 0, opacity: 0, color: new THREE.Color(1, 1, 1) });
    const cx = (DX + REV + (DX - LEN - WPM - 0.6)) / 2, hx = (LEN + WPM + 0.6 + REV) / 2;
    if (SJ && SJ.edits && SJ.edits.length) {
      SJ.edits.forEach((E, i) => {
        const si = i === 0 ? s : new SplatEditSdf({ type: SplatEditSdfType.BOX, radius: 0, opacity: 0, color: new THREE.Color(1, 1, 1) });
        si.position.set(...E.c);
        si.scale.set(...E.h);
        si.quaternion.set(...E.q);
        if (i) ed.add(si);
      });
      ed.add(s);
      if (qs.get("v20cut") === "1") {
        const sw = new SplatEditSdf({ type: SplatEditSdfType.BOX, radius: 0, opacity: 0, color: new THREE.Color(1, 1, 1) });
        sw.position.set(27.9, 2.3, 5.3);
        sw.scale.set(0.28, 5.7, 0.28);
        ed.add(sw);
      }
      {
        const sx = new SplatEditSdf({ type: SplatEditSdfType.BOX, radius: 0, opacity: 0, color: new THREE.Color(1, 1, 1) });
        sx.position.set(DX - 0.05 - (LEN + 0.45) / 2, (Y0 + Y1) / 2, (Z0 + Z1) / 2);
        sx.scale.set((LEN + 0.45) / 2, (Y1 - Y0) / 2 + 0.6, (Z1 - Z0) / 2 + 0.6);
        if (!(qs && qs.get("kor_box2") === "0")) ed.add(sx);
      }
    } else {
      if (SJ && SJ.edit) {
        s.position.set(...SJ.edit.c);
        s.scale.set(...SJ.edit.h);
      } else {
        s.position.set(cx, (Y0 + yb) / 2 - 0.1, ZC);
        s.scale.set(hx, (yb - Y0) / 2 + 0.2, HW + 0.1);
      }
      ed.add(s);
    }
    if (qs && qs.get("kor_edit") === "0") {
    } else if (qs && qs.get("kor_scene") === "1") scene.add(ed);
    else (splat || scene).add(ed);
    const zad = zadK;
    if (ed && SJ && SJ.edits && SJ.edits.length && !(qs && qs.get("kor_zad") === "0")) {
      const E = SJ.edits[0], yaw = 2 * Math.atan2(E.q[1], E.q[3]), cs = Math.cos(yaw), sn = Math.sin(yaw);
      const wc = E.c[0] * cs - E.c[2] * sn, vc = E.c[0] * sn + E.c[2] * cs, face = wc + E.h[0], FAR = -45;
      const box = (w1, v, hv, y0, y1) => {
        const w = (FAR + w1) / 2, b = new SplatEditSdf({ type: SplatEditSdfType.BOX, radius: 0, opacity: 0, color: new THREE.Color(1, 1, 1) });
        b.position.set(w * cs + v * sn, (y0 + y1) / 2, -w * sn + v * cs);
        b.scale.set((w1 - FAR) / 2, (y1 - y0) / 2, hv);
        b.quaternion.set(...E.q);
        ed.add(b);
        zad.push(b);
      };
      box(face - 0.54, vc, 14, -18, 18);
      box(face, vc, E.h[2], -12, -9);
    }
  } catch (e) {
    console.warn("koridor edit", e);
  }
  let last = "";
  const tick = () => {
    try {
      const v = window.__vechir && +window.__vechir.v || 0, e = v * v * (3 - 2 * v), rc = splat && splat.recolor || { r: 1 - 0.5 * v, g: 1 - 0.5 * v, b: 1 - 0.5 * v }, dk = 0.82 + 0.18 * e, r = rc.r * dk, g = rc.g * dk, b = rc.b * dk, key = r.toFixed(3) + g.toFixed(3) + b.toFixed(3);
      if (korU3) korU3.uNt.value = 1 - 0.5 * e;
      if (key !== last) {
        last = key;
        for (const m of mats) m.color.setRGB(r, g, b);
      }
    } catch (_) {
    }
    requestAnimationFrame(tick);
  };
  tick();
  window.__koridor = { zad: zadK, mesh, edit: ed, corners: [[DX, Y0, Z0], [DX, Y0, Z1], [DX, Y1, Z1], [DX, Y1, Z0]], len: LEN };
}
export {
  initKoridor
};
