// Monster Land 3D board UI. Large 6x6 3D perspective tabletop, 3D cube dice, standing tokens, miniature houses & playable Card System.
import { sfx } from "../sound.js";
import * as B from "./boardlogic.js";

const COLORS = ["#7a4dff", "#ff5a8a", "#2fb38a", "#ff9a3c"];
// grid cell (row, col) for each tile index, clockwise from the top-left corner
const CELL = (() => {
  const c = [];
  for (let x = 0; x < 6; x++) c.push([0, x]);
  for (let y = 1; y < 5; y++) c.push([y, 5]);
  for (let x = 5; x >= 0; x--) c.push([5, x]);
  for (let y = 4; y >= 1; y--) c.push([y, 0]);
  return c;
})();
const fmt = (n) => n.toLocaleString("th-TH");

// Exact 3D cube rotations so the rolled face (1..6) faces the camera
const DIE_ROT = {
  1: [0, 0],
  2: [-90, 0],
  3: [0, -90],
  4: [0, 90],
  5: [90, 0],
  6: [180, 0],
};

// Camera angle presets: gentler tilt + larger scale so every tile is big and crystal clear
const CAMS = [
  { id: "3d",  rx: 24, rz: 0,   sc: 0.95, label: "🎥 3D" },
  { id: "iso", rx: 34, rz: -12, sc: 0.85, label: "🧭 เฉียง" },
  { id: "top", rx: 0,  rz: 0,   sc: 1.0,  label: "🗺️ 2D" },
];

const PIP_LAYOUT = {
  1: [5],
  2: [3, 7],
  3: [3, 5, 7],
  4: [1, 3, 7, 9],
  5: [1, 3, 5, 7, 9],
  6: [1, 3, 4, 6, 7, 9],
};

function faceHTML(n, cls) {
  const pips = PIP_LAYOUT[n];
  let cells = "";
  for (let i = 1; i <= 9; i++) {
    cells += `<i class="${pips.includes(i) ? (n === 1 ? "pip red" : "pip") : "pip-e"}"></i>`;
  }
  return `<div class="mb3d-face f${cls}">${cells}</div>`;
}

