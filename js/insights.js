// Short, friendly comments the monster says, made from the user's own records (no AI, works offline).
import { category } from "./categorize.js";

const day = (d) => { const x = new Date(d); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}-${String(x.getDate()).padStart(2, "0")}`; };
const fmt = (n) => Math.round(n).toLocaleString("th-TH");

export function insights(TX, S, now = Date.now()) {
  const out = [], today = day(now), month = today.slice(0, 7);
  const mtx = TX.filter((t) => t.date.slice(0, 7) === month);
  const spent = mtx.filter((t) => t.type === "out").reduce((a, t) => a + t.amount, 0);
  const income = mtx.filter((t) => t.type === "in").reduce((a, t) => a + t.amount, 0);
  if (!TX.some((t) => t.date === today)) out.push("วันนี้ยังไม่ได้จดเลยน้า 📝");
  else {
    const t = TX.filter((x) => x.date === today && x.type === "out").reduce((a, x) => a + x.amount, 0);
    if (t) out.push(`วันนี้ใช้ไป ${fmt(t)} บาทแล้วนะ`);
  }
  // biggest category this month
  const byCat = {};
  for (const t of mtx) if (t.type === "out") byCat[t.cat] = (byCat[t.cat] || 0) + t.amount;
  const top = Object.entries(byCat).sort((a, b) => b[1] - a[1])[0];
  if (top && spent) out.push(`เดือนนี้หมด${category(top[0]).name}ไป ${fmt(top[1])} บาท ${category(top[0]).icon}`);
  // budget pace
  const budget = S.settings?.budget || 0;
  if (budget) {
    const d = new Date(now), dim = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate(), left = dim - d.getDate() + 1;
    const remain = budget - spent;
    out.push(remain > 0 ? `เหลืองบ ${fmt(remain)} ใช้ได้วันละ ${fmt(remain / left)} นะ` : `เดือนนี้เกินงบไป ${fmt(-remain)} แล้ว 😵`);
  }
  if (income && spent < income) out.push(`เดือนนี้เก็บได้ ${Math.round((1 - spent / income) * 100)}% แล้ว เก่งมาก!`);
  // same place many times
  const places = {};
  for (const t of mtx) if (t.type === "out" && t.party) places[t.party] = (places[t.party] || 0) + 1;
  const fav = Object.entries(places).sort((a, b) => b[1] - a[1])[0];
  if (fav && fav[1] >= 4) out.push(`ไป ${fav[0].slice(0, 14)} มา ${fav[1]} ครั้งแล้วเดือนนี้`);
  if ((S.streak || 0) >= 3) out.push(`จดต่อเนื่อง ${S.streak} วันแล้ว 🔥`);
  return out;
}
