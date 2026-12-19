const AMB = "#F0A020", PAPER = "#f0e4cf", DARK = "#150d0a";
const FONT = (w, px) => w + " " + Math.round(px) + "px Fixel, system-ui, sans-serif";
const PL = { O: [-11.405685053400465, -8.382829220472528, -13.311333459223281], E1: [0.9537169507482269, 0, -0.3007057995042731], N: [0.30071, 0, 0.95372], L1: 22.42429810254831, L2: 15.004259212033269, W: 762, H: 510 };
const LIFT = 0.1;
const SCR = {
  M1: { r: [42, 119, 248, 390], d: 3 },
  M2: { r: [171, 297, 284, 358], d: 3 },
  M3: { r: [303, 413, 216, 274], d: 2.8 },
  M4: { r: [308, 413, 276, 348], d: 2.8 },
  M56: { r: [442, 574, 268, 342], d: 2.8 },
  M7: { r: [574, 645, 242, 345], d: 3 }
};
const MONTHS = ["січня", "лютого", "березня", "квітня", "травня", "червня", "липня", "серпня", "вересня", "жовтня", "листопада", "грудня"];
const RATE = 0.25;
const SEG = ["у дорозі", "на місці", "відкрито"];
function createMonitors({ THREE, scene, camera }) {
  const group = new THREE.Group();
  group.name = "monitors";
  const S = { chat: [], scroll: 0, opened: 0, need: 400, greets: 0, phase: -1, t: 0, acc: 1, flash: 0, hue: 0 };
  const dvd = { x: 40, y: 30, vx: 74, vy: 51, w: 150, h: 56, hue: 0 };
  const grain = (() => {
    const c = document.createElement("canvas");
    c.width = c.height = 128;
    const g = c.getContext("2d");
    const id = g.createImageData(128, 128);
    for (let i = 0; i < id.data.length; i += 4) {
      const v = 120 + Math.random() * 135;
      id.data[i] = id.data[i + 1] = id.data[i + 2] = v;
      id.data[i + 3] = 255;
    }
    g.putImageData(id, 0, 0);
    return c;
  })();
  const mons = {};
  const E1 = PL.E1, UP = [0, 1, 0], N = PL.N;
  for (const k of Object.keys(SCR)) {
    const { r, d } = SCR[k];
    const wpx = r[1] - r[0], hpx = r[3] - r[2];
    const cx = (r[0] + r[1]) / 2, cy = (r[2] + r[3]) / 2;
    const u = cx / PL.W * PL.L1, v = (1 - cy / PL.H) * PL.L2, dd = d + LIFT;
    const pos = [0, 1, 2].map((i) => PL.O[i] + E1[i] * u + UP[i] * v + N[i] * dd);
    const w = wpx / PL.W * PL.L1, h = hpx / PL.H * PL.L2;
    const cv = document.createElement("canvas");
    cv.width = Math.round(wpx * 4);
    cv.height = Math.round(hpx * 4);
    const g = cv.getContext("2d");
    const tex = new THREE.CanvasTexture(cv);
    if (THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;
    tex.generateMipmaps = true;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.anisotropy = 8;
    const mat = new THREE.MeshBasicMaterial({ map: tex, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
    mat.color.setScalar(1.12);
    const geo = new THREE.PlaneGeometry(w, h);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.name = "monitor_" + k;
    mesh.frustumCulled = false;
    mesh.renderOrder = 2;
    mesh.matrixAutoUpdate = false;
    mesh.matrix.makeBasis(new THREE.Vector3(...E1), new THREE.Vector3(...UP), new THREE.Vector3(...N)).setPosition(pos[0], pos[1], pos[2]);
    mesh.matrixWorldNeedsUpdate = true;
    group.add(mesh);
    mons[k] = { cv, g, tex, mat, geo, mesh, pos, w, h };
  }
  scene.add(group);
  const clampStr = (s, n) => String(s == null ? "" : s).replace(/[\u0000-\u001f]/g, " ").trim().slice(0, n);
  const fit = (g, s, maxW, px, wgt) => {
    let p = px;
    do {
      g.font = FONT(wgt, p);
      if (g.measureText(s).width <= maxW) break;
      p -= 2;
    } while (p > 8);
    return p;
  };
  const stretch = (g) => {
    try {
      g.fontStretch = "condensed";
    } catch (e) {
    }
  };
  const phaseNow = () => S.phase >= 0 ? S.phase : S.opened >= S.need ? 2 : S.opened > 0 ? 1 : 0;
  const rrect = (g, x, y, w, h, r) => {
    g.beginPath();
    if (g.roundRect) g.roundRect(x, y, w, h, r);
    else g.rect(x, y, w, h);
  };
  function drawM1(m) {
    const { g, cv } = m, W = cv.width, H = cv.height;
    g.fillStyle = "#0c0806";
    g.fillRect(0, 0, W, H);
    g.textAlign = "left";
    g.textBaseline = "alphabetic";
    stretch(g);
    g.fillStyle = AMB;
    g.font = FONT(800, W * 0.2);
    g.fillText("!вітаю", W * 0.07, W * 0.24);
    g.fillStyle = "rgba(240,160,32,.35)";
    g.fillRect(W * 0.07, W * 0.3, W * 0.86, 2);
    const lh = W * 0.19, top = W * 0.36;
    g.save();
    g.beginPath();
    g.rect(0, top, W, H - top);
    g.clip();
    if (!S.chat.length) {
      g.fillStyle = "rgba(240,228,207,.55)";
      g.font = FONT(500, W * 0.12);
      g.fillText(Math.floor(S.t * 2) % 2 ? "чекаємо…" : "чекаємо_", W * 0.07, top + lh);
    }
    const rows = Math.floor((H - top) / lh), list = S.chat.slice(-(rows + 1));
    for (let i = 0; i < list.length; i++) {
      const y = H - 6 - (list.length - 1 - i) * lh + S.scroll * lh;
      const it = list[i], age = list.length - 1 - i;
      g.globalAlpha = Math.max(0.35, 1 - age * 0.16);
      g.fillStyle = AMB;
      g.font = FONT(800, W * 0.115);
      const nk = clampStr(it.nick, 11);
      g.fillText(nk, W * 0.07, y - lh * 0.42);
      g.fillStyle = PAPER;
      g.font = FONT(500, W * 0.1);
      g.fillText(clampStr(it.word, 16), W * 0.07, y);
    }
    g.restore();
    g.globalAlpha = 1;
  }
  function drawM2(m) {
    const { g, cv } = m, W = cv.width, H = cv.height;
    g.fillStyle = "#000";
    g.fillRect(0, 0, W, H);
    const fh = Math.min(H, W / 2.39), y0 = (H - fh) / 2;
    const gr = g.createLinearGradient(0, y0, W, y0 + fh);
    gr.addColorStop(0, "#c8741a");
    gr.addColorStop(0.55, "#e89a2a");
    gr.addColorStop(1, "#8f4a10");
    g.fillStyle = gr;
    g.fillRect(0, y0, W, fh);
    g.save();
    g.globalAlpha = 0.16;
    g.globalCompositeOperation = "multiply";
    g.drawImage(grain, Math.random() * 40 | 0, Math.random() * 40 | 0, 88, 88, 0, y0, W, fh);
    g.restore();
    g.save();
    g.globalCompositeOperation = "source-over";
    const vg = g.createRadialGradient(W / 2, H / 2, fh * 0.3, W / 2, H / 2, W * 0.62);
    vg.addColorStop(0, "rgba(0,0,0,0)");
    vg.addColorStop(1, "rgba(30,12,0,.55)");
    g.fillStyle = vg;
    g.fillRect(0, y0, W, fh);
    g.restore();
    g.textAlign = "left";
    g.textBaseline = "middle";
    stretch(g);
    const px = fit(g, "Філе", W * 0.8, fh * 0.46, 800);
    g.font = FONT(800, px);
    g.shadowColor = "rgba(60,20,0,.6)";
    g.shadowBlur = 6;
    g.fillStyle = "#ffd93a";
    g.fillText("Філе", W * 0.07, H / 2 + Math.sin(S.t * 1.3) * 1.5);
    g.shadowBlur = 0;
  }
  function drawM3(m) {
    const { g, cv } = m, W = cv.width, H = cv.height, d = /* @__PURE__ */ new Date();
    g.fillStyle = "#0e0907";
    g.fillRect(0, 0, W, H);
    g.textAlign = "center";
    g.textBaseline = "alphabetic";
    stretch(g);
    const hh = String(d.getHours()).padStart(2, "0"), mm = String(d.getMinutes()).padStart(2, "0");
    const colon = d.getSeconds() % 2 ? " " : ":";
    const px = fit(g, "00:00", W * 0.82, H * 0.46, 800);
    g.font = FONT(800, px);
    g.fillStyle = AMB;
    g.shadowColor = "rgba(240,160,32,.5)";
    g.shadowBlur = 8;
    g.fillText(hh + colon + mm, W / 2, H * 0.42);
    g.shadowBlur = 0;
    g.fillStyle = PAPER;
    g.font = FONT(800, H * 0.19);
    g.fillText(d.getDate() + " " + MONTHS[d.getMonth()], W / 2, H * 0.68);
    g.fillStyle = "rgba(240,228,207,.6)";
    g.font = FONT(500, H * 0.115);
    g.fillText("сьогодні особливий стрім", W / 2, H * 0.9);
  }
  function drawM4(m) {
    const { g, cv } = m, W = cv.width, H = cv.height;
    g.fillStyle = "#0e0907";
    g.fillRect(0, 0, W, H);
    g.textAlign = "center";
    g.textBaseline = "alphabetic";
    stretch(g);
    const done = phaseNow() === 2 && S.opened >= S.need;
    const head = done ? "привітали" : "відкрили посилку";
    g.fillStyle = "rgba(240,228,207,.8)";
    g.font = FONT(500, H * 0.13);
    g.fillText(head + ":", W / 2, H * 0.24);
    const txt = done ? String(S.greets) : S.opened + " / " + S.need;
    const px = fit(g, txt, W * 0.9, H * 0.52, 800);
    g.font = FONT(800, px);
    g.fillStyle = done ? "#9ee07a" : AMB;
    g.shadowColor = done ? "rgba(120,220,90,.45)" : "rgba(240,160,32,.5)";
    g.shadowBlur = 10;
    g.fillText(txt, W / 2, H * 0.74);
    g.shadowBlur = 0;
    if (!done) {
      const f = Math.max(0, Math.min(1, S.opened / Math.max(1, S.need)));
      g.fillStyle = "rgba(240,228,207,.15)";
      g.fillRect(W * 0.1, H * 0.88, W * 0.8, H * 0.04);
      g.fillStyle = AMB;
      g.fillRect(W * 0.1, H * 0.88, W * 0.8 * f, H * 0.04);
    }
  }
  function drawM56(m) {
    const { g, cv } = m, W = cv.width, H = cv.height;
    g.fillStyle = "#050404";
    g.fillRect(0, 0, W, H);
    g.fillStyle = "rgba(240,228,207,.05)";
    for (let y = 0; y < H; y += 6) g.fillRect(0, y, W, 2);
    g.textAlign = "left";
    g.textBaseline = "alphabetic";
    stretch(g);
    g.font = FONT(800, dvd.h * 0.95);
    const col = "hsl(" + Math.round(dvd.hue) + ",85%,58%)";
    g.save();
    g.shadowColor = col;
    g.shadowBlur = 12;
    g.fillStyle = col;
    g.fillText("ОК-ПОК", dvd.x, dvd.y + dvd.h * 0.82);
    g.restore();
    if (S.flash > 0) {
      g.save();
      g.globalAlpha = Math.min(1, S.flash * 2);
      g.fillStyle = "rgba(255,240,200,.35)";
      g.fillRect(0, 0, W, H);
      g.textAlign = "center";
      g.fillStyle = "#fff";
      g.font = FONT(800, H * 0.5);
      g.shadowColor = AMB;
      g.shadowBlur = 20;
      g.fillText("КУТ!", W / 2, H * 0.68);
      g.restore();
    }
  }
  function drawM7(m) {
    const { g, cv } = m, W = cv.width, H = cv.height, ph = phaseNow();
    g.fillStyle = "#0e0907";
    g.fillRect(0, 0, W, H);
    g.textAlign = "left";
    g.textBaseline = "alphabetic";
    stretch(g);
    g.fillStyle = AMB;
    g.font = FONT(800, W * 0.15);
    g.fillText("ТРЕКІНГ", W * 0.08, H * 0.1);
    const rows = [["Відправник", "чат"], ["Отримувач", "Філіп"]];
    let y = H * 0.2;
    for (const [a, b] of rows) {
      g.fillStyle = "rgba(240,228,207,.55)";
      g.font = FONT(500, W * 0.09);
      g.fillText(a, W * 0.08, y);
      g.fillStyle = PAPER;
      g.font = FONT(800, W * 0.15);
      g.fillText(b, W * 0.08, y + W * 0.15);
      y += H * 0.19;
    }
    g.fillStyle = "rgba(240,228,207,.55)";
    g.font = FONT(500, W * 0.09);
    g.fillText("Статус", W * 0.08, y);
    const col = ph === 2 ? "#9ee07a" : AMB, st = SEG[ph];
    const px = fit(g, st, W * 0.84, W * 0.17, 800);
    g.font = FONT(800, px);
    g.fillStyle = col;
    g.fillText(st, W * 0.08, y + W * 0.17);
    const bx = W * 0.08, bw = W * 0.84, by = H * 0.86, bh = H * 0.045;
    const frac = ph === 2 ? 1 : ph === 1 ? 0.8 + 0.2 * Math.min(1, S.opened / Math.max(1, S.need)) : 0.35 + 0.25 * ((Math.sin(S.t * 0.4) + 1) / 2);
    g.fillStyle = "rgba(240,228,207,.15)";
    rrect(g, bx, by, bw, bh, bh / 2);
    g.fill();
    g.fillStyle = col;
    rrect(g, bx, by, Math.max(bh, bw * frac), bh, bh / 2);
    g.fill();
  }
  const DRAW = { M1: drawM1, M2: drawM2, M3: drawM3, M4: drawM4, M56: drawM56, M7: drawM7 };
  function redraw() {
    for (const k in DRAW) {
      const m = mons[k];
      DRAW[k](m);
      m.tex.needsUpdate = true;
    }
  }
  function stepDvd(dt) {
    const m = mons.M56, W = m.cv.width, H = m.cv.height;
    dvd.h = H * 0.26;
    dvd.w = dvd.h * 3.1;
    const sc = W / 528;
    let sx = dvd.vx * sc, sy = dvd.vy * sc;
    dvd.x += sx * dt;
    dvd.y += sy * dt;
    let bx = false, by = false;
    if (dvd.x < 0) {
      dvd.x = 0;
      dvd.vx = Math.abs(dvd.vx);
      bx = true;
    } else if (dvd.x + dvd.w > W) {
      dvd.x = W - dvd.w;
      dvd.vx = -Math.abs(dvd.vx);
      bx = true;
    }
    if (dvd.y < 0) {
      dvd.y = 0;
      dvd.vy = Math.abs(dvd.vy);
      by = true;
    } else if (dvd.y + dvd.h > H) {
      dvd.y = H - dvd.h;
      dvd.vy = -Math.abs(dvd.vy);
      by = true;
    }
    if (bx || by) dvd.hue = (dvd.hue + 47 + Math.random() * 60) % 360;
    if (bx && by) S.flash = 1.2;
  }
  return {
    update(dt, now) {
      dt = Number.isFinite(dt) ? Math.min(Math.max(dt, 0), 0.1) : 0.016;
      S.t += dt;
      S.acc += dt;
      if (S.flash > 0) S.flash = Math.max(0, S.flash - dt);
      if (S.scroll > 0) S.scroll = Math.max(0, S.scroll - dt * 3);
      stepDvd(dt);
      if (S.acc >= RATE) {
        S.acc = 0;
        redraw();
      }
    },
    push(nick, text) {
      let w = clampStr(text, 40).replace(/^!?вітаю\s*/i, "");
      if (!w) w = "вітає";
      S.chat.push({ nick: clampStr(nick, 24) || "гість", word: w });
      if (S.chat.length > 24) S.chat.shift();
      S.scroll = 1;
    },
    setStats(o = {}) {
      if (Number.isFinite(o.opened)) S.opened = o.opened;
      if (Number.isFinite(o.need) && o.need > 0) S.need = o.need;
      if (Number.isFinite(o.greets)) S.greets = o.greets;
      if (o.phase !== void 0 && o.phase !== null) {
        const p = typeof o.phase === "number" ? o.phase : /відкр|open/i.test(o.phase) ? 2 : /місці|arriv|here/i.test(o.phase) ? 1 : 0;
        S.phase = Math.max(0, Math.min(2, p | 0));
      }
    },
    dispose() {
      scene.remove(group);
      for (const k in mons) {
        const m = mons[k];
        m.tex.dispose();
        m.mat.dispose();
        m.geo.dispose();
      }
    },
    _state: S,
    _mons: mons
  };
}
export {
  createMonitors
};
