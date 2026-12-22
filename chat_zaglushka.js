const NICK = ["zirka_nochi", "kavun_ua", "bohdan_dev", "mriya77", "lisova_pisnya", "borsch_fan", "kotyk_pushok", "chorna_kava", "sonyachna", "yaryk_91", "ruzha_ua", "dniprovyi"];
const COL = ["#FF69B4", "#1E90FF", "#9ACD32", "#FF4500", "#00FF7F", "#DAA520", "#8A2BE2", "#00CED1", "#FFB347"];
const TX = ["Привіт усім!", "який класний кабінет", "Філіпе, привіт, як ти?", "дякую за стрім", "оце вікно просто бомба", "ха-ха-ха, це смішно", "сніг пішов, красота", "яка тут атмосфера", "я з Харкова, дивлюсь щовечора", "а можна ще раз так?", "класна музика", "невже це справжня кімната?", "доброго вечора з Києва", "Kappa", "довге повідомлення, щоб побачити, як чат переносить рядки, коли хтось дуже розписався посеред стріму"];
const pick = (a) => a[Math.random() * a.length | 0];
const S = window.__chatStub = window.__chatStub || { on: false, n: 0 };
let tm = 0, last = "";
function say() {
  let t;
  do
    t = pick(TX);
  while (t === last);
  last = t;
  const i = Math.random() * NICK.length | 0;
  const tg = { "display-name": NICK[i], color: COL[i % COL.length], badges: i % 3 ? "" : "subscriber/" + (1 + i) };
  try {
    if (window.__addMsg) {
      window.__addMsg(NICK[i], t, tg);
      S.n++;
    }
  } catch (e) {
    console.warn("chat_zaglushka", e);
  }
}
function step() {
  if (!S.on) return;
  say();
  tm = setTimeout(step, 1500 + Math.random() * 2500);
}
function toggle(v) {
  S.on = v === void 0 ? !S.on : !!v;
  clearTimeout(tm);
  if (S.on) step();
  return S.on;
}
export {
  toggle
};
