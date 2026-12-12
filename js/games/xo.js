// XO (tic-tac-toe) against your monster. Best of 3. The monster plays well but makes mistakes now and then.
import { sfx } from "../sound.js";

const LINES = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];
const winner = (b) => { for (const [a, c, d] of LINES) if (b[a] && b[a] === b[c] && b[a] === b[d]) return { who: b[a], line: [a, c, d] }; return b.every(Boolean) ? { who: "draw" } : null; };

/** Monster move: win > block > centre > corner > any, with a 25% chance of a random move so it can be beaten. */
export function aiMove(b, rnd = Math.random) {
  const free = b.map((v, i) => v ? -1 : i).filter((i) => i >= 0);
  if (!free.length) return -1;
  if (rnd() < 0.25) return free[Math.floor(rnd() * free.length)];
  for (const me of ["O", "X"]) for (const i of free) { const t = [...b]; t[i] = me; if (winner(t)?.who === me) return i; }
  if (free.includes(4)) return 4;
  const corners = [0, 2, 6, 8].filter((i) => free.includes(i));
  return corners.length ? corners[Math.floor(rnd() * corners.length)] : free[0];
}
export { winner };

function ensureStyle() {
  if (document.getElementById("mg-xo-style")) return;
  const st = document.createElement("style");
  st.id = "mg-xo-style";
  st.textContent = `
.xo3d, .xo3d * { box-sizing: border-box; }
.xo3d {
  display: flex; flex-direction: column; align-items: center; gap: 12px;
  width: 100%; max-width: 400px; margin: 0 auto; padding: 14px;
  border-radius: 22px;
  background: linear-gradient(180deg, #f4f0ff 0%, #fff4fa 100%);
  box-shadow: 0 10px 26px rgba(70,45,130,.12), inset 0 1px 0 #fff;
  user-select: none; -webkit-user-select: none;
}
.xo3d-hud {
  width: 100%; display: flex; align-items: center; justify-content: space-between; gap: 6px;
}
.xo3d-pill {
  padding: 5px 12px; border-radius: 999px; font-size: 12.5px; font-weight: 800;
  background: rgba(255,255,255,.92); color: #38285c;
  box-shadow: 0 3px 8px rgba(60,40,120,.08);
}
.xo3d-vs {
  width: 100%; display: flex; align-items: center; justify-content: space-between; gap: 8px;
  padding: 6px 12px; border-radius: 16px; background: rgba(255,255,255,.78);
}
.xo3d-side {
  padding: 5px 12px; border-radius: 12px; font-size: 13px; font-weight: 900;
  transition: transform .2s ease, box-shadow .2s ease;
}
.xo3d-side.me { color: #6c4dff; background: rgba(124,108,255,.12); }
.xo3d-side.op { color: #ff4f86; background: rgba(255,90,138,.12); }
.xo3d-side.turn { transform: scale(1.06); box-shadow: 0 0 0 2px currentColor; }
.xo3d-mon { width: 52px; height: 52px; object-fit: contain; filter: drop-shadow(0 4px 5px rgba(55,35,110,.22)); }
.xo3d-board {
  width: 100%; max-width: 288px; display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 10px;
  padding: 12px; border-radius: 22px;
  background: linear-gradient(160deg, #ffffff 0%, #ede4ff 100%);
  box-shadow: 0 6px 0 #c9b9ee, 0 14px 24px rgba(60,40,120,.16), inset 0 1px 0 #fff;
}
.xo3d-cell {
  aspect-ratio: 1; border: 0; border-radius: 16px; cursor: pointer;
  font-size: 40px; font-weight: 900; line-height: 1;
  background: linear-gradient(180deg, #ffffff 0%, #f6f2ff 100%);
  box-shadow: 0 4px 0 #d4c6f2, 0 6px 10px rgba(60,40,120,.08), inset 0 1px 0 #fff;
  transition: transform .15s ease, box-shadow .15s ease;
}
.xo3d-cell:not(:disabled):active { transform: translateY(2px); box-shadow: 0 2px 0 #d4c6f2; }
.xo3d-cell.X { color: #7052ff; text-shadow: 0 3px 0 rgba(112,82,255,.22); animation: xoPop .28s cubic-bezier(.2,1.5,.35,1); }
.xo3d-cell.O { color: #ff568c; text-shadow: 0 3px 0 rgba(255,86,140,.22); animation: xoPop .28s cubic-bezier(.2,1.5,.35,1); }
.xo3d-cell.win {
  background: linear-gradient(145deg, #fff5c4, #ffd86b);
  box-shadow: 0 4px 0 #d69c24, 0 0 16px rgba(255,200,60,.55);
  animation: xoWin .5s ease infinite alternate;
}
@keyframes xoPop { 0% { transform: scale(.45); } 100% { transform: scale(1); } }
@keyframes xoWin { from { transform: scale(1); } to { transform: scale(1.06); } }
.xo3d-msg { margin: 0; font-size: 13.5px; font-weight: 800; color: #3a2960; text-align: center; }
`;
  document.head.appendChild(st);
}

