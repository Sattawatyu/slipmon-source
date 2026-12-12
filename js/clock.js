// Test clock for the admin panel: shifts Date.now() so eggs, hunger and missions can be fast-forwarded.
// Imported first by app.js, so every module (game rules included) sees the shifted time.
// __DEV__ is replaced with false by scripts/build.mjs, so the store build never shifts time.
export const DEV = typeof __DEV__ === "undefined" ? true : __DEV__;
const KEY = "slipmon.dev.offset";
const realNow = Date.now.bind(Date);
export const clock = {
  get offset() { return DEV ? Number(localStorage.getItem(KEY)) || 0 : 0; },
  skip(ms) { localStorage.setItem(KEY, String(this.offset + ms)); },
  reset() { localStorage.removeItem(KEY); },
  set(ms) { localStorage.setItem(KEY, String(Math.round(ms))); },
  real: realNow,
};
if (DEV) Date.now = () => realNow() + clock.offset;
