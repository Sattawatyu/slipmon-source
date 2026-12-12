// Personality and race stats.
// Every monster hatches with a starting trait (random). As you raise it, a second trait "grows" from how it is
// cared for: lots of food, lots of play, lots of petting, good or evil energy, or being left hungry.
// Both traits change a few race stats and what the monster says.

export const TRAITS = {
  // starting traits (rolled at hatch)
  brave:    { name: "กล้าหาญ",   icon: "🦁", stat: { spd: 4, sta: 2 },  line: "ไม่กลัวอะไรทั้งนั้น!" },
  lazy:     { name: "ขี้เกียจ",   icon: "🦥", stat: { sta: 6, spd: -3 }, line: "ขอนอนอีกห้านาที…" },
  playful:  { name: "ขี้เล่น",    icon: "🎈", stat: { acc: 3, spd: 2 },  line: "เล่นกันเถอะๆ!" },
  shy:      { name: "ขี้อาย",    icon: "🙈", stat: { acc: 5, spd: -1 }, line: "อ…อย่ามองนานสิ" },
  proud:    { name: "หยิ่งนิดๆ",  icon: "👑", stat: { spd: 3, acc: -1, luk: 2 }, line: "ชั้นเก่งที่สุดอยู่แล้ว" },
  calm:     { name: "ใจเย็น",    icon: "🍵", stat: { sta: 3, acc: 3 },  line: "ค่อยๆ ไปก็ถึง~" },
  curious:  { name: "ช่างสงสัย", icon: "🔍", stat: { luk: 4, acc: 1 },  line: "อันนั้นคืออะไรอ่ะ?" },
  cheerful: { name: "ร่าเริง",    icon: "🌞", stat: { spd: 2, sta: 2, luk: 1 }, line: "วันนี้ดีจังเลย!" },
};
export const START_TRAITS = ["brave", "lazy", "playful", "shy", "proud", "calm", "curious", "cheerful"];

// traits that grow from care (checked in order of how strong the habit is)
export const GROWN = {
  foodie:   { name: "นักกิน",     icon: "🍰", stat: { sta: 6 },          line: "หิวอีกแล้วอ่ะ~", from: "food" },
  athlete:  { name: "นักกีฬา",    icon: "🏃", stat: { spd: 6 },          line: "วิ่งแข่งกันมั้ย!", from: "play" },
  sweet:    { name: "ขี้อ้อน",    icon: "🥰", stat: { luk: 4, acc: 2 },  line: "ลูบหัวอีกหน่อยสิ", from: "pet" },
  kind:     { name: "ใจดี",      icon: "💙", stat: { acc: 4, sta: 2 },  line: "เก็บเงินเก่งมากเลย!", from: "good" },
  naughty:  { name: "ซนจัด",     icon: "😈", stat: { spd: 5, acc: -2 }, line: "ใช้เงินอีกๆ!", from: "evil" },
  grumpy:   { name: "ขี้งอน",    icon: "😤", stat: { spd: -2, sta: -2 }, line: "ไม่ค่อยดูแลกันเลย…", from: "hungry" },
};

/** Starting trait for a newly hatched monster. */
export const rollTrait = (rnd = Math.random) => START_TRAITS[Math.floor(rnd() * START_TRAITS.length)];

/** Give older monsters (from before traits existed) a stable trait from their uid. */
export function ensureTrait(p) {
  if (!p.trait) { let h = 0; for (const c of p.uid || "x") h = (h * 31 + c.charCodeAt(0)) >>> 0; p.trait = START_TRAITS[h % START_TRAITS.length]; }
  p.care ||= { food: 0, play: 0, pet: 0, hungry: 0 };
  return p;
}

/** Record one bit of care. kind: food | play | pet | hungry */
export function care(p, kind, n = 1) { ensureTrait(p); p.care[kind] = (p.care[kind] || 0) + n; }

/** The trait the monster has grown into, or null while it is still young / not raised in one clear way. */
export function grownTrait(p) {
  ensureTrait(p);
  const c = p.care, score = {
    food: c.food / 6, play: c.play / 5, pet: c.pet / 25, hungry: c.hungry / 3,
    good: (p.good - p.evil) / 120, evil: (p.evil - p.good) / 120,
  };
  const best = Object.entries(score).sort((a, b) => b[1] - a[1])[0];
  if (!best || best[1] < 1) return null;
  return Object.keys(GROWN).find((k) => GROWN[k].from === best[0]) || null;
}

export function personality(p) {
  ensureTrait(p);
  const g = grownTrait(p);
  return { base: p.trait, baseInfo: TRAITS[p.trait], grown: g, grownInfo: g ? GROWN[g] : null };
}

const RAR = { common: 0, rare: 1, epic: 2, legendary: 3 };

/**
 * Race stats 1-100: speed (spd), stamina (sta), focus/accuracy (acc), luck (luk).
 * Built from level (stage + xp), rarity, how well it is raised now (fullness, happiness) and both traits.
 */
export function raceStats(p) {
  ensureTrait(p);
  const lvl = (p.stage - 1) * 14 + Math.min(14, Math.floor((p.xp || 0) / 30));
  const rar = (RAR[p.g?.rarity] || 0) * 4;
  const st = {
    spd: 30 + lvl + rar,
    sta: 30 + lvl * 0.8 + rar + (p.hunger || 0) / 8,
    acc: 30 + lvl * 0.7 + rar + (p.happy || 0) / 8,
    luk: 25 + rar * 1.5 + Math.min(10, (p.care.pet || 0) / 10),
  };
  const { baseInfo, grownInfo } = personality(p);
  for (const t of [baseInfo, grownInfo]) if (t) for (const [k, v] of Object.entries(t.stat)) st[k] += v;
  for (const k of Object.keys(st)) st[k] = Math.max(1, Math.min(100, Math.round(st[k])));
  st.power = Math.round((st.spd * 1.3 + st.sta + st.acc + st.luk * 0.5) / 3.8);
  return st;
}
