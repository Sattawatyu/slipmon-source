import test from "node:test";
import assert from "node:assert/strict";
import * as B from "../js/games/boardlogic.js";

const game = () => B.newGame([{ name: "A" }, { name: "B", bot: true }], () => 0.99);

test("passing start pays salary; buying and rent move money", () => {
  const G = game();
  let r = B.rollMove(G, 1); assert.equal(r.decision, "buy"); assert.ok(B.buy(G));
  assert.equal(G.players[0].cash, B.START_CASH - 60); assert.equal(G.owner[1], 0);
  B.endTurn(G); r = B.rollMove(G, 1);
  assert.equal(G.players[1].cash, B.START_CASH - 6); assert.equal(G.players[0].cash, B.START_CASH - 60 + 6);
  G.players[0].pos = 19; B.endTurn(G); B.rollMove(G, 2);
  assert.equal(G.players[0].cash, B.START_CASH - 54 + B.SALARY);
});

test("full colour group doubles rent; upgrades raise it", () => {
  const G = game(); G.owner[1] = 0; G.owner[3] = 0;
  assert.equal(B.rent(G, 1), 12);
  G.level[1] = 2; assert.equal(B.rent(G, 1), 30);
});

test("go-to-nap tile skips the next turn", () => {
  const G = game(); G.players[0].pos = 16; B.rollMove(G, 2);
  assert.equal(G.players[0].pos, B.NAP); assert.equal(G.players[0].nap, 1);
  B.endTurn(G); B.endTurn(G);
  assert.equal(B.rollMove(G).skipped, true);
});

test("going broke hands property to the creditor and ends a 2-player game", () => {
  const G = game(); G.owner[19] = 1; G.level[19] = 2; G.owner[16] = 1; G.players[0].cash = 10; G.players[0].pos = 18;
  G.players[0].nap = 0; G.players[0].pos = 17;
  B.rollMove(G, 2);
  assert.equal(G.players[0].out, true);
  B.endTurn(G); assert.equal(G.over, true);
  assert.equal(B.ranking(G)[0].name, "B");
});

test("bots keep a cash reserve", () => {
  const G = game(); G.turn = 1; G.players[1].pos = 19; G.players[1].cash = 300;
  assert.equal(B.botWants(G, "buy"), false);
  G.players[1].cash = 900; assert.equal(B.botWants(G, "buy"), true);
});

test("isLocalTurn allows bots to act offline and host to run bots online", () => {
  const G = B.newGame([
    { uid: "u1", name: "Me" },
    { uid: "u2", name: "Friend" },
    { name: "Bot", bot: true },
  ]);
  // Offline (!net): every seat including bots runs on this device
  assert.equal(B.isLocalTurn(G, 0, null), true);
  assert.equal(B.isLocalTurn(G, 1, null), true);
  assert.equal(B.isLocalTurn(G, 2, null), true);
  // Online as host: controls self + bots, waits for remote friend
  const hostNet = { me: "u1", isHost: true };
  assert.equal(B.isLocalTurn(G, 0, hostNet), true);
  assert.equal(B.isLocalTurn(G, 1, hostNet), false);
  assert.equal(B.isLocalTurn(G, 2, hostNet), true);
  // Online as guest: controls only self
  const guestNet = { me: "u2", isHost: false };
  assert.equal(B.isLocalTurn(G, 0, guestNet), false);
  assert.equal(B.isLocalTurn(G, 1, guestNet), true);
  assert.equal(B.isLocalTurn(G, 2, guestNet), false);
});

test("full 4-bot game runs to completion without stalling", () => {
  let s = 42;
  const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 0x100000000; };
  const G = B.newGame([
    { name: "B1", bot: true },
    { name: "B2", bot: true },
    { name: "B3", bot: true },
    { name: "B4", bot: true },
  ], rnd);
  let steps = 0;
  while (!G.over && steps < 200) {
    assert.equal(B.isLocalTurn(G, G.turn, null), true);
    const pick = B.botPickCard(G);
    if (pick) B.useCard(G, pick.index, pick.opt);
    const r = B.rollMove(G);
    if (r.decision && !B.current(G).out && B.botWants(G, r.decision)) {
      if (r.decision === "buy") B.buy(G); else B.upgrade(G);
    }
    B.endTurn(G);
    steps++;
  }
  assert.equal(G.over, true);
  assert.ok(steps > 0 && steps < 200);
  assert.equal(B.ranking(G).length, 4);
});

test("action cards: control die, rent shield, bonus, collect, turbo, fly", () => {
  const G = game();
  // Control die card forces exact die roll
  G.players[0].cards = ["control", "shield", "bonus", "collect", "turbo", "fly"];
  assert.equal(B.useCard(G, 0, { die: 3 }).ok, true);
  let r = B.rollMove(G);
  assert.equal(r.die, 3);
  assert.equal(G.players[0].pos, 3);

  // Shield blocks opponent rent once
  G.owner[5] = 1;
  assert.equal(B.useCard(G, 0).ok, true); // shield
  assert.equal(G.players[0].shield, true);
  const cashBefore = G.players[0].cash;
  r = B.rollMove(G, 2); // lands on 5 (owned by player 1)
  assert.equal(G.players[0].cash, cashBefore);
  assert.equal(G.players[0].shield, false);
  assert.ok(r.events.some((e) => e.t === "shielded"));

  // Bonus adds +120
  assert.equal(B.useCard(G, 0).ok, true);
  assert.equal(G.players[0].cash, cashBefore + 120);

  // Collect takes 40 from player 1
  const p1Before = G.players[1].cash;
  assert.equal(B.useCard(G, 0).ok, true);
  assert.equal(G.players[1].cash, p1Before - 40);
  assert.equal(G.players[0].cash, cashBefore + 160);

  // Turbo rolls two dice
  assert.equal(B.useCard(G, 0).ok, true);
  r = B.rollMove(G);
  assert.ok(r.die >= 1 && r.die2 >= 1);
  assert.equal(r.path.length, r.die + r.die2);

  // Fly returns to start with salary
  const cashBeforeFly = G.players[0].cash;
  assert.equal(B.useCard(G, 0).ok, true);
  assert.equal(G.players[0].pos, 0);
  assert.equal(G.players[0].cash, cashBeforeFly + B.SALARY);
});
