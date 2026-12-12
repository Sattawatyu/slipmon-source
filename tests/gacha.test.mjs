import test from "node:test";
import assert from "node:assert/strict";
import * as G from "../js/game.js";

const fresh = () => { const s = G.newState(); s.eggs = []; s.coins = 10000; s.gems = 10000; return s; };
const now = new Date(2026, 11, 5).getTime();

test("odds add up to 100% in both machines", () => {
  for (const k of ["coin", "gem"]) assert.equal(Math.round(G.GACHA[k].odds.reduce((a, [, w]) => a + w, 0) * 100) / 100, 100);
});
test("coin machine: 3 pulls a day, resets next day", () => {
  const s = fresh();
  for (let i = 0; i < 3; i++) assert.ok(G.pullGacha(s, "coin", now).ok);
  assert.equal(G.pullGacha(s, "coin", now).why, "limit");
  s.eggs = []; assert.ok(G.pullGacha(s, "coin", now + 864e5).ok);
});
test("diamond machine pity gives the season's limited egg", () => {
  const s = fresh(); s.gacha = { day: G.dayKey(now), coin: 0, pity: G.GACHA.gem.pity - 1 };
  const r = G.pullGacha(s, "gem", now, () => 0);
  assert.equal(r.egg.id, "lim_winter"); assert.equal(s.gacha.pity, 0);
});
test("full egg slots or no money block a pull and cost nothing", () => {
  const s = fresh(); s.eggs = Array.from({ length: 6 }, (_, i) => ({ uid: "e" + i, id: "bread" }));
  assert.equal(G.pullGacha(s, "gem", now).why, "full"); assert.equal(s.gems, 10000);
  const t = fresh(); t.gems = 5; assert.equal(G.pullGacha(t, "gem", now).why, "money");
});
test("limited and secret eggs hatch special monsters", () => {
  for (const [id, key] of [["lim_winter", "limited"], ["secret", "secret"]]) {
    const s = fresh(); s.eggs = [{ uid: "x", id }]; G.incubate(s, "x", now);
    const r = G.hatch(s, now + 2 * 864e5);
    assert.ok(r.pet.g[key]); assert.equal(r.pet.g.rarity, "legendary");
  }
});
