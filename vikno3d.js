function build3d({ scene, THREE, qs }) {
  const lin = (c) => Math.pow(c, 2.2);
  const ANG = +(qs.get("vang") || 65) * Math.PI / 180, EX = +(qs.get("v3x") || 1);
  const Z_L = -3.85, Z_R = 4.95, Y_B = -2.4, Y_T = 6.35, X_O = 26.6, X_F0 = 26.3, X_F1 = 26.72, XG = 26.5, XWL = 24.5, XWR = 24.5, XWM = 24.78;
  const ZW0 = Z_L - 0.05, ZW1 = Z_R + 0.05;
  const topY = (x) => 6.95 + (6.35 - 6.95) * Math.min(1, Math.max(0, (x - XWL) / (26.3 - XWL)));
  const ao = (x, y, z) => {
    const dz = Math.min(z - Z_L, Z_R - z), dy = Math.min(y - Y_B, topY(x) - y);
    const d = Math.max(0, Math.min(dz, dy));
    return (1 - 0.36 * Math.exp(-d / 0.3)) * (0.66 + 0.34 * Math.min(1, Math.max(0, (x - 24.5) / 2.2)));
  };
  const shade = (nx, ny, nz) => ny > 0.5 ? 0.98 : ny < -0.5 ? 0.72 : Math.abs(nz) > 0.5 ? 0.86 : 0.82;
  const cv = document.createElement("canvas");
  cv.width = cv.height = 128;
  const cx = cv.getContext("2d"), id = cx.createImageData(128, 128);
  let sd = 7;
  const rn = () => {
    sd = sd * 16807 % 2147483647;
    return sd / 2147483647;
  };
  for (let i = 0; i < 128 * 128; i++) {
    let v = 0.9 + rn() * 0.1;
    if (rn() < 0.012) v -= 0.12 + rn() * 0.1;
    id.data[i * 4] = id.data[i * 4 + 1] = id.data[i * 4 + 2] = Math.max(0, v) * 255;
    id.data[i * 4 + 3] = 255;
  }
  cx.putImageData(id, 0, 0);
  const tex = new THREE.CanvasTexture(cv);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.MeshBasicMaterial({ vertexColors: true, map: tex, side: THREE.DoubleSide, toneMapped: false, fog: false });
  {
    let nk = 0;
    const tk = () => {
      const n = window.__vechir && typeof window.__vechir.v === "number" ? window.__vechir.v : 0, e = n * n * (3 - 2 * n);
      nk += (e - nk) * 0.15;
      mat.color.setScalar(1 - 0.64 * nk);
      requestAnimationFrame(tk);
    };
    requestAnimationFrame(tk);
  }
  const WYAW = +(qs.get("vyaw") || 4.74) * Math.PI / 180, WX = +(qs.get("vwx") || 24.98), WZ = +(qs.get("vwz") || 0.55), WOX = 24.5;
  const root = new THREE.Group();
  root.position.set(WX, 0, WZ);
  root.rotation.y = WYAW;
  scene.add(root);
  if (qs.get("stina") === "1") {
    const [pa, pb, pc] = [25.059272535640748, 0.06338162072004136, -0.02606674101627424], ex = new THREE.Vector3(1, -pb, -pc).normalize(), t = new THREE.Vector3(pb, 0, 1);
    t.addScaledVector(ex, -t.dot(ex));
    const ez = t.normalize(), ey = new THREE.Vector3().crossVectors(ez, ex);
    root.rotation.set(0, 0, 0);
    root.matrixAutoUpdate = false;
    root.matrix.makeBasis(ex, ey, ez);
    root.matrix.setPosition(pa + pb * WZ, 0, WZ);
    root.matrixWorldNeedsUpdate = true;
  }
  const inner = new THREE.Group();
  inner.position.set(-WOX, 0, -WZ);
  root.add(inner);
  root.updateMatrixWorld(true);
  const grp = new THREE.Group();
  inner.add(grp);
  const paint = (g, base, aoOn, mul, W2, GR, FY) => {
    const pos = g.attributes.position, nor = g.attributes.normal, col = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) {
      let x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
      if (W2) {
        const v = new THREE.Vector3(x, y, z).applyMatrix4(W2);
        x = v.x;
        y = v.y;
        z = v.z;
      }
      if (GR) {
        const gv = GR(x, y, z);
        col[i * 3] = lin(Math.min(1, 0.97 * gv));
        col[i * 3 + 1] = lin(Math.min(1, gv));
        col[i * 3 + 2] = lin(Math.min(1, 1 * gv));
        continue;
      }
      let s = shade(nor.getX(i), nor.getY(i), nor.getZ(i)) * (aoOn ? ao(x, y, z) : 0.9) * mul * EX;
      if (FY) s *= 0.88 + 0.2 * Math.min(1, Math.max(0, (y - Y_B) / (Y_T - Y_B)));
      col[i * 3] = lin(Math.min(1, base[0] * s));
      col[i * 3 + 1] = lin(Math.min(1, base[1] * s));
      col[i * 3 + 2] = lin(Math.min(1, base[2] * s));
    }
    g.setAttribute("color", new THREE.BufferAttribute(col, 3));
    return g;
  };
  const mesh = (g, parent = grp) => {
    const m = new THREE.Mesh(g, mat);
    m.renderOrder = 5;
    m.frustumCulled = false;
    parent.add(m);
    return m;
  };
  const box = (x0, x1, y0, y1, z0, z1, base, o = {}) => {
    const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0, Math.max(1, Math.ceil((x1 - x0) / 0.3)), Math.max(1, Math.ceil((y1 - y0) / 0.4)), Math.max(1, Math.ceil((z1 - z0) / 0.4)));
    g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
    return mesh(paint(g, base, o.ao !== false, o.mul || 1, o.W, o.G, o.fy), o.parent || grp);
  };
  const bbox = (x0, x1, y0, y1, z0, z1, base, o = {}) => {
    const b = Math.min(0.022, (x1 - x0) / 3, (y1 - y0) / 3, (z1 - z0) / 3), sh = new THREE.Shape();
    sh.moveTo(-z1 + b, y0 + b);
    sh.lineTo(-z0 - b, y0 + b);
    sh.lineTo(-z0 - b, y1 - b);
    sh.lineTo(-z1 + b, y1 - b);
    sh.closePath();
    const g = new THREE.ExtrudeGeometry(sh, { depth: Math.max(1e-3, x1 - x0 - 2 * b), bevelEnabled: true, bevelSize: b, bevelThickness: b, bevelSegments: 1, steps: 1 });
    g.rotateY(Math.PI / 2);
    g.translate(x0 + b, 0, 0);
    return mesh(paint(g.toNonIndexed(), base, o.ao !== false, o.mul || 1, o.W, o.G, o.fy), o.parent || grp);
  };
  const RV = (k) => (x, y, z) => {
    const t = Math.min(1, Math.max(0, (x - 24.5) / 2.1)), e = Math.exp(-(x - 24.5) / 0.07);
    return Math.min(1, (k * (75 + 53 * Math.pow(t, 0.8)) + 25 * e) / 256);
  };
  const C_L = [0.8, 0.92, 0.93], C_R = [0.84, 0.94, 0.94], C_T = [0.88, 0.97, 0.97], C_BOX = [0.86, 0.95, 0.95], C_SILL = [1, 1, 0.97], C_APR = [0.72, 0.8, 0.79];
  const FC = (qs.get("fc") || "0.90,0.90,0.88").split(",").map(Number).map((v) => v * +(qs.get("fk") || 1));
  box(XWL, X_O, Y_B, 6.95, ZW0, Z_L, C_L, { G: RV(1.25) });
  box(XWR, X_O, Y_B, 6.95, Z_R, ZW1, C_R, { G: RV(1.25) });
  {
    const st = new THREE.PlaneGeometry(1, 1, 10, 8);
    const p = st.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const u = p.getX(i) + 0.5, v = p.getY(i) + 0.5, x = XWL + u * (X_O - XWL);
      p.setXYZ(i, x, topY(x) - 3e-3, Z_L + v * (Z_R - Z_L));
    }
    st.computeVertexNormals();
    const n = st.attributes.normal;
    for (let i = 0; i < n.count; i++) n.setXYZ(i, 0, -1, 0);
    mesh(paint(st, C_T, true, 1, null, RV(0.85)));
  }
  bbox(24.25, X_O, Y_B - 0.12, Y_B, ZW0, ZW1, C_SILL, { mul: 0.95 });
  bbox(24.46, 25.4, 6.93, 6.97, ZW0 - 0.05, ZW1 + 0.05, FC, { ao: false, fy: true });
  const WALLG = (k) => () => k / 256;
  {
    const ld = new THREE.TextureLoader(), strip = (png, za, zb) => {
      ld.load("./" + png, (t) => {
        t.colorSpace = THREE.SRGBColorSpace;
        t.minFilter = THREE.LinearFilter;
        t.generateMipmaps = false;
        const m = new THREE.Mesh(new THREE.PlaneGeometry(zb - za, 7.65 - Y_B), new THREE.MeshBasicMaterial({ map: t, toneMapped: false, side: THREE.DoubleSide, fog: false }));
        m.rotation.y = -Math.PI / 2;
        m.position.set(24.497, (7.65 + Y_B) / 2, (za + zb) / 2);
        m.renderOrder = 6;
        m.frustumCulled = false;
        inner.add(m);
      });
    };
    if (qs.get("stina") !== "1") {
      strip("vikno23_strip_R.png", Z_R + 0.16, Z_R + 0.866);
      strip("vikno23_strip_L.png", Z_L - 0.53, Z_L - 0.18);
    }
  }
  bbox(24.36, 24.4, 6.97, 7.78, Z_L - 0.3, Z_R + 0.3, [1, 1, 1], { ao: false, G: (x, y) => (72 + 85 * Math.pow(Math.min(1, Math.max(0, (y - 6.97) / 0.8)), 1.6)) / 256 });
  bbox(24.36, 24.4, Y_B - 0.05, 6.97, Z_L - 0.18, ZW0, [1, 1, 1], { ao: false, G: WALLG(68) });
  bbox(24.36, 24.4, Y_B - 0.05, 6.97, ZW1, Z_R + 0.16, [1, 1, 1], { ao: false, G: WALLG(66) });
  const FW = 0.353, GZ0 = Z_L + FW, GZ1 = Z_R - FW, GY0 = Y_B + FW, GY1 = Y_T - FW, MZC = GZ0 + 0.64 * (GZ1 - GZ0), MZ0 = MZC - 0.235, MZ1 = MZC + 0.235, FR = FC, fm = 1.05;
  bbox(X_F0, X_F1, Y_B, Y_B + FW, Z_L, Z_R, FR, { mul: fm, ao: false, fy: true });
  bbox(X_F0, X_F1, Y_T - FW, Y_T, Z_L, Z_R, FR, { mul: fm, ao: false, fy: true });
  bbox(X_F0, X_F1, Y_B, Y_T, Z_L, GZ0, FR, { mul: fm, ao: false, fy: true });
  bbox(X_F0, X_F1, Y_B, Y_T, GZ1, Z_R, FR, { mul: fm, ao: false, fy: true });
  bbox(X_F0, X_F1, GY0, GY1, MZ0, MZ1, FR, { mul: fm, ao: false, fy: true });
  const L = 0.07, B_ = 0, DX0 = XG - 0.1, DX1 = XG + 0.1;
  {
    const B = 0.05, X0 = XG - 0.13, X1 = XG - 0.02;
    bbox(X0, X1, GY0, GY0 + B, GZ0, MZ0, FR, { mul: fm, ao: false, fy: true });
    bbox(X0, X1, GY1 - B, GY1, GZ0, MZ0, FR, { mul: fm, ao: false, fy: true });
    bbox(X0, X1, GY0, GY1, GZ0, GZ0 + B, FR, { mul: fm, ao: false, fy: true });
    bbox(X0, X1, GY0, GY1, MZ0 - B, MZ0, FR, { mul: fm, ao: false, fy: true });
  }
  bbox(DX0, DX1, GY0, GY0 + L, MZ1, GZ1, FR, { mul: fm, ao: false, fy: true });
  bbox(DX0, DX1, GY1 - L, GY1, MZ1, GZ1, FR, { mul: fm, ao: false, fy: true });
  bbox(DX0, DX1, GY0, GY1, MZ1, MZ1 + L, FR, { mul: fm, ao: false, fy: true });
  bbox(DX0, DX1, GY0, GY1, GZ1 - L, GZ1, FR, { mul: fm, ao: false, fy: true });
  const G = 0.045, GC = [0.12, 0.13, 0.13], GA = GZ0 + 0.05, GB = MZ0 - 0.05;
  bbox(XG - 0.05, XG + 0.05, GY0 + 0.05, GY0 + 0.05 + G, GA, GB, GC, { ao: false });
  bbox(XG - 0.05, XG + 0.05, GY1 - 0.05 - G, GY1 - 0.05, GA, GB, GC, { ao: false });
  bbox(XG - 0.05, XG + 0.05, GY0 + 0.05, GY1 - 0.05, GA, GA + G, GC, { ao: false });
  bbox(XG - 0.05, XG + 0.05, GY0 + 0.05, GY1 - 0.05, GB - G, GB, GC, { ao: false });
  const LEAF = GZ1 - MZ1 - 0.02, W = 0.41, T = 0.42, ly0 = GY0 + 0.03, ly1 = GY1 - 0.03;
  const lg = new THREE.Group();
  lg.position.set(XG, 0, GZ1);
  lg.rotation.y = ANG;
  inner.add(lg);
  root.updateMatrixWorld(true);
  const WM = lg.matrixWorld;
  const lb = (x0, x1, y0, y1, z0, z1, c, o = {}) => bbox(x0, x1, y0, y1, z0, z1, c, Object.assign({ ao: false, parent: lg, W: WM, mul: fm, fy: true }, o));
  lb(-T / 2, T / 2, ly0, ly0 + W, -LEAF, 0, FR);
  lb(-T / 2, T / 2, ly1 - W, ly1, -LEAF, 0, FR);
  lb(-T / 2, T / 2, ly0, ly1, -LEAF, -LEAF + W, FR);
  lb(-T / 2, T / 2, ly0, ly1, -W, 0, FR);
  lb(-0.03, 0.03, ly0 + W, ly0 + W + G, -LEAF + W, -W, GC);
  lb(-0.03, 0.03, ly1 - W - G, ly1 - W, -LEAF + W, -W, GC);
  lb(-0.03, 0.03, ly0 + W, ly1 - W, -LEAF + W, -LEAF + W + G, GC);
  lb(-0.03, 0.03, ly0 + W, ly1 - W, -W - G, -W, GC);
  lb(-T / 2 - 0.13, -T / 2, 1.05, 1.2, -LEAF + 0.22, -LEAF + 0.3, [0.8, 0.8, 0.76]);
  lb(-T / 2 - 0.13, -T / 2 - 0.04, 1, 1.55, -LEAF + 0.22, -LEAF + 0.3, [0.8, 0.8, 0.76]);
  const GLM = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    depthTest: true,
    side: THREE.DoubleSide,
    toneMapped: false,
    vertexShader: "varying vec3 vW; varying vec3 vN; void main(){ vec4 w = modelMatrix * vec4(position,1.0); vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }",
    fragmentShader: "varying vec3 vW; varying vec3 vN; void main(){ vec3 V = normalize(cameraPosition - vW); float f = pow(1.0 - abs(dot(normalize(vN), V)), 3.0); vec3 c = mix(vec3(0.62,0.80,0.88), vec3(0.85,0.93,0.97), f); gl_FragColor = vec4(c, 0.035 + 0.30 * f); }"
  });
  {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(GB - GA, GY1 - GY0), GLM);
    m.rotation.y = Math.PI / 2;
    m.position.set(XG, (GY0 + GY1) / 2, (GA + GB) / 2);
    m.renderOrder = 300;
    m.frustumCulled = false;
    inner.add(m);
  }
  {
    const g = new THREE.PlaneGeometry(LEAF - 2 * W, ly1 - ly0 - 2 * W);
    g.rotateY(Math.PI / 2);
    const m = new THREE.Mesh(g, GLM);
    m.position.set(0, (ly0 + ly1) / 2, -LEAF / 2);
    m.renderOrder = 300;
    m.frustumCulled = false;
    lg.add(m);
  }
  window.__vikno3d = { group: grp, leaf: lg, root, frame: { Z_L, Z_R, Y_B, Y_T, XG } };
}
export {
  build3d
};
