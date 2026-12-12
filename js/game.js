// Game rules: coins, eggs, hatching, evolution, hunger, shop and weekly missions.
// Everything is a pure function over a plain `state` object (saved as JSON), with `now` passed in,
// so the rules are unit-tested in tests/game.test.mjs.
//
// Anti-farming (coins and progress can't be pumped by fake or repeated entries):
//  - rewards are flat per entry, never proportional to the amount typed
//  - daily caps on rewarded scans / manual entries / minigame coins
//  - a slip seen before (same QR payload or reference no.) earns nothing
//  - slips dated more than 7 days back are recorded but earn nothing
//  - energy grows with the square root of the amount, with a daily cap per monster
//  - eggs need real time + slips + different days with records, never a baht amount
//    (spending more must never hatch an egg faster)
//
// How it links to the money side (so the game rewards good habits, not big numbers):
//  - recording anything = taking care of your monster (coins, xp, egg care); forgetting = it gets hungry
//  - income gives blue (good) energy, spending gives red-black (evil) energy, both grow with sqrt(amount)
//  - with a monthly budget set, each finished day under budget gives a good bonus, over budget an evil one
//  - when a monster evolves, its path follows that balance (= how healthy your money was meanwhile)
//  - deleting an entry takes back exactly what it gave (coins, xp, energy, egg progress)

import { EGGS, LIM_EGGS, egg, makeGenome, lookKey } from "./monster.js";
import { seasonOf, LIM_PRICE, rollModel, rollEffect } from "./limited.js";
import { PROPS, prop } from "./props.js";
import { rollTrait, care } from "./traits.js";

export const RULES = {
  coins: { scan: 12, manual: 4, firstOfDay: 5, streak7: 30 },
  cap: { scans: 6, manual: 3, gameCoins: 25, energyPerDay: 120 },
  freshDays: 7,
  xp: { perEntry: 10, stage2: 120, stage3: 400 },
  manualWeight: 0.5,
  hungerPerDay: 18,
  maxEggs: 6,
  dayBonus: 15,                                 // budget kept / broken for a finished day
};

export const SHOP = {
  food: [
    { id: "onigiri", name: "ข้าวปั้นหน้ายิ้ม", icon: "🍙", price: 15, hunger: 25, happy: 5 },
    { id: "milk", name: "นมอุ่นๆ", icon: "🥛", price: 20, hunger: 15, happy: 12 },
    { id: "fish", name: "ปลาย่างหอมๆ", icon: "🐟", price: 25, hunger: 40, happy: 8 },
    { id: "pudding", name: "พุดดิ้งดุ๊กดิ๊ก", icon: "🍮", price: 30, hunger: 20, happy: 22 },
    { id: "cookie", name: "คุกกี้ดาว", icon: "🍪", price: 40, hunger: 22, happy: 30 },
    { id: "cake", name: "เค้กสตรอว์เบอร์รี่", icon: "🍰", price: 60, hunger: 40, happy: 45 },
  ],
  decor: [
    { id: "fence", name: "รั้วไม้น่ารัก", icon: "🪵", price: 60 },
    { id: "flower", name: "แปลงดอกไม้", icon: "🌷", price: 80 },
    { id: "sunflower", name: "ทานตะวันยิ้ม", icon: "🌻", price: 90 },
    { id: "sign", name: "ป้ายชื่อฟาร์ม", icon: "🪧", price: 100 },
    { id: "mat", name: "เสื่อปิกนิก", icon: "🧺", price: 120 },
    { id: "lamp", name: "โคมไฟเห็ด", icon: "🍄", price: 150 },
    { id: "swing", name: "ชิงช้า", icon: "🎠", price: 250 },
    { id: "pond", name: "บ่อน้ำใส", icon: "💧", price: 300 },
    { id: "tree", name: "ต้นไม้ใหญ่", icon: "🌳", price: 350 },
    { id: "house", name: "บ้านมอน", icon: "🏡", price: 400 },
  ],
  bg: [
    { id: "meadow", name: "ทุ่งหญ้าบ้านเกิด", icon: "🌿", price: 0 },
    { id: "beach", name: "ชายหาดซันนี่", icon: "🏖️", price: 220 },
    { id: "sakura", name: "สวนซากุระ", icon: "🌸", price: 260 },
    { id: "candy", name: "เมืองขนมหวาน", icon: "🍭", price: 300 },
    { id: "snow", name: "หมู่บ้านหิมะ", icon: "⛄", price: 320 },
    { id: "space", name: "ดาวเคราะห์น้อย", icon: "🪐", price: 450 },
  ],
  fx: [
    { id: "none", name: "ไม่มีเอฟเฟกต์", icon: "🚫", price: 0 },
    { id: "sakura", name: "ซากุระโปรยปราย", icon: "🌸", price: 180 },
    { id: "snow", name: "หิมะตกจางๆ", icon: "❄️", price: 180 },
    { id: "leaves", name: "ใบไม้ร่วง", icon: "🍂", price: 160 },
    { id: "fireflies", name: "หิ่งห้อยยามค่ำ", icon: "✨", price: 220 },
    { id: "bubbles", name: "ฟองสบู่ลอยฟ่อง", icon: "🫧", price: 200 },
    { id: "stars", name: "ดาวตกวิบวับ", icon: "🌠", price: 280 },
  ],
  special: [
    { id: "mystery_egg", name: "ไข่ปริศนา", icon: "🥚", price: 300, weekly: 1, desc: "สุ่มไข่ 1 ใบ จากระดับที่ปลดล็อกแล้ว (ซื้อได้สัปดาห์ละ 1)" },
  ],
};
export const item = (id) => [...SHOP.food, ...SHOP.decor, ...SHOP.bg, ...SHOP.fx.map((x) => ({ ...x, id: `fx_${x.id}`, fx: x.id })), ...PROPS.map((x) => ({ ...x, id: `prop_${x.id}`, prop: x.id })), ...SHOP.special].find((x) => x.id === id);

