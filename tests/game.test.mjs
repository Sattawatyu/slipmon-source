import test from "node:test";
import assert from "node:assert/strict";
import * as G from "../js/game.js";
import { egg } from "../js/monster.js";

const T0 = new Date("2026-12-01T10:00:00").getTime();
const H = 3600000, D = 24 * H;
const tx = (o = {}) => ({ id: G.uid("tx"), type: "out", amount: 100, date: "2026-12-01", source: "scan", ...o });

function withPet(now = T0) {
  const s = G.newState(now);
  G.incubate(s, s.eggs[0].uid, now);
  s.incubator.slips = 99; s.incubator.days = ["a", "b", "c"]; s.incubator.started = now - 1000 * H;
  G.hatch(s, now, () => 0.3);
  return s;
}

test("scan gives flat coins, not proportional to the amount", () => {
  const a = G.newState(T0), b = G.newState(T0);
  G.addTx(a, tx({ amount: 50 }), T0); G.addTx(b, tx({ amount: 500000 }), T0);
  assert.equal(a.coins, b.coins);
  assert.equal(a.coins, 30 + G.RULES.coins.scan + G.RULES.coins.firstOfDay);
});

test("daily caps stop coin farming", () => {
  const s = G.newState(T0); const start = s.coins;
  for (let i = 0; i < 20; i++) G.addTx(s, tx({ key: "k" + i }), T0);
  for (let i = 0; i < 20; i++) G.addTx(s, tx({ source: "manual" }), T0);
  const max = G.RULES.cap.scans * G.RULES.coins.scan + G.RULES.cap.manual * G.RULES.coins.manual + G.RULES.coins.firstOfDay;
  assert.equal(s.coins - start, max);
});

test("same slip twice earns nothing the second time", () => {
  const s = G.newState(T0);
  G.addTx(s, tx({ key: "QR1" }), T0); const c = s.coins;
  const r = G.addTx(s, tx({ key: "QR1" }), T0);
  assert.equal(s.coins, c); assert.ok(r.events.some((e) => e.kind === "dup"));
});

test("old slips are recorded without reward", () => {
  const s = G.newState(T0); const c = s.coins;
  const r = G.addTx(s, tx({ date: "2026-11-01" }), T0);
  assert.equal(s.coins, c); assert.ok(r.events.some((e) => e.kind === "old"));
});

test("delete takes back exactly what was given", () => {
  const s = withPet(); const before = JSON.parse(JSON.stringify(s));
  G.incubate(s, s.eggs[0].uid, T0);
  const snap = JSON.stringify({ coins: s.coins, pets: s.pets, inc: s.incubator, seen: s.seen });
  const t = tx({ key: "Z", type: "in", amount: 900 });
  G.addTx(s, t, T0); assert.notEqual(s.coins, before.coins);
  G.deleteTx(s, t);
  const p = s.pets[0];
  assert.equal(JSON.stringify({ coins: s.coins, pets: s.pets.map((x) => ({ ...x, lastFed: p.lastFed })), inc: s.incubator, seen: s.seen }),
    JSON.stringify({ ...JSON.parse(snap), pets: JSON.parse(snap).pets.map((x) => ({ ...x, lastFed: p.lastFed })) }));
});

test("energy: income is good, spending is evil, sqrt and capped per day", () => {
  const s = withPet(); const p = G.partner(s);
  G.addTx(s, tx({ type: "in", amount: 10000, key: "a" }), T0);
  assert.equal(p.good, 100); assert.equal(p.evil, 0);
  G.addTx(s, tx({ amount: 10000, key: "b" }), T0);
  assert.equal(p.evil, G.RULES.cap.energyPerDay - 100);  // daily cap shared
});

test("egg hatches on time alone, longer for better grades; money never speeds it up", () => {
  const s = G.newState(T0); G.incubate(s, s.eggs[0].uid, T0);
  const n = egg(s.incubator.id).need;
  G.addTx(s, tx({ key: "big", amount: 9999999 }), T0);
  assert.equal(G.canHatch(s, T0 + n.hours * H - 1), false, "time not up");
  assert.equal(G.canHatch(s, T0 + n.hours * H), true, "no slips or days needed");
  assert.ok(egg("cosmos").need.hours > egg("cloud").need.hours && egg("cloud").need.hours > egg("bread").need.hours);
});

