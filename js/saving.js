// Savings techniques ("โหมดพิเศษ"). The user picks one or more; each has its own tracker.
// Pure functions over (state, transactions, now) so they're unit-tested in tests/saving.test.mjs.
// Checking in on a technique (once a day) gives the partner monster a little good energy.

export const NEEDS = ["food", "travel", "bill", "health", "study", "home"];       // 50/30/20: needs vs wants
export const TECHS = [
  { id: "w52", icon: "📅", name: "ออม 52 สัปดาห์", short: "สัปดาห์ที่ n เก็บ n × 10 บาท ครบปีได้ 13,780",
    how: "สัปดาห์แรกเก็บ 10 บาท สัปดาห์ที่สอง 20 บาท เพิ่มทีละ 10 จนครบ 52 สัปดาห์ เริ่มน้อยๆ ไม่รู้สึกหนัก แต่สิ้นปีได้ก้อนใหญ่", kind: "grid", cells: 52, unit: 10 },
  { id: "d365", icon: "🗓️", name: "ออม 365 วัน", short: "วันละช่อง เลือกเก็บ 1–365 บาท ครบปีได้ 66,795",
    how: "มีตาราง 1 ถึง 365 ทุกวันเลือกช่องที่ยังไม่ได้ติ๊ก 1 ช่องแล้วเก็บเงินเท่าเลขนั้น วันไหนเงินตึงเลือกเลขน้อย วันไหนสบายเลือกเลขมาก", kind: "grid", cells: 365, unit: 1 },
  { id: "note50", icon: "💵", name: "เก็บแบงก์ 50", short: "ได้แบงก์ 50 มาเมื่อไหร่ เก็บทันที",
    how: "ทุกครั้งที่ได้แบงก์ 50 เป็นเงินทอน ให้เก็บใส่กระปุกเลย ไม่เอาไปใช้ กดนับทุกใบที่เก็บ", kind: "counter", unit: 50 },
  { id: "r503020", icon: "🥧", name: "กฎ 50/30/20", short: "รายรับแบ่ง จำเป็น 50% · อยากได้ 30% · ออม 20%",
    how: "แบ่งรายรับของเดือนเป็น 3 ส่วน: ของจำเป็น (อาหาร เดินทาง ที่พัก บิล) ไม่เกิน 50% ของที่อยากได้ (ช้อปปิ้ง บันเทิง) ไม่เกิน 30% และเก็บออม 20% แอปคำนวณจากรายการที่จดให้เอง", kind: "split" },
  { id: "payfirst", icon: "🥇", name: "ออมก่อนใช้", short: "ได้เงินมาปุ๊บ กันไว้ออมก่อน x%",
    how: "พอมีรายรับเข้ามา ให้แบ่งเก็บตามเปอร์เซ็นต์ที่ตั้งไว้ก่อน แล้วค่อยใช้ส่วนที่เหลือ แอปบอกว่าเดือนนี้ควรกันไว้เท่าไหร่ และให้กดบันทึกเมื่อกันแล้ว", kind: "percent", pct: 10 },
  { id: "envelope", icon: "✉️", name: "ซองเงินแยกหมวด", short: "ตั้งงบให้แต่ละหมวด ใช้เกินซองไม่ได้",
    how: "แบ่งเงินใส่ซองตามหมวด เช่น อาหาร 3,000 เดินทาง 800 พอซองไหนหมดก็หยุดใช้หมวดนั้น แอปแสดงว่าแต่ละซองเหลือเท่าไหร่จากรายจ่ายที่จด", kind: "envelope" },
  { id: "nospend", icon: "🚫", name: "วันไม่ใช้เงิน", short: "ตั้งเป้าวันที่ไม่จ่ายอะไรเลยในเดือน",
    how: "เลือกวันที่จะไม่ใช้เงินเลย (ห่อข้าวไป อยู่บ้าน) แอปนับจากวันที่ไม่มีรายจ่ายในเดือนนี้ ยิ่งได้มาก ยิ่งเก็บได้เยอะ", kind: "nospend", target: 8 },
  { id: "roundup", icon: "🪙", name: "ปัดเศษเข้ากระปุก", short: "จ่าย 47 ปัดเป็น 50 เก็บส่วนต่าง 3 บาท",
    how: "ทุกรายจ่ายปัดขึ้นเป็นหลักสิบ แล้วเก็บส่วนต่างไว้ เช่น จ่าย 47 บาท เก็บเพิ่ม 3 บาท แอปรวมยอดที่ควรเก็บของเดือนนี้ให้", kind: "roundup", step: 10 },
  { id: "jars6", icon: "🏺", name: "กระปุก 6 ใบ", short: "แบ่งรายรับ 55/10/10/10/10/5",
    how: "แบ่งรายรับเป็น 6 กระปุก: ใช้จ่ายจำเป็น 55% · ออมระยะยาว 10% · ลงทุน/อิสรภาพการเงิน 10% · เรียนรู้ 10% · ให้รางวัลตัวเอง 10% · แบ่งปัน 5% แอปคำนวณแต่ละกระปุกจากรายรับเดือนนี้", kind: "jars" },
  { id: "skip", icon: "🧋", name: "งดของโปรดวันละแก้ว", short: "งดชานม/กาแฟวันไหน เก็บเงินแก้วนั้น",
    how: "เลือกของที่ซื้อบ่อย เช่น ชานม 45 บาท วันไหนงดได้ ให้กดบันทึก แอปรวมว่าเก็บได้เท่าไหร่แล้ว", kind: "skip", price: 45 },
];
export const tech = (id) => TECHS.find((t) => t.id === id);
export const JARS6 = [["ใช้จ่ายจำเป็น", 55, "#ff9f6e"], ["ออมระยะยาว", 10, "#5fd3a4"], ["ลงทุน", 10, "#56c8f0"], ["เรียนรู้", 10, "#8fb3ff"], ["ให้รางวัลตัวเอง", 10, "#ff8fc8"], ["แบ่งปัน", 5, "#ffd166"]];

