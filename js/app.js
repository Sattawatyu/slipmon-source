// Slipmon app: screens, slip scanning flow, and the hatch / evolve cut-scenes.
import { clock, DEV } from "./clock.js";
import * as G from "./game.js";
import * as DB from "./db.js";
import { parseSlip, toCanvas, thumb, readQr, ocrImage , warmOcr } from "./slip.js";
import { CATEGORIES, category, categorize, keyOf } from "./categorize.js";
import { EGGS, egg, renderEgg, RARITY, EGG_GRADE, eggGrade } from "./monster.js";
import { monHTML, monBodyHTML, animate, formTitle, ART_NAMES, spriteUrl, formOf } from "./pet.js";
import { GAMES } from "./games/registry.js";
import { MODES as RACE_MODES, makeRivals, play as racePlay } from "./games/race.js";
import { play as boardPlay } from "./games/board.js";
import { raceStats, personality, care, ensureTrait } from "./traits.js";
import { rigAll } from "./rig.js";
import { TOYS, throwToy } from "./toy.js";
import { PROPS, prop, SLOTS } from "./props.js";
import { insights } from "./insights.js";
import { initLang, lang, setLang } from "./i18n.js";
import { initTitle } from "./title.js";
import { showIntro, introSeen, drawMonthCard, shareMonthPng, extrasStyle } from "./extras.js";
import { sfx, sound, startBgm, stopBgm , getVolume, setVolume, TRACKS} from "./sound.js";
import * as V from "./saving.js";
import * as C from "./cloud.js";
import * as ST from "./store.js";
import { makeCard, shareCanvas } from "./sharecard.js";
import { pushWidget } from "./widget.js";
import { LIM_PRICE, WEAR, EFFECTS, FX_TIERS, TIERS, wearOf, fxOf, seasonOf, limSVG, auraHTML, HATS, SEASONS } from "./limited.js";

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const baht = (n, d = 0) => Number(n || 0).toLocaleString("th-TH", { minimumFractionDigits: d, maximumFractionDigits: 2 });
const TH_M = ["ม.ค.", "ก.พ.", "มี.ค.", "เม.ย.", "พ.ค.", "มิ.ย.", "ก.ค.", "ส.ค.", "ก.ย.", "ต.ค.", "พ.ย.", "ธ.ค."];
const thDate = (k) => { const d = new Date(k); return `${d.getDate()} ${TH_M[d.getMonth()]} ${String(d.getFullYear() + (lang() === "en" ? 0 : 543)).slice(2)}`; };
const monthKey = (k) => String(k).slice(0, 7);
const rarity = (id) => RARITY.find((r) => r.id === id) || RARITY[0];

let S, TX = [], VIEW = "home", stopPets = [], monthSel = monthKey(G.dayKey(Date.now()));

// ------------------------------------------------------------------ boot
async function boot() {
  S = DB.loadState() || G.newState();
  S.settings ||= { myNames: [], budget: 0 }; S.settings.budget ??= 0;
  if (S.incubator) S.incubator.days ||= [];
  for (const p of S.pets) p.name ||= p.g.name;
  applyTheme();
  initLang();
  S.gems ??= 0; S.items ||= [];
  $("#gemPill").onclick = () => gemSheet();
  $("#musicBtn").onclick = () => { sound.bgm = !sound.bgm; const v = location.hash.slice(1) || "home"; if (sound.bgm) startBgm(v === "mons" ? "fun" : "chill"); else stopBgm(); if (!["home", "mons"].includes(v)) stopBgm(); musicIcon(); sfx("pop"); toast(sound.bgm ? "เปิดเพลงแล้ว" : "ปิดเพลงแล้ว", sound.bgm ? "🔊" : "🔇"); };
  try { TX = await DB.allTx(); } catch { TX = []; }
  G.tick(S);
  const res = G.settleDays(S, spentByDay());
  save();
  if (res.length) {
    const ok = res.filter((r) => r.ok).length, bad = res.length - ok;
    toast(`สรุปงบรายวัน: อยู่ในงบ ${ok} วัน ${bad ? `· เกินงบ ${bad} วัน` : "💙"}`, ok >= bad ? "💙" : "❤️‍🔥");
  }
  $$("[data-go]").forEach((b) => b.addEventListener("click", () => go(b.dataset.go)));
  $("#filePick").addEventListener("change", (e) => { scanFiles([...e.target.files]); e.target.value = ""; });
  go(location.hash.slice(1) || "home");
  scheduleReminder();
  addEventListener("hashchange", () => { const h = location.hash.slice(1) || "home"; if (h !== VIEW) { closeSheet(); go(h); } });
  // dev build: no offline cache, so every reload shows the newest code
  if (DEV) navigator.serviceWorker?.getRegistrations().then((rs) => rs.forEach((r) => r.unregister())).catch(() => {});
  else if ("serviceWorker" in navigator && location.protocol !== "file:") navigator.serviceWorker.register("sw.js").catch(() => {});
}

// daily reminder: fires while the app is open (and via the service worker when the browser allows it)
let remindTimer = 0;
function scheduleReminder() {
  clearTimeout(remindTimer);
  const t = S.settings.remind; if (!t) return;
  const [h, m] = t.split(":").map(Number), now = new Date(), at = new Date(now); at.setHours(h, m, 0, 0);
  const check = () => {
    const today = G.dayKey(Date.now());
    if (TX.some((x) => x.date === today) || S.settings.reminded === today) return;
    S.settings.reminded = today; save();
    const p = G.partner(S), text = p ? `${p.name} หิวแล้ว~ วันนี้ยังไม่ได้จดรายรับรายจ่ายเลยน้า` : "วันนี้ยังไม่ได้จดรายรับรายจ่ายเลยน้า";
    toast(text, "🔔");
    if ("Notification" in window && Notification.permission === "granted")
      navigator.serviceWorker?.ready.then((r) => r.showNotification("Slipmon", { body: text, icon: "icons/icon-192.png", tag: "remind" })).catch(() => new Notification("Slipmon", { body: text }));
  };
  if (now >= at) check(); else remindTimer = setTimeout(check, at - now);
}

const pick = (a) => a[Math.floor(Math.random() * a.length)];
const tip = (t) => `<button class="tip" type="button" data-tip="${esc(t)}" aria-label="ข้อมูล">i</button>`;
if (navigator.serviceWorker) setTimeout(() => warmOcr(), 8000);
// soft click on buttons (the button's own sound, if any, plays on top)
document.addEventListener("pointerdown", (e) => { const b = e.target.closest("button, .chip, [data-go]"); if (b && !b.disabled && !b.matches("[data-pull], .mcard, #mbRoll")) sfx("tick"); }, { capture: true });
function save() { DB.saveState(S); $("#coinCount").textContent = baht(S.coins); $("#gemCount").textContent = baht(S.gems || 0); widgetSync(); dockSoon(); }
// refresh the admin dock after the app changes something (not while typing in it)
let dockT = 0;
function dockSoon() { if (!DEV) return; clearTimeout(dockT); dockT = setTimeout(() => { if (!document.activeElement?.closest?.("#devDock")) mountDock(); }, 120); }
function widgetSync() {
  if (!window.Capacitor?.isNativePlatform?.()) return;
  const en = lang() === "en", p = G.partner(S), today = spentByDay()[G.dayKey(Date.now())] || 0;
  const mt = monthTotals(monthKey(G.dayKey(Date.now()))), budget = S.settings.budget || 0;
  const sub = budget ? (en ? `Budget left this month ฿${baht(Math.max(0, budget - mt.out))}` : `งบเดือนนี้เหลือ ${baht(Math.max(0, budget - mt.out))} บาท`)
    : (en ? `🔥 ${S.streak || 0}-day streak` : `🔥 จดต่อเนื่อง ${S.streak || 0} วัน`);
  const m = p ? G.mood(S, p) : "";
  const moodTxt = { happy: en ? "Happy today 💕" : "วันนี้อารมณ์ดี 💕", hungry: en ? "Hungry, feed me!" : "หิวแล้ว ให้อาหารหน่อย", sleep: en ? "Sleeping… 💤" : "หลับอยู่… 💤", sad: en ? "Missing you, come log!" : "คิดถึง มาจดด้วยกันนะ" }[m] || "";
  pushWidget({ name: p ? p.name : "Slipmon", spent: en ? `Today ฿${baht(today)}` : `วันนี้ใช้ ${baht(today)} บาท`, sub, mood: moodTxt, pet: p });
}
function applyTheme() { const t = S.settings.theme; if (t && t !== "auto") document.documentElement.dataset.theme = t; else delete document.documentElement.dataset.theme; }

function spentByDay() {
  const m = {};
  for (const t of TX) { m[t.date] ??= 0; if (t.type === "out") m[t.date] += t.amount; }
  return m;
}
function monthTotals(mk) {
  let inc = 0, out = 0;
  for (const t of TX) if (monthKey(t.date) === mk) t.type === "in" ? (inc += t.amount) : (out += t.amount);
  return { inc, out, bal: inc - out };
}
function weekStats(now = Date.now()) {
  const wk = G.weekKey(now), prev = G.weekKey(now - 7 * 864e5);
  const days = new Set(); let scans = 0, out = 0, prevOut = 0;
  for (const t of TX) {
    const w = G.weekKey(t.date);
    if (w === wk) { days.add(t.date); if (t.source === "scan") scans++; if (t.type === "out") out += t.amount; }
    else if (w === prev && t.type === "out") prevOut += t.amount;
  }
  return { days: days.size, scans, out, prevOut };
}

// ------------------------------------------------------------------ router
function go(v) {
  if (v === "scan") { scanScreen(); return; }
  VIEW = v; location.hash = v === "home" ? "" : v; dockSoon();
  stopPets.forEach((f) => f()); stopPets = [];
  $$(".tabbar button").forEach((b) => b.classList.toggle("on", b.dataset.go === v));
  const view = $("#view");
  view.innerHTML = (SCREENS[v] || SCREENS.home)();
  (AFTER[v] || (() => {}))(view);
  if (v === "home") { startBgm(sound.track); maybeWeekly(); } else if (v === "mons" || v === "games" || v === "shop") startBgm("fun"); else stopBgm();
  musicIcon();
  view.scrollTop = 0; window.scrollTo({ top: 0 });
  save();
}
const rerender = () => go(VIEW);

