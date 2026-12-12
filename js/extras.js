// First-run intro slides and the shareable monthly summary card.
import { sfx } from "./sound.js";
import { lang, tr } from "./i18n.js";

const T = (s) => (lang() === "en" ? tr(s) : s);
const INTRO_KEY = "slipmon.intro";

// ---------------------------------------------------------------- intro (shown once on a fresh install)
const SLIDES = [
  { k: "scan", title: "สแกนสลิป จดเงินให้เอง", text: "เลือกรูปสลิปโอนเงิน แอปอ่านยอด วันที่ และหมวดให้อัตโนมัติ ไม่ต้องพิมพ์เอง" },
  { k: "coin", title: "จดทุกวัน ได้เหรียญ", text: "ทุกรายการได้เหรียญกับพลังฟักไข่ จดต่อเนื่องทุกวันยิ่งได้เยอะ" },
  { k: "egg", title: "ฟักไข่ เลี้ยงน้อง", text: "น้องโตตามนิสัยการใช้เงินของเรา ออมเก่งน้องจะวิวัฒนาการสายดี" },
  { k: "play", title: "เล่น แต่งตัว ชวนเพื่อน", text: "มินิเกม ร้านค้า หมวกลิมิเต็ด และห้องชิลกับเพื่อนออนไลน์" },
];
const art = (k, sp) => ({
  scan: `<div class="in-phone"><div class="in-slip">🧾<i></i><i></i><i></i></div><div class="in-amt">฿65</div><span class="in-cat">🍜</span></div>`,
  coin: `<img class="in-mon" src="${sp}" alt="">${[0, 1, 2, 3, 4, 5].map((i) => `<span class="in-coin" style="left:${18 + i * 13}%;animation-delay:${i * 0.22}s">🪙</span>`).join("")}`,
  egg: `<div class="in-egg">🥚</div><img class="in-mon in-hatch" src="${sp}" alt=""><span class="in-spark">✨</span>`,
  play: `<img class="in-mon" src="${sp}" alt="">${["🎮", "🎩", "⚽", "🛋️", "🎲"].map((e, i) => `<span class="in-orb" style="animation-delay:${-i * 1.2}s">${e}</span>`).join("")}`,
}[k]);

export function introSeen() { return !!localStorage.getItem(INTRO_KEY); }
export function showIntro({ sprite = "assets/mon/puffu_baby.webp", force = false } = {}) {
  if (!force && introSeen()) return;
  const ov = document.createElement("div");
  ov.className = "intro"; ov.setAttribute("role", "dialog");
  ov.innerHTML = `<div class="intro-card">
    <button class="intro-skip" type="button">ข้าม</button>
    <div class="intro-view"><div class="intro-track">${SLIDES.map((s) => `<section class="intro-slide" data-k="${s.k}">
      <div class="intro-art">${art(s.k, sprite)}</div><h2 class="fun">${s.title}</h2><p>${s.text}</p></section>`).join("")}</div></div>
    <div class="intro-dots">${SLIDES.map((_, i) => `<i data-i="${i}"></i>`).join("")}</div>
    <button class="btn primary block intro-next" type="button">ถัดไป</button></div>`;
  document.body.appendChild(ov);
  const track = ov.querySelector(".intro-track"), next = ov.querySelector(".intro-next");
  let i = 0;
  const show = (n) => {
    i = Math.max(0, Math.min(SLIDES.length - 1, n));
    track.style.transform = `translateX(${-i * 100}%)`;
    ov.querySelectorAll(".intro-slide").forEach((s, k) => s.classList.toggle("on", k === i));
    ov.querySelectorAll(".intro-dots i").forEach((d, k) => d.classList.toggle("on", k === i));
    next.textContent = T(i === SLIDES.length - 1 ? "เริ่มเลย!" : "ถัดไป");
  };
  const done = () => { localStorage.setItem(INTRO_KEY, "1"); ov.classList.add("out"); setTimeout(() => ov.remove(), 350); sfx("happy"); };
  next.onclick = () => { sfx("tap"); i === SLIDES.length - 1 ? done() : show(i + 1); };
  ov.querySelector(".intro-skip").onclick = done;
  ov.querySelectorAll(".intro-dots i").forEach((d) => d.onclick = () => show(+d.dataset.i));
  // swipe
  let x0 = null;
  const view = ov.querySelector(".intro-view");
  view.addEventListener("pointerdown", (e) => { x0 = e.clientX; });
  view.addEventListener("pointerup", (e) => { if (x0 == null) return; const dx = e.clientX - x0; x0 = null; if (Math.abs(dx) > 40) show(i + (dx < 0 ? 1 : -1)); });
  show(0);
}

