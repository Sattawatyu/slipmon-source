// Top-up store: products are defined, the UI is built, but buying is switched OFF until real payments
// exist. On Android/iOS this must go through Google Play Billing / Apple In-App Purchase (store rules);
// the purchase() below is the single place to plug that in, and grant() is what a verified purchase does.
export const PAYMENTS_ENABLED = false;

export const GEM_PACKS = [
  { id: "gems_60", gems: 60, bonus: 0, price: 29 },
  { id: "gems_180", gems: 180, bonus: 20, price: 79, tag: "ยอดนิยม" },
  { id: "gems_330", gems: 330, bonus: 50, price: 149 },
  { id: "gems_680", gems: 680, bonus: 140, price: 299, tag: "คุ้มสุด" },
  { id: "gems_1400", gems: 1400, bonus: 400, price: 599 },
];
export const PLUS = {
  id: "plus_month", name: "Slipmon Plus", price: 59, period: "เดือน",
  perks: ["สำรองข้อมูลอัตโนมัติบนคลาวด์ ใช้ได้หลายเครื่อง", "เพชร 10 เม็ดทุกวันที่เข้าแอป", "ตู้ฟักไข่ใบที่ 2 (ฟักพร้อมกัน 2 ใบ)", "ธีมและกรอบโปรไฟล์พิเศษ", "ไม่มีโฆษณา (ถ้าในอนาคตมี)"],
};
export const STARTER = { id: "starter", name: "แพ็กเริ่มต้น", price: 39, gems: 200, extra: "หมวกลิมิเต็ด 1 ใบ + ไข่หายาก 1 ใบ", once: true };

/** Ask the platform store to charge. Returns { ok, why }. */
export async function purchase(productId) {
  if (!PAYMENTS_ENABLED) return { ok: false, why: "ระบบเติมเงินยังไม่เปิด เร็วๆ นี้" };
  // TODO(native): Google Play Billing / StoreKit via a Capacitor plugin, then verify the receipt on a server.
  return { ok: false, why: "ยังไม่ได้เชื่อมต่อระบบชำระเงิน" };
}
/** Give the user what they bought (call only after the purchase is verified). */
export function grant(s, productId, now = Date.now()) {
  const pack = GEM_PACKS.find((p) => p.id === productId);
  if (pack) { s.gems = (s.gems || 0) + pack.gems + pack.bonus; return true; }
  if (productId === PLUS.id) { s.plusUntil = Math.max(s.plusUntil || 0, now) + 30 * 864e5; return true; }
  if (productId === STARTER.id && !s.starterBought) { s.starterBought = true; s.gems = (s.gems || 0) + STARTER.gems; return true; }
  return false;
}
