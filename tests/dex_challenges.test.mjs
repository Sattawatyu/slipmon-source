import { test } from "node:test";
import assert from "node:assert/strict";
import { CATALOG, syncDex, dexStats } from "../js/dex.js";
import { CHALLENGES, weekKey, challengeProgress, checkInChallenge, claimChallenge, equipPropOnPartner } from "../js/challenges.js";
import { prop } from "../js/props.js";

test("dex: catalog has all 30 forms and unlocks evolutionary predecessors from pets", () => {
  assert.equal(CATALOG.length, 30);
  const S = {
    pets: [
      { uid: "p1", stage: 3, path: "good", g: { art: "puffu", rarity: "epic", hue: 20, seed: 100 } },
      { uid: "p2", stage: 1, path: null,   g: { art: "nocto", rarity: "legendary", secret: true, hue: 190, seed: 200 } },
    ],
  };
  const dex = syncDex(S);
  assert.ok(dex.forms.puffu_baby, "predecessor baby unlocked");
  assert.ok(dex.forms.puffu_good2, "predecessor good2 unlocked");
  assert.ok(dex.forms.puffu_good3, "current good3 unlocked");
  assert.equal(dex.forms.puffu_evil2, undefined, "undiscovered evil2 stays silhouette");
  assert.ok(dex.forms.nocto_baby, "nocto baby unlocked");
  assert.ok(dex.rarities.includes("epic"));
  assert.ok(dex.rarities.includes("secret"));

  const st = dexStats(S);
  assert.equal(st.found, 4);
  assert.equal(st.total, 30);
  assert.equal(st.byArt.puffu, 3);
  assert.equal(st.byArt.nocto, 1);
  assert.equal(st.byArt.gemmy, 0);
});

test("weekly challenges: check-ins, tx-based progress, claim exclusive prop once, and equip", () => {
  const S = { coins: 10, props: [], pets: [{ uid: "u1", name: "ปุย", stage: 1, g: { art: "puffu" }, wear: {} }], partner: "u1" };
  const mon = Date.parse("2026-12-07T10:00:00Z");
  const tue = Date.parse("2026-12-08T10:00:00Z");
  const wed = Date.parse("2026-12-09T10:00:00Z");
  assert.equal(weekKey(mon), weekKey(wed));

  // Skip coffee 3 days: check in 3 different days (same day twice is ignored)
  assert.equal(checkInChallenge(S, "no_coffee_3", mon).ok, true);
  assert.equal(checkInChallenge(S, "no_coffee_3", mon).ok, false);
  assert.equal(checkInChallenge(S, "no_coffee_3", tue).ok, true);
  assert.equal(checkInChallenge(S, "no_coffee_3", wed).ok, true);

  const coffee = CHALLENGES.find((c) => c.id === "no_coffee_3");
  assert.equal(challengeProgress(S, [], coffee, wed).status, "ready");

  const claimed = claimChallenge(S, [], "no_coffee_3", wed);
  assert.equal(claimed.ok, true);
  assert.equal(claimed.prop.id, "matcha_hat");
  assert.equal(prop("matcha_hat").exclusive, true);
  assert.ok(S.props.includes("matcha_hat"));
  assert.equal(S.coins, 40);
  // Cannot claim twice in same week
  assert.equal(claimChallenge(S, [], "no_coffee_3", wed).ok, false);
  // Equip on partner
  assert.equal(equipPropOnPartner(S, "matcha_hat"), true);
  assert.equal(S.pets[0].wear.head, "matcha_hat");

  // Auto progress from real slips for log_5_days
  const txs = [
    { date: "2026-12-07", type: "expense", amount: 50, category: "food" },
    { date: "2026-12-08", type: "expense", amount: 80, category: "food" },
    { date: "2026-12-09", type: "expense", amount: 90, category: "food" },
    { date: "2026-12-10", type: "expense", amount: 60, category: "food" },
    { date: "2026-12-11", type: "expense", amount: 40, category: "food" },
  ];
  const log5 = CHALLENGES.find((c) => c.id === "log_5_days");
  assert.equal(challengeProgress(S, txs, log5, wed).done, 5);
  assert.equal(challengeProgress(S, txs, log5, wed).status, "ready");
});