function ensureStyle() {
  const prev = document.getElementById("mb3d-style");
  if (prev) prev.remove();
  const st = document.createElement("style");
  st.id = "mb3d-style";
  st.textContent = `
.mb3d, .mb3d * { box-sizing: border-box; }
.mb3d {
  display: flex; flex-direction: column; gap: 10px;
  width: 100%; max-width: 900px; margin: 0 auto; user-select: none; -webkit-user-select: none;
}
.mb3d-top {
  display: flex; align-items: center; justify-content: space-between; gap: 8px;
}
.mb3d-top-r {
  display: flex; align-items: center; gap: 6px;
}
.mb3d-pill {
  display: inline-flex; align-items: center; gap: 6px;
  padding: 6px 14px; border-radius: 999px; font-size: 13px; font-weight: 800;
  background: rgba(255,255,255,.9); color: #3a2a5c;
  box-shadow: 0 3px 10px rgba(70,45,130,.10), inset 0 1px 0 #fff;
}
.mb3d-cam {
  border: 0; cursor: pointer; font: inherit; font-size: 13px; font-weight: 800;
  padding: 6px 14px; border-radius: 999px;
  background: linear-gradient(180deg, #fff, #f2ecff); color: #4c3488;
  box-shadow: 0 3px 8px rgba(70,45,130,.12), inset 0 1px 0 #fff;
  transition: transform .15s ease;
}
.mb3d-cam:active { transform: translateY(1px); }

/* Expanded / Fullscreen Mode */
.mb3d.expanded {
  position: fixed; inset: 0; z-index: 9999;
  max-width: none; width: 100vw; height: 100dvh;
  padding: 12px 16px; overflow-y: auto;
  background: linear-gradient(180deg, #f3ecff 0%, #eaf5ff 100%);
}
.mb3d-main {
  display: flex; flex-direction: column; gap: 10px;
}
@media (min-width: 960px) {
  .mb3d.expanded .mb3d-main {
    flex: 1; min-height: 0;
    display: grid; grid-template-columns: minmax(0, 1fr) 360px; align-items: center; gap: 16px;
  }
  .mb3d.expanded .mb3d-stage {
    height: 100%; display: flex; align-items: center; justify-content: center; padding: 10px;
  }
  .mb3d.expanded .mb3d-board {
    max-width: min(82vh, 860px); width: 100%;
  }
  .mb3d.expanded .mb3d-dock {
    height: 100%; justify-content: center;
  }
  .mb3d.expanded .mb3d-hand {
    grid-template-columns: 1fr;
  }
}

/* Player cards HUD */
.mb3d-players {
  display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 7px;
}
@media (max-width: 640px) {
  .mb3d-players { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}
.mb3d-p {
  position: relative; display: flex; align-items: center; gap: 7px;
  padding: 7px 10px; border-radius: 14px;
  background: linear-gradient(180deg, rgba(255,255,255,.95), rgba(248,244,255,.9));
  border: 2px solid rgba(120,90,190,.12);
  border-left: 5px solid var(--c);
  box-shadow: 0 4px 10px rgba(60,40,120,.08);
  transition: transform .22s ease, box-shadow .22s ease, border-color .22s ease;
}
.mb3d-p.now {
  border-color: var(--c);
  transform: translateY(-2px);
  box-shadow: 0 6px 16px color-mix(in srgb, var(--c) 28%, transparent), 0 0 0 2px color-mix(in srgb, var(--c) 22%, transparent);
}
.mb3d-p.out { opacity: .45; filter: grayscale(.6); }
.mb3d-p img {
  width: 32px; height: 32px; object-fit: contain; flex-shrink: 0;
  filter: drop-shadow(0 2px 3px rgba(40,20,80,.18));
}
.mb3d-p-info { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 2px; }
.mb3d-p-name {
  font-size: 12.5px; font-weight: 800; color: #31234d;
  overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
}
.mb3d-p-meta {
  display: flex; align-items: center; flex-wrap: wrap; gap: 6px; font-size: 11.5px; font-weight: 800; color: #5b4a7a;
}
.mb3d-p-cash { color: #228a52; }
.mb3d-p-props { font-size: 10.5px; opacity: .82; }
.mb3d-p-badges { position: absolute; right: 6px; top: -8px; display: flex; gap: 2px; font-size: 14px; }

/* 3D Perspective Stage - LARGE & CRISP */
.mb3d-stage {
  position: relative;
  perspective: 1300px;
  perspective-origin: 50% 44%;
  padding: 8px 6px 26px;
  border-radius: 26px;
  background: radial-gradient(ellipse at 50% 46%, rgba(255,250,235,.94) 0%, rgba(226,216,255,.55) 68%, rgba(196,184,245,.38) 100%);
  box-shadow: inset 0 2px 14px rgba(100,70,180,.12);
  overflow: hidden;
}
.mb3d-board {
  --rx: 24deg; --rz: 0deg; --sc: 0.95;
  position: relative;
  display: grid; grid-template-columns: repeat(6, minmax(0, 1fr)); grid-template-rows: repeat(6, minmax(0, 1fr));
  gap: 6px; padding: 10px;
  aspect-ratio: 1; width: 100%; max-width: 760px; margin: 0 auto;
  border-radius: 24px;
  background: linear-gradient(155deg, #fffaf0 0%, #f1e8ff 55%, #e4d8ff 100%);
  border: 2.5px solid rgba(255,255,255,.94);
  transform-style: preserve-3d;
  transform-origin: 50% 44%;
  transform: rotateX(var(--rx)) rotateZ(var(--rz)) scale(var(--sc));
  transition: transform .55s cubic-bezier(.22,1,.36,1);
  box-shadow:
    0 1px 0 #d5c7f5,
    0 4px 0 #c6b4ee,
    0 7px 0 #b39be4,
    0 11px 0 #9b81d6,
    0 15px 0 #8267c2,
    0 28px 42px rgba(52,32,108,.32),
    0 10px 16px rgba(52,32,108,.18);
}
.mb3d-board.cam-top {
  box-shadow: 0 10px 26px rgba(52,32,108,.16), inset 0 1px 0 #fff;
}

/* 3D Raised Tiles - BIG & LEGIBLE */
.mb3d-tile {
  position: relative;
  min-width: 0; min-height: 0;
  border-radius: 12px;
  background: linear-gradient(180deg, #ffffff 0%, #f8f5ff 100%);
  display: flex; flex-direction: column; align-items: center; justify-content: center;
  padding: 10px 3px 7px;
  cursor: pointer;
  transform-style: preserve-3d;
  transform: translateZ(2px);
  box-shadow:
    0 2.5px 0 rgba(120,96,178,.30),
    0 5px 8px rgba(55,35,110,.12),
    inset 0 1px 0 rgba(255,255,255,.95);
  transition: transform .22s ease, box-shadow .22s ease;
}
.mb3d-tile:hover { transform: translateZ(7px); }
.mb3d-tile.active {
  transform: translateZ(10px);
  box-shadow:
    0 0 0 3px #ffbe3b,
    0 6px 0 rgba(196,138,24,.45),
    0 12px 22px rgba(255,176,32,.38);
  z-index: 4;
}
.mb3d-tile.owned {
  box-shadow:
    0 0 0 2px color-mix(in srgb, var(--oc, transparent) 60%, transparent),
    0 3px 0 color-mix(in srgb, var(--oc, #8b74c2) 48%, #8b74c2),
    0 6px 10px rgba(55,35,110,.15),
    inset 0 1px 0 #fff;
}
.mb3d-band {
  position: absolute; top: 0; left: 0; right: 0; height: 9px;
  border-radius: 12px 12px 2px 2px;
  background: linear-gradient(180deg, color-mix(in srgb, var(--g) 84%, #fff), var(--g));
  box-shadow: inset 0 1px 0 rgba(255,255,255,.55);
}
.mb3d-ic {
  font-size: clamp(18px, 3.6vw, 34px); line-height: 1;
  filter: drop-shadow(0 2px 2px rgba(40,20,80,.15));
}
.mb3d-name {
  font-size: clamp(9px, 1.55vw, 13.5px); line-height: 1.08; text-align: center;
  font-weight: 800; color: #2f2052; margin-top: 3px;
  max-width: 100%; overflow: hidden; text-overflow: ellipsis;
}
.mb3d-price {
  font-size: clamp(8.5px, 1.35vw, 12px); font-weight: 800;
  color: #5e4c85; margin-top: 1px;
}
.mb3d-own {
  position: absolute; bottom: 0; left: 5px; right: 5px; height: 5px;
  border-radius: 4px 4px 0 0;
  transition: background .25s ease;
}

/* Tile category tints & corner landmarks */
.mb3d-tile.k-start { background: linear-gradient(145deg, #fffbe0, #ffe394); box-shadow: 0 3px 0 #d9a838, 0 6px 10px rgba(180,120,20,.18), inset 0 1px 0 #fff; }
.mb3d-tile.k-chance { background: linear-gradient(180deg, #fff0f8, #ffd9ee); }
.mb3d-tile.k-tax { background: linear-gradient(180deg, #fff0ec, #ffd9d2); }
.mb3d-tile.k-nap, .mb3d-tile.k-gonap { background: linear-gradient(180deg, #f0eeff, #ded8ff); }
.mb3d-tile.k-park { background: linear-gradient(145deg, #e8ffec, #bdf0c9); }
.mb3d-tile.k-transit { background: linear-gradient(145deg, #e8f6ff, #c5e6ff); }
.mb3d-tile.trail {
  box-shadow: 0 0 0 2.5px #a98eff, 0 4px 12px rgba(124,108,255,.32);
}
.mb3d-arrow {
  position: absolute; right: 4px; top: 3px; font-size: 10px; font-weight: 900; color: #c47d14;
}
.mb3d-own-av {
  position: absolute; left: 3px; bottom: 5px; width: 16px; height: 16px;
  border-radius: 50%; object-fit: contain; background: #fff;
  border: 1.5px solid var(--oc, #7c6cff);
  box-shadow: 0 2px 4px rgba(30,15,70,.25);
  display: none; pointer-events: none;
}
.mb3d-tile.owned .mb3d-own-av { display: block; }

/* 3D Standing Miniature Houses */
.mb3d-houses {
  position: absolute; top: -8px; right: 3px;
  display: flex; gap: 1px; pointer-events: none;
  transform-origin: center bottom;
  transform: translateZ(10px) rotateX(calc(var(--rx) * -0.85));
}
.mb3d-house {
  display: inline-block; font-size: clamp(13px, 2.4vw, 20px); line-height: 1;
  filter: drop-shadow(0 3px 2px rgba(40,20,80,.35));
  animation: mbHousePop .35s cubic-bezier(.22,1.4,.36,1);
}
@keyframes mbHousePop { 0% { transform: scale(0) translateY(8px); } 100% { transform: scale(1) translateY(0); } }

/* Center Scenic 3D Town Plaza */
.mb3d-center {
  grid-row: 2 / 6; grid-column: 2 / 6;
  position: relative;
  border-radius: 20px;
  background:
    radial-gradient(circle at 50% 50%, rgba(255,253,242,.92) 0 26%, transparent 27%),
    linear-gradient(90deg, transparent 43%, rgba(255,248,232,.78) 43% 57%, transparent 57%),
    linear-gradient(0deg, transparent 43%, rgba(255,248,232,.78) 43% 57%, transparent 57%),
    radial-gradient(circle at 30% 30%, #dcf8dc 0%, #c1edc8 55%, #a7e0b6 100%);
  box-shadow: inset 0 4px 14px rgba(40,90,55,.20), inset 0 0 0 2.5px rgba(255,255,255,.78);
  display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 8px;
  transform-style: preserve-3d;
  overflow: visible;
}
.mb3d-plaza-ring {
  position: absolute; width: 48%; height: 48%;
  border-radius: 50%;
  background: radial-gradient(circle, rgba(255,255,255,.92) 0%, rgba(242,235,255,.7) 75%, rgba(208,194,245,.55) 100%);
  border: 3px solid rgba(255,255,255,.92);
  box-shadow: 0 4px 14px rgba(70,45,130,.14), inset 0 0 0 2px rgba(124,108,255,.16);
  pointer-events: none;
}
.mb3d-brand {
  position: absolute; top: 10px;
  padding: 3px 12px; border-radius: 999px;
  background: linear-gradient(135deg, rgba(255,255,255,.92), rgba(245,238,255,.88));
  font-size: clamp(10px, 1.7vw, 13.5px); font-weight: 900; letter-spacing: .08em;
  color: #5b3ec8; text-transform: uppercase;
  box-shadow: 0 3px 8px rgba(60,40,120,.14); pointer-events: none;
}
/* Standing 3D Scenery Props in the 4 Plaza Quadrants */
.mb3d-prop3d {
  position: absolute; pointer-events: none;
  transform-origin: center bottom;
  transform: translateZ(8px) rotateX(calc(var(--rx) * -0.82));
  filter: drop-shadow(0 5px 4px rgba(30,55,40,.28));
}
.mb3d-prop3d.tl { left: 8%; top: 12%; display: flex; align-items: flex-end; gap: 2px; font-size: clamp(18px, 3.2vw, 30px); }
.mb3d-prop3d.bl { left: 8%; bottom: 13%; display: flex; flex-direction: column; align-items: center; }
.mb3d-bank-ic { font-size: clamp(20px, 3.4vw, 32px); line-height: 1; }
.mb3d-bank-lbl {
  margin-top: 2px; padding: 1px 7px; border-radius: 999px;
  background: rgba(255,248,220,.92); color: #8c5a00;
  font-size: clamp(8px, 1.2vw, 10px); font-weight: 900;
  box-shadow: 0 2px 5px rgba(80,50,10,.16);
}
.mb3d-prop3d.tr { right: 8%; top: 14%; font-size: clamp(16px, 2.8vw, 26px); display: flex; gap: 2px; }

/* Clickable 3D Stacked Action Card Deck */
.mb3d-deck-stack {
  position: absolute; right: 7%; bottom: 10%;
  border: 2px solid #fff; cursor: pointer; font-family: inherit;
  padding: 7px 11px; border-radius: 12px;
  background: linear-gradient(145deg, #9874ff, #ff7eb6);
  color: #fff; font-size: clamp(9.5px, 1.35vw, 12px); font-weight: 900;
  box-shadow:
    0 3px 0 #7a55df,
    0 6px 0 #f4efff,
    0 8px 0 #6c46cc,
    0 12px 18px rgba(70,40,145,.32);
  transform: translateZ(10px);
  transition: transform .18s ease;
}
.mb3d-deck-stack:hover { transform: translateZ(14px) translateY(-2px); }
.mb3d-deck-stack:active { transform: translateZ(8px) translateY(1px); }

/* Live Mini Activity Ticker inside Plaza */
.mb3d-feed {
  position: absolute; bottom: 8px; left: 50%; transform: translateX(-50%) translateZ(6px);
  max-width: 60%; padding: 3px 10px; border-radius: 999px;
  background: rgba(255,255,255,.86); color: #43326b;
  font-size: clamp(8.5px, 1.25vw, 11px); font-weight: 800;
  white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
  box-shadow: 0 3px 8px rgba(50,35,100,.12);
  pointer-events: none;
}

/* Ambient floating petals/sparkles */
.mb3d-petal {
  position: absolute; font-size: 12px; opacity: .72; pointer-events: none;
  animation: mbPetal 5.5s ease-in-out infinite;
}
.mb3d-petal.p1 { left: 26%; top: 24%; animation-delay: 0s; }
.mb3d-petal.p2 { right: 24%; top: 34%; animation-delay: 1.8s; }
.mb3d-petal.p3 { left: 32%; bottom: 26%; animation-delay: 3.4s; }
@keyframes mbPetal {
  0%, 100% { transform: translate3d(0, 0, 14px) rotate(0deg); opacity: .4; }
  50% { transform: translate3d(8px, -10px, 22px) rotate(22deg); opacity: .9; }
}

/* Dice landing ripple + particle burst */
.mb3d-ripple {
  position: absolute; left: 50%; top: 50%; width: 54px; height: 54px;
  margin: -27px 0 0 -27px; border-radius: 50%;
  border: 3px solid #ffd24a; pointer-events: none;
  transform: translateZ(6px) scale(.5); opacity: 0;
}
.mb3d-ripple.go { animation: mbRip .55s ease-out forwards; }
@keyframes mbRip {
  0% { transform: translateZ(6px) scale(.6); opacity: .95; }
  100% { transform: translateZ(6px) scale(2.2); opacity: 0; }
}
.mb3d-spark {
  position: absolute; left: 50%; top: 50%; font-size: 16px; pointer-events: none; z-index: 22;
  animation: mbSpark .85s cubic-bezier(.15,.85,.35,1) forwards;
}
@keyframes mbSpark {
  0% { opacity: 1; transform: translate(-50%, -50%) translateZ(50px) scale(.6); }
  100% { opacity: 0; transform: translate(calc(-50% + var(--dx)), calc(-50% + var(--dy))) translateZ(85px) rotate(var(--rot)) scale(1.15); }
}

/* Real 3D Tumbling Cube Dice - BIGGER */
.mb3d-dice-zone {
  position: relative; width: 70px; height: 70px;
  display: flex; align-items: center; justify-content: center;
  transform-style: preserve-3d;
  transform: translateZ(38px);
}
.mb3d-dice-shadow {
  position: absolute; width: 58px; height: 58px; border-radius: 14px;
  background: radial-gradient(circle, rgba(40,25,85,.32), transparent 72%);
  transform: translateZ(-34px) scale(1.06);
  transition: transform .25s ease, opacity .25s ease;
}
.mb3d-dice-zone.rolling .mb3d-dice-shadow { transform: translateZ(-34px) scale(0.72); opacity: .55; }
.mb3d-cube {
  position: relative; width: 56px; height: 56px;
  transform-style: preserve-3d;
  transform: rotateX(-24deg) rotateY(28deg);
  transition: transform .55s cubic-bezier(.18,1.15,.32,1);
}
.mb3d-dice-zone.rolling .mb3d-cube { transition: transform .12s linear; }
.mb3d-face {
  position: absolute; inset: 0; border-radius: 12px;
  background: linear-gradient(145deg, #ffffff 0%, #f5f0ff 70%, #e6ddfa 100%);
  border: 1.5px solid rgba(120,96,178,.28);
  box-shadow: inset 0 2px 4px rgba(255,255,255,.95), inset 0 -2px 4px rgba(100,80,150,.14);
  display: grid; grid-template-columns: repeat(3, 1fr); grid-template-rows: repeat(3, 1fr);
  padding: 7px; place-items: center;
  backface-visibility: hidden;
}
.mb3d-face .pip {
  width: 10px; height: 10px; border-radius: 50%;
  background: radial-gradient(circle at 35% 35%, #55427d, #2b1e4a);
  box-shadow: inset 0 1px 1px rgba(0,0,0,.45);
}
.mb3d-face .pip.red { width: 13px; height: 13px; background: radial-gradient(circle at 35% 35%, #ff6b8a, #d92b56); }
.mb3d-face .pip-e { width: 10px; height: 10px; opacity: 0; }
.mb3d-face.f1 { transform: rotateY(0deg) translateZ(28px); }
.mb3d-face.f6 { transform: rotateY(180deg) translateZ(28px); }
.mb3d-face.f3 { transform: rotateY(90deg) translateZ(28px); }
.mb3d-face.f4 { transform: rotateY(-90deg) translateZ(28px); }
.mb3d-face.f2 { transform: rotateX(90deg) translateZ(28px); }
.mb3d-face.f5 { transform: rotateX(-90deg) translateZ(28px); }

/* Floating Cash/Event Pop */
.mb3d-pop {
  position: absolute; left: 50%; top: 50%;
  transform: translate(-50%, -50%) translateZ(72px) rotateX(calc(var(--rx) * -1));
  padding: 6px 14px; border-radius: 999px;
  font-size: 15px; font-weight: 900; white-space: nowrap;
  background: #fff; color: #2b8a57;
  box-shadow: 0 8px 22px rgba(40,20,90,.26);
  pointer-events: none; z-index: 20;
  animation: mbPopFloat 1.2s ease-out forwards;
}
.mb3d-pop.neg { color: #d9385a; }
@keyframes mbPopFloat {
  0% { opacity: 0; transform: translate(-50%, -30%) translateZ(60px) rotateX(calc(var(--rx) * -1)) scale(.7); }
  18% { opacity: 1; transform: translate(-50%, -65%) translateZ(80px) rotateX(calc(var(--rx) * -1)) scale(1.1); }
  100% { opacity: 0; transform: translate(-50%, -140%) translateZ(94px) rotateX(calc(var(--rx) * -1)) scale(.95); }
}

/* 3D Standing Monster Tokens - BIGGER */
.mb3d-token {
  position: absolute; width: 44px; height: 44px;
  margin: -22px 0 0 -22px;
  z-index: 8; pointer-events: none;
  transform-style: preserve-3d;
  transition: left .21s cubic-bezier(.25,.9,.35,1), top .21s cubic-bezier(.25,.9,.35,1), opacity .3s ease;
}
.mb3d-base {
  position: absolute; left: 50%; top: 58%;
  width: 30px; height: 30px; margin: -15px 0 0 -15px;
  border-radius: 50%;
  background: radial-gradient(circle at 35% 30%, color-mix(in srgb, var(--c) 40%, #fff), var(--c));
  border: 2.5px solid #fff;
  box-shadow: 0 3px 0 color-mix(in srgb, var(--c) 70%, #22143d), 0 6px 10px rgba(35,20,75,.32);
  transform: translateZ(4px);
}
.mb3d-token.now .mb3d-base {
  box-shadow: 0 0 0 3.5px #ffd24a, 0 3px 0 color-mix(in srgb, var(--c) 70%, #22143d), 0 8px 16px color-mix(in srgb, var(--c) 55%, transparent);
}
.mb3d-spr {
  position: absolute; left: 50%; bottom: 42%;
  width: 48px; height: 48px; margin-left: -24px;
  object-fit: contain;
  transform-origin: center bottom;
  transform: translateZ(12px) rotateX(calc(var(--rx) * -0.95)) rotateZ(calc(var(--rz) * -1));
  filter: drop-shadow(0 5px 4px rgba(35,20,75,.28));
  transition: transform .35s ease;
}
.mb3d-token.now { z-index: 12; }
.mb3d-token.now .mb3d-spr { animation: mbTokBob 1.05s ease-in-out infinite; }
.mb3d-token.hop .mb3d-spr { animation: mbTokHop .22s cubic-bezier(.2,.85,.35,1); }
@keyframes mbTokBob {
  0%, 100% { transform: translateZ(12px) rotateX(calc(var(--rx) * -0.95)) rotateZ(calc(var(--rz) * -1)) translateY(0); }
  50% { transform: translateZ(16px) rotateX(calc(var(--rx) * -0.95)) rotateZ(calc(var(--rz) * -1)) translateY(-6px) scale(1.04); }
}
@keyframes mbTokHop {
  0% { transform: translateZ(12px) rotateX(calc(var(--rx) * -0.95)) rotateZ(calc(var(--rz) * -1)) translateY(0) scale(1.06, .92); }
  45% { transform: translateZ(32px) rotateX(calc(var(--rx) * -0.95)) rotateZ(calc(var(--rz) * -1)) translateY(-20px) scale(.96, 1.1); }
  100% { transform: translateZ(12px) rotateX(calc(var(--rx) * -0.95)) rotateZ(calc(var(--rz) * -1)) translateY(0) scale(1.05, .95); }
}

/* 3D Card Reveal Overlay */
.mb3d-reveal {
  position: absolute; inset: 0; z-index: 28;
  display: flex; align-items: center; justify-content: center;
  background: rgba(28,18,54,.36); backdrop-filter: blur(2px);
  pointer-events: none;
  animation: mbRevBg 1.5s ease forwards;
}
.mb3d-rev-card {
  width: 220px; padding: 16px 14px; border-radius: 20px; text-align: center;
  background: linear-gradient(180deg, #ffffff 0%, #f8f3ff 100%);
  border: 3px solid var(--cc, #7c6cff);
  box-shadow: 0 14px 32px rgba(25,12,60,.42), 0 0 24px color-mix(in srgb, var(--cc, #7c6cff) 45%, transparent);
  animation: mbCardFlip .5s cubic-bezier(.2,1.3,.35,1);
}
.mb3d-rev-ic { font-size: 46px; line-height: 1.1; }
.mb3d-rev-t { font-size: 15px; font-weight: 900; color: #2f2052; margin-top: 6px; }
.mb3d-rev-d { font-size: 12px; font-weight: 700; color: #635287; margin-top: 4px; }
@keyframes mbCardFlip {
  0% { transform: perspective(700px) rotateY(-120deg) scale(.6); opacity: 0; }
  100% { transform: perspective(700px) rotateY(0deg) scale(1); opacity: 1; }
}
@keyframes mbRevBg { 0%, 82% { opacity: 1; } 100% { opacity: 0; } }

/* Tile Inspect Popover */
.mb3d-tip {
  position: absolute; left: 50%; bottom: 12px; transform: translateX(-50%);
  min-width: 220px; max-width: 92%;
  padding: 10px 14px; border-radius: 14px;
  background: rgba(34,24,62,.95); color: #fff;
  font-size: 13px; line-height: 1.45; text-align: center;
  box-shadow: 0 10px 26px rgba(20,10,50,.38);
  z-index: 30; cursor: pointer;
}

/* Bottom Control Dock + Playable Card Hand */
.mb3d-dock {
  display: flex; flex-direction: column; align-items: center; gap: 10px;
  padding: 12px 14px; border-radius: 20px;
  background: linear-gradient(180deg, rgba(255,255,255,.96), rgba(246,241,255,.94));
  box-shadow: 0 8px 22px rgba(65,42,130,.12), inset 0 1px 0 #fff;
}
.mb3d-msg {
  font-size: 14.5px; line-height: 1.4; text-align: center;
  color: #2f2152; min-height: 22px; font-weight: 700;
}
.mb3d-actions {
  display: flex; flex-wrap: wrap; justify-content: center; gap: 8px; width: 100%;
}
.mb3d-actions .btn {
  min-width: 126px; padding: 11px 20px; font-size: 15px; font-weight: 800; border-radius: 14px;
}
.mb3d-diepick {
  display: flex; gap: 6px; flex-wrap: wrap; justify-content: center;
}
.mb3d-diepick button {
  width: 42px; height: 42px; border: 0; border-radius: 12px; cursor: pointer;
  font: inherit; font-size: 18px; font-weight: 900; color: #fff;
  background: linear-gradient(135deg, #7c6cff, #ff7eb6);
  box-shadow: 0 3px 0 #5b46c4, 0 5px 10px rgba(100,75,200,.28);
}
.mb3d-hand-wrap {
  width: 100%; border-top: 1.5px dashed rgba(124,108,255,.2); padding-top: 9px;
  display: flex; flex-direction: column; gap: 6px;
}
.mb3d-hand-title {
  font-size: 12px; font-weight: 800; color: #5b4986; display: flex; justify-content: space-between;
}
.mb3d-hand {
  display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px;
}
.mb3d-card {
  position: relative; border: 2px solid color-mix(in srgb, var(--cc) 45%, #fff);
  border-top: 6px solid var(--cc);
  border-radius: 14px; padding: 8px 6px; cursor: pointer; text-align: center;
  background: linear-gradient(180deg, #ffffff 0%, #f8f4ff 100%);
  box-shadow: 0 3px 0 color-mix(in srgb, var(--cc) 38%, #c9b9ee), 0 6px 12px rgba(60,40,120,.10);
  transition: transform .18s ease, box-shadow .18s ease, opacity .18s ease;
  font-family: inherit;
}
.mb3d-card:not(:disabled):hover {
  transform: translateY(-4px);
  box-shadow: 0 6px 0 color-mix(in srgb, var(--cc) 45%, #c9b9ee), 0 10px 18px rgba(60,40,120,.18);
}
.mb3d-card:disabled { opacity: .48; cursor: not-allowed; }
.mb3d-card-ic { font-size: 24px; line-height: 1.1; }
.mb3d-card-name { font-size: 11.5px; font-weight: 900; color: #2f2052; margin-top: 3px; }
.mb3d-card-desc { font-size: 10px; font-weight: 600; color: #67558d; line-height: 1.2; margin-top: 2px; }
.mb3d-hand-empty {
  grid-column: 1 / -1; text-align: center; font-size: 12px; color: #8374a6; padding: 6px 0;
}

@media (max-width: 480px) {
  .mb3d-stage { padding: 4px 2px 20px; }
  .mb3d-board { padding: 5px; gap: 3px; }
  .mb3d-spr { width: 34px; height: 34px; margin-left: -17px; }
  .mb3d-base { width: 22px; height: 22px; margin: -11px 0 0 -11px; }
  .mb3d-cube { width: 44px; height: 44px; }
  .mb3d-face.f1 { transform: rotateY(0deg) translateZ(22px); }
  .mb3d-face.f6 { transform: rotateY(180deg) translateZ(22px); }
  .mb3d-face.f3 { transform: rotateY(90deg) translateZ(22px); }
  .mb3d-face.f4 { transform: rotateY(-90deg) translateZ(22px); }
  .mb3d-face.f2 { transform: rotateX(90deg) translateZ(22px); }
  .mb3d-face.f5 { transform: rotateX(-90deg) translateZ(22px); }
  .mb3d-face .pip { width: 7.5px; height: 7.5px; }
  .mb3d-face .pip.red { width: 10px; height: 10px; }
}
`;
  document.head.appendChild(st);
}

