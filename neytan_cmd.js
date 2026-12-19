const FX_KINDS = ["jump", "bark", "flex", "spin"];
const TABLE = [
  ["jump", /^!(стрибок|стрибай|прижок|прыжок|jump)$/],
  ["bark", /^!(гав|bark)$/],
  ["flex", /^!(флекс|flex)$/],
  ["spin", /^!(крутись|крутися|spin)$/],
  ["wag", /^!(хвіст|хвост|wag)$/],
  ["sit", /^!(сидіти|сидеть|sit)$/],
  ["lie", /^!(лежати|лежать|down)$/],
  ["sleep", /^!(спати|спать|sleep)$/],
  ["come", /^!(до мене|come)$/]
];
const parseCmd = (t) => {
  const c = String(t || "").toLowerCase().replace(/[’ʼ'`]/g, "").replace(/\s+/g, " ").trim();
  for (const [k, re] of TABLE) if (re.test(c)) return k;
  return null;
};
const sm = (x) => {
  x = Math.max(0, Math.min(1, x));
  return x * x * (3 - 2 * x);
};
const DUR = { jump: 0.75, bark: 1.2, flex: 2, spin: 1 };
function makeFx() {
  const q = [], who = /* @__PURE__ */ new Map(), stat = { pushed: 0, started: { jump: 0, bark: 0, flex: 0, spin: 0 }, done: 0, dropped: 0, cool: 0, wagStarts: 0 };
  let cur = null, wagT = 0;
  const api = {
    q,
    stat,
    get cur() {
      return cur;
    },
    get wag() {
      return wagT;
    },
    /* now - мс; один глядач не частіше 1 с; черга ≤5; команди старші 20 с відкидаються */
    push(kind, nick, now) {
      const k = String(nick || "?").toLowerCase();
      if (now - (who.get(k) || -1e9) < 1e3) {
        stat.cool++;
        return false;
      }
      who.set(k, now);
      if (who.size > 500) {
        for (const [a, b] of who) if (now - b > 5e3) who.delete(a);
      }
      if (kind === "wag") {
        wagT = 3;
        stat.wagStarts++;
        return true;
      }
      if (!FX_KINDS.includes(kind)) return false;
      if (q.length >= 5) {
        stat.dropped++;
        return false;
      }
      q.push({ kind, at: now });
      stat.pushed++;
      return true;
    },
    /* can - пес зараз у стані, де можна стартувати рух; повертає параметри пози цього кадру */
    step(dt, can, now) {
      if (wagT > 0) wagT = Math.max(0, wagT - dt);
      while (q.length && now - q[0].at > 2e4) q.shift();
      if (!cur && can && q.length) {
        const e = q.shift();
        const fast = e.kind === "jump" && q.length >= 2;
        cur = { kind: e.kind, t: 0, dur: DUR[e.kind] * (fast ? 0.68 : 1) };
        stat.started[e.kind]++;
      }
      const o = { active: !!cur, lift: 0, pitch: 0, spin: 0, head: 0, bubble: null, wag: wagT > 0 ? 1 : 0, kind: cur ? cur.kind : null };
      if (!cur) return o;
      if (!can && cur.kind !== "x" && cur.t === 0) {
      }
      cur.t += dt;
      const u = Math.min(1, cur.t / cur.dur);
      switch (cur.kind) {
        case "jump": {
          if (u < 0.2) o.lift = -0.05 * Math.sin(Math.PI * u / 0.2) * 0.9;
          else if (u < 0.8) {
            const w = (u - 0.2) / 0.6;
            o.lift = 0.22 * 4 * w * (1 - w);
            o.pitch = -0.14 * Math.sin(Math.PI * w);
          } else o.lift = -0.05 * Math.sin(Math.PI * (u - 0.8) / 0.2);
          o.wagHint = 1;
          break;
        }
        case "spin":
          o.spin = 2 * Math.PI * sm(u);
          o.lift = 0.012 * Math.sin(Math.PI * u);
          break;
        case "flex": {
          const e = sm(u / 0.25) * sm((1 - u) / 0.25);
          o.pitch = -0.5 * e;
          o.head = -0.22 * e;
          o.wag = 1;
          break;
        }
        case "bark": {
          o.head = -0.3 * Math.max(0, Math.sin(u * Math.PI * 6));
          o.pitch = -0.06 * sm(u / 0.15) * sm((1 - u) / 0.15);
          o.bubble = "Гав!";
          break;
        }
      }
      if (cur.t >= cur.dur) {
        cur = null;
        stat.done++;
      }
      return o;
    },
    abort() {
      cur = null;
      q.length = 0;
    }
  };
  return api;
}
export {
  FX_KINDS,
  makeFx,
  parseCmd
};
