// Seasonal limited hats, bought with diamonds.
// Each roll gives: a hat model (4 per season, common → legendary), a float 0-1 (like CS skins) that sets its
// condition (FN … BS) and how fresh it looks, and, for low floats, a special effect (flames, flying cards,
// galaxy, lightning …). Lower float = rarer. The rarest effects (float < 0.003) are mythic.

export const LIM_PRICE = 40;            // diamonds per roll

export const WEAR = [
  { max: 0.07, id: "FN", name: "ใหม่เอี่ยม", en: "Factory New" },
  { max: 0.15, id: "MW", name: "ใช้น้อย", en: "Minimal Wear" },
  { max: 0.38, id: "FT", name: "ผ่านการใช้", en: "Field-Tested" },
  { max: 0.45, id: "WW", name: "สึกพอควร", en: "Well-Worn" },
  { max: 1.01, id: "BS", name: "โชกโชน", en: "Battle-Scarred" },
];
export const wearOf = (f) => WEAR.find((w) => f < w.max);

export const TIERS = {
  common: { name: "ธรรมดา", color: "#9aa3b5", w: 55 },
  rare: { name: "หายาก", color: "#3d8bff", w: 28 },
  epic: { name: "เอพิก", color: "#a14dff", w: 13 },
  legendary: { name: "ตำนาน", color: "#ffb020", w: 4 },
  mythic: { name: "มิธิก", color: "#ff3d7f" },
};

// ---------------------------------------------------------------- effects
// kind: flame (drawn on the hat) | fall | rise | orbit | fly | halo | bolt
export const EFFECTS = [
  { id: "flame_blue", tier: "mythic", name: "ไฟน้ำเงิน", kind: "flame", c1: "#c9f6ff", c2: "#2f7bff" },
  { id: "galaxy", tier: "mythic", name: "วงแหวนกาแล็กซี", kind: "orbit", glyph: "✦", n: 10, colors: ["#fff6a8", "#b9a6ff", "#7fd0ff"] },
  { id: "gold_cards", tier: "mythic", name: "ไพ่ทองคำ", kind: "fly", card: "gold", n: 7 },
  { id: "cards", tier: "legendary", name: "ไพ่บิน", kind: "fly", card: "white", n: 7 },
  { id: "lightning", tier: "legendary", name: "สายฟ้า", kind: "bolt", n: 3, colors: ["#fff38a", "#9fe6ff"] },
  { id: "rainbow", tier: "legendary", name: "รัศมีสายรุ้ง", kind: "halo" },
  { id: "flame_purple", tier: "legendary", name: "ไฟม่วง", kind: "flame", c1: "#ffd9ff", c2: "#9b3cff" },
  { id: "butterflies", tier: "epic", name: "ผีเสื้อ", kind: "fly", glyph: "🦋", n: 4 },
  { id: "notes", tier: "epic", name: "ตัวโน้ต", kind: "rise", glyph: ["♪", "♫", "♬"], n: 7, colors: ["#ff6fb5", "#7a6cff", "#2fc6a8"] },
  { id: "crystals", tier: "epic", name: "คริสตัลวน", kind: "orbit", glyph: "◆", n: 6, colors: ["#9fe6ff", "#d6b8ff", "#ffffff"] },
  { id: "flame_green", tier: "epic", name: "ไฟเขียว", kind: "flame", c1: "#eaffd6", c2: "#2fcf5a" },
  { id: "hearts", tier: "rare", name: "หัวใจลอย", kind: "rise", glyph: "♥", n: 7, colors: ["#ff5c8a", "#ff8fb1", "#ff3d6e"] },
  { id: "sparkles", tier: "rare", name: "ประกายวิบวับ", kind: "rise", glyph: ["✦", "✧", "✨"], n: 8, colors: ["#ffe066", "#ffffff", "#ffd1f0"] },
  { id: "bubbles", tier: "rare", name: "ฟองสบู่", kind: "rise", bubble: true, n: 8 },
  { id: "flame_pink", tier: "rare", name: "ไฟชมพู", kind: "flame", c1: "#ffe3f0", c2: "#ff4fa0" },
  { id: "flame_orange", tier: "common", name: "ไฟส้ม", kind: "flame", c1: "#fff1b8", c2: "#ff7a1a" },
  { id: "snow", tier: "common", name: "หิมะโปรย", kind: "fall", glyph: "❄", n: 8, colors: ["#ffffff", "#d8f1ff"] },
  { id: "petals", tier: "common", name: "กลีบซากุระ", kind: "fall", petal: true, n: 8 },
  { id: "coins", tier: "common", name: "เหรียญร่วง", kind: "fall", coin: true, n: 6 },
];
// float < max → that tier's effects (one picked at random). Above 0.30: no effect.
export const FX_TIERS = [
  { max: 0.003, tier: "mythic", odds: "0.3%" },
  { max: 0.012, tier: "legendary", odds: "0.9%" },
  { max: 0.045, tier: "epic", odds: "3.3%" },
  { max: 0.13, tier: "rare", odds: "8.5%" },
  { max: 0.3, tier: "common", odds: "17%" },
];
export const effect = (id) => EFFECTS.find((e) => e.id === id) || null;
export function rollEffect(f, rnd = Math.random) {
  const t = FX_TIERS.find((x) => f < x.max); if (!t) return null;
  const pool = EFFECTS.filter((e) => e.tier === t.tier);
  return pool[Math.floor(rnd() * pool.length) % pool.length].id;
}
// legacy items (before effects existed) only had flames, decided by float
const LEGACY = [[0.005, "flame_blue"], [0.02, "flame_purple"], [0.06, "flame_green"], [0.15, "flame_pink"], [0.3, "flame_orange"]];
export const fxOf = (item) => (item.fx !== undefined ? effect(item.fx) : effect((LEGACY.find(([m]) => item.float < m) || [])[1]));
export const flameOf = (f) => { const e = fxOf({ float: f }); return e ? { ...e, name: e.name } : null; };

