// Guess the price: 5 everyday Thai items, guess the usual price with the slider. Closer = more points.
// Prices are rough typical prices in Thailand (baht); they teach a feel for money, not exact numbers.
import { sfx } from "../sound.js";

export const ITEMS = [
  { g: "🧋", name: "ชานมไข่มุก 1 แก้ว", p: 45, max: 150 },
  { g: "🍛", name: "ข้าวกะเพราไข่ดาว", p: 60, max: 200 },
  { g: "🍜", name: "ก๋วยเตี๋ยว 1 ชาม", p: 50, max: 200 },
  { g: "☕", name: "กาแฟเย็นร้านกาแฟ", p: 65, max: 200 },
  { g: "🚇", name: "รถไฟฟ้า 5 สถานี", p: 33, max: 100 },
  { g: "🎬", name: "ตั๋วหนังรอบปกติ", p: 220, max: 600 },
  { g: "🍔", name: "เบอร์เกอร์เซ็ต", p: 199, max: 500 },
  { g: "🥤", name: "น้ำอัดลมกระป๋อง", p: 17, max: 60 },
  { g: "🍞", name: "ขนมปังแผ่น 1 ถุง", p: 45, max: 150 },
  { g: "🥚", name: "ไข่ไก่ 10 ฟอง", p: 50, max: 150 },
  { g: "🍕", name: "พิซซ่าถาดกลาง", p: 399, max: 900 },
  { g: "🧴", name: "แชมพูขวดกลาง", p: 129, max: 400 },
  { g: "📱", name: "เติมเน็ตรายเดือน", p: 299, max: 900 },
  { g: "🍦", name: "ไอติมโคน", p: 15, max: 60 },
];
/** Points for one guess: 20 when spot on, falling to 0 at 60% off. */
export const points = (guess, real) => Math.max(0, Math.round(20 * (1 - Math.abs(guess - real) / (real * 0.6))));

function ensureStyle() {
  if (document.getElementById("mg-guess-style")) return;
  const st = document.createElement("style");
  st.id = "mg-guess-style";
  st.textContent = `
.gs3d, .gs3d * { box-sizing: border-box; }
.gs3d {
  display: flex; flex-direction: column; align-items: center; gap: 12px;
  width: 100%; max-width: 420px; margin: 0 auto; padding: 14px;
  border-radius: 22px;
  background: linear-gradient(180deg, #fff9ec 0%, #f5eeff 100%);
  box-shadow: 0 10px 26px rgba(70,45,130,.12), inset 0 1px 0 #fff;
  user-select: none; -webkit-user-select: none;
}
.gs3d-hud {
  width: 100%; display: flex; align-items: center; justify-content: space-between; gap: 8px;
}
.gs3d-dots { display: flex; gap: 6px; }
.gs3d-dots i { width: 10px; height: 10px; border-radius: 50%; background: rgba(124,108,255,.2); }
.gs3d-dots i.done { background: #4bd182; }
.gs3d-dots i.now { background: #7c6cff; box-shadow: 0 0 0 3px rgba(124,108,255,.22); }
.gs3d-pill {
  padding: 5px 12px; border-radius: 999px; font-size: 13px; font-weight: 800;
  background: rgba(255,255,255,.92); color: #38285c;
  box-shadow: 0 3px 8px rgba(60,40,120,.08);
}
.gs3d-card {
  width: 100%; padding: 16px 14px; border-radius: 20px; text-align: center;
  background: linear-gradient(180deg, #ffffff 0%, #faf6ff 100%);
  box-shadow: 0 5px 0 #dcd0f5, 0 12px 22px rgba(60,40,120,.12), inset 0 1px 0 #fff;
  display: flex; flex-direction: column; align-items: center; gap: 8px;
}
.gs3d-pedestal {
  width: 88px; height: 88px; border-radius: 50%;
  display: flex; align-items: center; justify-content: center; font-size: 48px;
  background: radial-gradient(circle at 35% 30%, #fffdf5, #ffe9b8);
  box-shadow: 0 6px 16px rgba(220,160,40,.22), inset 0 2px 4px #fff;
  animation: gsFloat 2.4s ease-in-out infinite;
}
@keyframes gsFloat { 50% { transform: translateY(-5px); } }
.gs3d-name { font-size: 19px; font-weight: 900; color: #352559; }
.gs3d-tag {
  display: inline-flex; align-items: baseline; gap: 4px;
  padding: 6px 18px; border-radius: 14px;
  background: linear-gradient(135deg, #7c6cff, #ff7eb6); color: #fff;
  font-size: 28px; font-weight: 900;
  box-shadow: 0 6px 14px rgba(124,108,255,.28);
}
.gs3d-tag small { font-size: 16px; opacity: .9; }
.gs3d-slider-wrap { width: 100%; padding: 4px 2px; }
.gs3d-slider {
  width: 100%; height: 10px; accent-color: #7c6cff; cursor: pointer;
}
.gs3d-scale {
  display: flex; justify-content: space-between; font-size: 11px; font-weight: 700; color: #7a6a9c;
}
.gs3d-meter {
  position: relative; width: 100%; height: 14px; border-radius: 999px;
  background: #ece5fa; margin: 6px 0 16px; display: none;
}
.gs3d-meter.show { display: block; }
.gs3d-pin {
  position: absolute; top: 50%; transform: translate(-50%, -50%);
  width: 14px; height: 14px; border-radius: 50%; border: 2px solid #fff;
  box-shadow: 0 2px 6px rgba(0,0,0,.22);
}
.gs3d-pin.guess { background: #7c6cff; }
.gs3d-pin.real { background: #22b573; }
.gs3d-pin span {
  position: absolute; top: 16px; left: 50%; transform: translateX(-50%);
  font-size: 10px; font-weight: 800; white-space: nowrap; color: #3a2a5c;
}
.gs3d-res { min-height: 24px; font-size: 13.5px; font-weight: 800; color: #352559; text-align: center; }
.gs3d-mon { width: 58px; height: 58px; object-fit: contain; filter: drop-shadow(0 4px 6px rgba(55,35,110,.22)); }
`;
  document.head.appendChild(st);
}

