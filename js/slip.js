// Reading Thai bank transfer slips.
// parseSlip() is pure (text in, fields out) so it can be unit-tested; ocrImage() runs Tesseract.js in the browser.

const THAI_DIGITS = "๐๑๒๓๔๕๖๗๘๙";
const TH_MONTHS = [
  ["ม.ค.", "มกราคม"], ["ก.พ.", "กุมภาพันธ์"], ["มี.ค.", "มีนาคม"], ["เม.ย.", "เมษายน"],
  ["พ.ค.", "พฤษภาคม"], ["มิ.ย.", "มิถุนายน"], ["ก.ค.", "กรกฎาคม"], ["ส.ค.", "สิงหาคม"],
  ["ก.ย.", "กันยายน"], ["ต.ค.", "ตุลาคม"], ["พ.ย.", "พฤศจิกายน"], ["ธ.ค.", "ธันวาคม"],
];
const EN_MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];

// generic bank names (detected from slip text only to show a label; no logos)
export const BANKS = [
  ["กสิกร", /กสิกร|kasikorn|k\s?plus|kbank/i], ["ไทยพาณิชย์", /ไทยพาณิชย์|\bscb\b/i],
  ["กรุงเทพ", /กรุงเทพ|bangkok\s?bank|\bbbl\b/i], ["กรุงไทย", /กรุงไทย|krungthai|\bktb\b/i],
  ["กรุงศรี", /กรุงศรี|krungsri|\bbay\b/i], ["ทีทีบี", /\bttb\b|ทหารไทยธนชาต/i],
  ["ออมสิน", /ออมสิน|\bgsb\b/i], ["พร้อมเพย์", /พร้อมเพย์|promptpay/i], ["ทรูมันนี่", /truemoney|ทรูมันนี่/i],
];

const KW = {
  amount: /(จำนวนเงิน|จํานวนเงิน|จำนวน|จํานวน|ยอดเงิน|ยอดโอน|amount|total)/i,
  fee: /(ค่าธรรมเนียม|fee)/i,
  // \b does not work after Thai letters (they count as non-word), so end words with a lookahead
  to: /^(ไปยัง|ไปที่|ถึง|ผู้รับ|โอนไป|to)(?=[\s:]|$)[:\s]*/i,
  from: /^(จาก|ผู้โอน|from)(?=[\s:]|$)[:\s]*/i,
  ref: /(รหัสอ้างอิง|เลขที่รายการ|หมายเลขอ้างอิง|เลขอ้างอิง|ref(?:erence)?(?:\s?no\.?)?|transaction\s?id)[:\s]*([A-Z0-9]{6,})/i,
  memo: /^(บันทึกช่วยจำ|บันทึก|หมายเหตุ|memo|note)(?=[\s:]|$)[:\s]*/i,
};

export function normalize(text) {
  return String(text || "")
    .replace(/[๐-๙]/g, (d) => String(THAI_DIGITS.indexOf(d)))
    .replace(/ํา/g, "ำ")                 // ํา (OCR) → ำ
    .replace(/ซำระ/g, "ชำระ").replace(/พร้อมเพ[ยย][์๊๋็]?/g, "พร้อมเพย์")   // common OCR mix-ups
    .replace(/[“”]/g, '"').replace(/[‘’]/g, "'")
    .replace(/[ \t]+/g, " ")
    .split(/\r?\n/).map((l) => l.trim()).filter(Boolean).join("\n");
}

function money(s) {
  // "1,234.50" / "1 234.50" / "1234" → number
  const m = String(s).replace(/(?<=\d)[ ,](?=\d{3}\b)/g, "").match(/\d+(?:\.\d{1,2})?/);
  return m ? Number(m[0]) : NaN;
}

const MONEY_RE = /(?<![\d.])(\d{1,3}(?:[, ]\d{3})+|\d+)(?:\.(\d{2}))?(?![\d])/g;

function findAmount(lines) {
  const cands = [];
  lines.forEach((line, i) => {
    if (KW.fee.test(line)) return;
    const near = KW.amount.test(line) || (i > 0 && KW.amount.test(lines[i - 1]) && !/\d/.test(lines[i - 1].replace(KW.amount, "")));
    const unit = /(บาท|baht|thb|฿)/i.test(line);
    for (const m of line.matchAll(MONEY_RE)) {
      const v = money(m[0]);
      if (!Number.isFinite(v) || v <= 0 || v > 5_000_000) continue;
      const hasDec = m[2] !== undefined;
      if (!hasDec && !near && !unit) continue;            // bare integers are usually dates / ids
      if (/\d{2}:\d{2}/.test(line) && !near && !unit) continue;
      cands.push({ v, score: (near ? 4 : 0) + (unit ? 2 : 0) + (hasDec ? 1 : 0) });
    }
  });
  cands.sort((a, b) => b.score - a.score || b.v - a.v);
  return cands.length ? cands[0].v : null;
}

