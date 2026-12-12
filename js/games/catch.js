// Catch game: drag your monster left/right to catch coins and snacks, dodge bills.
import { sfx } from "../sound.js";

const ITEMS = [
  { g: "coin", w: 55, pts: 3 }, { g: "🍙", w: 14, pts: 5 }, { g: "🍰", w: 6, pts: 10 },
  { g: "💎", w: 3, pts: 20 }, { g: "🧾", w: 22, pts: -8 },
];

function ensureStyle() {
  if (document.getElementById("mg-catch-style")) return;
  const st = document.createElement("style");
  st.id = "mg-catch-style";
  st.textContent = `
.ct3d-bg {
  position: absolute; inset: 0; pointer-events: none; overflow: hidden; border-radius: inherit;
  background: linear-gradient(180deg, #cbeeff 0%, #eaf7ff 58%, #c7f2c2 78%, #9de29c 100%);
}
.ct3d-cloud {
  position: absolute; background: rgba(255,255,255,.78); border-radius: 999px; filter: blur(.5px);
}
.ct3d-cloud.c1 { width: 84px; height: 26px; top: 14%; left: 10%; }
.ct3d-cloud.c2 { width: 64px; height: 22px; top: 24%; right: 12%; }
.ct3d-hud {
  position: absolute; top: 10px; left: 10px; right: 10px; z-index: 6;
  display: flex; align-items: center; justify-content: space-between; gap: 6px; pointer-events: none;
}
.ct3d-pill {
  padding: 5px 11px; border-radius: 999px; font-size: 13px; font-weight: 800;
  background: rgba(255,255,255,.9); color: #342559;
  box-shadow: 0 3px 10px rgba(40,30,90,.12);
}
.ct3d-pill.urgent { background: #ff5a7a; color: #fff; animation: ctPulse .5s ease-in-out infinite; }
@keyframes ctPulse { 50% { transform: scale(1.08); } }
.ct3d-combo {
  padding: 4px 10px; border-radius: 999px; font-size: 12px; font-weight: 900;
  background: linear-gradient(135deg, #ff9a3c, #ff5a8a); color: #fff;
  box-shadow: 0 4px 10px rgba(255,100,120,.32);
  opacity: 0; transform: scale(.75); transition: opacity .18s ease, transform .18s ease;
}
.ct3d-combo.on { opacity: 1; transform: scale(1); }
.ct3d-flash {
  position: absolute; inset: 0; pointer-events: none; z-index: 7; border-radius: inherit;
  box-shadow: inset 0 0 0 0 rgba(255,60,90,0); transition: box-shadow .18s ease;
}
.ct3d-flash.hit { box-shadow: inset 0 0 38px 8px rgba(255,60,90,.42); }
.ct3d-catcher-wrap {
  position: absolute; bottom: 14px; left: 0; width: 90px; height: 90px;
  pointer-events: none; z-index: 4; will-change: transform;
}
.ct3d-shadow {
  position: absolute; left: 50%; bottom: 2px; width: 58px; height: 14px; margin-left: -29px;
  border-radius: 50%; background: rgba(35,80,45,.28);
}
.ct3d-catcher-wrap img {
  position: relative; width: 90px; height: 90px; object-fit: contain;
  filter: drop-shadow(0 5px 6px rgba(40,30,80,.22));
}
.ct3d-drop {
  position: absolute; top: 0; left: 0; font-size: 30px; line-height: 1;
  pointer-events: none; z-index: 3; will-change: transform;
  filter: drop-shadow(0 4px 4px rgba(40,30,80,.2));
}
.ct3d-pop {
  position: absolute; top: 0; left: 0; pointer-events: none; z-index: 8;
  font-size: 20px; font-weight: 900; text-shadow: 0 2px 0 #fff, 0 4px 8px rgba(40,20,80,.2);
  transition: transform .65s cubic-bezier(.2,.9,.3,1), opacity .65s ease;
}
`;
  document.head.appendChild(st);
}

