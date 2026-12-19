function initLampa({ THREE, scene, qs, room }) {
  if (qs.get("lampa") === "0" || !/_clean[345]\.splat/.test(String(room || ""))) return null;
  const WPM = 5.884, X = 10.67, Z = 5.27, YC = 7.8;
  const R = 0.17 * WPM, T = 0.045 * WPM;
  const g = new THREE.Group();
  g.name = "nyLampa";
  g.position.set(X, YC - T * 0.5 + 0.01, Z);
  const day = new THREE.Color(0.66, 0.68, 0.65), night = new THREE.Color(1, 0.86, 0.58);
  const body = new THREE.Mesh(new THREE.CylinderGeometry(R, R, T, 40), new THREE.MeshBasicMaterial({ color: day.clone() }));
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
        body.material.color.copy(day).lerp(night, v);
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