// ---------------------------------------------------------------- monthly summary card (canvas, shareable)
const MONTHS = ["มกราคม", "กุมภาพันธ์", "มีนาคม", "เมษายน", "พฤษภาคม", "มิถุนายน", "กรกฎาคม", "สิงหาคม", "กันยายน", "ตุลาคม", "พฤศจิกายน", "ธันวาคม"];
const MONTHS_EN = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const loadImg = (src) => new Promise((res) => { const im = new Image(); im.onload = () => res(im); im.onerror = () => res(null); im.src = src; });
function rr(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
const money = (n) => "฿" + Math.round(n).toLocaleString("en-US");

/** data = { mk, out, inc, cats: [[icon, name, amount, color, count]], days, logged, pet: { name, sprite } | null } */
export async function drawMonthCard(cv, data, { hide = false } = {}) {
  const W = 1080, H = 1350, c = cv.getContext("2d");
  cv.width = W; cv.height = H;
  const font = getComputedStyle(document.body).fontFamily || "sans-serif";
  const F = (w, s) => `${w} ${s}px ${font}`;
  const en = lang() === "en";
  const [y, m] = data.mk.split("-").map(Number);
  // background
  const g = c.createLinearGradient(0, 0, W, H); g.addColorStop(0, "#9b7bff"); g.addColorStop(0.55, "#c98cff"); g.addColorStop(1, "#ff9cc8");
  c.fillStyle = g; c.fillRect(0, 0, W, H);
  c.fillStyle = "rgba(255,255,255,.18)";
  for (let k = 0; k < 26; k++) { const px = (k * 397) % W, py = (k * 613) % H, r = 6 + (k * 7) % 18; c.beginPath(); c.arc(px, py, r, 0, 7); c.fill(); }
  // glass panel
  c.save(); c.shadowColor = "rgba(60,20,110,.25)"; c.shadowBlur = 40; c.shadowOffsetY = 14;
  rr(c, 60, 150, W - 120, H - 260, 56); c.fillStyle = "rgba(255,255,255,.9)"; c.fill(); c.restore();
  // header
  c.fillStyle = "#fff"; c.font = F(800, 46); c.textBaseline = "middle";
  c.fillText(en ? "My month" : "สรุปเดือนของฉัน", 80, 82);
  c.font = F(700, 34); c.textAlign = "right";
  c.fillText(en ? `${MONTHS_EN[m - 1]} ${y}` : `${MONTHS[m - 1]} ${y + 543}`, W - 80, 82); c.textAlign = "left";
  // monster
  if (data.pet?.sprite) {
    const im = await loadImg(data.pet.sprite);
    if (im) { const s = 300; c.save(); c.shadowColor = "rgba(60,20,110,.25)"; c.shadowBlur = 24; c.drawImage(im, W - 120 - s + 30, 170, s, s * im.height / im.width); c.restore(); }
  }
  // big numbers
  const left = 120;
  c.fillStyle = "#7a6aa8"; c.font = F(700, 34); c.fillText(T("ใช้ไปทั้งเดือน"), left, 250);
  c.fillStyle = "#3a2470"; c.font = F(900, 104);
  c.fillText(hide ? "฿ • • • •" : money(data.out), left, 345);
  const saved = data.inc ? Math.round((data.inc - data.out) / data.inc * 100) : null;
  c.font = F(800, 38);
  if (saved != null) { c.fillStyle = saved >= 0 ? "#22a865" : "#e8334a"; c.fillText(saved >= 0 ? (en ? `Saved ${saved}% of income 🎉` : `เก็บได้ ${saved}% ของรายรับ 🎉`) : (en ? `Spent ${-saved}% over income` : `ใช้เกินรายรับ ${-saved}%`), left, 430); }
  else { c.fillStyle = "#7a6aa8"; c.fillText(en ? `${data.logged} days logged` : `จดเงิน ${data.logged} วัน`, left, 430); }
  // categories
  c.fillStyle = "#3a2470"; c.font = F(800, 40); c.fillText(T("ใช้เงินไปกับอะไร"), left, 540);
  const top = data.cats.slice(0, 4), maxV = Math.max(1, ...top.map((x) => x[2]));
  top.forEach(([icon, name, v, color, n], k) => {
    const yy = 620 + k * 125;
    c.font = F(400, 58); c.fillText(icon, left, yy);
    c.fillStyle = "#3a2470"; c.font = F(800, 36); c.fillText(T(name), left + 90, yy - 22);
    c.fillStyle = "#8a7ab8"; c.font = F(700, 28);
    const pct = data.out ? Math.round(v / data.out * 100) : 0;
    c.fillText(hide ? `${pct}%` : `${money(v)} · ${pct}%`, left + 90, yy + 22);
    rr(c, left + 420, yy - 16, 420, 32, 16); c.fillStyle = "#efe9ff"; c.fill();
    rr(c, left + 420, yy - 16, Math.max(32, 420 * v / maxV), 32, 16); c.fillStyle = color || "#9b7bff"; c.fill();
    c.fillStyle = "#3a2470";
  });
  if (!top.length) { c.fillStyle = "#8a7ab8"; c.font = F(700, 34); c.fillText(T("ยังไม่มีรายจ่ายเดือนนี้"), left, 640); }
  // fun line
  if (top[0]) {
    c.fillStyle = "#6a4bd8"; c.font = F(800, 36);
    const n = top[0][4] || 0;
    const line = en ? `Top: ${top[0][0]} ${tr(top[0][1])} · ${n} entries` : `ใช้เยอะสุด ${top[0][0]} ${top[0][1]} · ${n} รายการ`;
    c.fillText(line, left, 1150);
  }
  if (data.pet?.name) { c.fillStyle = "#8a7ab8"; c.font = F(700, 30); c.fillText(en ? `with ${data.pet.name} 💜` : `กับ ${data.pet.name} 💜`, left, 1205); }
  // footer
  c.fillStyle = "#fff"; c.font = F(800, 34); c.textAlign = "center";
  c.fillText(en ? "Slipmon · scan slips, raise monsters" : "Slipmon · สแกนสลิป เลี้ยงมอน", W / 2, H - 52); c.textAlign = "left";
  return cv;
}

export async function shareMonthPng(cv, name) {
  const blob = await new Promise((r) => cv.toBlob(r, "image/png"));
  const file = new File([blob], name, { type: "image/png" });
  try { if (navigator.canShare?.({ files: [file] })) { await navigator.share({ files: [file], title: "Slipmon" }); return "shared"; } } catch { return "cancel"; }
  const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  return "saved";
}

// ---------------------------------------------------------------- styles
let styled = false;
export function extrasStyle() {
  if (styled) return; styled = true;
  const st = document.createElement("style");
  st.textContent = `
.intro { position: fixed; inset: 0; z-index: 9500; display: grid; place-items: center; padding: 18px; background: rgba(60,30,120,.35); -webkit-backdrop-filter: blur(14px); backdrop-filter: blur(14px); animation: inFade .35s ease-out; }
.intro.out { transition: opacity .35s; opacity: 0; }
@keyframes inFade { from { opacity: 0; } }
.intro-card { position: relative; width: min(380px, 100%); padding: 22px 18px 18px; border-radius: 30px; background: rgba(255,255,255,.92); box-shadow: 0 20px 50px rgba(50,20,110,.35); color: #2c2150; text-align: center; animation: inPop .45s cubic-bezier(.2,1.4,.4,1); }
@keyframes inPop { from { transform: scale(.85) translateY(20px); opacity: 0; } }
.intro-skip { position: absolute; top: 12px; right: 14px; border: 0; background: none; color: #8a7ab8; font-weight: 700; cursor: pointer; z-index: 2; }
.intro-view { overflow: hidden; touch-action: pan-y; }
.intro-track { display: flex; transition: transform .45s cubic-bezier(.3,1.2,.4,1); }
.intro-slide { flex: 0 0 100%; padding: 4px 6px; }
.intro-slide h2 { margin: 12px 0 6px; font-size: 22px; color: #3a2470; }
.intro-slide p { margin: 0; font-size: 14px; line-height: 1.55; color: #5a4a88; min-height: 66px; }
.intro-art { position: relative; height: 210px; border-radius: 24px; overflow: hidden; background: linear-gradient(160deg, #efe6ff, #ffe6f2); }
.intro-dots { display: flex; justify-content: center; gap: 7px; margin: 14px 0; }
.intro-dots i { width: 8px; height: 8px; border-radius: 8px; background: #dcd2ff; cursor: pointer; transition: width .3s, background .3s; }
.intro-dots i.on { width: 24px; background: #7a4dff; }
.in-mon { position: absolute; left: 50%; bottom: 14px; width: 130px; transform: translateX(-50%); filter: drop-shadow(0 8px 10px rgba(60,30,120,.25)); }
.intro-slide.on .in-mon { animation: inBob 1.6s ease-in-out infinite; }
@keyframes inBob { 50% { transform: translateX(-50%) translateY(-8px); } }
.in-phone { position: absolute; left: 50%; top: 18px; width: 120px; height: 176px; margin-left: -60px; border-radius: 22px; background: #2c2150; box-shadow: 0 10px 22px rgba(40,20,90,.3); }
.in-phone::before { content: ""; position: absolute; inset: 8px; border-radius: 16px; background: #f7f3ff; }
.in-slip { position: absolute; left: 22px; right: 22px; top: 24px; height: 92px; border-radius: 10px; background: #fff; box-shadow: 0 4px 10px rgba(0,0,0,.12); font-size: 26px; padding-top: 6px; }
.in-slip i { display: block; height: 6px; margin: 6px 10px 0; border-radius: 4px; background: #e6dcff; }
.intro-slide.on .in-slip { animation: inSlip 2.6s ease-in-out infinite; }
@keyframes inSlip { 0% { transform: translateY(-130px) rotate(-8deg); opacity: 0; } 25%, 80% { transform: none; opacity: 1; } 100% { opacity: 0; } }
.in-amt { position: absolute; left: 0; right: 0; bottom: 34px; font: 900 24px/1 sans-serif; color: #7a4dff; opacity: 0; }
.intro-slide.on .in-amt { animation: inAmt 2.6s ease-in-out infinite; }
@keyframes inAmt { 0%, 35% { opacity: 0; transform: scale(.6); } 45%, 80% { opacity: 1; transform: none; } 100% { opacity: 0; } }
.in-cat { position: absolute; right: -14px; top: 30px; font-size: 30px; opacity: 0; }
.intro-slide.on .in-cat { animation: inAmt 2.6s .25s ease-in-out infinite; }
.in-coin { position: absolute; top: -30px; font-size: 26px; }
.intro-slide.on .in-coin { animation: inCoin 1.6s ease-in infinite; }
@keyframes inCoin { 0% { transform: translateY(0) rotate(0); opacity: 0; } 10% { opacity: 1; } 100% { transform: translateY(190px) rotate(360deg); opacity: 0; } }
.in-egg { position: absolute; left: 50%; top: 40px; font-size: 100px; transform: translateX(-50%); }
.intro-slide.on .in-egg { animation: inEgg 3s ease-in-out infinite; }
@keyframes inEgg { 0%, 10% { transform: translateX(-50%) rotate(0); opacity: 1; } 15%, 25%, 35% { transform: translateX(-50%) rotate(-12deg); } 20%, 30%, 40% { transform: translateX(-50%) rotate(12deg); } 48% { transform: translateX(-50%) scale(1.25); opacity: 1; } 55%, 100% { opacity: 0; transform: translateX(-50%) scale(1.6); } }
.in-hatch { opacity: 0; }
.intro-slide.on .in-hatch { animation: inHatch 3s ease-out infinite; }
@keyframes inHatch { 0%, 50% { opacity: 0; transform: translateX(-50%) scale(.3); } 62% { opacity: 1; transform: translateX(-50%) scale(1.12); } 70%, 95% { opacity: 1; transform: translateX(-50%) scale(1); } 100% { opacity: 0; } }
.in-spark { position: absolute; left: 50%; top: 50px; font-size: 40px; opacity: 0; }
.intro-slide.on .in-spark { animation: inSpark 3s ease-out infinite; }
@keyframes inSpark { 0%, 50% { opacity: 0; transform: scale(.4); } 58% { opacity: 1; transform: scale(1.5); } 75%, 100% { opacity: 0; transform: scale(2); } }
.in-orb { position: absolute; left: 50%; top: 50%; font-size: 30px; margin: -18px; }
.intro-slide.on .in-orb { animation: inOrb 6s linear infinite; }
@keyframes inOrb { from { transform: rotate(0) translateX(118px) rotate(0); } to { transform: rotate(360deg) translateX(118px) rotate(-360deg); } }
.mcard-wrap { display: grid; place-items: center; margin: 6px 0 12px; }
.mcard-wrap canvas { width: min(300px, 78vw); height: auto; border-radius: 18px; box-shadow: 0 10px 26px rgba(60,30,120,.25); }
.mcard-opts { display: flex; align-items: center; justify-content: center; gap: 8px; margin-bottom: 10px; font-size: 13px; }
@media (prefers-reduced-motion: reduce) { .intro-slide.on * { animation: none !important; } }
`;
  document.head.appendChild(st);
}
