import test from "node:test";
import assert from "node:assert/strict";
import { parseSlip, findDate } from "../js/slip.js";
import { categorize, keyOf } from "../js/categorize.js";

// Generic, made-up slip texts (no real bank layout copied)
const SENT = `โอนเงินสำเร็จ
5 ธ.ค. 69 12:41 น.
จาก นาย สมชาย ใจดี
xxx-x-x1234-x
ไปยัง ร้านกาแฟหอมกรุ่น
xxx-x-x9876-x
จำนวนเงิน 85.00 บาท
ค่าธรรมเนียม 0.00 บาท
เลขที่รายการ: 2026120512410099`;

const RECEIVED = `รับเงินสำเร็จ
01 Dec 2026 09:05
From MS. ANNA LEE
To MR. SOMCHAI JAIDEE
Amount 1,500.00 THB
Ref. No. AB12CD34EF`;

const SHOP = `ชำระเงินสำเร็จ
3 ธันวาคม 2569 20:15
ไปยัง SHOPEE PAY
จำนวน 349.50 บาท
บันทึกช่วยจำ: เคสมือถือ`;

test("sent slip: amount, date, party, ref; fee line ignored", () => {
  const r = parseSlip(SENT, { myNames: ["สมชาย"] });
  assert.equal(r.amount, 85); assert.equal(r.type, "out");
  assert.equal(r.date, "2026-12-05"); assert.equal(r.time, "12:41");
  assert.match(r.counterparty, /ร้านกาแฟ/); assert.equal(r.ref, "2026120512410099");
});

test("received slip to my name is income", () => {
  const r = parseSlip(RECEIVED, { myNames: ["somchai"] });
  assert.equal(r.amount, 1500); assert.equal(r.type, "in"); assert.equal(r.date, "2026-12-01");
  assert.match(r.counterparty, /ANNA/);
});

test("full Thai month + memo", () => {
  const r = parseSlip(SHOP);
  assert.equal(r.amount, 349.5); assert.equal(r.date, "2026-12-03"); assert.match(r.memo, /เคส/);
});

test("not a slip -> ok false", () => {
  assert.equal(parseSlip("hello world").ok, false);
});

test("dates: BE short year and English", () => {
  assert.equal(findDate("12 ม.ค. 70"), "2027-01-12");
  assert.equal(findDate("5 Dec 2026"), "2026-12-05");
});

test("categorize by keywords, person prefix and learned map", () => {
  assert.equal(categorize({ type: "out", counterparty: "ร้านกาแฟหอมกรุ่น" }), "food");
  assert.equal(categorize({ type: "out", counterparty: "SHOPEE PAY" }), "shop");
  assert.equal(categorize({ type: "out", counterparty: "BTS Skytrain" }), "travel");
  assert.equal(categorize({ type: "out", counterparty: "นาย ก ข" }), "people");
  assert.equal(categorize({ type: "in", counterparty: "MS. ANNA" }), "received");
  assert.equal(categorize({ type: "out", counterparty: "ป้าแดง" }, { [keyOf("ป้าแดง")]: "food" }), "food");
});

// OCR output shaped like real app slips (names made up, noise kept)
const BILL_OCR = `จ่ายบิลสําเร็จ IK
5 ธ.ค. 69 00:46 น. ว
6๑ นาย สมมติ ท NE NG
ธ.กสิกรไทย a
J XXX-X-X0000-x |
๐ Payment to ShopeeFood | Hi
SFBOK679PGP7 5 เล
จํานวน: 0
120.00 ท | 1 a
. ค่าธรรมเนียม:: เนร x To RE`;
const SELF_OCR = `Krungthai 2.%«
โอนเงินสําเร็จ
รหัสอ้างอิง /เ54๒ส่210194ส466ล
สมมติ ท”**
กรุงไทย
XXX-X-XX000-0
ไปยัง
= แบาย สมมติ ทดสอบดี
กสิกรไทย
จํานวนเงิน 360.00 บาท
ค่าธรรมเนียม 0.00 บาท
วันที่ทํารายการ 02 ธ.ค. 2569 - 13:42`;

test("bill payment: shop from 'Payment to', noisy OCR", () => {
  const r = parseSlip(BILL_OCR);
  assert.equal(r.amount, 120); assert.equal(r.date, "2026-12-05"); assert.equal(r.time, "00:46");
  assert.equal(r.to, "ShopeeFood"); assert.equal(r.self, false);
  assert.equal(categorize({ type: "out", counterparty: r.to }), "food");
});

test("own-account transfer is flagged, time is not taken from '0.00 บาท'", () => {
  const r = parseSlip(SELF_OCR);
  assert.equal(r.amount, 360); assert.equal(r.time, "13:42"); assert.equal(r.self, true);
  assert.equal(r.to, "นาย สมมติ ทดสอบดี"); assert.equal(r.bank, "กรุงไทย");
});

test("wallet / PromptPay slips: shop name, OCR mix-ups, bank names", () => {
  const tm = parseSlip("TrueMoney Wallet\nจ่ายเงินสําเร็จ\nร้าน 7-Eleven สาขาทดสอบ\nจํานวนเงิน\nB42.00\nวันที่ 05/12/2026 13:20\nเลขที่รายการ 5012345678901");
  assert.equal(tm.amount, 42); assert.equal(tm.bank, "ทรูมันนี่"); assert.match(tm.counterparty, /7-Eleven/);
  const pp = parseSlip("พร้อมเพย๊\nซําระเงินสําเร็จ\n05 ธ.ค. 2569 11:11\nซําระให้ ร้านกาแฟสมมติ\nจำนวน 75.00 บาท");
  assert.equal(pp.amount, 75); assert.equal(pp.bank, "พร้อมเพย์"); assert.equal(pp.counterparty, "ร้านกาแฟสมมติ"); assert.equal(pp.time, "11:11");
  const tt = parseSlip("โอนเงินสำเร็จ\n5 ธ.ค. 69 07:45 น.\nผู้โอน\nนาย สมมติ ทดสอบ\nttb xxx-x-x2222-x\nผู้รับ\nนาง ทดลอง ส่งของ\nจำนวนเงิน\n3,500.00\nบาท");
  assert.equal(tt.amount, 3500); assert.equal(tt.bank, "ทีทีบี"); assert.equal(tt.counterparty, "นาง ทดลอง ส่งของ");
});