const dayKey = (t) => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
const monthOf = (now) => dayKey(now).slice(0, 7);
const sumBy = (txs, f) => txs.filter(f).reduce((a, t) => a + t.amount, 0);

export function start(s, id, now = Date.now(), opts = {}) {
  const t = tech(id); if (!t) return null;
  s.saving ||= { active: {} };
  s.saving.active[id] = { started: now, ticks: [], count: 0, saved: 0, checkins: [], pct: opts.pct ?? t.pct, target: opts.target ?? t.target, price: opts.price ?? t.price, limits: opts.limits || {} };
  return s.saving.active[id];
}
export const stop = (s, id) => { if (s.saving?.active) delete s.saving.active[id]; };
export const active = (s) => Object.keys(s.saving?.active || {}).filter(tech);

/** Record a check-in action; returns { good } energy for the partner (once per technique per day). */
let curState = null; // the state passed to tick/add, so check-ins also count toward quests
function checkin(st, now) {
  const dk = dayKey(now);
  if (curState) { curState.saving.days ||= []; if (!curState.saving.days.includes(dk)) curState.saving.days.push(dk); }
  if (st.checkins.includes(dk)) return 0;
  st.checkins.push(dk); return 5;
}

// Saving quests: rewards for the number of different days you saved (any technique). Some rewards can't be bought.
export const QUESTS = [
  { id: "q3", days: 3, name: "ออมครบ 3 วัน", reward: { coins: 30 }, text: "+30 เหรียญ" },
  { id: "q7", days: 7, name: "ออมครบ 7 วัน", reward: { egg: true }, text: "ไข่สุ่ม 1 ใบ" },
  { id: "q14", days: 14, name: "ออมครบ 14 วัน", reward: { prop: "piggy_hat" }, text: "หมวกหมูออมสิน (หาได้จากการออมเท่านั้น)" },
  { id: "q30", days: 30, name: "ออมครบ 30 วัน", reward: { prop: "saver_crown", gems: 5 }, text: "มงกุฎนักออมทองคำ + 💎5" },
  { id: "q60", days: 60, name: "ออมครบ 60 วัน", reward: { egg: true, gems: 10 }, text: "ไข่สุ่ม + 💎10" },
];
export function saveDays(s) {
  const set = new Set(s.saving?.days || []);
  for (const st of Object.values(s.saving?.active || {})) for (const d of st.checkins) set.add(d);
  return set.size;
}
export const questState = (s, q) => (s.saving?.claimed || []).includes(q.id) ? "claimed" : saveDays(s) >= q.days ? "ready" : "locked";
/** Mark a ready quest as claimed and return its reward ({coins, gems, egg, prop}); the caller hands it out. */
export function claim(s, id) {
  const q = QUESTS.find((x) => x.id === id); if (!q || questState(s, q) !== "ready") return null;
  s.saving ||= { active: {} }; s.saving.claimed ||= []; s.saving.claimed.push(id); return q.reward;
}
export function tick(s, id, cell, now = Date.now()) {            // grid techniques: toggle a cell (1-based)
  curState = s;
  const st = s.saving?.active?.[id], t = tech(id); if (!st || t.kind !== "grid" || cell < 1 || cell > t.cells) return null;
  const i = st.ticks.indexOf(cell);
  if (i >= 0) { st.ticks.splice(i, 1); return { good: 0, on: false }; }
  st.ticks.push(cell); return { good: checkin(st, now), on: true };
}
export function add(s, id, now = Date.now(), amount) {           // counter / skip / percent: record one saving
  curState = s;
  const st = s.saving?.active?.[id], t = tech(id); if (!st) return null;
  if (t.kind === "counter") st.count++;
  else if (t.kind === "skip") { st.count++; st.saved += st.price; }
  else st.saved += Math.max(0, +amount || 0);
  return { good: checkin(st, now) };
}