// ---------------------------------------------------------------- hats
const G = (id, a, b, x2 = 0, y2 = 1) => `<linearGradient id="${id}" x1="0" y1="0" x2="${x2}" y2="${y2}"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient>`;
const OL = `stroke="#3a2a4a" stroke-width="2" stroke-linejoin="round"`;
const shine = (d) => `<path d="${d}" stroke="#fff" stroke-width="3" fill="none" stroke-linecap="round" opacity=".7"/>`;
const gem = (x, y, r, c, id) => `<g><circle cx="${x}" cy="${y}" r="${r}" fill="url(#${id})" ${OL} stroke-width="1.4"/><circle cx="${x - r * .35}" cy="${y - r * .35}" r="${r * .3}" fill="#fff" opacity=".85"/></g>`;

// each hat: svg(colours{m,t,a, m2,t2}, id) inside viewBox 0 0 100 66 (may rise above 0)
export const HATS = {
  // ---- winter
  winter: { season: "winter", tier: "common", name: "หมวกไหมพรมหิมะ", main: "#5ab0ff", trim: "#ffffff", acc: "#ffffff",
    svg: (c, i) => `<defs>${G(i + "m", c.m, c.m2)}${G(i + "t", c.t, c.t2)}</defs>
      <path d="M20 52 Q17 16 50 12 Q83 16 80 52 Z" fill="url(#${i}m)" ${OL}/>
      ${[30, 40, 50, 60, 70].map((x) => `<path d="M${x} 50 Q${x + (x - 50) * .1} 32 ${50 + (x - 50) * .55} 17" stroke="rgba(0,0,0,.14)" stroke-width="2.4" fill="none"/>`).join("")}
      <rect x="13" y="46" width="74" height="16" rx="8" fill="url(#${i}t)" ${OL}/>
      ${[19, 27, 35, 43, 51, 59, 67, 75].map((x) => `<path d="M${x} 49 l3 5 l3 -5 M${x} 55 l3 5 l3 -5" stroke="rgba(90,120,170,.35)" stroke-width="1.5" fill="none"/>`).join("")}
      <g>${[0, 60, 120, 180, 240, 300].map((a) => `<circle cx="${50 + 6 * Math.cos(a * Math.PI / 180)}" cy="${10 + 6 * Math.sin(a * Math.PI / 180)}" r="6" fill="${c.a}" ${OL} stroke-width="1.2"/>`).join("")}<circle cx="50" cy="10" r="7" fill="${c.a}"/></g>
      ${shine("M28 30 Q34 20 44 17")}` },
  reindeer: { season: "winter", tier: "rare", name: "ที่คาดเขากวางเรนเดียร์", main: "#a8713f", trim: "#d23b3b", acc: "#ffd34d",
    svg: (c, i) => `<defs>${G(i + "m", c.m, c.m2)}${G(i + "g", "#fff7c2", c.a)}</defs>
      ${[-1, 1].map((s) => `<path transform="translate(${50 + s * 22} 46) scale(${s} 1)" d="M0 0 Q-2 -18 6 -34 M2 -14 Q12 -16 18 -26 M4 -26 Q-6 -30 -8 -40 M5 -32 Q12 -38 12 -46" stroke="url(#${i}m)" stroke-width="7" stroke-linecap="round" fill="none"/>
        <path transform="translate(${50 + s * 22} 46) scale(${s} 1)" d="M0 0 Q-2 -18 6 -34 M2 -14 Q12 -16 18 -26 M4 -26 Q-6 -30 -8 -40 M5 -32 Q12 -38 12 -46" stroke="rgba(255,255,255,.35)" stroke-width="2" stroke-linecap="round" fill="none"/>`).join("")}
      <path d="M14 54 Q50 34 86 54" stroke="${c.t}" stroke-width="9" stroke-linecap="round" fill="none"/><path d="M14 54 Q50 34 86 54" stroke="rgba(255,255,255,.35)" stroke-width="2.5" fill="none" stroke-linecap="round" transform="translate(0 -2)"/>
      <g transform="translate(50 42)"><path d="M-9 -2 Q-14 -10 -6 -9 Q-4 -14 0 -8 Q4 -14 6 -9 Q14 -10 9 -2 Z" fill="#2f9e5a" ${OL} stroke-width="1.2"/>${gem(-4, 1, 3.6, "", i + "g")}${gem(4, 1, 3.6, "", i + "g")}</g>` },
  festive: { season: "winter", tier: "epic", name: "หมวกเทศกาลดาวทอง", main: "#e2334a", trim: "#ffffff", acc: "#ffd34d",
    svg: (c, i) => `<defs>${G(i + "m", c.m, c.m2, 1, 1)}${G(i + "g", "#fff7c2", c.a)}</defs>
      <path d="M22 50 Q30 18 60 8 Q84 4 92 22 Q78 14 66 22 Q78 34 80 50 Z" fill="url(#${i}m)" ${OL}/>
      <path d="M40 46 Q46 26 64 18" stroke="rgba(0,0,0,.12)" stroke-width="5" fill="none" stroke-linecap="round"/>
      <rect x="14" y="44" width="72" height="17" rx="8.5" fill="${c.t}" ${OL}/>
      ${[20, 30, 40, 50, 60, 70, 80].map((x, k) => `<circle cx="${x}" cy="${50 + (k % 2) * 5}" r="3.5" fill="rgba(200,215,240,.6)"/>`).join("")}
      <path transform="translate(92 22)" d="M0 -11 L3 -3.5 L11 -3.5 L4.5 1.5 L7 9.5 L0 4.5 L-7 9.5 L-4.5 1.5 L-11 -3.5 L-3 -3.5 Z" fill="url(#${i}g)" ${OL} stroke-width="1.4"/>
      ${shine("M34 36 Q42 20 58 13")}` },
  ice_crown: { season: "winter", tier: "legendary", name: "มงกุฎน้ำแข็งนิรันดร์", main: "#bfeaff", trim: "#5aa8ff", acc: "#8a5cff",
    svg: (c, i) => `<defs>${G(i + "m", "#ffffff", c.m)}${G(i + "t", c.t, c.t2)}${G(i + "g", "#f1e3ff", c.a)}</defs>
      ${[[22, 30, 6], [36, 14, 7], [50, 0, 8], [64, 14, 7], [78, 30, 6]].map(([x, y, w]) => `<path d="M${x - w} 50 L${x} ${y} L${x + w} 50 Z" fill="url(#${i}m)" ${OL}/><path d="M${x} ${y + 4} L${x - w * .4} 46" stroke="#fff" stroke-width="1.8" opacity=".9"/>`).join("")}
      <path d="M14 48 Q50 40 86 48 L84 60 Q50 53 16 60 Z" fill="url(#${i}t)" ${OL}/>
      ${[24, 37, 63, 76].map((x) => gem(x, 53.5, 3.2, "", i + "g")).join("")}${gem(50, 52, 5, "", i + "g")}
      <path d="M50 0 l1.5 -6 l1.5 6 l6 1.5 l-6 1.5 l-1.5 6 l-1.5 -6 l-6 -1.5 Z" fill="#fff" transform="translate(-1.5 -4)" opacity=".95"/>` },
  // ---- spring
  spring: { season: "spring", tier: "common", name: "หมวกดอกซากุระ", main: "#ff9ccc", trim: "#fff0f6", acc: "#ffd34d",
    svg: (c, i) => `<defs>${G(i + "m", c.m, c.m2)}</defs>
      <ellipse cx="50" cy="54" rx="42" ry="10" fill="${c.t}" ${OL}/>
      <path d="M26 54 Q25 20 50 18 Q75 20 74 54 Z" fill="url(#${i}m)" ${OL}/>
      <path d="M26 46 Q50 52 74 46" stroke="#fff" stroke-width="5" fill="none" opacity=".85"/>
      ${[[36, 32], [52, 24], [64, 36]].map(([x, y]) => `<g transform="translate(${x} ${y})">${[0, 72, 144, 216, 288].map((a) => `<ellipse cx="${5 * Math.cos(a * Math.PI / 180)}" cy="${5 * Math.sin(a * Math.PI / 180)}" rx="4.6" ry="3.6" transform="rotate(${a} ${5 * Math.cos(a * Math.PI / 180)} ${5 * Math.sin(a * Math.PI / 180)})" fill="${c.t}" stroke="#e3779f" stroke-width="1"/>`).join("")}<circle r="2.6" fill="${c.a}"/></g>`).join("")}
      ${shine("M32 36 Q36 26 44 22")}` },
  tulip: { season: "spring", tier: "rare", name: "หมวกกลีบทิวลิป", main: "#ff6b8b", trim: "#5cc96b", acc: "#ffe066",
    svg: (c, i) => `<defs>${G(i + "m", c.m, c.m2)}${G(i + "t", c.t, c.t2)}</defs>
      ${[-26, -10, 10, 26].map((x, k) => `<path d="M${50 + x * .9} 54 Q${50 + x * 1.15} 24 ${50 + x * .55} ${10 + Math.abs(x) * .45} Q${50 + x * .2} 26 ${50 + x * .25} 54 Z" fill="url(#${i}m)" ${OL}/>`).join("")}
      <path d="M33 54 Q50 6 67 54 Z" fill="url(#${i}m)" ${OL}/>
      <path d="M44 48 Q46 26 50 16" stroke="rgba(255,255,255,.5)" stroke-width="3" fill="none" stroke-linecap="round"/>
      <path d="M12 58 Q30 46 50 54 Q70 46 88 58 Q70 64 50 60 Q30 64 12 58 Z" fill="url(#${i}t)" ${OL}/>
      <circle cx="50" cy="8" r="4" fill="${c.a}" ${OL} stroke-width="1.2"/>` },
  flower_crown: { season: "spring", tier: "epic", name: "มงกุฎดอกไม้ป่า", main: "#ffb3d1", trim: "#7fd36b", acc: "#ffe066",
    svg: (c, i) => `<path d="M10 52 Q50 32 90 52" stroke="${c.t}" stroke-width="6" fill="none" stroke-linecap="round"/>
      ${[[16, 46, "#ffffff"], [30, 40, c.m], [50, 36, "#a9c8ff"], [70, 40, c.m], [84, 46, "#ffffff"], [40, 44, "#ffd18a"], [60, 44, "#d9b8ff"]].map(([x, y, col], k) => `<g transform="translate(${x} ${y}) rotate(${k * 23})">
        ${[0, 60, 120, 180, 240, 300].map((a) => `<ellipse cx="${5.6 * Math.cos(a * Math.PI / 180)}" cy="${5.6 * Math.sin(a * Math.PI / 180)}" rx="4.4" ry="3.2" transform="rotate(${a} ${5.6 * Math.cos(a * Math.PI / 180)} ${5.6 * Math.sin(a * Math.PI / 180)})" fill="${col}" stroke="rgba(60,40,70,.55)" stroke-width="1"/>`).join("")}<circle r="3" fill="${c.a}" stroke="rgba(60,40,70,.5)" stroke-width="1"/></g>`).join("")}
      ${[[23, 50], [60, 49], [78, 50]].map(([x, y]) => `<path d="M${x} ${y} q5 -7 11 -2 q-6 4 -11 2" fill="${c.t}" stroke="#3d8a4a" stroke-width="1"/>`).join("")}` },
  fairy_tiara: { season: "spring", tier: "legendary", name: "มงกุฎปีกนางฟ้า", main: "#e9f1ff", trim: "#c0c8e0", acc: "#ff7ac6",
    svg: (c, i) => `<defs>${G(i + "w", "#ffffff", "#bfe6ff", 1, 1)}${G(i + "t", "#ffffff", c.t2)}${G(i + "g", "#ffe1f3", c.a)}</defs>
      ${[-1, 1].map((s) => `<g transform="translate(50 46) scale(${s} 1)"><path d="M10 -2 Q30 -36 46 -22 Q44 -8 14 2 Z" fill="url(#${i}w)" ${OL} stroke-width="1.6" opacity=".92"/><path d="M12 2 Q30 -6 40 4 Q30 14 14 6 Z" fill="url(#${i}w)" ${OL} stroke-width="1.6" opacity=".9"/><path d="M14 -1 Q28 -20 40 -20 M15 3 Q26 2 34 6" stroke="#9fc4ff" stroke-width="1.2" fill="none"/></g>`).join("")}
      <path d="M22 54 L28 40 L36 48 L43 32 L50 22 L57 32 L64 48 L72 40 L78 54 Q50 48 22 54 Z" fill="url(#${i}t)" ${OL}/>
      ${gem(50, 34, 5.4, "", i + "g")}${gem(36, 47, 2.8, "", i + "g")}${gem(64, 47, 2.8, "", i + "g")}
      <path d="M50 22 l1 -5 l1 5 l5 1 l-5 1 l-1 5 l-1 -5 l-5 -1 Z" fill="#fff" transform="translate(-1 -6)"/>` },
  // ---- summer
  summer: { season: "summer", tier: "common", name: "หมวกฟางชายทะเล", main: "#f3cf7a", trim: "#ff6b6b", acc: "#5fd3c6",
    svg: (c, i) => `<defs>${G(i + "m", c.m, c.m2)}</defs>
      <ellipse cx="50" cy="52" rx="47" ry="12" fill="url(#${i}m)" ${OL}/>
      ${[0, 1, 2, 3].map((k) => `<ellipse cx="50" cy="52" rx="${40 - k * 7}" ry="${9 - k * 1.5}" fill="none" stroke="rgba(150,100,30,.28)" stroke-width="1.3"/>`).join("")}
      <path d="M28 52 Q27 20 50 18 Q73 20 72 52 Z" fill="url(#${i}m)" ${OL}/>
      ${[26, 32, 38].map((y) => `<path d="M30 ${y + 4} Q50 ${y} 70 ${y + 4}" stroke="rgba(150,100,30,.25)" stroke-width="1.3" fill="none"/>`).join("")}
      <path d="M28 40 Q50 45 72 40 L72 48 Q50 53 28 48 Z" fill="${c.t}" ${OL} stroke-width="1.6"/>
      <g transform="translate(68 42)">${[0, 72, 144, 216, 288].map((a) => `<ellipse cx="${4 * Math.cos(a * Math.PI / 180)}" cy="${4 * Math.sin(a * Math.PI / 180)}" rx="4" ry="2.8" transform="rotate(${a} ${4 * Math.cos(a * Math.PI / 180)} ${4 * Math.sin(a * Math.PI / 180)})" fill="${c.a}" stroke="rgba(0,0,0,.3)" stroke-width=".8"/>`).join("")}<circle r="2" fill="#ffe066"/></g>
      ${shine("M34 32 Q38 24 46 21")}` },
  captain: { season: "summer", tier: "rare", name: "หมวกกัปตันเรือ", main: "#ffffff", trim: "#1f3b73", acc: "#ffc93c",
    svg: (c, i) => `<defs>${G(i + "m", c.m, c.m2)}${G(i + "t", c.t, c.t2)}${G(i + "g", "#fff3b0", c.a)}</defs>
      <path d="M16 34 Q50 12 84 34 Q86 42 78 44 L22 44 Q14 42 16 34 Z" fill="url(#${i}m)" ${OL}/>
      <rect x="22" y="42" width="56" height="10" rx="3" fill="url(#${i}t)" ${OL}/>
      <path d="M22 52 Q50 64 80 52 Q70 60 50 61 Q30 60 22 52 Z" fill="#132a55" ${OL}/>
      <path d="M26 46 Q50 49 74 46" stroke="url(#${i}g)" stroke-width="2.2" fill="none"/>
      <g transform="translate(50 35)"><path d="M-9 0 Q-6 -8 0 -9 Q6 -8 9 0 Q6 6 0 7 Q-6 6 -9 0 Z" fill="url(#${i}g)" ${OL} stroke-width="1.2"/><path d="M0 -6 V5 M-4 2 Q0 6 4 2 M-3 -3 H3" stroke="#1f3b73" stroke-width="1.4" fill="none" stroke-linecap="round"/></g>
      ${shine("M26 30 Q36 22 48 20")}` },
  pirate: { season: "summer", tier: "epic", name: "หมวกโจรสลัดตัวจิ๋ว", main: "#2b2340", trim: "#ffc93c", acc: "#ffffff",
    svg: (c, i) => `<defs>${G(i + "m", c.m, c.m2)}${G(i + "g", "#fff3b0", c.t)}</defs>
      <path d="M8 46 Q20 30 34 36 Q42 14 50 14 Q58 14 66 36 Q80 30 92 46 Q74 60 50 58 Q26 60 8 46 Z" fill="url(#${i}m)" ${OL}/>
      <path d="M10 46 Q26 56 50 54 Q74 56 90 46" stroke="url(#${i}g)" stroke-width="3" fill="none"/>
      <g transform="translate(50 36)" fill="${c.a}"><circle cy="-2" r="6.5"/><rect x="-4" y="2" width="8" height="5" rx="1.5"/><circle cx="-2.4" cy="-2.5" r="1.7" fill="#2b2340"/><circle cx="2.4" cy="-2.5" r="1.7" fill="#2b2340"/>
        <path d="M-12 8 L12 14 M12 8 L-12 14" stroke="${c.a}" stroke-width="2.6" stroke-linecap="round"/></g>
      <path d="M86 40 Q98 26 90 12 Q84 24 80 40" fill="#ff5c7a" ${OL} stroke-width="1.4"/>
      ${shine("M38 28 Q44 18 50 17")}` },
  sun_crown: { season: "summer", tier: "legendary", name: "มงกุฎสุริยะ", main: "#ffd34d", trim: "#ff8a1f", acc: "#ff3d6e",
    svg: (c, i) => `<defs>${G(i + "m", "#fff6c2", c.m)}${G(i + "t", c.m, c.t)}<radialGradient id="${i}g"><stop offset="0" stop-color="#ffd6e2"/><stop offset="1" stop-color="${c.a}"/></radialGradient></defs>
      ${[...Array(11)].map((_, k) => { const a = (-160 + k * 14) * Math.PI / 180, r1 = 18, r2 = k % 2 ? 36 : 44; return `<path d="M${50 + r1 * Math.cos(a - .09)} ${50 + r1 * Math.sin(a - .09)} L${50 + r2 * Math.cos(a)} ${50 + r2 * Math.sin(a)} L${50 + r1 * Math.cos(a + .09)} ${50 + r1 * Math.sin(a + .09)} Z" fill="url(#${i}m)" stroke="#c77a00" stroke-width=".9" stroke-linejoin="round"/>`; }).join("")}
      <path d="M18 52 Q50 26 82 52 Q50 46 18 52 Z" fill="url(#${i}t)" ${OL}/>
      <circle cx="50" cy="40" r="7" fill="url(#${i}g)" ${OL} stroke-width="1.4"/><circle cx="47.5" cy="37.5" r="2.2" fill="#fff" opacity=".9"/>
      ${[32, 68].map((x) => `<circle cx="${x}" cy="46" r="3" fill="url(#${i}g)" ${OL} stroke-width="1"/>`).join("")}` },
  // ---- autumn
  autumn: { season: "autumn", tier: "common", name: "หมวกแม่มดฟักทอง", main: "#7b4dff", trim: "#ff9a2e", acc: "#ffe14d",
    svg: (c, i) => `<defs>${G(i + "m", c.m, c.m2, 1, 1)}</defs>
      <ellipse cx="50" cy="56" rx="45" ry="9" fill="url(#${i}m)" ${OL}/>
      <path d="M30 56 Q36 30 52 14 Q60 2 72 6 Q62 10 60 22 Q66 40 70 56 Z" fill="url(#${i}m)" ${OL}/>
      <path d="M31 44 Q50 50 69 44 L70 52 Q50 57 30 52 Z" fill="${c.t}" ${OL} stroke-width="1.6"/>
      <rect x="45" y="43" width="10" height="10" rx="2" fill="none" stroke="${c.a}" stroke-width="2.4"/>
      <g transform="translate(64 30)"><circle r="5" fill="${c.t}" ${OL} stroke-width="1.2"/><path d="M0 -5 q1 -3 3 -3" stroke="#3d8a4a" stroke-width="1.6" fill="none"/><path d="M-2 -1 l1 1 M2 -1 l-1 1 M-2 2 q2 1.5 4 0" stroke="#3a2a4a" stroke-width="1" fill="none"/></g>
      ${shine("M40 40 Q44 26 52 18")}` },
  mushroom: { season: "autumn", tier: "rare", name: "หมวกเห็ดป่ามหัศจรรย์", main: "#e8443a", trim: "#fff3e0", acc: "#ffffff",
    svg: (c, i) => `<defs>${G(i + "m", c.m, c.m2)}</defs>
      <path d="M8 52 Q8 14 50 12 Q92 14 92 52 Q72 46 50 48 Q28 46 8 52 Z" fill="url(#${i}m)" ${OL}/>
      ${[[26, 30, 6], [48, 22, 7.5], [70, 30, 6], [38, 42, 4], [62, 42, 4], [84, 44, 3.5], [16, 44, 3.5]].map(([x, y, r]) => `<ellipse cx="${x}" cy="${y}" rx="${r}" ry="${r * .82}" fill="${c.a}" stroke="rgba(0,0,0,.15)" stroke-width="1"/>`).join("")}
      <path d="M12 52 Q50 44 88 52 Q70 60 50 59 Q30 60 12 52 Z" fill="${c.t}" ${OL} stroke-width="1.6"/>
      ${[20, 30, 40, 50, 60, 70, 80].map((x) => `<path d="M${x} 52 L${x + (x - 50) * .02} 57" stroke="rgba(150,100,60,.35)" stroke-width="1.2"/>`).join("")}
      ${shine("M20 34 Q28 20 42 16")}` },
  maple_crown: { season: "autumn", tier: "epic", name: "มงกุฎใบเมเปิล", main: "#ff7a1a", trim: "#b5651d", acc: "#ffd34d",
    svg: (c, i) => `<defs>${G(i + "m", c.a, c.m)}${G(i + "r", "#ff4d3d", "#b81f1f")}</defs>
      <path d="M12 54 Q50 40 88 54" stroke="${c.t}" stroke-width="5.5" fill="none" stroke-linecap="round"/>
      ${[[18, 48, -40, "m"], [33, 40, -18, "r"], [50, 34, 0, "m"], [67, 40, 18, "r"], [82, 48, 40, "m"]].map(([x, y, r, g]) => `<path transform="translate(${x} ${y}) rotate(${r}) scale(${x === 50 ? 1.25 : 1})" d="M0 8 L0 2 L-7 4 L-5 0 L-10 -4 L-5 -4 L-7 -9 L-2 -6 L0 -12 L2 -6 L7 -9 L5 -4 L10 -4 L5 0 L7 4 L0 2" fill="url(#${i}${g})" ${OL} stroke-width="1.3"/>`).join("")}
      ${[25, 42, 58, 75].map((x) => `<circle cx="${x}" cy="${49 - Math.abs(x - 50) * -0.12}" r="2.4" fill="#8a3b12"/>`).join("")}` },
  tophat: { season: "autumn", tier: "legendary", name: "หมวกนักมายากลราชันย์", main: "#241b3a", trim: "#d4a418", acc: "#e8334a",
    svg: (c, i) => `<defs>${G(i + "m", c.m2, c.m, 1, 0)}${G(i + "g", "#fff2b0", c.t)}</defs>
      <path d="M30 50 L32 8 Q50 3 68 8 L70 50 Z" fill="url(#${i}m)" ${OL}/>
      <ellipse cx="50" cy="8" rx="18" ry="4.5" fill="#3a2d58" ${OL}/>
      <path d="M31 38 Q50 42 69 38 L70 47 Q50 51 30 47 Z" fill="${c.a}" ${OL} stroke-width="1.6"/>
      <path d="M31 38 Q50 42 69 38" stroke="url(#${i}g)" stroke-width="2" fill="none"/>
      <ellipse cx="50" cy="53" rx="34" ry="8" fill="url(#${i}m)" ${OL}/>
      <g transform="translate(66 30) rotate(18)"><rect x="-6" y="-9" width="12" height="17" rx="2" fill="#fff" ${OL} stroke-width="1.2"/><text x="0" y="3" font-size="9" text-anchor="middle" fill="#e8334a" font-family="serif">♥</text></g>
      <path d="M36 12 L37 34" stroke="rgba(255,255,255,.28)" stroke-width="3" stroke-linecap="round"/>
      ${[[24, 16], [80, 20], [76, 4]].map(([x, y]) => `<path transform="translate(${x} ${y})" d="M0 -4 L1 -1 L4 0 L1 1 L0 4 L-1 1 L-4 0 L-1 -1 Z" fill="url(#${i}g)"/>`).join("")}` },
};
export const SEASONS = { winter: { name: "ฤดูหนาว", months: [12, 1, 2] }, spring: { name: "ฤดูซากุระ", months: [3, 4, 5] }, summer: { name: "ฤดูร้อน", months: [6, 7, 8] }, autumn: { name: "ฤดูใบไม้ร่วง", months: [9, 10, 11] } };
export const hatsOf = (season) => Object.entries(HATS).filter(([, h]) => h.season === season).map(([id, h]) => ({ id, ...h }));
export function seasonOf(now = Date.now()) {
  const d = new Date(now), m = d.getMonth() + 1, y = d.getFullYear();
  const id = Object.keys(SEASONS).find((k) => SEASONS[k].months.includes(m));
  const [first, , last] = SEASONS[id].months;
  const end = new Date(last < first ? (m >= first ? y + 1 : y) : y, last, 1).getTime();   // ends after its 3rd month
  return { id, season: SEASONS[id].name, end, hats: hatsOf(id) };
}
export function rollModel(season, rnd = Math.random) {
  const list = hatsOf(season), tot = list.reduce((a, h) => a + TIERS[h.tier].w, 0);
  let r = rnd() * tot;
  for (const h of list) { r -= TIERS[h.tier].w; if (r < 0) return h.id; }
  return list[0].id;
}

