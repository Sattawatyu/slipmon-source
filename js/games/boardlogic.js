// Monster Land: a property-trading board game (own design: everyday Thai shops, bills, mystery boxes & playable action cards).
// Pure rules, no DOM, so it can be unit-tested. 2-4 players; each is human (same device) or a bot.

export const START_CASH = 800, SALARY = 100, MAX_ROUNDS = 20, MAX_HAND = 3;

export const GROUPS = { brown: "#b07a4f", sky: "#5bbcff", pink: "#ff7eb6", gold: "#f2b632" };
export const TILES = [
  { k: "start", name: "จุดเริ่ม", icon: "🏁" },
  { k: "prop", name: "ร้านข้าวมันไก่", icon: "🍗", group: "brown", price: 60 },
  { k: "chance", name: "กล่องสุ่ม", icon: "🎁" },
  { k: "prop", name: "ร้านชานม", icon: "🧋", group: "brown", price: 60 },
  { k: "tax", name: "ค่าบิล", icon: "🧾", amount: 50 },
  { k: "transit", name: "ป้ายรถเมล์", icon: "🚌", price: 100 },
  { k: "prop", name: "ตลาดนัด", icon: "🛍️", group: "sky", price: 100 },
  { k: "prop", name: "ร้านขนม", icon: "🍩", group: "sky", price: 100 },
  { k: "chance", name: "กล่องสุ่ม", icon: "🎁" },
  { k: "prop", name: "ร้านเกม", icon: "🎮", group: "sky", price: 120 },
  { k: "nap", name: "นอนกลางวัน", icon: "😴" },
  { k: "prop", name: "คาเฟ่แมว", icon: "🐱", group: "pink", price: 140 },
  { k: "transit", name: "รถไฟฟ้า", icon: "🚇", price: 100 },
  { k: "prop", name: "ร้านดอกไม้", icon: "💐", group: "pink", price: 140 },
  { k: "prop", name: "โรงหนัง", icon: "🎬", group: "pink", price: 160 },
  { k: "park", name: "สวนสาธารณะ", icon: "🌳" },
  { k: "prop", name: "ห้างสรรพสินค้า", icon: "🏬", group: "gold", price: 200 },
  { k: "chance", name: "กล่องสุ่ม", icon: "🎁" },
  { k: "gonap", name: "ง่วงจัง ไปนอน", icon: "💤" },
  { k: "prop", name: "คอนโดริมน้ำ", icon: "🏙️", group: "gold", price: 240 },
];
export const NAP = TILES.findIndex((t) => t.k === "nap");

export const CARDS = [
  { text: "ได้เงินคืนภาษี", cash: 80 },
  { text: "ลืมยกเลิกแอปรายเดือน", cash: -40 },
  { text: "หยอดกระปุกครบเป้า", cash: 60 },
  { text: "ซื้อของตามโปรเพลินไปหน่อย", cash: -30 },
  { text: "ได้โบนัสพิเศษ", cash: 120 },
  { text: "ค่าซ่อมมือถือ", cash: -70 },
  { text: "กลับไปจุดเริ่ม รับเงินเดือน", go: 0 },
  { text: "เดินหน้าอีก 3 ช่อง", step: 3 },
  { text: "ง่วงมาก ไปนอนกลางวัน", nap: true },
  { text: "เพื่อนคืนเงินที่ยืมไป", cash: 50 },
];

export const ACTION_CARDS = [
  { id: "control", icon: "🎯", name: "เลือกแต้มเต๋า", desc: "กำหนดแต้มเต๋า 1–6 ได้เองในตานี้", color: "#7c6cff" },
  { id: "shield",  icon: "🛡️", name: "กันค่าเช่า", desc: "ยกเว้นค่าเช่า 100% ครั้งถัดไป", color: "#2fb38a" },
  { id: "turbo",   icon: "🚀", name: "เทอร์โบ x2", desc: "ทอยเต๋า 2 ลูก เดินไกลขึ้นในตานี้", color: "#ff7eb6" },
  { id: "bonus",   icon: "💰", name: "โบนัสเงินสด", desc: "รับเงินสดทันที +฿120", color: "#e6a21e" },
  { id: "collect", icon: "⚡", name: "เก็บค่าขนม", desc: "เก็บเงินจากเพื่อนทุกคนคนละ ฿40", color: "#ff627d" },
  { id: "fly",     icon: "✈️", name: "บินกลับจุดเริ่ม", desc: "วาร์ปไปจุดเริ่มทันที +฿100", color: "#3fa9ff" },
];
export const actionCard = (id) => ACTION_CARDS.find((c) => c.id === id);
const drawActionCard = (rnd) => ACTION_CARDS[Math.floor(rnd() * ACTION_CARDS.length)].id;

