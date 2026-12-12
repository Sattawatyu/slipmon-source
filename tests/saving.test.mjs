import test from "node:test";
import assert from "node:assert/strict";
import * as V from "../js/saving.js";

const NOW = new Date("2026-12-20T12:00:00").getTime();
const tx = (date, type, amount, cat) => ({ date, type, amount, cat });
const TX = [tx("2026-12-01", "in", 10000, "salary"), tx("2026-12-02", "out", 47, "food"), tx("2026-12-05", "out", 3000, "home"),
  tx("2026-12-06", "out", 2500, "shop"), tx("2026-12-10", "out", 120, "food"), tx("2026-11-30", "out", 999, "food")];

test("10 techniques, start/stop", () => {
  assert.equal(V.TECHS.length, 10);
  const s = {}; V.start(s, "w52", NOW); V.start(s, "jars6", NOW);
  assert.deepEqual(V.active(s), ["w52", "jars6"]); V.stop(s, "w52"); assert.deepEqual(V.active(s), ["jars6"]);
});

test("52-week grid: totals, toggling, one good-energy check-in a day", () => {
  const s = {}; V.start(s, "w52", NOW);
  assert.equal(V.tick(s, "w52", 1, NOW).good, 5); assert.equal(V.tick(s, "w52", 2, NOW).good, 0);
  const p = V.progress(s, "w52", TX, NOW); assert.equal(p.saved, 30); assert.equal(p.goal, 13780); assert.equal(p.next, 1);
  V.tick(s, "w52", 2, NOW); assert.equal(V.progress(s, "w52", TX, NOW).saved, 10, "untick removes it");
  assert.equal(V.tick(s, "w52", 53, NOW), null);
  V.start(s, "d365", NOW); assert.equal(V.progress(s, "d365", TX, NOW).goal, 66795);
});

test("50/30/20 uses this month only", () => {
  const s = {}; V.start(s, "r503020", NOW);
  const p = V.progress(s, "r503020", TX, NOW);
  assert.equal(p.inc, 10000);
  assert.equal(p.rows[0].v, 3167); assert.equal(p.rows[1].v, 2500); assert.equal(p.rows[2].v, 10000 - 5667);
  assert.ok(p.rows.every((r) => r.ok));
});

test("envelope, no-spend days, round-up, jars, pay-first, counters", () => {
  const s = {};
  V.start(s, "envelope", NOW, { limits: { food: 100, shop: 3000 } });
  const e = V.progress(s, "envelope", TX, NOW).rows; assert.equal(e[0].spent, 167); assert.ok(e[0].left < 0); assert.equal(e[1].left, 500);
  V.start(s, "nospend", NOW); assert.equal(V.progress(s, "nospend", TX, NOW).free, 19 - 4);
  V.start(s, "roundup", NOW); assert.equal(V.progress(s, "roundup", TX, NOW).saved, 3 + 0 + 0 + 0);
  V.start(s, "jars6", NOW); assert.equal(V.progress(s, "jars6", TX, NOW).rows[0].v, 5500);
  V.start(s, "payfirst", NOW, { pct: 20 }); V.add(s, "payfirst", NOW, 1500);
  const pf = V.progress(s, "payfirst", TX, NOW); assert.equal(pf.goal, 2000); assert.equal(pf.saved, 1500);
  V.start(s, "note50", NOW); V.add(s, "note50", NOW); V.add(s, "note50", NOW); assert.equal(V.progress(s, "note50", TX, NOW).saved, 100);
  V.start(s, "skip", NOW, { price: 55 }); V.add(s, "skip", NOW); assert.equal(V.progress(s, "skip", TX, NOW).saved, 55);
});

test("saving quests: count distinct days, claim once, exclusive props not in shop", async () => {
  const { PROPS } = await import("../js/props.js");
  const s = { saving: { active: {} } }; V.start(s, "nospend", 0);
  const day = 864e5, base = new Date(2026, 0, 5).getTime();
  for (let i = 0; i < 3; i++) V.add(s, "nospend", base + i * day);
  assert.equal(V.saveDays(s), 3);
  assert.deepEqual(V.claim(s, "q3"), { coins: 30 });
  assert.equal(V.claim(s, "q3"), null, "only once");
  assert.equal(V.claim(s, "q7"), null, "not ready yet");
  V.stop(s, "nospend"); assert.equal(V.saveDays(s), 3, "days kept after stopping");
  assert.ok(PROPS.some((p) => p.id === "piggy_hat" && p.exclusive));
});
