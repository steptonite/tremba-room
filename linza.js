function initLinza(ctx) {
  const { scene, THREE, camera } = ctx, qs = new URLSearchParams(location.search);
  if (qs.get("linza") === "0") return null;
  const POS = new THREE.Vector3(5.345, 5.517, -9.59), R = 0.33;
  const sc = ctx.meta && ctx.meta.screen_corners || [[23.35, 6.2, 13.19], [6, 6.1, 18.95], [6, -4.16, 18.93], [23.41, -4.08, 13.14]];
  const cen = new THREE.Vector3();
  sc.forEach((p) => cen.add(new THREE.Vector3(p[0], p[1], p[2])));
  cen.multiplyScalar(1 / sc.length);
  const N = new THREE.Vector3(cen.x - POS.x, (cen.y - POS.y) * 0.35, cen.z - POS.z).normalize();
  let scr = null;
  const findScr = () => {
    scene.traverse((m) => {
      if (!scr && m.isMesh && m.material && m.material.map && m.material.map.isCanvasTexture && m.material.map.image && m.material.map.image.width === 1280) scr = m;
    });
  };
  const U = { uC: { value: new THREE.Color(0.7, 0.8, 1) }, uK: { value: 0 }, uD: { value: 1 } };
  const VS = "varying vec2 vU; void main(){ vU = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }";
  const mk = (fs, size, order) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(size * 2, size * 2), new THREE.ShaderMaterial({ uniforms: U, vertexShader: VS, fragmentShader: fs, transparent: true, depthWrite: false, depthTest: true, toneMapped: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
    m.position.copy(POS);
    m.renderOrder = order;
    m.frustumCulled = true;
    m.visible = false;
    scene.add(m);
    return m;
  };
  const core = mk("varying vec2 vU; uniform vec3 uC; uniform float uK, uD; void main(){ float r = length(vU); if (r > 1.0) discard; float body = 0.50 * smoothstep(1.0, 0.72, r); float hot = exp(-dot(vU - vec2(0.06, 0.05), vU - vec2(0.06, 0.05)) * 7.0); float ring = smoothstep(0.08, 0.0, abs(r - 0.80)) * 0.28; vec3 c = uC * (body + ring) + mix(uC, vec3(1.0), 0.72) * hot; gl_FragColor = vec4(c * uK * uD, 1.0); }", R, 42);
  const halo = mk("varying vec2 vU; uniform vec3 uC; uniform float uK, uD; void main(){ float r = length(vU); if (r > 1.0) discard; float g = exp(-r * r * 9.0) * 0.34 + exp(-r * 4.2) * 0.12; g *= smoothstep(1.0, 0.55, r); gl_FragColor = vec4(uC * g * uK * uD, 1.0); }", R * 5.2, 43);
  core.position.addScaledVector(N, 0.05);
  core.lookAt(core.position.clone().add(N));
  core.name = "linza_sklo";
  halo.name = "linza_oreol";
  halo.position.addScaledVector(N, 0.08);
  const cv = document.createElement("canvas");
  cv.width = 8;
  cv.height = 5;
  const g = cv.getContext("2d", { willReadFrequently: true });
  const tc = new THREE.Color(0.7, 0.8, 1), cp = new THREE.Vector3(), v = new THREE.Vector3();
  let on = 0, kc = 0, tS = 0, tP = performance.now();
  const sample = () => {
    if (!scr) findScr();
    if (!scr || !scr.visible || !scr.parent || scr.material.opacity < 0.02) {
      on = 0;
      return;
    }
    if (busy || !window.createImageBitmap) return;
    busy = true;
    createImageBitmap(scr.material.map.image).then((bm) => wk.postMessage(bm, [bm])).catch(() => {
      busy = false;
      on = 0.7;
    });
  };
  const apply = (d) => {
    if (!scr) return;
    try {
      let a = 0, b = 0, c = 0;
      for (let i = 0; i < d.length; i += 4) {
        a += d[i];
        b += d[i + 1];
        c += d[i + 2];
      }
      const m = Math.max(a, b, c, 1), L = (a * 0.3 + b * 0.59 + c * 0.11) / (40 * 255);
      tc.setRGB(0.45 + 0.55 * a / m, 0.45 + 0.55 * b / m, 0.45 + 0.55 * c / m);
      on = scr.material.opacity * Math.min(1, 0.55 + L * 0.9);
    } catch {
      on = 0.7 * scr.material.opacity;
    }
  };
  let busy = false;
  const wk = new Worker(URL.createObjectURL(new Blob(["const g = new OffscreenCanvas(8, 5).getContext('2d', { willReadFrequently: true }); onmessage = (e) => { g.clearRect(0, 0, 8, 5); g.drawImage(e.data, 0, 0, 8, 5); e.data.close(); const d = g.getImageData(0, 0, 8, 5).data; postMessage(d.buffer, [d.buffer]); };"], { type: "text/javascript" })));
  wk.onmessage = (e) => {
    busy = false;
    apply(new Uint8ClampedArray(e.data));
  };
  const DM = { day: 0.85, evening: 1, night: 1.1 };
  const tick = () => {
    const now = performance.now(), dt = Math.min(0.1, (now - tP) / 1e3);
    tP = now;
    if (now - tS > 400) {
      tS = now;
      sample();
    }
    const e = 1 - Math.exp(-dt * 4), st = window.__light && window.__light.state || "day";
    kc += (on - kc) * e;
    U.uC.value.lerp(tc, e);
    U.uD.value += ((DM[st] || 1) - U.uD.value) * e;
    camera.getWorldPosition(cp);
    v.copy(cp).sub(POS).normalize();
    const f = Math.max(0, v.dot(N)), fc = THREE.MathUtils.smoothstep(f, 0.05, 0.75);
    U.uK.value = kc * (0.35 + 0.65 * fc);
    const vis = kc > 0.01 && f > 0.05;
    core.visible = vis;
    halo.visible = vis && f > 0.12;
    if (vis) {
      halo.quaternion.copy(camera.quaternion);
      const s = 0.55 + 0.45 * fc;
      halo.scale.set(s, s, s);
    }
  };
  window.__linza = { core, halo, N, info: () => ({ on, kc, c: U.uC.value.toArray(), scr: !!scr }) };
  return tick;
}
export {
  initLinza
};
