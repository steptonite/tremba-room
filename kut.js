import { SplatEdit, SplatEditSdf, SplatEditSdfType, SplatEditRgbaBlendMode } from "./vendor/spark.module.min.js";
async function initKut(ctx) {
  const { THREE, scene, qs } = ctx;
  if (qs && qs.get("kut") === "0") return;
  let M;
  try {
    const r = await fetch("./ny/kut_meta.json?v=7");
    if (!r.ok) throw new Error(r.status);
    M = await r.json();
  } catch (e) {
    console.warn("kut: нема ny/kut_meta.json", e);
    return;
  }
  const DEPTH = 0.02, OVER = 1.25, FADE = 0.25, UNDER = 0.12, FALL = 0.85;
  const mats = [], meshes = {}, zones = {};
  const tex = new THREE.TextureLoader();
  for (const side of ["R", "L"]) {
    const S = M[side];
    if (!S) continue;
    const N = new THREE.Vector3(...S.n), U = new THREE.Vector3(...S.u), V = new THREE.Vector3(...S.v);
    const em = S.edge_median, far = side === "R" ? em + OVER : em - OVER;
    zones[side] = { N, U, V, S, em, far };
    const mat = new THREE.MeshBasicMaterial({ color: 16777215, transparent: true, vertexColors: true, side: THREE.DoubleSide, toneMapped: false, depthWrite: true, depthTest: true });
    mat.userData.flat = S.bg_rgb ? S.bg_rgb.map((x) => x / 255) : [0.2, 0.25, 0.26];
    const dm = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1);
    dm.needsUpdate = true;
    const gu = { tMask: { value: dm }, uGobo: { value: new THREE.Vector3(1, 1, 1) }, uK: { value: 0 }, uHas: { value: 0 } };
    mat.userData.gu = gu;
    mat.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, gu);
      sh.fragmentShader = sh.fragmentShader.replace("void main() {", "uniform sampler2D tMask; uniform vec3 uGobo; uniform float uK; uniform float uHas;\nvoid main() {").replace("#include <color_fragment>", "#ifdef USE_MAP\n float gm = texture2D(tMask, vMapUv).r * uK * uHas; diffuseColor.rgb = sRGBTransferEOTF(vec4(min(sRGBTransferOETF(vec4(diffuseColor.rgb, 1.0)).rgb * mix(vColor.rgb, uGobo, gm), vec3(1.0)), 1.0)).rgb;\n#else\n diffuseColor.rgb = sRGBTransferEOTF(vec4(min(sRGBTransferOETF(vec4(diffuseColor.rgb, 1.0)).rgb * vColor.rgb, vec3(1.0)), 1.0)).rgb;\n#endif\n#ifdef USE_COLOR_ALPHA\n diffuseColor.a *= vColor.a;\n#endif");
    };
    mat.customProgramCacheKey = () => "kut_gm2";
    tex.load("./ny/kut_" + side + ".webp?v=" + (side === "R" ? 4 : 4), (t) => {
      t.colorSpace = THREE.SRGBColorSpace;
      t.minFilter = THREE.LinearMipmapLinearFilter;
      t.anisotropy = 4;
      t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
      mat.map = t;
      mat.userData.flat = null;
      mat.needsUpdate = true;
    }, void 0, () => {
      console.log("kut: нема текстури " + side + " — рівний тон");
    });
    if (S.mask) tex.load("./ny/kut_" + side + "_mask.webp?v=2", (t) => {
      t.colorSpace = THREE.NoColorSpace;
      t.minFilter = THREE.LinearFilter;
      t.generateMipmaps = false;
      t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
      gu.tMask.value = t;
      gu.uHas.value = 1;
    }, void 0, () => {
    });
    mats.push(mat);
    zones[side].mat = mat;
  }
  const _tv = new THREE.Vector3();
  const bboxU = (o, U) => {
    let a = Infinity, b = -Infinity;
    o.updateWorldMatrix(true, false);
    const ps = o.geometry && o.geometry.attributes.position;
    if (!ps) return [a, b];
    for (let i = 0; i < ps.count; i++) {
      _tv.fromBufferAttribute(ps, i).applyMatrix4(o.matrixWorld);
      const q = _tv.x * U.x + _tv.y * U.y + _tv.z * U.z;
      a = Math.min(a, q);
      b = Math.max(b, q);
    }
    return [a, b];
  };
  const inAux = (o) => {
    for (let p = o; p; p = p.parent) if (p.name === "vikno_aux") return true;
    return false;
  };
  const find = (re) => {
    let r = null, ra = null;
    scene.traverse((o) => {
      if (o.isMesh && re.test(o.name.replace(/\.\d+$/, ""))) {
        if (!r) r = o;
        if (!ra && inAux(o)) ra = o;
      }
    });
    return ra || r;
  };
  const build = () => {
    for (const side of ["R", "L"]) {
      const Z = zones[side];
      if (!Z || meshes[side]) continue;
      const uk = find(side === "R" ? /^Ukos_pravyi$/ : /^Ukos_livyi$/), fr = side === "R" ? find(/^Rama_prava$/) : null;
      let start = side === "R" ? Z.em - FALL : Z.em + FALL;
      if (uk) {
        uk.updateMatrixWorld(true);
        const [a, b] = bboxU(uk, Z.U);
        start = side === "R" ? b - UNDER : a + UNDER;
      } else if (side === "R" && fr) {
        fr.updateMatrixWorld(true);
        start = bboxU(fr, Z.U)[1] - UNDER;
      }
      Z.start = start;
      Z.hadUkos = !!uk;
      const S = Z.S, Y0 = M.y0, Y1 = M.y1, TV0 = S.tv0 != null ? S.tv0 : Y0, TV1 = S.tv1 != null ? S.tv1 : Y1;
      const sg = side === "R" ? 1 : -1, farF = Z.far - sg * FADE;
      let cols = [];
      for (let k = 0; k < 9; k++) cols.push(start + (farF - start) * k / 8);
      if (sg * (farF - start) <= 0) cols = [start, (start + Z.far) / 2, ...Array(7).fill(Z.far)];
      cols.push(Z.far);
      const rows = [Y0 - 0.5, Y0 - 0.2];
      for (let k = 1; k <= 22; k++) rows.push(Y0 - 0.2 + (Y1 - Y0 + 0.2) * k / 22);
      const pos = [], uvs = [], col = [], idx = [], NC = cols.length, NR = rows.length;
      for (let j = 0; j < NR; j++) for (let i = 0; i < NC; i++) {
        const u = cols[i], v = rows[j], p = new THREE.Vector3().addScaledVector(Z.U, u).addScaledVector(Z.V, v).addScaledVector(Z.N, S.d0 + DEPTH);
        const aU = Math.max(0, Math.min(1, Math.abs(Z.far - u) / FADE)), aV = Math.max(0, Math.min(1, (v - (Y0 - 0.5)) / 0.3));
        pos.push(p.x, p.y, p.z);
        uvs.push((u - S.u0) / (S.u1 - S.u0), (v - TV0) / (TV1 - TV0));
        col.push(1, 1, 1, aU * aV);
      }
      for (let j = 0; j < NR - 1; j++) for (let i = 0; i < NC - 1; i++) {
        const a = j * NC + i, b = a + 1, c = a + NC, d = c + 1;
        idx.push(a, b, c, b, d, c);
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
      g.setAttribute("color", new THREE.Float32BufferAttribute(col, 4));
      g.setIndex(idx);
      Z.col = g.attributes.color;
      Z.pos = g.attributes.position;
      Z.alpha = col.filter((_, q) => q % 4 === 3);
      const m = new THREE.Mesh(g, Z.mat);
      m.name = "Kut_" + side;
      m.renderOrder = -1;
      m.frustumCulled = false;
      scene.add(m);
      meshes[side] = m;
      cut(side, Z);
    }
  };
  const cut = (side, Z, n = 0) => {
    const sp = window.__app && window.__app.splat;
    if (qs && qs.get("kut_cut") === "0") return;
    if (!sp) {
      if (n < 60) setTimeout(() => cut(side, Z, n + 1), 500);
      return;
    }
    const S = Z.S, [ua, ub] = S.cut || (side === "R" ? [Z.em - 0.7, Z.em + 0.95] : [Z.em - 0.5, Z.em + 1.6]), v0 = M.y0 - 0.5, v1 = M.y1 + 0.2;
    const mk = (ub2) => {
      const ed = new SplatEdit({ rgbaBlendMode: SplatEditRgbaBlendMode.MULTIPLY, softEdge: 0.15, sdfSmooth: 0, invert: false }), sd = new SplatEditSdf({ type: SplatEditSdfType.BOX, radius: 0, opacity: 0, color: new THREE.Color(1, 1, 1) });
      sd.position.set(0, 0, 0).addScaledVector(Z.U, (ua + ub2) / 2).addScaledVector(Z.V, (v0 + v1) / 2).addScaledVector(Z.N, S.d0);
      sd.scale.set((ub2 - ua) / 2, (v1 - v0) / 2, 0.25);
      sd.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(Z.U, Z.V, Z.N));
      ed.add(sd);
      return ed;
    };
    Z.cutEdit = mk(ub);
    sp.add(Z.cutEdit);
    let g = 0;
    const goGobo = () => {
      const gm = window.__goboMesh;
      if (gm && gm.add) {
        Z.cutGobo = mk(side === "R" ? Z.em + 0.75 : ub);
        gm.add(Z.cutGobo);
      } else if (++g < 120) setTimeout(goGobo, 500);
    };
    goGobo();
  };
  const hidden = { Plane: false, Pidkladka: false };
  const hide = () => {
    const pl = hidden.pl || find(/^Plane$/);
    if (pl) {
      pl.visible = false;
      hidden.Plane = true;
      hidden.pl = pl;
    }
    const pk = hidden.pk || find(/^Pidkladka\d*$/);
    if (pk) {
      pk.visible = false;
      hidden.Pidkladka = true;
      hidden.pk = pk;
    }
  };
  let tries = 0;
  const wait = () => {
    if (window.__vikno20 && scene.getObjectByName("vikno_aux") && find(/^Ukos_pravyi$/) && find(/^Ukos_livyi$/)) {
      build();
    } else if (++tries === 120) {
      build();
    }
    if (!meshes.R || !meshes.L) {
      if (tries < 160) setTimeout(wait, 250);
    }
  };
  wait();
  let lk = "", hn = 0;
  const tmp = new THREE.Vector3();
  const relight = (force) => {
    const sp = window.__app && window.__app.splat, f = window.__svitloAt, rc = sp && sp.recolor || { r: 0.7, g: 0.7, b: 0.7 };
    const probe = f ? [f(25, 1, 0), f(26, -2, 6), f(25, 4, -3)].map((a) => a.map((x) => x.toFixed(3)).join()).join("|") : rc.r.toFixed(3) + rc.g.toFixed(3) + rc.b.toFixed(3);
    const key = probe + "|" + mats.map((m) => (m.map ? 1 : 0) + "" + (m.userData.gu.tMask.value ? 1 : 0)).join("");
    if (!force && key === lk) return;
    lk = key;
    for (const m of mats) {
      const fl = m.userData.flat;
      if (fl) m.color.setRGB(fl[0], fl[1], fl[2], THREE.SRGBColorSpace);
      else m.color.setRGB(1, 1, 1);
    }
    for (const side of ["R", "L"]) {
      const Z = zones[side];
      if (!Z || !Z.col) continue;
      const c = Z.col, p = Z.pos;
      for (let i = 0; i < c.count; i++) {
        tmp.fromBufferAttribute(p, i);
        const m = f ? f(tmp.x, tmp.y, tmp.z) : [rc.r, rc.g, rc.b];
        c.setXYZW(i, m[0], m[1], m[2], Z.alpha[i]);
      }
      c.needsUpdate = true;
    }
  };
  addEventListener("lightchange", () => relight(true));
  setInterval(() => {
    if (meshes.R || meshes.L) relight(false);
  }, 100);
  const tick = () => {
    try {
      if (meshes.R || meshes.L) {
        if (hn < 400 && hn++ % 5 === 0) hide();
        else {
          if (hidden.pl && hidden.pl.visible) hidden.pl.visible = false;
          if (hidden.pk && hidden.pk.visible) hidden.pk.visible = false;
        }
        const g = window.__gobo;
        for (const m of mats) {
          const gu = m.userData.gu;
          if (g && g.mul) {
            gu.uGobo.value.set(g.mul[0], g.mul[1], g.mul[2]);
            gu.uK.value = 1;
          } else gu.uK.value = 0;
        }
      }
    } catch (_) {
    }
    requestAnimationFrame(tick);
  };
  tick();
  window.__kut = { meshes, zones, mats, hidden };
}
export {
  initKut
};
