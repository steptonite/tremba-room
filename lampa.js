function initLampa({ THREE, scene, qs, room }) {
  if (qs.get("lampa") === "0" || !/_clean[345]\.splat/.test(String(room || ""))) return null;
  const WPM = 5.884, X = 10.67, Z = 5.27, YC = 7.8;
  const R = 0.17 * WPM, T = 0.045 * WPM;
  const g = new THREE.Group();
  g.name = "nyLampa";
  g.position.set(X, YC - T * 0.5 + 0.01, Z);
  const day = new THREE.Color(0.95, 0.96, 0.94), night = new THREE.Color(1, 0.93, 0.78);
  const glassU = { uV: { value: 0 }, uR: { value: R } };
  const glass = qs.get("lampaskl") !== "0";
  const bodyMat = !glass ? new THREE.MeshBasicMaterial({ color: day.clone() }) : new THREE.ShaderMaterial({ uniforms: glassU, fog: false, vertexShader: `
    uniform float uR; varying vec2 vQ; varying vec3 vW;
    void main(){ vQ = position.xz / uR; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`, fragmentShader: `
    uniform float uV; varying vec2 vQ; varying vec3 vW;
    void main(){ float r = min(length(vQ), 1.0);
      vec3 N = normalize(vec3(vQ.x * 0.75, -sqrt(max(1.0 - 0.5625 * r * r, 0.05)), vQ.y * 0.75)), V = normalize(cameraPosition - vW);
      float nv = max(dot(N, V), 0.0), fr = pow(1.0 - nv, 3.0);
      /* відблиск: два уявні джерела знизу-збоку; тонкий блік + дуга біля обода */
      vec3 Rf = reflect(-V, N); float sp = pow(max(dot(Rf, normalize(vec3(0.55, -0.70, -0.45))), 0.0), 90.0) + 0.5 * pow(max(dot(Rf, normalize(vec3(-0.65, -0.55, 0.50))), 0.0), 160.0);
      float arc = exp(-pow((r - 0.86) / 0.025, 2.0)) * smoothstep(0.35, 0.95, dot(vQ / max(r, 1e-3), vec2(0.6, -0.8)));
      vec3 off = mix(vec3(0.87, 0.89, 0.89), vec3(0.66, 0.69, 0.71), smoothstep(0.15, 1.0, r)) + fr * 0.22 + (sp * 0.55 + arc * 0.20);
      vec3 on = mix(vec3(1.0, 0.99, 0.93), vec3(1.0, 0.89, 0.66), smoothstep(0.1, 0.9, r));
      on = mix(on, vec3(0.96, 0.78, 0.50), smoothstep(0.82, 1.0, r)) + fr * vec3(0.10, 0.08, 0.05) + (sp * 0.25 + arc * 0.08);
      gl_FragColor = vec4(min(mix(off, on, uV), vec3(1.0)), 1.0); }` });
  const body = new THREE.Mesh(new THREE.CylinderGeometry(R, R, T, 40), bodyMat);
  body.renderOrder = 5;
  g.add(body);
  const rim = new THREE.Mesh(new THREE.CylinderGeometry(R * 1.06, R * 1.06, T * 0.35, 40), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.5, 0.5, 0.48) }));
  rim.position.y = T * 0.33;
  g.add(rim);
  const cv = document.createElement("canvas");
  cv.width = cv.height = 128;
  const cx = cv.getContext("2d"), gr = cx.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, "rgba(255,214,150,0.55)");
  gr.addColorStop(0.35, "rgba(255,200,130,0.22)");
  gr.addColorStop(1, "rgba(255,190,110,0)");
  cx.fillStyle = gr;
  cx.fillRect(0, 0, 128, 128);
  const halo = new THREE.Mesh(new THREE.PlaneGeometry(R * 7, R * 7), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(cv), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 }));
  halo.rotation.x = Math.PI / 2;
  halo.position.y = -T * 0.5 - 0.02;
  halo.renderOrder = 6;
  g.add(halo);
  scene.add(g);
  let last = -1;
  const tick = () => {
    try {
      const v = Math.max(0, Math.min(1, window.__vechir && +window.__vechir.v || 0));
      if (Math.abs(v - last) > 5e-3) {
        last = v;
        if (glass) glassU.uV.value = v;
        else body.material.color.copy(day).lerp(night, v);
        halo.material.opacity = v;
      }
    } catch (_) {
    }
    requestAnimationFrame(tick);
  };
  tick();
  window.__lampa = { group: g, body, halo };
  return g;
}
export {
  initLampa
};
