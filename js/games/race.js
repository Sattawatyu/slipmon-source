// Monster race. Four lanes: you and three rivals. Stats (from traits.js raceStats) set base speed, stamina,
// hurdle focus and luck. You tap 💨 to burst (costs stamina) and, in hurdles mode, ⤴ to jump.
import { sfx } from "../sound.js";

export const MODES = {
  sprint:   { name: "วิ่งเร็ว 100 ม.", icon: "⚡", dist: 100, hurdles: 0, drain: 0 },
  hurdles:  { name: "วิ่งข้ามรั้ว", icon: "🚧", dist: 130, hurdles: 5, drain: 0 },
  marathon: { name: "มาราธอน", icon: "🏃", dist: 280, hurdles: 0, drain: 0.035 },
};

const NAMES = ["ตูบตูบ", "มิ้นท์จัง", "ปุยฝ้าย", "โกโก้", "บับเบิ้ล", "ถั่วแดง", "ซูชิ", "เมฆา", "คุกกี้", "ลูกชิ้น", "ไข่ตุ๋น", "น้ำแข็งใส"];
const ARTS = ["puffu", "mochiri", "leafin", "embee", "gemmy", "nocto"];
const MEDALS = ["", "🥇", "🥈", "🥉", "🏅"];

/** Three AI rivals around your power. hard = tournament rivals (stronger and smarter). */
export function makeRivals(me, { hard = false, round = 0, rnd = Math.random } = {}) {
  const used = new Set();
  return [0, 1, 2].map((i) => {
    let name; do name = NAMES[Math.floor(rnd() * NAMES.length)]; while (used.has(name)); used.add(name);
    const f = hard ? 1.02 + round * 0.06 + i * 0.03 + rnd() * 0.05 : 0.82 + rnd() * 0.26;
    const st = {};
    for (const k of ["spd", "sta", "acc", "luk"]) st[k] = Math.max(5, Math.min(100, Math.round(me[k] * f + (rnd() * 10 - 5))));
    const stage = hard ? Math.min(3, 2 + (round >= 1 ? 1 : 0)) : Math.max(1, Math.min(3, Math.round(1 + rnd() * 2)));
    const form = stage === 1 ? "baby" : `${rnd() < 0.5 ? "good" : "evil"}${stage}`;
    return { name, stats: st, sprite: `assets/mon/${ARTS[Math.floor(rnd() * ARTS.length)]}_${form}.webp`, hue: Math.round(rnd() * 360), ai: true, hard };
  });
}

/** Pure simulation step so it can be unit-tested. r = runner, dt seconds, m = mode. */
export function step(r, dt, m, rnd = Math.random) {
  const s = r.stats;
  const base = 8 + s.spd * 0.11;
  let v = base;
  if (r.boostT > 0) { v *= 1.45; r.boostT -= dt; }
  if (r.luckT > 0) { v *= 1.3; r.luckT -= dt; }
  if (r.stunT > 0) { v *= 0.3; r.stunT -= dt; }
  if (r.sta < 0.15) v *= 0.75;
  r.sta = Math.min(1, r.sta + dt * (0.05 + s.sta / 900) - dt * m.drain * (1.4 - s.sta / 100));
  if (rnd() < dt * s.luk / 900) { r.luckT = 0.6; r.lucky = true; }
  if (r.jumpT > 0) r.jumpT -= dt;
  const before = r.pos; r.pos += v * dt;
  // hurdles: crossing one while not in the air trips you up
  for (const h of r.hurdles || []) if (before < h && r.pos >= h && !(r.jumpT > 0)) { r.stunT = 0.7; r.tripped = (r.tripped || 0) + 1; }
  return r;
}
export function boost(r) { if (r.sta < 0.2 || r.boostT > 0) return false; r.sta -= 0.22; r.boostT = 0.7; return true; }
export function jump(r) { if (r.jumpT > 0) return false; r.jumpT = 0.55; return true; }