// ------------------------------------------------------------------ screens
const SCREENS = {
  home() {
    const p = G.partner(S);
    const hour = new Date(Date.now()).getHours(), night = hour >= 19 || hour < 6;
    const farmCls = [night ? "night" : "", p && p.stage > 1 ? p.path : ""].join(" ");
    const mt = monthTotals(monthKey(G.dayKey(Date.now())));
    const budget = S.settings.budget;
    const inc = S.incubator, parts = G.eggParts(inc), en = inc && egg(inc.id).need;
    const ready = inc && G.canHatch(S);
    const left = inc ? G.timeLeft(inc) : 0;
    const ws = weekStats(), missions = G.weeklyStatus(S, ws);
    const a = p ? G.alignment(p) : 0.5;
    const nextXp = p ? (p.stage === 1 ? G.RULES.xp.stage2 : p.stage === 2 ? G.RULES.xp.stage3 : null) : null;
    return `
    <section class="farm ${farmCls} has-bg" id="farm" style="background-image:url('assets/bg/${S.bg || "meadow"}.webp')">
      <div class="sky-deco">${night ? stars() : clouds()}</div>
      ${S.fx && S.fx !== "none" ? `<div class="fx-layer fx-${S.fx}">${fxParticles(S.fx, 22)}</div>` : ""}
      ${S.decor.map(decorHTML).join("")}
      ${p ? `
        <div class="farm-hud">
          <span></span>
          <span class="row" style="gap:6px">${G.canEvolve(p) ? `<button class="btn primary" data-act="evolve" style="padding:8px 14px">✨ วิวัฒนาการ</button>` : ""}
          <button class="btn icon-btn" data-act="room" aria-label="เลือกมอนในห้อง" style="padding:8px 11px">🔄</button></span>
        </div>
        <div class="stage ${roomPets().length + (visitor() ? 1 : 0) > 1 ? "duo" : ""}">${farmPets()}</div>`
      : `<div class="farm-empty"><div><div class="flow">🥚<i>›</i>⏳<i>›</i>🐣</div></div></div>`}
    </section>
    ${p ? `<div class="cmd-wrap ${CMD_OPEN ? "open" : ""}"><button class="cmd-toggle" data-cmdtoggle aria-expanded="${CMD_OPEN}">🐾 <span>สั่งน้อง</span><i>${CMD_OPEN ? "▲" : "▼"}</i></button>
      <div class="cmd-panel">${CMDS.map(([id, ic, n]) => `<button class="cmd-btn" data-cmd="${id}" title="${n}" aria-label="${n}"><b>${ic}</b><span>${n}</span></button>`).join("")}
        <div class="toy-row"><span>โยนของเล่น</span>${TOYS.map(([id, ic, n]) => `<button class="toy-btn" data-toy="${id}" aria-label="โยน${n}">${ic}<span>${n}</span></button>`).join("")}</div></div></div>` : ""}

    ${p ? `<div class="card">
      <div class="row between small"><span class="out-c">😈</span><b class="fun">⚖️ ${tip("💙 รายรับ + อยู่ในงบ = พลังดี · ❤️‍🔥 รายจ่าย + เกินงบ = พลังร้าย · ทิศทางวิวัฒนาการตามพลังที่มากกว่า")}</b><span style="color:var(--good)">😇</span></div>
      <div class="align-bar" style="margin:10px 4px 14px"><i style="left:${(a * 100).toFixed(1)}%"></i></div>
      <div class="grid3">
        <div class="stat-mini">🍙<div class="meter hunger"><i style="width:${p.hunger}%"></i></div></div>
        <div class="stat-mini">💗<div class="meter happy"><i style="width:${p.happy}%"></i></div></div>
        <div class="stat-mini">${nextXp ? `EXP ${p.xp}/${nextXp}` : "ร่างสุดท้าย"}<div class="meter good"><i style="width:${nextXp ? Math.min(100, p.xp / nextXp * 100) : 100}%"></i></div></div>
      </div>
      <div class="row" style="margin-top:12px;gap:8px">
        <button class="btn" data-act="feed" style="flex:1" aria-label="ให้อาหาร">🍙 ป้อน</button>
        <button class="btn" data-act="dress" style="flex:1" aria-label="แต่งตัว">👒 แต่งตัว</button>
        <button class="btn" data-go2="games" style="flex:1" aria-label="เล่นด้วยกัน">🎮 เล่น</button>
      </div>
    </div>` : ""}

    <div class="card">
      <div class="row between"><h2>🥚 ตู้ฟักไข่</h2>${inc ? `<span class="tiny muted">${egg(inc.id).name}</span>` : ""}</div>
      ${inc ? `<div class="incubator">
          <button class="egg-slot ${ready ? "ready" : "warm"}" data-act="${ready ? "hatch" : "eggInfo"}" aria-label="ไข่">${renderEgg(inc.id, { progress: G.eggProgress(inc), size: 96, uid: "inc" })}</button>
          <div class="need">
            <div class="tiny muted">⭐ ${eggGrade(inc.id)} · ⏳ ${en.hours} ชม.</div>
            ${needRow("⏳ เวลาฟัก", left ? `อีก ${fmtLeft(left)}` : "ครบแล้ว", parts.time)}
            ${ready ? `<button class="btn primary block" data-act="hatch">✨ ฟักไข่เลย!</button>` : `<div class="rush-row">
              <button class="btn potion-btn" data-act="potion" ${G.potionsLeft(S) ? "" : "disabled"}>🧪 ยาเร่งฟัก −1 ชม. · <span class="coin sm"></span>${G.POTION.price}<small>เหลือวันนี้ ${G.potionsLeft(S)}/${G.POTION.perDay}</small></button>
              <button class="btn rush-btn" data-act="rush">⏩ ฟักทันที · 💎 ${G.rushCost(inc)}</button></div>`}
          </div></div>`
      : S.eggs.length ? `          <div class="grid3">${S.eggs.map((e) => `<button class="egg-card" data-incubate="${e.uid}">${renderEgg(e.id, { size: 60, uid: e.uid })}${egg(e.id).name}<br><span class="muted">⏳ ${egg(e.id).need.hours} ชม.</span></button>`).join("")}</div>`
      : `<div class="flow sm">🥚 0 ${tip("ไม่มีไข่ในกระเป๋า · รับไข่ได้จากการฟัก, บันทึกต่อเนื่อง 7 วัน หรือร้านค้า")}</div>`}
    </div>

    <div class="card">
      <div class="row between"><h2>💰 เดือนนี้</h2><button class="chip" data-go2="stats">ดูสรุป ›</button></div>
      <div class="money">
        <div><span class="tiny muted">รายรับ</span><b class="in-c">+${baht(mt.inc)}</b></div>
        <div><span class="tiny muted">รายจ่าย</span><b class="out-c">-${baht(mt.out)}</b></div>
        <div><span class="tiny muted">คงเหลือ</span><b>${baht(mt.bal)}</b></div>
      </div>
      ${budget ? budgetBar(mt.out, budget) : `<button class="chip" style="margin-top:10px" data-go2="settings">🎯 ตั้งงบ</button>`}
    </div>

    ${TX.length >= 5 && Date.now() - C.lastBackup() > 7 * 864e5 ? `<button class="card backup-nag" data-act="share">☁️ <span class="small">ยังไม่ได้สำรองข้อมูลมา${C.lastBackup() ? "กว่า 7 วัน" : ""} แตะเพื่อสำรองเป็นไฟล์</span></button>` : ""}
    ${savingCard()}
    ${jarsBillsCard()}

    <div class="card">
      <h2>📜 ภารกิจสัปดาห์นี้</h2>
      ${missions.map((m) => `<div class="mission"><span class="ok">${m.done ? "✅" : m.ready ? "🎁" : "⬜"}</span><span style="flex:1">${m.name}</span>
        ${m.ready ? `<button class="btn primary" style="padding:6px 12px" data-claim="${m.id}">รับ ${m.reward}</button>` : `<span class="tiny muted row" style="gap:3px"><span class="coin"></span>${m.reward}</span>`}</div>`).join("")}
      <p class="tiny muted" style="margin:8px 0 0">📅 ${ws.days}/7 · 🧾 ${ws.scans} · 🔥 ${S.streak || 0}</p>
    </div>

    <div class="card">
      <div class="row between"><h2>🕒 ล่าสุด</h2><button class="chip" data-go2="list">ทั้งหมด ›</button></div>
      ${TX.length ? TX.slice(0, 4).map(txRow).join("") : `<div class="empty"><div class="flow sm">📷<i>›</i>🧾<i>›</i>🪙</div></div>`}
      <button class="btn block" style="margin-top:8px" data-act="manual">✏️ จดเอง</button>
    </div>`;
  },

  list() {
    const months = [...new Set([monthKey(G.dayKey(Date.now())), ...TX.map((t) => monthKey(t.date))])].sort().reverse();
    const rows = TX.filter((t) => monthKey(t.date) === monthSel);
    const byDay = {};
    for (const t of rows) (byDay[t.date] ||= []).push(t);
    const mt = monthTotals(monthSel);
    const cur = monthKey(G.dayKey(Date.now())), yr = (m) => +m.slice(0, 4) + (lang() === "en" ? 0 : 543);
    return `<div class="month-nav card"><button class="mn-btn" data-mstep="-1" aria-label="เดือนก่อน">‹</button>
        <label class="mn-mid"><b class="fun">${TH_M[+monthSel.slice(5) - 1]} ${yr(monthSel)}</b><span class="tiny muted">${monthSel === cur ? "เดือนนี้" : "แตะเพื่อเลือกเดือน"}</span>
          <input type="month" id="monthPick" value="${monthSel}" max="${shiftMonth(cur, 12)}"></label>
        <button class="mn-btn" data-mstep="1" aria-label="เดือนถัดไป" ${monthSel >= shiftMonth(cur, 12) ? "disabled" : ""}>›</button></div>
      ${monthSel !== cur ? `<div style="text-align:center;margin:-4px 0 10px"><button class="chip" data-month="${cur}">↩ กลับเดือนนี้</button></div>` : ""}
      ${months.length > 1 ? `<div class="chips mn-quick" style="margin-bottom:12px">${months.slice(0, 12).map((m) => `<button class="chip ${m === monthSel ? "on" : ""}" data-month="${m}">${TH_M[+m.slice(5) - 1]} ${String(yr(m)).slice(2)}</button>`).join("")}</div>` : ""}
      <div class="card"><div class="money">
        <div><span class="tiny muted">รายรับ</span><b class="in-c">+${baht(mt.inc)}</b></div>
        <div><span class="tiny muted">รายจ่าย</span><b class="out-c">-${baht(mt.out)}</b></div>
        <div><span class="tiny muted">คงเหลือ</span><b>${baht(mt.bal)}</b></div></div></div>
      <div class="seg" style="margin-bottom:12px"><button class="${listMode === "cal" ? "on" : ""}" data-lmode="cal">📅 ปฏิทิน</button><button class="${listMode === "list" ? "on" : ""}" data-lmode="list">📋 รายการ</button></div>
      ${listMode === "cal" ? calendarView(monthSel, byDay) : `<div class="card">${rows.length ? Object.entries(byDay).map(([d, ts]) => {
        const sum = ts.reduce((a, t) => a + (t.type === "in" ? t.amount : -t.amount), 0);
        return `<div class="day-h"><span>${thDate(d)}</span><span>${sum >= 0 ? "+" : ""}${baht(sum)}</span></div>${ts.map(txRow).join("")}`;
      }).join("") : `<div class="empty"><span class="big">📒</span>ยังไม่มีรายการเดือนนี้</div>`}</div>`}`;
  },

  stats() {
    const rows = TX.filter((t) => monthKey(t.date) === monthSel);
    const out = rows.filter((t) => t.type === "out"), tot = out.reduce((a, t) => a + t.amount, 0);
    const byCat = {};
    for (const t of out) byCat[t.cat] = (byCat[t.cat] || 0) + t.amount;
    const cats = Object.entries(byCat).sort((a, b) => b[1] - a[1]);
    const mt = monthTotals(monthSel);
    // last 7 days bars
    const days = [...Array(7)].map((_, i) => G.dayKey(Date.now() - (6 - i) * 864e5));
    const sd = spentByDay(); const max = Math.max(1, ...days.map((d) => sd[d] || 0));
    const daily = S.settings.budget ? S.settings.budget / 30 : 0;
    const months = [...new Set([monthKey(G.dayKey(Date.now())), ...TX.map((t) => monthKey(t.date))])].sort().reverse();
    return `<div class="chips" style="margin-bottom:12px">${months.map((m) => `<button class="chip ${m === monthSel ? "on" : ""}" data-month="${m}">${TH_M[+m.slice(5) - 1]} ${String(+m.slice(0, 4) + (lang() === "en" ? 0 : 543)).slice(2)}</button>`).join("")}</div>
      <div class="grid2" style="margin-bottom:12px"><button class="btn" data-act="weekly">📬 สรุปสัปดาห์</button><button class="btn primary" data-act="mcard">🖼️ การ์ดสรุปเดือน</button></div>
      ${reportCard(monthSel, rows, mt)}
      ${compareCard(monthSel)}
      <div class="card"><h2>🍩 ใช้เงินไปกับอะไร</h2>
        ${cats.length ? `<div class="donut-wrap">${donut(cats, tot)}<div class="legend">${cats.map(([c, v]) => `<div><i style="background:${category(c).color}"></i><span>${category(c).icon} ${category(c).name}</span><span>${baht(v)}</span></div>`).join("")}</div></div>`
        : `<div class="empty"><span class="big">🍩</span>ยังไม่มีรายจ่ายเดือนนี้</div>`}
      </div>
      <div class="card"><h2>📅 7 วันล่าสุด</h2>
        <div class="bars">${days.map((d) => { const v = sd[d] || 0, over = daily && v > daily;
          return `<div><span>${v ? baht(v) : ""}</span><i style="height:${Math.max(3, v / max * 90)}px;background:${over ? "var(--out)" : "linear-gradient(#8fd8ff,#7c6cff)"}"></i>${new Date(d).getDate()}</div>`; }).join("")}</div>
        ${daily ? `<p class="tiny muted" style="margin:8px 0 0">แท่งสีแดง = วันที่เกินงบรายวัน (~${baht(daily)} บาท)</p>` : ""}
      </div>
      <div class="card"><h2>⚖️ รายรับ vs รายจ่าย</h2>
        <div class="stat-mini">รายรับ ${baht(mt.inc)}<div class="meter good"><i style="width:${mt.inc ? 100 : 0}%"></i></div></div>
        <div class="stat-mini" style="margin-top:8px">รายจ่าย ${baht(mt.out)}<div class="meter"><i style="width:${mt.inc ? Math.min(100, mt.out / mt.inc * 100) : mt.out ? 100 : 0}%;background:linear-gradient(90deg,#ffb3c0,#ff6b7d)"></i></div></div>
        <p class="small" style="margin:10px 0 0">${mt.inc ? (mt.bal >= 0 ? `เก็บได้ ${Math.round(mt.bal / mt.inc * 100)}% ของรายรับ 🎉` : `ใช้เกินรายรับ ${baht(-mt.bal)} บาท 😵`) : "ยังไม่มีรายรับเดือนนี้"}</p>
      </div>`;
  },

  mons() {
    const tab = SCREENS._monTab || "mons";
    return `<div class="tabs-in"><button class="chip ${tab === "mons" ? "on" : ""}" data-mtab="mons">🐾 มอนของฉัน (${S.pets.length})</button>
      <button class="chip ${tab === "eggs" ? "on" : ""}" data-mtab="eggs">🥚 ไข่ (${S.eggs.length}/${G.RULES.maxEggs})</button>
      <button class="chip ${tab === "dex" ? "on" : ""}" data-mtab="dex">📖 สมุดภาพ</button></div>
      ${tab === "mons" ? (S.pets.length ? `<div class="grid3">${S.pets.map((p) => `<button class="mon-card ${p.uid === S.partner ? "partner" : ""}" data-pet="${p.uid}">
          ${p.uid === S.partner ? '<span class="badge">คู่หู</span>' : ""}${monHTML(p, { size: 86 })}<b>${esc(p.name)}</b>
          <span class="rar-dot" style="background:${rarity(p.g.rarity).color}">${rarity(p.g.rarity).name}</span></button>`).join("")}</div>`
        : `<div class="card empty"><span class="big">🐣</span><div class="flow sm">🥚<i>›</i>🐣</div></div>`)
      : tab === "eggs" ? `<div class="card">
          <div class="grid3">${S.eggs.map((e) => `<button class="egg-card" data-incubate="${e.uid}">${renderEgg(e.id, { size: 64, uid: "m" + e.uid })}${egg(e.id).name}</button>`).join("") || '<span class="muted small">ไม่มีไข่</span>'}</div></div>
          <div class="card"><h2>ไข่ทั้งหมดในเกม</h2>${EGGS.map((e, i) => `<div class="tx"><span>${renderEgg(e.id, { size: 40, uid: "d" + i })}</span><div class="t"><b>${i < S.unlocked ? e.name : "???"}</b>
            <span class="tiny muted">${i < S.unlocked ? `เกรด ${eggGrade(e.id)} · ฟัก ${e.need.hours} ชม.` : "ปลดล็อกโดยฟักไข่เพิ่ม"}</span></div></div>`).join("")}</div>`
      : `<div class="card">
          ${Object.keys(ART_NAMES).map((a) => { const seen = S.pets.filter((p) => p.g.art === a); const forms = new Set(seen.map(formOf));
            return `<div style="margin-bottom:12px"><b class="fun">${seen.length ? ART_NAMES[a] : "???"}</b><div class="row" style="gap:4px;margin-top:4px">${["baby", "good2", "evil2", "good3", "evil3"].map((f) =>
              `<img src="${spriteUrl(a, f)}" alt="" style="width:19%;aspect-ratio:1;${forms.has(f) ? "" : "filter:brightness(0) opacity(.18)"}">`).join("")}</div></div>`; }).join("")}</div>`}`;
  },

  shop() {
    const tab = SCREENS._shopTab || "food";
    const list = tab === "props" ? PROPS.filter((x) => !x.exclusive).map((x) => ({ ...x, buyId: `prop_${x.id}` })) : tab === "fx" ? G.SHOP.fx.map((x) => ({ ...x, buyId: `fx_${x.id}` })) : (G.SHOP[tab] || []).map((x) => ({ ...x, buyId: x.id }));
    return `<div class="card row between"><div><b class="fun" style="font-size:18px">🏪 ร้านค้าน้องมอน</b> ${tip("เหรียญได้จากการจดบันทึก ไม่ใช่จากจำนวนเงิน")}</div>
        <div class="coin-pill"><span class="coin big"></span><b>${baht(S.coins)}</b></div></div>
      <div class="tabs-in chips"><button class="chip lim-chip ${tab === "eggs" ? "on" : ""}" data-stab="eggs">🥚 ตู้ไข่</button><button class="chip lim-chip ${tab === "limited" ? "on" : ""}" data-stab="limited">💎 สุ่มหมวก</button><button class="chip ${tab === "food" ? "on" : ""}" data-stab="food">🍙 อาหาร</button><button class="chip ${tab === "decor" ? "on" : ""}" data-stab="decor">🌷 แต่งฟาร์ม</button><button class="chip ${tab === "bg" ? "on" : ""}" data-stab="bg">🖼️ พื้นหลัง</button><button class="chip ${tab === "fx" ? "on" : ""}" data-stab="fx">🌸 เอฟเฟกต์</button><button class="chip ${tab === "props" ? "on" : ""}" data-stab="props">👓 พร็อพ</button><button class="chip ${tab === "special" ? "on" : ""}" data-stab="special">🎁 พิเศษ</button></div>
      ${tab === "eggs" ? eggMachines() : tab === "limited" ? limitedShop() : tab === "bg" ? `<div class="grid2">${list.map((it) => { const own = (S.bgs || ["meadow"]).includes(it.id), using = (S.bg || "meadow") === it.id;
        return `<button class="bg-item ${using ? "using" : ""}" data-buy="${it.buyId}"><span class="bg-thumb" style="background-image:url('assets/bg/${it.id}.webp')"></span>
          <span class="small"><b>${it.icon} ${it.name}</b></span><span class="price">${using ? "✅ ใช้อยู่" : own ? "แตะเพื่อใช้" : `<span class="coin"></span>${it.price}`}</span></button>`; }).join("")}</div>` :
      `<div class="grid3">${list.map((it) => {
        const owned = (tab === "decor" && S.decor.includes(it.id)) || (tab === "props" && (S.props || []).includes(it.id));
        const fxOwn = tab === "fx" && (S.fxs || ["none"]).includes(it.id), fxUse = tab === "fx" && (S.fx || "none") === it.id;
        if (tab === "fx") return `<button class="shop-item ${fxUse ? "using" : ""}" data-buy="${it.buyId}"><span class="fx-prev fx-${it.id}">${fxPreview(it.id)}</span><span class="small">${it.name}</span>
          <span class="price">${fxUse ? "✅ ใช้อยู่" : fxOwn ? "แตะเพื่อใช้" : `<span class="coin"></span>${it.price}`}</span></button>`;
        if (tab === "props") return `<button class="shop-item ${owned ? "owned" : ""}" data-buy="${it.buyId}" ${owned ? "disabled" : ""}><span class="prop-prev"><svg viewBox="0 -4 100 ${it.slot === "face" ? 44 : 70}">${it.svg}</svg></span><span class="small">${it.name}</span><span class="tiny muted">ใส่ที่${SLOTS[it.slot]}</span>
          <span class="price">${owned ? "มีแล้ว" : `<span class="coin"></span>${it.price}`}</span></button>`;
        return `<button class="shop-item ${owned ? "owned" : ""}" data-buy="${it.buyId}" ${owned ? "disabled" : ""}><span class="ic">${it.icon}</span><span class="small">${it.name}</span>
          ${tab === "food" ? `<span class="tiny muted">อิ่ม+${it.hunger} สุข+${it.happy} · มี ${S.inventory[it.id] || 0}</span>` : it.desc ? `<span class="tiny muted">${it.desc}</span>` : ""}
          <span class="price">${owned ? "มีแล้ว" : `<span class="coin"></span>${it.price}`}</span></button>`; }).join("")}</div>`}`;
  },

  games() {
    return `<div class="card"><b class="fun" style="font-size:18px">🎮 มินิเกม</b> ${tip(`เล่นกับน้องคู่หู ได้เหรียญสูงสุด ${G.RULES.cap.gameCoins} เหรียญ/วัน · วันนี้ได้แล้ว ${(S.daily[G.dayKey(Date.now())] || {}).gameCoins || 0}`)}</div>
      ${GAMES.map((g) => `<button class="game-card ${g.soon ? "soon" : ""} ${g.featured ? "featured" : ""}" style="width:100%;text-align:left" ${g.soon ? "disabled" : `data-game="${g.id}"`}>
        <span class="ic">${g.icon}</span><span style="flex:1"><b>${g.name}</b><br><span class="tiny muted">${g.desc}</span></span>${g.soon ? '<span class="chip">เร็วๆ นี้</span>' : "›"}</button>`).join("")}`;
  },

  settings() {
    const st = S.settings;
    return `<div class="card"><h2>👤 ชื่อของฉัน ${tip("ชื่อบนบัญชี (ไทย/อังกฤษ คั่นด้วย ,) ใช้แยกว่าสลิปไหนเป็นเงินเข้า")}</h2>
        <div class="field">
        <input id="myNames" value="${esc(st.myNames.join(", "))}" placeholder="สมชาย, SOMCHAI"></div></div>
      <div class="card"><h2>🎯 งบรายเดือน ${tip("ถ้าวันไหนใช้น้อยกว่างบรายวัน น้องได้พลังดี · เกินงบได้พลังร้าย (0 = ปิด)")}</h2>
        <div class="field">
        <input id="budget" type="number" inputmode="numeric" min="0" step="100" value="${st.budget || ""}" placeholder="เช่น 6000"></div></div>
      <div class="card"><h2>🔔 แจ้งเตือนให้จด ${tip("เตือนถ้าวันนั้นยังไม่ได้จดอะไรเลย · ทำงานตอนแอปเปิดอยู่ หรือติดตั้งลงหน้าจอโฮม (บางเครื่องเตือนตอนปิดแอปได้) · เว้นว่าง = ไม่เตือน")}</h2>
        <div class="row between"><span class="small">⏰</span><input type="time" id="remind" value="${st.remind || ""}" style="padding:8px 10px;border-radius:12px;border:1px solid var(--line);background:var(--glass-2)"></div></div>
      <div class="card"><h2>🌐 ภาษา</h2><div class="chips">${[["th", "🇹🇭 ไทย"], ["en", "🇬🇧 English"]].map(([v, l]) => `<button class="chip ${lang() === v ? "on" : ""}" data-lang="${v}">${l}</button>`).join("")}</div></div>
      <div class="card"><h2>🔊 เสียง</h2>
        <div class="row between" style="margin:4px 0"><span class="small">🔔 เสียงน้อง</span><button class="switch ${sound.sfx ? "on" : ""}" role="switch" aria-checked="${sound.sfx}" aria-label="เสียงน้องและเอฟเฟกต์" data-snd="sfx"><span class="knob"></span></button></div>
        <div class="row between" style="margin:4px 0"><span class="small">🎵 เพลง</span><button class="switch ${sound.bgm ? "on" : ""}" role="switch" aria-checked="${sound.bgm}" aria-label="เพลงคลอเบาๆ ในบ้านและห้องมอน" data-snd="bgm"><span class="knob"></span></button></div>
        <label class="vol-row"><span>🎵</span><input type="range" min="0" max="100" value="${Math.round(getVolume("bgm") * 100)}" data-vol="bgm" aria-label="ระดับเสียงเพลง"><b>${Math.round(getVolume("bgm") * 100)}</b></label>
        <label class="vol-row"><span>🔔</span><input type="range" min="0" max="100" value="${Math.round(getVolume("sfx") * 100)}" data-vol="sfx" aria-label="ระดับเสียงเอฟเฟกต์"><b>${Math.round(getVolume("sfx") * 100)}</b></label>
        <div class="chips" style="margin-top:6px">${Object.entries(TRACKS).map(([k, n]) => `<button class="chip ${sound.track === k ? "on" : ""}" data-track="${k}">${n}</button>`).join("")}</div></div>
      <div class="card"><h2>🎨 ธีม</h2><div class="chips">${[["auto", "ตามเครื่อง"], ["light", "☀️ สว่าง"], ["dark", "🌙 มืด"]].map(([v, l]) => `<button class="chip ${(st.theme || "auto") === v ? "on" : ""}" data-theme="${v}">${l}</button>`).join("")}</div></div>
      <div class="card"><h2>☁️ สำรองข้อมูล ${tip("ข้อมูลอยู่ในเครื่องนี้ ถ้าล้างเบราว์เซอร์หรือเปลี่ยนมือถือจะหาย สำรองเป็นไฟล์ JSON แล้วเก็บไว้ที่ไหนก็ได้")}</h2>
        <p class="tiny muted" style="margin-top:0">🕒 <b>${C.lastBackup() ? thDate(G.dayKey(C.lastBackup())) : "ยังไม่เคย"}</b></p>
        <button class="btn primary block" data-act="share">📤 แชร์ไฟล์สำรอง</button>
        <div class="${C.isNative() ? "" : "grid2"}" style="margin-top:8px">${C.isNative() ? "" : `<button class="btn" data-act="export">⬇️ ไฟล์</button>`}<label class="btn ${C.isNative() ? "block" : ""}">⬆️ กู้คืน<input type="file" id="importFile" accept=".json" hidden></label></div>
        <button class="btn block" style="margin-top:10px;color:var(--out)" data-act="reset">🗑️ ลบทั้งหมด</button>
        <a class="tiny muted" style="display:block;text-align:center;margin-top:10px" href="privacy.html" target="_blank" rel="noopener">🔒 นโยบายความเป็นส่วนตัว</a></div>
      ${DEV ? `<div class="card"><div class="row between"><h2>🛠️ โหมดทดสอบ</h2><button class="btn" data-act="dev">เปิดแผงแอดมิน</button></div>
        <p class="tiny muted" style="margin:6px 0 0">${clock.offset ? `· ตอนนี้เวลาเร็วไป ${fmtLeft(clock.offset)}` : ""}</p></div>` : ""}
      <details class="card rules"><summary><h2>📏 กติกาเหรียญ & พลัง</h2></summary><ul class="small muted" style="padding-left:18px;margin:0;line-height:1.75">
        <li>สแกนสลิป +${G.RULES.coins.scan} · จดเอง +${G.RULES.coins.manual} · จดครั้งแรกของวัน +${G.RULES.coins.firstOfDay} · ต่อเนื่อง 7 วัน +${G.RULES.coins.streak7} และไข่ 1 ใบ</li>
        <li>รับรางวัลได้วันละ ${G.RULES.cap.scans} สลิป และ ${G.RULES.cap.manual} รายการที่จดเอง (บันทึกเพิ่มได้ไม่จำกัด)</li>
        <li>สลิปซ้ำ (QR/เลขอ้างอิงเดิม) หรือเก่ากว่า ${G.RULES.freshDays} วัน บันทึกได้แต่ไม่ได้รางวัล</li>
        <li>เหรียญเท่ากันไม่ว่ายอดเงินเท่าไหร่ · ลบรายการ = คืนรางวัลที่เคยได้</li>
        <li>ไข่ฟักตามเวลาของเกรดไข่ ไม่ใช่ยอดเงิน · ยาเร่งฟักใช้ได้วันละ ${G.POTION.perDay} ขวด</li>
        <li>พลังดี/ร้ายโตตามรากที่สองของยอดเงิน และจำกัดวันละ ${G.RULES.cap.energyPerDay}</li></ul></details>
      <p class="tiny muted" style="text-align:center">Slipmon v1.0 · มอนสเตอร์ทุกตัวเป็นตัวละครออริจินัล</p>`;
  },
};

const AFTER = {
  home(v) {
    const p = G.partner(S);
    const room = roomPets(), guest = visitor(), duo = room.length + (guest ? 1 : 0) > 1;
    room.forEach((q, i) => {
      const el = $(`#farm .mon.live[data-uid="${q.uid}"]`); if (!el) return;
      stopPets.push(animate(el, $("#farm"), { mood: G.mood(S, q), half: duo ? (i === 0 ? -1 : 1) : 0,
        lines: q === p ? [...billLines(), ...insights(TX, S)] : [personality(q).baseInfo.line],
        onTap: () => { q.happy = Math.min(100, q.happy + 1); care(q, "pet"); save(); nameTag(el, q); }, onLook: () => nameTag(el, q) }));
      if (q.stage > 1 && q.path === "evil") el.classList.add("evil");
    });
    if (guest) {
      const el = $(`#farm .mon.live[data-uid="guest"]`);
      if (el) stopPets.push(animate(el, $("#farm"), { mood: "happy", half: 1, lines: [`มาเที่ยวบ้าน ${p?.name || ""} จ้า~`, "บ้านน่ารักจัง!", guest.from ? `${guest.from} ฝากสวัสดีนะ` : "สวัสดี~"],
        onTap: () => { if (p && G.dayKey(Date.now()) !== S.visitor.met) { S.visitor.met = G.dayKey(Date.now()); p.happy = Math.min(100, p.happy + 10); save(); toast(`${p.name} ได้เพื่อนเล่น! 💗 +10`, "🤝"); } } }));
    }
    // monsters in the room play together now and then
    if (duo) {
      const all = () => $$("#farm .mon.live").map((e) => e._pet).filter(Boolean);
      const meet = setInterval(() => {
        const ps = all(); if (ps.length < 2 || document.hidden) return;
        const [a, b] = ps.sort(() => Math.random() - 0.5);
        const kind = Math.random();
        a.face(b.x > a.x ? 1 : -1); b.face(a.x > b.x ? 1 : -1);
        if (kind < 0.4) { a.cmd("hi"); setTimeout(() => b.cmd("hi"), 700); }
        else if (kind < 0.7) { a.cmd("dance"); b.cmd("dance"); }
        else { a.emote("💕"); b.emote("💕"); }
      }, 16000 + Math.random() * 8000);
      stopPets.push(() => clearInterval(meet));
    }
    $("[data-cmdtoggle]", v)?.addEventListener("click", (e) => {
      CMD_OPEN = !CMD_OPEN; const w = e.currentTarget.parentElement;
      w.classList.toggle("open", CMD_OPEN); e.currentTarget.setAttribute("aria-expanded", CMD_OPEN); e.currentTarget.querySelector("i").textContent = CMD_OPEN ? "▲" : "▼";
    });
    $$("[data-toy]", v).forEach((btn) => btn.onclick = () => {
      const pets = room.map((q) => ({ q, el: $(`#farm .mon.live[data-uid="${q.uid}"]`) })).filter((x) => x.el?._pet).map((x) => ({ ...x, api: x.el._pet }));
      const glyph = TOYS.find((t) => t[0] === btn.dataset.toy)?.[1] || "⚽";
      sfx("tap");
      throwToy($("#farm"), glyph, pets, (who) => {
        // playing makes it happier; only the first 6 plays a day count, so it can't be farmed
        const d = G.dayKey(Date.now()); if (S.toyDay?.d !== d) S.toyDay = { d, n: 0 };
        if (S.toyDay.n < 6) { S.toyDay.n++; who.q.happy = Math.min(100, who.q.happy + 5); care(who.q, "play"); }
        save();
      });
    });
    $$("[data-cmd]", v).forEach((btn) => btn.onclick = () => {
      room.forEach((q, i) => {
        const el = $(`#farm .mon.live[data-uid="${q.uid}"]`);
        if (el?._pet) setTimeout(() => { if (el._pet.cmd(btn.dataset.cmd, ensureTrait(q).trait)) { q.happy = Math.min(100, q.happy + 0.5); } }, i * 220);
      });
      save();
    });
    bindCommon(v);
  },
  list: bindCommon, stats: bindCommon, games: bindCommon,
  mons(v) {
    $$("[data-mtab]", v).forEach((b) => b.onclick = () => { SCREENS._monTab = b.dataset.mtab; rerender(); });
    $$("[data-pet]", v).forEach((b) => b.onclick = () => petSheet(b.dataset.pet));
    bindCommon(v);
  },
  shop(v) {
    bindCommon(v);
    $$("[data-stab]", v).forEach((b) => b.onclick = () => { SCREENS._shopTab = b.dataset.stab; rerender(); });
    $$("[data-pull]", v).forEach((b) => b.onclick = () => pullCine(b.dataset.pull));
    $("[data-roll]", v)?.addEventListener("click", () => {
      const r = G.buyLimited(S); if (!r.ok) { sfx("boop"); toast(r.why, "💎"); return gemSheet(); }
      save(); rollCine(r.item);
    });
    $$("[data-buy]", v).forEach((b) => b.onclick = () => {
      const r = G.buy(S, b.dataset.buy);
      if (!r.ok) { sfx("boop"); return toast(r.why, "🙈"); }
      const it = G.item(b.dataset.buy); sfx("buy");
      toast(r.used ? `เปลี่ยนพื้นหลังเป็น ${it.name}` : `ซื้อ ${it.name} แล้ว!`, it.icon); r.events.forEach(showEvent); save(); rerender();
    });
  },
  settings(v) {
    $("#myNames", v).onchange = (e) => { S.settings.myNames = e.target.value.split(",").map((x) => x.trim()).filter(Boolean); save(); toast("บันทึกชื่อแล้ว", "✅"); };
    $("#budget", v).onchange = (e) => { S.settings.budget = Math.max(0, +e.target.value || 0); save(); toast(S.settings.budget ? `งบเดือนละ ${baht(S.settings.budget)} บาท` : "ปิดงบรายเดือน", "🎯"); };
    $("#remind", v).onchange = async (e) => {
      S.settings.remind = e.target.value || ""; save();
      if (S.settings.remind && "Notification" in window && Notification.permission === "default") await Notification.requestPermission();
      scheduleReminder();
      toast(S.settings.remind ? `จะเตือนเวลา ${S.settings.remind} น.` : "ปิดการแจ้งเตือนแล้ว", "🔔");
    };
    $$("[data-theme]", v).forEach((b) => b.onclick = () => { S.settings.theme = b.dataset.theme; applyTheme(); save(); rerender(); });
    $("#importFile", v).onchange = async (e) => {
      const f = e.target.files[0]; if (!f) return;
      try { await DB.importAll(await f.text()); S = DB.loadState(); TX = await DB.allTx(); toast("กู้คืนข้อมูลแล้ว", "✅"); rerender(); }
      catch (err) { toast(err.message, "⚠️"); }
    };
    bindCommon(v);
  },
};

