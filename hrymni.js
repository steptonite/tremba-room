const BOT = "streamelements";
const LIMITS = { queue: 6, stale: 4e4, gap: 600, person: 15e3, wait: 12e3, pending: 50, people: 200, recent: 3, big: 5e3, raffleDup: 12e4 };
const DUR = { roulette: 6e3, balance: 3500, raffle: 5e3, more: 3e3 };
const SPIN = 3500, ENTER = 450;
const NICK = "@?(?<nick>[\\p{L}\\p{N}_]{2,30})[,:]?";
const ONE = "@?[\\p{L}\\p{N}_]{2,30}";
const NAMES = `(?<names>${ONE}(?:(?:, ?| і | and )${ONE}){0,29})`;
const NUM = "(?:\\d{1,3}(?:[ ,]\\d{3})+|\\d+(?:[.,]\\d+)?[kк]?)";
const A = `(?<amount>${NUM})`, T = `(?<total>${NUM})`, P = "\\p{L}+";
const WL = "(?<res>виграв(?:\\(ла\\))?|виграла|програв(?:\\(ла\\))?|програла)";
const tpl = (kind, src, extra) => ({ kind, re: new RegExp("^" + src, "iu"), ...extra });
const TEMPLATES = [
  /* рулетка: стандартні англійські StreamElements */
  tpl("roulette", `${NICK} (?<res>won|lost) ${A} ${P} in (?:the )?roulette(?: and now (?:has|have) ${T})?`),
  tpl("roulette", `(?:PogChamp )?${NICK} went all[ -]in and (?<res>won)(?![\\p{L}]).{0,40}?now (?:has|have) ${T}`, { all: true }),
  tpl("roulette", `(?:PogChamp )?${NICK} went all[ -]in and (?<res>lost) every single one of their ${A}`, { all: true }),
  /* рулетка: СПРАВЖНІЙ формат каналу (спіймано 22.12: "sp1v1e програє 1112 гримень у рулетку і наразі має 10008 гримень!"); "виграє" - та сама форма */
  tpl("roulette", `${NICK} (?<res>виграє|програє) ${A} ${P} (?:у|в) рулетку(?: (?:і|та) наразі має ${T})?`),
  /* ва-банк, спіймано 22.12 09:23: "PogChamp X ставить тупо все майно і виграє 32946 гримень PogChamp наразі має 65892 гримень"; програш - та сама форма (припущення) */
  tpl("roulette", `(?:PogChamp )?${NICK} ставить (?:тупо )?(?:все|усе)(?: майно)? (?:і|та) (?<res>виграє|програє|втрачає)(?: ${A} ${P})?(?:.{0,40}?наразі має ${T})?`, { all: true }),
  tpl("roulette", `${NICK} (?:йде|пішов|пішла) (?:ва-банк|все|усе).{0,40}?(?<res>виграє|програє)(?: ${A} ${P})?(?:.{0,40}?наразі має ${T})?`, { all: true }),
  /* рулетка: інші українські форми (припущення) */
  tpl("roulette", `${NICK} (?:пішов|пішла|поставив|поставила) (?:все|усе|ва-банк).{0,30}?${WL}(?:.{0,30}?(?:тепер|має|баланс)[^\\d]{0,20}${T})?`, { all: true }),
  tpl("roulette", `${NICK} ${WL} ${A} ${P} (?:у|в|на) рулет\\p{L}*(?:.{0,30}?(?:тепер|зараз|має|баланс)[^\\d]{0,20}${T})?`),
  tpl("roulette", `${NICK} ${WL} ${A} ${P},? (?:і|та) (?:тепер|зараз) має ${T}`),
  /* баланс: перший = опис команди !гримні з API каналу */
  tpl("balance", `${NICK} має ${T} ${P} та ранг (?<rank>\\d+(?:/\\d+)?)`),
  tpl("balance", `${NICK} has ${T} ${P} and is rank (?<rank>\\d+(?:/\\d+)?)`),
  tpl("balance", `${NICK} (?:твій )?баланс:? ${T} ${P}`),
  /* розіграш: старт (перший = приклад із чату) */
  tpl("raffleStart", `розіграш (?:на )?${A} ${P} (?:почався|розпочався|закінчиться)(?:.{0,30}?(?<sec>\\d+) сек)?`),
  tpl("raffleStart", `(?:почався|розпочався|стартував) (?:мульти-?)?(?:розіграш|лотерея) на ${A}(?:.{0,60}?(?<sec>\\d+) сек)?`),
  tpl("raffleStart", `(?:PogChamp )?(?:a )?(?:multi-?)?raffle (?:has )?(?:started|begun) for ${A} ${P}(?:.{0,40}?ends? in (?<sec>\\d+) sec)?`),
  /* розіграш: переможці */
  tpl("raffleWin", `${NAMES} (?:виграв|виграла|виграли) (?:по )?${A} ${P} (?:у|в) (?:розіграші|лотереї)`),
  tpl("raffleWin", `розіграш(?: на ${A} ${P})? (?:закінчився|завершився|завершено)[^\\p{L}]{1,4}(?:перемож\\p{L}*|виграв|виграли|переміг|перемогли):? ${NAMES}`),
  tpl("raffleWin", `(?=.*raffle)${NAMES} (?:has |have )?won (?:the raffle (?:and |for ))?${A} ${P}`),
  tpl("raffleWin", `(?:the )?(?:multi-?)?raffle (?:for ${A} ${P} )?has ended[^\\p{L}]{1,4}${NAMES} (?:each )?won`)
];
const CMD_ROULETTE = /^!(?:рулетка|gamble|казино|hektnrf|roulette|укрлетка) (all|allin|усе|все|ва-банк|\d{1,3}(?: \d{3})+|\d+(?:[.,]\d+)?[kк%]?)(?= |$)/iu;
function num(s) {
  if (s == null) return null;
  let t = String(s).replace(/ /g, "").toLowerCase();
  if (/^\d{1,3}(,\d{3})+$/.test(t)) t = t.replace(/,/g, "");
  const k = /[kк]$/.test(t);
  if (k) t = t.slice(0, -1);
  const v = Math.round(parseFloat(t.replace(",", ".")) * (k ? 1e3 : 1));
  return Number.isFinite(v) && v >= 0 && v <= 1e12 ? v : null;
}
const clean = (s) => String(s == null ? "" : s).slice(0, 600).replace(/^\u0001?ACTION |\u0001$/g, "").replace(/[\u{E0000}-\u{E007F}\u200B-\u200D\uFEFF]/gu, "").replace(/\s+/g, " ").trim();
function parse(login, text, tags) {
  const l = String(login || "").toLowerCase(), msg = clean(text);
  if (!l || !msg) return null;
  const shown = String(tags && tags["display-name"] || login).slice(0, 30);
  if (msg[0] === "!") {
    const c = CMD_ROULETTE.exec(msg);
    if (!c || l === BOT) return null;
    const raw = c[1].toLowerCase(), bet = /^(all|allin|усе|все|ва-банк)$/.test(raw) ? "all" : raw.endsWith("%") ? raw : num(raw);
    return bet == null || bet === 0 ? null : { type: "cmd", cmd: "roulette", login: l, nick: shown, bet };
  }
  if (l !== BOT) return null;
  const body = msg.replace(/^@([\p{L}\p{N}_]{2,30}),? (?=\1(?![\p{L}\p{N}_]))/iu, "");
  for (const t of TEMPLATES) {
    const m = t.re.exec(body);
    if (!m) continue;
    const g = m.groups || {};
    if (t.kind === "roulette") {
      const win = /^(won|вигра)/i.test(g.res), amount = num(g.amount), total = num(g.total);
      return { type: "roulette", nick: g.nick, win, amount, total, bet: t.all ? "all" : amount, all: !!t.all };
    }
    if (t.kind === "balance") {
      const total = num(g.total);
      return total == null ? null : { type: "balance", nick: g.nick, amount: total, rank: g.rank || null };
    }
    if (t.kind === "raffleStart") {
      const amount = num(g.amount);
      return amount == null ? null : { type: "raffle", phase: "start", amount, sec: g.sec ? +g.sec : null };
    }
    const winners = g.names.split(/, ?| і | and /u).map((s) => s.replace(/^@/, "")).filter(Boolean);
    return { type: "raffle", phase: "win", amount: num(g.amount), winners };
  }
  return null;
}
const C = { bg: "#17181b", bg2: "#1f2025", line: "#34363d", ink: "#ecebe7", dim: "#9b9a96", acc: "#ffb060", accInk: "#231507", lose: "#a7abb3" };
const SECT = 16, TAU = Math.PI * 2;
const fmt = (n) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, " ");
const ease = (t) => 1 - Math.pow(1 - Math.max(0, Math.min(1, t)), 3);
const isBig = (e) => e.type === "roulette" && e.win && (e.all || (e.amount || 0) >= LIMITS.big);
function create(opts = {}) {
  const FF = opts.ff || '"Fixel",system-ui,-apple-system,"Segoe UI",sans-serif';
  const clock = opts.now || (() => performance.now());
  const mkCanvas = opts.createCanvas || (() => document.createElement("canvas"));
  const q = [], recent = [], pending = /* @__PURE__ */ new Map(), lastBy = /* @__PURE__ */ new Map();
  let cur = null, gapUntil = 0, more = 0, moreT = 0, sinceMore = 0, raffle = null, ver = 1, drawn = 0, seq = 0, lastNow = 0, wheel = null, dead = false;
  const count = { accepted: 0, shown: 0, stale: 0, merged: 0, cooled: 0 };
  const remember = (ev) => {
    if (ev.type === "more") return;
    recent.unshift(ev);
    if (recent.length > LIMITS.recent) recent.length = LIMITS.recent;
    ver++;
  };
  function prune(now) {
    for (let i = q.length - 1; i >= 0; i--) if (now - q[i].t > LIMITS.stale) {
      q.splice(i, 1);
      count.stale++;
    }
    for (const [k, v] of pending) if (now - v.t > LIMITS.wait) pending.delete(k);
    for (const [k, t] of lastBy) if (now - t >= LIMITS.person) lastBy.delete(k);
    if (more && now - moreT > LIMITS.stale) more = 0;
  }
  function tick(now) {
    lastNow = now;
    prune(now);
    if (cur && now - cur.t0 >= cur.dur) {
      gapUntil = cur.t0 + cur.dur + LIMITS.gap;
      remember(cur.ev);
      cur = null;
      ver++;
    }
    if (cur || now < gapUntil) return;
    let ev = null;
    if (more && (!q.length || sinceMore >= 4)) {
      ev = { type: "more", n: more };
      more = 0;
      sinceMore = 0;
    } else if (q.length) {
      ev = q.shift();
      sinceMore++;
    }
    if (ev) {
      cur = { ev, t0: now, dur: DUR[ev.type], seed: ++seq };
      count.shown++;
      ver++;
    }
  }
  const merge = (ev, now) => {
    if (ev.type === "roulette") {
      more++;
      moreT = now;
    }
    count.merged++;
    remember(ev);
  };
  const vip = (e) => e.type === "raffle" || isBig(e);
  function enqueue(ev, now) {
    if (q.length >= LIMITS.queue) {
      let i = q.length - 1;
      while (i >= 0 && vip(q[i])) i--;
      if (!vip(ev) || i < 0) {
        merge(ev, now);
        return;
      }
      merge(q.splice(i, 1)[0], now);
    }
    if (!vip(ev)) {
      q.push(ev);
      return;
    }
    let j = 0;
    while (j < q.length && vip(q[j])) j++;
    q.splice(j, 0, ev);
  }
  function push(login, text, tags) {
    if (dead) return false;
    const ev = parse(login, text, tags);
    if (!ev) return false;
    const now = clock();
    tick(now);
    if (ev.type === "cmd") {
      pending.delete(ev.login);
      pending.set(ev.login, { bet: ev.bet, nick: ev.nick, t: now });
      if (pending.size > LIMITS.pending) pending.delete(pending.keys().next().value);
      return true;
    }
    if (ev.type === "raffle") {
      if (ev.phase === "start") {
        if (raffle && raffle.amount === ev.amount && now - raffle.t < LIMITS.raffleDup) return false;
        raffle = { amount: ev.amount, t: now };
      } else {
        if (ev.amount == null && raffle) ev.amount = raffle.amount;
        raffle = null;
      }
    } else {
      const key = ev.nick.toLowerCase();
      for (const [k, p] of pending) if (k === key || p.nick.toLowerCase() === key) {
        if (ev.type === "roulette") {
          if (ev.bet == null || p.bet === "all") ev.bet = p.bet;
          if (p.bet === "all") ev.all = true;
          pending.delete(k);
        }
        break;
      }
      if (lastBy.has(key) && !isBig(ev)) {
        count.cooled++;
        return false;
      }
      lastBy.set(key, now);
      if (lastBy.size > LIMITS.people) lastBy.delete(lastBy.keys().next().value);
    }
    ev.t = now;
    count.accepted++;
    enqueue(ev, now);
    ver++;
    tick(now);
    return true;
  }
  const moving = (now) => !!cur && now - cur.t0 < (cur.ev.type === "roulette" ? SPIN + ENTER : ENTER);
  function dirty(now = clock()) {
    if (dead) return false;
    tick(now);
    return ver !== drawn || moving(now);
  }
  const font = (g, w, s) => {
    g.font = `${w} ${Math.round(s)}px ${FF}`;
  };
  function txt(g, s, x, y, size, weight, color, maxW, align = "center") {
    s = String(s);
    let fs = size;
    font(g, weight, fs);
    if (maxW) {
      while (g.measureText(s).width > maxW && fs > size * 0.62) {
        fs -= 2;
        font(g, weight, fs);
      }
      if (g.measureText(s).width > maxW) {
        let a = Array.from(s);
        while (a.length > 1 && g.measureText(a.join("") + "…").width > maxW) a.pop();
        s = a.join("") + "…";
      }
    }
    g.fillStyle = color;
    g.textAlign = align;
    g.textBaseline = "alphabetic";
    g.fillText(s, x, y);
  }
  const pill = (g, x, y, w, h, r) => {
    g.beginPath();
    g.moveTo(x + r, y);
    g.arcTo(x + w, y, x + w, y + h, r);
    g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r);
    g.arcTo(x, y, x + w, y, r);
    g.closePath();
  };
  const tri = (g, x, y, s, up) => {
    g.beginPath();
    g.moveTo(x - s, y + (up ? s * 0.7 : -s * 0.7));
    g.lineTo(x + s, y + (up ? s * 0.7 : -s * 0.7));
    g.lineTo(x, y + (up ? -s * 0.8 : s * 0.8));
    g.closePath();
    g.fill();
  };
  function chip(g, s, cx, cy, size) {
    font(g, 700, size);
    const w = g.measureText(s).width + size * 1.6, h = size * 1.9;
    pill(g, cx - w / 2, cy - h / 2, w, h, h / 2);
    g.strokeStyle = C.acc;
    g.lineWidth = 2;
    g.stroke();
    txt(g, s, cx, cy + size * 0.35, size, 700, C.acc);
  }
  function wheelImg(R) {
    if (wheel && wheel.R === R) return wheel.cv;
    const cv = wheel && wheel.cv || mkCanvas(), S = Math.ceil(R * 2 + 8);
    cv.width = S;
    cv.height = S;
    const g = cv.getContext("2d"), c = S / 2, a = TAU / SECT;
    const disc = (r, fill) => {
      g.beginPath();
      g.arc(c, c, r, 0, TAU);
      g.fillStyle = fill;
      g.fill();
    };
    disc(R, "#3a2c20");
    disc(R * 0.955, "#101114");
    for (let i = 0; i < SECT; i++) {
      const a0 = i * a - a / 2, win = i % 2 === 0;
      g.beginPath();
      g.moveTo(c, c);
      g.arc(c, c, R * 0.84, a0, a0 + a);
      g.closePath();
      g.fillStyle = win ? C.acc : "#2a2c33";
      g.fill();
      g.strokeStyle = "#101114";
      g.lineWidth = 2;
      g.stroke();
      g.save();
      g.translate(c, c);
      g.rotate(i * a);
      g.strokeStyle = win ? C.accInk : C.lose;
      g.lineWidth = Math.max(2, R * 0.025);
      const x = R * 0.73, s = R * 0.042;
      g.beginPath();
      g.moveTo(x, -s);
      g.lineTo(x, s);
      if (win) {
        g.moveTo(x - s, 0);
        g.lineTo(x + s, 0);
      }
      g.stroke();
      g.restore();
    }
    disc(R * 0.5, "#1b1c20");
    g.beginPath();
    g.arc(c, c, R * 0.5, 0, TAU);
    g.strokeStyle = "#6b5138";
    g.lineWidth = 3;
    g.stroke();
    disc(R * 0.14, "#6b5138");
    disc(R * 0.07, C.acc);
    wheel = { R, cv };
    return cv;
  }
  function drawWheel(g, cx, cy, R, el, ev, seed) {
    const a = TAU / SECT, k = ease(el / SPIN), k2 = ease(el / (SPIN * 0.96));
    const sector = seed * 5 % (SECT / 2) * 2 + (ev.win ? 0 : 1);
    const rot = seed * 1.7 + k * TAU * 2.25, rel = sector * a - (1 - k2) * TAU * 4;
    const img = wheelImg(R);
    g.save();
    g.translate(cx, cy);
    g.rotate(rot);
    g.drawImage(img, -img.width / 2, -img.height / 2);
    g.restore();
    const fall = Math.max(0, Math.min(1, (el / SPIN - 0.6) / 0.32));
    const bounce = fall >= 1 ? 0 : Math.abs(Math.sin(fall * Math.PI * 3)) * (1 - fall) * 0.07;
    const rr = R * (0.9 - 0.27 * ease(fall) + bounce), ang = rot + rel, bx = cx + Math.cos(ang) * rr, by = cy + Math.sin(ang) * rr, br = R * 0.062;
    g.beginPath();
    g.arc(bx + 2, by + 3, br, 0, TAU);
    g.fillStyle = "rgba(0,0,0,.5)";
    g.fill();
    g.beginPath();
    g.arc(bx, by, br, 0, TAU);
    g.fillStyle = "#fbf6ee";
    g.fill();
    g.strokeStyle = "#101114";
    g.lineWidth = 2;
    g.stroke();
    return { sector, angle: ang };
  }
  function verdict(g, cx, y, W, win) {
    const s = win ? "ВИГРАШ" : "ПРОГРАШ", fs = W * 0.075;
    font(g, 800, fs);
    const w = g.measureText(s).width + fs * 3, h = fs * 1.85, x = cx - w / 2;
    pill(g, x, y - h / 2, w, h, 10);
    if (win) {
      g.fillStyle = C.acc;
      g.fill();
    } else {
      g.strokeStyle = C.lose;
      g.lineWidth = 2.5;
      g.setLineDash([7, 5]);
      g.stroke();
      g.setLineDash([]);
    }
    g.fillStyle = win ? C.accInk : C.lose;
    tri(g, x + fs * 0.95, y, fs * 0.36, win);
    txt(g, s, cx + fs * 0.55, y + fs * 0.36, fs, 800, win ? C.accInk : C.lose);
  }
  const betText = (b) => b === "all" ? "ставка: все" : typeof b === "string" ? "ставка " + b : b != null ? "ставка " + fmt(b) : "крутить";
  function paintRoulette(g, W, H, M, el, ev, seed) {
    const cx = W / 2, max = W - M * 2;
    txt(g, ev.nick, cx, H * 0.165, W * 0.1, 700, C.ink, max);
    txt(g, "рулетка", cx, H * 0.215, W * 0.055, 500, C.dim);
    drawWheel(g, cx, H * 0.455, Math.round((W - M * 2) / 2), Math.min(el, SPIN), ev, seed);
    if (el < SPIN) {
      txt(g, betText(ev.bet), cx, H * 0.79, W * 0.085, 600, C.ink, max);
      return;
    }
    g.globalAlpha = ease((el - SPIN) / ENTER);
    verdict(g, cx, H * 0.715, W, ev.win);
    const sum = ev.amount != null ? (ev.win ? "+" : "−") + fmt(ev.amount) : ev.win ? "все пішло в плюс" : "все";
    txt(g, sum, cx, H * 0.83, ev.amount != null ? W * 0.17 : W * 0.08, 800, ev.win ? C.acc : C.lose, max);
    const tail = ev.total != null ? "тепер " + fmt(ev.total) + " гримень" : ev.amount != null ? "гримень" : "";
    txt(g, tail, cx, H * 0.89, W * 0.058, 500, C.dim, max);
    g.globalAlpha = 1;
  }
  function paintBalance(g, W, H, M, ev) {
    const cx = W / 2, max = W - M * 2;
    txt(g, ev.nick, cx, H * 0.3, W * 0.1, 700, C.ink, max);
    txt(g, "має", cx, H * 0.37, W * 0.06, 500, C.dim);
    txt(g, fmt(ev.amount), cx, H * 0.53, W * 0.23, 800, C.acc, max);
    txt(g, "гримень", cx, H * 0.6, W * 0.085, 600, C.ink);
    if (ev.rank) {
      g.fillStyle = C.line;
      g.fillRect(cx - W * 0.12, H * 0.665, W * 0.24, 2);
      txt(g, "ранг " + ev.rank, cx, H * 0.73, W * 0.065, 500, C.dim, max);
    }
  }
  function paintRaffle(g, W, H, M, ev) {
    const cx = W / 2, max = W - M * 2, start = ev.phase === "start";
    txt(g, start ? "розіграш" : ev.winners.length > 1 ? "переможці" : "переможець", cx, H * 0.2, W * 0.1, 700, C.ink, max);
    if (ev.amount != null) {
      txt(g, fmt(ev.amount), cx, H * 0.36, W * 0.22, 800, C.acc, max);
      txt(g, "гримень", cx, H * 0.425, W * 0.075, 600, C.ink);
    }
    if (start) {
      chip(g, "!го", cx, H * 0.62, W * 0.16);
      txt(g, "щоб приєднатися", cx, H * 0.73, W * 0.06, 500, C.dim, max);
      if (ev.sec) txt(g, "закінчиться через " + ev.sec + " с", cx, H * 0.85, W * 0.055, 500, C.dim, max);
      return;
    }
    const n = Math.min(5, ev.winners.length);
    for (let i = 0; i < n; i++) txt(g, ev.winners[i], cx, H * (0.56 + i * 0.065), W * (n === 1 ? 0.12 : 0.08), 700, C.ink, max);
    if (ev.winners.length > n) txt(g, "і ще " + (ev.winners.length - n), cx, H * (0.56 + n * 0.065), W * 0.06, 500, C.dim);
  }
  function paintMore(g, W, H, ev) {
    const cx = W / 2;
    txt(g, "ще " + fmt(ev.n), cx, H * 0.48, W * 0.2, 800, C.acc, W * 0.85);
    txt(g, "зіграли", cx, H * 0.56, W * 0.1, 600, C.ink);
    txt(g, "у рулетку", cx, H * 0.62, W * 0.06, 500, C.dim);
  }
  function paintIdle(g, W, H, M) {
    const cx = W / 2, max = W - M * 2;
    txt(g, "гримні", cx, H * 0.17, W * 0.17, 800, C.acc, max);
    for (let i = 0; i < recent.length; i++) {
      const e = recent[i], y = H * 0.25 + i * H * 0.165, h = H * 0.145;
      pill(g, M, y, max, h, 14);
      g.fillStyle = C.bg2;
      g.fill();
      const name = e.type === "raffle" ? e.phase === "start" ? "розіграш" : e.winners[0] + (e.winners.length > 1 ? " +" + (e.winners.length - 1) : "") : e.nick;
      let val, col = C.ink, note, up = null;
      if (e.type === "roulette") {
        up = e.win;
        col = e.win ? C.acc : C.lose;
        val = e.amount != null ? (e.win ? "+" : "−") + fmt(e.amount) : "все";
        note = e.win ? "виграш" : "програш";
      } else if (e.type === "balance") {
        val = fmt(e.amount);
        note = "баланс";
      } else {
        val = e.amount != null ? fmt(e.amount) : "";
        note = e.phase === "start" ? "!го" : "розіграш";
      }
      const L = M + W * 0.045, Rx = W - M - W * 0.045;
      txt(g, name, L, y + h * 0.4, W * 0.064, 600, C.ink, max - W * 0.09, "left");
      txt(g, val, Rx, y + h * 0.8, W * 0.085, 800, col, max * 0.6, "right");
      let nx = L;
      if (up !== null) {
        g.fillStyle = col;
        tri(g, L + W * 0.018, y + h * 0.73, W * 0.018, up);
        nx = L + W * 0.055;
      }
      txt(g, note, nx, y + h * 0.78, W * 0.05, 500, C.dim, max * 0.4, "left");
    }
    chip(g, "!рулетка", cx, recent.length ? H * 0.855 : H * 0.55, W * 0.085);
  }
  function draw(g, W, H, now = clock()) {
    if (dead) return;
    tick(now);
    const M = Math.round(W * 0.075);
    g.save();
    g.globalAlpha = 1;
    g.globalCompositeOperation = "source-over";
    g.setLineDash([]);
    g.fillStyle = C.bg;
    g.fillRect(0, 0, W, H);
    if (cur) {
      const el = Math.max(0, now - cur.t0), ev = cur.ev;
      txt(g, "гримні", W / 2, H * 0.085, W * 0.062, 700, C.dim);
      if (ev.type === "roulette") paintRoulette(g, W, H, M, el, ev, cur.seed);
      else {
        g.globalAlpha = ease(el / ENTER);
        if (ev.type === "balance") paintBalance(g, W, H, M, ev);
        else if (ev.type === "raffle") paintRaffle(g, W, H, M, ev);
        else paintMore(g, W, H, ev);
      }
    } else paintIdle(g, W, H, M);
    g.restore();
    drawn = ver;
  }
  return {
    push,
    draw,
    dirty,
    get fps() {
      return !dead && moving(lastNow) ? 30 : 0;
    },
    stats: () => ({ queue: q.length, pending: pending.size, people: lastBy.size, recent: recent.length, more, cur: cur ? cur.ev.type : null, curNick: cur ? cur.ev.nick || null : null, ...count }),
    dispose() {
      dead = true;
      q.length = 0;
      recent.length = 0;
      pending.clear();
      lastBy.clear();
      cur = null;
      more = 0;
      raffle = null;
      if (wheel) {
        wheel.cv.width = 0;
        wheel.cv.height = 0;
        wheel = null;
      }
    }
  };
}
export {
  BOT,
  LIMITS,
  TEMPLATES,
  create,
  num,
  parse
};