test("hatched monsters are unique and the first becomes partner", () => {
  const s = G.newState(T0); const looks = new Set();
  for (let i = 0; i < 40; i++) {
    s.eggs = [{ uid: "e" + i, id: "bread" }];
    G.incubate(s, "e" + i, T0); s.incubator.slips = 99; s.incubator.days = [1, 2, 3]; s.incubator.started = 0;
    const r = G.hatch(s, T0); looks.add(G.SPECIES_ART.length && r.pet.g.art + r.pet.g.hue + r.pet.g.seed);
  }
  assert.equal(new Set(s.looks).size, 40);
  assert.equal(s.partner, s.pets[0].uid);
});

test("evolution path follows the good/evil balance", () => {
  const s = withPet(); const p = G.partner(s);
  p.xp = G.RULES.xp.stage2; p.good = 10; p.evil = 80;
  assert.equal(G.evolve(s, p.uid).pet.path, "evil");
  p.xp = G.RULES.xp.stage3; p.good = 500;
  const r = G.evolve(s, p.uid);
  assert.equal(p.stage, 3); assert.equal(p.path, "good"); assert.equal(r.turned, true);
});

test("budget days: under budget = good bonus, over = evil", () => {
  const s = withPet(); s.settings.budget = 3100;       // 100/day in December
  G.settleDays(s, {}, T0);                             // first run just sets the mark
  const p = G.partner(s); const g0 = p.good, e0 = p.evil;
  const r = G.settleDays(s, { "2026-12-01": 50, "2026-12-02": 300 }, T0 + 2 * D);
  assert.equal(r.length, 2);
  assert.equal(p.good - g0, G.RULES.dayBonus); assert.equal(p.evil - e0, G.RULES.dayBonus);
  assert.equal(G.settleDays(s, { "2026-12-01": 50 }, T0 + 2 * D).length, 0, "never counted twice");
});

test("shop: coins, owned decor, weekly mystery egg", () => {
  const s = G.newState(T0); s.coins = 1000;
  assert.ok(G.buy(s, "onigiri", T0).ok); assert.equal(s.inventory.onigiri, 1);
  assert.ok(G.buy(s, "fence", T0).ok); assert.equal(G.buy(s, "fence", T0).ok, false);
  assert.ok(G.buy(s, "mystery_egg", T0).ok); assert.equal(G.buy(s, "mystery_egg", T0).ok, false);
  s.coins = 0; assert.equal(G.buy(s, "cake", T0).why, "เหรียญไม่พอ");
});

test("minigame coins are capped per day", () => {
  const s = G.newState(T0); const c = s.coins;
  G.gameReward(s, 20, T0); G.gameReward(s, 20, T0); G.gameReward(s, 999, T0);
  assert.equal(s.coins - c, G.RULES.cap.gameCoins);
});

test("feeding uses inventory and fills hunger", () => {
  const s = withPet(); const p = G.partner(s); p.hunger = 10;
  assert.equal(G.feed(s, p.uid, "fish"), false);
  s.inventory.fish = 1; assert.equal(G.feed(s, p.uid, "fish"), true);
  assert.equal(p.hunger, 50); assert.equal(s.inventory.fish, 0);
});

test("backgrounds: buy once, then tapping again just switches", () => {
  const s = G.newState(T0); s.coins = 500;
  assert.ok(G.buy(s, "beach", T0).ok); assert.equal(s.bg, "beach"); assert.equal(s.coins, 280);
  assert.ok(G.buy(s, "meadow", T0).used); assert.equal(s.bg, "meadow");
  assert.ok(G.buy(s, "beach", T0).used); assert.equal(s.coins, 280);
});

test("effects: buy, switch, and owned items switch even with 0 coins", () => {
  const s = G.newState(T0); s.coins = 200;
  assert.ok(G.buy(s, "fx_sakura", T0).ok); assert.equal(s.fx, "sakura"); assert.equal(s.coins, 20);
  assert.equal(G.buy(s, "fx_snow", T0).why, "เหรียญไม่พอ");
  s.coins = 0; assert.ok(G.buy(s, "fx_none", T0).used); assert.equal(s.fx, "none");
  assert.ok(G.buy(s, "fx_sakura", T0).used); assert.equal(s.fx, "sakura");
});