function bindCommon(v) {
  $$("[data-go2]", v).forEach((b) => b.onclick = (e) => { e.stopPropagation(); go(b.dataset.go2); });
  $$("[data-month]", v).forEach((b) => b.onclick = () => { monthSel = b.dataset.month; daySel = null; rerender(); });
  $$("[data-mstep]", v).forEach((b) => b.onclick = () => { monthSel = shiftMonth(monthSel, +b.dataset.mstep); daySel = null; sfx("tap"); rerender(); });
  $("#monthPick", v)?.addEventListener("change", (e) => { if (e.target.value) { monthSel = e.target.value; daySel = null; rerender(); } });
  $$("[data-lmode]", v).forEach((b) => b.onclick = () => { listMode = b.dataset.lmode; localStorage.setItem("slipmon.listMode", listMode); rerender(); });
  $$("[data-day]", v).forEach((b) => b.onclick = () => { daySel = daySel === b.dataset.day ? null : b.dataset.day; sfx("tap"); rerender(); });
  $("[data-addday]", v)?.addEventListener("click", (e) => reviewSheet({ type: "out", amount: "", date: e.currentTarget.dataset.addday, source: "manual" }));
  $$("[data-tx]", v).forEach((b) => b.onclick = () => editSheet(TX.find((t) => t.id === b.dataset.tx)));
  $$("[data-incubate]", v).forEach((b) => b.onclick = () => {
    if (S.incubator) return toast("ตู้ฟักไม่ว่าง ฟักใบเดิมให้เสร็จก่อนนะ", "🥚");
    G.incubate(S, b.dataset.incubate); save(); toast("ใส่ไข่ลงตู้ฟักแล้ว! จดบันทึกทุกวันเพื่อดูแลไข่", "🥚"); go("home");
  });
  $$("[data-claim]", v).forEach((b) => b.onclick = () => {
    if (G.claimMission(S, b.dataset.claim, weekStats())) { coinFly(b, 6); toast("รับรางวัลภารกิจแล้ว!", "🎁"); save(); rerender(); }
  });
  $$("[data-lang]", v).forEach((b) => b.onclick = () => { if (b.dataset.lang !== lang()) setLang(b.dataset.lang); });
  $$("[data-vol]", v).forEach((r) => {
    r.oninput = () => { setVolume(r.dataset.vol, r.value / 100); r.nextElementSibling.textContent = r.value; };
    r.onchange = () => { if (r.dataset.vol === "sfx") sfx("pop"); };
  });
  $$("[data-track]", v).forEach((b) => b.onclick = () => { sound.track = b.dataset.track; $$("[data-track]", v).forEach((x) => x.classList.toggle("on", x === b)); if (sound.bgm) { stopBgm(true); setTimeout(() => startBgm(b.dataset.track), 450); } });
  $$("[data-snd]", v).forEach((b) => b.onclick = () => { const k = b.dataset.snd; sound[k] = !sound[k]; b.classList.toggle("on", sound[k]); b.setAttribute("aria-checked", sound[k]); if (k === "sfx" && sound.sfx) sfx("pop"); if (k === "bgm") { if (sound.bgm && ["home", "mons", "games", "shop"].includes(location.hash.slice(1) || "home")) startBgm((location.hash.slice(1) || "home") === "home" ? sound.track : "fun"); else stopBgm(); } musicIcon(); });
  $$("[data-goal]", v).forEach((b) => b.onclick = () => goalSheet(S.goals.find((g) => g.id === b.dataset.goal)));
  $$("[data-pay]", v).forEach((b) => b.onclick = (e) => { e.stopPropagation(); payBillFlow(b.dataset.pay); });
  $$("[data-bill]", v).forEach((b) => b.onclick = () => billSheet(S.bills.find((x) => x.id === b.dataset.bill)));
  $$("[data-tech]", v).forEach((b) => b.onclick = () => techSheet(b.dataset.tech));
  $$("[data-game]", v).forEach((b) => b.onclick = () => b.dataset.game === "race" ? raceMenu() : b.dataset.game === "board" ? boardLobby() : playGame(b.dataset.game));
  $$("[data-act]", v).forEach((b) => b.onclick = (e) => { e.stopPropagation(); ACTIONS[b.dataset.act]?.(b); });
}

// name label that pops up above a monster for a moment when you tap it
function nameTag(el, q) {
  el.querySelector(".pop-name")?.remove();
  const t = document.createElement("div"); t.className = "pop-name";
  const { baseInfo } = personality(q);
  t.innerHTML = `<b>${esc(q.name)}</b> <span class="rar-dot" style="background:${rarity(q.g.rarity).color}">${rarity(q.g.rarity).name}</span><br><span class="tiny">${baseInfo.icon} ${baseInfo.name} · Lv.${q.stage}${q.uid === S.partner ? " · ⭐" : ""}</span>`;
  el.appendChild(t); clearTimeout(el._nt); el._nt = setTimeout(() => t.classList.add("bye"), 2400); setTimeout(() => t.remove(), 2800);
}

// ------------------------------------------------------------------ room (up to 2 monsters), commands, visitors
const CMDS = [["walk", "🚶", "เดินเล่น"], ["come", "🤗", "มานี่"], ["hi", "👋", "ทักทาย"], ["love", "💖", "ส่งหัวใจ"], ["dance", "💃", "เต้น"], ["sing", "🎵", "ร้องเพลง"], ["jump", "🦘", "กระโดด"], ["spin", "🌀", "หมุนตัว"],
  ["roll", "🤸", "กลิ้ง"], ["turn", "🔄", "หันหลัง"], ["bow", "🙇", "โค้ง"], ["shy", "😳", "เขิน"], ["stretch", "🙆", "ยืดตัว"], ["sit", "🪑", "นั่ง"], ["yawn", "🥱", "หาว"], ["sleep", "😴", "ไปนอน"]];
let CMD_OPEN = false;
function roomPets() {
  const p = G.partner(S); if (!p) return [];
  const mate = S.roommate && S.roommate !== p.uid ? S.pets.find((x) => x.uid === S.roommate) : null;
  return mate ? [p, mate] : [p];
}
function visitor() {
  if (!S.visitor) return null;
  if (S.visitor.until < Date.now()) { S.visitor = null; save(); return null; }
  return S.visitor;
}
function farmPets() {
  const room = roomPets(), g = visitor(), n = room.length + (g ? 1 : 0), size = n === 1 ? 170 : n === 2 ? 140 : n === 3 ? 118 : 100;
  return room.map((q) => monHTML(q, { size, live: true })).join("")
    + (g ? `<div class="guest-wrap" style="position:relative">${monHTML(g.mon, { size: size - 10, live: true })}<span class="visitor-tag">🎒 แขก</span></div>` : "");

}
function roomSheet() {
  openSheet(`<h2 style="text-align:center;margin-top:6px">🏠 ห้องของน้อง <span class="tiny muted">(สูงสุด 2)</span></h2>
    <div class="room-pick">${S.pets.map((q) => { const i = q.uid === S.partner ? 1 : q.uid === S.roommate ? 2 : 0;
      return `<button class="${i ? "on" : ""}" data-pick="${q.uid}">${i === 1 ? '<span class="badge">⭐</span>' : i === 2 ? '<span class="badge">🏠</span>' : ""}${monHTML(q, { size: 80 })}<div class="tiny">${esc(q.name)}</div></button>`; }).join("")}</div>
    <p class="tiny muted" style="text-align:center">⭐ ${tip("แตะ = เพิ่ม/เอาออกจากห้อง · แตะค้าง = ตั้งเป็นคู่หู ⭐ (คู่หูได้ EXP และพลังจากการจด)")}</p>
    <div class="card" style="margin-top:12px"><b class="small">🎒 เพื่อนมาเที่ยว</b>${tip("ส่งรหัสน้องให้เพื่อน แล้วเพื่อนวางรหัสในแอป น้องของเราจะไปเที่ยวบ้านเพื่อน 24 ชม. (ไม่ต้องใช้เน็ต ไม่มีข้อมูลการเงินในรหัส)")}
      <div class="grid2" style="margin-top:8px"><button class="btn" data-sendvisit>📮 ส่งน้องไปเที่ยว</button><button class="btn" data-getvisit>🔑 ใส่รหัสเพื่อน</button></div>
      ${visitor() ? `<button class="btn block" style="margin-top:8px" data-endvisit>👋 ส่งแขกกลับบ้าน</button>` : ""}</div>`, (sh) => {
    $$("[data-pick]", sh).forEach((b) => {
      let held = 0, longPress = false;
      b.onpointerdown = () => { longPress = false; held = setTimeout(() => { longPress = true; S.partner = b.dataset.pick; if (S.roommate === S.partner) S.roommate = null; save(); sfx("happy"); closeSheet(); rerender(); roomSheet(); }, 550); };
      b.onpointerup = b.onpointerleave = () => clearTimeout(held);
      b.onclick = () => {
        if (longPress) return;
        const id = b.dataset.pick;
        if (id === S.partner) { toast("คู่หูอยู่ในห้องเสมอ · แตะค้างตัวอื่นเพื่อเปลี่ยนคู่หู", "⭐"); return; }
        S.roommate = S.roommate === id ? null : id; save(); sfx("pop"); closeSheet(); rerender(); roomSheet();
      };
    });
    $("[data-sendvisit]", sh).onclick = sendVisit;
    $("[data-getvisit]", sh).onclick = getVisit;
    $("[data-endvisit]", sh)?.addEventListener("click", () => { S.visitor = null; save(); closeSheet(); rerender(); });
  });
}
// visit codes carry only the monster's look, name and trait (no money data)
const visitData = (p) => ({ v: 1, n: p.name, g: p.g, s: p.stage, pa: p.path, t: p.trait, w: p.wear || {}, l: p.limHead || null, f: (S.settings.myNames || [])[0]?.split(" ")[0] || "" });
function guestMon(d, uid) {
  if (!d?.g?.art || !/^[a-z]+$/.test(d.g.art)) return null;
  return { uid, name: String(d.n || "แขก").slice(0, 16), g: d.g, stage: Math.min(3, Math.max(1, +d.s || 1)), path: d.pa === "evil" ? "evil" : d.pa === "good" ? "good" : null,
    trait: d.t, wear: d.w || {}, limHead: d.l || undefined, hunger: 100, happy: 100 };
}
function visitCode(p) {
  const d = visitData(p);
  return "SLIPMON-" + btoa(unescape(encodeURIComponent(JSON.stringify(d)))).replace(/=+$/, "");
}
async function sendVisit() {
  const p = G.partner(S); if (!p) return;
  const code = visitCode(p);
  try { if (navigator.share) await navigator.share({ title: "Slipmon", text: `${p.name} อยากไปเที่ยวบ้านเธอ! วางรหัสนี้ในแอป Slipmon → 🔄 → ใส่รหัสเพื่อน\n${code}` }); else { await navigator.clipboard.writeText(code); toast("คัดลอกรหัสแล้ว ส่งให้เพื่อนได้เลย", "📋"); } }
  catch { try { await navigator.clipboard.writeText(code); toast("คัดลอกรหัสแล้ว", "📋"); } catch { prompt("คัดลอกรหัสนี้", code); } }
}
function getVisit() {
  const raw = (prompt("วางรหัสน้องของเพื่อน") || "").trim();
  const m = raw.match(/SLIPMON-([A-Za-z0-9+/]+)/); if (!m) return raw && toast("รหัสไม่ถูกต้อง", "🙈");
  try {
    const d = JSON.parse(decodeURIComponent(escape(atob(m[1]))));
    const mon = guestMon(d, "guest"); if (!mon) throw 0;
    S.visitor = { mon, from: String(d.f || "").slice(0, 20), until: Date.now() + 864e5 }; save();
    closeSheet(); go("home"); sfx("happy"); toast(`${mon.name} มาเที่ยวแล้ว! อยู่ได้ 24 ชม.`, "🎒");
  } catch { toast("รหัสไม่ถูกต้อง", "🙈"); }
}

const ACTIONS = {
  hatch: () => hatchCine(),
  evolve: () => evolveCine(G.partner(S)),
  feed: () => feedSheet(G.partner(S)),
  dress: () => dressSheet(G.partner(S)),
  room: () => roomSheet(),
  manual: () => reviewSheet({ type: "out", amount: "", date: G.dayKey(Date.now()), source: "manual" }),
  dev: () => DEV && devSheet(),
  showcase: () => showcaseSheet(),
  techs: () => techListSheet(),
  quest: (b) => {
    const r = V.claim(S, b.dataset.q); if (!r) return;
    const got = [];
    if (r.coins) { S.coins += r.coins; got.push(`+${r.coins} เหรียญ`); }
    if (r.gems) { S.gems = (S.gems || 0) + r.gems; got.push(`+${r.gems} เพชร`); }
    if (r.egg && G.giveEgg(S)) got.push("ไข่ 1 ใบ");
    if (r.prop) { S.props ||= []; if (!S.props.includes(r.prop)) S.props.push(r.prop); got.push(prop(r.prop).name); }
    save(); sfx("buy"); toast(`ได้รางวัล: ${got.join(" · ")}`, "🏅"); rerender();
  },
  weekly: () => weeklySheet(),
  mcard: () => monthCardSheet(monthSel),
  rush: () => {
    const cost = G.rushCost(S.incubator);
    if (!confirm(`ใช้ 💎 ${cost} เพื่อให้ไข่ฟักได้ทันทีไหม?`)) return;
    const r = G.rushEgg(S);
    if (!r.ok) { sfx("boop"); toast(r.why, "💎"); if (r.cost) gemSheet(); return; }
    sfx("buy"); save(); toast(`เร่งเวลาแล้ว! ใช้ 💎 ${r.cost}`, "⏩"); rerender();
  },
  potion: () => {
    const r = G.usePotion(S);
    if (!r.ok) { sfx("boop"); toast(r.why, "🧪"); return; }
    sfx("buy"); save(); toast(`ดื่มยาแล้ว! เวลาฟักลด 1 ชม. · เหลือวันนี้ ${r.left} ขวด`, "🧪"); rerender();
  },
  addGoal: () => goalSheet(),
  addBill: () => billSheet(),
  eggInfo: () => { const inc = S.incubator; toast(`${egg(inc.id).name} · ความคืบหน้า ${Math.round(G.eggProgress(inc) * 100)}%`, "🥚"); },
  share: async () => {
    const r = await C.shareBackup(await DB.exportAll(S), `slipmon-backup-${G.dayKey(Date.now())}.json`);
    if (r !== "cancelled") { toast(r === "shared" ? "ส่งไฟล์สำรองแล้ว" : "บันทึกไฟล์สำรองแล้ว", "☁️"); rerender(); }
  },
  export: async () => {
    const blob = new Blob([await DB.exportAll(S)], { type: "application/json" });
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = `slipmon-backup-${G.dayKey(Date.now())}.json`; a.click();
    localStorage.setItem("slipmon.cloud.last", String(Date.now()));
  },
  reset: async () => {
    if (!confirm("ลบข้อมูลทั้งหมดในเครื่องนี้? (มอน เหรียญ และรายการทั้งหมด) กู้คืนไม่ได้ถ้าไม่ได้สำรองไว้")) return;
    await DB.clearTx(); DB.clearState(); S = G.newState(); TX = []; save(); go("home");
  },
};

// ------------------------------------------------------------------ savings jars & bills
const BILL_TXT = { paid: "จ่ายแล้ว", overdue: "เลยกำหนด", today: "วันนี้", soon: "ใกล้ถึง", later: "" };
function jarsBillsCard() {
  const goals = (S.goals ||= []).filter((g) => !g.done || Date.now() - g.done < 3 * 864e5);
  const bills = G.billsStatus(S);
  return `<div class="card">
    <div class="row between"><h2>🐷 กระปุกออม ${tip("ตั้งเป้าเก็บเงิน เช่น \"หูฟัง 3,000\" หยอดทุกวันน้องได้พลังดี เก็บครบได้เหรียญ + ไข่")}</h2><button class="chip" data-act="addGoal">＋ ตั้งเป้า</button></div>
    ${goals.length ? goals.map((g) => { const f = Math.min(1, g.saved / g.target); return `<button class="jar-row" data-goal="${g.id}">
      <span class="jar-ico">${g.icon}</span><span style="flex:1;text-align:left"><b class="small">${esc(g.name)}</b>${g.done ? " ✅" : ""}
      <span class="bar"><i style="width:${f * 100}%"></i></span><span class="tiny muted">${baht(g.saved)} / ${baht(g.target)} บาท · ${Math.round(f * 100)}%</span></span></button>`; }).join("")
      : ""}
    <div class="row between" style="margin-top:14px"><h2>🧾 บิลประจำเดือน ${tip("ค่าหอ ค่าเน็ต ค่าแอปรายเดือน · เตือนก่อนถึงกำหนด จ่ายตรงเวลาได้ +5 เหรียญ")}</h2><button class="chip" data-act="addBill">＋ เพิ่มบิล</button></div>
    ${bills.length ? bills.map((b) => `<div class="bill-row ${b.status}" data-bill="${b.id}"><span class="jar-ico">${b.icon}</span>
      <span style="flex:1"><b class="small">${esc(b.name)}</b><br><span class="tiny muted">ทุกวันที่ ${b.day} · ${baht(b.amount)} บาท ${BILL_TXT[b.status] ? `· <span class="bill-tag">${BILL_TXT[b.status]}${b.status === "soon" ? ` (อีก ${b.left} วัน)` : ""}</span>` : ""}</span></span>
      ${b.status === "paid" ? `<span class="small">✅</span>` : `<button class="btn ${b.status === "later" ? "" : "primary"}" style="padding:6px 12px" data-pay="${b.id}">จ่ายแล้ว</button>`}</div>`).join("")
      : ""}
  </div>`;
}
function billLines() {
  return G.billsStatus(S).filter((b) => b.status !== "paid" && b.status !== "later")
    .map((b) => b.status === "overdue" ? `${b.name} เลยกำหนดแล้วนะ! (${baht(b.amount)} บาท)` : b.status === "today" ? `วันนี้ต้องจ่าย${b.name} ${baht(b.amount)} บาทน้า` : `อีก ${b.left} วันต้องจ่าย${b.name} ${baht(b.amount)} บาท`);
}
const JAR_ICONS = ["🐷", "🎧", "📱", "✈️", "🎮", "👟", "💻", "🎁", "🏍️", "🎓"];
function goalSheet(g) {
  if (!g) return openSheet(`<h2>🐷 ตั้งเป้าเก็บเงิน</h2>
    <div class="chips" id="gIcons">${JAR_ICONS.map((i, n) => `<button class="chip ${n ? "" : "on"}" data-i="${i}">${i}</button>`).join("")}</div>
    <div class="field"><label>เก็บไว้ซื้ออะไร</label><input id="gName" placeholder="เช่น หูฟังใหม่" maxlength="30"></div>
    <div class="field"><label>เป้าหมาย (บาท ขั้นต่ำ ${G.GOAL.minTarget})</label><input id="gTarget" type="number" inputmode="numeric" min="${G.GOAL.minTarget}" step="100"></div>
    <p class="tiny muted">หยอดวันไหนน้องคู่หูได้พลังดี +${G.GOAL.dailyGood} (วันละครั้ง) · เก็บครบหลังเปิดกระปุก ${G.GOAL.minDays} วันขึ้นไป ได้ ${G.GOAL.prizeCoins} เหรียญ + ไข่ 1 ใบ</p>
    <div class="grid2"><button class="btn" data-x>ยกเลิก</button><button class="btn primary" data-ok>สร้างกระปุก</button></div>`, (sh) => {
      let icon = JAR_ICONS[0];
      $$("#gIcons .chip", sh).forEach((c) => c.onclick = () => { icon = c.dataset.i; $$("#gIcons .chip", sh).forEach((x) => x.classList.toggle("on", x === c)); });
      $("[data-x]", sh).onclick = () => closeSheet();
      $("[data-ok]", sh).onclick = () => {
        const n = G.addGoal(S, { name: $("#gName", sh).value.trim(), icon, target: $("#gTarget", sh).value });
        if (!n) return toast(`ใส่ชื่อ และเป้าอย่างน้อย ${G.GOAL.minTarget} บาท`, "⚠️");
        save(); closeSheet(); toast("สร้างกระปุกแล้ว!", icon); rerender();
      };
    });
  const f = Math.min(1, g.saved / g.target);
  openSheet(`<div style="text-align:center"><div class="jar-big">${g.icon}<i style="height:${f * 100}%"></i></div><h2>${esc(g.name)}</h2>
    <p class="small muted" style="margin:0">${baht(g.saved)} / ${baht(g.target)} บาท · เหลืออีก ${baht(Math.max(0, g.target - g.saved))}</p></div>
    <div class="field"><label>จำนวนเงิน</label><input id="gAmt" type="number" inputmode="decimal" min="0" step="1" placeholder="เช่น 100"></div>
    <div class="chips">${[20, 50, 100, 500].map((v) => `<button class="chip" data-q="${v}">+${v}</button>`).join("")}</div>
    <div class="grid2" style="margin-top:12px"><button class="btn" data-out>ถอนออก</button><button class="btn primary" data-in>หยอดกระปุก</button></div>
    <button class="btn block" style="margin-top:8px;color:var(--out)" data-del>ลบกระปุกนี้</button>`, (sh) => {
      $$("[data-q]", sh).forEach((c) => c.onclick = () => { $("#gAmt", sh).value = c.dataset.q; });
      $("[data-in]", sh).onclick = () => {
        const r = G.depositGoal(S, g.id, $("#gAmt", sh).value);
        if (!r.ok) return toast("ใส่จำนวนเงินก่อนนะ", "⚠️");
        save(); closeSheet(); r.events.forEach(showEvent); if (!r.events.length) toast("หยอดกระปุกแล้ว!", g.icon); rerender();
      };
      $("[data-out]", sh).onclick = () => { if (!G.withdrawGoal(S, g.id, $("#gAmt", sh).value)) return toast("ถอนเกินยอดที่มีไม่ได้", "⚠️"); save(); closeSheet(); rerender(); };
      $("[data-del]", sh).onclick = () => { if (!confirm("ลบกระปุกนี้?")) return; S.goals = S.goals.filter((x) => x.id !== g.id); save(); closeSheet(); rerender(); };
    });
}
const BILL_ICONS = ["🏠", "📶", "📱", "💡", "🚰", "🎬", "🎵", "☁️", "🚗", "🧾"];
function billSheet(b) {
  openSheet(`<h2>🧾 ${b ? "แก้บิล" : "เพิ่มบิลประจำ"}</h2>
    <div class="chips" id="bIcons">${BILL_ICONS.map((i) => `<button class="chip ${(b?.icon || BILL_ICONS[0]) === i ? "on" : ""}" data-i="${i}">${i}</button>`).join("")}</div>
    <div class="field"><label>ชื่อบิล</label><input id="bName" value="${esc(b?.name || "")}" placeholder="เช่น ค่าเน็ต" maxlength="30"></div>
    <div class="grid2"><div class="field"><label>จำนวนเงิน</label><input id="bAmt" type="number" inputmode="decimal" min="0" value="${b?.amount ?? ""}"></div>
    <div class="field"><label>จ่ายทุกวันที่</label><input id="bDay" type="number" inputmode="numeric" min="1" max="31" value="${b?.day ?? ""}"></div></div>
    <div class="grid2"><button class="btn" data-x>${b ? "ลบบิล" : "ยกเลิก"}</button><button class="btn primary" data-ok>บันทึก</button></div>`, (sh) => {
      let icon = b?.icon || BILL_ICONS[0];
      $$("#bIcons .chip", sh).forEach((c) => c.onclick = () => { icon = c.dataset.i; $$("#bIcons .chip", sh).forEach((x) => x.classList.toggle("on", x === c)); });
      $("[data-x]", sh).onclick = () => { if (b && confirm("ลบบิลนี้?")) { S.bills = S.bills.filter((x) => x.id !== b.id); save(); rerender(); } closeSheet(); };
      $("[data-ok]", sh).onclick = () => {
        const v = { name: $("#bName", sh).value.trim(), icon, amount: $("#bAmt", sh).value, day: $("#bDay", sh).value };
        if (b) { if (!v.name || !(+v.amount > 0) || !(+v.day >= 1)) return toast("กรอกให้ครบก่อนนะ", "⚠️"); Object.assign(b, { ...v, amount: +v.amount, day: Math.min(31, +v.day) }); }
        else if (!G.addBill(S, v)) return toast("กรอกชื่อ จำนวนเงิน และวันที่", "⚠️");
        save(); closeSheet(); rerender();
      };
    });
}
function payBillFlow(id) {
  const b = S.bills.find((x) => x.id === id), r = G.payBill(S, id);
  if (!r) return;
  save(); toast(r.onTime ? `จ่าย${b.name}ตรงเวลา! +5 เหรียญ 💙` : `บันทึกว่าจ่าย${b.name}แล้ว`, b.icon); rerender();
  // also record it as an expense (the user can skip if it was already scanned)
  setTimeout(() => reviewSheet({ type: "out", amount: b.amount, date: G.dayKey(Date.now()), source: "manual", party: b.name, cat: b.cat || "bill" }), 350);
}

