const MAIDAN_DEN = true;
const KRAI = [["maidan", "Майдан", "майдан"], ["dvir", "Двір", "двір"], ["sofia", "Софія", "софія"], ["kit", "Кіт-гора", "кіт"], ["kyty", "Кити", "кити"], ["borshch", "Борщ", "борщ"], ["kosmos", "Космос", "космос"], ["flaminho", "Фламінго", "фламінго"], ["alpy", "Альпи й озеро", "альпи"], ["svitanok", "Сніг на світанку", "світанок"], ["zakhid", "Захід над містом", "захід"], ["shankhai", "Нічний Шанхай", "шанхай"], ["", "Різдвяна площа", "площа"]];
const KRINZH = ["kit", "kyty", "borshch", "kosmos", "flaminho"];
const PIC = ["./ny/krai/maidan.webp", "./ny/krai/maidan_den.webp", "./ny/krai/dvir.webp", "./ny/krai/sofia.webp", "./ny/krai/kit.webp", "./ny/krai/kyty.webp", "./ny/krai/borshch.webp", "./ny/krai/kosmos.webp", "./ny/krai/flaminho.webp", "./ny/krai/alpy.webp", "./ny/krai/svitanok.webp", "./ny/krai/zakhid.webp", "./ny/krai/shankhai.webp"];
const A = (u, t) => '<a href="' + u + '" target="_blank" rel="noopener">' + t + "</a>", W = "https://commons.wikimedia.org/wiki/File:", CC = "https://creativecommons.org/licenses/";
const CREDITS = "Фото (змінено: розгорнуто в панораму, день зроблено з нічного кадру): Майдан — " + A(W + "Happy_New_Year_Kyiv_2012.jpg", "Valerii Tkachenko") + ", " + A(CC + "by/2.0/", "CC BY 2.0") + ", і " + A(W + "%D0%9C%D0%B0%D0%B9%D0%B4%D0%B0%D0%BD_%D0%9D%D0%B5%D0%B7%D0%B0%D0%BB%D0%B5%D0%B6%D0%BD%D0%BE%D1%81%D1%82%D1%96%2C_%D0%9A%D0%B8%D1%97%D0%B2_-_panoramio_%281%29.jpg", "Maksym Kozlenko") + ", " + A(CC + "by-sa/3.0/", "CC BY-SA 3.0") + "; Софія — " + A(W + "80-391-9014_Kyiv_Sofia_2_RB_24.jpg", "Rbrechko") + ", " + A(CC + "by-sa/4.0/", "CC BY-SA 4.0") + "; двір — " + A(W + "20260215_Playground_in_Heavy_Snow_in_Kyiv,_Ukraine.jpg", "DanilWikiUser") + ", CC0";
const DEF = "sofia", FOLLOW = (id) => id === "maidan", SYN = { "ялинка": DEF, "київ": DEF, "рідний": DEF };
const VYDNI = KRAI.filter((r) => r[0] !== "maidan");
const VER = "1", KEY = "sp_krai", FADE = 2e3, STEP = 60, MAXB = 6;
const SOFT = 8;
const FULL = [-180, 180, -90, 90];
function sectorOf(s) {
  return s && [s.az0, s.az1, s.el0, s.el1].every(Number.isFinite) && s.az1 > s.az0 && s.el1 > s.el0 ? [s.az0, s.az1, s.el0, s.el1] : FULL.slice();
}
function sectorUV(q, sec = FULL, yaw = 0) {
  const [az0, az1, el0, el1] = sec, D = 180 / Math.PI, len = Math.hypot(q[0], q[1], q[2]) || 1, mid = (az0 + az1) / 2;
  const raw = Math.atan2(q[2], q[0]) * D + yaw - mid + 180, az = raw - 360 * Math.floor(raw / 360) - 180 + mid;
  const el = Math.asin(Math.max(-1, Math.min(1, q[1] / len))) * D;
  return [Math.max(0, Math.min(1, (az - az0) / (az1 - az0))), Math.max(0, Math.min(1, (el - el0) / (el1 - el0)))];
}
const TINT_P = 1.5, NEAR = [[24, 27], [-4, 7], [-4, 5]];
const lum = (c) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2], norm = (c) => {
  const l = lum(c);
  return c.map((v) => v / l);
};
function tintOf(j) {
  const g = j && j.grid, m = j && j.mul;
  if (!g || !vec(g.min) || !vec(g.max) || !Array.isArray(m)) return [1, 1, 1];
  const N = [g.nx, g.ny, g.nz];
  if (!N.every((n) => Number.isInteger(n) && n > 1) || m.length !== N[0] * N[1] * N[2] * 3) return [1, 1, 1];
  const inside = (i, a) => {
    const p = g.min[a] + (g.max[a] - g.min[a]) * i / (N[a] - 1);
    return p >= NEAR[a][0] - 0.5 && p <= NEAR[a][1] + 0.5;
  };
  const sum = [0, 0, 0];
  let c = 0;
  for (let z = 0; z < N[2]; z++) for (let y = 0; y < N[1]; y++) for (let x = 0; x < N[0]; x++)
    if (inside(x, 0) && inside(y, 1) && inside(z, 2)) {
      const o = 3 * (x + N[0] * (y + N[1] * z));
      for (let k = 0; k < 3; k++) sum[k] += m[o + k];
      c++;
    }
  if (!c || !sum.every((v) => Number.isFinite(v) && v > 0)) return [1, 1, 1];
  return norm(norm(sum.map((v) => v / c)).map((v) => Math.pow(v, TINT_P)));
}
const ENVK = { day: 0.5, evening: 0.25, night: 0.12 };
const NAMES = ["day", "evening", "night"];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const vec = (v) => Array.isArray(v) && v.length === 3 && v.every(Number.isFinite);
function initKrai({ THREE, scene, renderer, splat, SplatEdit, SplatEditSdf, SplatEditSdfType, SplatEditRgbaBlendMode, qs, lite = false }) {
  if (qs.get("krai") === "0" || window.__krai) return window.__krai || null;
  const zber = qs.get("zber") !== "0", known = (id) => KRAI.some((r) => r[0] === id);
  let loading, shownV = null, auto = true, ok = { want: "", auto: true };
  let want = "", shown = "", strength = 100, prev = null, token = 0, timer = 0, last = 0, env = null, envBase = null;
  const layers = [];
  const toast = (m, ok2) => {
    try {
      window.__kr && window.__kr.toast && window.__kr.toast(m, ok2);
    } catch (_) {
    }
  };
  const save = () => {
    if (!zber) return;
    try {
      if (auto && strength === 100 && prev === null) {
        window.localStorage.removeItem(KEY);
        return;
      }
      window.localStorage.setItem(KEY, JSON.stringify(auto ? { id: want, k: strength, prev, auto: true } : { id: want, k: strength, prev }));
    } catch (_) {
    }
  };
  const paint = () => {
    const s = strength / 100;
    let W2 = 0;
    for (const l of layers) {
      const k = s * l.a;
      W2 += l.a;
      if (k > 0 && !l.on) {
        for (const e of l.edits) splat.add(e.edit);
        l.on = true;
      }
      if (k <= 0 && l.on) {
        for (const e of l.edits) splat.remove(e.edit);
        l.on = false;
      }
      for (const e of l.edits) e.sdf.color.setRGB(1 + (e.mul[0] - 1) * k, 1 + (e.mul[1] - 1) * k, 1 + (e.mul[2] - 1) * k);
    }
    const PK = window.__vikno20 && window.__vikno20.krai;
    if (PK) PK.tint = [0, 1, 2].map((c) => 1 + s * layers.reduce((n, l) => n + (l.tint[c] - 1) * l.a, 0) / Math.max(1, W2));
    window.__kraiW = s * Math.min(1, W2);
    try {
      window.__vidsvitPaint && window.__vidsvitPaint();
    } catch (_) {
    }
  };
  const run = () => {
    if (timer) return;
    last = performance.now();
    timer = setInterval(() => {
      const t = performance.now(), d = (t - last) / FADE;
      last = t;
      let busy = false;
      for (const l of layers) {
        l.a = clamp(l.a + (l.to ? d : -d), 0, 1);
        if (l.a !== l.to) busy = true;
      }
      paint();
      for (let i = layers.length - 1; i >= 0; i--) if (!layers[i].to && layers[i].a === 0) layers.splice(i, 1);
      if (!busy) {
        clearInterval(timer);
        timer = 0;
      }
    }, STEP);
  };
  const makeLayer = (id, j) => ({ id, a: 0, to: 1, on: false, tint: tintOf(j), edits: (splat ? j.blobs : []).map((b) => {
    const edit = new SplatEdit({ rgbaBlendMode: SplatEditRgbaBlendMode.MULTIPLY, softEdge: SOFT, sdfSmooth: 0 });
    const sdf = new SplatEditSdf({ type: SplatEditSdfType.ELLIPSOID, color: new THREE.Color(1, 1, 1), opacity: 1 });
    sdf.position.set(...b.p);
    sdf.scale.set(...b.r);
    edit.add(sdf);
    return { edit, sdf, mul: b.mul.map((v) => clamp(v, 0.9, 1.45)) };
  }) });
  const fadeTo = (layer) => {
    for (const l of layers) l.to = 0;
    if (layer) layers.push(layer);
    paint();
    run();
  };
  const applyEnv = () => {
    const use = env && strength > 0;
    if (use) {
      if (!envBase) envBase = { env: scene.environment || null, k: scene.environmentIntensity };
      const st = window.__light && window.__light.state || "day";
      scene.environment = env.texture;
      scene.environmentIntensity = (ENVK[st] || ENVK.day) * strength / 100;
    } else if (envBase) {
      scene.environment = envBase.env;
      scene.environmentIntensity = envBase.k === void 0 ? 1 : envBase.k;
      envBase = null;
    }
  };
  const setEnv = (next2) => {
    const old = env;
    env = next2;
    applyEnv();
    if (old) old.dispose();
  };
  const buildEnv = (img, yaw) => {
    const w = img.width || 256, h = img.height || 128, cv = document.createElement("canvas");
    cv.width = w;
    cv.height = h;
    const g = cv.getContext("2d"), off = Math.round((yaw / 360 % 1 + 1) % 1 * w);
    g.drawImage(img, -off, 0, w, h);
    g.drawImage(img, w - off, 0, w, h);
    const tex = new THREE.CanvasTexture(cv);
    tex.mapping = THREE.EquirectangularReflectionMapping;
    tex.colorSpace = THREE.SRGBColorSpace;
    const pm = new THREE.PMREMGenerator(renderer);
    try {
      return pm.fromEquirectangular(tex);
    } finally {
      tex.dispose();
      pm.dispose();
    }
  };
  const getImg = (url2) => new Promise((ok2, no) => {
    const t = setTimeout(() => no(new Error("час вийшов " + url2)), 3e4);
    new THREE.ImageLoader().load(url2, (img) => {
      clearTimeout(t);
      Promise.race([Promise.resolve(img.decode && img.decode()).catch(() => {
      }), new Promise((r) => setTimeout(r, 1500))]).then(() => ok2(img));
    }, void 0, () => {
      clearTimeout(t);
      no(new Error("нема " + url2));
    });
  });
  const getJson = async (url2) => {
    const r = await fetch(url2);
    if (!r.ok) throw new Error("нема " + url2);
    const j = await r.json();
    if (!j || !NAMES.includes(j.time) || !Array.isArray(j.blobs) || j.blobs.length > MAXB || !j.blobs.every((b) => b && vec(b.p) && vec(b.r) && vec(b.mul))) throw new Error("не той формат " + url2);
    return j;
  };
  const sky = async () => {
    for (let i = 0; i < 120; i++) {
      const v = window.__vikno20;
      if (v && v.krai) return v.krai;
      await new Promise((r) => setTimeout(r, 500));
    }
    throw new Error("нема вікна vikno20");
  };
  const lightTo = (name) => {
    const L = window.__light;
    if (L && name && L.state !== name) L.set(name);
  };
  const variant = () => (prev || window.__light && window.__light.state || "day") !== "day" ? "" : MAIDAN_DEN ? "_den" : null;
  const tune = () => sky().then((k) => {
    if (k.keep) k.keep(lite || strength < 100);
  }).catch(() => {
  });
  const ridni = () => sky().then((k) => {
    if (k.ridni) k.ridni();
  }).catch(() => {
  });
  const toRidni = () => {
    const v = window.__vikno20;
    if (v && v.krai) v.krai.hide();
    else ridni();
    setEnv(null);
    fadeTo(null);
  };
  const base = () => {
    const back = prev;
    prev = null;
    shown = "";
    shownV = null;
    loading = void 0;
    ok = { want, auto };
    save();
    toRidni();
    lightTo(back);
  };
  const plain = (id) => lite && auto && (FOLLOW(id) || id === DEF);
  const load = async (id, my) => {
    const f = FOLLOW(id), v = f ? variant() : "", swap = shown === id;
    if (v === null) return base();
    if (f) loading = v;
    try {
      const [PK, img, j, eimg] = await Promise.all([sky(), getImg("./ny/krai/" + id + v + ".webp?v=" + VER), getJson("./ny/krai/" + id + v + ".json?v=" + VER), plain(id) ? null : getImg("./ny/krai/" + id + v + "_env.webp?v=" + VER).catch((e) => {
        console.warn("krai: env", e.message);
        return null;
      })]);
      if (my !== token) return;
      if (f && variant() !== v) return load(id, my);
      loading = void 0;
      const yaw = Number.isFinite(j.yaw) ? j.yaw : 0;
      let next2 = null;
      if (eimg) {
        try {
          next2 = buildEnv(eimg, yaw);
        } catch (e) {
          console.warn("krai: env", e.message);
        }
      }
      if (!f && !auto && prev === null) prev = window.__light && window.__light.state || "day";
      PK.show(img, sectorOf(j.sector), yaw, swap);
      shown = id;
      shownV = f ? v : null;
      ok = { want: id, auto };
      const back = f ? prev : null;
      if (f) prev = null;
      save();
      lightTo(f ? back : auto ? null : j.time);
      fadeTo(plain(id) ? null : makeLayer(id, j));
      setEnv(next2);
    } catch (e) {
      if (my !== token) return;
      loading = void 0;
      console.warn("krai:", e.message);
      toast("Краєвид не завантажився", false);
      if (f && (swap || !shown)) {
        want = shown = "";
        shownV = null;
        const back = prev;
        prev = null;
        toRidni();
        if (!swap) lightTo(back);
        return;
      }
      want = ok.want;
      auto = ok.auto;
      if (!shown) {
        const back = prev;
        prev = null;
        save();
        lightTo(back);
        ridni();
      } else save();
      follow();
    }
  };
  const follow = () => {
    if (!FOLLOW(want) || shown && shown !== want) return;
    const v = variant();
    if (v === (loading === void 0 ? shownV : loading)) return;
    const my = ++token;
    loading = void 0;
    if (v === shownV) return;
    if (v === null) base();
    else load(want, my);
  };
  const set = (id, opt = {}) => {
    if (!known(id)) return false;
    const wasPlain = plain(shown), wasAuto = auto, my = ++token;
    want = id;
    loading = void 0;
    auto = !!opt.auto;
    if (opt.keepLight && (FOLLOW(id) || opt.auto)) prev = null;
    save();
    if (!id) {
      const back = prev;
      prev = null;
      shown = "";
      shownV = null;
      ok = { want: "", auto };
      save();
      toRidni();
      if (!opt.keepLight) lightTo(back);
      return true;
    }
    if (id === shown && !(wasPlain && !auto) && !(wasAuto && !auto && id === DEF)) {
      ok = { want, auto };
      follow();
      return true;
    }
    load(id, my);
    return true;
  };
  const setStrength = (v) => {
    v = +v;
    if (!Number.isFinite(v)) return false;
    strength = Math.round(clamp(v, 0, 100));
    paint();
    applyEnv();
    save();
    tune();
    return true;
  };
  const krinzh = () => {
    const a = KRINZH.filter((id) => id !== want);
    return a[Math.floor(Math.random() * a.length)];
  };
  const next = () => VYDNI[(VYDNI.findIndex((r) => r[0] === want) + 1) % VYDNI.length][0];
  const slova = () => VYDNI.map((r) => r[2]).join(", ");
  const hook = (login, text, tags, isMod) => {
    const m = String(text || "").toLowerCase().replace(/[ʼ’`´]/g, "'").replace(/\s+/g, " ").trim(), [cmd, ...rest] = m.split(" "), arg = rest.join(" ");
    const can = isMod || !!(tags && tags._test);
    if (cmd === "!скинути") {
      if (can) {
        setStrength(100);
        if (want !== DEF || !auto) set(DEF, { keepLight: true, auto: true });
      }
      return;
    }
    if (cmd !== "!краєвид") return;
    if (!can) {
      const t = performance.now();
      if (t - (hook.deny ?? -1e9) > 1e4) {
        hook.deny = t;
        toast("@" + String(login || "?") + ": лише модератор", false);
      }
      return;
    }
    if (arg === "майдан" || arg === "maidan") {
      toast("Майдан ще готується", false);
      return;
    }
    const row = VYDNI.find((r) => r[2] === arg || r[0] && r[0] === arg);
    const id = arg === "далі" ? next() : arg === "крінж" ? krinzh() : row ? row[0] : Object.prototype.hasOwnProperty.call(SYN, arg) ? SYN[arg] : null;
    if (id === null) {
      toast("!краєвид " + slova() + ", крінж або далі", false);
      return;
    }
    set(id);
    toast("За вікном: " + KRAI.find((r) => r[0] === id)[1]);
  };
  (window.__chatHooks = window.__chatHooks || []).push(hook);
  window.addEventListener("lightchange", (e) => {
    if (FOLLOW(want) && shown !== want && prev !== null && !(e.detail && e.detail.after)) {
      prev = null;
      save();
    }
    follow();
    applyEnv();
  });
  const tiles = () => VYDNI.map(([id, name]) => [name, id, "./ny/krai/" + (id || "ridnyi") + "_mini.webp?v=" + VER]);
  window.__krai = {
    set,
    setStrength,
    tiles,
    slova,
    credits: CREDITS,
    get: () => want,
    shown: () => shown,
    strength: () => strength,
    st: () => ({ want, shown, strength, prev, layers: layers.length, edits: layers.reduce((n, l) => n + (l.on ? l.edits.length : 0), 0), env: !!env })
  };
  let saved = null;
  if (zber) {
    try {
      saved = JSON.parse(window.localStorage.getItem(KEY) || "null");
    } catch (_) {
    }
  }
  if (saved && typeof saved === "object") {
    if (Number.isFinite(saved.k)) strength = Math.round(clamp(saved.k, 0, 100));
    if (NAMES.includes(saved.prev)) prev = saved.prev;
  }
  const bula = !!saved && saved.id === "ploshcha";
  if (bula) {
    saved.id = "";
    prev = null;
  }
  if (saved && saved.id === "maidan") {
    saved.id = DEF;
    saved.auto = true;
  }
  const url = qs.get("krai"), zUrl = url && known(url), zStore = !!saved && !saved.auto && known(saved.id);
  const first = zUrl ? url : zStore ? saved.id : DEF, typ = !zUrl && !zStore;
  tune();
  if (first) {
    if (typ) prev = null;
    set(first, { auto: typ });
  } else {
    prev = null;
    auto = false;
    ok = { want: "", auto };
    ridni();
    if (bula) save();
  }
  return window.__krai;
}
export {
  CREDITS,
  KRAI,
  KRINZH,
  MAIDAN_DEN,
  PIC,
  initKrai,
  sectorOf,
  sectorUV,
  tintOf
};
