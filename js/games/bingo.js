// Bingo against your monster: both get a 5×5 card of 1–25. Take turns calling a number (tap one on your card);
// it is marked on both cards. The first to complete 3 lines (rows, columns or diagonals) wins.
import { sfx } from "../sound.js";

const NEED = 3;
export function shuffle(rnd = Math.random) { const a = [...Array(25)].map((_, i) => i + 1); for (let i = 24; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

function lineIndices(card, called) {
  const m = card.map((n) => called.has(n)), win = new Set();
  let n = 0;
  for (let r = 0; r < 5; r++) {
    const idx = [0, 1, 2, 3, 4].map((c) => r * 5 + c);
    if (idx.every((i) => m[i])) { n++; idx.forEach((i) => win.add(i)); }
  }
  for (let c = 0; c < 5; c++) {
    const idx = [0, 1, 2, 3, 4].map((r) => r * 5 + c);
    if (idx.every((i) => m[i])) { n++; idx.forEach((i) => win.add(i)); }
  }
  const d1 = [0, 6, 12, 18, 24], d2 = [4, 8, 12, 16, 20];
  if (d1.every((i) => m[i])) { n++; d1.forEach((i) => win.add(i)); }
  if (d2.every((i) => m[i])) { n++; d2.forEach((i) => win.add(i)); }
  return { count: n, win };
}
export function lines(card, called) { return lineIndices(card, called).count; }

/** Monster picks the uncalled number that adds the most to its own lines. */
export function aiPick(card, called) {
  let best = null, bestV = -1;
  for (const n of card) {
    if (called.has(n)) continue;
    const t = new Set(called); t.add(n);
    const v = lines(card, t) * 10 + Math.random();
    if (v > bestV) { bestV = v; best = n; }
  }
  return best;
}

function ensureStyle() {
  if (document.getElementById("mg-bingo-style")) return;
  const st = document.createElement("style");
  st.id = "mg-bingo-style";
  st.textContent = `
.bg3d, .bg3d * { box-sizing: border-box; }
.bg3d {
  display: flex; flex-direction: column; align-items: center; gap: 10px;
  width: 100%; max-width: 440px; margin: 0 auto; padding: 12px;
  border-radius: 22px;
  background: linear-gradient(180deg, #f5f0ff 0%, #fff3f8 100%);
  box-shadow: 0 10px 26px rgba(70,45,130,.12), inset 0 1px 0 #fff;
  user-select: none; -webkit-user-select: none;
}
.bg3d-hud {
  width: 100%; display: flex; align-items: center; justify-content: space-between; gap: 6px;
}
.bg3d-pill {
  padding: 5px 12px; border-radius: 999px; font-size: 12.5px; font-weight: 800;
  background: rgba(255,255,255,.92); color: #38285c;
  box-shadow: 0 3px 8px rgba(60,40,120,.08);
}
.bg3d-top {
  width: 100%; display: flex; align-items: center; justify-content: space-between; gap: 10px;
  padding: 8px 12px; border-radius: 16px;
  background: rgba(255,255,255,.78);
  box-shadow: inset 0 1px 0 #fff, 0 4px 10px rgba(60,40,120,.06);
}
.bg3d-op { display: flex; align-items: center; gap: 8px; }
.bg3d-mon { width: 46px; height: 46px; object-fit: contain; filter: drop-shadow(0 3px 4px rgba(50,30,100,.2)); }
.bg3d-mini {
  display: grid; grid-template-columns: repeat(5, 8px); gap: 2.5px;
  padding: 4px; border-radius: 8px; background: rgba(124,108,255,.1);
}
.bg3d-mini i { width: 8px; height: 8px; border-radius: 2px; background: rgba(120,100,180,.22); }
.bg3d-mini i.on { background: #ff5a8a; box-shadow: 0 0 4px rgba(255,90,138,.55); }
.bg3d-ball {
  width: 46px; height: 46px; border-radius: 50%;
  display: flex; align-items: center; justify-content: center;
  font-size: 18px; font-weight: 900; color: #fff;
  background: radial-gradient(circle at 32% 28%, #ffe17d, #ff8f3c 65%, #e65c2e);
  border: 2.5px solid #fff;
  box-shadow: 0 4px 12px rgba(230,92,46,.35);
  animation: bgBallPop .35s cubic-bezier(.2,1.4,.35,1);
}
@keyframes bgBallPop { 0% { transform: scale(.55) rotate(-18deg); } 100% { transform: scale(1) rotate(0); } }
.bg3d-card {
  width: 100%; display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 6px;
  padding: 8px; border-radius: 18px;
  background: linear-gradient(180deg, #fff, #f1ebff);
  box-shadow: 0 5px 0 #cfc1ef, 0 12px 22px rgba(60,40,120,.14);
}
.bg3d-cell {
  position: relative; aspect-ratio: 1; border: 0; border-radius: 12px; cursor: pointer;
  font: inherit; font-size: clamp(14px, 4vw, 18px); font-weight: 900; color: #3b2a66;
  background: linear-gradient(180deg, #ffffff 0%, #f5f1ff 100%);
  box-shadow: 0 3px 0 #d4c7f2, 0 4px 6px rgba(60,40,120,.08), inset 0 1px 0 #fff;
  transition: transform .15s ease, box-shadow .15s ease, background .2s ease;
}
.bg3d-cell:not(:disabled):active { transform: translateY(2px); box-shadow: 0 1px 0 #d4c7f2; }
.bg3d-cell.on {
  color: #fff;
  background: linear-gradient(145deg, #8b6eff 0%, #ff76b2 100%);
  box-shadow: 0 3px 0 #6c4ed4, 0 5px 10px rgba(124,108,255,.32);
}
.bg3d-cell.last {
  box-shadow: 0 0 0 2.5px #ffd24a, 0 3px 0 #6c4ed4, 0 6px 14px rgba(255,200,50,.45);
  animation: bgStamp .32s cubic-bezier(.2,1.4,.35,1);
}
.bg3d-cell.line {
  background: linear-gradient(145deg, #ffbe3b 0%, #ff7b54 100%);
  box-shadow: 0 3px 0 #c96818, 0 0 12px rgba(255,180,40,.5);
}
@keyframes bgStamp { 0% { transform: scale(1.22); } 100% { transform: scale(1); } }
.bg3d-msg {
  margin: 0; font-size: 13px; font-weight: 800; color: #3a2960; text-align: center;
}
`;
  document.head.appendChild(st);
}

export function play(stage, { sprite, done }) {
  ensureStyle();
  const me = shuffle(), mon = shuffle(), called = new Set();
  let busy = false, alive = true, last = null;

  const draw = (msg) => {
    const myRes = lineIndices(me, called), monRes = lineIndices(mon, called);
    const cell = (n, idx) => {
      const on = called.has(n), inLine = myRes.win.has(idx);
      return `<button class="bg3d-cell ${on ? "on" : ""} ${inLine ? "line" : ""} ${n === last ? "last" : ""}" data-n="${n}" ${on || busy ? "disabled" : ""} type="button">${n}</button>`;
    };
    const mini = (n) => `<i class="${called.has(n) ? "on" : ""}"></i>`;
    stage.innerHTML = `<div class="bg3d">
      <div class="bg3d-hud">
        <span class="bg3d-pill">💙 เรา ${myRes.count}/${NEED} แถว</span>
        <span class="bg3d-pill">❤️ น้อง ${monRes.count}/${NEED} แถว</span>
      </div>
      <div class="bg3d-top">
        <div class="bg3d-op">
          <img src="${sprite}" alt="" class="bg3d-mon">
          <div class="bg3d-mini">${mon.map(mini).join("")}</div>
        </div>
        <div class="bg3d-ball">${last ?? "🎱"}</div>
      </div>
      <div class="bg3d-card">${me.map(cell).join("")}</div>
      <p class="bg3d-msg">${msg || (busy ? "🤖 น้องกำลังเลือกเลข…" : "ตาของเรา · แตะเลขเพื่อขาน")}</p>
    </div>`;
    stage.querySelectorAll(".bg3d-cell").forEach((c) => c.onclick = () => call(+c.dataset.n, true));
  };

  const check = () => {
    const a = lines(me, called), b = lines(mon, called);
    if (a >= NEED || b >= NEED) {
      busy = true;
      const win = a >= NEED && b < NEED, tie = a >= NEED && b >= NEED;
      sfx(win ? "win" : tie ? "pop" : "lose");
      draw(win ? "🎉 บิงโก! เราชนะแล้ว!" : tie ? "🤝 บิงโกพร้อมกัน เสมอ!" : "น้องบิงโกก่อน! ฮึ่ย~");
      setTimeout(() => alive && done(win ? 24 : tie ? 12 : 6), 1400);
      return true;
    }
    return false;
  };

  const call = (n, mine) => {
    if (!alive || called.has(n) || (mine && busy)) return;
    called.add(n); last = n; sfx(mine ? "tap" : "boop");
    if (check()) return;
    busy = mine; draw();
    if (mine) setTimeout(() => { const p = aiPick(mon, called); busy = false; if (p) call(p, false); }, 650 + Math.random() * 450);
  };

  draw();
  return () => { alive = false; };
}
