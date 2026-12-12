// Memory match: 16 3D-flip cards with spending-category icons. Find all 8 pairs. Fewer moves and less time = more points.
import { sfx } from "../sound.js";

const ICONS = ["🍜", "🧋", "🚌", "🛍️", "🎮", "💡", "💊", "📚", "🎬", "🐾", "✈️", "🎁"];

function ensureStyle() {
  if (document.getElementById("mg-match-style")) return;
  const st = document.createElement("style");
  st.id = "mg-match-style";
  st.textContent = `
.mm3d, .mm3d * { box-sizing: border-box; }
.mm3d {
  display: flex; flex-direction: column; align-items: center; gap: 10px;
  width: 100%; max-width: 440px; margin: 0 auto; padding: 12px;
  border-radius: 22px;
  background: linear-gradient(180deg, #f7f1ff 0%, #fff4fa 100%);
  box-shadow: 0 10px 26px rgba(70,45,130,.12), inset 0 1px 0 #fff;
  user-select: none; -webkit-user-select: none;
}
.mm3d-hud {
  width: 100%; display: flex; align-items: center; justify-content: space-between; gap: 6px;
}
.mm3d-pill {
  padding: 5px 11px; border-radius: 999px; font-size: 12px; font-weight: 800;
  background: rgba(255,255,255,.9); color: #3a2960;
  box-shadow: 0 3px 8px rgba(60,40,120,.08);
}
.mm3d-combo {
  padding: 4px 10px; border-radius: 999px; font-size: 12px; font-weight: 900;
  background: linear-gradient(135deg, #ff7eb6, #ff9a3c); color: #fff;
  box-shadow: 0 4px 10px rgba(255,126,182,.35);
  opacity: 0; transform: scale(.8); transition: opacity .2s ease, transform .2s ease;
}
.mm3d-combo.on { opacity: 1; transform: scale(1); }
.mm3d-bar {
  width: 100%; height: 8px; border-radius: 999px; background: rgba(124,108,255,.15); overflow: hidden;
}
.mm3d-bar i {
  display: block; height: 100%; width: 0%; border-radius: 999px;
  background: linear-gradient(90deg, #7c6cff, #ff7eb6);
  transition: width .3s cubic-bezier(.22,1,.36,1);
}
.mm3d-head {
  position: relative; display: flex; align-items: center; justify-content: center; gap: 10px;
}
.mm3d-mon {
  width: 58px; height: 58px; object-fit: contain;
  filter: drop-shadow(0 5px 6px rgba(55,35,110,.22));
  transition: transform .2s ease;
}
.mm3d-mon.hop { animation: mmHop .42s cubic-bezier(.2,1.35,.35,1); }
@keyframes mmHop { 0% { transform: translateY(0) scale(1); } 45% { transform: translateY(-14px) scale(1.1); } 100% { transform: translateY(0) scale(1); } }
.mm3d-grid {
  width: 100%; display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 9px;
  perspective: 800px;
}
.mm3d-card {
  position: relative; aspect-ratio: 1; border: 0; padding: 0; background: none; cursor: pointer;
  transform-style: preserve-3d;
  transition: transform .42s cubic-bezier(.22,1.15,.36,1);
}
.mm3d-card.open, .mm3d-card.found { transform: rotateY(180deg); }
.mm3d-card.shake { animation: mmShake .36s ease; }
@keyframes mmShake {
  0%, 100% { transform: rotateY(180deg) translateX(0); }
  25% { transform: rotateY(180deg) translateX(-5px); }
  75% { transform: rotateY(180deg) translateX(5px); }
}
.mm3d-face, .mm3d-back {
  position: absolute; inset: 0; border-radius: 15px;
  display: flex; align-items: center; justify-content: center;
  backface-visibility: hidden; -webkit-backface-visibility: hidden;
}
.mm3d-back {
  background: linear-gradient(145deg, #9f7dff 0%, #ff85c0 100%);
  color: rgba(255,255,255,.92); font-size: 24px; font-weight: 900;
  border: 2px solid rgba(255,255,255,.78);
  box-shadow: 0 4px 0 #7b5bd6, 0 7px 14px rgba(90,55,165,.22), inset 0 2px 4px rgba(255,255,255,.45);
}
.mm3d-card:not(.open):not(.found):active { transform: scale(.94); }
.mm3d-face {
  transform: rotateY(180deg);
  background: linear-gradient(180deg, #ffffff 0%, #f6f1ff 100%);
  font-size: clamp(24px, 7vw, 34px);
  border: 2px solid rgba(140,110,230,.28);
  box-shadow: 0 4px 0 rgba(130,105,195,.25), 0 6px 12px rgba(60,40,120,.12);
}
.mm3d-card.found .mm3d-face {
  background: linear-gradient(180deg, #f0fff5 0%, #dcfbe7 100%);
  border-color: #4bd182;
  box-shadow: 0 4px 0 #31a862, 0 0 14px rgba(75,209,130,.35);
  animation: mmFound .42s cubic-bezier(.2,1.4,.35,1);
}
@keyframes mmFound { 50% { transform: rotateY(180deg) scale(1.12); } }
`;
  document.head.appendChild(st);
}