function beYear(y) {
  y = Number(y);
  if (y < 100) y += y >= 40 ? 2500 : 2000;                // 69 → 2569 (BE); 26 → 2026
  if (y > 2400) y -= 543;
  return y;
}

function pad(n) { return String(n).padStart(2, "0"); }

export function findDate(text) {
  const t = text.toLowerCase();
  for (let i = 0; i < 12; i++) {
    for (const name of TH_MONTHS[i]) {
      const esc = name.replace(/\./g, "\\.?");
      const m = text.match(new RegExp(`(\\d{1,2})\\s*${esc}\\s*(\\d{2,4})`));
      if (m) return `${beYear(m[2])}-${pad(i + 1)}-${pad(m[1])}`;
    }
  }
  let m = t.match(/(\d{1,2})\s*(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s*,?\s*(\d{2,4})/);
  if (m) return `${beYear(m[3])}-${pad(EN_MONTHS.indexOf(m[2]) + 1)}-${pad(m[1])}`;
  m = t.match(/(\d{4})-(\d{2})-(\d{2})/);
  if (m) return `${beYear(m[1])}-${m[2]}-${m[3]}`;
  m = t.match(/(\d{1,2})[/.](\d{1,2})[/.](\d{2,4})/);
  if (m && Number(m[2]) <= 12) return `${beYear(m[3])}-${pad(m[2])}-${pad(m[1])}`;
  return null;
}

function findTime(text) {
  // "13:42" first; "13.42 น." only with the น./am/pm marker, so "0.00 บาท" is never a time
  const m = text.match(/(?<![\d.])([01]?\d|2[0-3]):([0-5]\d)(?::[0-5]\d)?(?![\d])/)
    || text.match(/(?<![\d.])([01]?\d|2[0-3])\.([0-5]\d)\s*(น\.|น|am|pm)/i);
  return m ? `${pad(m[1])}:${m[2]}` : null;
}

const TITLE = /^(นาย|นาง|นางสาว|น\.ส\.|ด\.ช\.|ด\.ญ\.|mr\.?|mrs\.?|ms\.?|miss)\s*/i;
/** Clean an OCR'd name/shop line: leading junk, OCR's "แบาย" for "นาย", trailing "| ..." noise. */
export function cleanParty(s) {
  if (!s) return null;
  let t = String(s).replace(/\s*\|.*$/, "").replace(/^[^\p{L}\p{N}]+/u, "").replace(/^แบาย\s/, "นาย ").trim();
  t = t.replace(/\s*(xxx|x{2,}|\*{2,})[-\dx*]*$/i, "").replace(/["”*]+$/g, "").trim();
  return t.length >= 2 ? t.slice(0, 60) : null;
}
const firstName = (s) => (cleanParty(s) || "").replace(TITLE, "").split(/\s+/)[0].replace(/["”*]/g, "").toLowerCase();

function partyAfter(lines, re) {
  for (let i = 0; i < lines.length; i++) {
    if (!re.test(lines[i])) continue;
    const rest = lines[i].replace(re, "").trim();
    const pick = rest && !/^\d/.test(rest) ? rest : (lines[i + 1] || "");
    return pick.replace(/\s*(xxx|x{2,}|\*{2,})[-\dx*]*$/i, "").trim().slice(0, 60) || null;
  }
  return null;
}

/** Fields of one slip. myNames: the user's own names, to tell money received (income) from money sent. */
export function parseSlip(rawText, { myNames = [] } = {}) {
  const text = normalize(rawText);
  const lines = text.split(/\n/);
  const amount = findAmount(lines);
  let to = cleanParty(partyAfter(lines, KW.to));
  const from = cleanParty(partyAfter(lines, KW.from));
  // bill payments / QR shops: "Payment to ShopeeFood", "ชำระเงินให้ ..."
  const pay = text.match(/(?:payment\s+to|paid\s+to|ชำระ(?:เงิน)?(?:ให้|แก่)|จ่ายให้)\s*[:]?\s*([^\n|]{2,50})/i);
  if (!to && pay) to = cleanParty(pay[1]);
  // wallets / shop QR slips often just print the shop's name: "ร้าน 7-Eleven สาขา…", "Merchant: …"
  const shop = lines.find((l) => /^(ร้าน|merchant|shop|store)(?=[\s:]|$)/i.test(l) && !KW.amount.test(l));
  if (!to && shop) to = cleanParty(shop.replace(/^(merchant|shop|store)\s*:?\s*/i, ""));
  const memoLine = lines.find((l) => KW.memo.test(l));
  const refM = text.match(KW.ref);
  // the bank named first on the slip is usually the app that made it
  const bank = BANKS.map(([n, re]) => [n, text.search(re)]).filter(([, i]) => i >= 0).sort((x, y) => x[1] - y[1])[0]?.[0] || null;

  const mine = (s) => !!s && myNames.some((n) => n && n.trim().length >= 2 && s.toLowerCase().includes(n.trim().toLowerCase()));
  // own-account transfer: both sides are me, or (labels lost) the receiver's first name shows up above "to"
  const toFirst = firstName(to);
  const toIdx = to ? lines.findIndex((l) => cleanParty(l) === to || l.includes(to)) : -1;
  const sameAbove = toFirst.length >= 3 && lines.slice(0, Math.max(0, toIdx)).some((l) => firstName(l) === toFirst || l.replace(/["”*\s]/g, "").toLowerCase().startsWith(toFirst));
  const self = !!to && ((mine(to) && (mine(from) || !from)) || (from ? firstName(from) === toFirst : sameAbove)) && !pay;
  let type = "out";
  if (mine(to) && !mine(from) && !self) type = "in";
  else if (/(รับเงิน|เงินเข้า|ได้รับเงิน|received|deposit)/i.test(text) && !/(โอนเงินสำเร็จ|transfer successful)/i.test(text)) type = "in";

  return {
    amount, type, self, date: findDate(text), time: findTime(text),
    counterparty: type === "in" ? from : to,
    from, to, bank,
    memo: memoLine ? memoLine.replace(KW.memo, "").trim() || null : null,
    ref: refM ? refM[2] : null,
    ok: amount !== null,
  };
}

// ---------------------------------------------------------------- browser only
let workerP = null;
function loadScript(src) {
  return new Promise((res, rej) => {
    if ([...document.scripts].some((s) => s.src === src)) return res();
    const s = document.createElement("script");
    s.src = src; s.onload = res; s.onerror = () => rej(new Error("โหลดตัวอ่านสลิปไม่ได้"));
    document.head.appendChild(s);
  });
}

async function worker(onProgress) {
  if (!workerP) {
    workerP = (async () => {
      // everything is bundled in vendor/ocr, so scanning works offline (after the app is installed / first opened)
      const base = new URL("vendor/ocr/", document.baseURI).href;
      await loadScript(base + "tesseract.min.js");
      return globalThis.Tesseract.createWorker(["tha", "eng"], 1, {
        workerPath: base + "worker.min.js", corePath: base, langPath: base, gzip: true, workerBlobURL: false,
        logger: (m) => m.status === "recognizing text" && onProgress?.(m.progress),
      });
    })();
    workerP.catch(() => { workerP = null; });
  }
  return workerP;
}

/** Downscale/upscale to a width OCR likes and return a canvas. */
export async function toCanvas(file, width = 1100) {
  const bmp = await createImageBitmap(file);
  const scale = Math.min(2.5, width / bmp.width);
  const c = document.createElement("canvas");
  c.width = Math.round(bmp.width * scale); c.height = Math.round(bmp.height * scale);
  const g = c.getContext("2d");
  g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height);
  g.drawImage(bmp, 0, 0, c.width, c.height);
  return c;
}

export function thumb(canvas, w = 320) {
  const c = document.createElement("canvas");
  c.width = w; c.height = Math.round(canvas.height * w / canvas.width);
  c.getContext("2d").drawImage(canvas, 0, 0, c.width, c.height);
  return c.toDataURL("image/jpeg", 0.72);
}

/** QR on Thai slips carries a unique transaction payload: perfect for spotting a slip scanned twice. */
export async function readQr(canvas) {
  try {
    await loadScript(new URL("vendor/ocr/jsQR.js", document.baseURI).href);
    const g = canvas.getContext("2d");
    const d = g.getImageData(0, 0, canvas.width, canvas.height);
    const r = globalThis.jsQR(d.data, d.width, d.height, { inversionAttempts: "dontInvert" });
    return r ? r.data : null;
  } catch { return null; }
}

export async function ocrImage(canvas, onProgress) {
  const w = await worker(onProgress);
  const { data } = await w.recognize(canvas);
  return data.text;
}

/** Download the scanner files into the offline cache while the phone is idle (skipped on data-saver). */
export function warmOcr() {
  if (navigator.connection?.saveData || localStorage.getItem("slipmon.ocrWarm") === "1") return;
  const base = new URL("vendor/ocr/", document.baseURI).href;
  const files = ["tesseract.min.js", "worker.min.js", "tesseract-core-simd-lstm.wasm.js", "tesseract-core-lstm.wasm.js", "tha.traineddata.gz", "eng.traineddata.gz", "jsQR.js"];
  const go = () => Promise.all(files.map((f) => fetch(base + f, { priority: "low" }).then((r) => r.ok))).then((ok) => { if (ok.every(Boolean)) localStorage.setItem("slipmon.ocrWarm", "1"); }).catch(() => {});
  if ("requestIdleCallback" in window) requestIdleCallback(go, { timeout: 15000 }); else setTimeout(go, 3000);
}
