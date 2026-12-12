// Builds demo data (state + transactions) for screenshots: node scripts/demo_state.mjs > demo.json
import * as G from "../js/game.js";
const now = Date.now(), D = 864e5;
const s = G.newState(now - 20 * D);
s.settings.myNames = ["ทดสอบ"]; s.settings.budget = 9000;
const day = (n) => G.dayKey(now - n * D);
// hatch one partner earlier
G.incubate(s, s.eggs[0].uid, now - 19 * D);
s.incubator.slips = 3; s.incubator.days = [day(19), day(18)];
const r = G.hatch(s, now - 18 * D, (() => { let x = 0.37; return () => (x = (x * 9301 + 49297) % 233280 / 233280); })());
r.pet.name = "ฟูฟู";
const tx = [];
const add = (n, o) => { const t = { id: G.uid("tx"), date: day(n), time: `${10 + (n % 9)}:${String((n * 7) % 60).padStart(2, "0")}`, source: "scan", created: now - n * D, ...o };
  G.addTx(s, t, now - n * D + 3600e3); tx.push(t); };
const shops = [["7-Eleven", "food", 65], ["BTS Skytrain", "travel", 47], ["ร้านกาแฟหอมกรุ่น", "food", 85], ["SHOPEE PAY", "shop", 349], ["ข้าวมันไก่ป้าแดง", "food", 50], ["NETFLIX", "fun", 169], ["ร้านยาใกล้บ้าน", "health", 120]];
for (let n = 16; n >= 1; n--) {
  const [p, c, a] = shops[n % shops.length];
  add(n, { type: "out", amount: a + (n % 3) * 10, cat: c, party: p, key: `demo${n}` });
  if (n % 2) add(n, { type: "out", amount: 45, cat: "food", party: "ข้าวเหนียวหมูปิ้ง", source: "manual" });
}
add(15, { type: "in", amount: 8000, cat: "salary", party: "ค่าขนมจากแม่", key: "in1" });
add(6, { type: "in", amount: 1200, cat: "side", party: "งานฟรีแลนซ์", key: "in2" });
s.coins = 2400; s.inventory = { onigiri: 2, pudding: 1 };
s.decor = ["fence", "flower", "sunflower", "tree", "lamp"];
// a second egg already incubating and almost done
s.eggs.push({ uid: "egg_demo2", id: "cloud" });
G.incubate(s, "egg_demo2", now - 30 * 3600e3);
s.incubator.slips = 4; s.incubator.days = [day(2), day(1)];
const p = G.partner(s); p.xp = 95; p.hunger = 72; p.happy = 81; p.tickAt = now;
s.settled = day(1);
console.log(JSON.stringify({ app: "slipmon", v: 1, state: s, tx }));
