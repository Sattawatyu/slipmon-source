import test from "node:test";
import assert from "node:assert/strict";
import { rollTrait, ensureTrait, care, grownTrait, raceStats, START_TRAITS } from "../js/traits.js";
import { step, boost, jump, makeRivals, MODES } from "../js/games/race.js";
import { points } from "../js/games/guess.js";
import * as G from "../js/game.js";

const pet = (o = {}) => ({ uid: "mon_x", g: { rarity: "common" }, stage: 1, xp: 0, good: 0, evil: 0, hunger: 80, happy: 70, ...o });

test("hatch trait is one of the start traits; old pets get a stable one", () => {
  assert.ok(START_TRAITS.includes(rollTrait(() => 0.99)));
  const a = ensureTrait(pet()), b = ensureTrait(pet());
  assert.equal(a.trait, b.trait);
});

test("care grows a second trait only after a clear habit", () => {
  const p = pet(); ensureTrait(p);
  assert.equal(grownTrait(p), null);
  for (let i = 0; i < 5; i++) care(p, "play");
  assert.equal(grownTrait(p), "athlete");
  const q = pet({ good: 300 }); assert.equal(grownTrait(q), "kind");
});

test("race stats rise with level and stay 1-100", () => {
  const lo = raceStats(pet()), hi = raceStats(pet({ stage: 3, xp: 900, g: { rarity: "legendary" } }));
  assert.ok(hi.power > lo.power + 15);
  for (const k of ["spd", "sta", "acc", "luk"]) assert.ok(hi[k] >= 1 && hi[k] <= 100);
});

test("race: boosting is faster and costs stamina; hurdles trip you unless you jump", () => {
  const st = { spd: 50, sta: 50, acc: 50, luk: 0 }, m = MODES.sprint, no = () => 1;
  const a = { stats: st, pos: 0, sta: 1 }, b = { stats: st, pos: 0, sta: 1 };
  boost(b); assert.ok(b.sta < 1);
  step(a, 0.5, m, no); step(b, 0.5, m, no); assert.ok(b.pos > a.pos);
  const h = { stats: st, pos: 9, sta: 1, hurdles: [10] }; step(h, 0.2, m, no); assert.ok(h.stunT > 0);
  const j = { stats: st, pos: 9, sta: 1, hurdles: [10] }; jump(j); step(j, 0.2, m, no); assert.ok(!(j.stunT > 0));
});

test("tournament rivals are stronger than normal ones", () => {
  const me = { spd: 50, sta: 50, acc: 50, luk: 50 };
  const avg = (rs) => rs.reduce((t, r) => t + r.stats.spd, 0) / rs.length;
  let n = 0, h = 0; for (let i = 0; i < 30; i++) { n += avg(makeRivals(me)); h += avg(makeRivals(me, { hard: true, round: 2 })); }
  assert.ok(h > n + 5);
});

test("weekly tournament: advance with top 2, gems only for winning the final, once a week", () => {
  const s = G.newState(); s.gems = 0; const now = new Date("2026-12-07T10:00:00").getTime();
  assert.equal(G.tourResult(s, 2, now).next, true);
  assert.equal(G.tourResult(s, 1, now).next, true);
  const r = G.tourResult(s, 1, now); assert.equal(r.prize.gems, G.TOUR.gems); assert.equal(s.gems, G.TOUR.gems);
  assert.equal(G.tourResult(s, 1, now).done, true); assert.equal(s.gems, G.TOUR.gems);
  const next = now + 7 * 864e5; assert.equal(G.tourState(s, next).round, 0);
  const t = G.newState(); assert.equal(G.tourResult(t, 3, now).prize.gems, 0);   // out in the heat
});

test("guess-the-price points", () => {
  assert.equal(points(45, 45), 20);
  assert.equal(points(200, 45), 0);
});