export function play(stage, { sprite, done }) {
  ensureStyle();
  const pick = ICONS.slice().sort(() => Math.random() - 0.5).slice(0, 8);
  const cards = [...pick, ...pick].sort(() => Math.random() - 0.5).map((g, i) => ({ g, i, open: false, found: false }));
  let first = null, lock = false, moves = 0, found = 0, streak = 0, t0 = performance.now(), alive = true, timer = 0;

  stage.innerHTML = `<div class="mm3d">
    <div class="mm3d-hud">
      <span class="mm3d-pill">👆 <b id="mMoves">0</b> ครั้ง</span>
      <span class="mm3d-combo" id="mCombo">🔥 x2</span>
      <span class="mm3d-pill">⏱ <b id="mTime">0</b>วิ</span>
    </div>
    <div class="mm3d-bar"><i id="mBar"></i></div>
    <div class="mm3d-head">
      <img src="${sprite}" class="mm3d-mon" id="mMon" alt="">
      <span class="mm3d-pill" id="mPairs">จับคู่ 0/8</span>
    </div>
    <div class="mm3d-grid">
      ${cards.map((c) => `<button class="mm3d-card" data-i="${c.i}" type="button"><span class="mm3d-back">✦</span><span class="mm3d-face">${c.g}</span></button>`).join("")}
    </div>
  </div>`;

  const el = (i) => stage.querySelector(`.mm3d-card[data-i="${i}"]`);
  const mv = stage.querySelector("#mMoves"), tm = stage.querySelector("#mTime");
  const bar = stage.querySelector("#mBar"), pairsEl = stage.querySelector("#mPairs");
  const comboEl = stage.querySelector("#mCombo"), monEl = stage.querySelector("#mMon");

  timer = setInterval(() => { if (alive) tm.textContent = Math.floor((performance.now() - t0) / 1000); }, 250);

  stage.querySelectorAll(".mm3d-card").forEach((b) => b.onclick = () => {
    const c = cards[+b.dataset.i];
    if (!alive || lock || c.open || c.found) return;
    c.open = true; b.classList.add("open"); sfx("tap");
    if (!first) { first = c; return; }
    moves++; mv.textContent = moves;
    if (first.g === c.g) {
      first.found = c.found = true; found++; streak++;
      [first, c].forEach((x) => el(x.i).classList.add("found"));
      sfx(streak >= 2 ? "win" : "coin");
      first = null;
      bar.style.width = `${(found / 8) * 100}%`;
      pairsEl.textContent = `จับคู่ ${found}/8`;
      comboEl.textContent = `🔥 คอมโบ x${streak}!`;
      comboEl.classList.toggle("on", streak >= 2);
      monEl.classList.remove("hop"); void monEl.offsetWidth; monEl.classList.add("hop");
      if (found === 8) {
        alive = false; clearInterval(timer);
        const secs = (performance.now() - t0) / 1000;
        sfx("win");
        setTimeout(() => done(Math.max(10, Math.round(80 - (moves - 8) * 3 - secs / 3))), 650);
      }
    } else {
      streak = 0; comboEl.classList.remove("on");
      lock = true; const a = first; first = null;
      sfx("boop");
      setTimeout(() => { el(a.i)?.classList.add("shake"); el(c.i)?.classList.add("shake"); }, 180);
      setTimeout(() => {
        if (!alive) return;
        a.open = c.open = false;
        [a, c].forEach((x) => { const node = el(x.i); node?.classList.remove("open", "shake"); });
        lock = false;
      }, 720);
    }
  });
  return () => { alive = false; clearInterval(timer); };
}
