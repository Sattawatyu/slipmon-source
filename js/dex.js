// Monster Dex (สมุดสะสมน้อง): shows all 30 forms (6 species × 5 forms), all collected colors/rarities,
// and mystery black silhouettes for undiscovered forms to inspire full collection!
import { sfx } from "./sound.js";
import { loadState, saveState } from "./db.js";
import { RARITY } from "./monster.js";

export const SPECIES_LIST = [
  { art: "puffu",   name: "พัฟฟุ",  icon: "☁️", color: "#ff9cc9", lore: "ปุกปุยเมฆนุ่ม ชอบนอนอาบแดดและเก็บเหรียญใส่กระปุก" },
  { art: "mochiri", name: "โมจิริ", icon: "🍡", color: "#8ec5ff", lore: "หนึบหนับน่ารัก ชอบขนมหวานแต่รู้จักแบ่งออม" },
  { art: "leafin",  name: "ลีฟฟิน", icon: "🌿", color: "#72d687", lore: "วิญญาณใบไม้รักธรรมชาติ ใช้จ่ายพอเพียงสุดๆ" },
  { art: "embee",   name: "เอมบี",  icon: "🔥", color: "#ff9a52", lore: "ไฟแรงเต็มพลัง ชอบวิ่งแข่งและตั้งเป้าเก็บเงินใหญ่" },
  { art: "gemmy",   name: "เจมมี่", icon: "💎", color: "#b38cff", lore: "คริสตัลแวววาว ชอบของลิมิเต็ดและเก็บออมเป็นระบบ" },
  { art: "nocto",   name: "น็อคโตะ", icon: "🌙", color: "#7a86e8", lore: "น้องกลางคืนสุดเท่ ฉลาดวางแผนการเงินก่อนนอน" },
];

export const FORMS = [
  { id: "baby",  stage: 1, path: null,   title: "เบบี๋",         badge: "ขั้น 1", hint: "ฟักไข่เพื่อเจอน้องสายพันธุ์นี้ครั้งแรก!" },
  { id: "good2", stage: 2, path: "good", title: "ผู้พิทักษ์ฟ้า", badge: "ขั้น 2 · ดี", hint: "เลี้ยงน้องสายประหยัด (พลังดีมากกว่า) จนวิวัฒนาการขั้น 2" },
  { id: "evil2", stage: 2, path: "evil", title: "เจ้าตัวแสบ",    badge: "ขั้น 2 · แสบ", hint: "ช่วงใช้จ่ายหนัก (พลังแสบมากกว่า) จนวิวัฒนาการขั้น 2" },
  { id: "good3", stage: 3, path: "good", title: "เทพฟ้าใส",      badge: "ขั้น 3 · ดี", hint: "ดูแลและออมต่อเนื่องสายประหยัดจนถึงร่างสุดยอดขั้น 3!" },
  { id: "evil3", stage: 3, path: "evil", title: "จอมมารแดงดำ",  badge: "ขั้น 3 · แสบ", hint: "วิวัฒนาการสายแสบจนถึงร่างสุดยอดขั้น 3!" },
];

export const ALL_RARITIES = [
  ...RARITY,
  { id: "limited", name: "ลิมิเต็ด", color: "#3fd0c9" },
  { id: "secret",  name: "ซีเคร็ต",  color: "#ff66b8" },
];

export const CATALOG = SPECIES_LIST.flatMap((sp) =>
  FORMS.map((f) => ({
    key: `${sp.art}_${f.id}`,
    art: sp.art,
    artName: sp.name,
    artIcon: sp.icon,
    artColor: sp.color,
    lore: sp.lore,
    form: f.id,
    stage: f.stage,
    path: f.path,
    title: f.title,
    badge: f.badge,
    hint: f.hint,
    sprite: `assets/mon/${sp.art}_${f.id}.webp`,
  }))
);