// ------------------------------------------------------------------ diamonds & limited hats
function gemSheet() {
  openSheet(`<div style="text-align:center"><div style="font-size:52px">💎</div><h2 style="margin:4px 0">เพชร ${baht(S.gems || 0)}</h2>
    <p class="small muted" style="margin:0">ใช้เร่งเวลาฟักไข่ และสุ่มหมวกลิมิเต็ดประจำฤดู</p></div>
    <h3 class="small">ได้เพชรฟรีจาก</h3>
    <ul class="small muted" style="margin:0;padding-left:18px;line-height:1.8"><li>จดบันทึกต่อเนื่องครบ 7 วัน +${G.GEMS.streak7} 💎</li><li>มอนวิวัฒนาการ +${G.GEMS.evolve} 💎</li></ul>
    ${ST.PAYMENTS_ENABLED ? "" : `<div class="soon-banner">🔒 ระบบเติมเงินยังไม่เปิด · ดูแพ็กเกจไว้ก่อนได้</div>`}
    ${S.starterBought ? "" : `<button class="starter-card" data-buyp="${ST.STARTER.id}"><span class="tiny lim-tag">ซื้อได้ครั้งเดียว</span><b>${ST.STARTER.name}</b><span class="small">💎 ${ST.STARTER.gems} + ${ST.STARTER.extra}</span><span class="price-pill">฿${ST.STARTER.price}</span></button>`}
    <h3 class="small">เติมเพชร</h3>
    <div class="grid3 packs">${ST.GEM_PACKS.map((p) => `<button class="shop-item pack" data-buyp="${p.id}">${p.tag ? `<span class="pack-tag">${p.tag}</span>` : ""}<span class="ic">💎</span><b class="small">${p.gems} เพชร</b>${p.bonus ? `<span class="tiny in-c">+ แถม ${p.bonus}</span>` : `<span class="tiny muted">&nbsp;</span>`}<span class="price">฿${p.price}</span></button>`).join("")}</div>
    <div class="plus-card"><div class="row between"><b class="fun" style="font-size:18px">⭐ ${ST.PLUS.name}</b><span class="price-pill">฿${ST.PLUS.price}/${ST.PLUS.period}</span></div>
      <ul class="small" style="margin:6px 0 10px;padding-left:18px;line-height:1.7">${ST.PLUS.perks.map((x) => `<li>${x}</li>`).join("")}</ul>
      <button class="btn primary block" data-buyp="${ST.PLUS.id}">${S.plusUntil > Date.now() ? "✅ เป็นสมาชิกอยู่" : "สมัครสมาชิก"}</button></div>
    <div class="grid2"><button class="btn" data-x>ปิด</button><button class="btn primary" data-lim>💎 ไปร้านลิมิเต็ด</button></div>`, (sh) => {
      $("[data-x]", sh).onclick = () => closeSheet();
      $("[data-lim]", sh).onclick = () => { closeSheet(); SCREENS._shopTab = "limited"; go("shop"); };
      sh.querySelectorAll("[data-buyp]").forEach((b) => b.onclick = async () => {
        const r = await ST.purchase(b.dataset.buyp);
        if (!r.ok) { sfx("boop"); return toast(r.why, "🔒"); }
        ST.grant(S, b.dataset.buyp); save(); sfx("buy"); toast("ขอบคุณที่สนับสนุน!", "💎"); gemSheet();
      });
    });
}
const hatCard = (it, key, big = false) => { const h = HATS[it.base], fx = fxOf(it);
  return `<div class="hat-show ${fx ? "has-fx fx-t-" + fx.tier : ""} ${big ? "big" : ""}" style="--tier:${TIERS[h.tier].color}">
    <div class="hat-stage">${auraHTML(it)}<svg viewBox="-6 -24 112 92" overflow="visible">${limSVG(it, key)}</svg></div>
    <b class="small">${h.name}</b><span class="tiny" style="color:${TIERS[h.tier].color};font-weight:700">${TIERS[h.tier].name}</span>
    <span class="tiny mono">${wearOf(it.float).id} · ${it.float.toFixed(big ? 6 : 4)}</span>${fx ? `<span class="tiny fx-tag" style="--c:${TIERS[fx.tier].color}">✨ ${fx.name}</span>` : ""}</div>`; };
// ------------------------------------------------------------------ egg machines (gacha)
const GRADE_COLOR = { "ธรรมดา": "#9aa7c2", "ดี": "#4fb3ff", "หายาก": "#b07cff", "ตำนาน": "#ffb938", "เทพ": "#ff5ab4", "ลิมิเต็ด": "#ff4d6d", "ซีเคร็ต": "#ffffff" };
const GRADE_ORDER = ["ธรรมดา", "ดี", "หายาก", "ตำนาน", "เทพ", "ลิมิเต็ด", "ซีเคร็ต"];
function oddsText(kind) {
  const m = G.GACHA[kind], tot = m.odds.reduce((a, [, w]) => a + w, 0);
  return m.odds.map(([id, w]) => `${id === "@lim" ? G.limEggNow().name : id === "secret" ? "❓ ???" : egg(id).name} ${((w / tot) * 100).toFixed(1).replace(".0", "")}%`).join(" · ");
}
function eggMachines() {
  const g = G.gachaState(S), lim = G.limEggNow(), C = G.GACHA.coin, D = G.GACHA.gem;
  return `<div class="gacha-row">
    <div class="card gm gm-coin"><div class="gm-top"><b class="fun">🪙 ตู้ไข่เหรียญ</b>${tip("อัตราออก: " + oddsText("coin") + " · หมุนได้วันละ " + C.daily + " ครั้ง")}</div>
      <div class="gm-machine"><div class="gm-dome">${["#ffd27a", "#9fd8ff", "#ffb3cf", "#b9f0a8", "#d7c4ff", "#ffe08a"].map((c, i) => `<i style="--c:${c};--i:${i}"></i>`).join("")}</div><div class="gm-base"><span class="gm-slot"></span></div></div>
      <button class="btn primary block" data-pull="coin" ${g.coin >= C.daily ? "disabled" : ""}><span class="coin"></span> ${C.price} · หมุน</button>
      <div class="tiny muted center">วันนี้เหลือ ${C.daily - g.coin}/${C.daily}</div></div>
    <div class="card gm gm-gem"><div class="gm-top"><b class="fun">💎 ตู้ไข่เพชร</b>${tip("อัตราออก: " + oddsText("gem") + " · ครบ " + D.pity + " ครั้งที่ยังไม่ได้ไข่ลิมิเต็ด ครั้งถัดไปได้แน่นอน")}</div>
      <div class="gm-machine"><div class="gm-dome gem">${["#ff9cc9", "#9fd8ff", "#ffe37a", "#c3a6ff", "#7ef0d0", "#ff7b8a"].map((c, i) => `<i style="--c:${c};--i:${i}"></i>`).join("")}</div><div class="gm-base"><span class="gm-slot"></span></div></div>
      <div class="gm-lim">${renderEgg(lim.id, { size: 44, uid: "glim" })}<div><b class="small">${lim.icon} ${lim.name}</b><div class="tiny muted">ลิมิเต็ดประจำ${seasonOf().season} · ${D.pity - (g.pity || 0)} ครั้งได้แน่นอน</div></div></div>
      <button class="btn primary block gm-gembtn" data-pull="gem">💎 ${D.price} · หมุน</button></div></div>
    <p class="tiny muted center">🥚 ${S.eggs.length}/6 ช่องเก็บไข่</p>`;
}
async function pullCine(kind) {
  const r = G.pullGacha(S, kind);
  if (!r.ok) return toast({ full: "ช่องเก็บไข่เต็ม (6 ใบ) ฟักก่อนนะ", money: kind === "coin" ? "เหรียญไม่พอ" : "เพชรไม่พอ", limit: "วันนี้หมุนครบแล้ว พรุ่งนี้มาใหม่นะ" }[r.why], "🥚");
  save();
  const grade = eggGrade(r.egg.id), color = GRADE_COLOR[grade], tier = GRADE_ORDER.indexOf(grade);
  const c = cine(`<div class="gp-scene"><div class="gm-machine big ${kind === "gem" ? "gemm" : ""}"><div class="gm-dome ${kind === "gem" ? "gem" : ""}">${["#ffd27a", "#9fd8ff", "#ffb3cf", "#b9f0a8", "#d7c4ff", "#ffe08a"].map((cc, i) => `<i style="--c:${cc};--i:${i}"></i>`).join("")}</div><div class="gm-base"><span class="gm-slot"></span></div><div class="gm-knob"></div></div>
    <div class="gp-cap" style="--g:${color}"><span class="top"></span><span class="bot"></span></div><div class="gp-glow" style="--g:${color}"></div>
    <div class="gp-egg">${renderEgg(r.egg.id, { size: 150, uid: "gp" })}<b class="fun">${egg(r.egg.id).name}</b><span class="gp-grade" style="background:${color}">${grade}</span></div></div>`, "gp");
  const sc = c.querySelector(".gp-scene");
  let skip = false; c.onclick = () => { skip = true; sc.classList.add("s-shake", "s-drop", "s-open"); };
  const wait = (ms) => new Promise((res) => setTimeout(res, skip ? 0 : ms));
  sfx("tap"); sc.classList.add("s-shake"); await wait(900);
  sfx("boop"); sc.classList.add("s-drop"); await wait(700);
  for (let k = 0; k <= tier && !skip; k++) { sc.style.setProperty("--g", GRADE_COLOR[GRADE_ORDER[k]]); if (GRADE_ORDER[k] === "ซีเคร็ต") sc.classList.add("s-secret"); sfx("crack"); sc.classList.remove("s-wob"); void sc.offsetWidth; sc.classList.add("s-wob"); await wait(420); }
  sfx(tier >= 3 ? "win" : "pop"); sc.classList.add("s-open");
  c.onclick = () => { c.remove(); rerender(); };
}

function limitedShop() {
  const se = seasonOf(), days = Math.ceil(Math.max(0, se.end - Date.now()) / 864e5);
  const tot = se.hats.reduce((a, h) => a + TIERS[h.tier].w, 0);
  const owned = new Set((S.items || []).map((x) => x.base));
  return `<div class="card lim-banner"><div class="row between"><div><span class="tiny lim-tag">LIMITED · ${se.season}</span><h2 style="margin:6px 0 2px">คอลเลกชันหมวก${se.season}</h2>
      <span class="tiny muted">ขายถึงสิ้นฤดู · เหลืออีก ${days} วัน · ${se.hats.length} แบบ</span></div>
      <div class="coin-pill"><span>💎</span><b>${baht(S.gems || 0)}</b></div></div>
    <div class="lim-lineup">${se.hats.slice().reverse().map((h, k) => hatCard({ uid: "pv" + k, base: h.id, float: [0.002, 0.008, 0.03, 0.2][k], fx: [EFFECTS.find((e) => e.tier === "mythic" && e.kind !== "flame").id, "cards", "butterflies", "flame_orange"][k] }, "pv" + h.id)).join("")}</div>
    <p class="small" style="margin:8px 0 10px">สุ่ม 1 ครั้ง ได้หมวก 1 ใบ + ค่า <b>float</b> 0–1 · ยิ่ง float ต่ำ สียิ่งสด และมีลุ้น<b>เอฟเฟกต์พิเศษ</b> ${EFFECTS.length} แบบ: ไฟ ไพ่บิน สายฟ้า กาแล็กซี ฯลฯ</p>
    <button class="btn primary block" data-roll>💎 ${LIM_PRICE} · สุ่ม 1 ใบ</button></div>
    <div class="card"><h2>🎩 โอกาสได้หมวก</h2><div class="lim-table">${se.hats.map((h) => `<div><b><i class="flame-dot" style="background:${TIERS[h.tier].color}"></i>${h.name}</b><span style="color:${TIERS[h.tier].color}">${TIERS[h.tier].name}</span><span>${(TIERS[h.tier].w / tot * 100).toFixed(0)}% ${owned.has(h.id) ? "✅" : ""}</span></div>`).join("")}</div>
      <h3 class="small">✨ เอฟเฟกต์ (ตามค่า float)</h3>
      <div class="lim-table">${FX_TIERS.map((t, k) => `<div><b style="color:${TIERS[t.tier].color}">${TIERS[t.tier].name}</b><span class="muted">float &lt; ${t.max}</span><span>${t.odds}</span></div>
        <p class="tiny muted fx-list">${EFFECTS.filter((e) => e.tier === t.tier).map((e) => e.name).join(" · ")}</p>`).join("")}</div>
      <h3 class="small">📏 สภาพ</h3><div class="lim-table">${WEAR.map((w, i) => `<div><b>${w.id}</b><span>${w.name}</span><span class="muted">${(i ? WEAR[i - 1].max : 0).toFixed(2)}–${Math.min(1, w.max).toFixed(2)}</span></div>`).join("")}</div></div>
    <button class="btn block" data-act="showcase">🏛️ ห้องโชว์หมวกของฉัน (${(S.items || []).length})</button>`;
}
function showcaseSheet() {
  const items = (S.items || []).slice().sort((a, b) => (fxOf(b) ? 1 : 0) - (fxOf(a) ? 1 : 0) || a.float - b.float);
  const allHats = Object.keys(HATS), have = new Set(items.map((x) => x.base));
  const best = items[0];
  openSheet(`<h2 style="margin-top:0">🏛️ ห้องโชว์หมวก</h2>
    <p class="tiny muted" style="margin-top:-6px">สะสมแล้ว ${have.size}/${allHats.length} แบบ · ${items.length} ใบ · มีเอฟเฟกต์ ${items.filter(fxOf).length} ใบ</p>
    ${best ? `<div class="showcase-hero">${hatCard(best, "hero" + best.uid, true)}</div>` : `<div class="empty"><span class="big">🎩</span>ยังไม่มีหมวก ไปสุ่มที่ร้านลิมิเต็ดได้เลย</div>`}
    ${items.length > 1 ? `<div class="shelf">${items.slice(1).map((it) => hatCard(it, "sh" + it.uid)).join("")}</div>` : ""}
    <h3 class="small">📖 สมุดสะสม</h3>
    ${Object.keys(SEASONS).map((se) => `<div class="tiny muted" style="margin:8px 0 4px">${SEASONS[se].name}</div><div class="dex-hats">${allHats.filter((id) => HATS[id].season === se).map((id) => `<div class="dex-hat ${have.has(id) ? "" : "locked"}" title="${HATS[id].name}"><svg viewBox="-6 -24 112 92" overflow="visible">${limSVG({ uid: "dx" + id, base: id, float: 0.1, fx: null }, "dx" + id)}</svg><span class="tiny">${have.has(id) ? HATS[id].name : "???"}</span></div>`).join("")}</div>`).join("")}
    <button class="btn block" style="margin-top:12px" data-x>ปิด</button>`, (sh) => { $("[data-x]", sh).onclick = () => closeSheet(); });
}
function rollCine(it) {
  const fx = fxOf(it), w = wearOf(it.float), h = HATS[it.base], tier = fx ? fx.tier : h.tier;
  const glow = { common: "#6a5acd", rare: "#3d8bff", epic: "#a14dff", legendary: "#ffb020", mythic: "#ff3d7f" }[tier];
  const order = ["common", "rare", "epic", "legendary", "mythic"], top = Math.max(0, order.indexOf(tier));
  const GLOW = { common: "#6a5acd", rare: "#3d8bff", epic: "#a14dff", legendary: "#ffb020", mythic: "#ff3d7f" };
  // build-up: a gift box drops in and shakes; its glow climbs the rarity colours and stops at the result's
  const pre = cine(`<div class="gacha-box"><div class="gb-glow"></div><div class="gb-ico">🎁</div></div><p class="tiny" style="opacity:.7">แตะเพื่อข้าม</p>`);
  pre.style.background = "radial-gradient(circle at 50% 42%, #2a2060, #0b0b1e 72%)";
  const box = $(".gacha-box", pre), timers = [];
  let done = false;
  const reveal = () => { if (done) return; done = true; timers.forEach(clearTimeout); pre.remove(); show(); };
  pre.onclick = reveal;
  sfx("boop");
  for (let k = 0; k <= top + 2; k++) timers.push(setTimeout(() => {
    const t = order[Math.min(k, top)];
    box.style.setProperty("--g", GLOW[t]);
    box.classList.remove("shake"); void box.offsetWidth; box.classList.add("shake", k >= top ? "hard" : "soft");
    pre.style.background = `radial-gradient(circle at 50% 42%, ${GLOW[t]}66, #0b0b1e 72%) #0b0b1e`;
    sfx("crack");
  }, 650 + k * 560));
  timers.push(setTimeout(() => { box.classList.add("open"); $(".flash", pre).classList.add("go"); sfx("pop"); }, 650 + (top + 3) * 560));
  timers.push(setTimeout(reveal, 650 + (top + 3) * 560 + 380));
  function show() {
  const c = cine(`<div class="lim-reveal gacha-flip">${hatCard(it, "r" + it.uid, true)}</div>
    <h1 style="color:${TIERS[h.tier].color}">${TIERS[h.tier].name}!</h1>${fx ? `<p class="fun" style="font-size:22px;margin:0">✨ ${fx.name} (${TIERS[fx.tier].name})</p>` : `<p class="small" style="opacity:.8;margin:0">${w.name}</p>`}<p class="tiny" style="opacity:.75">แตะเพื่อไปต่อ</p>`);
  c.style.background = `radial-gradient(circle at 50% 40%, ${glow}, #0b0b1e 72%)`;
  sfx(fx || h.tier === "legendary" ? "hatch" : "happy"); if (fx || h.tier !== "common") confetti(c, [glow, "#fff", TIERS[h.tier].color]);
  setTimeout(() => { c.onclick = () => { c.remove(); rerender(); }; }, 500);
  }
}

