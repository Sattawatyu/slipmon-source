// Minigames. To add one: create js/games/<id>.js exporting play(stage, { sprite, done }) -> stop(),
// then list it here. coinsFor(score) is still capped per day by game.js (gameReward).
import { play as catchPlay } from "./catch.js";
import { play as xoPlay } from "./xo.js";
import { play as bingoPlay } from "./bingo.js";
import { play as matchPlay } from "./match.js";
import { play as guessPlay } from "./guess.js";
import { play as dexPlay } from "../dex.js";
import { play as challengesPlay } from "../challenges.js";

export const GAMES = [
  { id: "dex", name: "สมุดสะสมน้อง", icon: "📖", desc: "ดูน้องครบทั้ง 30 ร่าง ทุกสีความหายาก และเงาดำร่างปริศนาที่ยังไม่เจอ", play: dexPlay, coinsFor: () => 0, featured: true },
  { id: "challenges", name: "ท้าทายรายสัปดาห์", icon: "🏆", desc: "งดกาแฟ 3 วัน · วันไม่ใช้จ่าย · จดสลิป 5 วัน รับของแต่งตัวพิเศษฟรี!", play: challengesPlay, coinsFor: () => 0, featured: true },
  { id: "board", name: "มอนแลนด์ · เกมเศรษฐี", icon: "🎲", desc: "เกมกระดานซื้อร้าน เก็บค่าเช่า · 2-4 คน เล่นกับบอทหรือเพื่อนในเครื่องเดียวกัน", board: true, featured: true },
  { id: "catch", name: "เก็บเหรียญตกจากฟ้า", icon: "🪙", desc: "ลากน้องไปรับเหรียญกับขนม หลบใบแจ้งหนี้! 30 วินาที", play: catchPlay, coinsFor: (s) => Math.floor(s / 4) },
  { id: "xo", name: "XO กับน้อง", icon: "⭕", desc: "โอเอ็กซ์ 3 รอบ ชนะ 2 รอบก่อนได้เลย", play: xoPlay, coinsFor: (s) => Math.floor(s / 2) },
  { id: "bingo", name: "บิงโกกับน้อง", icon: "🎱", desc: "ผลัดกันขานเลข ใครได้ 3 แถวก่อนชนะ", play: bingoPlay, coinsFor: (s) => Math.floor(s / 2) },
  { id: "race", name: "วิ่งแข่งมอน", icon: "🏁", desc: "3 โหมด + ทัวร์นาเมนต์ประจำสัปดาห์ · สเตตัสตามการเลี้ยง", race: true },
  { id: "match", name: "จับคู่การ์ด", icon: "🃏", desc: "เปิดการ์ดจับคู่ไอคอนรายจ่าย ฝึกความจำ", play: matchPlay, coinsFor: (s) => Math.floor(s / 4) },
  { id: "guess", name: "ทายราคา", icon: "🏷️", desc: "ของชิ้นนี้ราคาเท่าไหร่? ทายให้ใกล้ที่สุด", play: guessPlay, coinsFor: (s) => Math.floor(s / 4) },
];
