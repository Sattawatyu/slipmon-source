// Wearable props: bought once in the shop, then put on any monster (one per slot).
// Drawn as SVG over the sprite; rig.js feeds --lx/--ly so they follow the head when it turns.
const O = 'stroke="#3a2a4a" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"';
export const PROPS = [
  { id: "glasses", slot: "face", name: "แว่นกลมเด็กเนิร์ด", icon: "👓", price: 120,
    svg: `<g ${O} fill="rgba(200,230,255,.35)"><circle cx="30" cy="20" r="13"/><circle cx="70" cy="20" r="13"/><path d="M43 19 Q50 14 57 19" fill="none"/></g><path d="M23 13 l6 -3" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".8"/>` },
  { id: "shades", slot: "face", name: "แว่นกันแดดเท่ๆ", icon: "🕶️", price: 150,
    svg: `<g ${O} fill="#2b2240"><path d="M14 12 h30 q2 18 -14 18 q-16 0 -16 -18z"/><path d="M56 12 h30 q0 18 -16 18 q-16 0 -14 -18z"/><path d="M44 15 h12" fill="none"/></g><path d="M20 16 l8 -1 M62 16 l8 -1" stroke="#9fe0ff" stroke-width="3" stroke-linecap="round"/>` },
  { id: "heartgl", slot: "face", name: "แว่นหัวใจ", icon: "💗", price: 160,
    svg: `<g ${O} fill="#ff6fa8"><path d="M30 32 C14 22 14 8 23 8 C27 8 30 12 30 12 C30 12 33 8 37 8 C46 8 46 22 30 32Z"/><path d="M70 32 C54 22 54 8 63 8 C67 8 70 12 70 12 C70 12 73 8 77 8 C86 8 86 22 70 32Z"/><path d="M42 16 h16" fill="none"/></g>` },
  { id: "stargl", slot: "face", name: "แว่นดาวป๊อปสตาร์", icon: "⭐", price: 180,
    svg: `<g ${O} fill="#ffd84d"><path d="M30 4 l5 9 10 1 -7 7 2 10 -10 -5 -10 5 2 -10 -7 -7 10 -1z"/><path d="M70 4 l5 9 10 1 -7 7 2 10 -10 -5 -10 5 2 -10 -7 -7 10 -1z"/><path d="M44 17 h12" fill="none"/></g>` },
  { id: "tophat", slot: "head", name: "หมวกทรงสูงสุภาพบุรุษ", icon: "🎩", price: 200,
    svg: `<g ${O}><path d="M30 8 h40 v40 h-40z" fill="#3b2f5c"/><path d="M30 38 h40 v8 h-40z" fill="#ff7eb6"/><ellipse cx="50" cy="50" rx="34" ry="8" fill="#3b2f5c"/></g>` },
  { id: "beret", slot: "head", name: "หมวกเบเร่ต์ศิลปิน", icon: "🎨", price: 140,
    svg: `<g ${O}><ellipse cx="50" cy="40" rx="36" ry="15" fill="#ff6b7d"/><path d="M48 25 q2 -9 6 -10" fill="none"/></g>` },
  { id: "crown", slot: "head", name: "มงกุฎราชา", icon: "👑", price: 350,
    svg: `<g ${O}><path d="M16 50 L20 18 L36 34 L50 10 L64 34 L80 18 L84 50Z" fill="#ffd24a"/><circle cx="50" cy="38" r="5" fill="#ff5e7e"/><circle cx="30" cy="42" r="3.5" fill="#6ec6ff"/><circle cx="70" cy="42" r="3.5" fill="#7ee0b5"/></g>` },
  { id: "witch", slot: "head", name: "หมวกแม่มดน้อย", icon: "🧙", price: 260,
    svg: `<g ${O}><path d="M52 2 Q40 22 30 44 h40 Q62 20 70 14 Q60 6 52 2Z" fill="#6c4bd8"/><ellipse cx="50" cy="46" rx="38" ry="8" fill="#6c4bd8"/><path d="M32 40 h36" stroke="#ffd24a" stroke-width="5"/><path d="M58 22 l2 4 4 0 -3 3 1 4 -4 -2 -4 2 1 -4 -3 -3 4 0z" fill="#ffd24a" stroke-width="1.2"/></g>` },
  { id: "party", slot: "head", name: "หมวกปาร์ตี้", icon: "🥳", price: 110,
    svg: `<g ${O}><path d="M50 2 L30 48 h40z" fill="#7cc8ff"/><path d="M42 20 l12 6 M36 34 l22 8" stroke="#ff7eb6" stroke-width="5"/><circle cx="50" cy="4" r="6" fill="#ffd24a"/></g>` },
  { id: "flowers", slot: "head", name: "มงกุฎดอกไม้", icon: "💐", price: 190,
    svg: `<g ${O} stroke-width="1.8">${[14, 30, 50, 70, 86].map((x, i) => `<circle cx="${x}" cy="${40 - (i === 2 ? 6 : i % 2 ? 3 : 0)}" r="9" fill="${["#ffb3d1", "#fff3a8", "#ff8fc8", "#fff3a8", "#ffb3d1"][i]}"/><circle cx="${x}" cy="${40 - (i === 2 ? 6 : i % 2 ? 3 : 0)}" r="3" fill="#ffb347"/>`).join("")}</g>` },
  { id: "headphones", slot: "head", name: "หูฟังเกมเมอร์", icon: "🎧", price: 240, dy: 0.08,
    svg: `<g ${O}><path d="M12 52 Q12 6 50 6 Q88 6 88 52" fill="none" stroke-width="7" stroke="#3a2a4a"/><path d="M12 52 Q12 6 50 6 Q88 6 88 52" fill="none" stroke-width="3.5" stroke="#b39dff"/><rect x="4" y="40" width="16" height="24" rx="7" fill="#b39dff"/><rect x="80" y="40" width="16" height="24" rx="7" fill="#b39dff"/></g>` },
  { id: "scarf", slot: "neck", name: "ผ้าพันคออุ่นๆ", icon: "🧣", price: 130,
    svg: `<g ${O}><path d="M14 10 Q50 26 86 10 L84 24 Q50 40 16 24Z" fill="#ff6b7d"/><path d="M62 26 l6 26 l12 -4 l-6 -24" fill="#ff6b7d"/><path d="M24 18 l4 10 M40 22 l2 10 M58 22 l-1 10 M74 18 l-3 10" stroke="#fff" stroke-width="2" opacity=".7"/></g>` },
  { id: "bowtie", slot: "neck", name: "โบว์ไทหรูหรา", icon: "🎀", price: 100,
    svg: `<g ${O}><path d="M50 18 L24 6 Q18 18 24 30Z" fill="#7c6cff"/><path d="M50 18 L76 6 Q82 18 76 30Z" fill="#7c6cff"/><circle cx="50" cy="18" r="6" fill="#b39dff"/></g>` },
  { id: "bell", slot: "neck", name: "กระดิ่งแมวน้อย", icon: "🔔", price: 90,
    svg: `<g ${O}><path d="M18 8 Q50 20 82 8" fill="none" stroke-width="6" stroke="#ff6b7d"/><circle cx="50" cy="26" r="11" fill="#ffd24a"/><path d="M42 28 h16" stroke-width="1.6"/><circle cx="50" cy="31" r="2" fill="#3a2a4a"/></g>` },
  // quest-only (exclusive: never in the shop)
  { id: "piggy_hat", slot: "head", name: "หมวกหมูออมสิน", icon: "🐷", price: 0, exclusive: true,
    svg: `<g ${O}><ellipse cx="50" cy="38" rx="30" ry="18" fill="#ffb3cf"/><path d="M27 26 L22 10 L38 20Z M73 26 L78 10 L62 20Z" fill="#ff8fb8"/><rect x="42" y="22" width="16" height="4" rx="2" fill="#7a3b5a"/><ellipse cx="50" cy="43" rx="10" ry="7" fill="#ff8fb8"/><circle cx="46.5" cy="43" r="1.8" fill="#7a3b5a"/><circle cx="53.5" cy="43" r="1.8" fill="#7a3b5a"/><circle cx="38" cy="35" r="2.2" fill="#3a2a4a"/><circle cx="62" cy="35" r="2.2" fill="#3a2a4a"/></g><circle cx="76" cy="18" r="6" fill="#ffd24a" stroke="#b8860b" stroke-width="1.6"/><text x="76" y="21" font-size="8" text-anchor="middle" fill="#8a5a00" font-weight="700">฿</text>` },
  { id: "saver_crown", slot: "head", name: "มงกุฎนักออมทองคำ", icon: "👑", price: 0, exclusive: true,
    svg: `<defs><linearGradient id="svc" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff3a8"/><stop offset=".5" stop-color="#ffcf3f"/><stop offset="1" stop-color="#d99a00"/></linearGradient></defs><g ${O}><path d="M14 52 L18 16 L34 32 L42 8 L50 26 L58 8 L66 32 L82 16 L86 52Z" fill="url(#svc)"/><path d="M14 52 h72 v-8 h-72z" fill="#c98a00"/></g><circle cx="50" cy="40" r="6" fill="#6ee7a8" stroke="#2f8f5f" stroke-width="1.6"/><circle cx="30" cy="42" r="3.5" fill="#ff6b8a"/><circle cx="70" cy="42" r="3.5" fill="#6ec6ff"/><circle cx="18" cy="16" r="3" fill="#fff6c2"/><circle cx="82" cy="16" r="3" fill="#fff6c2"/><circle cx="42" cy="8" r="3" fill="#fff6c2"/><circle cx="58" cy="8" r="3" fill="#fff6c2"/><path d="M24 30 l3 -6" stroke="#fff" stroke-width="2.5" stroke-linecap="round" opacity=".8"/>` },
  // weekly-challenge exclusives
  { id: "matcha_hat", slot: "head", name: "หมวกถ้วยมัทฉะ", icon: "🍵", price: 0, exclusive: true,
    svg: `<g ${O}><path d="M24 22 h52 l-5 28 q-21 7 -42 0z" fill="#fff8ec"/><path d="M74 28 q14 0 12 10 q-2 9 -14 8" fill="none" stroke-width="5"/><ellipse cx="50" cy="22" rx="26" ry="7" fill="#7fd17b"/><path d="M38 14 q2 -6 0 -10 M50 12 q2 -6 0 -10 M62 14 q2 -6 0 -10" fill="none" stroke="#a6e6a2" stroke-width="2.4"/></g><circle cx="43" cy="36" r="2.2" fill="#3a2a4a"/><circle cx="57" cy="36" r="2.2" fill="#3a2a4a"/><path d="M47 40 q3 3 6 0" fill="none" stroke="#3a2a4a" stroke-width="2" stroke-linecap="round"/>` },
  { id: "leaf_wreath", slot: "head", name: "มงกุฎใบไม้สายประหยัด", icon: "🌿", price: 0, exclusive: true,
    svg: `<g ${O} stroke-width="1.8"><path d="M18 46 Q50 28 82 46" fill="none" stroke="#4ca862" stroke-width="4"/><ellipse cx="22" cy="40" rx="11" ry="6" transform="rotate(-24 22 40)" fill="#7ee098"/><ellipse cx="38" cy="34" rx="11" ry="6" transform="rotate(-12 38 34)" fill="#59c97a"/><ellipse cx="62" cy="34" rx="11" ry="6" transform="rotate(12 62 34)" fill="#59c97a"/><ellipse cx="78" cy="40" rx="11" ry="6" transform="rotate(24 78 40)" fill="#7ee098"/><circle cx="50" cy="32" r="7" fill="#ffd84d"/><circle cx="50" cy="32" r="3" fill="#ff8f3c"/></g>` },
  { id: "saver_monocle", slot: "face", name: "แว่นตานักออมทองคำ", icon: "🧐", price: 0, exclusive: true,
    svg: `<g ${O}><circle cx="70" cy="19" r="13" fill="rgba(255,240,175,.38)" stroke="#d99a00" stroke-width="3.2"/><path d="M83 22 q6 8 4 14" fill="none" stroke="#d99a00" stroke-width="2.2" stroke-dasharray="3 2"/><path d="M63 13 l6 -3" stroke="#fff" stroke-width="2.8" stroke-linecap="round" opacity=".85"/></g>` },
  { id: "chef_beret", slot: "head", name: "หมวกเชฟทำกินเอง", icon: "👨‍🍳", price: 0, exclusive: true,
    svg: `<g ${O}><path d="M26 38 Q16 18 34 16 Q42 4 50 10 Q58 4 66 16 Q84 18 74 38 Z" fill="#ffffff"/><rect x="26" y="36" width="48" height="14" rx="5" fill="#fff3e0"/><path d="M28 43 h44" stroke="#ff7eb6" stroke-width="3.5"/></g>` },
  { id: "gold_scarf", slot: "neck", name: "ผ้าพันคอนักออมทองคำ", icon: "🧣", price: 0, exclusive: true,
    svg: `<g ${O}><path d="M14 10 Q50 26 86 10 L84 24 Q50 40 16 24Z" fill="#ffd24a"/><path d="M60 25 l7 26 l13 -4 l-7 -24" fill="#ffb82e"/><circle cx="50" cy="24" r="7" fill="#fff3a8" stroke="#c98a00" stroke-width="2"/><text x="50" y="27" font-size="8" text-anchor="middle" fill="#8a5a00" font-weight="800">฿</text></g>` },
];
export const prop = (id) => PROPS.find((x) => x.id === id);
export const SLOTS = { head: "หัว", face: "หน้า", neck: "คอ" };

// Per-form face/head/neck positions (fraction of sprite box): [fx, fy, ey, ny, w, sx, sy, bx, by]
const FIT = {
  puffu:   [0.485, -0.01, 0.44, 0.62, 0.44, 0.38, -0.01, 0.50, -0.01],
  mochiri: [0.485,  0.01, 0.43, 0.63, 0.42, 0.39,  0.00, 0.50,  0.00],
  leafin:  [0.432,  0.08, 0.47, 0.64, 0.42, 0.40,  0.05, 0.50,  0.08],
  embee:   [0.435,  0.01, 0.42, 0.63, 0.43, 0.38,  0.02, 0.48,  0.01],
  gemmy:   [0.450, -0.01, 0.42, 0.65, 0.48, 0.39, -0.02, 0.49, -0.01],
  nocto:   [0.492,  0.04, 0.42, 0.64, 0.44, 0.41,  0.02, 0.49,  0.04],
};
const FORM_FIT = {
  puffu_baby:    [0.465, -0.01, 0.47, 0.62, 0.44, 0.40, -0.01, 0.50, -0.01],
  puffu_good2:   [0.485, -0.015, 0.42, 0.62, 0.44, 0.37, -0.02, 0.50, -0.015],
  puffu_evil2:   [0.485, -0.02, 0.43, 0.62, 0.44, 0.37, -0.01, 0.50, -0.02],
  puffu_good3:   [0.500,  0.01, 0.43, 0.62, 0.44, 0.37,  0.01, 0.50,  0.01],
  puffu_evil3:   [0.495,  0.02, 0.45, 0.62, 0.44, 0.38,  0.01, 0.50,  0.02],

  mochiri_baby:  [0.475,  0.03, 0.48, 0.63, 0.42, 0.40,  0.00, 0.50,  0.00],
  mochiri_good2: [0.475,  0.00, 0.40, 0.63, 0.42, 0.39, -0.01, 0.50, -0.01],
  mochiri_evil2: [0.485, -0.01, 0.42, 0.63, 0.42, 0.39, -0.01, 0.50, -0.01],
  mochiri_good3: [0.490,  0.06, 0.45, 0.63, 0.42, 0.37,  0.05, 0.50,  0.05],
  mochiri_evil3: [0.505,  0.00, 0.42, 0.63, 0.42, 0.39,  0.00, 0.50,  0.01],

  leafin_baby:   [0.425,  0.11, 0.53, 0.66, 0.42, 0.41,  0.08, 0.50,  0.11],
  leafin_good2:  [0.435,  0.08, 0.47, 0.64, 0.42, 0.40,  0.05, 0.50,  0.08],
  leafin_evil2:  [0.435,  0.09, 0.47, 0.64, 0.42, 0.40,  0.05, 0.50,  0.08],
  leafin_good3:  [0.440,  0.08, 0.47, 0.64, 0.42, 0.40,  0.04, 0.50,  0.08],
  leafin_evil3:  [0.425,  0.07, 0.47, 0.64, 0.42, 0.40,  0.04, 0.50,  0.07],

  embee_baby:    [0.425,  0.01, 0.43, 0.63, 0.43, 0.38,  0.01, 0.46,  0.01],
  embee_good2:   [0.440,  0.01, 0.42, 0.63, 0.43, 0.38,  0.02, 0.47,  0.01],
  embee_evil2:   [0.425,  0.01, 0.42, 0.63, 0.43, 0.38,  0.02, 0.46,  0.01],
  embee_good3:   [0.460,  0.01, 0.40, 0.63, 0.43, 0.38,  0.02, 0.50,  0.01],
  embee_evil3:   [0.435,  0.01, 0.43, 0.63, 0.43, 0.39,  0.02, 0.50,  0.01],

  gemmy_baby:    [0.420, -0.02, 0.43, 0.65, 0.48, 0.39, -0.02, 0.49, -0.02],
  gemmy_good2:   [0.450, -0.01, 0.41, 0.65, 0.48, 0.39, -0.02, 0.50, -0.01],
  gemmy_evil2:   [0.470, -0.01, 0.41, 0.65, 0.48, 0.39, -0.02, 0.49, -0.01],
  gemmy_good3:   [0.455, -0.005, 0.41, 0.65, 0.48, 0.38, -0.02, 0.50, -0.01],
  gemmy_evil3:   [0.460, -0.01, 0.42, 0.65, 0.48, 0.38, -0.01, 0.49, -0.01],

  nocto_baby:    [0.492,  0.04, 0.46, 0.64, 0.44, 0.41,  0.01, 0.49,  0.04],
  nocto_good2:   [0.485,  0.03, 0.43, 0.64, 0.44, 0.40,  0.02, 0.49,  0.03],
  nocto_evil2:   [0.485,  0.02, 0.37, 0.64, 0.44, 0.39,  0.02, 0.50,  0.02],
  nocto_good3:   [0.500,  0.06, 0.47, 0.64, 0.44, 0.44,  0.05, 0.50,  0.05],
  nocto_evil3:   [0.500,  0.05, 0.38, 0.64, 0.44, 0.42,  0.03, 0.49,  0.05],
};
export function headFit(p) {
  const art = p?.g?.art || "gemmy", form = p?.stage === 1 ? "baby" : `${p?.path || "good"}${p?.stage || 2}`;
  const [fx, fy, ey, ny, pw, sx, sy, bx, by] = FORM_FIT[`${art}_${form}`] || FIT[art] || FIT.gemmy;
  const big = p?.stage === 1 ? 1 : 0.94;
  return { fx, fy, ey, ny, pw, sx, sy, bx, by, big, hw: pw * 1.05 * big };
}
import { limSVG, auraHTML } from "./limited.js";
export function propsHTML(p) {
  const aura = p.limHead && p.wear?.head === "lim_" + p.limHead.uid ? auraHTML(p.limHead) : "";
  const w = p.wear || {}, f = headFit(p);
  return Object.entries(w).filter(([, id]) => prop(id) || (String(id).startsWith("lim_") && p.limHead)).map(([slot, id]) => {
    const it = prop(id) || { svg: limSVG(p.limHead, p.uid + p.limHead.uid), lim: true };
    const dy = it.dy || 0;
    const cfg = slot === "face"
      ? { y: f.ey - f.pw * f.big * 0.19, w: f.pw, vb: "0 0 100 36", par: 1 }
      : slot === "head"
        ? { y: f.fy + dy, w: f.pw * 1.05, vb: "0 0 100 66", par: 0.85, sy: f.sy + dy, by: f.by + dy }
        : { y: f.ny, w: f.pw * 0.9, vb: "0 0 100 56", par: 0.35 };
    const wpx = cfg.w * 100 * f.big;
    const viewVars = slot === "head"
      ? `--sx:${(f.sx * 100).toFixed(2)}%;--sy:${(cfg.sy * 100).toFixed(2)}%;--bx:${(f.bx * 100).toFixed(2)}%;--by:${(cfg.by * 100).toFixed(2)}%;`
      : "";
    return `<svg class="prop prop-${slot}" viewBox="${cfg.vb}" style="--fx:${(f.fx * 100).toFixed(2)}%;--fy:${(cfg.y * 100).toFixed(2)}%;--pw:${wpx.toFixed(2)}%;${viewVars}--par:${cfg.par}" ${it.lim ? 'overflow="visible"' : ""} aria-hidden="true">${it.svg}</svg>`;
  }).join("") + aura.replace('class="aura ', `style="--hy:${(f.fy * 100).toFixed(1)}%" class="aura `);
}