/** Sync discovered forms, rarities and color hues from state.pets into persistent state.dex. */
export function syncDex(state) {
  if (!state) return { forms: {}, rarities: [] };
  state.dex ||= { forms: {}, rarities: [] };
  const forms = state.dex.forms ||= {};
  const rarSet = new Set(state.dex.rarities || []);

  for (const p of state.pets || []) {
    const art = p?.g?.art;
    if (!art) continue;
    const stage = p.stage || 1;
    const path = p.path === "evil" ? "evil" : "good";
    const rarity = p.g.secret ? "secret" : p.g.limited ? "limited" : (p.g.rarity || "common");
    rarSet.add(rarity);
    const hue = Math.round(p.g.hue ?? ((p.g.seed || 0) % 360));

    // Unlock current form and its evolutionary predecessors
    const unlocked = ["baby"];
    if (stage >= 2) unlocked.push(`${path}2`);
    if (stage >= 3) unlocked.push(`${path}3`);

    for (const f of unlocked) {
      const key = `${art}_${f}`;
      const rec = forms[key] ||= { count: 0, rarities: [], hues: [], firstAt: p.born || Date.now() };
      if (f === (stage === 1 ? "baby" : `${path}${stage}`)) {
        rec.count = Math.max(rec.count, 1);
      } else {
        rec.count = Math.max(rec.count, 1);
      }
      if (!rec.rarities.includes(rarity)) rec.rarities.push(rarity);
      if (!rec.hues.includes(hue) && rec.hues.length < 6) rec.hues.push(hue);
    }
  }
  state.dex.rarities = [...rarSet];
  return state.dex;
}

export function dexStats(state) {
  const dex = syncDex(state);
  const found = CATALOG.filter((c) => !!dex.forms[c.key]).length;
  const total = CATALOG.length;
  const byArt = {};
  for (const sp of SPECIES_LIST) {
    byArt[sp.art] = CATALOG.filter((c) => c.art === sp.art && !!dex.forms[c.key]).length;
  }
  return {
    found,
    total,
    pct: Math.round((found / total) * 100),
    byArt,
    rarityFound: (dex.rarities || []).length,
    rarityTotal: ALL_RARITIES.length,
  };
}

function ensureStyle() {
  const prev = document.getElementById("dex-style");
  if (prev) prev.remove();
  const st = document.createElement("style");
  st.id = "dex-style";
  st.textContent = `
.dx, .dx * { box-sizing: border-box; }
.dx {
  display: flex; flex-direction: column; gap: 12px;
  width: 100%; max-width: 900px; margin: 0 auto;
  user-select: none; -webkit-user-select: none;
}
.dx-hero {
  padding: 16px; border-radius: 22px;
  background: linear-gradient(135deg, #4b3488 0%, #7c5ce6 55%, #ff7eb6 100%);
  color: #fff; box-shadow: 0 12px 28px rgba(75,52,136,.26);
  display: flex; flex-direction: column; gap: 10px;
}
.dx-hero-top { display: flex; align-items: center; justify-content: space-between; gap: 10px; flex-wrap: wrap; }
.dx-title { font-size: 20px; font-weight: 900; display: flex; align-items: center; gap: 8px; }
.dx-pct {
  padding: 5px 12px; border-radius: 999px; font-size: 13px; font-weight: 900;
  background: rgba(255,255,255,.22); backdrop-filter: blur(4px);
}
.dx-bar { height: 10px; border-radius: 999px; background: rgba(255,255,255,.24); overflow: hidden; }
.dx-bar i { display: block; height: 100%; border-radius: 999px; background: linear-gradient(90deg, #ffe169, #7ee8b2); transition: width .4s ease; }
.dx-rars { display: flex; flex-wrap: wrap; gap: 6px; }
.dx-rar-chip {
  padding: 3px 9px; border-radius: 999px; font-size: 11px; font-weight: 800;
  background: rgba(255,255,255,.16); opacity: .52;
  border: 1.5px solid rgba(255,255,255,.25);
}
.dx-rar-chip.on { opacity: 1; background: rgba(255,255,255,.94); color: #31234d; border-color: var(--rc); box-shadow: 0 2px 8px rgba(0,0,0,.15); }

.dx-filters { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; justify-content: space-between; }
.dx-tabs { display: flex; flex-wrap: wrap; gap: 6px; }
.dx-tab {
  border: 0; cursor: pointer; font: inherit; font-size: 12px; font-weight: 800;
  padding: 6px 11px; border-radius: 999px;
  background: rgba(255,255,255,.9); color: #3e2e66;
  box-shadow: 0 2px 6px rgba(60,40,120,.08);
}
.dx-tab.on { background: #3b2a66; color: #fff; }

.dx-grid {
  display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 10px;
}
@media (max-width: 680px) { .dx-grid { grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; } }
@media (max-width: 400px) { .dx-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); } }

.dx-card {
  position: relative; border: 2px solid rgba(124,108,255,.16); border-radius: 18px;
  padding: 10px 8px 9px; cursor: pointer; text-align: center; font-family: inherit;
  background: linear-gradient(180deg, #ffffff 0%, #f8f4ff 100%);
  box-shadow: 0 4px 0 rgba(130,108,200,.22), 0 8px 16px rgba(60,40,120,.08);
  transition: transform .18s ease, box-shadow .18s ease;
  display: flex; flex-direction: column; align-items: center; gap: 4px;
}
.dx-card:hover { transform: translateY(-3px); }
.dx-card.locked {
  background: linear-gradient(180deg, #ece8f8 0%, #ded8f0 100%);
  border-color: rgba(80,60,130,.18);
  box-shadow: 0 3px 0 rgba(80,60,130,.16);
}
.dx-img-box {
  position: relative; width: 82px; height: 82px;
  display: flex; align-items: center; justify-content: center;
}
.dx-img-box img {
  width: 78px; height: 78px; object-fit: contain;
  filter: drop-shadow(0 5px 5px rgba(45,28,90,.22));
  transition: transform .25s ease;
}
.dx-card.locked .dx-img-box img {
  filter: brightness(0) contrast(1.4) drop-shadow(0 4px 6px rgba(20,10,40,.35));
  opacity: .82;
}
.dx-q {
  position: absolute; font-size: 26px; font-weight: 900; color: #fff;
  text-shadow: 0 2px 8px rgba(0,0,0,.65); pointer-events: none;
}
.dx-badge {
  position: absolute; top: 6px; left: 6px;
  padding: 2px 6px; border-radius: 999px; font-size: 9.5px; font-weight: 800;
  background: rgba(124,108,255,.12); color: #543da8;
}
.dx-card.locked .dx-badge { background: rgba(45,32,78,.14); color: #554878; }
.dx-name { font-size: 12.5px; font-weight: 900; color: #2f2052; line-height: 1.15; }
.dx-sub { font-size: 10.5px; font-weight: 700; color: #6e5c94; }
.dx-dots { display: flex; gap: 3px; justify-content: center; margin-top: 2px; min-height: 10px; }
.dx-dot { width: 9px; height: 9px; border-radius: 50%; border: 1.5px solid #fff; box-shadow: 0 1px 3px rgba(0,0,0,.25); }

/* Detail inspect modal */
.dx-modal-bg {
  position: fixed; inset: 0; z-index: 9999;
  background: rgba(24,16,48,.58); backdrop-filter: blur(4px);
  display: flex; align-items: center; justify-content: center; padding: 16px;
}
.dx-modal {
  width: 100%; max-width: 380px; border-radius: 24px; padding: 18px;
  background: linear-gradient(180deg, #ffffff 0%, #f6f1ff 100%);
  box-shadow: 0 20px 48px rgba(20,10,55,.42);
  text-align: center; display: flex; flex-direction: column; align-items: center; gap: 10px;
}
.dx-big-img {
  width: 150px; height: 150px; object-fit: contain;
  filter: drop-shadow(0 10px 12px rgba(45,25,95,.25));
}
.dx-big-img.locked { filter: brightness(0) contrast(1.4); opacity: .86; }
.dx-views { display: flex; gap: 6px; }
.dx-hint-box {
  width: 100%; padding: 10px 12px; border-radius: 14px;
  background: rgba(124,108,255,.1); color: #3f2d73; font-size: 12.5px; font-weight: 700;
}
`;
  document.head.appendChild(st);
}

