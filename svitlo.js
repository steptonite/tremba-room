const NAMES = ["day", "evening", "night"], LABEL = { day: "День", evening: "Вечір", night: "Ніч" }, WIN = { 0: 0, 1: 6, 2: -6 };
let state = "day", appliedIdx = 0, pending = null;
const idxOf = (n) => NAMES.indexOf(n);
const ready = () => !!(window.__vechir && window.__fishkyKr && window.__fishkyKr.light);
const emit = () => {
  try {
    window.dispatchEvent(new CustomEvent("lightchange", { detail: { state, idx: idxOf(state), v: L.v, target: L.target } }));
  } catch (_) {
  }
  document.documentElement.dataset.light = state;
};
const apply = (name, dur) => {
  const i = idxOf(name);
  window.__vechir.set(i === 0 ? 0 : 1, dur);
  window.__fishkyKr.light(i);
  const w = window.__vikno, d = WIN[i] - WIN[appliedIdx];
  if (d && w && w.lightWindow) {
    try {
      w.lightWindow(d);
    } catch (_) {
    }
  }
  appliedIdx = i;
};
const L = window.__light = {
  NAMES,
  LABEL,
  get state() {
    return state;
  },
  get v() {
    return window.__vechir ? window.__vechir.v : 0;
  },
  get target() {
    return window.__vechir ? window.__vechir.target : state === "day" ? 0 : 1;
  },
  set(name, dur = 2.5) {
    if (typeof name === "number") name = NAMES[name];
    if (idxOf(name) < 0) return false;
    state = name;
    if (ready()) {
      apply(name, dur);
      pending = null;
    } else pending = [name, dur];
    emit();
    return true;
  },
  cycle(dur = 2.5) {
    return this.set(NAMES[(idxOf(state) + 1) % 3], dur), state;
  }
};
document.documentElement.dataset.light = state;
{
  let n = 0;
  const iv = setInterval(() => {
    if (pending && ready()) {
      apply(pending[0], pending[1]);
      pending = null;
    }
    if (++n > 400) clearInterval(iv);
  }, 250);
}