// ------------------------------------------------------------------ savings techniques (special mode)
function techLine(id) {
  const t = V.tech(id), p = V.progress(S, id, TX); if (!p) return "";
  const bar = (f, c = "var(--in)") => `<div class="tbar"><i style="width:${Math.min(100, f * 100).toFixed(1)}%;background:${c}"></i></div>`;
  let sub = "";
  if (t.kind === "grid") sub = `${baht(p.saved)} / ${baht(p.goal)} บาท · ${p.done}/${p.total} ช่อง${bar(p.frac)}`;
  else if (t.kind === "counter") sub = `เก็บแล้ว ${p.count} ใบ = ${baht(p.saved)} บาท`;
  else if (t.kind === "skip") sub = `งดแล้ว ${p.count} ครั้ง = ${baht(p.saved)} บาท`;
  else if (t.kind === "percent") sub = `กันแล้ว ${baht(p.saved)} / ${baht(p.goal)} บาท (${p.pct}%)${bar(p.frac)}`;
  else if (t.kind === "split") sub = p.inc ? p.rows.map((r) => `<span class="${r.ok ? "in-c" : "out-c"}">${r.name} ${(r.frac * 100).toFixed(0)}%</span>`).join(" · ") : "ยังไม่มีรายรับเดือนนี้";
  else if (t.kind === "envelope") sub = p.rows.length ? p.rows.map((r) => `${category(r.cat).icon} <span class="${r.left < 0 ? "out-c" : ""}">${r.left < 0 ? "เกิน " + baht(-r.left) : "เหลือ " + baht(r.left)}</span>`).join(" · ") : "แตะเพื่อตั้งงบแต่ละซอง";
  else if (t.kind === "nospend") sub = `เดือนนี้ ${p.free}/${p.target} วัน${bar(p.frac)}`;
  else if (t.kind === "roundup") sub = `เดือนนี้ควรเก็บ ${baht(p.saved)} บาท จาก ${p.n} รายการ`;
  else if (t.kind === "jars") sub = p.inc ? `ออม ${baht(p.rows[1].v)} · ลงทุน ${baht(p.rows[2].v)} · …` : "ยังไม่มีรายรับเดือนนี้";
  return `<button class="tech-row" data-tech="${id}"><span class="tech-ic">${t.icon}</span><span class="t"><b class="small">${t.name}</b><span class="tiny muted">${sub}</span></span><span class="muted">›</span></button>`;
}
function savingCard() {
  const act = V.active(S);
  return `<div class="card"><div class="row between"><h2 style="margin:0">🧠 เทคนิคการออม ${tip("เลือกวิธีออม เช่น 52 สัปดาห์ · 50/30/20 · ซองเงิน · วันไม่ใช้เงิน แล้วแอปช่วยติดตามให้ น้องได้พลังดีทุกวันที่เช็กอิน")}</h2><button class="chip" data-act="techs">${act.length ? "＋ เพิ่ม" : "เลือกเทคนิค"}</button></div>
    ${act.length ? act.map(techLine).join("") : ""}
    ${questStrip()}</div>`;
}
function recapStats(end = Date.now()) {
  const keys = (from) => [...Array(7)].map((_, i) => G.dayKey(end - (from + i) * 864e5));
  const sum = (ks) => { const set = new Set(ks), o = {}; let t = 0, n = 0, inc = 0;
    for (const x of TX) if (set.has(x.date)) { if (x.type === "out") { t += x.amount; o[x.cat] = (o[x.cat] || 0) + x.amount; n++; } else inc += x.amount; }
    return { t, o, n, inc, days: new Set(TX.filter((x) => set.has(x.date)).map((x) => x.date)).size }; };
  return { now: sum(keys(0)), prev: sum(keys(7)) };
}
const TIPS = { food: "ลองทำกับข้าวเองหรือห่อข้าวไป 2 วันต่อสัปดาห์ ประหยัดได้เยอะเลย", travel: "รวมธุระไปทีเดียว หรือลองใช้รถสาธารณะบางวันดูนะ", shop: "ก่อนกดซื้อ ลองใส่ตะกร้าไว้ 1 คืนก่อน ถ้ายังอยากได้ค่อยซื้อ",
  bill: "เช็กแพ็กเกจเน็ตกับแอปสมาชิกที่ไม่ได้ใช้ ยกเลิกได้ก็ประหยัดทุกเดือน", fun: "ตั้งงบบันเทิงต่อสัปดาห์ไว้ ใช้ครบแล้วพักก่อน", health: "สุขภาพสำคัญ ใช้ตรงนี้ไม่ผิดเลยนะ",
  study: "ลงทุนกับการเรียนคุ้มเสมอ ลองหาหนังสือมือสองหรือห้องสมุดช่วยประหยัด", home: "ค่าที่พักเป็นรายจ่ายคงที่ ลองดูค่าน้ำค่าไฟว่าลดได้ไหม", other: "ลองแยกหมวดให้ละเอียดขึ้น จะเห็นว่าเงินไปไหนชัดขึ้น" };