export function play(stage, { state = null, save = null, basePath = "" } = {}) {
  ensureStyle();
  const S = state || loadState() || { pets: [], dex: { forms: {}, rarities: [] } };
  const persist = () => { if (save) save(); else if (!state) saveState(S); };
  syncDex(S);
  persist();

  let artFilter = "all", modeFilter = "all"; // all | found | locked

  function openDetail(item) {
    const rec = S.dex?.forms?.[item.key];
    const unlocked = !!rec;
    const bg = document.createElement("div");
    bg.className = "dx-modal-bg";
    let view = "";
    const drawModal = () => {
      const src = `${basePath}assets/mon/${item.art}_${item.form}${view ? "_" + view : ""}.webp`;
      bg.innerHTML = `<div class="dx-modal">
        <div style="font-size:12px;font-weight:800;color:#6c57a3">${item.artIcon} ${item.artName} · ${item.badge}</div>
        <img class="dx-big-img ${unlocked ? "" : "locked"}" src="${src}" alt="">
        <b style="font-size:20px;color:#2f2052">${unlocked ? `${item.artName} (${item.title})` : "??? ร่างปริศนา"}</b>
        ${unlocked ? `
          <div class="dx-views">
            <button class="dx-tab ${view === "" ? "on" : ""}" data-v="">หน้า</button>
            <button class="dx-tab ${view === "side" ? "on" : ""}" data-v="side">ข้าง</button>
            <button class="dx-tab ${view === "back" ? "on" : ""}" data-v="back">หลัง</button>
          </div>
          <p style="margin:0;font-size:13px;color:#524178">${item.lore}</p>
          <div class="dx-hint-box">
            ความหายากที่เคยเจอ: ${(rec.rarities || []).map((id) => ALL_RARITIES.find((r) => r.id === id)?.name || id).join(", ") || "ธรรมดา"}<br>
            สีที่สะสมแล้ว: ${(rec.hues || []).length} เฉดสี
          </div>
        ` : `
          <div class="dx-hint-box">🔒 <b>วิธีปลดล็อก:</b><br>${item.hint}</div>
        `}
        <button class="btn primary block" id="dxClose" type="button">ปิด</button>
      </div>`;
      bg.querySelectorAll("[data-v]").forEach((b) => b.onclick = () => { view = b.dataset.v; sfx("tap"); drawModal(); });
      bg.querySelector("#dxClose").onclick = () => bg.remove();
    };
    bg.onclick = (e) => { if (e.target === bg) bg.remove(); };
    drawModal();
    document.body.appendChild(bg);
  }

  function render() {
    const st = dexStats(S);
    const dex = S.dex || { forms: {}, rarities: [] };
    const list = CATALOG.filter((item) => {
      if (artFilter !== "all" && item.art !== artFilter) return false;
      const has = !!dex.forms[item.key];
      if (modeFilter === "found" && !has) return false;
      if (modeFilter === "locked" && has) return false;
      return true;
    });

    stage.innerHTML = `<div class="dx">
      <div class="dx-hero">
        <div class="dx-hero-top">
          <div class="dx-title">📖 สมุดสะสมน้อง Slipmon</div>
          <div class="dx-pct">สะสมแล้ว ${st.found}/${st.total} ร่าง (${st.pct}%)</div>
        </div>
        <div class="dx-bar"><i style="width:${st.pct}%"></i></div>
        <div class="dx-rars">
          ${ALL_RARITIES.map((r) => `<span class="dx-rar-chip ${(dex.rarities || []).includes(r.id) ? "on" : ""}" style="--rc:${r.color}">${(dex.rarities || []).includes(r.id) ? "✦ " : "🔒 "}${r.name}</span>`).join("")}
        </div>
      </div>
      <div class="dx-filters">
        <div class="dx-tabs">
          <button class="dx-tab ${artFilter === "all" ? "on" : ""}" data-art="all">ทั้งหมด (${st.found}/${st.total})</button>
          ${SPECIES_LIST.map((sp) => `<button class="dx-tab ${artFilter === sp.art ? "on" : ""}" data-art="${sp.art}">${sp.icon} ${sp.name} (${st.byArt[sp.art]}/5)</button>`).join("")}
        </div>
        <div class="dx-tabs">
          <button class="dx-tab ${modeFilter === "all" ? "on" : ""}" data-m="all">ทุกร่าง</button>
          <button class="dx-tab ${modeFilter === "found" ? "on" : ""}" data-m="found">เจอแล้ว</button>
          <button class="dx-tab ${modeFilter === "locked" ? "on" : ""}" data-m="locked">เงาดำ</button>
        </div>
      </div>
      <div class="dx-grid">
        ${list.map((item) => {
          const rec = dex.forms[item.key], unlocked = !!rec;
          const dots = unlocked ? (rec.hues || [0]).slice(0, 5).map((h) => `<span class="dx-dot" style="background:hsl(${h},80%,65%)"></span>`).join("") : "";
          return `<button class="dx-card ${unlocked ? "" : "locked"}" data-k="${item.key}" type="button">
            <span class="dx-badge">${item.badge}</span>
            <div class="dx-img-box">
              <img src="${basePath}${item.sprite}" alt="" loading="lazy">
              ${unlocked ? "" : '<span class="dx-q">?</span>'}
            </div>
            <div class="dx-name">${unlocked ? item.artName : "???"}</div>
            <div class="dx-sub">${unlocked ? item.title : "ร่างปริศนา"}</div>
            <div class="dx-dots">${dots}</div>
          </button>`;
        }).join("")}
      </div>
    </div>`;

    stage.querySelectorAll("[data-art]").forEach((b) => b.onclick = () => { artFilter = b.dataset.art; sfx("tap"); render(); });
    stage.querySelectorAll("[data-m]").forEach((b) => b.onclick = () => { modeFilter = b.dataset.m; sfx("tap"); render(); });
    stage.querySelectorAll(".dx-card").forEach((b) => b.onclick = () => {
      const it = CATALOG.find((c) => c.key === b.dataset.k);
      if (it) { sfx("pop"); openDetail(it); }
    });
  }

  render();
  return () => { document.querySelectorAll(".dx-modal-bg").forEach((m) => m.remove()); };
}