export function play(stage, { sprite, done }) {
  ensureStyle();
  const round = ITEMS.slice().sort(() => Math.random() - 0.5).slice(0, 5);
  let k = 0, score = 0, alive = true;
  const show = () => {
    const it = round[k], mid = Math.round(it.max / 2);
    stage.innerHTML = `<div class="gs3d">
      <div class="gs3d-hud">
        <div class="gs3d-dots">${round.map((_, i) => `<i class="${i < k ? "done" : i === k ? "now" : ""}"></i>`).join("")}</div>
        <span class="gs3d-pill">⭐ ${score} คะแนน</span>
      </div>
      <div class="gs3d-card">
        <div class="gs3d-pedestal">${it.g}</div>
        <div class="gs3d-name">${it.name}</div>
        <div class="gs3d-tag"><span id="gVal">${mid}</span><small>฿</small></div>
        <div class="gs3d-slider-wrap">
          <input class="gs3d-slider" type="range" id="gRange" min="0" max="${it.max}" step="1" value="${mid}">
          <div class="gs3d-scale"><span>0 ฿</span><span>${it.max} ฿</span></div>
        </div>
        <div class="gs3d-meter" id="gMeter"></div>
        <button class="btn primary block" id="gGo" type="button">🎯 ทายราคานี้!</button>
        <div class="gs3d-res" id="gRes"></div>
      </div>
      <img src="${sprite}" class="gs3d-mon" alt="">
    </div>`;
    const r = stage.querySelector("#gRange"), v = stage.querySelector("#gVal");
    r.oninput = () => { v.textContent = r.value; };
    stage.querySelector("#gGo").onclick = (e) => {
      if (!alive) return;
      e.target.disabled = true; r.disabled = true;
      const g = +r.value, pts = points(g, it.p); score += pts;
      sfx(pts >= 15 ? "win" : pts >= 6 ? "coin" : "boop");
      const meter = stage.querySelector("#gMeter");
      meter.classList.add("show");
      meter.innerHTML = `<i class="gs3d-pin guess" style="left:${(g / it.max) * 100}%"><span>ทาย ${g}฿</span></i>
        <i class="gs3d-pin real" style="left:${(it.p / it.max) * 100}%"><span>จริง ${it.p}฿</span></i>`;
      stage.querySelector("#gRes").innerHTML = `ราคาจริงประมาณ <b>${it.p} ฿</b> · ${pts >= 15 ? "เป๊ะมาก! 🎯" : pts >= 6 ? "ใกล้แล้ว 👍" : "ห่างไปหน่อย 😅"} <b>+${pts}</b>`;
      setTimeout(() => { if (!alive) return; k++; if (k < 5) show(); else done(score); }, 1600);
    };
  };
  show();
  return () => { alive = false; };
}