// fresh colours at float 0 → faded, greyish at float 1
function fade(hex, f) {
  const n = parseInt(hex.slice(1), 16), r = n >> 16, g = (n >> 8) & 255, b = n & 255;
  const grey = (r + g + b) / 3, k = Math.min(0.7, f * 0.85), dark = 1 - f * 0.22;
  const mix = (c) => Math.round((c + (grey - c) * k) * dark);
  return `rgb(${mix(r)},${mix(g)},${mix(b)})`;
}
const darker = (rgb) => rgb.replace(/\d+/g, (v) => Math.round(v * 0.72));

/** SVG markup (viewBox 0 0 100 66) for one limited hat instance (flame effects are drawn here too). */
export function limSVG(item, uid = item.uid) {
  const h = HATS[item.base] || HATS.winter, f = item.float, fx = fxOf(item), id = "h" + String(uid).replace(/\W/g, "");
  const m = fade(h.main, f), t = fade(h.trim, f * 0.8), a = fade(h.acc, f * 0.6);
  const c = { m, t, a, m2: darker(m), t2: darker(t) };
  const scratches = f > 0.15 ? [...Array(Math.round(f * 9))].map((_, i) => `<path d="M${24 + ((i * 37) % 50)} ${22 + ((i * 23) % 28)} l${6 + (i % 3) * 3} ${i % 2 ? 3 : -3}" stroke="rgba(60,40,40,.35)" stroke-width="1.5" stroke-linecap="round"/>`).join("") : "";
  // Factory New: a few soft twinkles on the hat (no sweeping strip)
  const star = (x, y, r, d) => `<path class="lim-twinkle" style="animation-delay:-${d}s;transform-origin:${x}px ${y}px" d="M${x} ${y - r} Q${x} ${y} ${x + r} ${y} Q${x} ${y} ${x} ${y + r} Q${x} ${y} ${x - r} ${y} Q${x} ${y} ${x} ${y - r} Z" fill="#fff"/>`;
  const gleam = f < 0.07 ? `<g>${star(34, 30, 4.5, 0)}${star(62, 22, 3.5, 0.9)}${star(72, 44, 3, 1.7)}</g>` : "";
  let flame = "";
  if (fx?.kind === "flame") {
    const tongues = [[20, 12, 0], [35, 20, 0.35], [50, 26, 0.1], [65, 20, 0.5], [80, 12, 0.2]];
    flame = `<defs><linearGradient id="${id}fg" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="${fx.c2}"/><stop offset=".55" stop-color="${fx.c2}" stop-opacity=".85"/><stop offset="1" stop-color="${fx.c1}" stop-opacity="0"/></linearGradient>
      <filter id="${id}fb" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="3"/></filter></defs>
      <g class="lim-flame" filter="url(#${id}fb)" opacity=".6">${tongues.map(([x, hh, d]) => `<path style="animation-delay:-${d}s" d="M${x - 11} 40 Q${x - 13} ${30 - hh / 2} ${x} ${12 - hh} Q${x + 13} ${30 - hh / 2} ${x + 11} 40 Z" fill="${fx.c2}"/>`).join("")}</g>
      <g class="lim-flame" opacity=".75">${tongues.map(([x, hh, d]) => `<path style="animation-delay:-${d + 0.15}s" d="M${x - 7} 38 Q${x - 8} ${28 - hh / 2} ${x} ${16 - hh} Q${x + 8} ${28 - hh / 2} ${x + 7} 38 Z" fill="url(#${id}fg)"/>`).join("")}</g>
      <g class="lim-embers">${[30, 44, 58, 70].map((x, k) => `<circle cx="${x}" cy="10" r="1.6" fill="${fx.c1}" style="animation-delay:-${k * 0.4}s"/>`).join("")}</g>`;
  }
  return `${flame}<g clip-path="none">${h.svg(c, id)}</g>${gleam}${scratches}`;
}