function weeklySheet() {
  const { now, prev } = recapStats(), top = Object.entries(now.o).sort((a, b) => b[1] - a[1])[0];
  const diff = prev.t ? Math.round((now.t - prev.t) / prev.t * 100) : null, p = G.partner(S);
  const line = !now.n ? "สัปดาห์นี้ยังไม่ได้จดรายจ่ายเลย มาจดด้วยกันนะ" : diff === null ? "สัปดาห์แรกของเรา! จดต่อไปเรื่อยๆ นะ" : diff <= -10 ? `เก่งมาก! ใช้น้อยลง ${-diff}% จากสัปดาห์ก่อน` : diff >= 10 ? `สัปดาห์นี้ใช้มากขึ้น ${diff}% ลองดูหมวดที่ใช้เยอะนะ` : "ใช้เงินพอๆ กับสัปดาห์ก่อน คงที่ดีมาก";
  openSheet(`<h2 style="margin-top:0">📬 สรุปสัปดาห์</h2>
    ${p ? `<div style="display:flex;justify-content:center">${monHTML(p, { size: 110 })}</div>` : ""}
    <div class="bubble-say">${line}</div>
    <div class="grid3" style="margin:12px 0"><div class="mini-stat"><b>${baht(now.t)}</b><span class="tiny muted">ใช้ไป (บาท)</span></div><div class="mini-stat"><b>${baht(now.inc)}</b><span class="tiny muted">รายรับ</span></div><div class="mini-stat"><b>${now.days}/7</b><span class="tiny muted">วันที่จด</span></div></div>
    ${top ? `<p class="small" style="margin:0 0 4px">ใช้เยอะสุด: <b>${category(top[0]).icon} ${category(top[0]).name}</b> ${baht(top[1])} บาท</p><p class="small muted" style="margin:0 0 12px">💡 ${TIPS[top[0]] || TIPS.other}</p>` : ""}
    <button class="btn primary block" data-x>โอเค!</button>`, (sh) => { $("[data-x]", sh).onclick = () => closeSheet(); });
}
function maybeWeekly() {
  const wk = G.weekKey(G.dayKey(Date.now())), d = new Date().getDay();
  if (S.weeklySeen === wk || (d !== 0 && d !== 1) || recapStats().now.n + recapStats().prev.n < 3) return;
  S.weeklySeen = wk; save(); setTimeout(weeklySheet, 900);
}
function questStrip() {
  const days = V.saveDays(S), next = V.QUESTS.find((q) => V.questState(S, q) !== "claimed");
  return `<div class="quest-strip"><div class="row between"><b class="small">🏅 ภารกิจนักออม</b><span class="tiny muted">ออมแล้ว ${days} วัน</span></div>
    <div class="quest-row">${V.QUESTS.map((q) => { const st = V.questState(S, q);
      return `<button class="quest q-${st}" ${st === "ready" ? `data-act="quest" data-q="${q.id}"` : "disabled"}><b>${q.days}</b><span class="tiny">วัน</span>${st === "claimed" ? "<i>✓</i>" : st === "ready" ? "<i>🎁</i>" : ""}</button>`; }).join("")}</div>
    ${next ? `<p class="tiny muted" style="margin:6px 0 0">ถัดไป: ${next.name} → ${next.text}</p>` : `<p class="tiny muted" style="margin:6px 0 0">ทำครบทุกภารกิจแล้ว เก่งมาก!</p>`}</div>`;
}
function techListSheet() {
  const act = new Set(V.active(S));
  openSheet(`<h2 style="margin-top:0">🧠 เลือกเทคนิคการออม</h2><p class="tiny muted" style="margin-top:-6px">ใช้พร้อมกันได้หลายแบบ แตะเพื่อดูวิธีและเริ่ม</p>
    ${V.TECHS.map((t) => `<button class="tech-row" data-pick="${t.id}"><span class="tech-ic">${t.icon}</span><span class="t"><b class="small">${t.name}${act.has(t.id) ? " ✅" : ""}</b><span class="tiny muted">${t.short}</span></span><span class="muted">›</span></button>`).join("")}
    <button class="btn block" style="margin-top:10px" data-x>ปิด</button>`, (sh) => {
      $("[data-x]", sh).onclick = () => closeSheet();
      sh.querySelectorAll("[data-pick]").forEach((b) => b.onclick = () => techSheet(b.dataset.pick));
    });
}
function techSheet(id) {
  const t = V.tech(id), st = S.saving?.active?.[id];
  const opt = t.kind === "percent" ? `<label class="field"><span class="small">กันไว้ออมกี่ % ของรายรับ</span><input id="tOpt" type="number" min="1" max="90" value="${st?.pct ?? t.pct}"></label>`
    : t.kind === "nospend" ? `<label class="field"><span class="small">เป้าวันไม่ใช้เงินต่อเดือน</span><input id="tOpt" type="number" min="1" max="28" value="${st?.target ?? t.target}"></label>`
    : t.kind === "skip" ? `<label class="field"><span class="small">ราคาของที่งดต่อครั้ง (บาท)</span><input id="tOpt" type="number" min="1" value="${st?.price ?? t.price}"></label>`
    : t.kind === "envelope" ? `<div class="env-grid">${CATEGORIES.out.filter((c) => c.id !== "people").map((c) => `<label class="field"><span class="tiny">${c.icon} ${c.name}</span><input type="number" min="0" step="100" data-env="${c.id}" value="${st?.limits?.[c.id] || ""}" placeholder="0"></label>`).join("")}</div>` : "";
  const p = st && V.progress(S, id, TX);
  let tracker = "";
  if (st && t.kind === "grid") tracker = `<div class="tgrid ${t.cells > 60 ? "dense" : ""}">${[...Array(t.cells)].map((_, k) => `<button class="tcell ${st.ticks.includes(k + 1) ? "on" : ""} ${p.next === k + 1 ? "now" : ""}" data-cell="${k + 1}">${(k + 1) * t.unit}</button>`).join("")}</div>`;
  if (st && ["counter", "skip"].includes(t.kind)) tracker = `<button class="btn primary block" data-addone>${t.kind === "counter" ? "＋ เก็บแบงก์ 50 อีกใบ" : `＋ งดได้อีก 1 ครั้ง (${baht(st.price)} บาท)`}</button>`;
  if (st && t.kind === "percent") tracker = `<p class="small">เดือนนี้มีรายรับ ${baht(p.inc)} → ควรกันไว้ <b>${baht(p.goal)}</b> บาท · กันแล้ว ${baht(p.saved)}</p><div class="row" style="gap:8px"><input id="tAmt" type="number" min="1" placeholder="จำนวนที่กันแล้ว" style="flex:1"><button class="btn primary" data-addamt>บันทึก</button></div>`;
  if (st && ["split", "jars"].includes(t.kind)) tracker = p.inc ? p.rows.map((r) => `<div class="row between small" style="margin:6px 0"><span>${r.name}${r.cap !== undefined ? ` (≤${r.cap * 100}%)` : ` ${r.pct}%`}</span><b class="${r.ok === false ? "out-c" : ""}">${baht(r.v)} บาท${r.frac !== undefined ? ` · ${(r.frac * 100).toFixed(0)}%` : ""}</b></div><div class="tbar"><i style="width:${Math.min(100, (r.frac ?? r.pct / 100) * 100)}%;background:${r.color || (r.ok ? "var(--in)" : "var(--out)")}"></i></div>`).join("") : `<p class="tiny muted">จดรายรับของเดือนนี้ก่อน แอปจะแบ่งให้</p>`;
  if (st && t.kind === "nospend") tracker = `<p class="small">เดือนนี้ไม่ใช้เงินแล้ว <b>${p.free}</b> จาก ${p.target} วัน (นับถึงเมื่อวาน)</p>`;
  if (st && t.kind === "roundup") tracker = `<p class="small">ปัดเศษรายจ่ายเดือนนี้ ${p.n} รายการ → ควรหยอดกระปุก <b>${baht(p.saved)}</b> บาท</p>`;
  openSheet(`<div class="row" style="gap:10px"><span class="tech-ic big">${t.icon}</span><div><h2 style="margin:0">${t.name}</h2><span class="tiny muted">${t.short}</span></div></div>
    <p class="small" style="line-height:1.6">${t.how}</p>${tracker}${opt}
    <div class="grid2" style="margin-top:12px">${st ? `<button class="btn" data-stop>หยุดใช้</button><button class="btn primary" data-save>${opt ? "บันทึก" : "เสร็จ"}</button>` : `<button class="btn" data-x>ยกเลิก</button><button class="btn primary" data-start>▶ เริ่มใช้เทคนิคนี้</button>`}</div>`, (sh) => {
      const val = () => { const v = +$("#tOpt", sh)?.value; const limits = {}; sh.querySelectorAll("[data-env]").forEach((i) => { if (+i.value > 0) limits[i.dataset.env] = +i.value; }); return { pct: v || undefined, target: v || undefined, price: v || undefined, limits }; };
      const gain = (r) => { if (r?.good) { const p0 = G.partner(S); if (p0) { p0.good += r.good; toast(`${p0.name} ได้พลังดี +${r.good}`, "💙"); } } };
      $("[data-x]", sh)?.addEventListener("click", () => closeSheet());
      $("[data-start]", sh)?.addEventListener("click", () => { const o = val(); V.start(S, id, Date.now(), { pct: o.pct, target: o.target, price: o.price, limits: o.limits }); save(); sfx("happy"); toast(`เริ่ม ${t.name} แล้ว!`, t.icon); closeSheet(); rerender(); });
      $("[data-stop]", sh)?.addEventListener("click", () => { if (!confirm(`หยุดใช้ ${t.name}? ความคืบหน้าจะหายไป`)) return; V.stop(S, id); save(); closeSheet(); rerender(); });
      $("[data-save]", sh)?.addEventListener("click", () => { const o = val(), cur = S.saving.active[id]; if (t.kind === "percent" && o.pct) cur.pct = o.pct; if (t.kind === "nospend" && o.target) cur.target = o.target; if (t.kind === "skip" && o.price) cur.price = o.price; if (t.kind === "envelope") cur.limits = o.limits; save(); closeSheet(); rerender(); });
      sh.querySelectorAll("[data-cell]").forEach((b) => b.onclick = () => { const r = V.tick(S, id, +b.dataset.cell); b.classList.toggle("on", r.on); sfx(r.on ? "coin" : "tap"); gain(r); save(); });
      $("[data-addone]", sh)?.addEventListener("click", () => { gain(V.add(S, id)); sfx("coin"); save(); techSheet(id); });
      $("[data-addamt]", sh)?.addEventListener("click", () => { const a = +$("#tAmt", sh).value; if (!(a > 0)) return; gain(V.add(S, id, Date.now(), a)); sfx("coin"); save(); techSheet(id); });
    });
}
// ------------------------------------------------------------------ this month vs last month, by category
function compareCard(mk) {
  const prev = (() => { const d = new Date(+mk.slice(0, 4), +mk.slice(5) - 2, 1); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`; })();
  const by = (m) => { const o = {}; for (const t of TX) if (t.type === "out" && monthKey(t.date) === m) o[t.cat] = (o[t.cat] || 0) + t.amount; return o; };
  const a = by(mk), b = by(prev), cats = [...new Set([...Object.keys(a), ...Object.keys(b)])].sort((x, y) => (a[y] || 0) - (a[x] || 0));
  if (!cats.length) return "";
  const max = Math.max(1, ...cats.flatMap((c) => [a[c] || 0, b[c] || 0]));
  const ta = Object.values(a).reduce((x, y) => x + y, 0), tb = Object.values(b).reduce((x, y) => x + y, 0), d = ta - tb;
  return `<div class="card"><h2>📊 เทียบกับเดือนก่อน</h2>
    <p class="small" style="margin:-4px 0 10px">รายจ่ายรวม ${baht(ta)} ${tb ? `<b class="${d > 0 ? "out-c" : "in-c"}">${d > 0 ? "▲" : "▼"} ${baht(Math.abs(d))} (${Math.abs(d / tb * 100).toFixed(0)}%)</b>` : `<span class="muted">(เดือนก่อนไม่มีข้อมูล)</span>`}</p>
    ${cats.map((c) => { const x = a[c] || 0, y = b[c] || 0, ct = category(c); return `<div class="cmp-row"><span class="small">${ct.icon} ${ct.name}</span>
      <div class="cmp-bars"><i class="now" style="width:${x / max * 100}%;background:${ct.color}"></i><i class="prev" style="width:${y / max * 100}%"></i></div>
      <span class="tiny ${x > y ? "out-c" : "in-c"}">${baht(x)}${y ? ` ${x > y ? "▲" : x < y ? "▼" : ""}` : ""}</span></div>`; }).join("")}
    <div class="cal-legend tiny muted"><span><i style="background:var(--accent,#8b6cff)"></i>เดือนนี้</span><span><i style="background:rgba(120,110,170,.3)"></i>เดือนก่อน</span></div></div>`;
}

// ------------------------------------------------------------------ monthly report card
// The buddy grades the month from things the user controls: saving rate, days within budget, how often they logged.
function reportCard(mk, rows, mt) {
  if (rows.length < 3) return "";
  const p = G.partner(S);
  const logged = new Set(rows.map((t) => t.date)).size;
  const [y, m] = mk.split("-").map(Number), isNow = mk === monthKey(G.dayKey(Date.now()));
  const daysIn = isNow ? new Date(Date.now()).getDate() : new Date(y, m, 0).getDate();
  const sd = spentByDay(), daily = S.settings.budget ? S.settings.budget / 30 : 0;
  const keys = [...Array(daysIn)].map((_, i) => `${mk}-${String(i + 1).padStart(2, "0")}`);
  const under = daily ? keys.filter((k) => (sd[k] || 0) <= daily).length / daysIn : null;
  const save = mt.inc > 0 ? Math.max(-1, mt.bal / mt.inc) : null;
  // 0..100 score; each part counts only when it can be measured
  const parts = [[Math.min(1, logged / daysIn), 30]];
  if (save !== null) parts.push([Math.max(0, Math.min(1, (save + 0.1) / 0.4)), 40]);
  if (under !== null) parts.push([under, 30]);
  const score = Math.round(100 * parts.reduce((a, [v, w]) => a + v * w, 0) / parts.reduce((a, [, w]) => a + w, 0));
  const grade = score >= 85 ? "A" : score >= 70 ? "B" : score >= 55 ? "C" : score >= 40 ? "D" : "E";
  const say = { A: "เดือนนี้สุดยอดไปเลย! ภูมิใจมาก 💙", B: "ดีมากเลย อีกนิดเดียวได้ A แล้ว!", C: "โอเคอยู่นะ ลองจดให้ครบทุกวันดูน้า", D: "เดือนนี้ใช้เยอะไปหน่อย เดือนหน้าสู้ใหม่!", E: "เหนื่อยหน่อยนะ… ค่อยๆ เริ่มตั้งงบกันเถอะ" }[grade];
  const row = (label, v) => `<div class="rc-row"><span>${label}</span><b>${v}</b></div>`;
  return `<div class="card report-card g-${grade}">
    <div class="row between"><h2>📝 รายงานประจำเดือน${isNow ? ` <span class="tiny muted">(ถึงวันนี้)</span>` : ""}</h2><span class="rc-grade">${grade}</span></div>
    <div class="rc-body">${p ? `<div class="rc-mon">${monHTML(p, { size: 72 })}</div>` : ""}<div class="bubble-static">${say}</div></div>
    ${row("จดบันทึก", `${logged}/${daysIn} วัน`)}
    ${save !== null ? row("เก็บได้", `${Math.round(save * 100)}% ของรายรับ`) : ""}
    ${under !== null ? row("อยู่ในงบรายวัน", `${Math.round(under * daysIn)}/${daysIn} วัน`) : row("อยู่ในงบรายวัน", "ยังไม่ได้ตั้งงบ")}
    <div class="rc-row"><span>คะแนนรวม</span><b>${score}/100</b></div>
  </div>`;
}

// ------------------------------------------------------------------ admin / test dock (dev build only)
// A panel that stays on screen while you use the app: actions don't close it, the tab on the right edge hides/shows it.
const DOCK_KEY = "slipmon.dev.dock";
const ddSel = {};
const ARTS = ["puffu", "mochiri", "leafin", "embee", "gemmy", "nocto"];
function devSheet() { localStorage.setItem(DOCK_KEY, "open"); mountDock(); }
function mountDock() {
  if (!DEV) return;
  let d = document.getElementById("devDock");
  if (!d) { d = document.createElement("aside"); d.id = "devDock"; document.body.appendChild(d); }
  const open = localStorage.getItem(DOCK_KEY) === "open";
  d.className = open ? "open" : "";
  const p = G.partner(S), inc = S.incubator, items = S.items || [];
  d.querySelectorAll("select, input").forEach((x) => { ddSel[x.id] = x.value; });
  const sel = (id, opts, cur) => { cur = ddSel[id] ?? cur; return `<select id="${id}">${opts.map(([v, l]) => `<option value="${v}" ${String(v) === String(cur) ? "selected" : ""}>${l}</option>`).join("")}</select>`; };
  const now = new Date(Date.now());
  const eggOpts = [...EGGS.map((e) => [e.id, e.name]), ...["lim_winter", "lim_spring", "lim_summer", "lim_autumn"].map((id) => [id, egg(id).name]), ["secret", egg("secret").name]];
  d.innerHTML = `<button class="dd-tab" data-dd="toggle" aria-label="แผงแอดมิน">${open ? "▶" : "🛠️"}</button>
    <div class="dd-body">
      <div class="dd-head"><b>🛠️ แอดมิน</b><span class="tiny">${now.toLocaleString("th-TH", { weekday: "short", hour: "2-digit", minute: "2-digit" })}${clock.offset ? " ⏩" : ""}</span><button class="dd-x" data-dd="toggle" aria-label="ซ่อน">⇥</button></div>
      <div class="dd-stat">💰 ${S.coins.toLocaleString()} · 💎 ${S.gems || 0} · 🥚 ${S.eggs.length}/6${p ? ` · ${esc(p.name)} Lv.${p.stage}` : ""}</div>
      <details open><summary>⏩ เวลา</summary>
        <div class="dd-chips">${[["10น.", 6e5], ["1ชม.", 36e5], ["6ชม.", 216e5], ["1วัน", 864e5], ["3วัน", 2592e5], ["7วัน", 6048e5]].map(([l, ms]) => `<button data-ddskip="${ms}">+${l}</button>`).join("")}</div>
        <div class="dd-chips"><button data-dd="day">☀️ กลางวัน</button><button data-dd="night">🌙 กลางคืน</button><button data-dd="clock">↺ เวลาจริง</button><button data-dd="intro">👋 หน้าแนะนำ</button></div></details>
      <details open><summary>🎁 เงิน & ของ</summary>
        <div class="dd-chips"><button data-dd="c100">+100 🪙</button><button data-dd="c1000">+1,000 🪙</button><button data-dd="g10">+10 💎</button><button data-dd="g100">+100 💎</button><button data-dd="zero">ล้างเงิน 0</button></div>
        <div class="dd-chips"><button data-dd="unlock">🔓 ปลดล็อกร้านทั้งหมด</button></div></details>
      <details open><summary>🥚 ไข่</summary>
        <div class="dd-row">${sel("ddEgg", eggOpts, "bread")}<button data-dd="egg">＋ให้ไข่</button></div>
        <div class="dd-chips"><button data-dd="eggrand">＋ไข่สุ่ม</button><button data-dd="hatch" ${inc ? "" : "disabled"}>✨ ตู้ฟักพร้อมฟัก</button></div></details>
      <details open><summary>🐾 คู่หู</summary>
        ${p ? `<div class="dd-row">${sel("ddArt", ARTS.map((a) => [a, ART_NAMES[a] || a]), p.g.art)}${sel("ddForm", [["1good", "เบบี้"], ["2good", "ร่าง 2 ดี"], ["2evil", "ร่าง 2 ร้าย"], ["3good", "ร่าง 3 ดี"], ["3evil", "ร่าง 3 ร้าย"]], p.stage + (p.stage === 1 ? "good" : p.path || "good"))}<button data-dd="form">เปลี่ยน</button></div>
        <div class="dd-chips"><button data-dd="full">🍰 อิ่ม+สุขเต็ม</button><button data-dd="hungry">😢 หิว+เศร้า</button><button data-dd="xp">⭐ พร้อมวิวัฒน์</button><button data-dd="good">💙 ดี +100</button><button data-dd="evil">❤️‍🔥 ร้าย +100</button></div>` : `<p class="tiny">ยังไม่มีคู่หู ฟักไข่ก่อน</p>`}</details>
      <details><summary>🎩 หมวก limited</summary>
        <div class="dd-row">${sel("ddHat", Object.keys(HATS).map((h) => [h, h]), "captain")}${sel("ddFx", [["", "ไม่มีเอฟเฟกต์"], ...EFFECTS.map((e) => [e.id, e.name])], "flame_blue")}</div>
        <div class="dd-row"><label class="tiny">float <input id="ddFloat" type="number" min="0" max="1" step="0.001" value="${ddSel.ddFloat ?? "0.010"}" style="width:72px"></label><button data-dd="lim">＋ให้หมวก</button><button data-dd="limwear" ${p ? "" : "disabled"}>＋ให้และใส่</button></div>
        <p class="tiny muted">มีอยู่ ${items.length} ใบ</p></details>
    </div>`;
  const done = (msg, icon = "🛠️") => { save(); toast(msg, icon); go(VIEW); mountDock(); };
  const v = (id) => d.querySelector("#" + id)?.value;
  const giveLim = (wear) => {
    const it = { uid: "lim" + Date.now().toString(36), base: v("ddHat"), float: Math.max(0, Math.min(1, +v("ddFloat") || 0)), fx: v("ddFx") || null, season: "dev", got: Date.now() };
    (S.items ||= []).push(it);
    if (wear && p) G.wearLimited(S, p.uid, it.uid);
    done(wear ? "ให้หมวกและใส่แล้ว" : "ได้หมวก limited", "🎩");
  };
  const setHour = (h) => { const t = new Date(clock.real()); t.setHours(h, 0, 0, 0); clock.set(t - clock.real()); G.tick(S); done(h < 18 ? "ตั้งเป็นกลางวัน" : "ตั้งเป็นกลางคืน", h < 18 ? "☀️" : "🌙"); };
  const act = {
    toggle: () => { localStorage.setItem(DOCK_KEY, open ? "min" : "open"); mountDock(); },
    day: () => setHour(12), night: () => setHour(23),
    intro: () => showIntro({ force: true, sprite: introSprite() }),
    clock: () => { clock.reset(); done("กลับเป็นเวลาจริงแล้ว", "↺"); },
    c100: () => { S.coins += 100; done("+100 เหรียญ", "💰"); }, c1000: () => { S.coins += 1000; done("+1,000 เหรียญ", "💰"); },
    g10: () => { S.gems = (S.gems || 0) + 10; done("+10 เพชร", "💎"); }, g100: () => { S.gems = (S.gems || 0) + 100; done("+100 เพชร", "💎"); },
    zero: () => { S.coins = 0; S.gems = 0; done("ล้างเงินเป็น 0", "🧹"); },
    unlock: () => {
      S.bgs = [...new Set([...(S.bgs || []), ...G.SHOP.bg.map((i) => i.id)])];
      S.fxs = [...new Set([...(S.fxs || []), ...G.SHOP.fx.map((i) => i.id)])];
      S.props = [...new Set([...(S.props || []), ...PROPS.map((i) => i.id)])];
      done("ปลดล็อกพื้นหลัง เอฟเฟกต์ และพร็อพทั้งหมด", "🔓");
    },
    egg: () => { if (S.eggs.length >= 6) return toast("ช่องเก็บไข่เต็ม (6 ใบ)", "🥚"); S.eggs.push({ uid: "egg" + Date.now().toString(36), id: v("ddEgg") }); done("ได้ " + egg(v("ddEgg")).name, "🥚"); },
    eggrand: () => { const ev = []; G.giveEgg(S, EGGS.length, ev); ev.forEach(showEvent); done("ได้ไข่สุ่ม", "🥚"); },
    hatch: () => { const n = egg(inc.id).need; inc.slips = n.slips; inc.days = [...Array(n.days)].map((_, i) => G.dayKey(Date.now() - i * 864e5)); inc.started = Date.now() - n.hours * 36e5; done("ไข่พร้อมฟักแล้ว", "✨"); },
    form: () => { const f = v("ddForm"); p.g.art = v("ddArt"); p.stage = +f[0]; p.path = f.slice(1); done("เปลี่ยนร่างแล้ว", "🔄"); },
    full: () => { for (const x of S.pets) { x.hunger = 100; x.happy = 100; } done("ทุกตัวอิ่มและมีความสุข", "🍰"); },
    hungry: () => { for (const x of S.pets) { x.hunger = 5; x.happy = 10; } done("ทุกตัวหิวและเศร้า", "😢"); },
    xp: () => { p.xp = Math.max(p.xp, p.stage === 1 ? G.RULES.xp.stage2 : G.RULES.xp.stage3); done(p.stage >= 3 ? "ร่างสุดท้ายแล้ว" : "พร้อมวิวัฒนาการ", "⭐"); },
    good: () => { p.good += 100; done("พลังดี +100", "💙"); }, evil: () => { p.evil += 100; done("พลังร้าย +100", "❤️‍🔥"); },
    lim: () => giveLim(false), limwear: () => giveLim(true),
  };
  $$("[data-ddskip]", d).forEach((b) => b.onclick = () => { clock.skip(+b.dataset.ddskip); G.tick(S); G.settleDays(S, spentByDay()); done(`เร่งเวลา ${b.textContent}`, "⏩"); });
  $$("[data-dd]", d).forEach((b) => b.onclick = () => act[b.dataset.dd]());
  // remember which sections are open
  const keep = JSON.parse(localStorage.getItem(DOCK_KEY + ".sec") || "{}");
  d.querySelectorAll("details").forEach((x, i) => { if (i in keep) x.open = keep[i]; x.ontoggle = () => { keep[i] = x.open; localStorage.setItem(DOCK_KEY + ".sec", JSON.stringify(keep)); }; });
}

// ------------------------------------------------------------------ bits of UI
function needRow(label, value, frac) {
  return `<div><div class="lbl"><span>${label}</span><span>${value}</span></div><div class="meter"><i style="width:${Math.round(frac * 100)}%"></i></div></div>`;
}
function fmtLeft(ms) { const h = Math.floor(ms / 36e5), m = Math.ceil((ms % 36e5) / 6e4); return h >= 24 ? `${Math.floor(h / 24)} วัน ${h % 24} ชม.` : h ? `${h} ชม. ${m} น.` : `${m} นาที`; }
function budgetBar(out, budget) {
  const f = out / budget, c = f > 1 ? "var(--out)" : f > 0.8 ? "#ffb020" : "var(--in)";
  return `<div class="stat-mini" style="margin-top:12px"><div class="row between"><span>งบเดือนนี้ ${baht(budget)}</span><span style="color:${c}">${f > 1 ? `เกิน ${baht(out - budget)}` : `เหลือ ${baht(budget - out)}`}</span></div>
    <div class="meter"><i style="width:${Math.min(100, f * 100)}%;background:${c}"></i></div></div>`;
}
const shiftMonth = (mk, n) => { const d = new Date(+mk.slice(0, 4), +mk.slice(5) - 1 + n, 1); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`; };
function musicIcon() { const sw = document.querySelector('[data-snd="bgm"]'); if (sw) { sw.classList.toggle("on", sound.bgm); sw.setAttribute("aria-checked", sound.bgm); }
  const b = $("#musicBtn"); if (b) { b.textContent = sound.bgm ? "🔊" : "🔇"; b.setAttribute("aria-label", sound.bgm ? "ปิดเพลง" : "เปิดเพลง"); } }
let listMode = localStorage.getItem("slipmon.listMode") || "cal", daySel = null;
const WD = ["อา", "จ", "อ", "พ", "พฤ", "ศ", "ส"];
const short = (n) => n >= 10000 ? (n / 1000).toFixed(n >= 100000 ? 0 : 1).replace(/\.0$/, "") + "k" : baht(n, 0);
// Month calendar: each day shows income (green) and spending (red); the cell tint shows how heavy the spending was
// against the daily budget (or the month's busiest day when there is no budget). Tap a day to see its entries.
function calendarView(mk, byDay) {
  const [y, m] = mk.split("-").map(Number), first = new Date(y, m - 1, 1).getDay(), days = new Date(y, m, 0).getDate();
  const today = G.dayKey(Date.now()), daily = S.settings.budget ? S.settings.budget / new Date(y, m, 0).getDate() : 0;
  const tot = {}; for (const [d, ts] of Object.entries(byDay)) tot[d] = ts.reduce((a, t) => (a[t.type] += t.amount, a), { in: 0, out: 0 });
  const peak = Math.max(1, ...Object.values(tot).map((x) => x.out));
  let cells = "";
  for (let i = 0; i < first; i++) cells += `<span class="cal-cell blank"></span>`;
  for (let d = 1; d <= days; d++) {
    const key = `${mk}-${String(d).padStart(2, "0")}`, t = tot[key], future = key > today;
    const heat = t?.out ? Math.min(1, t.out / (daily || peak)) : 0, over = daily && t?.out > daily;
    cells += `<button class="cal-cell ${key === today ? "today" : ""} ${key === daySel ? "sel" : ""} ${future ? "future" : ""} ${over ? "over" : ""}" data-day="${key}" style="--heat:${heat.toFixed(2)}">
      <span class="cal-d">${d}</span>${t?.in ? `<span class="cal-in">+${short(t.in)}</span>` : ""}${t?.out ? `<span class="cal-out">-${short(t.out)}</span>` : ""}</button>`;
  }
  const sel = daySel && daySel.startsWith(mk) ? daySel : null, ts = sel ? byDay[sel] || [] : [];
  const dayIn = ts.filter((t) => t.type === "in").reduce((a, t) => a + t.amount, 0), dayOut = ts.filter((t) => t.type === "out").reduce((a, t) => a + t.amount, 0);
  const logged = Object.keys(byDay).length, overDays = daily ? Object.values(tot).filter((x) => x.out > daily).length : 0;
  return `<div class="card cal-card"><div class="cal-grid">${WD.map((w, i) => `<span class="cal-wd ${i === 0 ? "sun" : ""}">${w}</span>`).join("")}${cells}</div>
    <div class="cal-legend tiny muted"><span><i class="lg-in"></i>รายรับ</span><span><i class="lg-out"></i>รายจ่าย</span>${daily ? `<span><i class="lg-over"></i>เกินงบวันละ ${baht(Math.round(daily))}</span>` : `<span>สีเข้ม = ใช้เยอะ</span>`}</div>
    <p class="tiny muted" style="margin:6px 2px 0">จดแล้ว ${logged} วัน${daily ? ` · เกินงบ ${overDays} วัน` : ""}</p></div>
    ${sel ? `<div class="card"><div class="day-h" style="margin-top:0"><span>${thDate(sel)}</span><span><b class="in-c">+${baht(dayIn, 0)}</b> · <b class="out-c">-${baht(dayOut, 0)}</b></span></div>
      ${ts.length ? ts.map(txRow).join("") : `<div class="empty" style="padding:14px 0"><span class="big">🗓️</span>วันนี้ยังไม่มีรายการ</div>`}
      ${sel <= today ? `<button class="btn block" style="margin-top:8px" data-addday="${sel}">＋ จดรายการของวันนี้</button>` : ""}</div>`
    : `<p class="tiny muted" style="text-align:center">แตะวันที่เพื่อดูรายการ</p>`}`;
}

function txRow(t) {
  const c = category(t.cat);
  return `<button class="tx" style="width:100%;text-align:left" data-tx="${t.id}"><span class="cat" style="background:${c.color}33">${c.icon}</span>
    <span class="t"><b>${esc(t.party || c.name)}</b><span class="tiny muted">${c.name}${t.time ? ` · ${t.time}` : ""}${t.source === "scan" ? " · 🧾" : ""}</span></span>
    <span class="amt ${t.type === "in" ? "in-c" : "out-c"}">${t.type === "in" ? "+" : "-"}${baht(t.amount, 0)}</span></button>`;
}
const DECOR_POS = { fence: [4, 62], flower: [16, 80], sunflower: [86, 60], sign: [74, 56], mat: [40, 86], lamp: [92, 78], swing: [62, 50], pond: [10, 88], tree: [2, 40], house: [78, 38] };
function decorHTML(id) { const it = G.item(id), [x, y] = DECOR_POS[id] || [50, 70]; return `<span class="decor" style="left:${x}%;top:${y}%;animation-delay:-${(x % 7) / 2}s">${it.icon}</span>`; }
const FX_GLYPH = { sakura: "", snow: "", leaves: "🍂🍁🍃", fireflies: "", bubbles: "", stars: "" };
function fxParticles(id, n) {
  let h = "";
  for (let i = 0; i < n; i++) {
    const left = (i * 37 + 11) % 100, delay = -((i * 1.7) % 9), dur = 6 + (i * 13) % 7, size = 0.6 + ((i * 7) % 6) / 10;
    const g = id === "leaves" ? [...FX_GLYPH.leaves][i % 3] : "";
    h += `<i style="left:${left}%;animation-delay:${delay}s;animation-duration:${dur}s;--z:${size}">${g}</i>`;
  }
  return h;
}
function fxPreview(id) { return id === "none" ? "🚫" : `<span class="fx-layer fx-${id}">${fxParticles(id, 8)}</span>`; }
function clouds() { return [[10, 0], [55, -14], [30, -27]].map(([t, d]) => `<span class="cloud-d" style="top:${t + 6}%;animation-delay:${d}s"></span>`).join(""); }
function stars() { return [...Array(18)].map((_, i) => `<span class="star-d" style="left:${(i * 53) % 100}%;top:${(i * 29) % 46}%;animation-delay:-${i % 5}s"></span>`).join(""); }
function donut(cats, tot) {
  let a = 0; const R = 52, C = 2 * Math.PI * R;
  return `<svg width="140" height="140" viewBox="0 0 140 140" style="flex:none"><g transform="rotate(-90 70 70)">${cats.map(([c, v]) => {
    const len = v / tot * C, s = `<circle cx="70" cy="70" r="${R}" fill="none" stroke="${category(c).color}" stroke-width="22" stroke-dasharray="${Math.max(0, len - 2)} ${C}" stroke-dashoffset="${-a}"/>`; a += len; return s; }).join("")}</g>
    <text x="70" y="66" text-anchor="middle" font-size="11" fill="currentColor" opacity=".6">รวม</text><text x="70" y="84" text-anchor="middle" font-size="16" font-weight="700" fill="currentColor" font-family="Mali">${baht(tot)}</text></svg>`;
}

// ------------------------------------------------------------------ toasts / effects
function toast(text, icon = "✨") {
  const t = document.createElement("div"); t.className = "toast"; t.innerHTML = `<span style="font-size:20px">${icon}</span><span>${esc(text)}</span>`;
  $("#toasts").appendChild(t);
  setTimeout(() => { t.classList.add("out"); setTimeout(() => t.remove(), 300); }, 2800);
}
function coinFly(from, n = 5) {
  sfx("coin");
  const a = from.getBoundingClientRect(), b = $(".coin-pill").getBoundingClientRect();
  for (let i = 0; i < n; i++) {
    const c = document.createElement("span"); c.className = "coin coin-fly";
    c.style.left = `${a.left + a.width / 2 + (Math.random() - .5) * 40}px`; c.style.top = `${a.top + a.height / 2}px`;
    c.style.setProperty("--tx", `${b.left - a.left - a.width / 2}px`); c.style.setProperty("--ty", `${b.top - a.top - a.height / 2}px`);
    c.style.animationDelay = `${i * 70}ms`; document.body.appendChild(c); setTimeout(() => c.remove(), 1200 + i * 70);
  }
}
function showEvent(e) {
  const icon = { dup: "🔁", old: "📆", cap: "🌙", streak: "🔥", egg: "🥚", "eggs-full": "🧺", "hatch-ready": "🐣", "evolve-ready": "✨" }[e.kind] || "✨";
  toast(e.text, icon);
}

// ------------------------------------------------------------------ sheets
function openSheet(html, bind) {
  const sh = $("#sheet");
  sh.innerHTML = `<div class="sheet-card" role="dialog"><div class="grab"></div>${html}</div>`;
  sh.hidden = false;
  sh.onclick = (e) => { if (e.target === sh) closeSheet(); };
  bind?.(sh);
  return new Promise((res) => { sh._res = res; });
}
function closeSheet(v) { const sh = $("#sheet"); sh.dispatchEvent(new Event("sheetclose")); sh.hidden = true; sh.innerHTML = ""; sh._res?.(v); sh._res = null; }

function catGrid(type, sel) {
  return `<div class="cat-grid">${CATEGORIES[type].map((c) => `<button type="button" data-cat="${c.id}" class="${c.id === sel ? "on" : ""}"><span>${c.icon}</span>${c.name.split(" ")[0]}</button>`).join("")}</div>`;
}

/** Review a scanned slip or a manual entry, then save. Resolves when the user saves/skips. */
function reviewSheet(d, info = {}) {
  let type = d.type || "out";
  let cat = d.cat || categorize({ type, counterparty: d.party, memo: d.memo }, S.learned);
  const auto = cat;
  const warns = [];
  if (info.dup) warns.push("สลิปนี้เคยสแกนแล้ว จะบันทึกได้แต่ไม่ได้รางวัลซ้ำ");
  if (info.notSlip) warns.push("อ่านยอดเงินไม่ออก ลองกรอกเองได้เลย");
  if (info.self) warns.push("ดูเหมือนโอนเข้าบัญชีตัวเอง ไม่ใช่รายจ่ายจริง แนะนำให้ข้าม (ถ้าไม่ใช่ กดบันทึกได้)");
  const draw = () => `
    ${d.thumb ? `<img class="slip-thumb" src="${d.thumb}" alt="สลิป">` : ""}
    <h2 style="text-align:center">${d.source === "scan" ? "ตรวจสลิปก่อนบันทึก" : "จดรายการเอง"}${info.of ? ` <span class="tiny muted">(${info.idx}/${info.of})</span>` : ""}</h2>
    ${warns.map((w) => `<div class="warn">⚠️ ${w}</div>`).join("")}
    <div class="seg"><button type="button" class="${type === "out" ? "on out" : ""}" data-type="out">รายจ่าย</button><button type="button" class="${type === "in" ? "on in" : ""}" data-type="in">รายรับ</button></div>
    <div class="field"><input class="amount-in" id="fAmount" type="number" inputmode="decimal" step="0.01" min="0" placeholder="0.00" value="${d.amount ?? ""}"></div>
    ${catGrid(type, cat)}
    <div class="grid2"><div class="field"><label>วันที่</label><input id="fDate" type="date" value="${d.date || G.dayKey(Date.now())}"></div>
      <div class="field"><label>เวลา</label><input id="fTime" type="time" value="${d.time || ""}"></div></div>
    <div class="field"><label>${type === "in" ? "จาก" : "จ่ายให้ / ร้าน"}</label><input id="fParty" value="${esc(d.party || "")}" placeholder="${type === "in" ? "เช่น แม่, บริษัท" : "เช่น 7-Eleven"}"></div>
    <div class="field"><label>โน้ต</label><input id="fMemo" value="${esc(d.memo || "")}" placeholder="ไม่บังคับ"></div>
    <div class="reward-line">${rewardPreview(d, info)}</div>
    <div class="grid2"><button class="btn" data-skip>${info.of ? "ข้าม" : "ยกเลิก"}</button><button class="btn primary" data-save>💾 บันทึก</button></div>`;
  return openSheet(draw(), function bind(sh) {
    const card = $(".sheet-card", sh);
    const keep = () => { d.amount = $("#fAmount", sh).value; d.date = $("#fDate", sh).value; d.time = $("#fTime", sh).value; d.party = $("#fParty", sh).value; d.memo = $("#fMemo", sh).value; };
    const rebind = () => {
      $$("[data-type]", sh).forEach((b) => b.onclick = () => { keep(); type = b.dataset.type; cat = categorize({ type, counterparty: d.party, memo: d.memo }, S.learned); card.innerHTML = `<div class="grab"></div>${draw()}`; rebind(); });
      $$("[data-cat]", sh).forEach((b) => b.onclick = () => { cat = b.dataset.cat; $$("[data-cat]", sh).forEach((x) => x.classList.toggle("on", x === b)); });
      $("[data-skip]", sh).onclick = () => closeSheet(null);
      $("[data-save]", sh).onclick = async () => {
        keep();
        const amount = Math.round(parseFloat(d.amount) * 100) / 100;
        if (!(amount > 0)) return toast("ใส่จำนวนเงินก่อนนะ", "🙈");
        if (cat !== auto && d.party) S.learned[keyOf(d.party)] = cat;       // learn the user's correction
        const btn = $("[data-save]", sh);
        await commit({ ...d, type, cat, amount }, btn);
        closeSheet(true);
      };
    };
    rebind();
    setTimeout(() => { if (!d.amount) $("#fAmount", sh)?.focus(); }, 300);
  });
}
function rewardPreview(d, info) {
  const t = S.daily[G.dayKey(Date.now())] || { scans: 0, manual: 0 };
  if (info.dup) return `<span>ไม่ได้รางวัล (สลิปซ้ำ)</span>`;
  const scan = d.source === "scan", left = scan ? G.RULES.cap.scans - t.scans : G.RULES.cap.manual - t.manual;
  if (left <= 0) return `<span>🌙 วันนี้รับรางวัลครบแล้ว (ยังบันทึกได้)</span>`;
  return `<span><span class="coin" style="width:14px;height:14px;vertical-align:-2px"></span> +${scan ? G.RULES.coins.scan : G.RULES.coins.manual}</span>
    ${G.partner(S) ? "<span>⭐ EXP +10</span>" : ""}${S.incubator ? "<span>🥚 ดูแลไข่</span>" : ""}<span class="muted">เหลือ ${left} ครั้งวันนี้</span>`;
}

async function commit(d, fromEl) {
  const tx = { id: G.uid("tx"), type: d.type, amount: d.amount, date: d.date, time: d.time || null, cat: d.cat, party: (d.party || "").trim() || null,
    memo: (d.memo || "").trim() || null, source: d.source, key: d.key || null, bank: d.bank || null, thumb: d.thumb || null, created: Date.now() };
  const { effects, events } = G.addTx(S, tx);
  await DB.putTx(tx); TX = await DB.allTx(); save();
  if (effects.coins) { coinFly(fromEl || $("#view"), Math.min(8, Math.ceil(effects.coins / 3))); toast(`บันทึกแล้ว +${effects.coins} เหรียญ${effects.good ? ` · 💙+${effects.good}` : ""}${effects.evil ? ` · ❤️‍🔥+${effects.evil}` : ""}`, tx.type === "in" ? "💙" : "🧾"); }
  else toast("บันทึกแล้ว", "📝");
  events.forEach(showEvent);
  return tx;
}

function editSheet(t) {
  if (!t) return;
  const c = category(t.cat);
  openSheet(`${t.thumb ? `<img class="slip-thumb" src="${t.thumb}" alt="สลิป">` : ""}
    <div style="text-align:center"><span style="font-size:36px">${c.icon}</span><h2 style="margin:4px 0">${esc(t.party || c.name)}</h2>
    <b class="fun ${t.type === "in" ? "in-c" : "out-c"}" style="font-size:30px">${t.type === "in" ? "+" : "-"}${baht(t.amount, 2)}</b>
    <p class="small muted">${thDate(t.date)}${t.time ? ` ${t.time}` : ""} · ${c.name}${t.source === "scan" ? " · สแกนจากสลิป" : " · จดเอง"}${t.memo ? `<br>📝 ${esc(t.memo)}` : ""}</p></div>
    <p class="tiny muted">🏷️ ${tip("เปลี่ยนหมวด (แอปจะจำไว้ใช้ครั้งหน้า)")}</p>${catGrid(t.type, t.cat)}
    <div class="grid2"><button class="btn" data-del style="color:var(--out)">🗑️ ลบ</button><button class="btn primary" data-close>เสร็จ</button></div>
    ${t.fx?.coins ? `<p class="tiny muted" style="text-align:center">ลบแล้วจะคืนรางวัลที่ได้จากรายการนี้ (${t.fx.coins} เหรียญ)</p>` : ""}`, (sh) => {
    $$("[data-cat]", sh).forEach((b) => b.onclick = async () => {
      t.cat = b.dataset.cat; if (t.party) S.learned[keyOf(t.party)] = t.cat;
      await DB.putTx(t); save(); $$("[data-cat]", sh).forEach((x) => x.classList.toggle("on", x === b));
    });
    $("[data-close]", sh).onclick = () => { closeSheet(); rerender(); };
    $("[data-del]", sh).onclick = async () => {
      G.deleteTx(S, t); await DB.delTx(t.id); TX = await DB.allTx(); save(); closeSheet(); toast("ลบรายการแล้ว", "🗑️"); rerender();
    };
  });
}

function feedSheet(p) {
  if (!p) return;
  const have = G.SHOP.food.filter((f) => S.inventory[f.id] > 0);
  openSheet(`<h2 style="text-align:center">ให้อาหาร ${esc(p.name)}</h2>
    <div style="display:flex;justify-content:center">${monHTML(p, { size: 120 })}</div>
    ${have.length ? `<div class="grid3">${have.map((f) => `<button class="shop-item" data-food="${f.id}"><span class="ic">${f.icon}</span><span class="small">${f.name}</span><span class="tiny muted">มี ${S.inventory[f.id]}</span></button>`).join("")}</div>`
      : `<div class="empty"><span class="big">🍽️</span>ไม่มีอาหารในกระเป๋า<br><button class="btn primary" style="margin-top:10px" data-shop>ไปร้านค้า</button></div>`}`, (sh) => {
    $("[data-shop]", sh)?.addEventListener("click", () => { closeSheet(); SCREENS._shopTab = "food"; go("shop"); });
    $$("[data-food]", sh).forEach((b) => b.onclick = () => {
      const onFarm = roomPets().map((q) => [q, $(`#farm .mon.live[data-uid="${q.uid}"]`)]).filter(([, e]) => e?._pet);
      if (onFarm.length && S.inventory[b.dataset.food] > 0) { closeSheet(); throwFood(onFarm, b.dataset.food); return; }
      if (G.feed(S, p.uid, b.dataset.food)) {
        save(); const body = $(".mon .mon-body", sh); body.classList.remove("a-happy"); void body.offsetWidth; body.classList.add("a-happy");
        toast(`${p.name} อร่อยมาก!`, G.item(b.dataset.food).icon);
        setTimeout(() => { closeSheet(); rerender(); }, 700);
      }
    });
  });
}

// Feeding scene on the farm: the food flies in an arc, lands, the monster walks over and eats it bite by bite.
// Feeding scene: the food bounces into the room. With two monsters they race for it: the hungrier and faster one
// usually wins and eats it; the other one sulks.
function throwFood(onFarm, foodId) {
  const farm = $("#farm"), food = G.item(foodId);
  if (!farm) return;
  const weight = ([q]) => raceStats(q).spd * (1 + (100 - q.hunger) / 100) * (0.7 + Math.random() * 0.6);
  const ranked = onFarm.slice().sort((a, b) => weight(b) - weight(a));
  const [winQ, winEl] = ranked[0];
  if (!G.feed(S, winQ.uid, foodId)) return;
  save();
  onFarm.forEach(([, e]) => e._pet.hold(true));
  const fw = farm.clientWidth, fr = farm.getBoundingClientRect();
  const centre = (e) => { const r = e.getBoundingClientRect(); return r.left + r.width / 2 - fr.left; };
  const wx = centre(winEl), side = wx > fw / 2 ? -1 : 1;
  const landX = Math.max(40, Math.min(fw - 40, onFarm.length > 1 ? wx + side * (20 + Math.random() * 30) : wx + side * (60 + Math.random() * 40)));
  const el = document.createElement("div");
  el.className = "food-drop"; el.textContent = food.icon;
  farm.appendChild(el);
  const startX = fw / 2, startY = farm.clientHeight + 30, groundY = farm.clientHeight - 46;
  const t0 = performance.now(), dur = 900, peak = 150;
  sfx("boop");
  // arc in, then two small bounces on the grass
  const fly = (t) => {
    const k = Math.min(1, (t - t0) / dur);
    const x = startX + (landX - startX) * k;
    const bounce = k < 0.7 ? 0 : k < 0.88 ? 26 * Math.sin(((k - 0.7) / 0.18) * Math.PI) : 9 * Math.sin(((k - 0.88) / 0.12) * Math.PI);
    const y = k < 0.7 ? startY + (groundY - startY) * (k / 0.7) - peak * 4 * (k / 0.7) * (1 - k / 0.7) : groundY - bounce;
    el.style.transform = `translate(${x - 22}px, ${y - 22}px) rotate(${Math.min(k, 0.7) * 700 * side}deg)`;
    if (k >= 0.7 && !el._b1) { el._b1 = 1; sfx("pop"); }
    if (k < 1) return requestAnimationFrame(fly);
    el.classList.add("landed");
    el.style.transform = `translate(${landX - 22}px, ${groundY - 22}px)`;
    if (!farm.isConnected) return;
    // everyone runs for it; the winner starts a moment earlier
    onFarm.forEach(([q, e], n) => {
      const pet = e._pet, mine = q === winQ, cx = centre(e), dir = landX > cx ? 1 : -1;
      pet.say(mine ? pick(["ของกิน!", "หอมจัง~", "ว้าว!", "ของหนู!"]) : pick(["เดี๋ยวก่อน!", "ของเค้า!", "รอด้วย~"]));
      const target = mine ? pet.x + (landX - dir * 42 - cx) : pet.x + (landX - dir * 90 - cx);
      setTimeout(() => pet.walkTo(target, () => {
        pet.face(dir);
        if (!mine) { setTimeout(() => { pet.emote("💢"); pet.say(pick(["ไม่ทันอ่ะ…", "ฮึ่ย! ช้าไปนิดเดียว", "แบ่งหน่อยสิ~"])); sfx("boop"); }, 500); return; }
        pet.eat(3, (i) => {
          el.style.setProperty("--bite", 1 - (i + 1) * 0.3);
          el.classList.remove("bite"); void el.offsetWidth; el.classList.add("bite");
          crumbs(farm, landX, groundY, food.icon);
        });
        setTimeout(() => {
          el.classList.add("gone"); setTimeout(() => el.remove(), 300);
          pet.happy(); sfx("happy");
          toast(`${winQ.name} อร่อยมาก!`, food.icon);
          setTimeout(() => { onFarm.forEach(([, x]) => x._pet?.hold(false)); if (farm.isConnected) rerender(); }, 1400);
        }, 180 + 3 * 430 + 100);
      }), mine ? 300 : 620 + n * 60);
    });
  };
  requestAnimationFrame(fly);
}
function crumbs(farm, x, y, icon) {
  for (let i = 0; i < 5; i++) {
    const c = document.createElement("i");
    c.className = "crumb"; c.textContent = i % 2 ? "✦" : "•";
    c.style.left = x + "px"; c.style.top = y + "px";
    c.style.setProperty("--dx", (Math.random() * 2 - 1) * 40 + "px");
    c.style.setProperty("--dy", -(18 + Math.random() * 30) + "px");
    farm.appendChild(c); setTimeout(() => c.remove(), 700);
  }
}

// Wardrobe: live preview on top, tap an item to put it on / take it off (no sheet reload).
// put the new outfit on the monsters already on screen (farm, lists) without redrawing the page
function liveDress(p) {
  // swap only what it wears: the picture and its live canvas stay, so the monster never vanishes
  const t = document.createElement("div"); t.innerHTML = monBodyHTML(p);
  t.querySelector("img")?.remove();
  document.querySelectorAll(`.mon[data-uid="${p.uid}"] .mon-body`).forEach((b) => {
    if (b.closest(".wd-stage")) return;
    b.querySelectorAll(".prop, .acc, .aura").forEach((e) => e.remove());
    b.insertAdjacentHTML("beforeend", t.innerHTML);
  });
}
function dressSheet(p) {
  if (!p) return;
  let tab = SCREENS._dressTab || ((S.items || []).length ? "lim" : "head");
  const TABS = [["lim", "💎"], ["head", "🎩"], ["face", "👓"], ["neck", "🧣"]];
  const tiles = () => {
    if (tab === "lim") {
      const list = (S.items || []).slice().sort((a, b) => a.float - b.float);
      return list.length ? list.map((it) => `<button class="wd-tile ${p.wear?.head === "lim_" + it.uid ? "on" : ""}" data-limwear="${it.uid}">
        <svg viewBox="0 -14 100 82" width="54" height="44" overflow="visible">${limSVG(it, "w" + it.uid)}</svg><span class="tiny">${wearOf(it.float).id}${fxOf(it) ? " ✨" : ""}</span></button>`).join("")
        : `<button class="wd-tile empty" data-toshop="limited">💎<span class="tiny">＋</span></button>`;
    }
    const mine = (S.props || []).filter((id) => prop(id)?.slot === tab);
    return (mine.map((id) => { const it = prop(id); return `<button class="wd-tile ${p.wear?.[tab] === id ? "on" : ""}" data-wear="${id}"><span class="wd-ic">${it.icon}</span><span class="tiny">${esc(it.name.split(" ")[0])}</span></button>`; }).join(""))
      + `<button class="wd-tile empty" data-toshop="props">🛍️<span class="tiny">＋</span></button>`;
  };
  openSheet(`<div class="wd-stage"><div class="wd-prev"></div></div>
    <div class="chips wd-tabs">${TABS.map(([id, ic]) => `<button class="chip ${tab === id ? "on" : ""}" data-wtab="${id}">${ic}</button>`).join("")}<button class="chip" data-wtab="off" aria-label="ถอดทั้งหมด">🚫</button></div>
    <div class="wd-grid"></div>`, (sh) => {
    let stop = () => {};
    const draw = (bounce) => {
      stop(); $(".wd-prev", sh).innerHTML = monHTML(p, { size: 170, live: true });
      const el = $(".wd-prev .mon", sh); stop = animate(el, $(".wd-stage", sh), { mood: G.mood(S, p) });
      if (bounce) { el._pet?.hold(true); setTimeout(() => el._pet?.happy("✨"), 60); setTimeout(() => el._pet?.hold(false), 1200); }
      $(".wd-grid", sh).innerHTML = tiles();
      $$("[data-wtab]", sh).forEach((b) => b.classList.toggle("on", b.dataset.wtab === tab));
      $$("[data-wear]", sh).forEach((b) => b.onclick = () => { G.wear(S, p.uid, b.dataset.wear); sfx("pop"); save(); liveDress(p); draw(true); });
      $$("[data-limwear]", sh).forEach((b) => b.onclick = () => { G.wearLimited(S, p.uid, b.dataset.limwear); sfx("pop"); save(); liveDress(p); draw(true); });
      $$("[data-toshop]", sh).forEach((b) => b.onclick = () => { stop(); closeSheet(); SCREENS._shopTab = b.dataset.toshop; go("shop"); });
    };
    $$("[data-wtab]", sh).forEach((b) => b.onclick = () => {
      if (b.dataset.wtab === "off") { p.wear = {}; delete p.limHead; sfx("boop"); save(); liveDress(p); return draw(true); }
      tab = SCREENS._dressTab = b.dataset.wtab; draw(false);
    });
    draw(false);
    sh.addEventListener("sheetclose", () => stop(), { once: true });
  });
}

function petSheet(uid) {
  const p = S.pets.find((x) => x.uid === uid); if (!p) return;
  const a = G.alignment(p);
  openSheet(`<div style="display:flex;justify-content:center;margin-top:20px">${monHTML(p, { size: 190, live: true })}</div>
    <div style="text-align:center"><h2 style="margin:4px 0 0">${esc(p.name)} <button class="chip" data-rename>✏️</button></h2>
    <span class="small muted">${ART_NAMES[p.g.art]} · ${formTitle(p)} · Lv.${p.stage}</span><br>
    <span class="rar-dot" style="background:${rarity(p.g.rarity).color}">${rarity(p.g.rarity).name}</span></div>
    <div class="align-bar" style="margin:16px 8px"><i style="left:${(a * 100).toFixed(1)}%"></i></div>
    <div class="grid3" style="margin-bottom:12px"><div class="stat-mini">💙 พลังดี<b class="fun">${p.good}</b></div><div class="stat-mini">❤️‍🔥 พลังร้าย<b class="fun">${p.evil}</b></div><div class="stat-mini">⭐ EXP<b class="fun">${p.xp}</b></div></div>
    ${traitChips(p)}
    ${statBars(raceStats(p))}
    <p class="tiny muted">เกิดเมื่อ ${thDate(G.dayKey(p.born))} จาก${egg(p.g.egg).name}</p>
    <button class="btn block" style="margin:4px 0 12px" data-dress>👒 แต่งตัว</button>
    <div class="grid2">${p.uid === S.partner ? `<button class="btn" disabled>💞 คู่หูอยู่แล้ว</button>` : `<button class="btn" data-partner>💞 ตั้งเป็นคู่หู</button>`}
    ${G.canEvolve(p) ? `<button class="btn primary" data-evo>✨ วิวัฒนาการ</button>` : `<button class="btn" data-close>ปิด</button>`}</div>
    <button class="btn block" style="margin-top:8px" data-card>📸 แชร์การ์ดน้อง</button>`, (sh) => {
    const el = $(".mon.live", sh); const stop = animate(el, $(".sheet-card", sh), { mood: G.mood(S, p) });
    const done = () => { stop(); closeSheet(); };
    $("[data-close]", sh)?.addEventListener("click", done);
    $("[data-partner]", sh)?.addEventListener("click", () => { S.partner = p.uid; save(); toast(`${p.name} เป็นคู่หูแล้ว!`, "💞"); done(); rerender(); });
    $("[data-evo]", sh)?.addEventListener("click", () => { done(); evolveCine(p); });
    $("[data-card]", sh)?.addEventListener("click", async () => {
      toast("กำลังทำการ์ด…", "📸");
      const c = await makeCard(p, { stats: [`🔥 จดต่อเนื่อง ${S.streak || 0} วัน`, `🐾 มอน ${S.pets.length} ตัว · 🎩 หมวก ${(S.items || []).length} ใบ`, `🏅 ออมแล้ว ${V.saveDays(S)} วัน`] });
      await shareCanvas(c, `slipmon-${p.name}.png`); });
    $("[data-dress]", sh)?.addEventListener("click", () => { done(); dressSheet(p); });
    $("[data-rename]", sh).onclick = () => { const n = prompt("ตั้งชื่อใหม่", p.name); if (n && n.trim()) { p.name = n.trim().slice(0, 16); save(); done(); petSheet(uid); } };
  });
}

// ------------------------------------------------------------------ scanning
function scanScreen() {
  openSheet(`<h2 style="text-align:center">🧾 สแกนสลิป</h2>
    <button class="drop" style="width:100%" data-pick><span class="big">📸</span><b>เลือกรูปสลิป</b><br><span class="small muted">เลือกได้หลายรูปพร้อมกัน · อ่านในเครื่อง ไม่ส่งรูปออกไปไหน</span></button>
    <div id="queue" style="margin-top:12px"></div>
    <button class="btn block" style="margin-top:6px" data-manual>✏️ ไม่มีสลิป จดเอง</button>
    <p class="tiny muted" style="text-align:center;margin-bottom:0">ครั้งแรกจะโหลดตัวอ่านภาษาไทย (~10 MB) หลังจากนั้นใช้ออฟไลน์ได้</p>`, (sh) => {
    $("[data-pick]", sh).onclick = () => $("#filePick").click();
    $("[data-manual]", sh).onclick = () => { closeSheet(); ACTIONS.manual(); };
  });
  // allow pasting / dropping images
  const sh = $("#sheet");
  sh.ondragover = (e) => e.preventDefault();
  sh.ondrop = (e) => { e.preventDefault(); scanFiles([...e.dataTransfer.files].filter((f) => f.type.startsWith("image/"))); };
}

async function scanFiles(files) {
  if (!files.length) return;
  if ($("#sheet").hidden) scanScreen();
  const q = $("#queue");
  const items = files.map((f, i) => {
    const el = document.createElement("div"); el.className = "queue-item";
    el.innerHTML = `<img src="${URL.createObjectURL(f)}" alt=""><div style="flex:1"><b class="small">สลิป ${i + 1}</b><div class="tiny muted" data-st>รอคิว…</div><div class="meter" style="margin-top:6px"><i style="width:0"></i></div></div><div class="spinner"></div>`;
    q?.appendChild(el); return { f, el };
  });
  const results = [];
  for (const it of items) {
    const st = $("[data-st]", it.el), bar = $(".meter i", it.el);
    try {
      st.textContent = "กำลังอ่าน…";
      const canvas = await toCanvas(it.f);
      const qr = await readQr(canvas);
      const text = await ocrImage(canvas, (p) => { bar.style.width = `${Math.round(p * 100)}%`; });
      const r = parseSlip(text, { myNames: S.settings.myNames });
      const key = qr ? `qr:${qr}` : r.ref ? `ref:${r.ref}` : null;
      results.push({ d: { type: r.type, amount: r.amount ?? "", date: r.date, time: r.time, party: r.counterparty, memo: r.memo, bank: r.bank, key, thumb: thumb(canvas), source: "scan" },
        info: { dup: !!(key && S.seen.includes(key)), notSlip: !r.ok, self: r.self } });
      st.textContent = r.self ? `โอนเข้าบัญชีตัวเอง ${baht(r.amount, 2)} บาท` : r.ok ? `${r.type === "in" ? "รายรับ" : "รายจ่าย"} ${baht(r.amount, 2)} บาท` : "อ่านยอดไม่ออก";
    } catch (err) {
      st.textContent = err.message || "อ่านไม่ได้";
      results.push({ d: { type: "out", amount: "", date: G.dayKey(Date.now()), source: "scan", thumb: null }, info: { notSlip: true } });
    }
    bar.style.width = "100%"; $(".spinner", it.el)?.remove();
  }
  for (let i = 0; i < results.length; i++) await reviewSheet(results[i].d, { ...results[i].info, idx: i + 1, of: results.length > 1 ? results.length : 0 });
  go(VIEW === "scan" ? "home" : VIEW);
}

// ------------------------------------------------------------------ cut-scenes
function cine(html) {
  const c = document.createElement("div"); c.className = "cine"; c.innerHTML = `<div class="rays"></div><div class="flash"></div><div class="center">${html}</div>`;
  document.body.appendChild(c); return c;
}
function confetti(c, colors) {
  for (let i = 0; i < 60; i++) {
    const k = document.createElement("span"); k.className = "confetti";
    k.style.left = `${Math.random() * 100}%`; k.style.background = colors[i % colors.length];
    k.style.animationDuration = `${1.8 + Math.random() * 2}s`; k.style.animationDelay = `${Math.random() * .6}s`;
    c.appendChild(k);
  }
}

function hatchCine() {
  const inc = S.incubator; if (!inc || !G.canHatch(S)) return;
  const c = cine(`<div class="egg-big" id="cEgg">${renderEgg(inc.id, { progress: 0.6, size: 190, uid: "cine" })}</div><h1>ไข่กำลังจะฟัก!</h1><div class="tap-hint">แตะไข่ 3 ครั้ง</div>`);
  let taps = 0;
  startBgm("fun");                                           // upbeat music while hatching, back to chill after
  const iv = setInterval(() => { if (document.body.contains(c)) return; clearInterval(iv); const v = location.hash.slice(1) || "home"; if (v === "home") startBgm(sound.track); }, 500);
  $("#cEgg", c).onclick = () => {
    taps++; if (navigator.vibrate) navigator.vibrate(20 * taps);
    $("#cEgg", c).innerHTML = renderEgg(inc.id, { progress: taps >= 2 ? 0.95 : 0.85, size: 190, uid: "cine" + taps });
    $("#cEgg", c).classList.toggle("hard", taps >= 2);
    sfx("crack");
    if (taps < 3) return;
    const r = G.hatch(S); if (!r) return;
    setTimeout(() => sfx("hatch"), 250);
    const p = r.pet; save();
    const rar = rarity(p.g.rarity), n = RARITY.indexOf(rar) + 1;
    $(".flash", c).classList.add("go");
    setTimeout(() => {
      c.classList.add("revealed"); $(".rays", c).classList.add(rar.id);
      $(".center", c).innerHTML = `<div class="reveal">${monHTML(p, { size: 230, live: true })}</div>
        <div class="stars5" style="color:${rar.color}">${"★".repeat(n)}${"☆".repeat(4 - n)}</div>
        <h1>${esc(p.name)} ฟักออกมาแล้ว!</h1><div class="small">${ART_NAMES[p.g.art]} · <span class="rar-dot" style="background:${rar.color}">${rar.name}</span></div>
        <div class="tap-hint" style="margin-top:12px">แตะเพื่อไปต่อ</div>`;
      confetti(c, ["#ff8cc0", "#8f7dff", "#7cc8ff", "#ffd24a", "#7ee0b5"]); c._stopRig = rigAll(c);
      setTimeout(() => {
        c.onclick = () => { c._stopRig?.(); c.remove(); r.events.slice(1).forEach(showEvent); if (p.uid === S.partner) toast(`${p.name} เป็นคู่หูของคุณแล้ว!`, "💞"); go("home"); };
      }, 900);
    }, 450);
  };
}

function evolveCine(p) {
  if (!p || !G.canEvolve(p)) return;
  const oldSrc = spriteUrl(p.g.art, formOf(p));
  const r = G.evolve(S, p.uid); save();
  const newSrc = spriteUrl(p.g.art, formOf(p)), evil = p.path === "evil";
  const col = evil ? ["#ff3b5c", "#ff9a3c", "#2a0a14"] : ["#7cc8ff", "#ffffff", "#b38cff"];
  const c = cine(`<div class="evo ${evil ? "evil" : "good"}"><div class="evo-ring"></div><div class="evo-ring r2"></div>
      <div class="evo-mon"><img id="eA" src="${oldSrc}" alt=""><img id="eB" src="${newSrc}" alt="" style="opacity:0"></div></div>
    <h1 class="evo-title">${esc(p.name)} กำลังวิวัฒนาการ…</h1>`);
  c.style.background = evil ? "radial-gradient(circle at 50% 45%, #8a1f35, #12060c 70%)" : "radial-gradient(circle at 50% 45%, #3c8dff, #0b1a3a 70%)";
  const evo = $(".evo", c), A = $("#eA", c), B = $("#eB", c), mon = $(".evo-mon", c);
  // 1) energy motes spiral into the monster
  const motes = setInterval(() => {
    const m = document.createElement("i"); m.className = "evo-mote";
    const a = Math.random() * Math.PI * 2, d = 150 + Math.random() * 90;
    m.style.setProperty("--x", Math.cos(a) * d + "px"); m.style.setProperty("--y", Math.sin(a) * d + "px");
    m.style.background = col[Math.floor(Math.random() * 2)];
    evo.appendChild(m); setTimeout(() => m.remove(), 900);
  }, 45);
  setTimeout(() => { mon.classList.add("glow"); sfx("chirp", 1); }, 500);
  // 2) silhouettes swap faster and faster while it pulses
  let i = 0, gap = 460;
  const swap = () => {
    i++; const showB = i % 2 === 1; A.style.opacity = showB ? 0 : 1; B.style.opacity = showB ? 1 : 0;
    mon.classList.remove("pulse"); void mon.offsetWidth; mon.classList.add("pulse");
    sfx("tap");
    if (i < 15) { gap = Math.max(60, gap * 0.8); setTimeout(swap, gap); return; }
    // 3) burst
    clearInterval(motes); evo.classList.add("burst"); $(".flash", c).classList.add("go"); sfx("hatch");
    for (let k = 0; k < 18; k++) {
      const sp = document.createElement("i"); sp.className = "evo-spark"; sp.textContent = k % 3 ? "✦" : "★";
      sp.style.color = col[k % 2]; sp.style.setProperty("--a", (k / 18) * 360 + "deg");
      evo.appendChild(sp);
    }
    // 4) the new form jumps out
    setTimeout(() => {
      c.classList.add("revealed");
      $(".center", c).innerHTML = `<div class="reveal evo-pop">${monHTML(p, { size: 240, live: true })}</div>
        <h1>${esc(p.name)} กลายเป็น ${formTitle(p)}!</h1>
        <div class="small">${evil ? "❤️‍🔥 > 💙" : "💙 > ❤️‍🔥"}${r.turned ? " · 🔄" : ""}</div>
        <div class="tap-hint" style="margin-top:12px">แตะเพื่อไปต่อ</div>`;
      confetti(c, evil ? ["#ff3b5c", "#2a0a14", "#ffb3c0", "#ffd24a"] : ["#7cc8ff", "#ffffff", "#3d8bff", "#ffd24a"]); c._stopRig = rigAll(c);
      setTimeout(() => { sfx("chirp", 1.1); $(".evo-pop .mon-body", c)?.classList.add("a-happy"); }, 350);
      setTimeout(() => { c.onclick = () => { c._stopRig?.(); c.remove(); go("home"); }; }, 900);
    }, 450);
  };
  setTimeout(swap, 1100);
}

// ------------------------------------------------------------------ personality + race
function traitChips(p) {
  const { baseInfo, grownInfo } = personality(p);
  return `<div class="trait-row"><span class="trait" title="นิสัยตั้งแต่เกิด">${baseInfo.icon} ${baseInfo.name}</span>${grownInfo
    ? `<span class="trait grown" title="นิสัยจากการเลี้ยง">${grownInfo.icon} ${grownInfo.name}</span>`
    : `<span class="trait pending">🌱 ? ${tip("นิสัยที่สองจะโตตามการเลี้ยง: ให้อาหารบ่อย → นักกิน · เล่นเกมบ่อย → นักกีฬา · ลูบบ่อย → ขี้อ้อน · ออมเก่ง → ใจดี · ใช้เงินเกินงบ → ซนจัด · ปล่อยให้หิว → ขี้งอน")}</span>`}</div>`;
}
function statBars(st) {
  const rows = [["spd", "💨", "ความเร็ว"], ["sta", "🔋", "ความอึด"], ["acc", "🎯", "สมาธิ"], ["luk", "🍀", "ดวง"]];
  return `<div class="stat-bars">${rows.map(([k, ic, n]) => `<div class="sb" title="${n}"><span>${ic}</span><div class="bar"><i style="width:${st[k]}%"></i></div><b>${st[k]}</b></div>`).join("")}
    <div class="sb-power">⚔️ ${st.power}</div></div>`;
}
function raceMenu() {
  const p = G.partner(S);
  if (!p) return toast("ฟักไข่ให้มีน้องก่อนนะ", "🥚");
  ensureTrait(p);
  const st = raceStats(p), t = G.tourState(S, Date.now());
  stopPets.forEach((f) => f()); stopPets = [];
  const tourLine = t.done ? (t.place === 1 ? "🏆 แชมป์สัปดาห์นี้!" : t.place ? `จบอันดับ ${t.place} · สัปดาห์หน้ามาใหม่` : "ตกรอบแล้ว · สัปดาห์หน้ามาใหม่")
    : `${G.TOUR.rounds[t.round]} · ${t.round + 1}/3`;
  $("#view").innerHTML = `<div class="row between" style="margin-bottom:10px"><button class="btn" id="gBack">‹ กลับ</button><b class="fun">🏁 วิ่งแข่งมอน</b><span></span></div>
    <div class="card race-me"><div class="row" style="gap:12px"><img src="${spriteUrl(p.g.art, formOf(p))}" alt="" class="race-ava">
      <div style="flex:1"><b class="fun" style="font-size:18px">${esc(p.name)}</b> <span class="tiny muted">Lv.${p.stage}</span>${traitChips(p)}</div></div>${statBars(st)}
      <p class="tiny muted" style="margin:8px 0 0">🍙 ${Math.round(p.hunger)} · 💗 ${Math.round(p.happy)} ${tip("สเตตัสมาจาก เลเวล + EXP, ความหายาก, ความอิ่ม (ความอึด), ความสุข (สมาธิ), การลูบ (ดวง) และนิสัยทั้งสองแบบ")}</p></div>
    <div class="grid3 race-modes">${Object.entries(RACE_MODES).map(([id, m]) => `<button class="mode-card" data-mode="${id}"><span class="ic">${m.icon}</span><b class="small">${m.name}</b></button>`).join("")}</div>
    <div class="card tour-card ${t.done ? "done" : ""}"><div class="row between"><b class="fun" style="font-size:18px">🏆 ทัวร์นาเมนต์ประจำสัปดาห์</b>${tip(`แข่งกับ AI ตัวเก่ง 3 รอบ เข้าเส้นชัย 2 อันดับแรกเพื่อผ่านเข้ารอบ · ชนะรอบชิงได้ 💎 ${G.TOUR.gems} · เปิดสัปดาห์ละครั้ง (เริ่มใหม่ทุกวันจันทร์)`)}</div>
      <div class="tour-steps">${G.TOUR.rounds.map((r, i) => `<span class="${t.done && t.place === 1 ? "win" : i < t.round ? "pass" : i === t.round && !t.done ? "now" : ""}">${i + 1}</span>`).join("<i></i>")}</div>
      <p class="small" style="margin:6px 0 10px">${tourLine} · 🥇 💎 ${G.TOUR.gems}</p>
      <button class="btn primary block" data-tour ${t.done ? "disabled" : ""}>${t.done ? "🔒 สัปดาห์หน้า" : "▶ ลงแข่ง"}</button></div>`;
  $("#gBack").onclick = () => go("games");
  $$("[data-mode]").forEach((b) => b.onclick = () => runRace(p, b.dataset.mode, false));
  $("[data-tour]").onclick = () => runRace(p, ["sprint", "hurdles", "marathon"][t.round], true);
}
function runRace(p, mode, tour) {
  const t = G.tourState(S, Date.now()), st = raceStats(p);
  const me = { name: p.name, sprite: spriteUrl(p.g.art, formOf(p)), hue: p.g.hue || 0, stats: st };
  const rivals = makeRivals(st, { hard: tour, round: t.round });
  const title = tour ? `🏆 ${G.TOUR.rounds[t.round]}` : "";
  $("#view").innerHTML = `<div class="row between" style="margin-bottom:10px"><button class="btn" id="gBack">‹ กลับ</button><b class="fun">${RACE_MODES[mode].icon} ${RACE_MODES[mode].name}</b><span></span></div><div class="game-stage race-stage" id="gStage"></div>`;
  const stage = $("#gStage");
  const stop = racePlay(stage, { mode, me, rivals, title, done: (place, order) => {
    care(p, "play"); p.happy = Math.min(100, p.happy + 10);
    let msg = "", btns = `<button class="btn" id="rAgain">แข่งอีก</button><button class="btn primary" id="rOut">‹ เมนูแข่ง</button>`;
    if (tour) {
      const r = G.tourResult(S, place, Date.now());
      if (r.next) { msg = `ผ่านเข้า${G.TOUR.rounds[G.tourState(S, Date.now()).round]}! 🎉`; btns = `<button class="btn primary block" id="rNext">▶ รอบต่อไป</button>`; }
      else if (r.prize?.gems) { msg = `แชมป์สัปดาห์นี้! +💎 ${r.prize.gems}`; sfx("hatch"); }
      else if (r.prize?.coins) msg = `จบอันดับ ${place} · +${r.prize.coins} เหรียญ`;
      else msg = "ตกรอบ… สัปดาห์หน้าลองใหม่นะ";
      if (!r.next) btns = `<button class="btn primary block" id="rOut">‹ เมนูแข่ง</button>`;
    } else {
      const coins = G.gameReward(S, [0, 20, 12, 6, 3][place], Date.now());
      msg = coins ? `+${coins} เหรียญ` : "วันนี้รับเหรียญจากเกมครบแล้ว";
    }
    save();
    const medal = ["", "🥇", "🥈", "🥉", "🏅"][place];
    stage.insertAdjacentHTML("beforeend", `<div class="farm-empty race-result"><div>
      <div style="font-size:52px">${medal}</div><b class="fun" style="font-size:22px">อันดับ ${place}</b>
      <ol class="race-order">${order.map((r) => `<li class="${r.you ? "you" : ""}">${["", "🥇", "🥈", "🥉", "4"][r.place]} ${esc(r.name)}</li>`).join("")}</ol>
      <p class="small">${msg}</p><div class="grid2">${btns}</div></div></div>`);
    $("#rAgain")?.addEventListener("click", () => runRace(p, mode, false));
    $("#rNext")?.addEventListener("click", () => runRace(p, ["sprint", "hurdles", "marathon"][G.tourState(S, Date.now()).round], true));
    $("#rOut")?.addEventListener("click", () => raceMenu());
  } });
  $("#gBack").onclick = () => { stop?.(); raceMenu(); };
}

// ------------------------------------------------------------------ board game (Monster Land)
const BOT_NAMES = ["บอทมะลิ", "บอทถั่วเขียว", "บอทลาเต้", "บอทข้าวเหนียว"];
const randSprite = () => spriteUrl(["puffu", "mochiri", "leafin", "embee", "gemmy", "nocto"][Math.floor(Math.random() * 6)], ["baby", "good2", "evil2"][Math.floor(Math.random() * 3)]);
function boardLobby() {
  const p = G.partner(S);
  if (!p) return toast("ฟักไข่ให้มีน้องก่อนนะ", "🥚");
  stopPets.forEach((f) => f()); stopPets = [];
  const L = SCREENS._board ||= { n: 4, seats: ["bot", "bot", "bot"] };
  $("#view").innerHTML = `<div class="row between" style="margin-bottom:10px"><button class="btn" id="gBack">‹ กลับ</button><b class="fun">🎲 มอนแลนด์</b><span></span></div>
    <div class="card"><div class="row between"><b class="fun" style="font-size:18px">👥 ผู้เล่น</b>${tip("ทอยเต๋าเดินรอบกระดาน ซื้อร้านที่ตกช่อง เก็บค่าเช่าจากคนอื่น · ซื้อครบสีค่าเช่า ×2 และอัปเกรด 🏠 ได้ · ผ่านจุดเริ่ม +100 · ใครเงินหมดล้มละลาย · ครบ 20 รอบ คนรวยสุดชนะ")}</div>
      <div class="chips" style="margin:10px 0">${[2, 3, 4].map((n) => `<button class="chip ${L.n === n ? "on" : ""}" data-n="${n}">${n} คน</button>`).join("")}</div>
      <div class="seat me"><img src="${spriteUrl(p.g.art, formOf(p))}" alt=""><b>⭐ ${esc(p.name)}</b><span class="tiny muted">เรา</span></div>
      ${L.seats.slice(0, L.n - 1).map((k, i) => `<div class="seat"><img src="assets/mon/${["mochiri", "leafin", "nocto"][i]}_baby.webp" alt="">
        <b>${k === "bot" ? BOT_NAMES[i] : `เพื่อน ${i + 1}`}</b><div class="chips"><button class="chip ${k === "bot" ? "on" : ""}" data-seat="${i}" data-k="bot">🤖</button><button class="chip ${k === "human" ? "on" : ""}" data-seat="${i}" data-k="human">👤</button></div></div>`).join("")}
      <button class="btn primary block" style="margin-top:12px" id="bStart">▶ เริ่มเกม</button>
      <p class="tiny muted" style="margin:8px 0 0">👤 = เพื่อนเล่นในเครื่องนี้ ผลัดกันกด</p></div>`;
  $("#gBack").onclick = () => go("games");
  $$("[data-n]").forEach((b) => b.onclick = () => { L.n = +b.dataset.n; boardLobby(); });
  $$("[data-seat]").forEach((b) => b.onclick = () => { L.seats[+b.dataset.seat] = b.dataset.k; boardLobby(); });
  $("#bStart").onclick = () => {
    const players = [{ name: p.name, sprite: spriteUrl(p.g.art, formOf(p)), hue: p.g.hue || 0 },
      ...L.seats.slice(0, L.n - 1).map((k, i) => ({ name: k === "bot" ? BOT_NAMES[i] : `เพื่อน ${i + 1}`, bot: k === "bot", sprite: randSprite(), hue: Math.round(Math.random() * 360) }))];
    $("#view").innerHTML = `<div class="row between" style="margin-bottom:10px"><button class="btn" id="gBack">‹ ออก</button><b class="fun">🎲 มอนแลนด์</b><span></span></div><div class="board-stage" id="gStage"></div>`;
    const stage = $("#gStage");
    const stop = boardPlay(stage, { players, done: (place, rank) => {
      care(p, "play"); p.happy = Math.min(100, p.happy + 15);
      const coins = G.gameReward(S, [0, 30, 15, 8, 4][place], Date.now()); save();
      stage.insertAdjacentHTML("beforeend", `<div class="farm-empty race-result"><div>
        <div style="font-size:52px">${["", "🏆", "🥈", "🥉", "🏅"][place]}</div><b class="fun" style="font-size:22px">อันดับ ${place}</b>
        <ol class="race-order">${rank.map((r, i) => `<li class="${r.you ? "you" : ""}">${i + 1}. ${esc(r.name)} · ${r.out ? "💸" : "฿" + r.worth.toLocaleString()}</li>`).join("")}</ol>
        <p class="small">${coins ? `+${coins} เหรียญ` : "วันนี้รับเหรียญจากเกมครบแล้ว"}</p>
        <div class="grid2"><button class="btn" id="bAgain">เล่นอีก</button><button class="btn primary" id="bOut">กลับ</button></div></div></div>`);
      $("#bAgain").onclick = () => boardLobby(); $("#bOut").onclick = () => go("games");
    } });
    $("#gBack").onclick = () => { if (confirm("ออกจากเกม? เกมนี้จะไม่ถูกบันทึก")) { stop?.(); boardLobby(); } };
  };
}

// ------------------------------------------------------------------ minigames
async function playGame(id) {
  const g = GAMES.find((x) => x.id === id); if (!g?.play) return;
  const p = G.partner(S);
  const view = $("#view");
  stopPets.forEach((f) => f()); stopPets = [];
  view.innerHTML = `<div class="row between" style="margin-bottom:10px"><button class="btn" id="gBack">‹ กลับ</button><b class="fun">${g.icon} ${g.name}</b><span></span></div><div class="game-stage" id="gStage"></div>`;
  const stage = $("#gStage");
  let ended = false;
  const stop = g.play(stage, {
    sprite: p ? spriteUrl(p.g.art, formOf(p)) : "icons/icon-192.png",
    pet: p || null, name: p?.name,
    done: (score) => {
      if (ended) return; ended = true;
      const coins = G.gameReward(S, g.coinsFor(score)); if (p) { p.happy = Math.min(100, p.happy + 15); care(p, "play"); } save();
      stage.insertAdjacentHTML("beforeend", `<div class="farm-empty" style="background:rgba(255,255,255,.55);-webkit-backdrop-filter:blur(8px);backdrop-filter:blur(8px)"><div>
        <div style="font-size:46px">🏆</div><b class="fun" style="font-size:22px">ได้ ${score} คะแนน</b>
        <p class="small">${coins ? `+${coins} เหรียญ` : "วันนี้รับเหรียญจากเกมครบแล้ว"} · ${p ? `${esc(p.name)} สนุกมาก!` : ""}</p>
        <div class="grid2"><button class="btn" id="gAgain">เล่นอีก</button><button class="btn primary" id="gOut">กลับบ้าน</button></div></div></div>`);
      $("#gAgain").onclick = () => playGame(id); $("#gOut").onclick = () => go("home");
    },
  });
  $("#gBack").onclick = () => { stop?.(); go("games"); };
}

const introSprite = () => { const p = G.partner(S); return p ? spriteUrl(p.g.art, formOf(p)) : "assets/mon/puffu_baby.webp"; };

/** Shareable picture of the month: totals, top categories and the partner monster. */
async function monthCardSheet(mk) {
  const rows = TX.filter((t) => monthKey(t.date) === mk), out = rows.filter((t) => t.type === "out");
  const by = {};
  for (const t of out) { const b = by[t.cat] ||= { v: 0, n: 0 }; b.v += t.amount; b.n++; }
  const cats = Object.entries(by).sort((a, b) => b[1].v - a[1].v).map(([c, b]) => { const k = category(c); return [k.icon, k.name, b.v, k.color, b.n]; });
  const mt = monthTotals(mk), p = G.partner(S);
  const data = { mk, out: mt.out, inc: mt.inc, cats, logged: new Set(rows.map((t) => t.date)).size, pet: p ? { name: p.name, sprite: spriteUrl(p.g.art, formOf(p)) } : null };
  let hide = false;
  openSheet(`<h2>🖼️ การ์ดสรุปเดือน</h2>
    <div class="mcard-wrap"><canvas id="mcCv"></canvas></div>
    <label class="mcard-opts"><input type="checkbox" id="mcHide"> ซ่อนยอดเงิน (โชว์แค่ %)</label>
    <div class="grid2"><button class="btn" id="mcSave">💾 บันทึกรูป</button><button class="btn primary" id="mcShare">📤 แชร์</button></div>`, (sh) => {
    const cv = $("#mcCv", sh), draw = () => drawMonthCard(cv, data, { hide });
    draw();
    $("#mcHide", sh).onchange = (e) => { hide = e.target.checked; draw(); };
    const name = `slipmon-${mk}.png`;
    $("#mcSave", sh).onclick = async () => { const a = document.createElement("a"); a.href = cv.toDataURL("image/png"); a.download = name; a.click(); toast("บันทึกรูปแล้ว", "💾"); };
    $("#mcShare", sh).onclick = async () => { const r = await shareMonthPng(cv, name); if (r === "saved") toast("บันทึกรูปแล้ว แชร์ต่อได้เลย", "💾"); };
  });
  sfx("pop");
}

boot();
extrasStyle();
initTitle({ onStart: () => { if (!introSeen()) { if (TX.length || S.pets.length) localStorage.setItem("slipmon.intro", "1"); else showIntro({ sprite: introSprite() }); } } });
if (DEV) mountDock();

// Mouse wheel scrolls horizontal chip rows sideways (touchpads/mice on narrow windows).
document.addEventListener("wheel", (e) => {
  const row = e.target.closest?.(".chips, .mn-quick");
  if (!row || row.scrollWidth <= row.clientWidth || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
  row.scrollLeft += e.deltaY; e.preventDefault();
}, { passive: false });


// (i) tips: tap to show the explanation in a small bubble, tap anywhere to close.
document.addEventListener("click", (e) => {
  document.querySelector(".tip-pop")?.remove();
  const b = e.target.closest?.("[data-tip]");
  if (!b) return;
  e.preventDefault(); e.stopPropagation();
  const pop = document.createElement("div");
  pop.className = "tip-pop"; pop.textContent = b.dataset.tip;
  document.body.appendChild(pop);
  const r = b.getBoundingClientRect(), w = Math.min(280, innerWidth - 24);
  pop.style.width = w + "px";
  pop.style.left = Math.max(12, Math.min(innerWidth - w - 12, r.left + r.width / 2 - w / 2)) + "px";
  const below = r.bottom + 8 + pop.offsetHeight < innerHeight - 90;
  pop.style.top = (below ? r.bottom + 8 : r.top - pop.offsetHeight - 8) + "px";
}, true);
addEventListener("scroll", () => document.querySelector(".tip-pop")?.remove(), { passive: true });
