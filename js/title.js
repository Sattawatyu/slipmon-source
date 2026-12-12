// Title screen: full-screen key art + "tap to start". Shown on every launch (once per session).
// The markup lives in index.html so it paints before any JS loads; this only wires the tap.
import { sound, startBgm, sfx } from "./sound.js";

export function initTitle({ onStart } = {}) {
  const el = document.getElementById("title");
  if (!el) return;
  if (sessionStorage.getItem("slipmon.titled")) { el.remove(); onStart?.(); return; }
  el.hidden = false;
  let gone = false;
  const go = () => {
    if (gone) return; gone = true;
    sessionStorage.setItem("slipmon.titled", "1");
    try { sfx("happy"); if (sound.bgm) startBgm(sound.track); } catch { /* audio is optional */ }
    el.classList.add("out");
    setTimeout(() => el.remove(), 600);
    onStart?.();
  };
  el.addEventListener("click", go);
  addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") go(); }, { once: true });
  el.querySelector(".title-start")?.focus({ preventScroll: true });
}