// ---------------------------------------------------------------- helpers
export const dayKey = (d) => { const x = new Date(d); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}-${String(x.getDate()).padStart(2, "0")}`; };
const daysBetween = (a, b) => Math.round((new Date(dayKey(b)) - new Date(dayKey(a))) / 86400000);
export function weekKey(d) {
  const x = new Date(dayKey(d)); const wd = (x.getDay() + 6) % 7;      // Monday-based
  x.setDate(x.getDate() - wd); return dayKey(x);
}
let uidN = 0;
export const uid = (p = "id") => `${p}_${Date.now().toString(36)}${(uidN++).toString(36)}${Math.random().toString(36).slice(2, 6)}`;

export function newState(now = Date.now()) {
  return {
    v: 1, created: now,
    coins: 30,
    eggs: [{ uid: uid("egg"), id: "bread" }, { uid: uid("egg"), id: "dots" }],
    incubator: null,                 // { eggUid, id, slips, days:[dayKey], started }
    pets: [], partner: null,
    inventory: {},                   // food id -> count
    decor: [],                       // owned decor ids (placed on the farm)
    bgs: ["meadow"], bg: "meadow",   // owned farm backgrounds + the one in use
    fxs: ["none"], fx: "none",       // owned weather effects + the one in use
    props: [],                       // owned wearable props (any monster can wear them)
    gems: 0,                         // 💎 diamonds: premium currency (top-up later; small free drips now)
    items: [],                       // limited hat instances { uid, base, float, season, got }
    goals: [],                       // savings jars { id, name, icon, target, saved, created, done }
    bills: [],                       // recurring bills { id, name, icon, amount, day, cat, paid: 'YYYY-MM' }
    seen: [],                        // QR / ref keys of slips already used
    looks: [],                       // lookKey of every monster ever hatched (keeps them unique)
    unlocked: 2,                     // how many egg tiers can drop
    daily: {},                       // dayKey -> { scans, manual, gameCoins, energy:{petUid:n} }
    lastEntryDay: null, streak: 0,
    weekly: {},                      // weekKey -> { done: [missionId], mystery: n }
    learned: {},                     // counterparty key -> category id
    settings: { myNames: [], budget: 0 },   // monthly spending budget, 0 = off
    settled: null,                   // last day whose budget result was applied
    log: [],                         // recent events for the toast/feed
  };
}

const today = (s, now) => (s.daily[dayKey(now)] ||= { scans: 0, manual: 0, gameCoins: 0, energy: {} });

export function alignment(p) { return (p.good + 10) / (p.good + p.evil + 20); }   // gentle prior: starts at 0.5
export function partner(s) { return s.pets.find((p) => p.uid === s.partner) || null; }

// ---------------------------------------------------------------- entries
/**
 * Apply one new transaction. tx: { id, type:'in'|'out', amount, date:'YYYY-MM-DD', source:'scan'|'manual', key? }
 * Returns { effects, events } and stores effects on the tx so deleteTx can undo them.
 */
export function addTx(s, tx, now = Date.now()) {
  const t = today(s, now), events = [];
  const fx = { coins: 0, xp: 0, good: 0, evil: 0, slips: 0, newDay: null, pet: null, incubator: null, day: dayKey(now), counted: null };
  const isScan = tx.source === "scan";
  const dup = tx.key && s.seen.includes(tx.key);
  const fresh = !tx.date || daysBetween(tx.date, now) <= RULES.freshDays;

  if (dup) events.push({ kind: "dup", text: "สลิปนี้เคยสแกนแล้ว ไม่ได้รับรางวัลซ้ำ" });
  else if (!fresh) events.push({ kind: "old", text: `สลิปเก่ากว่า ${RULES.freshDays} วัน บันทึกได้แต่ไม่ได้รางวัล` });
  if (tx.key && !dup) s.seen.push(tx.key);

  const capKey = isScan ? "scans" : "manual";
  const underCap = t[capKey] < RULES.cap[capKey];
  const eligible = !dup && fresh && underCap && tx.amount > 0;
  if (!dup && fresh && !underCap) events.push({ kind: "cap", text: "วันนี้รับรางวัลครบแล้ว พรุ่งนี้มาใหม่นะ" });

  if (eligible) {
    t[capKey]++; fx.counted = capKey;
    fx.coins += isScan ? RULES.coins.scan : RULES.coins.manual;
    // daily first entry + streak
    const dk = dayKey(now);
    if (s.lastEntryDay !== dk) {
      s.streak = s.lastEntryDay && daysBetween(s.lastEntryDay, now) === 1 ? s.streak + 1 : 1;
      s.lastEntryDay = dk;
      fx.coins += RULES.coins.firstOfDay;
      if (s.streak % 7 === 0) {
        fx.coins += RULES.coins.streak7; s.gems = (s.gems || 0) + GEMS.streak7; fx.gems = (fx.gems || 0) + GEMS.streak7;
        events.push({ kind: "streak", text: `บันทึกต่อเนื่อง ${s.streak} วัน! ได้โบนัส + ไข่ 1 ใบ` });
        giveEgg(s, Math.min(EGGS.length, s.unlocked + 1), events);
      }
    }
    // partner monster: xp + good/evil energy (sqrt of the amount, daily cap)
    const p = partner(s);
    if (p) {
      fx.pet = p.uid;
      fx.xp = RULES.xp.perEntry;
      const used = t.energy[p.uid] || 0;
      const raw = Math.round(Math.sqrt(tx.amount) * (isScan ? 1 : RULES.manualWeight));
      const e = Math.max(0, Math.min(raw, RULES.cap.energyPerDay - used));
      t.energy[p.uid] = used + e;
      if (tx.type === "in") fx.good = e; else fx.evil = e;
      p.xp += fx.xp; p.good += fx.good; p.evil += fx.evil;
      p.lastFed = p.lastFed || now;
      if (canEvolve(p)) events.push({ kind: "evolve-ready", text: `${p.name} พร้อมวิวัฒนาการแล้ว!`, pet: p.uid });
    }
    // incubating egg: scanned slips count (manual entries count half), and each day you record something counts once
    if (s.incubator) {
      const inc = s.incubator; inc.days ||= [];
      fx.incubator = inc.eggUid;
      fx.slips = isScan ? 1 : RULES.manualWeight; inc.slips += fx.slips;   // no slip (cash)? a manual entry counts half
      const dk = dayKey(now);
      if (!inc.days.includes(dk)) { inc.days.push(dk); fx.newDay = dk; }
      if (canHatch(s, now)) events.push({ kind: "hatch-ready", text: "ไข่กำลังจะฟักแล้ว! แตะเพื่อฟัก" });
    }
    s.coins += fx.coins;
  }
  tx.fx = fx;
  return { effects: fx, events };
}

/** Undo exactly what a transaction gave (anti add-then-delete farming). Coins can go below zero. */
export function deleteTx(s, tx) {
  const fx = tx.fx; if (!fx) return;
  s.coins -= fx.coins; if (fx.gems) s.gems = Math.max(0, (s.gems || 0) - fx.gems);
  const t = s.daily[fx.day];
  if (t && fx.counted) t[fx.counted] = Math.max(0, t[fx.counted] - 1);
  const p = s.pets.find((x) => x.uid === fx.pet);
  if (p) {
    p.xp = Math.max(0, p.xp - fx.xp); p.good = Math.max(0, p.good - fx.good); p.evil = Math.max(0, p.evil - fx.evil);
    if (t?.energy[p.uid]) t.energy[p.uid] = Math.max(0, t.energy[p.uid] - fx.good - fx.evil);
  }
  if (s.incubator && s.incubator.eggUid === fx.incubator) {
    s.incubator.slips = Math.max(0, s.incubator.slips - fx.slips);
    if (fx.newDay) s.incubator.days = (s.incubator.days || []).filter((d) => d !== fx.newDay);
  }
  if (tx.key) s.seen = s.seen.filter((k) => k !== tx.key);
  tx.fx = null;
}

// ---------------------------------------------------------------- eggs
export function giveEgg(s, maxTier = s.unlocked, events = [], rnd = Math.random) {
  if (s.eggs.length >= RULES.maxEggs) { events.push({ kind: "eggs-full", text: "ช่องเก็บไข่เต็ม (6 ใบ)" }); return null; }
  const id = EGGS[Math.floor(rnd() * Math.max(1, Math.min(maxTier, EGGS.length)))].id;
  const e = { uid: uid("egg"), id };
  s.eggs.push(e); events.push({ kind: "egg", text: `ได้ ${egg(id).name}!`, egg: id });
  return e;
}

export function incubate(s, eggUid, now = Date.now()) {
  if (s.incubator) return false;
  const i = s.eggs.findIndex((e) => e.uid === eggUid); if (i < 0) return false;
  const [e] = s.eggs.splice(i, 1);
  s.incubator = { eggUid: e.uid, id: e.id, slips: 0, days: [], started: now };
  return true;
}

/** Each part of the goal, 0..1: slips scanned, days with a record, time in the incubator. */
export function eggParts(inc, now = Date.now()) {
  if (!inc) return { slips: 0, days: 0, time: 0 };
  const n = egg(inc.id).need;
  return {
    slips: n.slips ? Math.min(1, inc.slips / n.slips) : 1,
    days: n.days ? Math.min(1, (inc.days || []).length / n.days) : 1,
    time: Math.min(1, (now - inc.started) / (n.hours * 3600000)),
  };
}
export function eggProgress(inc, now = Date.now()) {
  const p = eggParts(inc, now); return Math.min(p.slips, p.days, 1) * p.time;
}
export const timeLeft = (inc, now = Date.now()) => Math.max(0, inc.started + egg(inc.id).need.hours * 3600000 - now);
export const canHatch = (s, now = Date.now()) => !!s.incubator && eggProgress(s.incubator, now) >= 1;

export const SPECIES_ART = ["puffu", "mochiri", "leafin", "embee", "gemmy", "nocto"];

// ---------------------------------------------------------------- egg machines (gacha)
// Odds are shown in the app. Coin machine: everyday eggs, 3 pulls a day. Diamond machine: better eggs and the
// season's limited egg (2%); every 40 diamond pulls without a limited egg the next one is guaranteed (pity).
export const GACHA = {
  coin: { price: 120, cur: "coins", daily: 3, odds: [["bread", 30], ["dots", 30], ["cloud", 10], ["sakura", 10], ["leaf", 10], ["lava", 4.5], ["crystal", 4.5], ["moon", 0.9], ["secret", 0.1]] },
  gem: { price: 30, cur: "gems", pity: 40, odds: [["cloud", 14], ["sakura", 13], ["leaf", 13], ["lava", 18], ["crystal", 17], ["moon", 17], ["cosmos", 5.5], ["@lim", 2], ["secret", 0.5]] },
};
export const limEggNow = (now = Date.now()) => LIM_EGGS.find((e) => e.season === seasonOf(now).id);
export function gachaState(s, now = Date.now()) {
  const day = dayKey(now);
  if (!s.gacha || s.gacha.day !== day) s.gacha = { day, coin: 0, pity: s.gacha?.pity || 0 };
  return s.gacha;
}
/** One pull: { ok, egg, why }. why: full | money | limit */
export function pullGacha(s, kind, now = Date.now(), rnd = Math.random) {
  const m = GACHA[kind], g = gachaState(s, now);
  if (s.eggs.length >= RULES.maxEggs) return { ok: false, why: "full" };
  if (kind === "coin" && g.coin >= m.daily) return { ok: false, why: "limit" };
  if ((s[m.cur] || 0) < m.price) return { ok: false, why: "money" };
  s[m.cur] -= m.price;
  let id;
  if (kind === "gem" && g.pity + 1 >= m.pity) id = "@lim";
  else { let t = rnd() * m.odds.reduce((a, [, w]) => a + w, 0); for (const [eid, w] of m.odds) { if ((t -= w) < 0) { id = eid; break; } } id ||= m.odds[0][0]; }
  if (kind === "coin") g.coin++;
  if (kind === "gem") g.pity = id === "@lim" ? 0 : g.pity + 1;
  if (id === "@lim") id = limEggNow(now).id;
  const e = { uid: uid("egg"), id };
  s.eggs.push(e);
  return { ok: true, egg: e };
}

/** Hatch: a random monster no one has had before (seed rerolled until its look is new). */
export function hatch(s, now = Date.now(), rnd = Math.random) {
  if (!canHatch(s, now)) return null;
  const inc = s.incubator; let g, tries = 0;
  do { g = makeGenome(Math.floor(rnd() * 2 ** 32), inc.id); g.art = SPECIES_ART[Math.floor(rnd() * SPECIES_ART.length)]; g.hue = Math.round(rnd() * 360); tries++; }
  while (s.looks.includes(lookKey(g) + g.art + g.hue) && tries < 50);
  s.looks.push(lookKey(g) + g.art + g.hue);
  const ed = egg(inc.id);
  if (ed.limited) { g.limited = ed.season; g.rarity = "legendary"; }
  if (ed.secret) { g.secret = true; g.rarity = "legendary"; }
  const pet = { uid: uid("mon"), g, name: g.name, stage: 1, path: null, xp: 0, good: 0, evil: 0, hunger: 80, happy: 70, born: now, lastFed: now, trait: rollTrait(rnd), care: { food: 0, play: 0, pet: 0, hungry: 0 } };
  s.pets.push(pet);
  if (!s.partner) s.partner = pet.uid;
  s.incubator = null;
  const events = [{ kind: "hatched", text: `${pet.name} ฟักออกมาแล้ว!`, pet: pet.uid }];
  if (s.unlocked < EGGS.length) { s.unlocked++; giveEgg(s, s.unlocked, events, () => (s.unlocked - 1) / s.unlocked + 0.0001); }
  else giveEgg(s, s.unlocked, events, rnd);
  return { pet, events };
}

// ---------------------------------------------------------------- evolution
export function canEvolve(p) {
  return (p.stage === 1 && p.xp >= RULES.xp.stage2) || (p.stage === 2 && p.xp >= RULES.xp.stage3);
}
export function evolve(s, petUid) {
  const p = s.pets.find((x) => x.uid === petUid);
  if (!p || !canEvolve(p)) return null;
  const before = p.path;
  p.stage++; p.path = alignment(p) >= 0.5 ? "good" : "evil"; s.gems = (s.gems || 0) + GEMS.evolve;
  return { pet: p, turned: before && before !== p.path };
}

// ---------------------------------------------------------------- daily budget result
/**
 * For every finished day since the last check, compare that day's spending with the daily budget
 * (monthly budget / days in that month) and give the partner a good or evil bonus.
 * spentByDay: { 'YYYY-MM-DD': baht } from the app's records. Days with no record at all are skipped.
 */
export function settleDays(s, spentByDay, now = Date.now()) {
  const out = [];
  const todayK = dayKey(now), budget = s.settings?.budget || 0, p = partner(s);
  if (!s.settled) { s.settled = dayKey(now - 86400000); return out; }
  if (!budget || !p) { s.settled = dayKey(now - 86400000); return out; }
  const d = new Date(s.settled); d.setDate(d.getDate() + 1);
  for (let i = 0; i < 31 && dayKey(d) < todayK; i++, d.setDate(d.getDate() + 1)) {
    const k = dayKey(d);
    if (!(k in spentByDay)) continue;
    const daily = budget / new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
    const ok = spentByDay[k] <= daily;
    if (ok) p.good += RULES.dayBonus; else p.evil += RULES.dayBonus;
    out.push({ day: k, ok, spent: spentByDay[k], daily: Math.round(daily) });
  }
  s.settled = dayKey(now - 86400000);
  return out;
}

// ---------------------------------------------------------------- hunger, feeding, mood
export function tick(s, now = Date.now()) {
  for (const p of s.pets) {
    const last = p.tickAt || p.born; const days = (now - last) / 86400000;
    if (days <= 0) continue;
    const was = p.hunger;
    p.hunger = Math.max(0, p.hunger - days * RULES.hungerPerDay);
    if (was >= 20 && p.hunger < 20) care(p, "hungry");
    p.happy = Math.max(0, p.happy - days * (p.hunger < 30 ? 14 : 6));
    p.tickAt = now;
  }
}
export function mood(s, p, now = Date.now()) {
  const h = new Date(now).getHours();
  if (h >= 23 || h < 6) return "sleep";
  if (p.hunger < 25 || p.happy < 25) return "sad";
  if (p.happy >= 70 && p.hunger >= 50) return "happy";
  return "normal";
}
export function feed(s, petUid, foodId) {
  const p = s.pets.find((x) => x.uid === petUid), f = SHOP.food.find((x) => x.id === foodId);
  if (!p || !f || !(s.inventory[foodId] > 0)) return false;
  s.inventory[foodId]--;
  p.hunger = Math.min(100, p.hunger + f.hunger); p.happy = Math.min(100, p.happy + f.happy);
  care(p, "food");
  return true;
}

// ---------------------------------------------------------------- shop
export function buy(s, itemId, now = Date.now()) {
  const it = item(itemId); if (!it) return { ok: false, why: "ไม่มีของชิ้นนี้" };
  s.bgs ||= ["meadow"]; s.fxs ||= ["none"];
  // already owned: tapping just switches to it (no coins needed)
  if (it.fx && s.fxs.includes(it.fx)) { s.fx = it.fx; return { ok: true, events: [], used: true }; }
  if (SHOP.bg.includes(it) && s.bgs.includes(it.id)) { s.bg = it.id; return { ok: true, events: [], used: true }; }
  if (SHOP.decor.includes(it) && s.decor.includes(it.id)) return { ok: false, why: "มีแล้ว" };
  s.props ||= [];
  if (it.prop && s.props.includes(it.prop)) return { ok: false, why: "มีแล้ว ใส่ได้ที่หน้ามอน" };
  if (s.coins < it.price) return { ok: false, why: "เหรียญไม่พอ" };
  if (it.prop) { s.coins -= it.price; s.props.push(it.prop); return { ok: true, events: [] }; }
  if (it.fx) { s.coins -= it.price; s.fxs.push(it.fx); s.fx = it.fx; return { ok: true, events: [] }; }
  if (it.weekly) {
    const w = (s.weekly[weekKey(now)] ||= { done: [], mystery: 0 });
    if (w.mystery >= it.weekly) return { ok: false, why: "สัปดาห์นี้ซื้อครบแล้ว" };
    if (s.eggs.length >= RULES.maxEggs) return { ok: false, why: "ช่องเก็บไข่เต็ม" };
    w.mystery++;
  }
  s.coins -= it.price;
  const events = [];
  if (SHOP.food.includes(it)) s.inventory[it.id] = (s.inventory[it.id] || 0) + 1;
  else if (SHOP.decor.includes(it)) s.decor.push(it.id);
  else if (SHOP.bg.includes(it)) { s.bgs.push(it.id); s.bg = it.id; }
  else if (it.id === "mystery_egg") giveEgg(s, s.unlocked, events);
  return { ok: true, events };
}

// ---------------------------------------------------------------- diamonds
// Free drips are small on purpose (diamonds are meant to be the top-up currency later).
export const GEMS = { streak7: 2, evolve: 3, hoursPerGem: 4 };
/** Diamonds to finish the incubation time now: 1 per 4 hours left (min 1). Slips and record days still count. */
export function rushCost(inc, now = Date.now()) {
  if (!inc) return 0;
  const left = egg(inc.id).need.hours * 36e5 - (now - inc.started);
  return left <= 0 ? 0 : Math.max(1, Math.ceil(left / (GEMS.hoursPerGem * 36e5)));
}
export function rushEgg(s, now = Date.now()) {
  const cost = rushCost(s.incubator, now);
  if (!cost) return { ok: false, why: "ครบเวลาแล้ว" };
  if ((s.gems || 0) < cost) return { ok: false, why: `เพชรไม่พอ (ต้องใช้ ${cost} 💎)`, cost };
  s.gems -= cost; s.incubator.started = now - egg(s.incubator.id).need.hours * 36e5;
  return { ok: true, cost };
}
/** Hatch potion: coins take 1 hour off the egg, a few per day so coins can't skip long eggs outright. */
export const POTION = { price: 40, hours: 1, perDay: 3 };
export function potionsLeft(s, now = Date.now()) {
  const d = dayKey(now);
  return s.potion?.day === d ? Math.max(0, POTION.perDay - s.potion.used) : POTION.perDay;
}
export function usePotion(s, now = Date.now()) {
  if (!s.incubator) return { ok: false, why: "ยังไม่มีไข่ในตู้ฟัก" };
  if (!rushCost(s.incubator, now)) return { ok: false, why: "ครบเวลาแล้ว ฟักได้เลย" };
  if (!potionsLeft(s, now)) return { ok: false, why: `วันนี้ใช้ยาครบ ${POTION.perDay} ขวดแล้ว พรุ่งนี้มาใหม่นะ` };
  if (s.coins < POTION.price) return { ok: false, why: `เหรียญไม่พอ (ต้องใช้ ${POTION.price})` };
  const d = dayKey(now);
  s.potion = s.potion?.day === d ? { day: d, used: s.potion.used + 1 } : { day: d, used: 1 };
  s.coins -= POTION.price; s.incubator.started -= POTION.hours * 36e5;
  return { ok: true, left: potionsLeft(s, now) };
}
/** Roll one limited hat of the current season. float is uniform 0..1 (lower = rarer look and flames). */
export function buyLimited(s, now = Date.now(), rnd = Math.random) {
  const se = seasonOf(now);
  if ((s.gems || 0) < LIM_PRICE) return { ok: false, why: `เพชรไม่พอ (ต้องใช้ ${LIM_PRICE} 💎)` };
  s.gems -= LIM_PRICE;
  const float = Math.round(rnd() * 1e6) / 1e6;
  const it = { uid: uid("lim"), base: rollModel(se.id, rnd), float, fx: rollEffect(float, rnd), season: `${se.id}-${new Date(now).getFullYear()}`, got: now };
  (s.items ||= []).push(it);
  return { ok: true, item: it };
}
/** Put a limited hat on (head slot) or take it off. */
export function wearLimited(s, petUid, itemUid) {
  const p = s.pets.find((x) => x.uid === petUid), it = (s.items || []).find((x) => x.uid === itemUid);
  if (!p || !it) return false;
  p.wear ||= {};
  if (p.wear.head === "lim_" + it.uid) { delete p.wear.head; delete p.limHead; }
  else { p.wear.head = "lim_" + it.uid; p.limHead = { uid: it.uid, base: it.base, float: it.float, fx: it.fx }; }
  return true;
}

// ---------------------------------------------------------------- savings jars
// Putting money in a jar is a promise to yourself, so it is rewarded gently (no coins per deposit,
// a small good-energy bonus once a day). Finishing a jar (target >= 500, open >= 7 days) gives a real prize.
export const GOAL = { minTarget: 500, minDays: 7, dailyGood: 10, prizeCoins: 60 };
export function addGoal(s, { name, icon = "🐷", target }, now = Date.now()) {
  target = Math.round(+target);
  if (!name || !(target >= GOAL.minTarget)) return null;
  const g = { id: uid("goal"), name: String(name).slice(0, 30), icon, target, saved: 0, created: now, done: null, log: [] };
  (s.goals ||= []).push(g); return g;
}
export function depositGoal(s, id, amount, now = Date.now()) {
  const g = (s.goals || []).find((x) => x.id === id), events = [];
  amount = Math.round(+amount * 100) / 100;
  if (!g || g.done || !(amount > 0)) return { ok: false, events };
  g.saved = Math.round((g.saved + amount) * 100) / 100; g.log.push([dayKey(now), amount]);
  const t = today(s, now), p = partner(s);
  if (p && !t.goalGood) { t.goalGood = 1; p.good += GOAL.dailyGood; events.push({ kind: "goal", text: `หยอดกระปุกวันนี้ ${p.name} ได้พลังดี +${GOAL.dailyGood}` }); }
  if (g.saved >= g.target) {
    g.done = now;
    if (now - g.created >= GOAL.minDays * 864e5) {
      s.coins += GOAL.prizeCoins; events.push({ kind: "goal-done", text: `เก็บครบ "${g.name}" แล้ว! +${GOAL.prizeCoins} เหรียญ + ไข่ 1 ใบ` });
      giveEgg(s, Math.min(EGGS.length, s.unlocked + 1), events);
    } else events.push({ kind: "goal-done", text: `เก็บครบ "${g.name}" แล้ว! (รางวัลใหญ่ต้องเปิดกระปุกไว้อย่างน้อย ${GOAL.minDays} วัน)` });
  }
  return { ok: true, events };
}
export function withdrawGoal(s, id, amount) {
  const g = (s.goals || []).find((x) => x.id === id); amount = +amount;
  if (!g || !(amount > 0) || amount > g.saved) return false;
  g.saved = Math.round((g.saved - amount) * 100) / 100; if (g.saved < g.target) g.done = null; return true;
}

// ---------------------------------------------------------------- recurring bills
export function addBill(s, { name, icon = "🧾", amount, day, cat = "bill" }) {
  amount = Math.round(+amount * 100) / 100; day = Math.min(31, Math.max(1, Math.round(+day)));
  if (!name || !(amount > 0)) return null;
  const b = { id: uid("bill"), name: String(name).slice(0, 30), icon, amount, day, cat, paid: null };
  (s.bills ||= []).push(b); return b;
}
/** Bills of this month with status: paid | overdue | today | soon (<= 5 days) | later */
export function billsStatus(s, now = Date.now()) {
  const d = new Date(now), mk = dayKey(now).slice(0, 7), dim = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
  return (s.bills || []).map((b) => {
    const due = Math.min(b.day, dim), left = due - d.getDate();
    const status = b.paid === mk ? "paid" : left < 0 ? "overdue" : left === 0 ? "today" : left <= 5 ? "soon" : "later";
    return { ...b, due, left, status };
  }).sort((a, b) => (a.status === "paid") - (b.status === "paid") || a.left - b.left);
}
/** Mark this month's bill paid. On time (on/before the due day) = +5 coins and +5 good, once per month. */
export function payBill(s, id, now = Date.now()) {
  const st = billsStatus(s, now).find((b) => b.id === id); const b = (s.bills || []).find((x) => x.id === id);
  if (!b || !st || st.status === "paid") return null;
  b.paid = dayKey(now).slice(0, 7);
  const onTime = st.left >= 0;
  if (onTime) { s.coins += 5; const p = partner(s); if (p) p.good += 5; }
  return { onTime, bill: b };
}

// ---------------------------------------------------------------- dress up
/** Put an owned prop on a monster (one per slot); the same prop again takes it off. */
export function wear(s, petUid, propId) {
  const p = s.pets.find((x) => x.uid === petUid), it = prop(propId);
  if (!p || !it || !(s.props || []).includes(propId)) return false;
  p.wear ||= {};
  if (p.wear[it.slot] === propId) delete p.wear[it.slot]; else p.wear[it.slot] = propId;
  if (it.slot === "head") delete p.limHead;
  return true;
}

// ---------------------------------------------------------------- minigames
/** Minigames may give a few coins a day, never more than the cap. */
export function gameReward(s, wanted, now = Date.now()) {
  const t = today(s, now);
  const give = Math.max(0, Math.min(Math.floor(wanted), RULES.cap.gameCoins - t.gameCoins));
  t.gameCoins += give; s.coins += give; return give;
}

// ---------------------------------------------------------------- weekly missions (real habits, not amounts)
export const MISSIONS = [
  { id: "days5", name: "บันทึกครบ 5 วันในสัปดาห์", reward: 40, check: (st) => st.days >= 5 },
  { id: "scan8", name: "สแกนสลิป 8 ใบ", reward: 30, check: (st) => st.scans >= 8 },
  { id: "less", name: "รายจ่ายน้อยกว่าสัปดาห์ก่อน", reward: 50, good: 30, check: (st) => st.days >= 4 && st.prevOut > 0 && st.out < st.prevOut },
];
/** stats: { days, scans, out, prevOut } for the current week, computed by the app from its records. */
export function weeklyStatus(s, stats, now = Date.now()) {
  const w = (s.weekly[weekKey(now)] ||= { done: [], mystery: 0 });
  return MISSIONS.map((m) => ({ ...m, done: w.done.includes(m.id), ready: !w.done.includes(m.id) && m.check(stats) }));
}
export function claimMission(s, id, stats, now = Date.now()) {
  const st = weeklyStatus(s, stats, now).find((m) => m.id === id);
  if (!st || !st.ready) return false;
  s.weekly[weekKey(now)].done.push(id);
  s.coins += st.reward;
  const p = partner(s); if (p && st.good) p.good += st.good;
  return true;
}


// ---------------------------------------------------------------- weekly race tournament (vs hard AI)
// One entry a week: heat -> semi-final -> final. Finish in the top 2 to go through. 1st in the final wins gems.
export const TOUR = { rounds: ["รอบคัดเลือก", "รอบรองชนะเลิศ", "รอบชิงชนะเลิศ"], gems: 5, coins: { 2: 30, 3: 15, 4: 8 }, advance: 2 };
export function tourState(s, now = Date.now()) {
  const wk = weekKey(new Date(now));
  if (!s.tour || s.tour.week !== wk) s.tour = { week: wk, round: 0, out: false, place: null, done: false };
  return s.tour;
}
/** Record a tournament race result (place 1-4). Returns { next, prize: {gems, coins}, done }. */
export function tourResult(s, place, now = Date.now()) {
  const t = tourState(s, now);
  if (t.done) return { done: true, prize: null };
  const final = t.round === TOUR.rounds.length - 1;
  if (!final && place <= TOUR.advance) { t.round++; return { next: true, prize: null, done: false }; }
  t.done = true; t.out = !final || place > 1; t.place = final ? place : null;
  const prize = { gems: 0, coins: 0 };
  if (final && place === 1) prize.gems = TOUR.gems;
  else if (final) prize.coins = TOUR.coins[place] || 0;
  s.gems = (s.gems || 0) + prize.gems; s.coins += prize.coins;
  return { next: false, prize, done: true };
}
