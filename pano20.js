function initPano({ THREE, qs, renderer, onReady, win = window, now = () => performance.now() }) {
  const BOTH = qs.get("pano2") === "1", FADE = 800, RETRY = 15e3, BOOT = 2e4, t0 = now();
  const mk = (url) => {
    const tex = new THREE.Texture();
    tex.colorSpace = THREE.NoColorSpace;
    tex.anisotropy = 4;
    tex.userData.wait = true;
    return { url, tex, ok: false, bad: false, busy: false, at: 0 };
  };
  const n = mk("./ny/vikno20_pano.webp"), d = mk("./ny/vikno20_pano_den.webp?v=2");
  const need = (p) => {
    if (veil && !BOTH || p.ok || p.busy || now() < p.at) return;
    p.busy = true;
    if (!p.bad) p.tex.userData.wait = true;
    new THREE.ImageLoader().load(p.url, async (img) => {
      try {
        if (img.decode) await Promise.race([img.decode(), new Promise((r) => setTimeout(r, 1500))]);
      } catch (_) {
      }
      if (veil && !BOTH) {
        p.busy = false;
        p.tex.userData.wait = false;
        return;
      }
      p.tex.image = img;
      p.tex.needsUpdate = true;
      try {
        renderer && renderer.initTexture && renderer.initTexture(p.tex);
      } catch (_) {
      }
      p.busy = false;
      p.bad = false;
      p.ok = true;
      p.tex.userData.wait = false;
      try {
        onReady && onReady();
      } catch (_) {
      }
      try {
        win.dispatchEvent(new CustomEvent("vikno20pano", { detail: { day: p === d } }));
      } catch (_) {
      }
    }, void 0, () => {
      p.busy = false;
      p.bad = true;
      p.tex.userData.wait = false;
      p.at = now() + RETRY;
      console.warn("pano20: не завантажилось", p.url);
    });
  };
  let boot = false;
  try {
    const m = qs.get("mood");
    boot = m === "evening" || m === "1" || +(JSON.parse(win.localStorage.getItem("kr_state") || "{}").svit || 0) > 0;
  } catch (_) {
  }
  const want = (nv) => {
    if (veil && !kr.tex && now() - t0 > BOOT) veil = false;
    const V = win.__vechir, tg = V && typeof V.target === "number" ? V.target : nv;
    if (boot && (tg > 0.5 || now() - t0 > BOOT)) boot = false;
    const t = boot ? 1 : tg;
    if (BOTH || t < 0.999) need(d);
    if (BOTH || t > 1e-3 || d.bad) need(n);
  };
  try {
    win.addEventListener("lightchange", (e) => {
      if (e.detail && e.detail.state === "day" && !e.detail.after) boot = false;
    });
  } catch (_) {
  }
  let keep = BOTH, veil = false;
  if (!BOTH && qs.get("krai") !== "0") {
    let s = null;
    try {
      if (qs.get("zber") !== "0") s = JSON.parse(win.localStorage.getItem("sp_krai") || "null");
    } catch (_) {
    }
    const u = qs.get("krai"), id = u && u !== "ploshcha" ? u : s && !s.auto && typeof s.id === "string" ? s.id : "maidan";
    veil = id !== "" && id !== "ploshcha";
  }
  if (veil) n.tex.userData.wait = d.tex.userData.wait = false;
  const free = () => {
    for (const p of [n, d]) if (p.ok) {
      p.tex.dispose();
      p.tex.image = null;
      p.tex.version = 0;
      p.ok = false;
      p.tex.userData.wait = false;
    }
    try {
      onReady && onReady();
    } catch (_) {
    }
  };
  const drop = (t) => {
    if (kr.use.includes(t)) {
      if (!kr.bin.includes(t)) kr.bin.push(t);
    } else t.dispose();
  };
  const kr = {
    use: [null, null],
    bin: [],
    sweep(a, b) {
      kr.use[0] = a;
      kr.use[1] = b;
      if (kr.bin.length) for (const t of kr.bin.splice(0)) drop(t);
    },
    tex: null,
    old: null,
    mix: 1,
    k: 0,
    to: 0,
    sec: [-180, 180, -90, 90],
    yaw: 0,
    since: 0,
    show(img, sec, yaw, soft) {
      const tex = new THREE.Texture(img);
      tex.colorSpace = THREE.NoColorSpace;
      tex.anisotropy = 4;
      tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
      tex.needsUpdate = true;
      try {
        renderer && renderer.initTexture && renderer.initTexture(tex);
      } catch (_) {
      }
      if (soft && kr.tex && kr.k > 0) {
        if (kr.old && kr.mix < 0.5) drop(kr.tex);
        else {
          if (kr.old) drop(kr.old);
          kr.old = kr.tex;
        }
        kr.mix = 0;
      } else {
        if (kr.old) drop(kr.old);
        kr.old = null;
        kr.mix = 1;
        if (kr.tex) drop(kr.tex);
      }
      kr.tex = tex;
      kr.sec = sec;
      kr.yaw = yaw;
      kr.to = 1;
      if (!n.ok && !d.ok) kr.k = 1;
    },
    ridni() {
      veil = false;
    },
    keep(on) {
      keep = BOTH || !!on;
      if (keep) veil = false;
    },
    hide() {
      veil = false;
      kr.to = 0;
      kr.since = now();
    },
    step(dt, t) {
      if (!kr.tex) return;
      if (kr.old) {
        kr.mix = Math.min(1, kr.mix + dt / 2e3);
        if (kr.mix === 1) {
          drop(kr.old);
          kr.old = null;
        }
      }
      if (kr.to) {
        kr.k = Math.min(1, kr.k + dt / FADE);
        if (kr.k === 1 && !kr.old && !keep && !veil) {
          veil = true;
          free();
        }
        return;
      }
      const V = win.__vechir, tg = V && typeof V.target === "number" ? V.target : 0;
      if (!((tg > 0.5 ? n.ok : d.ok || n.ok) || t - kr.since > BOOT)) return;
      kr.k = Math.max(0, kr.k - dt / FADE);
      if (!kr.k) {
        drop(kr.tex);
        kr.tex = null;
        if (kr.old) {
          drop(kr.old);
          kr.old = null;
        }
      }
    }
  };
  let cur = 0, hold = false, last = t0;
  want(0);
  const sky = (nv) => {
    const t = now(), dt = Math.min(100, t - last);
    last = t;
    want(nv);
    kr.step(dt, t);
    const N = n.ok, D = d.ok || d.bad && N;
    if (N !== D) {
      cur = N ? 1 : 0;
      hold = cur !== nv;
      return cur;
    }
    if (N && hold) {
      const s = dt / FADE;
      cur += Math.max(-s, Math.min(s, nv - cur));
      if (Math.abs(nv - cur) < 1e-3) hold = false;
      else return cur;
    }
    return cur = nv;
  };
  return { n, d, sky, kr, st: () => ({ night: n.ok, day: d.ok, sky: cur, hold, krai: kr.k }) };
}
export {
  initPano
};