test("props: buy once, wear one per slot, toggle off", () => {
  const s = withPet(); s.coins = 1000; const p = G.partner(s);
  assert.equal(G.wear(s, p.uid, "shades"), false, "not owned yet");
  assert.ok(G.buy(s, "prop_shades", T0).ok); assert.ok(G.buy(s, "prop_glasses", T0).ok);
  assert.equal(G.buy(s, "prop_shades", T0).ok, false);
  G.wear(s, p.uid, "shades"); assert.equal(p.wear.face, "shades");
  G.wear(s, p.uid, "glasses"); assert.equal(p.wear.face, "glasses");
  G.wear(s, p.uid, "glasses"); assert.equal(p.wear.face, undefined);
});

test("monster insights come from real records", async () => {
  const { insights } = await import("../js/insights.js");
  const now = new Date("2026-12-10T12:00:00").getTime();
  const TX = [
    { date: "2026-12-10", type: "out", amount: 120, cat: "food", party: "ร้านกาแฟ" },
    { date: "2026-12-03", type: "out", amount: 880, cat: "food", party: "ร้านกาแฟ" },
    { date: "2026-12-01", type: "in", amount: 5000, cat: "salary" },
  ];
  const lines = insights(TX, { settings: { budget: 3100 }, streak: 4 }, now);
  assert.ok(lines.some((l) => l.includes("วันนี้ใช้ไป 120")));
  assert.ok(lines.some((l) => l.includes("อาหาร") && l.includes("1,000")));
  assert.ok(lines.some((l) => l.includes("เหลืองบ 2,100") && l.includes("วันละ 95")));
  assert.ok(lines.some((l) => l.includes("80%")));
});

test("savings jar: daily good bonus once, prize only after 7 days", () => {
  const s = withPet(); const p = G.partner(s); const g0 = p.good;
  assert.equal(G.addGoal(s, { name: "x", target: 100 }), null, "target too small");
  const g = G.addGoal(s, { name: "หูฟัง", target: 1000 }, T0);
  G.depositGoal(s, g.id, 300, T0); G.depositGoal(s, g.id, 300, T0);
  assert.equal(p.good - g0, G.GOAL.dailyGood);
  const c = s.coins, eggs = s.eggs.length;
  const quick = G.addGoal(s, { name: "เร็ว", target: 500 }, T0);
  G.depositGoal(s, quick.id, 500, T0 + H);
  assert.equal(s.coins, c, "no prize when finished too fast");
  G.depositGoal(s, g.id, 400, T0 + 8 * D);
  assert.equal(s.coins, c + G.GOAL.prizeCoins); assert.equal(s.eggs.length, eggs + 1); assert.ok(g.done);
});

test("bills: status by due day and on-time bonus once a month", () => {
  const s = withPet(); const now = new Date("2026-12-10T09:00:00").getTime();
  const net = G.addBill(s, { name: "เน็ต", amount: 599, day: 12 });
  const rent = G.addBill(s, { name: "ค่าหอ", amount: 3500, day: 5 });
  const st = G.billsStatus(s, now);
  assert.equal(st.find((b) => b.id === rent.id).status, "overdue");
  assert.equal(st.find((b) => b.id === net.id).status, "soon");
  const c = s.coins;
  assert.equal(G.payBill(s, net.id, now).onTime, true); assert.equal(s.coins, c + 5);
  assert.equal(G.payBill(s, net.id, now), null, "already paid");
  assert.equal(G.payBill(s, rent.id, now).onTime, false); assert.equal(s.coins, c + 5);
  assert.equal(G.billsStatus(s, new Date("2027-01-02T09:00:00").getTime()).find((b) => b.id === net.id).status, "later");
});