function ensureStyle() {
  if (document.getElementById("rc3d-style")) return;
  const st = document.createElement("style");
  st.id = "rc3d-style";
  st.textContent = `
.rc3d, .rc3d * { box-sizing: border-box; }
.rc3d {
  position: relative; display: flex; flex-direction: column; gap: 10px;
  width: 100%; max-width: 580px; margin: 0 auto; padding: 12px;
  border-radius: 22px;
  background: linear-gradient(180deg, #dff3ff 0%, #f1f8ff 34%, #e9f9e6 100%);
  box-shadow: 0 10px 26px rgba(60,40,120,.14), inset 0 1px 0 rgba(255,255,255,.95);
  user-select: none; -webkit-user-select: none; overflow: hidden;
}
.rc3d-top {
  display: flex; align-items: center; justify-content: space-between; gap: 8px;
}
.rc3d-title {
  display: inline-flex; align-items: center; gap: 6px;
  padding: 5px 12px; border-radius: 999px; font-size: 13px; font-weight: 800;
  background: rgba(255,255,255,.88); color: #362757;
  box-shadow: 0 3px 8px rgba(50,35,100,.1);
}
.rc3d-rank {
  padding: 5px 12px; border-radius: 999px; font-size: 13px; font-weight: 900;
  background: linear-gradient(135deg, #7c6cff, #ff7eb6); color: #fff;
  box-shadow: 0 4px 10px rgba(124,108,255,.32);
}

/* Stadium Track with subtle 3D depth */
.rc3d-stadium {
  position: relative;
  border-radius: 18px;
  padding: 20px 8px 14px;
  background: linear-gradient(180deg, #62c474 0%, #4eb062 100%);
  box-shadow: inset 0 4px 12px rgba(20,60,30,.18), 0 6px 16px rgba(60,40,120,.14);
  overflow: hidden;
}
.rc3d-bunting {
  position: absolute; top: 0; left: 0; right: 0; height: 14px;
  background: repeating-linear-gradient(90deg,
    #ff6b8a 0 14px, #ffd24a 14px 28px, #6ec6ff 28px 42px, #b38cff 42px 56px);
  opacity: .9;
  clip-path: polygon(0 0, 100% 0, 100% 60%, 96% 100%, 92% 60%, 88% 100%, 84% 60%, 80% 100%, 76% 60%, 72% 100%, 68% 60%, 64% 100%, 60% 60%, 56% 100%, 52% 60%, 48% 100%, 44% 60%, 40% 100%, 36% 60%, 32% 100%, 28% 60%, 24% 100%, 20% 60%, 16% 100%, 12% 60%, 8% 100%, 4% 60%, 0 100%);
}
.rc3d-track {
  position: relative; display: flex; flex-direction: column; gap: 4px;
  padding: 5px; border-radius: 14px;
  background: linear-gradient(180deg, #ea8468 0%, #d86b52 100%);
  box-shadow: inset 0 2px 6px rgba(80,20,10,.22), 0 0 0 2px rgba(255,255,255,.55);
}
.rc3d-marks {
  position: absolute; inset: 0; pointer-events: none;
}
.rc3d-mark {
  position: absolute; top: 0; bottom: 0; width: 1.5px;
  background: rgba(255,255,255,.28);
}
.rc3d-mark span {
  position: absolute; bottom: -10px; left: 50%; transform: translateX(-50%);
  font-size: 8.5px; font-weight: 800; color: rgba(255,255,255,.85);
}
.rc3d-finish {
  position: absolute; top: -4px; bottom: -4px; right: 10%; width: 12px;
  background: repeating-conic-gradient(#fff 0 25%, #2b1e4a 0 50%) 50% / 8px 8px;
  border-left: 2px solid rgba(255,255,255,.9);
  border-right: 2px solid rgba(255,255,255,.9);
  box-shadow: 0 0 10px rgba(255,255,255,.45);
  z-index: 2; pointer-events: none;
}

.rc3d-lane {
  position: relative; height: 56px;
  border-radius: 10px;
  background: rgba(255,255,255,.10);
  border-top: 1.5px dashed rgba(255,255,255,.42);
  border-bottom: 1.5px dashed rgba(255,255,255,.42);
  display: flex; align-items: center;
}
.rc3d-lane.you {
  background: linear-gradient(90deg, rgba(255,244,180,.28), rgba(255,255,255,.16));
  box-shadow: inset 0 0 0 1.5px rgba(255,232,120,.7);
}
.rc3d-lnum {
  position: absolute; left: 6px; top: 4px;
  font-size: 10px; font-weight: 900; color: rgba(255,255,255,.65);
}
.rc3d-lname {
  position: absolute; left: 50px; top: 3px;
  padding: 1px 6px; border-radius: 999px;
  background: rgba(55,20,15,.28);
  font-size: 10px; font-weight: 800; color: #fff;
  text-shadow: 0 1px 2px rgba(40,15,10,.45);
  z-index: 1; pointer-events: none;
}
.rc3d-medal {
  position: absolute; right: 6px; top: 50%; transform: translateY(-50%);
  font-size: 20px; z-index: 5; filter: drop-shadow(0 2px 3px rgba(0,0,0,.35));
}

/* 3D Hurdles */
.rc3d-hurdle {
  position: absolute; bottom: 8px; width: 10px; height: 24px;
  border-radius: 3px 3px 1px 1px;
  background: repeating-linear-gradient(135deg, #fff 0 4px, #ff4d6d 4px 8px);
  border: 1.5px solid #3a244c;
  box-shadow: 2px 3px 0 rgba(58,36,76,.35), 0 4px 5px rgba(0,0,0,.22);
  z-index: 3; pointer-events: none;
}

/* Runner sprite + shadow + FX */
.rc3d-runner {
  position: absolute; left: 0; bottom: 5px;
  width: 44px; height: 44px; z-index: 4;
  will-change: left;
}
.rc3d-shadow {
  position: absolute; left: 50%; bottom: 1px; width: 30px; height: 8px; margin-left: -15px;
  border-radius: 50%; background: rgba(40,18,12,.32);
  transition: transform .15s ease, opacity .15s ease;
}
.rc3d-runner img {
  position: relative; width: 44px; height: 44px; object-fit: contain;
  transform-origin: center bottom;
  filter: drop-shadow(0 2px 2px rgba(40,20,60,.25));
  transition: transform .14s ease;
}
.rc3d-runner.running img {
  animation: rcStride .28s ease-in-out infinite;
}
.rc3d-runner.boosting img {
  animation: rcStride .16s ease-in-out infinite;
  filter: drop-shadow(-4px 0 6px rgba(255,210,74,.85)) drop-shadow(0 2px 3px rgba(40,20,60,.25));
}
.rc3d-runner.jumping img {
  animation: none;
  transform: translateY(-22px) rotate(-10deg) scale(1.06);
}
.rc3d-runner.jumping .rc3d-shadow {
  transform: scale(.55); opacity: .45;
}
.rc3d-runner.stunned img {
  animation: rcTrip .22s linear infinite;
  filter: saturate(.5);
}
@keyframes rcStride {
  0%, 100% { transform: translateY(0) rotate(5deg) scale(1.04, .96); }
  50% { transform: translateY(-5px) rotate(-4deg) scale(.97, 1.05); }
}
@keyframes rcTrip {
  0%, 100% { transform: translateX(-2px) rotate(-12deg); }
  50% { transform: translateX(2px) rotate(12deg); }
}
.rc3d-fx {
  position: absolute; left: -12px; top: -10px; font-size: 18px; opacity: 0; pointer-events: none;
}
.rc3d-fx.go { animation: rcFxPop .65s ease-out forwards; }
@keyframes rcFxPop {
  0% { opacity: 1; transform: translate(0, 4px) scale(.7); }
  100% { opacity: 0; transform: translate(-18px, -16px) scale(1.3); }
}

/* Stamina & Controls */
.rc3d-hud {
  display: flex; flex-direction: column; gap: 8px;
  padding: 10px 12px; border-radius: 16px;
  background: rgba(255,255,255,.88);
  box-shadow: 0 4px 12px rgba(60,40,120,.08);
}
.rc3d-sta-row {
  display: flex; align-items: center; gap: 8px; font-size: 12px; font-weight: 800; color: #43326b;
}
.rc3d-bar {
  flex: 1; height: 12px; border-radius: 999px;
  background: #ece5fa; overflow: hidden;
  box-shadow: inset 0 2px 4px rgba(50,30,100,.14);
}
.rc3d-bar i {
  display: block; height: 100%; width: 100%; border-radius: 999px;
  background: linear-gradient(90deg, #3fd08b, #ffd24a);
  transition: width .08s linear, background .2s ease;
}
.rc3d-bar i.low { background: linear-gradient(90deg, #ff6b8a, #ff9a3c); }
.rc3d-btns {
  display: flex; gap: 8px;
}
.rc3d-btns .btn {
  flex: 1; padding: 12px 14px; font-size: 15px; font-weight: 800; border-radius: 14px;
}

/* Countdown overlay */
.rc3d-count {
  position: absolute; inset: 0; display: flex; align-items: center; justify-content: center;
  font-size: 64px; font-weight: 900; color: #fff;
  text-shadow: 0 6px 0 #5b3ec8, 0 12px 24px rgba(40,20,90,.45);
  background: rgba(34,22,64,.24); backdrop-filter: blur(2px);
  z-index: 20; pointer-events: none;
}
.rc3d-count.pop { animation: rcCountPop .55s cubic-bezier(.2,1.4,.35,1); }
.rc3d-count.go { color: #ffe156; text-shadow: 0 6px 0 #d95d24, 0 12px 26px rgba(40,20,90,.5); }
@keyframes rcCountPop { 0% { transform: scale(1.7); opacity: 0; } 100% { transform: scale(1); opacity: 1; } }
`;
  document.head.appendChild(st);
}

