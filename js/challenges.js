// Weekly Saving Challenges (ท้าทายรายสัปดาห์): tie real saving habits (e.g. skip coffee 3 days,
// no-spend days, log slips, food budget) to exclusive wearable monster props!
import { sfx } from "./sound.js";
import { loadState, saveState, allTx } from "./db.js";
import { prop, SLOTS } from "./props.js";

export const dayKey = (t = Date.now()) => {
  const d = new Date(t);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

/** ISO week key (Monday-based), e.g. "2026-W49". */
export function weekKey(t = Date.now()) {
  const d = new Date(t);
  const tmp = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  const dayNum = tmp.getUTCDay() || 7;
  tmp.setUTCDate(tmp.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(tmp.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil((((tmp - yearStart) / 86400000) + 1) / 7);
  return `${tmp.getUTCFullYear()}-W${String(weekNo).padStart(2, "0")}`;
}

export function daysLeftInWeek(t = Date.now()) {
  const dow = new Date(t).getDay(); // 0=Sun..6=Sat
  return dow === 0 ? 1 : 8 - dow;
}

export const CHALLENGES = [
  {
    id: "no_coffee_3",
    icon: "☕",
    name: "งดกาแฟ / ชานม 3 วัน",
    desc: "วันไหนงดซื้อกาแฟหรือชานมได้ กดเช็กอินสะสมครบ 3 วันในสัปดาห์นี้",
    target: 3,
    kind: "habit",
    reward: { prop: "matcha_hat", coins: 30 },
  },
  {
    id: "no_spend_2",
    icon: "🌿",
    name: "วันไม่ใช้จ่าย 2 วัน",
    desc: "ท้าทายตัวเองไม่จ่ายเงินเลย 2 วันในสัปดาห์นี้ (เช็กอินหรือไม่มีรายจ่าย)",
    target: 2,
    kind: "habit",
    reward: { prop: "leaf_wreath", coins: 35 },
  },
  {
    id: "log_5_days",
    icon: "🧾",
    name: "จดสลิป / รายรับจ่าย 5 วัน",
    desc: "บันทึกรายรับ-รายจ่ายสม่ำเสมอครบ 5 วันในสัปดาห์นี้ (นับจากสลิปจริงอัตโนมัติ)",
    target: 5,
    kind: "tx_days",
    reward: { prop: "saver_monocle", coins: 30 },
  },
  {
    id: "under_food_4",
    icon: "🍱",
    name: "คุมงบค่ากิน ≤ ฿200 (4 วัน)",
    desc: "ทำกินเองหรือประหยัดค่าอาหารไม่เกิน 200 บาท/วัน ครบ 4 วันในสัปดาห์นี้",
    target: 4,
    kind: "food_budget",
    reward: { prop: "chef_beret", coins: 40 },
  },
  {
    id: "save_jar_3",
    icon: "🐷",
    name: "หยอดกระปุกออม 3 วัน",
    desc: "กันเงินออมเข้ากระปุกหรือโหมดออมอย่างน้อย 3 วันในสัปดาห์นี้",
    target: 3,
    kind: "habit",
    reward: { prop: "gold_scarf", coins: 40 },
  },
];

function ensureWeek(state, now = Date.now()) {
  const wk = weekKey(now);
  state.weekly ||= {};
  state.weekly[wk] ||= { checkins: {}, claimed: [] };
  state.weekly[wk].checkins ||= {};
  state.weekly[wk].claimed ||= [];
  return { wk, box: state.weekly[wk] };
}

function weekTxDays(txs, now) {
  const wk = weekKey(now);
  const byDay = new Map();
  for (const tx of txs || []) {
    if (!tx?.date) continue;
    const t = Date.parse(tx.date);
    if (Number.isNaN(t) || weekKey(t) !== wk) continue;
    const list = byDay.get(tx.date) || [];
    list.push(tx);
    byDay.set(tx.date, list);
  }
  return byDay;
}

export function challengeProgress(state, txs, ch, now = Date.now()) {
  const { box } = ensureWeek(state, now);
  const dk = dayKey(now);
  const manual = new Set(box.checkins[ch.id] || []);
  const byDay = weekTxDays(txs, now);

  if (ch.kind === "tx_days") {
    for (const d of byDay.keys()) manual.add(d);
  } else if (ch.kind === "food_budget") {
    for (const [d, list] of byDay.entries()) {
      const foodSpend = list
        .filter((x) => x.type === "expense" && (x.category === "food" || /อาหาร|ข้าว|ก๋วยเตี๋ยว/i.test(x.note || "")))
        .reduce((a, b) => a + (b.amount || 0), 0);
      if (foodSpend > 0 && foodSpend <= 200) manual.add(d);
    }
  }

  const done = Math.min(ch.target, manual.size);
  const claimed = box.claimed.includes(ch.id);
  const status = claimed ? "claimed" : done >= ch.target ? "ready" : "active";
  return {
    done,
    target: ch.target,
    pct: Math.round((done / ch.target) * 100),
    checkedToday: (box.checkins[ch.id] || []).includes(dk),
    status,
  };
}

/** Manual daily habit check-in (once per day per challenge). */
export function checkInChallenge(state, id, now = Date.now()) {
  const ch = CHALLENGES.find((c) => c.id === id);
  if (!ch) return { ok: false, reason: "notfound" };
  const { box } = ensureWeek(state, now);
  const dk = dayKey(now);
  box.checkins[id] ||= [];
  if (box.checkins[id].includes(dk)) return { ok: false, reason: "already" };
  box.checkins[id].push(dk);
  return { ok: true, count: box.checkins[id].length };
}

/** Claim reward for a completed weekly challenge. Grants exclusive prop + coins. */
export function claimChallenge(state, txs, id, now = Date.now()) {
  const ch = CHALLENGES.find((c) => c.id === id);
  if (!ch) return { ok: false };
  const pr = challengeProgress(state, txs, ch, now);
  if (pr.status !== "ready") return { ok: false };
  const { box } = ensureWeek(state, now);
  box.claimed.push(id);
  state.coins = (state.coins || 0) + (ch.reward.coins || 0);
  state.props ||= [];
  const p = ch.reward.prop ? prop(ch.reward.prop) : null;
  if (p && !state.props.includes(p.id)) state.props.push(p.id);
  return { ok: true, reward: ch.reward, prop: p };
}

export function equipPropOnPartner(state, propId) {
  const p = prop(propId);
  if (!p || !state?.pets?.length) return false;
  const partner = state.pets.find((x) => x.uid === state.partner) || state.pets[0];
  if (!partner) return false;
  partner.wear ||= {};
  partner.wear[p.slot] = p.id;
  return true;
}

function ensureStyle() {
  const prev = document.getElementById("ch-style");
  if (prev) prev.remove();
  const st = document.createElement("style");
  st.id = "ch-style";
  st.textContent = `
.wk, .wk * { box-sizing: border-box; }
.wk {
  display: flex; flex-direction: column; gap: 12px;
  width: 100%; max-width: 820px; margin: 0 auto;
  user-select: none; -webkit-user-select: none;
}
.wk-hero {
  padding: 16px; border-radius: 22px;
  background: linear-gradient(135deg, #249b6b 0%, #3ec98c 55%, #ffd24a 100%);
  color: #fff; box-shadow: 0 12px 26px rgba(36,155,107,.24);
  display: flex; flex-direction: column; gap: 6px;
}
.wk-hero-top { display: flex; align-items: center; justify-content: space-between; gap: 8px; flex-wrap: wrap; }
.wk-title { font-size: 20px; font-weight: 900; }
.wk-pill {
  padding: 5px 12px; border-radius: 999px; font-size: 12.5px; font-weight: 800;
  background: rgba(255,255,255,.24); backdrop-filter: blur(4px);
}
.wk-sub { font-size: 13px; font-weight: 700; opacity: .95; }
.wk-list { display: flex; flex-direction: column; gap: 10px; }
.wk-card {
  display: grid; grid-template-columns: 76px minmax(0, 1fr) auto; gap: 12px; align-items: center;
  padding: 14px; border-radius: 20px;
  background: linear-gradient(180deg, #ffffff 0%, #f7f4ff 100%);
  border: 2px solid rgba(124,108,255,.14);
  box-shadow: 0 5px 0 rgba(124,108,255,.16), 0 10px 20px rgba(60,40,120,.08);
}
.wk-card.ready {
  border-color: #ffbe3b;
  background: linear-gradient(180deg, #fffdf2 0%, #fff4cc 100%);
  box-shadow: 0 5px 0 #d9a024, 0 10px 22px rgba(255,180,40,.25);
}
.wk-card.claimed { opacity: .82; background: linear-gradient(180deg, #f4fff8 0%, #e6faee 100%); border-color: #63d18f; }
@media (max-width: 580px) {
  .wk-card { grid-template-columns: 64px minmax(0, 1fr); }
  .wk-act { grid-column: 1 / -1; display: flex; gap: 8px; }
  .wk-act .btn { flex: 1; }
}
.wk-reward-box {
  width: 72px; height: 72px; border-radius: 18px;
  background: radial-gradient(circle at 35% 30%, #fff, #efe9ff);
  border: 2px solid rgba(124,108,255,.22);
  display: flex; flex-direction: column; align-items: center; justify-content: center;
  position: relative; padding: 6px;
}
.wk-reward-box svg { width: 54px; height: 40px; overflow: visible; }
.wk-reward-tag {
  position: absolute; bottom: -7px; padding: 1px 6px; border-radius: 999px;
  background: #ff7eb6; color: #fff; font-size: 9px; font-weight: 900; white-space: nowrap;
}
.wk-info { display: flex; flex-direction: column; gap: 4px; min-width: 0; }
.wk-name { font-size: 15px; font-weight: 900; color: #2f2052; }
.wk-desc { font-size: 12px; font-weight: 600; color: #64538a; line-height: 1.35; }
.wk-reward-lbl { font-size: 11.5px; font-weight: 800; color: #248a5b; }
.wk-stamps { display: flex; align-items: center; gap: 5px; margin-top: 3px; }
.wk-stamp {
  width: 22px; height: 22px; border-radius: 50%; font-size: 12px; font-weight: 900;
  display: inline-flex; align-items: center; justify-content: center;
  background: rgba(124,108,255,.12); color: #8c7db3;
}
.wk-stamp.on { background: linear-gradient(135deg, #3fd08b, #24a86e); color: #fff; box-shadow: 0 2px 6px rgba(36,168,110,.35); }
.wk-act .btn { padding: 9px 14px; font-size: 13px; font-weight: 800; border-radius: 13px; white-space: nowrap; }
.wk-toast {
  padding: 9px 14px; border-radius: 14px; text-align: center;
  background: #352559; color: #fff; font-size: 13px; font-weight: 800;
}
`;
  document.head.appendChild(st);
}

export function play(stage, { state = null, txs = null, save = null } = {}) {
  ensureStyle();
  const S = state || loadState() || { coins: 0, pets: [], props: [], weekly: {} };
  const persist = () => { if (save) save(); else if (!state) saveState(S); };
  let txList = Array.isArray(txs) ? txs : [];
  let notice = "", alive = true;

  if (!txs) {
    allTx().then((rows) => { if (alive) { txList = rows || []; render(); } }).catch(() => {});
  }

  function render() {
    const now = Date.now(), wk = weekKey(now), left = daysLeftInWeek(now);
    const doneCount = CHALLENGES.filter((c) => challengeProgress(S, txList, c, now).status === "claimed").length;

    stage.innerHTML = `<div class="wk">
      <div class="wk-hero">
        <div class="wk-hero-top">
          <div class="wk-title">🏆 ท้าทายรายสัปดาห์</div>
          <span class="wk-pill">📅 ${wk} · เหลือ ${left} วัน</span>
        </div>
        <div class="wk-sub">ฝึกนิสัยการออมให้สำเร็จ รับของแต่งตัวพิเศษที่หาซื้อในร้านไม่ได้! (${doneCount}/${CHALLENGES.length} ภารกิจ)</div>
      </div>
      ${notice ? `<div class="wk-toast">${notice}</div>` : ""}
      <div class="wk-list">
        ${CHALLENGES.map((ch) => {
          const pr = challengeProgress(S, txList, ch, now);
          const rwProp = prop(ch.reward.prop);
          const vb = rwProp?.slot === "face" ? "0 0 100 36" : rwProp?.slot === "neck" ? "0 0 100 56" : "0 0 100 66";
          const stamps = Array.from({ length: ch.target }, (_, i) => `<span class="wk-stamp ${i < pr.done ? "on" : ""}">${i < pr.done ? "✓" : i + 1}</span>`).join("");
          let btn = "";
          if (pr.status === "ready") {
            btn = `<button class="btn primary" data-claim="${ch.id}" type="button">🎁 รับรางวัล!</button>`;
          } else if (pr.status === "claimed") {
            btn = `<button class="btn" data-equip="${rwProp?.id || ""}" type="button">👕 ใส่ให้น้องเลย</button>`;
          } else {
            btn = `<button class="btn ${pr.checkedToday ? "" : "primary"}" data-in="${ch.id}" ${pr.checkedToday ? "disabled" : ""} type="button">${pr.checkedToday ? "✓ เช็กอินวันนี้แล้ว" : "✅ เช็กอินวันนี้"}</button>`;
          }
          return `<div class="wk-card ${pr.status}">
            <div class="wk-reward-box">
              ${rwProp ? `<svg viewBox="${vb}" aria-hidden="true">${rwProp.svg}</svg>` : `<span style="font-size:32px">${ch.icon}</span>`}
              <span class="wk-reward-tag">พิเศษ</span>
            </div>
            <div class="wk-info">
              <div class="wk-name">${ch.icon} ${ch.name}</div>
              <div class="wk-desc">${ch.desc}</div>
              <div class="wk-reward-lbl">🎁 ${rwProp ? `${rwProp.name} (${SLOTS[rwProp.slot]})` : ""} + 🪙 ${ch.reward.coins}</div>
              <div class="wk-stamps">${stamps} <span style="font-size:11.5px;font-weight:800;color:#5a4882">${pr.done}/${pr.target} วัน</span></div>
            </div>
            <div class="wk-act">${btn}</div>
          </div>`;
        }).join("")}
      </div>
    </div>`;

    stage.querySelectorAll("[data-in]").forEach((b) => b.onclick = () => {
      const res = checkInChallenge(S, b.dataset.in);
      if (res.ok) {
        sfx("coin"); persist();
        notice = "✅ เช็กอินนิสัยดีวันนี้สำเร็จ! เก่งมากเลย~";
        render();
      }
    });
    stage.querySelectorAll("[data-claim]").forEach((b) => b.onclick = () => {
      const res = claimChallenge(S, txList, b.dataset.claim);
      if (res.ok) {
        sfx("win"); persist();
        notice = `🎉 ได้รับ ${res.prop?.icon || "🎁"} ${res.prop?.name || "ของแต่งตัวพิเศษ"} + 🪙 ${res.reward.coins} เหรียญแล้ว!`;
        render();
      }
    });
    stage.querySelectorAll("[data-equip]").forEach((b) => b.onclick = () => {
      if (equipPropOnPartner(S, b.dataset.equip)) {
        sfx("happy"); persist();
        const p = prop(b.dataset.equip);
        notice = `✨ ใส่ ${p?.icon || ""} ${p?.name || "ไอเทม"} ให้น้องคู่หูเรียบร้อยแล้ว!`;
        render();
      } else {
        notice = "🥚 ฟักไข่น้องก่อนแล้วค่อยใส่ของแต่งตัวนะ";
        render();
      }
    });
  }

  render();
  return () => { alive = false; };
}
