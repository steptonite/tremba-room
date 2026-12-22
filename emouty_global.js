const EM_URL = "https://api.ivr.fi/v2/twitch/emotes/sets?set_id=0";
function pickGlobals(json) {
  const out = /* @__PURE__ */ new Map();
  for (const s of Array.isArray(json) ? json : []) for (const e of s && s.emoteList || []) if (e && typeof e.code === "string" && /^[\w:-]{2,40}$/.test(e.code) && /^[\w-]{1,60}$/.test(String(e.id))) out.set(e.code, String(e.id));
  return out;
}
async function initEmoutyGlobal() {
  if (window.__emGlob) return;
  const G = window.__emGlob = /* @__PURE__ */ new Map();
  try {
    const r = await fetch(EM_URL);
    if (!r.ok) return;
    for (const [k, v] of pickGlobals(await r.json())) G.set(k, v);
  } catch (e) {
    console.warn("emouty_global", e);
    return;
  }
  let n = 0;
  const put = () => {
    const M = window.__EMN;
    if (M) {
      for (const [k, v] of G) if (!M.has(k)) M.set(k, v);
    } else if (++n < 60) setTimeout(put, 1e3);
  };
  put();
}
export {
  EM_URL,
  initEmoutyGlobal,
  pickGlobals
};