export function newGame(players, rnd = Math.random) {
  return {
    players: players.map((p, i) => ({
      id: i, uid: p.uid || null, name: p.name, bot: !!p.bot, sprite: p.sprite, hue: p.hue || 0,
      cash: START_CASH, pos: 0, nap: 0, out: false,
      cards: [drawActionCard(rnd)], shield: false, turbo: false, pickDie: 0,
    })),
    owner: {}, level: {},           // tile index -> player id / upgrade level 0-2
    turn: 0, round: 1, over: false, log: [], rnd,
  };
}

const groupTiles = (g) => TILES.map((t, i) => (t.group === g ? i : -1)).filter((i) => i >= 0);
export const ownsGroup = (G, pid, g) => groupTiles(g).every((i) => G.owner[i] === pid);
export const upgradeCost = (i) => Math.round(TILES[i].price / 2);

export function rent(G, i) {
  const t = TILES[i], o = G.owner[i];
  if (o === undefined) return 0;
  if (t.k === "transit") return 25 * TILES.filter((x, j) => x.k === "transit" && G.owner[j] === o).length;
  const base = Math.round(t.price / 10), lv = G.level[i] || 0;
  if (lv) return base * [1, 3, 5][lv];
  return ownsGroup(G, o, t.group) ? base * 2 : base;
}

export function worth(G, p) {
  let w = p.cash;
  for (const [i, o] of Object.entries(G.owner)) if (o === p.id) w += TILES[i].price + (G.level[i] || 0) * upgradeCost(+i);
  return w;
}

const pay = (G, from, to, amt) => {
  from.cash -= amt; if (to) to.cash += amt;
  if (from.cash < 0) bankrupt(G, from, to);
};
function bankrupt(G, p, to) {
  p.out = true; p.cash = 0;
  for (const [i, o] of Object.entries(G.owner)) if (o === p.id) { if (to) G.owner[i] = to.id; else { delete G.owner[i]; delete G.level[i]; } }
  G.log.push({ t: "out", p: p.id });
}

export const current = (G) => G.players[G.turn];
export const alive = (G) => G.players.filter((p) => !p.out);
export const propCount = (G, pid) => Object.values(G.owner).filter((o) => o === pid).length;

/** Whether this device controls seat `i` (offline: all humans & bots; online: host runs bots, each player runs self). */
export function isLocalTurn(G, i, net = null) {
  const p = G.players[i];
  if (!p) return false;
  if (!net) return true;
  return p.bot ? !!net.isHost : p.uid === net.me;
}

/** Play an action card from the current player's hand before rolling. */
export function useCard(G, cardIndex, opt = {}) {
  const p = current(G);
  if (!p || p.out || p.nap > 0) return { ok: false, events: [] };
  if (!Array.isArray(p.cards) || cardIndex < 0 || cardIndex >= p.cards.length) return { ok: false, events: [] };
  const id = p.cards[cardIndex];
  const card = actionCard(id);
  if (!card) return { ok: false, events: [] };
  p.cards.splice(cardIndex, 1);
  const ev = [{ t: "usecard", card }];
  if (id === "control") {
    p.pickDie = Math.max(1, Math.min(6, Math.round(opt.die || 6)));
    ev.push({ t: "pickdie", die: p.pickDie });
  } else if (id === "shield") {
    p.shield = true;
  } else if (id === "turbo") {
    p.turbo = true;
  } else if (id === "bonus") {
    p.cash += 120;
    ev.push({ t: "cardcash", amt: 120 });
  } else if (id === "collect") {
    let total = 0;
    for (const other of G.players) {
      if (other !== p && !other.out) {
        const take = Math.min(40, other.cash + 40); // pay handles bankruptcy cleanly
        pay(G, other, p, 40);
        total += Math.min(40, take);
      }
    }
    ev.push({ t: "collect", amt: total });
  } else if (id === "fly") {
    p.pos = 0;
    p.cash += SALARY;
    ev.push({ t: "salary", amt: SALARY });
  }
  return { ok: true, card, events: ev };
}

