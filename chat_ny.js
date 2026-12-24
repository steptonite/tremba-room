const norm = (s) => String(s || "").toLowerCase().replace(/[ʼ’`´']/g, "'").replace(/\s+/g, " ").trim();
const BAD = /(https?:|www\.|\.com|\.ua|\.ru|t\.me|х[уі]й|хуй|бл[яє]|пізд|єб[аи]|ебать|сука|ньому|нахуй|fuck|shit|cunt)/i;
const KAMD = { "ліво": "left", "вліво": "left", left: "left", "право": "right", "вправо": "right", right: "right", "вгору": "up", up: "up", "вниз": "down", down: "down", "ближче": "in", in: "in", closer: "in", "далі": "out", out: "out", far: "out" };
function parseKam(text) {
  const [cmd, d, num, ...more] = norm(String(text || "").replace(/[\u{E0000}\u200B-\u200D\uFEFF]/gu, "")).split(" ");
  if (cmd !== "!кам" && cmd !== "!cam") return null;
  const dir = Object.prototype.hasOwnProperty.call(KAMD, d || "") ? KAMD[d] : null;
  if (!dir || more.length || num !== void 0 && !/^\d{1,3}$/.test(num) || num !== void 0 && +num === 0) return { err: "невідомий аргумент" };
  const move = dir === "in" || dir === "out";
  return { dir, val: num === void 0 ? move ? 0.5 : 15 : move ? Math.min(30, +num) / 10 : Math.min(90, +num) };
}
const KAM_FREE = /^!((кам|cam)[1-9]|авто|auto|аутро|outro|чат|chat|фокус|focus|вліво|left|вправо|right|вперед|forward|назад|back|вгору|up|вниз|down|екран|screen|вікно|window|диван|sofa)$/;
function initChatNy(ctx) {
  if (window.__chatNy) return;
  const qs = ctx.qs, T = () => performance.now(), log = [];
  const snow = /* @__PURE__ */ new Map(), ballLast = /* @__PURE__ */ new Map(), ballQ = [], camVotes = /* @__PURE__ */ new Map(), memLast = /* @__PURE__ */ new Map(), memQ = [];
  let lastKam = -1e9;
  let lastBall = 0, lastCam = 0, camTimer = 0, level = 0, memShowing = null, snowTimer = 0, fixed = null;
  const rec = (cmd, nick, ok, note) => {
    log.push({ t: Math.round(T()), cmd, nick, ok, note });
    if (log.length > 200) log.shift();
  };
  const css = document.createElement("style");
  css.textContent = "#memo{position:fixed;left:50%;top:38%;transform:translate(-50%,-50%);width:min(72vw,900px);text-align:center;z-index:12;pointer-events:none;opacity:0;transition:opacity 2.4s ease;font-family:Fixel,system-ui,sans-serif;color:#f6ecd9;text-shadow:0 2px 18px rgba(0,0,0,.7)}#memo.on{opacity:1}#memo b{display:block;font-size:clamp(20px,3.6vw,52px);font-weight:700;line-height:1.25}#memo i{display:block;margin-top:.7em;font-style:normal;font-size:clamp(13px,1.8vw,26px);color:#e9a23b}";
  document.head.appendChild(css);
  const memo = document.createElement("div");
  memo.id = "memo";
  memo.innerHTML = "<b></b><i></i>";
  document.body.appendChild(memo);
  const memTick = () => {
    if (memShowing || !memQ.length) return;
    const m = memQ.shift();
    memShowing = m;
    memo.firstChild.textContent = "«" + m.text + "»";
    memo.lastChild.textContent = "— " + m.nick + (m.example ? " (приклад)" : "");
    memo.classList.add("on");
    setTimeout(() => {
      memo.classList.remove("on");
      setTimeout(() => {
        memShowing = null;
        memTick();
      }, 2600);
    }, 8e3);
  };
  const hideMem = () => {
    memQ.length = 0;
    memo.classList.remove("on");
    setTimeout(() => {
      memShowing = null;
    }, 2600);
  };
  const snowLevel = () => {
    const t = T();
    for (const [k, v] of snow) if (t - v > 9e4) snow.delete(k);
    if (fixed !== null) return fixed;
    const n = snow.size;
    return n >= 15 ? 3 : n >= 5 ? 2 : n >= 1 ? 1 : 0;
  };
  const snowApply = (cmd) => {
    const l = snowLevel();
    const M = window.__ny;
    if (cmd === true && l > 0 && M && M.melting && M.melting()) {
      M.cancelMelt();
      level = -1;
    }
    if (l !== level) {
      level = l;
      try {
        window.__ny && window.__ny.set && window.__ny.set(l);
      } catch {
      }
    }
    if (l === 0 && snowTimer) {
      clearInterval(snowTimer);
      snowTimer = 0;
    }
  };
  const ballPump = () => {
    const t = T();
    if (ballQ.length && t - lastBall >= 700) {
      const b = ballQ.shift();
      lastBall = t;
      try {
        window.__ny && window.__ny.throwBall && window.__ny.throwBall(b.nick, b.color);
      } catch {
      }
    }
    if (ballQ.length) setTimeout(ballPump, 750);
  };
  const colorOf = (tags, nick) => {
    const c = tags && tags.color;
    if (c && /^#?[0-9a-f]{6}$/i.test(c)) return c[0] === "#" ? c : "#" + c;
    let h = 0;
    for (const ch of nick) h = h * 31 + ch.charCodeAt(0) >>> 0;
    return "hsl(" + h % 360 + ",70%,62%)";
  };
  const camGo = () => {
    camTimer = 0;
    const cnt = {};
    let best = null, bn = 0;
    for (const v of camVotes.values()) {
      cnt[v] = (cnt[v] || 0) + 1;
      if (cnt[v] > bn) {
        bn = cnt[v];
        best = v;
      }
    }
    camVotes.clear();
    if (!best) return;
    const t = T();
    if (t - lastCam < 2e4) {
      rec("камера", "-", false, "частіше ніж раз на 20 с");
      return;
    }
    lastCam = t;
    camPlay(best);
  };
  const camPlay = (best, still) => {
    try {
      if (/^m[1-6]$/.test(best)) {
        const M2 = window.__camMode;
        if (!M2) return;
        const n = +best[1], prev = M2.get();
        M2.set(n, { chat: true });
        clearTimeout(camPlay.back);
        camPlay.back = setTimeout(() => {
          try {
            if (M2.get() === n) M2.set(prev && prev !== n ? prev : 1);
          } catch {
          }
        }, 45e3);
        return;
      }
      const M = window.__camMode;
      if (M && M.soft && M.soft()) M.set(1, { silent: true });
      if (still && window.__kamStop && window.__kamStop.misce && window.__kamStop.misce(best)) return;
      window.__polit && window.__polit.play(best, { force: true });
    } catch {
    }
  };
  const camVote = (nick, name) => {
    const t = T();
    if (t - lastCam < 2e4 && !camTimer) {
      rec("камера", nick, false, "кулдаун 20 с");
      return;
    }
    camVotes.set(nick, name);
    if (!camTimer) camTimer = setTimeout(camGo, 1e4);
  };
  const CAMS = { диван: "dyvan", стіл: "stil", стол: "stil", стелаж: "stelazh", двері: "dveri", екран: "ekran", проєктор: "ekran", проектор: "ekran", кімната: "kimnata", комната: "kimnata", нейтан: "m3", пес: "m3", очима: "m4", "очима нейтана": "m4" };
  const REZH = { "1": 1, вільно: 1, "2": 2, обліт: 2, "3": 3, нейтан: 3, "4": 4, очима: 4, "5": 5, плавний: 5, плавно: 5, "6": 6, загальний: 6, "7": 7, оберт: 7, навколо: 7, "орбіта": 7, "360": 7 };
  const handle = (login, text, tags, isMod) => {
    const nick = String(login || "?"), msg = norm(text);
    if (msg[0] !== "!") return;
    const [cmd0, ...rest] = msg.split(" "), arg = rest.join(" "), cmd = cmd0.replace(/ʼ/g, "'");
    const N = window.__ny, Y = window.__neytan;
    const canCam = isMod || !!(tags && tags._test);
    if (canCam && KAM_FREE.test(cmd)) {
      try {
        window.__camMode && window.__camMode.release && window.__camMode.release();
      } catch {
      }
    }
    const kam = qs.get("camcmd") === "0" ? null : parseKam(text);
    if (kam && !window.__kamStop) {
      if (!canCam) {
        rec("!кам", nick, false, "лише модератор");
        return;
      }
      if (kam.err) {
        rec("!кам", nick, false, kam.err + ": " + arg);
        return;
      }
      const M = window.__camMode;
      if (!M || !M.nudge) {
        rec("!кам", nick, false, "__camMode нема");
        return;
      }
      const nw = T();
      if (!(tags && tags._test) && nw - lastKam < 1e3) {
        rec("!кам", nick, false, "кулдаун 1 с");
        return;
      }
      lastKam = nw;
      clearTimeout(camPlay.back);
      const ok = M.nudge(kam.dir, kam.val);
      rec("!кам " + arg, nick, !!ok, kam.dir + " " + kam.val);
      return;
    }
    if ((cmd === "!сніг" || cmd === "!снег") && /^(назавжди|навсегда|forever|[0-9]|[1-9][0-9]|100|рівень [0-3]|уровень [0-3]|авто|auto)$/.test(arg)) return;
    if (cmd === "!нейтан" && /^(диван|крісло|кресло|стрибай|прыгай)$/.test(arg)) return;
    if ((cmd === "!сніг" || cmd === "!снег") && /^(вікно|окно|зверху|сверху)$/.test(arg)) return;
    if (cmd === "!сніг" || cmd === "!снег") {
      if (arg === "стоп" || arg === "stop") {
        if (!isMod) {
          rec(cmd, nick, false, "лише модератор");
          return;
        }
        snow.clear();
        fixed = null;
        snowApply();
        rec(cmd + " стоп", nick, true, "рівень 0");
        return;
      }
      snow.set(nick.toLowerCase(), T());
      snowApply(true);
      if (!snowTimer) snowTimer = setInterval(snowApply, 3e3);
      rec(cmd, nick, true, "різних ніків " + snow.size + " -> рівень " + level + (N && N.set ? "" : " (__ny нема)"));
      return;
    }
    if (cmd === "!сніжка" || cmd === "!снежка") {
      const k = nick.toLowerCase(), t = T();
      if (!(tags && tags._test) && t - (ballLast.get(k) || -1e9) < 2e4) {
        rec(cmd, nick, false, "кулдаун ніка 20 с");
        return;
      }
      if (ballQ.length >= 12) {
        rec(cmd, nick, false, "черга повна");
        return;
      }
      if (ballLast.size > 400) {
        for (const [kk, vv] of ballLast) if (t - vv > 2e4) ballLast.delete(kk);
      }
      if (ballQ.length >= 12) {
        rec(cmd, nick, false, "черга сніжок повна (12)");
        return;
      }
      ballLast.set(k, t);
      ballQ.push({ nick, color: colorOf(tags, nick) });
      ballPump();
      rec(cmd, nick, true, "у черзі " + ballQ.length + (N && N.throwBall ? "" : " (__ny нема)"));
      return;
    }
    if (cmd === "!нейтан" && arg === "геть") return;
    if (cmd === "!нейтан") {
      if (!Y) {
        rec(cmd, nick, false, "__neytan нема");
        return;
      }
      try {
        if (arg === "сидіти" || arg === "сидеть") (Y.sit || Y.cmd && ((...a) => Y.cmd("sit", ...a)) || (() => {
        })).call(Y, nick);
        else if (arg === "бігай" || arg === "бегай") (Y.run || Y.cmd && ((...a) => Y.cmd("run", ...a)) || (() => {
        })).call(Y, nick);
        else if (arg === "струсись" || arg === "струсися") (Y.shake || Y.cmd && ((...a) => Y.cmd("shake", ...a)) || (() => {
        })).call(Y, nick);
        else Y.come && Y.come(nick);
        rec(cmd + (arg ? " " + arg : ""), nick, true, "");
      } catch (e) {
        rec(cmd, nick, false, "помилка " + e.message);
      }
      return;
    }
    if (cmd === "!режим") {
      if (!isMod) {
        rec(cmd, nick, false, "лише модератор");
        return;
      }
      const n = REZH[arg];
      const M = window.__camMode;
      if (!n || !M) {
        rec(cmd, nick, false, "невідомий режим: " + arg);
        return;
      }
      clearTimeout(camPlay.back);
      if (M.set(n, { chat: true }) !== false) window.__zber && window.__zber.val({ p: "cam" }, n);
      rec(cmd + " " + arg, nick, true, "режим " + n);
      return;
    }
    if (cmd === "!камера" || cmd === "!обліт" || cmd === "!облет") {
      if (!window.__polit) {
        rec(cmd, nick, false, "__polit нема");
        return;
      }
      const name = cmd === "!камера" ? CAMS[arg] : "kimnata";
      if (!name) {
        rec(cmd, nick, false, "невідома камера: " + arg);
        return;
      }
      if (!isMod && !(tags && tags._test)) {
        rec(cmd, nick, false, "лише модератор");
        return;
      }
      if (!(tags && tags._test)) {
        const nw = T();
        if (nw - (camPlay.lastMod || -1e9) < 2e3) {
          rec(cmd, nick, false, "дубль <2 с");
          return;
        }
        camPlay.lastMod = nw;
      }
      camPlay(name, cmd === "!камера");
      rec(cmd + (arg ? " " + arg : ""), nick, true, "модер: одразу " + name);
      return;
    }
    if (cmd === "!стоп") {
      if (!isMod) {
        rec(cmd, nick, false, "лише модератор");
        return;
      }
      try {
        window.__polit && window.__polit.stop();
      } catch {
      }
      ballQ.length = 0;
      rec(cmd, nick, true, "обліт зупинено");
      return;
    }
    if (cmd === "!пам'ятаю" || cmd === "!памятаю" || cmd === "!пам’ятаю") {
      if (qs.get("mem") !== "1") {
        rec(cmd, nick, false, "вимкнено (20.12), лише ?mem=1");
        return;
      }
      const tx = String(text).replace(/^\s*\S+\s*/, "").replace(/\s+/g, " ").trim(), k = nick.toLowerCase(), t = T();
      if (!tx) {
        rec(cmd, nick, false, "порожньо");
        return;
      }
      if (tx.length > 120) {
        rec(cmd, nick, false, ">120 символів");
        return;
      }
      if (BAD.test(tx)) {
        rec(cmd, nick, false, "посилання/мат");
        return;
      }
      if (!(tags && tags._test) && t - (memLast.get(k) || -1e9) < 6e4) {
        rec(cmd, nick, false, "кулдаун ніка 60 с");
        return;
      }
      if (memQ.length >= 20) {
        rec(cmd, nick, false, "черга 20");
        return;
      }
      if (memLast.size > 400) {
        for (const [kk, vv] of memLast) if (t - vv > 6e4) memLast.delete(kk);
      }
      memLast.set(k, t);
      memQ.push({ nick, text: tx });
      memTick();
      rec(cmd, nick, true, "у черзі " + memQ.length);
      return;
    }
    if (cmd === "!сховати") {
      if (!isMod) {
        rec(cmd, nick, false, "лише модератор");
        return;
      }
      hideMem();
      rec(cmd, nick, true, "");
      return;
    }
  };
  (window.__chatHooks = window.__chatHooks || []).push(handle);
  if (qs.get("emglob") !== "0") import("./emouty_global.js?v=1").then((m) => m.initEmoutyGlobal()).catch((e) => console.warn("emouty_global", e));
  setTimeout(() => {
    try {
      window.__ny && window.__ny.warm && window.__ny.warm();
    } catch {
    }
  }, 12e3);
  window.__chatNy = {
    /* kom2 */
    clear: () => {
      snow.clear();
      fixed = null;
      level = 0;
      if (snowTimer) {
        clearInterval(snowTimer);
        snowTimer = 0;
      }
    },
    fix: (n) => {
      fixed = n == null ? null : Math.max(0, Math.min(3, Math.round(+n) || 0));
      snowApply(n != null);
      if (fixed && !snowTimer) snowTimer = setInterval(snowApply, 3e3);
      return level;
    },
    q: () => ({ ball: ballQ.length, mem: memQ.length, cam: camVotes.size, snow: snow.size, ballLast: ballLast.size, memLast: memLast.size }),
    handle,
    log: () => log.slice(),
    say: (n, t, mod) => handle(n, t, {}, !!mod),
    memo: (n, t) => {
      memQ.push({ nick: n, text: t });
      memTick();
    }
  };
  if (qs.get("sim") === "2") {
    const nicks = ["sim_Ліза", "sim_Андрій", "sim_Оля", "sim_Макс", "sim_Тарас", "sim_Влад", "sim_Дана", "sim_Кіра", "sim_Гриць", "sim_Нога", "sim_Ясь", "sim_Марта", "sim_Єва", "sim_Борис", "sim_Рута", "sim_Ліда"];
    const EX = ["(приклад) Тут ми разом чекали на розіграш і сміялися до ночі.", "(приклад) Пам'ятаю, як диван скрипів під усіма одразу.", "(приклад) Той вечір з піснею про кота - найтепліший.", "(приклад) Як ти вперше показав кімнату і сказав: «це наш дім».", "(приклад) Чат, де всі писали одне слово в унісон.", "(приклад) Дощ за вікном і тихий стрім - ідеально.", "(приклад) Пам'ятаю, як вирішували, якого кольору буде графіті.", "(приклад) Новорічний стрім із гірляндою на моніторі."];
    const pool = ["!сніг", "!сніг", "!сніжка", "!нейтан", "!нейтан сидіти", "!нейтан бігай", "!нейтан струсись", "!камера диван", "!камера стіл", "!камера стелаж", "!камера двері", "!камера екран", "!камера кімната", "!обліт"];
    let mi = 0;
    setInterval(() => {
      const n = nicks[Math.floor(Math.random() * nicks.length)], r = Math.random();
      if (r < 0.12) {
        const tx = EX[mi++ % EX.length];
        handle(n, "!пам'ятаю " + tx, {}, false);
        const m = memQ[memQ.length - 1];
        if (m) m.example = true;
      } else handle(n, pool[Math.floor(Math.random() * pool.length)], {}, false);
    }, 2600);
  }
}
export {
  KAM_FREE,
  initChatNy,
  parseKam
};
