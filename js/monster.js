// Procedural cute monsters and eggs as SVG strings. Pure (no DOM), so tests can check uniqueness.
// A monster is a "genome" made from a 32-bit seed; renderMonster() draws it for a stage, alignment and mood.

export function rng(seed) {                    // mulberry32
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const pick = (r, arr) => arr[Math.floor(r() * arr.length)];
const between = (r, a, b) => a + (b - a) * r();

// ------------------------------------------------------------------ colour helpers
function hsl2rgb(h, s, l) {
  s /= 100; l /= 100;
  const k = (n) => (n + h / 30) % 12, a = s * Math.min(l, 1 - l);
  const f = (n) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  return [f(0), f(8), f(4)].map((v) => Math.round(v * 255));
}
const hex = ([r, g, b]) => "#" + [r, g, b].map((v) => v.toString(16).padStart(2, "0")).join("");
const parse = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
function mix(a, b, t) { const A = parse(a), B = parse(b); return hex(A.map((v, i) => Math.round(v + (B[i] - v) * t))); }
const shade = (c, t) => mix(c, t > 0 ? "#ffffff" : "#1b1030", Math.abs(t));

// ------------------------------------------------------------------ eggs
// Hatching only takes time, longer for better eggs (grade = boost).
export const EGG_GRADE = ["ธรรมดา", "ดี", "หายาก", "ตำนาน", "เทพ"];
export const EGGS = [
  { id: "bread", name: "ไข่ขนมปังนุ่ม", need: { slips: 0, days: 0, hours: 1 }, hues: [25, 45], shell: "#ffe2b8", spot: "#f2b77a", pattern: "swirl", boost: 0 },
  { id: "dots", name: "ไข่ลายจุดหวาน", need: { slips: 0, days: 0, hours: 2 }, hues: [320, 350], shell: "#ffe0ef", spot: "#ff9cc9", pattern: "dots", boost: 0 },
  { id: "cloud", name: "ไข่ก้อนเมฆ", need: { slips: 0, days: 0, hours: 4 }, hues: [190, 215], shell: "#e3f4ff", spot: "#ffffff", pattern: "clouds", boost: 1 },
  { id: "sakura", name: "ไข่ซากุระ", need: { slips: 0, days: 0, hours: 5 }, hues: [330, 360], shell: "#fff0f5", spot: "#ffb3cf", pattern: "petals", boost: 1 },
  { id: "leaf", name: "ไข่ใบไม้ป่า", need: { slips: 0, days: 0, hours: 6 }, hues: [95, 150], shell: "#e6f8dc", spot: "#8fd47a", pattern: "leaves", boost: 1 },
  { id: "lava", name: "ไข่ลาวาอุ่นๆ", need: { slips: 0, days: 0, hours: 10 }, hues: [5, 30], shell: "#ffd9c7", spot: "#ff7b54", pattern: "cracks", boost: 2 },
  { id: "crystal", name: "ไข่คริสตัล", need: { slips: 0, days: 0, hours: 12 }, hues: [250, 285], shell: "#ece6ff", spot: "#b9a6ff", pattern: "facets", boost: 2 },
  { id: "moon", name: "ไข่พระจันทร์", need: { slips: 0, days: 0, hours: 18 }, hues: [220, 250], shell: "#e8ebff", spot: "#c3c9f5", pattern: "craters", boost: 3 },
  { id: "cosmos", name: "ไข่จักรวาล", need: { slips: 0, days: 0, hours: 24 }, hues: [0, 360], shell: "#3b3170", spot: "#ffe37a", pattern: "stars", boost: 4 },
];
// Limited eggs: only from the diamond egg machine, one per season. They hatch a legendary monster with a seasonal aura.
export const LIM_EGGS = [
  { id: "lim_winter", season: "winter", name: "ไข่หิมะลิมิเต็ด", need: { slips: 0, days: 0, hours: 24 }, hues: [185, 215], shell: "#eaf6ff", spot: "#9fd8ff", pattern: "stars", boost: 4, limited: true, icon: "❄️" },
  { id: "lim_spring", season: "spring", name: "ไข่ซากุระลิมิเต็ด", need: { slips: 0, days: 0, hours: 24 }, hues: [320, 350], shell: "#fff0f6", spot: "#ff9cc9", pattern: "petals", boost: 4, limited: true, icon: "🌸" },
  { id: "lim_summer", season: "summer", name: "ไข่ทะเลลิมิเต็ด", need: { slips: 0, days: 0, hours: 24 }, hues: [170, 200], shell: "#e2fbff", spot: "#4fd1e8", pattern: "dots", boost: 4, limited: true, icon: "🌊" },
  { id: "lim_autumn", season: "autumn", name: "ไข่เมเปิลลิมิเต็ด", need: { slips: 0, days: 0, hours: 24 }, hues: [10, 40], shell: "#fff0dd", spot: "#ff9a4d", pattern: "leaves", boost: 4, limited: true, icon: "🍁" },
];
// Secret egg: very rare from both egg machines, hatches a rainbow "secret" monster.
export const SECRET_EGG = { id: "secret", name: "ไข่ปริศนา", need: { slips: 0, days: 0, hours: 12 }, hues: [0, 360], shell: "#1d1736", spot: "#ffffff", pattern: "stars", boost: 4, secret: true, icon: "❓" };
export const egg = (id) => EGGS.find((e) => e.id === id) || LIM_EGGS.find((e) => e.id === id) || (id === "secret" ? SECRET_EGG : EGGS[0]);
export const eggGrade = (id) => { const e = egg(id); return e.secret ? "ซีเคร็ต" : e.limited ? "ลิมิเต็ด" : EGG_GRADE[e.boost]; };

const EGG_D = "M100 22 C 140 22 166 78 166 122 C 166 160 138 186 100 186 C 62 186 34 160 34 122 C 34 78 60 22 100 22 Z";

export function renderEgg(eggId, { progress = 0, size = 160, uid = "e" } = {}) {
  const e = egg(eggId), r = rng(eggId.length * 977 + 13), id = `eg${uid}`;
  const marks = [];
  const P = e.pattern;
  if (P === "dots") for (let i = 0; i < 9; i++) marks.push(`<circle cx="${between(r, 52, 148)}" cy="${between(r, 50, 172)}" r="${between(r, 6, 13)}" fill="${e.spot}"/>`);
  if (P === "swirl") marks.push(`<path d="M70 120 q 30 -30 60 0 q -30 22 -48 4" fill="none" stroke="${e.spot}" stroke-width="7" stroke-linecap="round"/>`,
    `<circle cx="78" cy="78" r="6" fill="${e.spot}"/><circle cx="128" cy="150" r="7" fill="${e.spot}"/>`);
  if (P === "clouds") for (const [x, y] of [[72, 92], [126, 128], [84, 160]]) marks.push(`<g fill="${e.spot}" opacity=".95"><circle cx="${x}" cy="${y}" r="11"/><circle cx="${x + 13}" cy="${y - 5}" r="13"/><circle cx="${x + 27}" cy="${y}" r="10"/></g>`);
  if (P === "petals") for (let i = 0; i < 6; i++) { const x = between(r, 55, 145), y = between(r, 55, 170), a = between(r, 0, 360); marks.push(`<ellipse cx="${x}" cy="${y}" rx="9" ry="5" transform="rotate(${a} ${x} ${y})" fill="${e.spot}"/>`); }
  if (P === "leaves") for (let i = 0; i < 5; i++) { const x = between(r, 60, 140), y = between(r, 60, 168), a = between(r, -40, 40); marks.push(`<path d="M${x} ${y} q 12 -16 24 0 q -12 16 -24 0z" transform="rotate(${a} ${x} ${y})" fill="${e.spot}"/>`); }
  if (P === "cracks") marks.push(`<path d="M60 100 l 18 10 l -6 14 l 20 8 M120 70 l 10 16 l 16 -2 M110 150 l 14 -6 l 6 14" fill="none" stroke="${e.spot}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>`);
  if (P === "facets") marks.push(`<path d="M100 22 L 70 90 L 100 120 L 130 90 Z M70 90 L 40 118 M130 90 L 160 118 M100 120 L 100 186" fill="none" stroke="${e.spot}" stroke-width="3" opacity=".9"/>`);
  if (P === "craters") for (let i = 0; i < 6; i++) marks.push(`<circle cx="${between(r, 55, 145)}" cy="${between(r, 55, 170)}" r="${between(r, 5, 12)}" fill="${e.spot}" stroke="${shade(e.spot, -0.15)}" stroke-width="2"/>`);
  if (P === "stars") for (let i = 0; i < 14; i++) { const x = between(r, 50, 150), y = between(r, 45, 175), s = between(r, 1.5, 4); marks.push(`<circle cx="${x}" cy="${y}" r="${s}" fill="${i % 3 ? "#fff" : e.spot}"/>`); }
  const cracks = [];
  if (progress >= 0.5) cracks.push(`<path d="M76 112 l 10 -8 l 8 10 l 10 -9 l 9 9" fill="none" stroke="#5b4b6b" stroke-width="3.5" stroke-linejoin="round" stroke-linecap="round" opacity=".55"/>`);
  if (progress >= 0.85) cracks.push(`<path d="M104 60 l -6 12 l 8 6 l -5 12 M128 140 l 8 -6 l 4 10" fill="none" stroke="#5b4b6b" stroke-width="3" stroke-linejoin="round" stroke-linecap="round" opacity=".5"/>`);
  return `<svg class="egg-svg${progress >= 1 ? " ready" : progress >= 0.6 ? " warm" : ""}" viewBox="0 0 200 210" width="${size}" height="${size * 1.05}" role="img" aria-label="${e.name}">
  <defs><radialGradient id="${id}g" cx="35%" cy="30%" r="75%"><stop offset="0" stop-color="${shade(e.shell, 0.55)}"/><stop offset=".65" stop-color="${e.shell}"/><stop offset="1" stop-color="${shade(e.shell, -0.12)}"/></radialGradient>
  <clipPath id="${id}c"><path d="${EGG_D}"/></clipPath></defs>
  <ellipse cx="100" cy="196" rx="52" ry="9" fill="#2a1d4a" opacity=".12"/>
  <g class="egg-body"><path d="${EGG_D}" fill="url(#${id}g)" stroke="${shade(e.shell, -0.22)}" stroke-width="3"/>
  <g clip-path="url(#${id}c)">${marks.join("")}</g>${cracks.join("")}
  <ellipse cx="74" cy="66" rx="13" ry="20" fill="#fff" opacity=".55" transform="rotate(-24 74 66)"/></g></svg>`;
}

// ------------------------------------------------------------------ genome
const BODIES = ["round", "bean", "mochi", "drop", "pear", "star"];
const EYES = ["dot", "big", "sparkle", "happy", "sleepy", "cyclops"];
const MOUTHS = ["smile", "cat", "o", "tongue", "fang"];
const TOPS = ["none", "cat", "bunny", "antenna", "sprout", "nubs", "tuft"];
const TAILS = ["none", "swirl", "leaf", "puff"];
const PATTERNS = ["none", "spots", "belly", "stripes", "freckles"];
const SYL = ["ปุย", "โม", "จิ", "ฟู", "มู", "ลู", "ปิ", "โบ", "นุ่ม", "หนึบ", "ป๊อป", "มิ้ม", "ตุ้บ", "ป่อง", "ใส", "ซ่า", "แป้ง", "บิ", "ดุ๊ก", "เปา", "โกะ", "ริน", "พุด", "ติ๊ก"];
export const RARITY = [
  { id: "common", name: "ธรรมดา", w: 60, color: "#9aa7c2" },
  { id: "rare", name: "หายาก", w: 28, color: "#4fb3ff" },
  { id: "epic", name: "เอพิก", w: 10, color: "#b07cff" },
  { id: "legendary", name: "ตำนาน", w: 2, color: "#ffb938" },
];
export const SPECIES = { round: "ก้อนกลม", bean: "ถั่วน้อย", mochi: "โมจิ", drop: "หยดน้ำ", pear: "ลูกแพร์", star: "ดาวจิ๋ว" };

function rollRarity(r, boost) {
  const w = RARITY.map((x, i) => x.w * (i === 0 ? Math.max(0.35, 1 - boost * 0.15) : 1 + boost * 0.45 * i));
  let t = r() * w.reduce((a, b) => a + b, 0);
  for (let i = 0; i < w.length; i++) { if ((t -= w[i]) < 0) return RARITY[i].id; }
  return "common";
}

export function makeGenome(seed, eggId = "bread") {
  const r = rng(seed), e = egg(eggId);
  const hue = e.id === "cosmos" ? between(r, 0, 360) : between(r, e.hues[0], e.hues[1]);
  return {
    seed: seed >>> 0, egg: e.id,
    body: pick(r, BODIES), eyes: pick(r, EYES), mouth: pick(r, MOUTHS), top: pick(r, TOPS),
    tail: pick(r, TAILS), pattern: pick(r, PATTERNS),
    base: hex(hsl2rgb(hue % 360, between(r, 58, 82), between(r, 72, 82))),
    accent: hex(hsl2rgb((hue + between(r, 30, 160)) % 360, 78, 74)),
    blush: r() < 0.7, feet: r() < 0.65, wide: between(r, 0.92, 1.12),
    rarity: rollRarity(r, e.boost),
    name: pick(r, SYL) + pick(r, SYL),
  };
}
/** Same look = same key; the game rerolls seeds until the key is new, so no two monsters match. */
export const lookKey = (g) => [g.body, g.eyes, g.mouth, g.top, g.tail, g.pattern, g.base, g.rarity].join("|");

// ------------------------------------------------------------------ drawing
function bodyPath(kind, w) {
  const X = (x) => 100 + (x - 100) * w;
  switch (kind) {
    case "bean": return `M${X(64)} 92 C ${X(60)} 58 ${X(140)} 52 ${X(144)} 96 C ${X(150)} 138 ${X(140)} 172 ${X(100)} 172 C ${X(56)} 172 ${X(48)} 128 ${X(64)} 92 Z`;
    case "mochi": return `M${X(46)} 140 C ${X(46)} 84 ${X(72)} 66 ${X(100)} 66 C ${X(128)} 66 ${X(154)} 84 ${X(154)} 140 C ${X(154)} 168 ${X(130)} 174 ${X(100)} 174 C ${X(70)} 174 ${X(46)} 168 ${X(46)} 140 Z`;
    case "drop": return `M${X(100)} 50 C ${X(118)} 80 ${X(152)} 110 ${X(150)} 136 C ${X(148)} 162 ${X(126)} 174 ${X(100)} 174 C ${X(74)} 174 ${X(52)} 162 ${X(50)} 136 C ${X(48)} 110 ${X(82)} 80 ${X(100)} 50 Z`;
    case "pear": return `M${X(100)} 60 C ${X(124)} 60 ${X(128)} 88 ${X(138)} 104 C ${X(156)} 128 ${X(150)} 174 ${X(100)} 174 C ${X(50)} 174 ${X(44)} 128 ${X(62)} 104 C ${X(72)} 88 ${X(76)} 60 ${X(100)} 60 Z`;
    case "star": return `M${X(100)} 58 C ${X(110)} 58 ${X(116)} 84 ${X(124)} 90 C ${X(134)} 96 ${X(160)} 94 ${X(160)} 106 C ${X(160)} 118 ${X(140)} 126 ${X(142)} 142 C ${X(146)} 164 ${X(124)} 174 ${X(100)} 172 C ${X(76)} 174 ${X(54)} 164 ${X(58)} 142 C ${X(60)} 126 ${X(40)} 118 ${X(40)} 106 C ${X(40)} 94 ${X(66)} 96 ${X(76)} 90 C ${X(84)} 84 ${X(90)} 58 ${X(100)} 58 Z`;
    default: return `M${X(100)} 62 C ${X(140)} 62 ${X(156)} 98 ${X(156)} 126 C ${X(156)} 158 ${X(132)} 174 ${X(100)} 174 C ${X(68)} 174 ${X(44)} 158 ${X(44)} 126 C ${X(44)} 98 ${X(60)} 62 ${X(100)} 62 Z`;
  }
}

function eye(cx, cy, kind, iris, s = 1) {
  const R = 9 * s;
  if (kind === "happy") return `<path d="M${cx - R} ${cy + 2} q ${R} -${R * 1.3} ${R * 2} 0" fill="none" stroke="#2b1d3a" stroke-width="${3.6 * s}" stroke-linecap="round"/>`;
  if (kind === "closed") return `<path d="M${cx - R} ${cy} q ${R} ${R} ${R * 2} 0" fill="none" stroke="#2b1d3a" stroke-width="${3.4 * s}" stroke-linecap="round"/>`;
  if (kind === "sleepy") return `<ellipse cx="${cx}" cy="${cy + 2}" rx="${R}" ry="${R * 0.6}" fill="#2b1d3a"/><path d="M${cx - R - 1} ${cy - 1} h ${R * 2 + 2}" stroke="#2b1d3a" stroke-width="${3 * s}" stroke-linecap="round"/><circle cx="${cx + 3}" cy="${cy + 1}" r="${2 * s}" fill="#fff"/>`;
  const big = kind === "big" || kind === "sparkle";
  const rx = big ? R * 1.15 : R * 0.85, ry = big ? R * 1.35 : R;
  const hl = kind === "sparkle"
    ? `<path d="M${cx + 3} ${cy - 7} l 1.6 3.6 l 3.6 1.6 l -3.6 1.6 l -1.6 3.6 l -1.6 -3.6 l -3.6 -1.6 l 3.6 -1.6z" fill="#fff"/>`
    : `<circle cx="${cx + rx * 0.35}" cy="${cy - ry * 0.4}" r="${rx * 0.38}" fill="#fff"/><circle cx="${cx - rx * 0.3}" cy="${cy + ry * 0.35}" r="${rx * 0.16}" fill="#fff" opacity=".85"/>`;
  return `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="#2b1d3a"/>${iris ? `<ellipse cx="${cx}" cy="${cy + ry * 0.3}" rx="${rx * 0.7}" ry="${ry * 0.45}" fill="${iris}" opacity=".9"/>` : ""}${hl}`;
}

function mouth(kind, y, evil, sad) {
  if (sad) return `<path d="M92 ${y + 5} q 8 -7 16 0" fill="none" stroke="#2b1d3a" stroke-width="3.2" stroke-linecap="round"/>`;
  const fang = `<path d="M94 ${y + 2} l 3 6 l 3 -5" fill="#fff" stroke="#2b1d3a" stroke-width="1.4" stroke-linejoin="round"/>`;
  const fangs = `<path d="M92 ${y + 2} l 3 7 l 3 -6 M102 ${y + 3} l 3 6 l 3 -7" fill="#fff" stroke="#2b1d3a" stroke-width="1.4" stroke-linejoin="round"/>`;
  let m;
  switch (kind) {
    case "cat": m = `<path d="M90 ${y} q 5 6 10 0 q 5 6 10 0" fill="none" stroke="#2b1d3a" stroke-width="3" stroke-linecap="round"/>`; break;
    case "o": m = `<ellipse cx="100" cy="${y + 3}" rx="5" ry="6" fill="#2b1d3a"/><ellipse cx="100" cy="${y + 6}" rx="3" ry="2.5" fill="#ff7d9a"/>`; break;
    case "tongue": m = `<path d="M90 ${y} q 10 12 20 0" fill="#2b1d3a"/><path d="M95 ${y + 4} q 5 8 10 0z" fill="#ff7d9a"/>`; break;
    case "fang": m = `<path d="M90 ${y} q 10 10 20 0" fill="none" stroke="#2b1d3a" stroke-width="3" stroke-linecap="round"/>${fang}`; break;
    default: m = `<path d="M91 ${y} q 9 9 18 0" fill="none" stroke="#2b1d3a" stroke-width="3.2" stroke-linecap="round"/>`;
  }
  return evil ? m.replace(fang, "") + fangs : m;
}

function topPart(kind, body, line, accent) {
  const s = `fill="${body}" stroke="${line}" stroke-width="3" stroke-linejoin="round"`;
  switch (kind) {
    case "cat": return `<path d="M66 84 L 70 50 L 92 70 Z" ${s}/><path d="M134 84 L 130 50 L 108 70 Z" ${s}/><path d="M72 74 L 74 60 L 84 70Z M128 74 L 126 60 L 116 70Z" fill="${accent}" opacity=".7"/>`;
    case "bunny": return `<ellipse cx="80" cy="50" rx="10" ry="28" transform="rotate(-12 80 50)" ${s}/><ellipse cx="120" cy="50" rx="10" ry="28" transform="rotate(12 120 50)" ${s}/><ellipse cx="80" cy="52" rx="4.5" ry="18" transform="rotate(-12 80 52)" fill="${accent}" opacity=".7"/><ellipse cx="120" cy="52" rx="4.5" ry="18" transform="rotate(12 120 52)" fill="${accent}" opacity=".7"/>`;
    case "antenna": return `<path d="M88 70 Q 80 46 70 40 M112 70 Q 120 46 130 40" fill="none" stroke="${line}" stroke-width="3" stroke-linecap="round"/><circle cx="70" cy="40" r="7" fill="${accent}" stroke="${line}" stroke-width="2.5"/><circle cx="130" cy="40" r="7" fill="${accent}" stroke="${line}" stroke-width="2.5"/>`;
    case "sprout": return `<path d="M100 66 V 46" stroke="#5aa66a" stroke-width="3.5" stroke-linecap="round"/><path d="M100 50 q -18 -14 -24 2 q 14 8 24 -2z M100 48 q 16 -16 24 -2 q -12 10 -24 2z" fill="#8fe08f" stroke="#5aa66a" stroke-width="2.5"/>`;
    case "nubs": return `<circle cx="78" cy="70" r="9" ${s}/><circle cx="122" cy="70" r="9" ${s}/>`;
    case "tuft": return `<path d="M88 66 q 4 -22 12 -26 q 0 14 6 4 q 6 -10 6 4 q 2 14 -6 20z" fill="${accent}" stroke="${line}" stroke-width="2.5" stroke-linejoin="round"/>`;
    default: return "";
  }
}

function tailPart(kind, body, line, accent) {
  const s = `fill="${body}" stroke="${line}" stroke-width="3" stroke-linejoin="round"`;
  switch (kind) {
    case "swirl": return `<path d="M150 150 q 26 -2 22 -24 q -4 -14 -16 -8 q -8 6 0 12" fill="none" stroke="${line}" stroke-width="7" stroke-linecap="round"/><path d="M150 150 q 26 -2 22 -24 q -4 -14 -16 -8 q -8 6 0 12" fill="none" stroke="${body}" stroke-width="3.5" stroke-linecap="round"/>`;
    case "leaf": return `<path d="M148 154 q 30 -6 34 -32 q -26 0 -36 26z" fill="${accent}" stroke="${line}" stroke-width="2.5" stroke-linejoin="round"/>`;
    case "puff": return `<circle cx="154" cy="152" r="13" ${s}/><circle cx="150" cy="148" r="4" fill="#fff" opacity=".6"/>`;
    default: return "";
  }
}

function patternPart(kind, cx, accent, base, clip) {
  const r = rng(cx * 31 + accent.length);
  switch (kind) {
    case "spots": return `<g clip-path="url(#${clip})" fill="${accent}" opacity=".55">${[0, 1, 2, 3, 4].map(() => `<circle cx="${between(r, 56, 144)}" cy="${between(r, 70, 168)}" r="${between(r, 5, 10)}"/>`).join("")}</g>`;
    case "belly": return `<ellipse cx="100" cy="142" rx="30" ry="24" fill="${shade(base, 0.55)}" opacity=".9"/>`;
    case "stripes": return `<g clip-path="url(#${clip})" stroke="${accent}" stroke-width="7" opacity=".45" stroke-linecap="round"><path d="M40 92 q 60 -16 120 0 M40 112 q 60 -14 120 0"/></g>`;
    case "freckles": return `<g fill="${shade(base, -0.35)}" opacity=".5"><circle cx="76" cy="126" r="1.8"/><circle cx="81" cy="130" r="1.8"/><circle cx="72" cy="131" r="1.8"/><circle cx="124" cy="126" r="1.8"/><circle cx="119" cy="130" r="1.8"/><circle cx="128" cy="131" r="1.8"/></g>`;
    default: return "";
  }
}

const featherWing = (side, fill, line, big) => {
  const k = big ? 1 : 0.7, dir = side === "l" ? -1 : 1, x0 = 100 + dir * 40;
  const p = (dx, dy) => `${x0 + dir * dx * k} ${120 + dy * k}`;
  return `<path d="M${p(0, 0)} C ${p(24, -40)} ${p(56, -44)} ${p(62, -22)} C ${p(54, -14)} ${p(58, -6)} ${p(50, 0)} C ${p(44, 6)} ${p(46, 14)} ${p(36, 16)} C ${p(28, 22)} ${p(14, 18)} ${p(0, 10)} Z" fill="${fill}" stroke="${line}" stroke-width="2.6" stroke-linejoin="round"/>`;
};
const batWing = (side, fill, line, big) => {
  const k = big ? 1 : 0.72, dir = side === "l" ? -1 : 1, x0 = 100 + dir * 40;
  const p = (dx, dy) => `${x0 + dir * dx * k} ${118 + dy * k}`;
  return `<path d="M${p(0, 0)} L ${p(30, -42)} L ${p(66, -30)} Q ${p(56, -14)} ${p(62, 0)} Q ${p(48, -4)} ${p(42, 10)} Q ${p(30, 2)} ${p(20, 14)} Q ${p(12, 6)} ${p(0, 12)} Z" fill="${fill}" stroke="${line}" stroke-width="2.6" stroke-linejoin="round"/>`;
};

/**
 * stage: 1 baby, 2 teen, 3 adult. align: 0 (evil) .. 1 (good); the path shows from stage 2.
 * mood: happy | normal | sad | sleep.
 */
export function renderMonster(g, { stage = 1, align = 0.5, mood = "normal", size = 200, uid = "" } = {}) {
  const good = align >= 0.5;
  const pull = stage === 1 ? 0.12 * Math.abs(align - 0.5) * 2 : stage === 2 ? 0.5 : 0.8;
  const target = good ? "#8fd0ff" : "#3a1322";
  let body = mix(g.base, target, pull);
  if (!good && stage === 3) body = mix(body, "#26101c", 0.25);
  const line = shade(body, good || stage === 1 ? -0.38 : -0.55);
  const accent = stage === 1 ? g.accent : good ? mix(g.accent, "#cfeeff", 0.5) : mix(g.accent, "#ff2e4d", 0.6);
  const id = `m${g.seed.toString(36)}${stage}${uid}`;
  const scale = stage === 1 ? 0.78 : stage === 2 ? 0.92 : 1;
  const D = bodyPath(g.body, g.wide);
  const evilFace = !good && stage >= 2;
  const iris = stage === 3 ? (good ? "#5fc2ff" : "#ff2e4d") : evilFace ? "#ff5a6e" : null;
  const eyeKind = mood === "sleep" ? "closed" : mood === "happy" && g.eyes !== "cyclops" ? "happy" : g.eyes;
  const eyesSvg = g.eyes === "cyclops" && mood !== "sleep"
    ? eye(100, 112, mood === "happy" ? "happy" : "big", iris, 1.35)
    : eye(84, 112, eyeKind === "cyclops" ? "big" : eyeKind, iris) + eye(116, 112, eyeKind === "cyclops" ? "big" : eyeKind, iris);
  const brows = mood === "sad" ? `<path d="M76 98 l 12 4 M124 98 l -12 4" stroke="#2b1d3a" stroke-width="2.6" stroke-linecap="round"/>`
    : evilFace ? `<path d="M74 99 l 14 6 M126 99 l -14 6" stroke="#2b1d3a" stroke-width="3" stroke-linecap="round"/>` : "";

  const back = [];
  if (stage >= 2) {
    const wf = good ? "#f4fbff" : "#2a0f1b", wl = good ? "#9cc9ea" : "#ff3b58";
    back.push(good ? featherWing("l", wf, wl, stage === 3) + featherWing("r", wf, wl, stage === 3)
      : batWing("l", wf, wl, stage === 3) + batWing("r", wf, wl, stage === 3));
  }
  const aura = stage === 3 || g.rarity === "legendary"
    ? `<circle cx="100" cy="118" r="78" fill="url(#${id}a)"/>` : "";
  const front = [];
  if (stage === 3 && good) front.push(`<ellipse cx="100" cy="${g.top === "none" ? 52 : 34}" rx="26" ry="7" fill="none" stroke="#ffe27a" stroke-width="4.5"/><ellipse cx="100" cy="${g.top === "none" ? 52 : 34}" rx="26" ry="7" fill="none" stroke="#fff6c9" stroke-width="1.5"/>`);
  if (stage === 3 && !good) front.push(`<path d="M74 78 Q 62 52 70 40 Q 78 60 88 70 Z M126 78 Q 138 52 130 40 Q 122 60 112 70 Z" fill="#1a0a12" stroke="#ff3b58" stroke-width="2.5" stroke-linejoin="round"/>`);
  if (stage >= 2) front.push(good
    ? `<path d="M100 132 l 3.2 6.6 l 7.2 1 l -5.2 5 l 1.3 7.2 l -6.5 -3.4 l -6.5 3.4 l 1.3 -7.2 l -5.2 -5 l 7.2 -1z" fill="#fff6c9" stroke="#e8b93a" stroke-width="1.6" stroke-linejoin="round"/>`
    : `<path d="M100 132 q 9 -6 10 4 q 0 8 -10 14 q -10 -6 -10 -14 q 1 -10 10 -4z" fill="#ff2e4d" stroke="#1a0a12" stroke-width="1.8"/>`);
  if (g.rarity === "epic" || g.rarity === "legendary") front.push(`<path d="M100 86 l 6 7 l -6 7 l -6 -7z" fill="${g.rarity === "legendary" ? "#ffd24a" : "#c49bff"}" stroke="#fff" stroke-width="1.5"/>`);
  if (g.rarity === "legendary" && stage < 3) front.push(`<path d="M80 ${g.top === "none" ? 66 : 50} l 6 -14 l 8 10 l 6 -14 l 6 14 l 8 -10 l 6 14 z" fill="#ffd24a" stroke="#c48a12" stroke-width="2" stroke-linejoin="round"/>`);
  const sparkle = g.rarity !== "common" ? `<g class="mon-sparkle" fill="${RARITY.find((x) => x.id === g.rarity).color}"><path d="M40 70 l2 5 l5 2 l-5 2 l-2 5 l-2 -5 l-5 -2 l5 -2z"/><path d="M160 92 l1.6 4 l4 1.6 l-4 1.6 l-1.6 4 l-1.6 -4 l-4 -1.6 l4 -1.6z"/></g>` : "";
  const zz = mood === "sleep" ? `<text x="140" y="70" font-size="18" font-weight="700" fill="#7a6aa8" font-family="sans-serif">z</text><text x="152" y="54" font-size="13" font-weight="700" fill="#7a6aa8" font-family="sans-serif">z</text>` : "";

  return `<svg class="mon-svg" viewBox="0 0 200 200" width="${size}" height="${size}" role="img" aria-label="${g.name}">
  <defs>
    <radialGradient id="${id}b" cx="36%" cy="30%" r="80%"><stop offset="0" stop-color="${shade(body, 0.5)}"/><stop offset=".6" stop-color="${body}"/><stop offset="1" stop-color="${shade(body, -0.16)}"/></radialGradient>
    <radialGradient id="${id}a"><stop offset=".45" stop-color="${good ? "#9fdcff" : "#ff3b58"}" stop-opacity=".38"/><stop offset="1" stop-color="${good ? "#9fdcff" : "#ff3b58"}" stop-opacity="0"/></radialGradient>
    <clipPath id="${id}c"><path d="${D}"/></clipPath>
  </defs>
  ${aura}
  <ellipse cx="100" cy="184" rx="${46 * scale}" ry="8" fill="#2a1d4a" opacity=".13"/>
  <g class="mon-body" transform="translate(${100 - 100 * scale} ${186 - 186 * scale}) scale(${scale})">
    <g class="mon-wings">${back.join("")}</g>
    ${tailPart(g.tail, body, line, accent)}
    ${g.feet ? `<ellipse cx="80" cy="174" rx="13" ry="8" fill="${shade(body, -0.06)}" stroke="${line}" stroke-width="3"/><ellipse cx="120" cy="174" rx="13" ry="8" fill="${shade(body, -0.06)}" stroke="${line}" stroke-width="3"/>` : ""}
    ${topPart(g.top, body, line, accent)}
    <path d="${D}" fill="url(#${id}b)" stroke="${line}" stroke-width="3.2" stroke-linejoin="round"/>
    ${patternPart(g.pattern, g.seed % 97, accent, body, `${id}c`)}
    <ellipse cx="78" cy="86" rx="12" ry="7" fill="#fff" opacity=".45" transform="rotate(-25 78 86)"/>
    <g class="mon-eyes">${eyesSvg}</g>${brows}
    ${g.blush && !evilFace ? `<ellipse cx="72" cy="126" rx="8" ry="4.5" fill="#ff8fb0" opacity=".55"/><ellipse cx="128" cy="126" rx="8" ry="4.5" fill="#ff8fb0" opacity=".55"/>` : ""}
    ${mouth(g.mouth, 124, evilFace, mood === "sad")}
    ${front.join("")}
  </g>${sparkle}${zz}</svg>`;
}

export function stageTitle(stage, align) {
  if (stage === 1) return "เบบี๋";
  if (stage === 2) return align >= 0.5 ? "ผู้พิทักษ์ฟ้า" : "เจ้าตัวแสบ";
  return align >= 0.5 ? "เทพฟ้าใส" : "จอมมารแดงดำ";
}