// net (online only): { me: uid, isHost, send(snapshotString, last), sub(fn(snapshotString, last)) -> unsub }
export function play(stage, { players, done, net = null }) {
  ensureStyle();
  let G = B.newGame(players);
  G.ver = 0;
  let alive = true, busy = false, last = null, waitSince = 0, unsub = null, queue = Promise.resolve();
  let camIdx = 0, spinX = 0, spinY = 0, tipTimer = null, awaitingRoll = false;

  const mine = (i) => B.isLocalTurn(G, i, net);
  const meIdx = () => (net ? Math.max(0, G.players.findIndex((p) => p.uid === net.me)) : 0);
  const snapshot = () => JSON.stringify({ ...G, rnd: undefined, log: G.log.slice(-6) });

  stage.innerHTML = `<div class="mb3d" id="mbRoot">
    <div class="mb3d-top">
      <span class="mb3d-pill" id="mbRound">🎲 รอบ 1/${B.MAX_ROUNDS}</span>
      <div class="mb3d-top-r">
        <button class="mb3d-cam" id="mbCam" type="button">${CAMS[0].label}</button>
        <button class="mb3d-cam" id="mbFs" type="button">⛶ ขยายจอ</button>
      </div>
    </div>
    <div class="mb3d-players" id="mbPlayers"></div>
    <div class="mb3d-main">
    <div class="mb3d-stage" id="mbStage">
      <div class="mb3d-board" id="mbBoard">
        ${B.TILES.map((t, i) => `<div class="mb3d-tile k-${t.k}" data-t="${i}" style="grid-row:${CELL[i][0] + 1};grid-column:${CELL[i][1] + 1};${t.group ? `--g:${B.GROUPS[t.group]}` : ""}">
          ${t.group ? '<i class="mb3d-band"></i>' : ""}
          ${i === 0 ? '<span class="mb3d-arrow">➜</span>' : ""}
          <span class="mb3d-ic">${t.icon}</span>
          <span class="mb3d-name">${t.name}</span>
          ${t.price ? `<span class="mb3d-price">฿${t.price}</span>` : ""}
          <img class="mb3d-own-av" alt="">
          <span class="mb3d-houses"></span>
          <span class="mb3d-own"></span>
        </div>`).join("")}
        <div class="mb3d-center" id="mbCenter">
          <div class="mb3d-plaza-ring"></div>
          <div class="mb3d-brand">✨ Monster Land ✨</div>
          <div class="mb3d-prop3d tl"><span>🌳</span><span>🌸</span><span>🌲</span></div>
          <div class="mb3d-prop3d tr"><span>🌷</span><span>🏡</span></div>
          <div class="mb3d-prop3d bl"><span class="mb3d-bank-ic">🏦</span><span class="mb3d-bank-lbl">💰 +฿${B.SALARY}</span></div>
          <span class="mb3d-petal p1">✨</span><span class="mb3d-petal p2">🌸</span><span class="mb3d-petal p3">⭐</span>
          <div class="mb3d-ripple" id="mbRipple"></div>
          <div class="mb3d-dice-zone" id="mbDiceZone">
            <div class="mb3d-dice-shadow"></div>
            <div class="mb3d-cube" id="mbCube">
              ${faceHTML(1, 1)}${faceHTML(2, 2)}${faceHTML(3, 3)}${faceHTML(4, 4)}${faceHTML(5, 5)}${faceHTML(6, 6)}
            </div>
          </div>
          <button class="mb3d-deck-stack" id="mbDeckBtn" type="button">🃏 กองการ์ด</button>
          <div class="mb3d-feed" id="mbFeed">🎲 แตะช่องดูราคา · แตะกองการ์ดดูการ์ดทั้งหมด</div>
        </div>
        ${G.players.map((p, i) => `<div class="mb3d-token" data-p="${i}" style="--c:${COLORS[i]}">
          <span class="mb3d-base"></span>
          <img class="mb3d-spr" src="${p.sprite}" alt="" style="${p.hue ? `filter:hue-rotate(${p.hue}deg)` : ""}">
        </div>`).join("")}
      </div>
    </div>
    <div class="mb3d-dock">
      <div class="mb3d-msg" id="mbMsg"></div>
      <div class="mb3d-actions" id="mbAct"></div>
      <div class="mb3d-hand-wrap">
        <div class="mb3d-hand-title"><span>🃏 การ์ดบนมือ (กดใช้ก่อนทอยเต๋า)</span><span id="mbHandCount">0/${B.MAX_HAND}</span></div>
        <div class="mb3d-hand" id="mbHand"></div>
      </div>
    </div>
    </div>
  </div>`;

  const $ = (q) => stage.querySelector(q);
  const boardEl = $("#mbBoard");
  const cubeEl = $("#mbCube");
  const diceZone = $("#mbDiceZone");
  const tokens = [...stage.querySelectorAll(".mb3d-token")];
  const msg = (h) => { const el = $("#mbMsg"); if (el) el.innerHTML = h; };
  const act = (h) => { const el = $("#mbAct"); if (el) el.innerHTML = h; };
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));

  function applyCam() {
    const c = CAMS[camIdx];
    boardEl.style.setProperty("--rx", `${c.rx}deg`);
    boardEl.style.setProperty("--rz", `${c.rz}deg`);
    boardEl.style.setProperty("--sc", `${c.sc}`);
    boardEl.classList.toggle("cam-top", c.id === "top");
    $("#mbCam").textContent = c.label;
  }
  $("#mbCam").onclick = () => { camIdx = (camIdx + 1) % CAMS.length; applyCam(); sfx("tap"); };
  applyCam();

  let expanded = false;
  const rootEl = $("#mbRoot");
  const fsBtn = $("#mbFs");
  function setExpanded(on) {
    expanded = on;
    rootEl.classList.toggle("expanded", on);
    fsBtn.textContent = on ? "✕ ย่อจอ" : "⛶ ขยายจอ";
    setTimeout(render, 60);
    setTimeout(render, 320);
  }
  fsBtn.onclick = () => {
    sfx("tap");
    const next = !expanded;
    setExpanded(next);
    if (next) { rootEl.requestFullscreen?.().catch(() => {}); }
    else if (document.fullscreenElement) { document.exitFullscreen?.().catch(() => {}); }
  };
  const onFsChange = () => { if (!document.fullscreenElement && expanded) setExpanded(false); };
  const onEsc = (e) => { if (e.key === "Escape" && expanded) setExpanded(false); };
  document.addEventListener("fullscreenchange", onFsChange);
  addEventListener("keydown", onEsc);

  function showCardReveal(icon, title, desc, color = "#7c6cff") {
    stage.querySelector(".mb3d-reveal")?.remove();
    const el = document.createElement("div");
    el.className = "mb3d-reveal";
    el.innerHTML = `<div class="mb3d-rev-card" style="--cc:${color}">
      <div class="mb3d-rev-ic">${icon}</div>
      <div class="mb3d-rev-t">${title}</div>
      <div class="mb3d-rev-d">${desc}</div>
    </div>`;
    $("#mbStage").appendChild(el);
    setTimeout(() => el.remove(), 1550);
  }

  function showTip(i) {
    clearTimeout(tipTimer);
    stage.querySelector(".mb3d-tip")?.remove();
    const t = B.TILES[i], o = G.owner[i], lv = G.level[i] || 0;
    let info = `<b>${t.icon} ${t.name}</b>`;
    if (t.k === "prop" || t.k === "transit") {
      const baseRent = t.k === "transit" ? 25 : Math.round(t.price / 10);
      info += `<br>ราคา ฿${t.price} · ค่าเช่าตอนนี้ ฿${o !== undefined ? B.rent(G, i) : baseRent}`;
      info += o !== undefined ? `<br>เจ้าของ: ${G.players[o].name}${lv ? ` (${"🏠".repeat(lv)})` : ""}` : "<br>ยังว่างอยู่ ซื้อได้!";
    } else if (t.k === "tax") info += `<br>จ่ายค่าบิล ฿${t.amount}`;
    else if (t.k === "start") info += `<br>ผ่านหรือหยุดรับเงินเดือน +฿${B.SALARY}`;
    else if (t.k === "chance") info += "<br>เปิดกล่องสุ่มเหตุการณ์ + รับการ์ดไอเทม 1 ใบ!";
    else if (t.k === "gonap" || t.k === "nap") info += "<br>พักนอนกลางวัน ข้าม 1 ตา";
    else if (t.k === "park") info += "<br>พักผ่อนชิลๆ ไม่มีค่าใช้จ่าย";
    const tip = document.createElement("div");
    tip.className = "mb3d-tip";
    tip.innerHTML = info;
    tip.onclick = () => tip.remove();
    $("#mbStage").appendChild(tip);
    tipTimer = setTimeout(() => tip.remove(), 3400);
  }
  boardEl.addEventListener("click", (e) => {
    const tile = e.target.closest(".mb3d-tile");
    if (tile) { sfx("tap"); showTip(+tile.dataset.t); }
  });

  function popFloat(text, neg = false) {
    const el = document.createElement("div");
    el.className = `mb3d-pop${neg ? " neg" : ""}`;
    el.textContent = text;
    $("#mbCenter").appendChild(el);
    setTimeout(() => el.remove(), 1250);
  }

  function burstParticles(icons = ["✨", "🪙", "⭐"]) {
    const center = $("#mbCenter");
    if (!center) return;
    for (let k = 0; k < 7; k++) {
      const sp = document.createElement("span");
      sp.className = "mb3d-spark";
      sp.textContent = icons[k % icons.length];
      const ang = (Math.PI * 2 * k) / 7 + Math.random() * 0.4;
      const dist = 48 + Math.random() * 44;
      sp.style.setProperty("--dx", `${Math.round(Math.cos(ang) * dist)}px`);
      sp.style.setProperty("--dy", `${Math.round(Math.sin(ang) * dist)}px`);
      sp.style.setProperty("--rot", `${Math.round((Math.random() - 0.5) * 140)}deg`);
      center.appendChild(sp);
      setTimeout(() => sp.remove(), 880);
    }
  }

  function setFeed(text) {
    const f = $("#mbFeed");
    if (f && text) f.textContent = text;
  }

  $("#mbDeckBtn").onclick = (e) => {
    e.stopPropagation(); sfx("tap");
    clearTimeout(tipTimer);
    stage.querySelector(".mb3d-tip")?.remove();
    const tip = document.createElement("div");
    tip.className = "mb3d-tip";
    tip.innerHTML = `<b>🃏 การ์ดไอเทมทั้งหมด (${B.ACTION_CARDS.length} แบบ)</b><br>` +
      B.ACTION_CARDS.map((c) => `${c.icon} <b>${c.name}</b>: ${c.desc}`).join("<br>");
    tip.onclick = () => tip.remove();
    $("#mbStage").appendChild(tip);
    tipTimer = setTimeout(() => tip.remove(), 5500);
  };

  function placeToken(i) {
    const p = G.players[i], tile = stage.querySelector(`.mb3d-tile[data-t="${p.pos}"]`);
    if (!tile) return;
    const here = G.players.filter((q) => !q.out && q.pos === p.pos), k = here.indexOf(p);
    const off = here.length === 1 ? [0, 0] : [[-12, -9], [12, -9], [-12, 10], [12, 10]][k] || [0, 0];
    tokens[i].style.left = `${tile.offsetLeft + tile.offsetWidth / 2 + off[0]}px`;
    tokens[i].style.top = `${tile.offsetTop + tile.offsetHeight / 2 + off[1]}px`;
    tokens[i].style.opacity = p.out ? 0 : 1;
  }

  function setDieFace(val) {
    const [rx, ry] = DIE_ROT[val] || DIE_ROT[1];
    spinX += 360; spinY += 360;
    cubeEl.style.transform = `rotateX(${spinX + rx}deg) rotateY(${spinY + ry}deg)`;
  }

  async function rollDiceAnim(finalVal) {
    diceZone.classList.add("rolling");
    sfx("tap");
    for (let k = 0; k < 5; k++) {
      spinX += 110 + Math.floor(Math.random() * 90);
      spinY += 130 + Math.floor(Math.random() * 110);
      cubeEl.style.transform = `rotateX(${spinX}deg) rotateY(${spinY}deg) translateZ(20px)`;
      await wait(80);
      if (!alive) return;
    }
    diceZone.classList.remove("rolling");
    const [rx, ry] = DIE_ROT[finalVal] || DIE_ROT[1];
    spinX = Math.ceil(spinX / 360) * 360;
    spinY = Math.ceil(spinY / 360) * 360;
    cubeEl.style.transform = `rotateX(${spinX + rx}deg) rotateY(${spinY + ry}deg)`;
    const rip = $("#mbRipple");
    if (rip) { rip.classList.remove("go"); void rip.offsetWidth; rip.classList.add("go"); }
    sfx("pop");
    await wait(380);
  }

  function renderHand() {
    const viewer = !net ? (B.current(G).bot ? G.players[0] : B.current(G)) : G.players[meIdx()];
    const cards = viewer?.cards || [];
    const canPlay = awaitingRoll && !busy && viewer === B.current(G) && !viewer.bot && viewer.nap <= 0 && !viewer.out;
    $("#mbHandCount").textContent = `${viewer?.name || ""} · ${cards.length}/${B.MAX_HAND} ใบ`;
    const handEl = $("#mbHand");
    if (!cards.length) {
      handEl.innerHTML = `<div class="mb3d-hand-empty">ยังไม่มีการ์ดบนมือ — ตกช่อง 🎁 กล่องสุ่ม เพื่อรับการ์ดพิเศษ!</div>`;
      return;
    }
    handEl.innerHTML = cards.map((id, idx) => {
      const c = B.actionCard(id);
      if (!c) return "";
      return `<button class="mb3d-card" data-ci="${idx}" style="--cc:${c.color}" ${canPlay ? "" : "disabled"} type="button">
        <div class="mb3d-card-ic">${c.icon}</div>
        <div class="mb3d-card-name">${c.name}</div>
        <div class="mb3d-card-desc">${c.desc}</div>
      </button>`;
    }).join("");
    handEl.querySelectorAll(".mb3d-card").forEach((btn) => {
      btn.onclick = () => onHumanCard(+btn.dataset.ci);
    });
  }

  function render() {
    G.players.forEach((_, i) => placeToken(i));
    const cur = B.current(G);
    for (const [i] of B.TILES.entries()) {
      const el = stage.querySelector(`.mb3d-tile[data-t="${i}"]`), o = G.owner[i], lv = G.level[i] || 0;
      el.querySelector(".mb3d-own").style.background = o === undefined ? "transparent" : COLORS[o];
      el.style.setProperty("--oc", o === undefined ? "transparent" : COLORS[o]);
      el.classList.toggle("owned", o !== undefined);
      el.classList.toggle("active", !cur.out && cur.pos === i);
      const av = el.querySelector(".mb3d-own-av");
      if (av && o !== undefined && G.players[o]) {
        if (av.getAttribute("src") !== G.players[o].sprite) av.src = G.players[o].sprite;
      }
      const hEl = el.querySelector(".mb3d-houses");
      const want = lv === 2 ? '<span class="mb3d-house">🏰</span>' : lv === 1 ? '<span class="mb3d-house">🏠</span>' : "";
      if (hEl.innerHTML !== want) hEl.innerHTML = want;
    }
    $("#mbPlayers").innerHTML = G.players.map((p, i) => `<div class="mb3d-p ${p.out ? "out" : ""} ${i === G.turn ? "now" : ""}" style="--c:${COLORS[i]}">
      <img src="${p.sprite}" alt="" style="${p.hue ? `filter:hue-rotate(${p.hue}deg)` : ""}">
      <div class="mb3d-p-info">
        <div class="mb3d-p-name">${p.bot ? "🤖 " : ""}${p.name}</div>
        <div class="mb3d-p-meta">
          <span class="mb3d-p-cash">${p.out ? "💸 ล้มละลาย" : "฿" + fmt(p.cash)}</span>
          ${!p.out ? `<span class="mb3d-p-props">🏠${B.propCount(G, p.id)} 🃏${(p.cards || []).length}</span>` : ""}
        </div>
      </div>
      <span class="mb3d-p-badges">${p.shield ? "🛡️" : ""}${p.turbo ? "🚀" : ""}${p.pickDie ? "🎯" : ""}${p.nap ? "😴" : ""}</span>
    </div>`).join("");
    $("#mbRound").textContent = `🎲 รอบ ${Math.min(G.round, B.MAX_ROUNDS)}/${B.MAX_ROUNDS}`;
    tokens.forEach((tk, i) => tk.classList.toggle("now", i === G.turn && !cur.out));
    renderHand();
  }

  async function applyCardVisual(cardIndex, opt = {}) {
    const p = B.current(G);
    const res = B.useCard(G, cardIndex, opt);
    if (!res.ok) return false;
    sfx("coin");
    const c = res.card;
    burstParticles([c.icon, "✨", "⭐"]);
    setFeed(`${c.icon} ${p.name} ใช้การ์ด ${c.name}`);
    showCardReveal(c.icon, `${p.name} ใช้การ์ด ${c.name}!`, opt.die ? `ล็อกแต้มเต๋าเป็น ${opt.die} 🎲` : c.desc, c.color);
    if (c.id === "bonus") popFloat("+฿120");
    else if (c.id === "collect") { const ev = res.events.find((e) => e.t === "collect"); if (ev?.amt) popFloat(`+฿${ev.amt}`); }
    else if (c.id === "fly") { placeToken(G.turn); popFloat(`+฿${B.SALARY}`); }
    msg(`${c.icon} <b>${p.name}</b> ใช้การ์ด <b>${c.name}</b>${opt.die ? ` (แต้ม ${opt.die})` : ""}!`);
    render();
    return true;
  }

  function onHumanCard(ci) {
    if (!awaitingRoll || busy) return;
    const p = B.current(G), id = p.cards?.[ci];
    if (!id) return;
    if (id === "control") {
      msg("🎯 เลือกแต้มลูกเต๋าที่ต้องการทอยในตานี้:");
      act(`<div class="mb3d-diepick">${[1, 2, 3, 4, 5, 6].map((d) => `<button type="button" data-d="${d}">${d}</button>`).join("")}</div>
        <button class="btn" id="mbCancelPick">ยกเลิก</button>`);
      stage.querySelectorAll(".mb3d-diepick button").forEach((b) => {
        b.onclick = async () => {
          await applyCardVisual(ci, { die: +b.dataset.d });
          showHumanRollPrompt();
        };
      });
      $("#mbCancelPick").onclick = () => showHumanRollPrompt();
      return;
    }
    applyCardVisual(ci);
    showHumanRollPrompt();
  }

  function showHumanRollPrompt() {
    const p = B.current(G);
    const extra = p.pickDie ? ` (🎯 ล็อกแต้ม ${p.pickDie})` : p.turbo ? " (🚀 เทอร์โบ x2)" : "";
    msg(`ตาของ <b>${p.name}</b>${extra} — กดทอยเต๋า หรือเลือกใช้การ์ดด้านล่าง!`);
    act(`<button class="btn primary" id="mbRoll">🎲 ทอยเต๋า${p.turbo ? " x2" : ""}</button>`);
    $("#mbRoll").onclick = () => { if (!busy) doRoll(); };
    renderHand();
  }

  async function hop(i, path) {
    for (const pos of path) {
      const keep = G.players[i].pos; G.players[i].pos = pos; placeToken(i); G.players[i].pos = keep;
      tokens[i].classList.remove("hop"); void tokens[i].offsetWidth; tokens[i].classList.add("hop");
      const tl = stage.querySelector(`.mb3d-tile[data-t="${pos}"]`);
      if (tl) { tl.classList.add("trail"); setTimeout(() => tl.classList.remove("trail"), 340); }
      sfx("tap");
      await wait(200);
      if (!alive) return;
    }
  }

  const say = (e, p) => {
    if (e.t === "salary") return `💰 ผ่านจุดเริ่ม +฿${e.amt}`;
    if (e.t === "rent") return `🏠 จ่ายค่าเช่า ฿${e.amt} ให้ ${G.players[e.to].name}`;
    if (e.t === "shielded") return `🛡️ การ์ดกันค่าเช่าทำงาน! รอดจ่าย ฿${e.amt}`;
    if (e.t === "tax") return `🧾 จ่ายค่าบิล ฿${e.amt}`;
    if (e.t === "gonap") return "💤 ง่วงจัง ไปนอนกลางวัน (ข้าม 1 ตา)";
    if (e.t === "card") return `🎁 ${e.card.text}${e.card.cash ? ` ${e.card.cash > 0 ? "+" : ""}฿${e.card.cash}` : ""}`;
    if (e.t === "gaincard") return `🃏 ได้รับการ์ด ${e.card.icon} <b>${e.card.name}</b>!`;
    if (e.t === "napping") return `😴 ${p.name} ยังนอนอยู่… ข้ามตานี้`;
    if (e.t === "out") return `💸 ${G.players[e.p].name} ล้มละลาย!`;
    return "";
  };

  async function turn() {
    if (!alive) return;
    if (G.over) return finish();
    awaitingRoll = false;
    render();
    const p = B.current(G);
    if (!mine(G.turn)) {
      waitSince = Date.now();
      msg(`⏳ รอ ${p.bot ? "🤖 " : ""}<b>${p.name}</b> ทอยเต๋า…`); act("");
      if (net?.isHost && !p.bot) setTimeout(() => {
        if (!alive || G.turn !== G.players.indexOf(p) || Date.now() - waitSince < 40000 || $("#mbBot")) return;
        act(`<button class="btn" id="mbBot">🤖 ให้บอทเล่นแทน</button>`);
        $("#mbBot").onclick = () => { p.bot = true; p.name += " 🤖"; G.ver++; net.send(snapshot(), null); turn(); };
      }, 41000);
      return;
    }
    if (p.bot) {
      if (busy) return;
      busy = true;
      act("");
      const pick = B.botPickCard(G);
      if (pick) {
        await applyCardVisual(pick.index, pick.opt);
        await wait(900);
        if (!alive) return;
      }
      msg(`🤖 ตาของ <b>${p.name}</b> กำลังทอยเต๋า…`);
      await wait(450);
      if (!alive) return;
      return doRoll();
    }
    awaitingRoll = true;
    showHumanRollPrompt();
  }

  async function doRoll() {
    busy = true; awaitingRoll = false; act(""); renderHand();
    const p = B.current(G), idx = G.turn, startPos = p.pos;
    const logLen = G.log.length;
    const r = B.rollMove(G);
    if (!r.skipped && r.die) {
      await rollDiceAnim(r.die);
      if (!alive) return;
      if (r.die2) {
        popFloat(`🚀 ${r.die} + ${r.die2} = ${r.die + r.die2}!`);
        await wait(320);
        if (!alive) return;
      }
    }
    if (r.path.length) {
      await hop(idx, r.path);
      if (!alive) return;
      const stepEvs = r.events.filter((e) => e.t === "step");
      for (const stepEv of stepEvs) {
        const cardEv = r.events.find((e) => e.t === "card" && e.card?.step);
        if (cardEv) msg(say(cardEv, p));
        await wait(550);
        if (!alive) return;
        await hop(idx, stepEv.path);
        if (!alive) return;
      }
    }
    const endStep = r.events.filter((e) => e.t === "step").at(-1)?.path?.at(-1) ?? r.path.at(-1) ?? startPos;
    if (p.pos !== endStep) { placeToken(idx); await wait(260); }
    const allEvs = [...r.events, ...G.log.slice(logLen)];
    const lines = allEvs.map((e) => say(e, p)).filter(Boolean);
    last = { seat: idx, die: r.die, path: [...r.path, ...r.events.filter((e) => e.t === "step").flatMap((e) => e.path)], lines };
    const gained = allEvs.find((e) => e.t === "gaincard");
    const chanceEv = allEvs.find((e) => e.t === "card");
    if (gained) {
      showCardReveal(gained.card.icon, `ได้รับการ์ด ${gained.card.name}!`, chanceEv ? `${chanceEv.card.text} · เก็บเข้ามือแล้ว` : gained.card.desc, gained.card.color);
    } else if (chanceEv) {
      showCardReveal("🎁", "กล่องสุ่ม!", `${chanceEv.card.text}${chanceEv.card.cash ? ` (${chanceEv.card.cash > 0 ? "+" : ""}฿${chanceEv.card.cash})` : ""}`, "#ff7eb6");
    }
    for (const e of allEvs) {
      if (e.t === "salary") { popFloat(`+฿${e.amt}`); burstParticles(["💰", "🪙", "✨"]); setFeed(`💰 ${p.name} ผ่านจุดเริ่ม +฿${e.amt}`); }
      else if (e.t === "rent") { popFloat(`-฿${e.amt}`, true); setFeed(`🏠 ${p.name} จ่ายค่าเช่า ฿${e.amt}`); }
      else if (e.t === "shielded") { popFloat("🛡️ รอดค่าเช่า!"); burstParticles(["🛡️", "✨"]); setFeed(`🛡️ ${p.name} กันค่าเช่าได้!`); }
      else if (e.t === "tax") { popFloat(`-฿${e.amt}`, true); setFeed(`🧾 ${p.name} จ่ายค่าบิล ฿${e.amt}`); }
      else if (e.t === "card" && e.card.cash) popFloat(`${e.card.cash > 0 ? "+" : ""}฿${e.card.cash}`, e.card.cash < 0);
    }
    if (lines.length) { msg(lines.join("<br>")); sfx(r.events.some((e) => e.t === "rent" || e.t === "tax") ? "boop" : "coin"); }
    render();
    await wait(lines.length ? 900 : 280);
    if (!alive) return;
    if (r.decision && !p.out) {
      const t = B.TILES[p.pos];
      if (p.bot) {
        if (B.botWants(G, r.decision)) {
          const cost = r.decision === "buy" ? t.price : B.upgradeCost(p.pos);
          r.decision === "buy" ? B.buy(G) : B.upgrade(G);
          sfx("buy");
          burstParticles(["🏠", "✨", "🪙"]);
          popFloat(`-฿${cost}`, true);
          const l = `🤖 ${p.name} ${r.decision === "buy" ? `ซื้อ ${t.name}` : `อัปเกรด ${t.name}`}`;
          setFeed(l);
          msg(l); last.lines.push(l); render(); await wait(700);
        } else {
          msg(`🤖 ${p.name} เก็บเงินไว้ก่อน (ข้าม ${t.name})`);
          await wait(480);
        }
        return next();
      }
      const cost = r.decision === "buy" ? t.price : B.upgradeCost(p.pos);
      msg(`${t.icon} <b>${t.name}</b><br>${r.decision === "buy" ? `ซื้อ ฿${cost} · ค่าเช่า ฿${t.k === "transit" ? 25 : Math.round(t.price / 10)}` : `อัปเกรด 🏠 ฿${cost}`}`);
      act(`<button class="btn" id="mbNo">ข้าม</button><button class="btn primary" id="mbYes">${r.decision === "buy" ? `🛒 ซื้อ ฿${cost}` : `🏠 อัปเกรด ฿${cost}`}</button>`);
      $("#mbYes").onclick = () => {
        r.decision === "buy" ? B.buy(G) : B.upgrade(G);
        sfx("buy"); burstParticles(["🏠", "✨", "🪙"]); popFloat(`-฿${cost}`, true);
        const l = `${r.decision === "buy" ? "🛒" : "🏠"} ${p.name} ${r.decision === "buy" ? "ซื้อ" : "อัปเกรด"} ${t.name}`;
        setFeed(l);
        last.lines.push(l);
        render(); next();
      };
      $("#mbNo").onclick = () => next();
      return;
    }
    next();
  }

  function next() {
    busy = false; awaitingRoll = false; act(""); B.endTurn(G);
    if (net) { G.ver++; net.send(snapshot(), last); }
    last = null; setTimeout(turn, 300);
  }

  async function remote(snap, mv) {
    let ng; try { ng = JSON.parse(snap); } catch { return; }
    if (!alive || !ng || ng.ver <= G.ver) return;
    if (mv?.die) setDieFace(mv.die);
    if (mv && mv.path?.length) await hop(mv.seat, mv.path);
    if (mv?.lines?.length) { msg(mv.lines.join("<br>")); sfx("coin"); }
    ng.rnd = Math.random; G = ng;
    render(); await wait(mv?.lines?.length ? 850 : 200);
    if (alive) turn();
  }
  if (net) unsub = net.sub((snap, mv) => { queue = queue.then(() => remote(snap, mv)); });

  function finish() {
    render();
    const rank = B.ranking(G), you = G.players[meIdx()];
    const place = rank.indexOf(you) + 1;
    sfx(place === 1 ? "win" : "pop");
    setTimeout(() => done?.(place, rank.map((p) => ({ name: p.name, worth: B.worth(G, p), out: p.out, you: p === you }))), 400);
  }

  addEventListener("resize", render);
  setTimeout(() => { render(); turn(); }, 60);
  return () => {
    alive = false; clearTimeout(tipTimer); unsub?.();
    removeEventListener("resize", render);
    document.removeEventListener("fullscreenchange", onFsChange);
    removeEventListener("keydown", onEsc);
    if (document.fullscreenElement === rootEl) document.exitFullscreen?.().catch(() => {});
  };
}