/** Roll and move the current player. Returns { die, die2, path, events, decision } where decision is "buy" | "upgrade" | null. */
export function rollMove(G, forced) {
  const p = current(G), ev = [];
  if (p.nap > 0) { p.nap--; ev.push({ t: "napping" }); return { die: 0, die2: 0, path: [], events: ev, decision: null, skipped: true }; }
  const die = forced || (p.pickDie ? p.pickDie : 1 + Math.floor(G.rnd() * 6));
  p.pickDie = 0;
  let die2 = 0;
  if (p.turbo && !forced) {
    p.turbo = false;
    die2 = 1 + Math.floor(G.rnd() * 6);
  }
  const path = moveSteps(G, p, die + die2, ev);
  return { die, die2, path, events: ev, decision: land(G, p, ev) };
}
function moveSteps(G, p, n, ev) {
  const path = [];
  for (let k = 0; k < n; k++) { p.pos = (p.pos + 1) % TILES.length; path.push(p.pos); if (p.pos === 0) { p.cash += SALARY; ev.push({ t: "salary", amt: SALARY }); } }
  return path;
}
function land(G, p, ev) {
  const i = p.pos, t = TILES[i];
  if (t.k === "prop" || t.k === "transit") {
    const o = G.owner[i];
    if (o === undefined) return p.cash >= t.price ? "buy" : null;
    if (o === p.id) return t.k === "prop" && ownsGroup(G, p.id, t.group) && (G.level[i] || 0) < 2 && p.cash >= upgradeCost(i) ? "upgrade" : null;
    const r = rent(G, i), to = G.players[o];
    if (!to.out) {
      if (p.shield) {
        p.shield = false;
        ev.push({ t: "shielded", amt: r, to: o });
      } else {
        pay(G, p, to, r);
        ev.push({ t: "rent", amt: r, to: o });
      }
    }
    return null;
  }
  if (t.k === "tax") { pay(G, p, null, t.amount); ev.push({ t: "tax", amt: t.amount }); }
  if (t.k === "gonap") { p.pos = NAP; p.nap = 1; ev.push({ t: "gonap" }); }
  if (t.k === "chance") {
    const c = CARDS[Math.floor(G.rnd() * CARDS.length)]; ev.push({ t: "card", card: c });
    if (Array.isArray(p.cards) && p.cards.length < MAX_HAND) {
      const gained = drawActionCard(G.rnd);
      p.cards.push(gained);
      ev.push({ t: "gaincard", card: actionCard(gained) });
    }
    if (c.cash) { if (c.cash > 0) p.cash += c.cash; else pay(G, p, null, -c.cash); }
    if (c.go === 0) { p.pos = 0; p.cash += SALARY; ev.push({ t: "salary", amt: SALARY }); }
    if (c.nap) { p.pos = NAP; p.nap = 1; }
    if (c.step) { const extra = moveSteps(G, p, c.step, ev); ev.push({ t: "step", path: extra }); return land(G, p, ev); }
  }
  return null;
}

export function buy(G) { const p = current(G), i = p.pos, t = TILES[i]; if (G.owner[i] !== undefined || p.cash < t.price) return false; p.cash -= t.price; G.owner[i] = p.id; return true; }
export function upgrade(G) { const p = current(G), i = p.pos; if (G.owner[i] !== p.id || (G.level[i] || 0) >= 2 || p.cash < upgradeCost(i)) return false; p.cash -= upgradeCost(i); G.level[i] = (G.level[i] || 0) + 1; return true; }

/** Bot card choice before rolling: returns { index, opt } or null. */
export function botPickCard(G) {
  const p = current(G);
  if (!p || p.out || p.nap > 0 || !p.cards?.length) return null;
  const idx = (id) => p.cards.indexOf(id);
  if (idx("bonus") >= 0) return { index: idx("bonus"), opt: {} };
  if (idx("collect") >= 0) return { index: idx("collect"), opt: {} };
  if (idx("shield") >= 0 && !p.shield && Object.values(G.owner).filter((o) => o !== p.id).length >= 2) {
    return { index: idx("shield"), opt: {} };
  }
  if (idx("control") >= 0 && !p.pickDie) {
    let bestDie = 1, bestScore = -999;
    for (let d = 1; d <= 6; d++) {
      const pos = (p.pos + d) % TILES.length, t = TILES[pos], o = G.owner[pos];
      let s = 0;
      if (pos < p.pos) s += 40;
      if ((t.k === "prop" || t.k === "transit") && o === undefined && p.cash >= t.price + 120) s += 35;
      else if (o !== undefined && o !== p.id) s -= rent(G, pos) * 2;
      else if (t.k === "tax" || t.k === "gonap") s -= 45;
      else if (t.k === "start") s += 30;
      if (s > bestScore) { bestScore = s; bestDie = d; }
    }
    return { index: idx("control"), opt: { die: bestDie } };
  }
  if (idx("turbo") >= 0 && !p.turbo) return { index: idx("turbo"), opt: {} };
  if (idx("fly") >= 0 && p.pos >= 10) return { index: idx("fly"), opt: {} };
  return null;
}

/** Bot decision: keep a cash reserve; buy cheaper places more eagerly, finish colour groups. */
export function botWants(G, decision) {
  const p = current(G), i = p.pos, t = TILES[i];
  if (decision === "buy") {
    const reserve = 120 + G.round * 4;
    const helpsGroup = t.group && groupTiles(t.group).some((j) => G.owner[j] === p.id);
    return p.cash - t.price >= (helpsGroup ? reserve * 0.5 : reserve);
  }
  if (decision === "upgrade") return p.cash - upgradeCost(i) >= 200;
  return false;
}

/** Next player's turn; ends the game when one player is left or after MAX_ROUNDS. */
export function endTurn(G) {
  if (alive(G).length <= 1) { G.over = true; return; }
  do {
    G.turn = (G.turn + 1) % G.players.length;
    if (G.turn === 0) G.round++;
  } while (G.players[G.turn].out);
  if (G.round > MAX_ROUNDS) G.over = true;
}

export function ranking(G) { return G.players.slice().sort((a, b) => (a.out - b.out) || worth(G, b) - worth(G, a)); }
