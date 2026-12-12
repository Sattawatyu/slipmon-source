import { test } from "node:test";
import assert from "node:assert/strict";
import { aiMove, winner } from "../js/games/xo.js";
import { lines, shuffle, aiPick } from "../js/games/bingo.js";

const smart = () => 0.99;   // never takes the random move

test("xo: monster takes a winning move, else blocks", () => {
  assert.equal(aiMove(["O", "O", null, "X", "X", null, null, null, null], smart), 2);
  assert.equal(aiMove(["X", "X", null, null, "O", null, null, null, null], smart), 2);
  assert.equal(aiMove([null, null, null, null, null, null, null, null, null], smart), 4);
  assert.deepEqual(winner(["X", "X", "X", null, null, null, null, null, null]).line, [0, 1, 2]);
  assert.equal(winner(["X", "O", "X", "X", "O", "O", "O", "X", "X"]).who, "draw");
});

test("bingo: counts rows, columns and diagonals; card has 1-25 once", () => {
  const card = [...Array(25)].map((_, i) => i + 1);
  assert.equal(lines(card, new Set([1, 2, 3, 4, 5])), 1);
  assert.equal(lines(card, new Set([1, 7, 13, 19, 25, 2, 3, 4, 5])), 2);
  assert.equal(lines(card, new Set([1, 6, 11, 16, 21, 2, 3, 4, 5, 7, 13, 19, 25])), 3);
  assert.deepEqual([...shuffle()].sort((a, b) => a - b), card);
  assert.equal(aiPick(card, new Set([1, 2, 3, 4])), 5, "monster completes its line");
});