/** Everything a technique's card needs to draw progress. */
export function progress(s, id, txs, now = Date.now()) {
  const t = tech(id), st = s.saving?.active?.[id]; if (!t || !st) return null;
  const mk = monthOf(now), mtx = txs.filter((x) => x.date?.slice(0, 7) === mk);
  const inc = sumBy(mtx, (x) => x.type === "in"), out = sumBy(mtx, (x) => x.type === "out");
  switch (t.kind) {
    case "grid": {
      const saved = st.ticks.reduce((a, c) => a + c * t.unit, 0), goal = (t.cells * (t.cells + 1) / 2) * t.unit;
      const week = Math.min(t.cells, Math.floor((now - st.started) / (7 * 864e5)) + 1);
      return { saved, goal, frac: saved / goal, done: st.ticks.length, total: t.cells, next: t.id === "w52" ? week : null };
    }
    case "counter": return { saved: st.count * t.unit, count: st.count };
    case "skip": return { saved: st.saved, count: st.count, price: st.price };
    case "percent": { const goal = Math.round(inc * st.pct / 100); return { saved: st.saved, goal, frac: goal ? Math.min(1, st.saved / goal) : 0, inc, pct: st.pct }; }
    case "split": {
      const needs = sumBy(mtx, (x) => x.type === "out" && NEEDS.includes(x.cat)), wants = out - needs, save = inc - out;
      const f = (v) => (inc ? v / inc : 0);
      return { inc, rows: [["จำเป็น", needs, 0.5, f(needs) <= 0.5], ["อยากได้", wants, 0.3, f(wants) <= 0.3], ["ออม", save, 0.2, f(save) >= 0.2]].map(([name, v, cap, ok]) => ({ name, v, cap, frac: f(v), ok })) };
    }
    case "envelope": return { rows: Object.entries(st.limits).filter(([, v]) => v > 0).map(([cat, limit]) => { const spent = sumBy(mtx, (x) => x.type === "out" && x.cat === cat); return { cat, limit, spent, left: limit - spent, frac: spent / limit }; }) };
    case "nospend": {
      const today = dayKey(now), d0 = +today.slice(8), spent = new Set(mtx.filter((x) => x.type === "out").map((x) => x.date));
      let free = 0; for (let d = 1; d < d0; d++) if (!spent.has(`${mk}-${String(d).padStart(2, "0")}`)) free++;
      return { free, target: st.target, frac: Math.min(1, free / st.target) };
    }
    case "roundup": { const saved = mtx.filter((x) => x.type === "out").reduce((a, x) => a + ((t.step - (x.amount % t.step)) % t.step), 0); return { saved, n: mtx.filter((x) => x.type === "out").length }; }
    case "jars": return { inc, rows: JARS6.map(([name, pct, color]) => ({ name, pct, color, v: Math.round(inc * pct / 100) })) };
  }
  return null;
}
