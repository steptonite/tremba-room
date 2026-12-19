function initDemo() {
  const onLine = window.__onLine;
  if (!onLine) return;
  const NICKS = ["kava_z_molokom", "lis_na_dakhu", "marta_ptashka", "sonyashnyk", "teplyi_vovk", "ihor_bas", "dzyga_17", "yasya_pyrizhok", "bilyi_kit", "oleh_ruda", "nichna_sova", "taras_drum"];
  const LINES = ["привіт усім", "ахах", "о, це ж студія", "гарно вийшло", "Філе, привіт!", "де Нейтан?", "круто", "лол", "чекаю подарунок", "звук норм", "хто з Києва?", "ну нарешті", "+", "го далі", "оце так"];
  const WISH = ["З Новим роком, Філе! Здоровʼя і сил!", "Філе, з Новим роком! Мирного неба і крутих стрімів", "Вітаю! Щоб усе вдавалось, друже", "З Новим роком! Треба частіше стрімити"];
  const COL = ["#E8A33D", "#5DB7DE", "#9ACD32", "#FF7F7F", "#C59BFF", "#4FD1A5", "#F2C94C"];
  const pick = (a) => a[Math.floor(Math.random() * a.length)];
  const emotes = () => {
    try {
      return [...window.__EMN.keys()];
    } catch {
      return [];
    }
  };
  let n = 0, paused = false, phaseTxt = "старт";
  function send(login, text, mod2) {
    n++;
    const col = COL[(login.length + login.charCodeAt(0)) % COL.length];
    const tags = "@badges=" + (mod2 ? "moderator/1" : "") + ";color=" + col + ";display-name=" + login + ";id=demo" + n + (mod2 ? ";mod=1" : "");
    onLine(tags + " :" + login + "!" + login + "@" + login + ".tmi.twitch.tv PRIVMSG #demo :" + text);
  }
  const chatter = () => {
    const e = emotes(), r = Math.random();
    const t = r < 0.3 && e.length ? pick(e) + " " + pick(e) : r < 0.55 && e.length ? pick(LINES) + " " + pick(e) : pick(LINES);
    send(pick(NICKS), t, false);
  };
  (function loop() {
    if (!paused) chatter();
    setTimeout(loop, 1500 + Math.random() * 2500);
  })();
  const css = document.createElement("style");
  css.textContent = `#demoCap{position:fixed;left:12px;top:12px;z-index:9500;font:600 13px/1.3 Fixel,system-ui,sans-serif;color:#f4efe6;background:rgba(18,16,14,.72);border:1px solid rgba(255,255,255,.12);border-radius:10px;padding:7px 11px;pointer-events:none;max-width:70vw}
#demoCap b{color:#E8A33D}
#demoBar{position:fixed;left:50%;bottom:calc(86px + env(safe-area-inset-bottom));transform:translateX(-50%);display:flex;gap:6px;align-items:center;background:rgba(30,20,14,.5);border:1px solid rgba(240,228,207,.12);backdrop-filter:blur(16px) saturate(1.15);-webkit-backdrop-filter:blur(16px) saturate(1.15);border-radius:26px;padding:6px 8px;width:min(560px,94vw);z-index:9500;box-shadow:0 8px 30px rgba(0,0,0,.28)}
#demoBar input[type=text]{flex:1;min-width:0;font:16px Fixel,system-ui,sans-serif;color:#f4efe6;background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.14);border-radius:999px;padding:8px 14px;outline:none}
#demoBar label{font:12px Fixel,system-ui,sans-serif;color:#cfc6b8;display:flex;align-items:center;gap:4px;white-space:nowrap}
#demoBar button{font:600 13px Fixel,system-ui,sans-serif;color:#1a1612;background:#E8A33D;border:0;border-radius:999px;padding:8px 14px;cursor:pointer}
#demoBar button.off{background:#5b544b;color:#f4efe6}
#demoBar button:active{opacity:.8}`;
  document.head.appendChild(css);
  const cap = document.createElement("div");
  cap.id = "demoCap";
  document.body.appendChild(cap);
  const bar = document.createElement("div");
  bar.id = "demoBar";
  bar.innerHTML = '<input type="text" id="demoIn" placeholder="напиши команду, напр. !відкрити" autocomplete="off" enterkeyhint="send"><label><input type="checkbox" id="demoMod" checked>модер</label><button id="demoGo">Надіслати</button><button id="demoPause" class="off">Пауза</button>';
  document.body.appendChild(bar);
  const inp = bar.querySelector("#demoIn"), mod = bar.querySelector("#demoMod"), bP = bar.querySelector("#demoPause");
  ["keydown", "keyup", "keypress"].forEach((ev) => bar.addEventListener(ev, (e) => e.stopPropagation()));
  ["pointerdown", "mousedown", "touchstart", "wheel"].forEach((ev) => bar.addEventListener(ev, (e) => e.stopPropagation(), { passive: true }));
  const fire = () => {
    const t = inp.value.trim();
    if (!t) return;
    send("glyadach_1", t, mod.checked);
    inp.value = "";
  };
  inp.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      fire();
    }
  });
  bar.querySelector("#demoGo").addEventListener("click", fire);
  bP.addEventListener("click", () => {
    paused = !paused;
    bP.textContent = paused ? "Далі" : "Пауза";
    bP.classList.toggle("off", !paused);
    draw();
  });
  function draw() {
    cap.innerHTML = "демо" + (paused ? " · <b>пауза</b>" : "") + " · зараз: <b>" + phaseTxt + "</b>";
  }
  const gs = () => {
    try {
      return window.__gift && window.__gift.state();
    } catch {
      return null;
    }
  };
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const wait = async (ms) => {
    let t = 0;
    while (t < ms) {
      await sleep(250);
      if (!paused) t += 250;
    }
  };
  const step = async (txt, fn, ms) => {
    phaseTxt = txt;
    draw();
    if (fn) fn();
    await wait(ms);
  };
  async function scenario() {
    for (let i = 0; i < 40; i++) {
      const g = window.__start;
      if (!g || !g.active) break;
      await step("!старт (" + Math.min(g.count() + 1, g.need) + " з " + g.need + " лампочок)", () => send(NICKS[i % NICKS.length] + (i >= NICKS.length ? "_" + i : ""), i % 4 === 3 ? "старт!!" : "!старт", false), 1800);
    }
    await step("кімната відкривається", null, 9e3);
    await step("звичайний чат", null, 6e3);
    for (let i = 0; i < 10; i++) {
      const s = gs();
      if (s && s.phase && s.phase !== "closed") break;
      const need = s && s.need || 5, have = s && s.count || 0;
      await step("!відкрити (" + Math.min(have + 1, need) + " з " + need + ")", () => send(NICKS[i % NICKS.length], i === 1 ? "!відкрити Філе, тримай!" : "!відкрити", false), 3500);
    }
    phaseTxt = "подарунок відкривається";
    draw();
    for (let t = 0; t < 160; t++) {
      const s = gs();
      if (!s || s.phase === "wall") break;
      await wait(250);
    }
    await wait(2e3);
    for (let i = 0; i < 3; i++) await step("!вітаю (" + (i + 1) + " з 3)", () => send(NICKS[(i + 4) % NICKS.length], "!вітаю " + WISH[i % WISH.length], false), 5e3);
    await step("!листівка " + NICKS[4], () => send(NICKS[7], "!листівка " + NICKS[4], false), 9e3);
    await step("!нейтан", () => send(NICKS[2], "!нейтан", false), 14e3);
    await step("модер: !кам2", () => send("glyadach_1", "!кам2", true), 6e3);
    await step("модер: !фокус чат", () => send("glyadach_1", "!фокус чат", true), 6e3);
    await step("модер: !дрон вкл", () => send("glyadach_1", "!дрон вкл", true), 3e3);
    for (let i = 0; i < 3; i++) await step("глядачі: !диван", () => send(NICKS[(i + 8) % NICKS.length], "!диван", false), 1500);
    await step("рух за голосами", null, 7e3);
    await step("модер: !дрон викл", () => send("glyadach_1", "!дрон викл", true), 3e3);
    await step("модер: !авто", () => send("glyadach_1", "!авто", true), 9e3);
    await step("модер: !аутро", () => send("glyadach_1", "!аутро", true), 1e4);
    await step("модер: !чат", () => send("glyadach_1", "!чат", true), 6e3);
    await step("скидання подарунка", () => {
      try {
        window.__gift && window.__gift.reset && window.__gift.reset();
        window.__gift && window.__gift.start && window.__gift.start();
      } catch {
      }
    }, 4e3);
    scenario();
  }
  draw();
  setTimeout(scenario, 4e3);
  window.__demo = { send, pause: (v) => {
    paused = v !== false;
    draw();
  }, phase: () => phaseTxt };
}
export {
  initDemo
};