test("diamonds: rush the hatch time, cost 1 per 4h left", () => {
  const s = G.newState(); s.gems = 10;
  s.eggs = [{ uid: "c1", id: "cosmos" }]; G.incubate(s, "c1", T0);
  const cost = G.rushCost(s.incubator, T0);
  assert.equal(cost, 6, "24h egg = 6 diamonds");
  const r = G.rushEgg(s, T0);
  assert.equal(r.ok, true); assert.equal(s.gems, 10 - cost);
  assert.equal(G.rushCost(s.incubator, T0), 0);
  assert.equal(G.canHatch(s, T0), true, "rushed egg is ready");
  assert.equal(G.rushEgg(s, T0).ok, false);
});

test("limited hats: model by tier, float decides wear, low floats roll effects", async () => {
  const L = await import("../js/limited.js");
  const s = G.newState(); s.gems = 100;
  const a = G.buyLimited(s, T0, () => 0.001); const b = G.buyLimited(s, T0, () => 0.9);
  assert.equal(s.gems, 100 - 2 * L.LIM_PRICE);
  assert.equal(L.effect(a.item.fx).tier, "mythic"); assert.equal(L.wearOf(a.item.float).id, "FN");
  assert.equal(b.item.fx, null); assert.equal(L.wearOf(b.item.float).id, "BS");
  assert.equal(L.HATS[a.item.base].season, "winter");
  assert.equal(L.HATS[a.item.base].tier, "common", "rnd 0.001 picks the first (common) model");
  assert.equal(L.HATS[L.rollModel("winter", () => 0.999)].tier, "legendary");
  assert.equal(G.buyLimited(s, T0).ok, false, "not enough diamonds");
  assert.equal(L.seasonOf(new Date("2026-12-05").getTime()).hats.length, 4);
  assert.equal(new Date(L.seasonOf(new Date("2026-12-05").getTime()).end).getMonth(), 2, "winter ends 1 March");
  assert.equal(L.fxOf({ float: 0.003 }).id, "flame_blue", "old items keep their flames");
  const pet = withPet(); pet.items = s.items; const p = G.partner(pet);
  assert.ok(G.wearLimited(pet, p.uid, a.item.uid)); assert.equal(p.limHead.fx, a.item.fx);
  for (const id of Object.keys(L.HATS)) assert.ok(L.limSVG({ uid: "t", base: id, float: 0.01, fx: "flame_blue" }).includes("lim-flame"), id);
  for (const e of L.EFFECTS) if (e.kind !== "flame") assert.ok(L.auraHTML({ base: "winter", float: 0, fx: e.id }).includes("aura"), e.id);
  assert.equal(L.EFFECTS.length, 19); assert.equal(Object.keys(L.HATS).length, 16);
});

test("store: switched off, grant() adds what a verified purchase gives", async () => {
  const ST = await import("../js/store.js");
  assert.equal(ST.PAYMENTS_ENABLED, false);
  assert.equal((await ST.purchase("gems_60")).ok, false);
  const s = G.newState(); s.gems = 0;
  ST.grant(s, "gems_180"); assert.equal(s.gems, 200);
  ST.grant(s, "starter"); ST.grant(s, "starter"); assert.equal(s.gems, 400, "starter only once");
  ST.grant(s, "plus_month", T0); assert.ok(s.plusUntil > T0);
});

test("hatch potion: coins take 1h off, 3 per day, refuses when ready or broke", () => {
  const s = G.newState(); s.coins = 1000;
  s.eggs = [{ uid: "m1", id: "moon" }]; G.incubate(s, "m1", T0);
  const before = G.timeLeft(s.incubator, T0);
  for (let i = 0; i < 3; i++) assert.equal(G.usePotion(s, T0).ok, true);
  assert.equal(G.timeLeft(s.incubator, T0), before - 3 * H);
  assert.equal(s.coins, 1000 - 3 * G.POTION.price);
  assert.equal(G.usePotion(s, T0).ok, false, "limit 3 a day");
  assert.equal(G.potionsLeft(s, T0 + D), 3, "resets next day");
  s.coins = 10; assert.equal(G.usePotion(s, T0 + D).ok, false, "not enough coins");
  s.coins = 1000; s.incubator.started = T0 - 30 * H; assert.equal(G.usePotion(s, T0 + D).ok, false, "already ready");
});
