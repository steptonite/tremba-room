const XW = 27, Z0 = -6.5, Z1 = 7, Y0 = -3.6, Y1 = 7.6, PAD = 0.03;
const PC = [25.5, 0, 0.765];
const ZC = (Z0 + Z1) / 2, YC = (Y0 + Y1) / 2;
const X_NEAR = 31, X_MID = 55, X_FAR = 115, X_SKY = 340, X_TRAM = 90, X_FIRE = 40;
const rng = (s) => () => {
  s |= 0;
  s = s + 1831565813 | 0;
  let t = Math.imul(s ^ s >>> 15, 1 | s);
  t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
  return ((t ^ t >>> 14) >>> 0) / 4294967296;
};
async function initVikno(ctx) {
  try {
    await run(ctx);
  } catch (e) {
    console.warn("vikno", e);
  }
}
async function run({ scene, THREE, camera, renderer, qs, OBS }) {
  const VQ = qs.get("vikno");
  if (VQ !== "1" && VQ !== "hole" && !(VQ === null)) return;
  const PANE = VQ !== "hole";
  let V3D = false;
  {
    const rn = qs.get("splat") || qs.get("room") || (performance.getEntriesByType("resource").map((e) => e.name).filter((n) => /room[^\/]*\.(splat|ply|spz|ksplat)/.test(n)).pop() || "room_at1ecv_default");
    V3D = (/ecv([2-9]|\d\d)/.test(rn) || qs.get("v3d") === "1") && qs.get("v3d") !== "0";
    if (!/room_at1e[a-z0-9]*v/.test(rn)) return;
  }
  const CS = [[5, -6.5, -6], [5, 1, 7], [17, -6.5, -6], [17, 1, 7], [11, -3, 0.5]];
  const ext = (X, mul = 1) => {
    let a = 1e9, b = -1e9, c = 1e9, d = -1e9;
    for (const [cx, cy, cz2] of CS) for (const [pz, py] of [[Z0 - PAD, Y0 - PAD], [Z1 + PAD, Y0 - PAD], [Z0 - PAD, Y1 + PAD], [Z1 + PAD, Y1 + PAD]]) {
      const k = (X - cx) / (XW - cx);
      const z = cz2 + (pz - cz2) * k, y = cy + (py - cy) * k;
      a = Math.min(a, z);
      b = Math.max(b, z);
      c = Math.min(c, y);
      d = Math.max(d, y);
    }
    return { z0: a, z1: b, y0: c, y1: d };
  };
  const MASK = new THREE.Vector4(Z0 - PAD, Z1 + PAD, Y0 - PAD, Y1 + PAD);
  const XF = +(qs.get("vxf") || 24.8), EXP = +(qs.get("vexp") || 0);
  const PXP = [[[398, 131], [845, 134], [848, 556], [400, 560]], [[398, 131], [845, 134], [848, 556], [400, 560]]];
  const fyp = 360 / Math.tan(Math.PI / 6), tf = XF - 14;
  const toQ = (poly) => {
    const cx = poly.reduce((a, p) => a + p[0], 0) / 4, cy = poly.reduce((a, p) => a + p[1], 0) / 4;
    let q = poly.map(([px, py]) => {
      const dx = px - cx, dy = py - cy, l = Math.hypot(dx, dy) || 1;
      px += dx / l * EXP;
      py += dy / l * EXP;
      return new THREE.Vector2(0.8 + (px - 640) * tf / fyp, 1.6 + (360 - py) * tf / fyp);
    });
    let ar = 0;
    for (let i = 0; i < 4; i++) {
      const a = q[i], b = q[(i + 1) % 4];
      ar += a.x * b.y - b.x * a.y;
    }
    if (ar < 0) q = q.reverse();
    const bys = q.slice().sort((a, b) => b.y - a.y), tp = bys.slice(0, 2).sort((a, b) => a.x - b.x), bt = bys.slice(2).sort((a, b) => a.x - b.x);
    return [tp[0], bt[0], bt[1], tp[1]];
  };
  const XN = +(qs.get("vn") || 24.8), XG = +(qs.get("vg") || 26.6);
  const rc = (zl, zr, yb, yt) => [new THREE.Vector2(zl, yt), new THREE.Vector2(zl, yb), new THREE.Vector2(zr, yb), new THREE.Vector2(zr, yt)];
  const QA = rc(+(qs.get("nzl") || -3.92), +(qs.get("nzr") || 4.95), +(qs.get("nyb") || -2.45), +(qs.get("nyt") || (V3D ? 6.95 : 6.7)));
  const QB = rc(+(qs.get("gzl") || -3.85), +(qs.get("gzr") || 4.95), +(qs.get("gyb") || -2.4), +(qs.get("gyt") || (V3D ? 6.35 : 6.1)));
  const SHA = +(qs.get("vsa") || 60) * Math.PI / 180, SHW = +(qs.get("vsw") || 2.7), SHP = +(qs.get("vsp") || 0.45), ZR = 0.8 + (839 - 640) * tf / fyp, YB = 1.6 + (360 - 556) * tf / fyp, YT = 1.6 + (360 - 140) * tf / fyp;
  const occ = { uShH: { value: new THREE.Vector3(XF, YB, ZR) }, uShW: { value: new THREE.Vector3(-Math.sin(SHA), 0, -Math.cos(SHA)).multiplyScalar(SHW) }, uShY: { value: new THREE.Vector3(YB, YT, SHP) }, uSh: { value: qs.get("vsh") === "1" ? 1 : 0 }, tH: { value: null }, uO: { value: new THREE.Vector2() }, uC: { value: 0.1 }, uN: { value: new THREE.Vector2(2, 2) }, uOccOn: { value: 0 } };
  const syncOcc = () => {
    const o = window.__nyOcc && window.__nyOcc.U;
    if (!o || !o.tH.value || qs.get("vocc") === "0") {
      occ.uOccOn.value = 0;
      return;
    }
    occ.tH.value = o.tH.value;
    occ.uO.value.copy(o.uO.value);
    occ.uC.value = o.uC.value;
    occ.uN.value.copy(o.uN.value);
    occ.uOccOn.value = 1;
  };
  const U = Object.assign({ uQA: { value: QA }, uQB: { value: QB }, uXF: { value: XN }, uXG: { value: XG }, uTD: { value: +(qs.get("vtd") || 0) }, uDbg: { value: qs.get("vq") === "1" ? 1 : 0 }, uPane: { value: PANE ? 1 : 0 } }, occ, { uT: { value: 0 }, uNight: { value: (typeof window.__vechir === "number" ? window.__vechir : window.__vechir && +window.__vechir.v) || 0 }, uRect: { value: MASK }, uXW: { value: XW }, uBoom: { value: 0 }, uPx0: { value: 1 }, uBoomCol: { value: new THREE.Color(1, 0.6, 0.3) }, uLit: { value: 0 } });
  const PORTAL_FS = `uniform vec4 uRect; uniform float uXW; varying vec3 vW;
    float gMA = 1.0;
    uniform vec2 uQA[4]; uniform vec2 uQB[4]; uniform float uXF; uniform float uXG; uniform float uDbg; uniform float uPane;
    uniform float uTD; uniform vec3 uShH; uniform vec3 uShW; uniform vec3 uShY; uniform float uSh; uniform sampler2D tH; uniform vec2 uO; uniform float uC; uniform vec2 uN; uniform float uOccOn;
    float qEdge(vec2 p, vec2 a, vec2 b){ vec2 e = b - a; return (e.x * (p.y - a.y) - e.y * (p.x - a.x)) / length(e); }
    float qD(vec2 p, vec2 q[4]){ return min(min(qEdge(p, q[0], q[1]), qEdge(p, q[1], q[2])), min(qEdge(p, q[2], q[3]), qEdge(p, q[3], q[0]))); }
    bool outsidePane(){ vec3 d = vW - cameraPosition; if (d.x <= 0.0001) return true; float t = (uXF - cameraPosition.x) / d.x; if (t < 0.0) return true; vec3 h = cameraPosition + d * t;
      vec3 hg = cameraPosition + d * ((uXG - cameraPosition.x) / d.x);
      float m = min(min(qEdge(h.zy, uQA[0], uQA[1]), qEdge(h.zy, uQA[1], uQA[2])), min(qEdge(h.zy, uQA[2], uQA[3]), qEdge(h.zy, uQA[3], uQA[0])));
      m = min(m, min(min(qEdge(hg.zy, uQB[0], uQB[1]), qEdge(hg.zy, uQB[1], uQB[2])), min(qEdge(hg.zy, uQB[2], uQB[3]), qEdge(hg.zy, uQB[3], uQB[0]))));
      float fw = max(fwidth(m) * 1.1, 1e-4); gMA = smoothstep(-fw, fw, m);
      if (uSh > 0.5){ vec3 wd = uShW; float w = length(wd); vec3 wu = wd / w; vec3 nn = normalize(cross(wu, vec3(0.0, 1.0, 0.0))); float dn = dot(nn, d);
        if (abs(dn) > 1e-5){ float ts = dot(nn, uShH - cameraPosition) / dn; if (ts > 0.0 && ts < t){ vec3 q = cameraPosition + d * ts; float s = dot(q - uShH, wu) / w; float yy = q.y;
          if (s > 0.0 && s < 1.0 && yy > uShY.x && yy < uShY.y){ float ps = uShY.z / w; bool glass = s > ps && s < 1.0 - ps && yy > uShY.x + uShY.z && yy < uShY.y - uShY.z; if (glass) gMA = 1.0; else return true; } } } }
      if (gMA < 0.004) return true;
      if (uOccOn > 0.5){ float vis = 1.0; for (int k = 1; k <= 20; k++){ vec3 p = mix(cameraPosition, h, float(k) / 21.0 * 0.9); if (p.x > uXF - 0.9 || p.y > -0.5) continue; vec2 g = floor((p.xz - uO) / uC);
          if (g.x < 0.0 || g.y < 0.0 || g.x >= uN.x || g.y >= uN.y) continue; float hh = texelFetch(tH, ivec2(g), 0).r; vis *= 1.0 - smoothstep(0.12, 0.40, hh - p.y); } gMA *= vis; if (gMA < 0.004) return true; }
      return false; }
    bool outside(){ if (uPane > 0.5) return outsidePane(); vec3 d = vW - cameraPosition; if (d.x <= 0.0001) return true; float t = (uXW - cameraPosition.x) / d.x; if (t < 0.0) return true; vec3 h = cameraPosition + d * t;
      return h.z < uRect.x || h.z > uRect.y || h.y < uRect.z || h.y > uRect.w; }`;
  const VS = `varying vec3 vW; varying vec2 vUv; void main(){ vUv = uv; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
  const mk = (fs, extra = {}) => new THREE.ShaderMaterial({ uniforms: Object.assign({}, U, extra), vertexShader: VS, fragmentShader: fs, transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide, toneMapped: false, fog: false });
  const WG = new THREE.Group();
  {
    const yw = +(qs.get("vyaw") || 4.74) * Math.PI / 180, wx = +(qs.get("vwx") || 24.98), wz = +(qs.get("vwz") || 0.55);
    const rt = new THREE.Group();
    rt.position.set(wx, 0, wz);
    rt.rotation.y = yw;
    scene.add(rt);
    WG.position.set(-24.5, 0, -wz);
    rt.add(WG);
  }
  const quad = (X, e, ro, mat) => {
    const g = new THREE.PlaneGeometry(1, 1);
    const m = new THREE.Mesh(g, mat);
    const w = e.z1 - e.z0, h = e.y1 - e.y0;
    m.scale.set(w, h, 1);
    m.rotation.y = -Math.PI / 2;
    m.position.set(X, (e.y0 + e.y1) / 2, (e.z0 + e.z1) / 2);
    m.renderOrder = ro;
    m.frustumCulled = false;
    (V3D ? WG : scene).add(m);
    return m;
  };
  const cz = ZC;
  let draws = 0;
  const PX = { value: Math.max(0.6, (renderer.domElement.height || 720) / 720) };
  const skyFS = PORTAL_FS + `uniform float uNight, uT, uBoom; uniform vec3 uBoomCol;
    float h21(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    void main(){ if (outside()) discard; vec3 d = normalize(vW - cameraPosition); float h = clamp(d.y, -0.3, 1.0);
      vec3 hor = vec3(0.13, 0.12, 0.22), mid = vec3(0.03, 0.06, 0.17), top = vec3(0.01, 0.02, 0.07);
      vec3 c = mix(hor, mid, smoothstep(-0.05, 0.28, h)); c = mix(c, top, smoothstep(0.25, 1.0, h));
      c *= mix(1.0, 0.45, uNight);
      vec2 g = floor(vec2(atan(d.z, d.x) * 380.0, d.y * 380.0)); float s = step(0.9965, h21(g)); c += s * (0.35 + 0.5 * uNight) * smoothstep(0.12, 0.45, h) * (0.6 + 0.4 * sin(uT * 2.0 + h21(g + 3.0) * 30.0));
      vec3 cd = mix(vec3(0.90, 0.92, 0.94), vec3(0.68, 0.75, 0.86), smoothstep(-0.05, 0.9, h)); /* snih13: день - біло-сіре зимове небо без зірок */
      c = mix(cd, c, smoothstep(0.0, 1.0, uNight));
      c += uBoomCol * uBoom * 0.10 * smoothstep(0.0, 0.6, h);
      gl_FragColor = vec4(c, 1.0); }`;
  {
    const m = new THREE.Mesh(new THREE.SphereGeometry(Math.min(600, (camera.far || 1e3) * 0.8), 32, 20), mk(skyFS));
    m.position.set(XW, YC, ZC);
    m.renderOrder = -30;
    m.frustumCulled = false;
    scene.add(m);
    draws++;
  }
  const PH = { R: 60, cy: 0, az: 157.5, el0: -45, el1: 70 };
  const FON5 = qs.get("fon5") === "1" || qs.get("vikno20") === "0";
  const ptex = FON5 ? new THREE.TextureLoader().load("./ny/vikno5_fon.webp") : new THREE.Texture();
  ptex.colorSpace = THREE.NoColorSpace;
  ptex.anisotropy = 4;
  ptex.generateMipmaps = true;
  ptex.minFilter = THREE.LinearMipmapLinearFilter;
  const phiLen = PH.az * Math.PI / 180, th0 = (90 - PH.el1) * Math.PI / 180, thLen = (PH.el1 - PH.el0) * Math.PI / 180;
  const photoFS = PORTAL_FS + `uniform sampler2D map; uniform float uNight, uBoom; uniform vec3 uBoomCol; varying vec2 vUv;
    void main(){ if (outside()) discard; vec2 uv = vec2(1.0 - vUv.x, vUv.y); vec4 t = texture2D(map, uv, 2.5);
      float e = smoothstep(0.0, 0.05, uv.x) * smoothstep(1.0, 0.95, uv.x) * smoothstep(0.0, 0.015, uv.y);
      float lu = smoothstep(.12, .85, dot(t.rgb, vec3(.3, .55, .15))); vec3 col = vec3(lu) * 0.15 * vec3(0.55, 0.78, 1.25); col += vec3(0.010, 0.026, 0.085) * (1.0 - uv.y * .6); col = mix(col, col * vec3(0.40, 0.52, 0.85), uNight) * mix(1.0, 0.50, uNight);
      vec3 cdy = mix(t.rgb * vec3(0.96, 1.0, 1.06), vec3(0.86, 0.89, 0.93), 0.22); col = mix(cdy, col, smoothstep(0.0, 1.0, uNight)); /* snih13: день - справжнє фото з зимовою прохолодою */
      col += uBoomCol * uBoom * 0.06 * t.a; gl_FragColor = vec4(col, t.a * e); }`;
  if (FON5) {
    const g = new THREE.SphereGeometry(PH.R, 96, 48, Math.PI - phiLen / 2, phiLen, th0, thLen);
    const m = new THREE.Mesh(g, mk(photoFS, { map: { value: ptex } }));
    m.position.set(PC[0], PH.cy, PC[2]);
    m.renderOrder = -26;
    m.frustumCulled = false;
    scene.add(m);
    draws++;
  }
  const lm = { uniforms: null };
  let lg3 = null;
  {
    const rb = rng(404), BP2 = [], BA = [];
    const FY = 623.5, put = (X, px, py, spx, col, ph, tw) => {
      const t = X - 14;
      BP2.push(X, 1.6 - t * (py - 360) / FY, 0.8 + t * (px - 640) / FY);
      BA.push(spx / FY * t, ph, col, tw);
    };
    for (let i = 0; i < 34; i++) {
      const X = 36 + rb() * 60, px = 410 + rb() * 450, py = 360 + Math.pow(rb(), 0.85) * 200, big = rb() < 0.22;
      const spx = big ? 22 + rb() * 22 : 8 + rb() * 12;
      const col = rb() < 0.88 ? rb() < 0.62 ? 0 : 1 : rb() < 0.5 ? 3 : 5;
      put(X, px, py, spx, col, rb() * 6.28, rb());
    }
    if (qs.get("tree") === "1") for (let i = 0; i < 40; i++) {
      const k = rb(), X = 56 + rb() * 6, a = rb() * 6.283, r = Math.sqrt(rb());
      const px = 480 + Math.cos(a) * r * (30 + 55 * k), py = 505 - k * 150 + Math.sin(a) * r * 14;
      const c = rb();
      const col = c < 0.3 ? 4 : c < 0.52 ? 2 : c < 0.78 ? 0 : 5;
      put(X, px, py, 7 + rb() * 11, col, rb() * 6.28, rb());
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(BP2), 3));
    g.setAttribute("a", new THREE.BufferAttribute(new Float32Array(BA), 4));
    const m = new THREE.ShaderMaterial({
      uniforms: Object.assign({ uPx: PX }, U),
      transparent: true,
      depthTest: false,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
      vertexShader: `attribute vec4 a; uniform float uT, uPx, uNight, uLit; varying vec3 vW; varying vec3 vC; varying float vB; void main(){
        vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vec4 mv = viewMatrix * w; gl_Position = projectionMatrix * mv;
        float tw = 0.86 + 0.14 * sin(uT * (0.5 + a.w * 0.9) + a.y);
        vB = tw * (0.5 + 0.2 * uNight);
        vC = a.z < 0.5 ? vec3(1.0, .58, .22) : a.z < 1.5 ? vec3(1.0, .80, .48) : a.z < 2.5 ? vec3(.9, .30, .22) : a.z < 3.5 ? vec3(.50, .72, 1.0) : a.z < 4.5 ? vec3(.35, .8, .40) : vec3(1.0, .88, .45);
        gl_PointSize = clamp(a.x * uPx / max(-mv.z, 1.0) * 623.0, 6.0, 120.0); }`,
      fragmentShader: PORTAL_FS + `varying vec3 vC; varying float vB; void main(){ if (outside()) discard; float r = length(gl_PointCoord - .5) * 2.0; if (r > 1.0) discard;
        float disc = 1.0 - smoothstep(0.55, 1.0, r); float rim = smoothstep(0.4, 0.8, r) * 0.18; float a = disc * (0.45 + rim);
        gl_FragColor = vec4(vC * a * vB, 1.0); }`
    });
    const pts = new THREE.Points(g, m);
    pts.visible = qs.get("bokeh") === "1";
    pts.renderOrder = -25;
    pts.frustumCulled = false;
    scene.add(pts);
    draws++;
  }
  const order = [], aOn = new Float32Array(0), target = new Float32Array(0), lg = { attributes: { aOn: { needsUpdate: false } } };
  let lit = 0;
  const lightWindow = (n = 1) => {
    lit += n;
  };
  const NS = 1700, pos = new Float32Array(NS * 3), att = new Float32Array(NS * 4);
  const RS = rng(99);
  for (let i = 0; i < NS; i++) {
    const near = i >= NS - 45, lay = Math.pow(RS(), 1.4), X = near ? 28.2 + RS() * 4 : 29 + lay * 60;
    const e = ext(X);
    pos[i * 3] = X;
    pos[i * 3 + 1] = e.y0 + RS() * (e.y1 - e.y0);
    pos[i * 3 + 2] = e.z0 + RS() * (e.z1 - e.z0);
    att[i * 4] = RS();
    att[i * 4 + 1] = near ? 0.85 + RS() * 0.15 : 0.3 + Math.pow(RS(), 1.6) * 0.7;
    att[i * 4 + 2] = e.y1 - e.y0;
    att[i * 4 + 3] = e.y0;
  }
  const sg = new THREE.BufferGeometry();
  sg.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  sg.setAttribute("a", new THREE.BufferAttribute(att, 4));
  const smat = new THREE.ShaderMaterial({
    uniforms: Object.assign({ uPx: PX }, U),
    transparent: true,
    depthTest: false,
    depthWrite: false,
    toneMapped: false,
    vertexShader: `attribute vec4 a; uniform float uT, uPx; varying vec3 vW; varying float vA; varying float vS; void main(){ vec3 p = position; float sp = 0.7 + a.y * 1.6; sp *= 1.0 + (p.x - 26.0) * .02;
        p.y = a.w + mod(position.y - a.w - uT * sp, a.z); p.z = position.z + sin(uT * .5 + a.x * 30.0) * 1.5 + 0.35 * uT * (0.4 + a.y * .3); p.z = position.z + mod(p.z - position.z, 6.0) * 0.0 + sin(uT * .5 + a.x * 30.0) * 1.5 + 0.6 * sin(uT * .13 + a.x * 9.0) * 3.0;
        vec4 w = modelMatrix * vec4(p, 1.0); vW = w.xyz; vec4 mv = viewMatrix * w; gl_Position = projectionMatrix * mv; float d = max(-mv.z, 1.0); gl_PointSize = clamp((0.03 + pow(a.y, 3.0) * .34) * uPx / d * 700.0, 1.3, 40.0); vS = gl_PointSize; vA = (0.3 + 0.55 * a.y) * (0.9 - 0.55 * smoothstep(4.0, 22.0, gl_PointSize)); }`,
    fragmentShader: PORTAL_FS + `uniform float uNight; varying float vA; varying float vS; void main(){ if (outside()) discard; vec2 q = gl_PointCoord - .5; float r = length(q) * 2.0; float a = (1.0 - smoothstep(mix(.4, .0, smoothstep(3.0, 14.0, vS)), 1.0, r)) * vA; vec3 c = vec3(.93, .96, 1.0) * mix(1.0, .62, uNight); gl_FragColor = vec4(c, a); }`
  });
  const snow = new THREE.Points(sg, smat);
  snow.renderOrder = -24;
  snow.frustumCulled = false;
  scene.add(snow);
  draws++;
  const fc = document.createElement("canvas");
  fc.width = 512;
  fc.height = 512;
  const f = fc.getContext("2d");
  const RF = rng(5);
  const frost = (cx, cy, dx, dy) => {
    for (let k = 0; k < 40; k++) {
      let x = cx, y = cy, a = Math.atan2(dy, dx) + (RF() - 0.5) * 1.6, l = 24 + RF() * 60;
      f.strokeStyle = `rgba(215,232,255,${0.02 + RF() * 0.04})`;
      f.lineWidth = 0.6 + RF() * 1.2;
      f.beginPath();
      f.moveTo(x, y);
      for (let s = 0; s < 6; s++) {
        a += (RF() - 0.5) * 0.9;
        x += Math.cos(a) * l / 6;
        y += Math.sin(a) * l / 6;
        f.lineTo(x, y);
      }
      f.stroke();
    }
    const rg = f.createRadialGradient(cx, cy, 0, cx, cy, 110);
    rg.addColorStop(0, "rgba(220,235,255,.05)");
    rg.addColorStop(1, "rgba(220,235,255,0)");
    f.fillStyle = rg;
    f.fillRect(0, 0, 512, 512);
  };
  frost(0, 512, 1, -1);
  frost(512, 512, -1, -1);
  frost(0, 0, 1, 1);
  frost(512, 0, -1, 1);
  const sh = f.createLinearGradient(0, 120, 512, 330);
  sh.addColorStop(0.4, "rgba(255,255,255,0)");
  sh.addColorStop(0.5, "rgba(255,240,220,.06)");
  sh.addColorStop(0.58, "rgba(255,255,255,0)");
  f.fillStyle = sh;
  f.fillRect(0, 0, 512, 512);
  const wr = f.createLinearGradient(0, 330, 0, 512);
  wr.addColorStop(0, "rgba(255,190,120,0)");
  wr.addColorStop(1, "rgba(255,190,120,.08)");
  f.fillStyle = wr;
  f.fillRect(0, 330, 512, 182);
  const ftex = new THREE.CanvasTexture(fc);
  ftex.colorSpace = THREE.SRGBColorSpace;
  const gmat = mk(PORTAL_FS + `uniform sampler2D map; varying vec2 vUv; void main(){ if (outside()) discard; vec4 c = texture2D(map, vUv); gl_FragColor = c; }`, { map: { value: ftex } });
  const NB = 4, NP = 520, np = NB * NP;
  const fp = new Float32Array(np * 3), fv = new Float32Array(np * 3), fb = new Float32Array(np * 4);
  const fgeo = new THREE.BufferGeometry();
  fgeo.setAttribute("position", new THREE.BufferAttribute(fp, 3));
  fgeo.setAttribute("vel", new THREE.BufferAttribute(fv, 3));
  fgeo.setAttribute("b", new THREE.BufferAttribute(fb, 4));
  const fmat = new THREE.ShaderMaterial({
    uniforms: Object.assign({ uPx: PX }, U),
    transparent: true,
    depthTest: false,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
    vertexShader: `attribute vec3 vel; attribute vec4 b; uniform float uT, uPx; varying vec3 vW; varying vec4 vC; void main(){ float t = uT - b.x; vec3 p = position; float live = step(0.0, t) * step(t, 4.4);
      p += vel * (1.0 - exp(-t * 1.35)); p.y -= 1.6 * t * t * 0.5; vec4 w = modelMatrix * vec4(p, 1.0); vW = w.xyz; vec4 mv = viewMatrix * w; gl_Position = projectionMatrix * mv;
      float fl = 1.0 + 0.8 * exp(-t * 5.0); float tr = 1.0 - 0.3 * b.w; gl_PointSize = live * clamp(1.5 * uPx / max(-mv.z, 1.0) * 700.0 * fl * tr, 2.5, 11.0);
      float fade = (1.0 - smoothstep(0.9, 4.2, t)) * (0.85 + 0.15 * sin(t * 40.0 + b.y)) * tr * tr; vec3 pc = b.z < 0.5 ? vec3(1.0, .72, .25) : b.z < 1.5 ? vec3(1.0, .28, .42) : vec3(.35, .72, 1.0);
      vC = vec4(mix(pc, vec3(1.0), 0.65 * exp(-t * 3.0)) * (0.7 + 0.8 * exp(-t * 3.5)), fade * live); }`,
    fragmentShader: PORTAL_FS + `varying vec4 vC; void main(){ if (outside()) discard; float r = length(gl_PointCoord - .5) * 2.0; float a = pow(1.0 - smoothstep(0.0, 1.0, r), 1.6); gl_FragColor = vec4(vC.rgb, min(1.0, a * 1.4) * vC.a); }`
  });
  const fire = new THREE.Points(fgeo, fmat);
  fire.renderOrder = -24.5;
  fire.frustumCulled = false;
  scene.add(fire);
  draws++;
  let fireUntil = 0, lastFire = -1e9, boomT = [];
  const fireworks = (nowS) => {
    const t0 = U.uT.value;
    const hue0 = Math.random() * 6.28;
    for (let b = 0; b < NB; b++) {
      const cxz = cz + 3.5 + (b - 1.5) * 3.2 + (Math.random() - 0.5) * 2, cyy = 6 + Math.random() * 6, st = t0 + 0.3 + b * 1.35 + Math.random() * 0.5, hue = hue0 + b * 1.7;
      const sp = 5 + Math.random() * 3;
      const c1 = Math.floor(Math.random() * 3), c2 = (c1 + 1 + Math.floor(Math.random() * 2)) % 3;
      for (let g = 0; g < Math.floor(NP / 3); g++) {
        const u = Math.random() * 2 - 1, ph = Math.random() * 6.283, rr = Math.sqrt(1 - u * u), inner = Math.random() < 0.35, v = sp * (inner ? 0.55 : 0.82 + Math.random() * 0.18), pal = inner ? c2 : c1, pr = Math.random() * 6;
        for (let j = 0; j < 3; j++) {
          const k = b * NP + g * 3 + j;
          fp[k * 3] = X_FIRE;
          fp[k * 3 + 1] = cyy;
          fp[k * 3 + 2] = cxz;
          fv[k * 3] = u * v * 0.55;
          fv[k * 3 + 1] = rr * Math.sin(ph) * v;
          fv[k * 3 + 2] = rr * Math.cos(ph) * v;
          fb[k * 4] = st + j * 0.06;
          fb[k * 4 + 1] = pr;
          fb[k * 4 + 2] = pal;
          fb[k * 4 + 3] = j;
        }
      }
      boomT.push([st, hue]);
    }
    fgeo.attributes.position.needsUpdate = fgeo.attributes.vel.needsUpdate = fgeo.attributes.b.needsUpdate = true;
    fireUntil = t0 + 12;
    return true;
  };
  const doFire = (mod) => {
    if (new URLSearchParams(location.search).get("fw") !== "1") return false;
    const now = U.uT.value;
    if (!mod && now - lastFire < 45) return false;
    lastFire = now;
    return fireworks(now);
  };
  {
    const cg = new THREE.PlaneGeometry(1, 1);
    const cm = new THREE.ShaderMaterial({
      uniforms: Object.assign({}, U),
      vertexShader: VS,
      transparent: true,
      depthTest: false,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
      side: THREE.DoubleSide,
      fragmentShader: `uniform float uBoom; uniform vec3 uBoomCol; varying vec2 vUv; void main(){ float a = smoothstep(0.0, 0.9, vUv.x) * (1.0 - smoothstep(0.55, 1.0, abs(vUv.y - 0.5) * 2.0)); a *= a; gl_FragColor = vec4(uBoomCol * uBoom * a * 0.34, 1.0); }`
    });
    const cm1 = new THREE.Mesh(cg, cm);
    cm1.rotation.x = Math.PI / 2;
    cm1.scale.set(9, Z1 - Z0 + 4, 1);
    cm1.position.set(XW - 4.6, 7.78, ZC);
    cm1.renderOrder = 35;
    cm1.frustumCulled = false;
    scene.add(cm1);
    draws++;
    cm1.visible = false;
    window.__vikno_ceil = cm1;
  }
  const tram = { visible: false, position: { z: 0 } };
  let tramT = -1;
  const TRAM_DUR = 13;
  const doTram = () => {
  };
  const DV = false;
  const doorAdd = (o) => {
    if (!DV) o.visible = false;
    scene.add(o);
  };
  const DX = -4.8, DZ0 = 11.95, DZ1 = 15.75, DY0 = -8.97, DY1 = 3, DZC = (DZ0 + DZ1) / 2;
  const DU = { uDX: { value: DX }, uDR: { value: new THREE.Vector4(DZ0 - 0.1, DZ1 + 0.1, DY0 - 0.2, DY1 + 0.1) }, uPulse: { value: 0 }, uShadow: { value: 0 }, uBreath: { value: 1 } };
  const DOOR_FS = `uniform vec4 uDR; uniform float uDX; varying vec3 vW;
    bool outsideD(){ if (cameraPosition.x < uDX + 0.3) return false; vec3 d = vW - cameraPosition; if (d.x >= -0.0001) return true; float t = (uDX - cameraPosition.x) / d.x; if (t < 0.0) return true; vec3 h = cameraPosition + d * t;
      return h.z < uDR.x || h.z > uDR.y || h.y < uDR.z || h.y > uDR.w; }`;
  const dmk = (fs, uni, extra = {}) => new THREE.ShaderMaterial(Object.assign({ uniforms: Object.assign({}, U, DU, uni), vertexShader: VS, fragmentShader: fs, transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide, toneMapped: false, fog: false }, extra));
  const glowFS = DOOR_FS + `uniform float uT, uPulse, uBreath; void main(){ if (outsideD()) discard;
      float s = clamp((vW.z - ${DZ0.toFixed(2)}) / ${(DZ1 - DZ0).toFixed(2)}, 0.0, 1.0); float fl = clamp((vW.y - ${DY0.toFixed(2)}) / 11.0, 0.0, 1.0);
      float I = 0.34 + 0.66 * pow(1.0 - fl, 1.25); I *= mix(1.0, 0.62, smoothstep(0.0, 1.0, s)); I *= 0.95 + 0.05 * sin(vW.y * 0.6 + uT * 0.4) * sin(vW.z * 1.1 - uT * 0.3);
      I *= uBreath * (1.0 + 0.45 * uPulse);
      vec3 c = mix(vec3(0.50, 0.21, 0.08), vec3(1.0, 0.66, 0.33), smoothstep(0.2, 1.0, I)); c = mix(c, vec3(1.0, 0.83, 0.56), smoothstep(0.78, 1.25, I) * 0.7);
      gl_FragColor = vec4(c * min(I * 1.1, 1.0), 1.0); }`;
  {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), dmk(glowFS, {}));
    m.scale.set(60, 60, 1);
    m.rotation.y = Math.PI / 2;
    m.position.set(DX - 7.5, -12, DZC);
    m.renderOrder = -22;
    m.frustumCulled = false;
    doorAdd(m);
    draws++;
  }
  const ND = 150, dp = new Float32Array(ND * 3), da = new Float32Array(ND * 3);
  const RD = rng(7);
  for (let i = 0; i < ND; i++) {
    dp[i * 3] = DX - 0.6 - RD() * 6;
    dp[i * 3 + 1] = DY0 + RD() * (DY1 - DY0);
    dp[i * 3 + 2] = DZ0 + 0.3 + RD() * (DZ1 - DZ0 - 0.6);
    da[i * 3] = RD();
    da[i * 3 + 1] = RD();
    da[i * 3 + 2] = RD();
  }
  const dg = new THREE.BufferGeometry();
  dg.setAttribute("position", new THREE.BufferAttribute(dp, 3));
  dg.setAttribute("a", new THREE.BufferAttribute(da, 3));
  const dustMat = dmk(
    DOOR_FS + `uniform float uPulse; varying float vA; void main(){ if (outsideD()) discard; float r = length(gl_PointCoord - .5) * 2.0; float a = (1.0 - smoothstep(0.0, 1.0, r)); gl_FragColor = vec4(1.0, .93, .78, a * a * vA * (0.55 + 0.45 * uPulse)); }`,
    { uPx: PX },
    { vertexShader: `attribute vec3 a; uniform float uT, uPx; varying vec3 vW; varying float vA; void main(){ vec3 p = position; p.y += sin(uT * (.15 + a.x * .2) + a.y * 30.0) * 0.9 + mod(uT * (0.1 + a.z * .25), 12.0) * 0.0; p.z += sin(uT * .21 + a.z * 20.0) * 0.5; p.x += sin(uT * .17 + a.x * 20.0) * 0.8;
      vec4 w = modelMatrix * vec4(p, 1.0); vW = w.xyz; vec4 mv = viewMatrix * w; gl_Position = projectionMatrix * mv; gl_PointSize = clamp((0.08 + a.z * a.z * .22) * uPx / max(-mv.z, 1.0) * 700.0, 1.5, 12.0); vA = 0.35 + 0.55 * a.y * (0.6 + 0.4 * sin(uT * (.6 + a.x) + a.z * 40.0)); }` }
  );
  const dust = new THREE.Points(dg, dustMat);
  dust.renderOrder = -21;
  dust.frustumCulled = false;
  doorAdd(dust);
  draws++;
  const BP = [];
  const hang = (z, y0, y1, n) => {
    for (let i = 0; i <= n; i++) BP.push([DX + 0.42, y0 + (y1 - y0) * i / n + (i % 2 ? -0.18 : 0), z + (i % 2 ? 0.1 : -0.1)]);
  };
  hang(DZ0 - 0.45, DY0 + 0.6, DY1 + 0.45, 15);
  hang(DZ1 + 0.45, DY0 + 0.6, DY1 + 0.45, 15);
  for (let i = 1; i < 10; i++) {
    const k = i / 10, z = DZ0 - 0.45 + (DZ1 - DZ0 + 0.9) * k;
    BP.push([DX + 0.42, DY1 + 0.45 - 0.5 * Math.sin(k * Math.PI), z]);
  }
  const bp = new Float32Array(BP.length * 3), bc = new Float32Array(BP.length * 3);
  const BCOL = [[1, 0.62, 0.25], [1, 0.84, 0.5], [1, 0.5, 0.38], [1, 0.93, 0.7]];
  BP.forEach((q, i) => {
    bp.set(q, i * 3);
    bc[i * 3] = i % 4;
    bc[i * 3 + 1] = Math.random() * 6.28;
    bc[i * 3 + 2] = Math.random();
  });
  const bg = new THREE.BufferGeometry();
  bg.setAttribute("position", new THREE.BufferAttribute(bp, 3));
  bg.setAttribute("c", new THREE.BufferAttribute(bc, 3));
  const bulbMat = dmk(
    `varying vec3 vCol; varying float vB; void main(){ vec2 q = gl_PointCoord - .5; float r = length(q) * 2.0; float core = 1.0 - smoothstep(0.0, 0.32, r), halo = pow(1.0 - smoothstep(0.0, 1.0, r), 2.2) * 0.55; float a = clamp(core + halo, 0.0, 1.0);
      gl_FragColor = vec4(mix(vCol, vec3(1.0, .97, .88), core), a * vB); }`,
    { uPx: PX },
    { blending: THREE.AdditiveBlending, vertexShader: `attribute vec3 c; uniform float uT, uPx, uPulse; varying vec3 vCol; varying float vB; void main(){ vec3 col = c.x < 0.5 ? vec3(1., .62, .25) : c.x < 1.5 ? vec3(1., .84, .5) : c.x < 2.5 ? vec3(1., .5, .38) : vec3(1., .93, .7);
      vCol = col; vB = (0.62 + 0.28 * sin(uT * (0.9 + c.z) + c.y)) * (1.0 + 0.5 * uPulse); vec4 mv = viewMatrix * modelMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = clamp(0.5 * uPx / max(-mv.z, 1.0) * 700.0, 3.0, 22.0); }` }
  );
  const bulbs = new THREE.Points(bg, bulbMat);
  bulbs.renderOrder = 40;
  bulbs.frustumCulled = false;
  doorAdd(bulbs);
  draws++;
  const FL = DY0 + 0.04, LEN = 14, SK = 0.42, XC0 = DX - 8;
  const buildPatch = () => {
    const S = window.__surf;
    const NX = 44, NZ = 40, xa = XC0, xb = DX + LEN, za = DZ0 - 3.5, zb = DZ1 + 14;
    const P = [], Fa = [], I = [];
    for (let j = 0; j <= NZ; j++) for (let i = 0; i <= NX; i++) {
      const x = xa + (xb - xa) * i / NX, z = za + (zb - za) * j / NZ;
      let f2 = 1;
      if (S && x > DX + 0.1) {
        let mh = 0;
        for (const [ox, oz] of [[0, 0], [0.35, 0], [-0.35, 0], [0, 0.35], [0, -0.35]]) {
          const h = S.heightAt(x + ox, z + oz);
          mh = Math.max(mh, (isFinite(h) ? h : S.floorY) - S.floorY);
        }
        f2 = 1 - Math.min(1, Math.max(0, (mh - 0.12) / 0.2));
      }
      P.push(x, FL, z);
      Fa.push(f2);
    }
    for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) {
      const a = j * (NX + 1) + i;
      I.push(a, a + 1, a + NX + 1, a + 1, a + NX + 2, a + NX + 1);
    }
    const gq = new THREE.BufferGeometry();
    gq.setAttribute("position", new THREE.BufferAttribute(new Float32Array(P), 3));
    gq.setAttribute("fl", new THREE.BufferAttribute(new Float32Array(Fa), 1));
    gq.setIndex(I);
    const fm = dmk(`uniform float uT, uPulse, uShadow, uBreath; varying vec3 vW; varying float vF;
        void main(){ float t = vW.x - ${DX.toFixed(2)}; float zc = ${DZC.toFixed(3)} + ${SK} * max(t, 0.0); float hw = ${((DZ1 - DZ0) / 2).toFixed(3)} * (1.0 + 0.09 * max(t, 0.0)) + 0.2;
          float across = 1.0 - smoothstep(0.55, 1.25, abs(vW.z - zc) / hw); float along = t > 0.0 ? exp(-t / 6.5) * smoothstep(-0.05, 0.5, t) : mix(0.9, 2.6, smoothstep(0.0, 7.5, -t));
          float side = mix(1.0, 0.55, clamp((vW.z - ${DZ0.toFixed(2)}) / ${(DZ1 - DZ0 + 3).toFixed(2)}, 0.0, 1.0));
          float I = across * along * side * vF * 0.30 * uBreath * (1.0 + 0.7 * uPulse);
          vec2 sq = vec2((t - 4.6) / 3.6, (vW.z - zc) / 1.9); float sh = (1.0 - smoothstep(0.35, 1.0, length(sq))) * uShadow * vF;
          vec3 c = vec3(1.0, 0.68, 0.34) * I * (1.0 - 0.85 * sh) * 0.62; gl_FragColor = vec4(c, sh * 0.42 * across); }`, {}, { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendEquation: THREE.AddEquation });
    fm.vertexShader = `attribute float fl; varying vec3 vW; varying float vF; void main(){ vF = fl; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
    const fmesh = new THREE.Mesh(gq, fm);
    fmesh.renderOrder = 30;
    fmesh.frustumCulled = false;
    doorAdd(fmesh);
    draws++;
  };
  {
    let tries = 0;
    const go = () => {
      if (window.__surf?.heightAt) buildPatch();
      else if (tries++ < 150) setTimeout(go, 200);
      else buildPatch();
    };
    go();
  }
  let pulseUntil = 0, pulseHold = 0, shTarget = 0;
  window.__dveri = Object.assign(window.__dveri || {}, { open: (sec = 3) => {
    pulseHold = U.uT.value + Math.max(0.3, +sec || 3);
  }, shadow: (v = 1) => {
    shTarget = Math.max(0, Math.min(1, +v || 0));
  }, pulse: (sec = 2.5) => {
    pulseHold = Math.max(pulseHold, U.uT.value + sec);
  }, uni: DU });
  let nightTarget = U.uNight.value;
  const seen = /* @__PURE__ */ new Set();
  let nextEvent = 40 + Math.random() * 25, evT = 0, lastT = performance.now() / 1e3;
  const hook = (login, text, tags, isMod) => {
    try {
      const l = String(login || "").toLowerCase();
      if (l && !seen.has(l)) {
        if (seen.size < 3e3) seen.add(l);
        if (seen.size <= 60) lightWindow(1);
        window.__dveri?.pulse?.();
      }
      const tx = String(text || "").trim().toLowerCase();
      if (/^!салют(\s|$)/.test(tx)) doFire(!!isMod);
      if (isMod && /^!струсни(\s|$)/.test(tx)) window.__dveri?.pulse?.(3);
    } catch (e) {
    }
  };
  (window.__chatHooks = window.__chatHooks || []).push(hook);
  const skyMesh = scene.children.filter((o) => o.renderOrder === -30)[0];
  skyMesh.onBeforeRender = () => {
    syncOcc();
    const nowS = performance.now() / 1e3, dt = Math.min(0.1, nowS - lastT);
    lastT = nowS;
    U.uT.value += dt;
    const T = U.uT.value;
    if (typeof window.__vechir === "number") nightTarget = window.__vechir;
    else if (window.__vechir && typeof window.__vechir.v === "number") nightTarget = window.__vechir.v;
    U.uNight.value += (nightTarget - U.uNight.value) * Math.min(1, dt / 1.2);
    U.uLit.value += (lit - U.uLit.value) * Math.min(1, dt * 1.2);
    for (let i = 0; i < order.length; i++) {
      const a = aOn[i], b = target[i];
      if (a !== b) {
        aOn[i] = a + (b - a) * Math.min(1, dt * 1.6);
        lg.attributes.aOn.needsUpdate = true;
      }
    }
    evT += dt;
    if (evT > nextEvent) {
      evT = 0;
      nextEvent = 60 + Math.random() * 30;
      doFire(true);
    }
    if (tramT >= 0) {
      tramT += dt;
      const k = tramT / TRAM_DUR;
      tram.position.z = cz + 90 - k * 180;
      if (k >= 1) {
        tramT = -1;
        tram.visible = false;
      }
    }
    let boom = 0;
    for (const [st, hue] of boomT) {
      const q = T - st;
      if (q > 0 && q < 1.6) {
        const v = Math.exp(-q * 2.6);
        if (v > boom) {
          boom = v;
          U.uBoomCol.value.setHSL(hue / 6.283 % 1, 0.8, 0.6);
        }
      }
    }
    U.uBoom.value = boom;
    if (boomT.length && T > fireUntil) boomT = [];
    if (window.__vikno_ceil) window.__vikno_ceil.visible = boom > 0.02;
    const want = T < pulseHold ? 1 : 0;
    DU.uPulse.value += (want - DU.uPulse.value) * Math.min(1, dt / (want ? 0.35 : 1.1));
    DU.uShadow.value += (shTarget - DU.uShadow.value) * Math.min(1, dt / 0.6);
    DU.uBreath.value = 1 + 0.07 * Math.sin(T * 1.25) + 0.035 * Math.sin(T * 2.9 + 1);
    window.__viknoBoom = boom;
  };
  window.__vikno = { night: () => {
  }, fireworks: () => doFire(true), tram: doTram, lightWindow, uni: U, draws, slots: 0 };
  if (V3D) {
    try {
      (await import("./vikno3d.js")).build3d({ scene, THREE, qs });
    } catch (e) {
      console.warn("vikno3d", e);
    }
  }
  if (PANE && qs.get("vocl") !== "0" && !V3D) {
    const om = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: true, depthTest: true, transparent: true, side: THREE.DoubleSide });
    const T = 0.45, x0 = 24.6, x1 = 26.4, cx = (x0 + x1) / 2, L = QA[0].x, R = QA[2].x, YB2 = QA[1].y, YT2 = QA[0].y, YG = QB[0].y;
    const bx = (sx, sy, sz, px, py, pz, rz = 0) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), om);
      m.position.set(px, py, pz);
      m.rotation.z = rz;
      m.renderOrder = 50;
      m.frustumCulled = false;
      scene.add(m);
      return m;
    };
    const zc = (L + R) / 2, zw = R - L + 2 * T, ang = Math.atan((YG - YT2) / (x1 - x0));
    bx(x1 - x0, 8, T, cx, (YB2 + YT2) / 2 + 1.5, L - T / 2);
    bx(x1 - x0, 8, T, cx, (YB2 + YT2) / 2 + 1.5, R + T / 2);
    bx(x1 - x0, T, zw, cx, YB2 - T / 2, zc);
    bx((x1 - x0) / Math.cos(ang), T, zw, cx, (YT2 + YG) / 2 + T / 2 / Math.cos(ang), zc, ang);
    if (qs.get("vbox") !== "0") {
      const bx0 = +(qs.get("bx0") || 23.9), bx1 = +(qs.get("bx1") || 24.8), by0 = +(qs.get("by0") || 6.95), by1 = +(qs.get("by1") || 8), bz0 = +(qs.get("bz0") || L - 0.3), bz1 = +(qs.get("bz1") || R + 0.3);
      bx(bx1 - bx0, by1 - by0, bz1 - bz0, (bx0 + bx1) / 2, (by0 + by1) / 2, (bz0 + bz1) / 2);
    }
  }
  if (PANE) {
    const AAF = (fs) => fs.replace(/gl_FragColor = ([^;]*);/g, "gl_FragColor = $1; gl_FragColor.a *= gMA; gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(1.0, 0.0, 1.0), uDbg * 0.35);");
    for (const o of scene.children) {
      if (o.renderOrder >= -30 && o.renderOrder <= -23 && o.material && o.material.fragmentShader && o.material.fragmentShader.includes("outside()")) {
        o.renderOrder += +(qs.get("vro") || 100);
        if (qs.get("vocl") !== "0") o.material.depthTest = true;
        o.material.fragmentShader = AAF(o.material.fragmentShader);
        o.material.needsUpdate = true;
      }
    }
  }
  if (qs.get("fire") === "1") setTimeout(() => doFire(true), 800);
}
export {
  initVikno
};