export function play(stage, { sprite, done }) {
  ensureStyle();
  let b = Array(9).fill(null), round = 1, wins = 0, losses = 0, draws = 0, busy = false, alive = true;
  const draw = (msg = "ตาของเรา · แตะช่องว่าง") => {
    stage.innerHTML = `<div class="xo3d">
      <div class="xo3d-hud">
        <span class="xo3d-pill">รอบ ${round}/3</span>
        <span class="xo3d-pill">💙 ${wins} · 🤝 ${draws} · ❤️ ${losses}</span>
      </div>
      <div class="xo3d-vs">
        <span class="xo3d-side me ${!busy ? "turn" : ""}">✕ เรา</span>
        <img src="${sprite}" alt="" class="xo3d-mon">
        <span class="xo3d-side op ${busy ? "turn" : ""}">◯ น้อง</span>
      </div>
      <div class="xo3d-board">${b.map((v, i) => `<button class="xo3d-cell ${v ? "on " + v : ""}" data-i="${i}" ${v || busy ? "disabled" : ""} type="button">${v === "X" ? "✕" : v === "O" ? "◯" : ""}</button>`).join("")}</div>
      <p class="xo3d-msg">${msg}</p>
    </div>`;
    stage.querySelectorAll(".xo3d-cell").forEach((c) => c.onclick = () => move(+c.dataset.i));
  };
  const end = (w) => {
    if (w.line) stage.querySelectorAll(".xo3d-cell").forEach((c) => w.line.includes(+c.dataset.i) && c.classList.add("win"));
    if (w.who === "X") { wins++; sfx("win"); } else if (w.who === "O") { losses++; sfx("lose"); } else { draws++; sfx("pop"); }
    const msg = w.who === "X" ? "🎉 เราชนะรอบนี้!" : w.who === "O" ? "น้องชนะ! ฮึ่ย~" : "🤝 เสมอกัน!";
    stage.querySelector(".xo3d-msg").textContent = msg;
    setTimeout(() => {
      if (!alive) return;
      if (round >= 3 || wins === 2 || losses === 2) return done(wins * 20 + draws * 8 + 4);
      round++; b = Array(9).fill(null); busy = round % 2 === 0;
      draw(busy ? "น้องเริ่มก่อน…" : undefined); if (busy) setTimeout(monster, 600);
    }, 1300);
  };
  const monster = () => {
    if (!alive) return;
    const i = aiMove(b); if (i >= 0) b[i] = "O"; sfx("boop"); busy = false;
    const w = winner(b); draw(); if (w) { busy = true; stage.querySelectorAll(".xo3d-cell").forEach((c) => c.disabled = true); end(w); }
  };
  const move = (i) => {
    if (busy || b[i]) return;
    b[i] = "X"; sfx("tap"); busy = true;
    const w = winner(b); draw("น้องกำลังคิด…");
    if (w) return end(w);
    setTimeout(monster, 480 + Math.random() * 380);
  };
  draw();
  return () => { alive = false; };
}