export function play(stage, { sprite, done }) {
  ensureStyle();
  const W = () => stage.clientWidth || 360, H = () => stage.clientHeight || 460;
  stage.innerHTML = `<div class="ct3d-bg"><i class="ct3d-cloud c1"></i><i class="ct3d-cloud c2"></i></div>
    <div class="ct3d-flash" id="cFlash"></div>
    <div class="ct3d-hud">
      <span class="ct3d-pill">⭐ <b id="gScore">0</b></span>
      <span class="ct3d-combo" id="cCombo">🔥 x2</span>
      <span class="ct3d-pill" id="tPill">⏱ <b id="gTime">30</b></span>
    </div>
    <div class="ct3d-catcher-wrap" id="cWrap"><span class="ct3d-shadow"></span><img src="${sprite}" alt="" draggable="false"></div>
    <div class="farm-empty" id="gIntro"><div><div style="font-size:44px">👆</div><b class="fun">ลากซ้าย-ขวาเพื่อรับของ</b><p class="small">🪙 +3 · 🍙 +5 · 🍰 +10 · 💎 +20 · 🧾 −8</p><button class="btn primary">เริ่มเลย!</button></div></div>`;

  const wrap = stage.querySelector("#cWrap"), cat = wrap.querySelector("img");
  const sc = stage.querySelector("#gScore"), tm = stage.querySelector("#gTime");
  const tPill = stage.querySelector("#tPill"), comboEl = stage.querySelector("#cCombo"), flash = stage.querySelector("#cFlash");
  let x = W() / 2 - 45, target = x, score = 0, streak = 0, t0 = 0, last = 0, spawnAt = 0, raf = 0, running = false;
  const drops = [];

  const setX = (cx) => { target = Math.max(0, Math.min(W() - 90, cx - 45)); };
  const onMove = (e) => { const r = stage.getBoundingClientRect(); setX((e.touches ? e.touches[0].clientX : e.clientX) - r.left); };
  stage.addEventListener("pointermove", onMove); stage.addEventListener("pointerdown", onMove);
  const keys = (e) => { if (e.key === "ArrowLeft") setX(x + 45 - 64); if (e.key === "ArrowRight") setX(x + 45 + 64); };
  addEventListener("keydown", keys);

  function spawn() {
    let r = Math.random() * 100, it = ITEMS[0];
    for (const i of ITEMS) { if ((r -= i.w) < 0) { it = i; break; } }
    const el = document.createElement("span"); el.className = "ct3d-drop";
    if (it.g === "coin") { el.innerHTML = '<span class="coin big"></span>'; } else el.textContent = it.g;
    stage.appendChild(el);
    drops.push({ el, it, x: 12 + Math.random() * Math.max(40, W() - 56), y: -40, v: 145 + Math.random() * 115 + (performance.now() - t0) / 120, rot: (Math.random() - 0.5) * 18 });
  }

  function pop(text, px, py, good) {
    const p = document.createElement("span"); p.className = "ct3d-pop"; p.textContent = text;
    p.style.color = good ? "#18b47b" : "#ff4268";
    p.style.transform = `translate(${px}px,${py}px) scale(.85)`;
    stage.appendChild(p);
    requestAnimationFrame(() => { p.style.transform = `translate(${px}px,${py - 54}px) scale(1.1)`; p.style.opacity = 0; });
    setTimeout(() => p.remove(), 680);
  }

  function frame(now) {
    if (!running) return;
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    const left = Math.max(0, 30 - (now - t0) / 1000);
    tm.textContent = Math.ceil(left);
    tPill.classList.toggle("urgent", left <= 5 && left > 0);
    x += (target - x) * Math.min(1, dt * 15);
    const tilt = Math.max(-14, Math.min(14, (target - x) * 0.12));
    wrap.style.transform = `translateX(${x}px)`;
    cat.style.transform = `rotate(${tilt}deg)`;
    if (now > spawnAt) { spawn(); spawnAt = now + Math.max(250, 680 - (now - t0) / 62); }
    const cy = H() - 104;
    for (let i = drops.length - 1; i >= 0; i--) {
      const d = drops[i]; d.y += d.v * dt;
      d.el.style.transform = `translate(${d.x}px,${d.y}px) rotate(${d.rot}deg)`;
      if (d.y > cy - 20 && d.y < cy + 52 && d.x + 30 > x + 8 && d.x < x + 82) {
        const good = d.it.pts > 0;
        if (good) {
          streak++;
          const bonus = streak >= 5 ? 2 : streak >= 3 ? 1 : 0;
          const gain = d.it.pts + bonus;
          score += gain;
          sfx(d.it.pts >= 20 ? "win" : "coin");
          pop(`+${gain}`, d.x, d.y, true);
        } else {
          streak = 0;
          score = Math.max(0, score + d.it.pts);
          sfx("boop");
          pop(`${d.it.pts}`, d.x, d.y, false);
          flash.classList.add("hit"); setTimeout(() => flash.classList.remove("hit"), 200);
        }
        sc.textContent = score;
        comboEl.textContent = `🔥 x${streak}`;
        comboEl.classList.toggle("on", streak >= 3);
        cat.animate([{ transform: `rotate(${tilt}deg) scale(1.16, .84)` }, { transform: `rotate(${tilt}deg) scale(1, 1)` }], { duration: 210 });
        d.el.remove(); drops.splice(i, 1);
      } else if (d.y > H()) { d.el.remove(); drops.splice(i, 1); }
    }
    if (left <= 0) { running = false; drops.forEach((d) => d.el.remove()); cleanup(); sfx("win"); done(score); return; }
    raf = requestAnimationFrame(frame);
  }

  stage.querySelector("#gIntro button").onclick = () => {
    stage.querySelector("#gIntro").remove(); sfx("tap");
    running = true; t0 = last = performance.now(); raf = requestAnimationFrame(frame);
  };
  wrap.style.transform = `translateX(${x}px)`;
  function cleanup() { cancelAnimationFrame(raf); removeEventListener("keydown", keys); }
  return () => { running = false; cleanup(); };
}