export function play(stage, { mode = "sprint", me, rivals, title = "", done }) {
  ensureStyle();
  const m = MODES[mode];
  const hurdles = m.hurdles ? Array.from({ length: m.hurdles }, (_, i) => Math.round(m.dist * (0.18 + i * 0.16))) : [];
  const runners = [{ ...me, you: true }, ...rivals].map((r) => ({ ...r, pos: 0, sta: 1, boostT: 0, jumpT: 0, stunT: 0, luckT: 0, hurdles, fin: null }));

  stage.innerHTML = `<div class="rc3d">
    <div class="rc3d-top">
      <b class="rc3d-title">${m.icon} ${title || m.name}</b>
      <span class="rc3d-rank" id="rRank">อันดับ 1/4</span>
    </div>
    <div class="rc3d-stadium">
      <div class="rc3d-bunting"></div>
      <div class="rc3d-track">
        <div class="rc3d-marks">
          ${[25, 50, 75].map((pct) => `<i class="rc3d-mark" style="left:${pct * 0.86}%"><span>${Math.round(m.dist * pct / 100)}ม.</span></i>`).join("")}
        </div>
        ${runners.map((r, i) => `<div class="rc3d-lane ${r.you ? "you" : ""}">
          <span class="rc3d-lnum">${i + 1}</span>
          <span class="rc3d-lname">${r.you ? "⭐ " : ""}${r.name}</span>
          ${hurdles.map((h) => `<i class="rc3d-hurdle" style="left:calc(${(h / m.dist) * 100}% * .86 + 34px)"></i>`).join("")}
          <div class="rc3d-runner" data-i="${i}">
            <span class="rc3d-shadow"></span>
            <img src="${r.sprite}" alt="" style="${r.hue ? `filter:hue-rotate(${r.hue}deg)` : ""}">
            <span class="rc3d-fx"></span>
          </div>
          <span class="rc3d-medal" data-m="${i}"></span>
        </div>`).join("")}
        <i class="rc3d-finish"></i>
      </div>
    </div>
    <div class="rc3d-hud">
      <div class="rc3d-sta-row"><span>⚡ แรงวิ่ง</span><div class="rc3d-bar"><i id="rSta"></i></div></div>
      <div class="rc3d-btns">
        ${m.hurdles ? `<button class="btn race-jump" id="rJump">⤴ กระโดด</button>` : ""}
        <button class="btn primary race-boost" id="rBoost">💨 พุ่ง!</button>
      </div>
    </div>
    <div class="rc3d-count" id="rCount">3</div>
  </div>`;

  const els = [...stage.querySelectorAll(".rc3d-runner")];
  const medals = [...stage.querySelectorAll(".rc3d-medal")];
  const staBar = stage.querySelector("#rSta");
  const rankEl = stage.querySelector("#rRank");
  const you = runners[0];
  let raf = 0, last = 0, t = 0, started = false, alive = true, finished = 0;

  const fx = (i, g) => {
    const f = els[i]?.querySelector(".rc3d-fx");
    if (!f) return;
    f.textContent = g; f.classList.remove("go"); void f.offsetWidth; f.classList.add("go");
  };
  const doBoost = () => { if (started && !you.fin && boost(you)) { sfx("tap"); fx(0, "💨"); } };
  const doJump = () => { if (started && !you.fin && jump(you)) { sfx("boop"); fx(0, "⤴"); } };

  stage.querySelector("#rBoost").onclick = doBoost;
  const jb = stage.querySelector("#rJump"); if (jb) jb.onclick = doJump;
  const keys = (e) => {
    if (e.code === "Space" || e.key === "ArrowRight") { e.preventDefault(); doBoost(); }
    if (e.key === "ArrowUp") { e.preventDefault(); doJump(); }
  };
  addEventListener("keydown", keys);

  const ai = (r, idx) => {
    const left = m.dist - r.pos;
    const next = hurdles.find((h) => h > r.pos);
    if (next !== undefined && next - r.pos < 3.2 && !(r.jumpT > 0) && !r.tried?.includes(next)) {
      (r.tried ||= []).push(next);
      if (Math.random() < 0.5 + r.stats.acc / 220 + (r.hard ? 0.15 : 0)) jump(r);
    }
    const keep = r.hard ? (left < m.dist * 0.25 ? 0.2 : 0.45) : 0.6;
    if (r.sta > keep && Math.random() < (r.hard ? 0.09 : 0.05)) {
      if (boost(r)) fx(idx, "💨");
    }
  };

  const frame = (now) => {
    if (!alive) return;
    const dt = Math.min(0.05, (now - (last || now)) / 1000); last = now; t += dt;
    for (let i = 0; i < runners.length; i++) {
      const r = runners[i];
      if (r.fin) continue;
      if (r.ai) ai(r, i);
      const wasLucky = r.luckT > 0, tripped = r.tripped || 0;
      step(r, dt, m);
      if (!wasLucky && r.luckT > 0) fx(i, "✨");
      if ((r.tripped || 0) > tripped) { fx(i, "💫"); if (r.you) sfx("boop"); }
      if (r.pos >= m.dist) {
        r.pos = m.dist; r.fin = t; r.place = ++finished;
        if (medals[i]) medals[i].textContent = MEDALS[r.place] || "";
        if (r.you) sfx(r.place === 1 ? "win" : "pop");
      }
    }
    runners.forEach((r, i) => {
      els[i].style.left = `calc(${(r.pos / m.dist) * 100}% * .86)`;
      els[i].classList.toggle("running", started && !r.fin);
      els[i].classList.toggle("boosting", r.boostT > 0 || r.luckT > 0);
      els[i].classList.toggle("jumping", r.jumpT > 0);
      els[i].classList.toggle("stunned", r.stunT > 0);
    });
    staBar.style.width = `${Math.max(0, Math.min(100, you.sta * 100))}%`;
    staBar.classList.toggle("low", you.sta < 0.2);
    const order = [...runners].sort((a, b) => (a.fin ?? 1e9) - (b.fin ?? 1e9) || b.pos - a.pos);
    rankEl.textContent = `อันดับ ${order.indexOf(you) + 1}/4`;
    if (you.fin && finished >= 2 || finished === 4) {
      runners.filter((r) => !r.fin).sort((a, b) => b.pos - a.pos).forEach((r) => {
        r.fin = t + 1; r.place = ++finished;
        const idx = runners.indexOf(r);
        if (medals[idx]) medals[idx].textContent = MEDALS[r.place] || "";
      });
      alive = false; removeEventListener("keydown", keys);
      const place = you.place;
      setTimeout(() => done?.(place, runners.slice().sort((a, b) => a.place - b.place)), 700);
      return;
    }
    raf = requestAnimationFrame(frame);
  };

  // 3-2-1-GO!
  const cnt = stage.querySelector("#rCount");
  [3, 2, 1].forEach((n, k) => setTimeout(() => {
    if (!alive) return;
    cnt.textContent = n; cnt.classList.remove("pop"); void cnt.offsetWidth; cnt.classList.add("pop"); sfx("tap");
  }, k * 650));
  setTimeout(() => {
    if (!alive) return;
    cnt.textContent = "GO!"; cnt.classList.add("pop", "go"); sfx("happy");
    started = true; raf = requestAnimationFrame(frame);
    setTimeout(() => cnt.remove(), 550);
  }, 1950);

  return () => { alive = false; cancelAnimationFrame(raf); removeEventListener("keydown", keys); };
}
