// Categories and automatic sorting. Pure functions (tested in tests/).

export const CATEGORIES = {
  out: [
    { id: "food", name: "อาหาร", icon: "🍜", color: "#ff9f6e" },
    { id: "travel", name: "เดินทาง", icon: "🚌", color: "#6ec6ff" },
    { id: "shop", name: "ช้อปปิ้ง", icon: "🛍️", color: "#ff8fc8" },
    { id: "bill", name: "บิล & ค่าโทร", icon: "💡", color: "#ffd166" },
    { id: "fun", name: "บันเทิง", icon: "🎮", color: "#b39dff" },
    { id: "health", name: "สุขภาพ", icon: "💊", color: "#7ee0b5" },
    { id: "study", name: "การเรียน", icon: "📚", color: "#8fb3ff" },
    { id: "home", name: "ที่พัก", icon: "🏠", color: "#c9a27e" },
    { id: "people", name: "โอนให้คน", icon: "👤", color: "#a8b5c8" },
    { id: "other", name: "อื่นๆ", icon: "✨", color: "#cfc6e8" },
  ],
  in: [
    { id: "salary", name: "เงินเดือน/ค่าขนม", icon: "💰", color: "#5fd3a4" },
    { id: "side", name: "รายได้เสริม", icon: "💼", color: "#56c8f0" },
    { id: "received", name: "ได้รับโอน", icon: "📥", color: "#7aa8ff" },
    { id: "refund", name: "คืนเงิน", icon: "↩️", color: "#9be7c4" },
    { id: "other_in", name: "อื่นๆ", icon: "✨", color: "#b9e4ff" },
  ],
};

export function category(id) {
  return [...CATEGORIES.out, ...CATEGORIES.in].find((c) => c.id === id) || CATEGORIES.out.at(-1);
}

const RULES = [
  ["food", /(7-?eleven|เซเว่น|ซีพี|cp\s?all|lotus|โลตัส|makro|แม็คโคร|ร้านอาหาร|ข้าว|ก๋วยเตี๋ยว|กาแฟ|coffee|cafe|คาเฟ่|starbucks|amazon|อเมซอน|kfc|mcdonald|แมค|pizza|พิซซ่า|swensen|ชาบู|หมูกระทะ|ส้มตำ|bakery|เบเกอรี่|foodpanda|lineman|ไลน์แมน|grab\s?food|robinhood|ขนม|ชานม|bubble|food)/i],
  ["travel", /(grab(?!\s?food)|bolt|bts|mrt|airport|แท็กซี่|taxi|ปตท|ptt|bangchak|บางจาก|shell|เชลล์|caltex|esso|ทางด่วน|easy\s?pass|m-?flow|รถไฟ|การบิน|airasia|nok\s?air|vietjet|วินมอเตอร์ไซค์)/i],
  ["shop", /(shopee|ช้อปปี้|lazada|ลาซาด้า|central|เซ็นทรัล|robinson|uniqlo|watsons|วัตสัน|boots|eveandboy|tiktok\s?shop|ikea|อิเกีย|homepro|big\s?c|บิ๊กซี|tops)/i],
  ["bill", /(ค่าไฟ|การไฟฟ้า|กฟภ|กฟน|pea|mea|ค่าน้ำ|การประปา|กปภ|กปน|ais|true(?!money)|ทรู(?!มันนี่)|dtac|ดีแทค|3bb|nt\b|internet|อินเทอร์เน็ต|บัตรเครดิต|credit\s?card|ประกัน|insurance)/i],
  ["fun", /(netflix|spotify|youtube|disney|steam|playstation|nintendo|garena|riot|valorant|rov|major|sf\s?cinema|เมเจอร์|โรงหนัง|cinema|คอนเสิร์ต|ticket|บัตรคอนเสิร์ต|apple\.com|google\s?play|app\s?store)/i],
  ["health", /(โรงพยาบาล|hospital|คลินิก|clinic|ร้านยา|pharmacy|ทันตกรรม|dental|fitness|ฟิตเนส|gym)/i],
  ["study", /(มหาวิทยาลัย|university|ค่าเทอม|tuition|โรงเรียน|school|หนังสือ|book|ติว|คอร์ส|course|udemy|coursera|ร้านถ่ายเอกสาร)/i],
  ["home", /(ค่าเช่า|ค่าห้อง|หอพัก|dorm|apartment|อพาร์ท|คอนโด|condo|นิติบุคคล)/i],
];
const PERSON = /^(นาย|นาง|น\.ส\.|นางสาว|ด\.ช\.|ด\.ญ\.|mr\.?|mrs\.?|ms\.?|miss)\s/i;

export function keyOf(name) {
  return String(name || "").toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, "").slice(0, 40);
}

/** Pick a category for a slip. learned: { [keyOf(counterparty)]: categoryId } from the user's own corrections. */
export function categorize({ type = "out", counterparty = "", memo = "" } = {}, learned = {}) {
  const k = keyOf(counterparty);
  if (k && learned[k] && category(learned[k])) {
    const c = category(learned[k]);
    if (CATEGORIES[type].some((x) => x.id === c.id)) return c.id;
  }
  const hay = `${counterparty || ""} ${memo || ""}`;
  if (type === "in") {
    if (/(เงินเดือน|salary|payroll|ค่าขนม|allowance)/i.test(hay)) return "salary";
    if (/(คืนเงิน|refund|cashback)/i.test(hay)) return "refund";
    if (/(ค่าจ้าง|freelance|ฟรีแลนซ์|ขายของ|commission)/i.test(hay)) return "side";
    return "received";
  }
  for (const [id, re] of RULES) if (re.test(hay)) return id;
  if (PERSON.test(String(counterparty || "").trim())) return "people";
  return "other";
}