/** Particle layer around the monster for non-flame effects. */
export function auraHTML(item) {
  const fx = fxOf(item); if (!fx || fx.kind === "flame") return "";
  const pick = (arr, k) => Array.isArray(arr) ? arr[k % arr.length] : arr;
  const parts = [...Array(fx.n || 0)].map((_, k) => {
    const st = `--k:${k};--n:${fx.n};--d:${(k * 0.37) % 2.6}s;--x:${(k * 37) % 100}%;--c:${pick(fx.colors || ["#fff"], k)}`;
    if (fx.card) { const suit = ["♠", "♥", "♦", "♣"][k % 4], red = k % 4 === 1 || k % 4 === 2; return `<span class="pt card ${fx.card}" style="${st}"><b style="color:${fx.card === "gold" ? "#7a4b00" : red ? "#e8334a" : "#1d1730"}">${["A", "K", "Q", "J", "7"][k % 5]}${suit}</b></span>`; }
    if (fx.bubble) return `<span class="pt bubble" style="${st}"></span>`;
    if (fx.petal) return `<span class="pt petal" style="${st}"></span>`;
    if (fx.coin) return `<span class="pt coin-p" style="${st}"></span>`;
    return `<span class="pt glyph" style="${st}">${pick(fx.glyph, k)}</span>`;
  }).join("");
  if (fx.kind === "halo") return `<div class="aura aura-halo" aria-hidden="true"><span class="halo-ring"></span></div>`;
  if (fx.kind === "bolt") return `<div class="aura aura-bolt" aria-hidden="true">${[0, 1, 2].map((k) => `<svg class="bolt" style="--k:${k};--c:${fx.colors[k % 2]}" viewBox="0 0 20 40"><path d="M12 0 L2 22 L9 22 L6 40 L18 14 L11 14 Z"/></svg>`).join("")}</div>`;
  return `<div class="aura aura-${fx.kind} aura-${fx.id}" aria-hidden="true">${parts}</div>`;
}

export const limLabel = (item) => { const fx = fxOf(item); return `${wearOf(item.float).id} · ${item.float.toFixed(4)}${fx ? " · " + fx.name : ""}`; };
