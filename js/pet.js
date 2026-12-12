// Draws a monster from the AI sprites plus per-monster variation (hue, accessory, rarity aura),
// and gives it "gacha game" life: breathing, bobbing, wandering, random actions and tap reactions.

import { RARITY } from "./monster.js";
import { makeRig } from "./rig.js";
import { propsHTML } from "./props.js";
import { sfx } from "./sound.js";
const VOICE = { puffu: 1.15, mochiri: 1, leafin: 1.25, embee: 0.9, gemmy: 1.35, nocto: 0.8 };
// ears, legs and tail follow these moves: [seconds, when it is highest, strength]
const AIR = { "a-hop": [0.9, 0.4, 1], "a-happy": [1, 0.45, 1], "a-spin": [1, 0.5, 0.7], "a-roll": [1.05, 0.6, 0.8], "a-dance": [2.2, 0.5, 0.35], "a-stretch": [1.6, 0.5, -0.5] };
const STEP_ART = new Set(["puffu", "mochiri", "leafin", "embee", "gemmy", "nocto"]);

export const FORM_NAMES = {
  1: "เบบี๋", good2: "ผู้พิทักษ์ฟ้า", evil2: "เจ้าตัวแสบ", good3: "เทพฟ้าใส", evil3: "จอมมารแดงดำ",
};
export const ART_NAMES = { puffu: "พัฟฟุ", mochiri: "โมจิริ", leafin: "ลีฟฟิน", embee: "เอมบี", gemmy: "เจมมี่", nocto: "น็อคโตะ" };

export function formOf(p) { return p.stage === 1 ? "baby" : `${p.path || "good"}${p.stage}`; }
export function formTitle(p) { return p.stage === 1 ? FORM_NAMES[1] : FORM_NAMES[formOf(p)]; }
export const spriteUrl = (art, form, view = "") => `assets/mon/${art}_${form}${view ? "_" + view : ""}.webp`;

const ACCESSORIES = ["bow", "flower", "star", "heart", "leaf", "none", "none"];
const ACC_SVG = {
  bow: '<path d="M2 10 Q10 2 16 9 Q22 2 30 10 Q22 18 16 11 Q10 18 2 10Z" fill="#ff7eb6" stroke="#5a2a45" stroke-width="1.6"/><circle cx="16" cy="10" r="3" fill="#ffd0e4" stroke="#5a2a45" stroke-width="1.4"/>',
  flower: '<g stroke="#6b3b16" stroke-width="1.3">' + [0, 72, 144, 216, 288].map((a) => `<circle cx="${16 + 6 * Math.cos(a * Math.PI / 180)}" cy="${12 + 6 * Math.sin(a * Math.PI / 180)}" r="4.6" fill="#fff3a8"/>`).join("") + '<circle cx="16" cy="12" r="3.4" fill="#ffb347"/></g>',
  star: '<path d="M16 2 L19.5 9.5 L28 10.5 L21.5 16 L23.5 24 L16 19.8 L8.5 24 L10.5 16 L4 10.5 L12.5 9.5Z" fill="#ffe066" stroke="#7a5a00" stroke-width="1.6" stroke-linejoin="round"/>',
  heart: '<path d="M16 24 C4 16 4 6 11 6 C14 6 16 9 16 9 C16 9 18 6 21 6 C28 6 28 16 16 24Z" fill="#ff6b8b" stroke="#5a1f2c" stroke-width="1.6"/>',
  leaf: '<path d="M6 20 Q8 4 26 4 Q24 20 6 20Z" fill="#8fdc6a" stroke="#2f5a1c" stroke-width="1.6"/><path d="M8 18 Q15 11 22 7" stroke="#2f5a1c" stroke-width="1.2" fill="none"/>',
  crown: '<path d="M4 22 L6 8 L12 15 L16 5 L20 15 L26 8 L28 22Z" fill="#ffd24a" stroke="#7a5200" stroke-width="1.6" stroke-linejoin="round"/><circle cx="16" cy="17" r="2.4" fill="#ff5e7e"/>',
};

/** Variation that makes every hatched monster look a little different. */
export function looks(p) {
  const g = p.g, seed = g.seed >>> 0;
  const acc = g.rarity === "legendary" ? "crown" : ACCESSORIES[seed % ACCESSORIES.length];
  const raw = ((g.hue ?? seed % 360) % 80) - 40;                 // -40..40
  const hue = p.stage === 1 ? raw : Math.round(raw * 0.3);        // evolved forms keep their blue / red identity
  const side = seed % 2 ? "l" : "r";
  return { acc, hue, side, sat: 1 + ((seed >> 5) % 20) / 100 };
}

/** Static markup for a monster (cards, lists, dialogs). */
/** Inside of .mon-body: the sprite plus what it wears. Used to update a monster in place after dressing. */
export function monBodyHTML(p) {
  const lk = looks(p);
  const acc = lk.acc !== "none" ? `<svg class="acc acc-${lk.side}" viewBox="0 0 32 26" aria-hidden="true">${ACC_SVG[lk.acc]}</svg>` : "";
  return `<img src="${spriteUrl(p.g.art, formOf(p))}" alt="${p.name}" draggable="false">${p.wear?.head ? "" : acc}${propsHTML(p)}`;
}
export function monHTML(p, { size = 120, cls = "", live = false } = {}) {
  const lk = looks(p), rar = RARITY.find((r) => r.id === p.g.rarity) || RARITY[0];
  const acc = lk.acc !== "none" ? `<svg class="acc acc-${lk.side}" viewBox="0 0 32 26" aria-hidden="true">${ACC_SVG[lk.acc]}</svg>` : "";
  const lim = p.g.limited ? `<div class="lim-aura la-${p.g.limited}">${"<i></i>".repeat(6)}</div>` : p.g.secret ? `<div class="lim-aura la-secret">${"<i></i>".repeat(6)}</div>` : "";
  return `<div class="mon r-${rar.id} ${p.g.limited ? "is-lim" : ""} ${p.g.secret ? "is-secret" : ""} ${live ? "live" : ""} ${cls}" style="--s:${size}px;--hue:${lk.hue}deg;--sat:${lk.sat};--rar:${rar.color}" data-uid="${p.uid}" data-art="${p.g.art}" data-stage="${p.stage}" data-form="${formOf(p)}">
    <div class="mon-aura"></div>${lim}<div class="mon-shadow"></div>
    <div class="mon-move"><div class="mon-bob"><div class="mon-turn"><div class="mon-body">
      ${monBodyHTML(p)}
    </div></div></div></div>
  </div>`;
}

// ----------------------------------------------------------------- life on the farm
const LINES = {
  happy: ["วันนี้เก่งมากเลย!", "ฮึบๆ เก็บเงินกัน~", "รักนะ 💙", "อิ่มแล้ว ขอบคุณ~", "ไปเที่ยวกันไหม?"],
  normal: ["สแกนสลิปให้กินหน่อยน้า", "วันนี้ใช้เงินไปเท่าไหร่น้า?", "หิวนิดๆ…", "เย้! เล่นด้วยกัน"],
  sad: ["หิวจังเลย…", "ช่วยซื้อขนมให้หน่อย 🥺", "เหงาจัง…"],
  sleep: ["Zzz…", "ง่วงแล้วว…"],
};

/**
 * Bring one .mon.live element to life inside a farm element.
 * Returns a stop() function. Respects prefers-reduced-motion.
 */
export function animate(el, farm, { mood = "normal", onTap, onLook, lines = [], half = 0, roam = true } = {}) {
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const body = el.querySelector(".mon-body"), turner = el.querySelector(".mon-turn"), img = body.querySelector("img");
  let x = 0, y = 0, timer = 0, stride = 0, stepOn = false, alive = true, busy = false, view = "front", walkEnd = 0;
  const art = el.dataset.art, form = el.dataset.form;
  const url = (v) => spriteUrl(art, form, v === "front" ? "" : v);
  const depth = () => Math.max(0, Math.min(64, farm.clientHeight * 0.17));     // how far "into" the farm it can walk
  const warm = (u) => { const im = new Image(); im.src = u; return im; };
  warm(url("back"));
  const sideIm = warm(url("side")), stepIm = STEP_ART.has(art) ? warm(url("step")) : null;
  const stopStride = () => { if (stride) { clearInterval(stride); stride = 0; } stepOn = false; };
  const startStride = () => {
    stopStride();
    if (!stepIm || reduce) return;
    stride = setInterval(() => {
      if (!alive || view !== "side" || !body.classList.contains("walking")) return stopStride();
      if (!sideIm.complete || !sideIm.naturalWidth || !stepIm.complete || !stepIm.naturalWidth) return;
      stepOn = !stepOn;
      const im = stepOn ? stepIm : sideIm;
      img.src = im.src; rig?.frame?.(im);
    }, 220);
  };
  /** Show the front, back or side picture with a quick paper-turn; flip mirrors it (side pictures face left). */
  const setView = (v, flip = el.classList.contains("face-left")) => {
    if (v === view && flip === el.classList.contains("face-left")) return;
    if (reduce || v === view) { el.classList.toggle("face-left", flip); return; }
    if (v !== "side") stopStride();
    turner.classList.remove("turning"); void turner.offsetWidth; turner.classList.add("turning");
    setTimeout(() => {
      if (!alive) return;
      view = v; img.src = url(v); rig?.view?.(v, img.src);
      el.classList.toggle("face-left", flip);
      el.classList.remove("v-front", "v-back", "v-side"); el.classList.add("v-" + v);
      if (v === "side" && body.classList.contains("walking")) startStride();
    }, 120);
    setTimeout(() => turner.classList.remove("turning"), 300);
  };
  /** Switch picture at once (no paper-turn), for spins. */
  const quickView = (v, flip) => {
    view = v; img.src = url(v); rig?.view?.(v, img.src);
    el.classList.toggle("face-left", flip);
    el.classList.remove("v-front", "v-back", "v-side"); el.classList.add("v-" + v);
  };
  /** A real 2.5D turn: front, side, back, other side, front. */
  const spinTurn = (times = 1, step = 120, done) => {
    const seq = [["side", true], ["back", false], ["side", false], ["front", false]];
    let k = 0; const n = seq.length * times;
    const next = () => { if (!alive) return; if (k >= n) { done?.(); return; } const [v, f] = seq[k % seq.length]; quickView(v, f); k++; setTimeout(next, step); };
    next();
  };
  const face = (name, ms, blush) => rig?.expr?.(name, ms, blush);
  /** Walk to (nx, ny) on the ground: turns to face the way it goes, steps at a steady pace, then faces you again. */
  const walk = (nx, ny, done, back = true, speed = 1) => {
    const dx = nx - x, dy = ny - y, dist = Math.hypot(dx, dy * 1.6);
    if (dist < 4) { done?.(); return 0; }
    const dur = Math.min(4, (0.35 + dist / 58) / speed);
    const goSide = !(Math.abs(dy) * 1.6 > Math.abs(dx) * 1.1);
    if (!goSide) setView(dy < 0 ? "back" : "front", dx < 0);
    else setView("side", dx > 0);
    const k = 1 + (ny / Math.max(1, depth())) * 0.16;           // farther away = a little smaller
    el.style.transition = `translate ${dur}s cubic-bezier(.3,.08,.7,.92), scale ${dur}s ease-in-out`;
    el.style.translate = `${nx}px ${ny}px`; el.style.scale = k.toFixed(3);
    el.style.zIndex = String(100 + Math.round(ny));
    body.classList.add("walking"); rig?.walk?.(true, goSide);
    if (goSide && view === "side") startStride();
    const end = walkEnd = performance.now() + dur * 1000;
    setTimeout(() => {
      if (!alive || walkEnd !== end) return;
      body.classList.remove("walking"); stopStride(); rig?.walk?.(false);
      if (view === "side") { img.src = sideIm.src; rig?.frame?.(sideIm); }
      if (back) setTimeout(() => { if (alive && walkEnd === end && !busy) setView("front", Math.random() < 0.5); }, view === "back" && Math.random() < 0.4 ? 1800 : 350);
      done?.();
    }, dur * 1000);
    x = nx; y = ny;
    return dur;
  };
  el.classList.add(`mood-${mood}`);
  const rig = makeRig(body, { art: el.dataset.art, stage: +el.dataset.stage, form: el.dataset.form });
  el.classList.add("v-front");

  const act = (name, ms = 900) => {
    body.classList.remove("a-hop", "a-wiggle", "a-spin", "a-happy", "a-look", "a-squish", "a-stretch", "a-dance", "a-yawn", "a-roll", "a-bow");
    void body.offsetWidth;                                    // restart the animation
    body.classList.add(name);
    const air = AIR[name]; if (air) rig?.air?.(...air);
    setTimeout(() => body.classList.remove(name), ms);
  };
  const say = (text) => {
    farm.querySelector(".bubble")?.remove();
    const b = document.createElement("div");
    b.className = "bubble"; b.textContent = text;
    el.appendChild(b); setTimeout(() => b.remove(), 2600);
  };
  const hearts = (n = 5, glyph = "💙") => {
    for (let i = 0; i < n; i++) {
      const h = document.createElement("span");
      h.className = "heart-pop"; h.textContent = glyph;
      h.style.setProperty("--dx", `${(Math.random() - 0.5) * 120}px`);
      h.style.setProperty("--d", `${0.9 + Math.random() * 0.6}s`);
      h.style.left = `${40 + Math.random() * 20}%`;
      el.appendChild(h); setTimeout(() => h.remove(), 1600);
    }
  };

  const emote = (glyph, n = 1, cls = "emote") => {
    for (let i = 0; i < n; i++) setTimeout(() => {
      if (!alive) return;
      const g = document.createElement("span");
      g.className = cls; g.textContent = glyph;
      g.style.setProperty("--dx", `${(Math.random() - 0.3) * 50}px`);
      g.style.left = `${55 + Math.random() * 20}%`;
      el.appendChild(g); setTimeout(() => g.remove(), 2200);
    }, i * 380);
  };
  const loop = () => {
    if (!alive) return;
    if (busy) { timer = setTimeout(loop, 1200); return; }
    if (mood === "sleep") { emote("z", 3, "emote zzz"); timer = setTimeout(loop, 3600); return; }
    const r = Math.random();
    const room = Math.max(0, (farm.clientWidth - el.clientWidth) / 2 - 12);
    if (r < 0.5 && room > 0 && roam) {                                // stroll around the ground (with two monsters: mostly in its own half)
      const halfRoom = Math.max(0, (farm.clientWidth / 2 - el.clientWidth) / 2 - 6);
      const nx = half ? (Math.random() * 2 - 1) * halfRoom : (Math.random() * 2 - 1) * room;
      const ny = -Math.random() * depth();
      const d = walk(nx, ny);
      timer = setTimeout(loop, d * 1000 + 1400 + Math.random() * 2600); return;
    } else if (r < 0.56) { setView("back", Math.random() < 0.5); emote("👀"); setTimeout(() => alive && !busy && setView("front"), 2200); }   // looks at the view behind
    else if (r < 0.62) { act("a-hop"); face("happy", 900); setTimeout(() => rig?.poke(0.5), 550); }
    else if (r < 0.68) { act("a-wiggle"); face("wink", 900); }
    else if (r < 0.75) { act("a-look", 1600); face("surprised", 900); emote(Math.random() < 0.5 ? "?" : "!"); }
    else if (r < 0.80) { act("a-hop", 900); spinTurn(1, 110, () => face("happy", 800)); }
    else if (r < 0.86) { act("a-dance", 2200); face("happy", 2200); emote("♪", 3); }
    else if (r < 0.91) { act("a-stretch", 1600); face("sleepy", 900); setTimeout(() => face("happy", 700), 900); }
    else if (r < 0.93 && (mood === "sad" || mood === "normal")) { act("a-yawn", 1800); face("sleepy", 1800); }
    else if (Math.random() < 0.7) say(lines.length && Math.random() < 0.6 ? pick(lines) : pick(LINES[mood] || LINES.normal));
    timer = setTimeout(loop, 2600 + Math.random() * 3600);
  };

  const tap = (e) => {
    e.stopPropagation();
    if (mood === "sleep") { rig?.poke(0.4); act("a-squish"); sfx("boop"); say("งืออ… ขอนอนต่ออีกนิด"); onLook?.(); return; }
    sfx("chirp", (VOICE[el.dataset.art] || 1) * (+el.dataset.stage === 3 ? 0.85 : 1));
    rig?.poke(1); face(Math.random() < 0.3 ? "wink" : "happy", 1000, true);
    act("a-happy", 1000); hearts(mood === "sad" ? 2 : 6, el.closest(".evil") ? "❤️" : "💙");
    say(lines.length && Math.random() < 0.5 ? pick(lines) : pick(LINES[mood] || LINES.normal));
    if (navigator.vibrate) navigator.vibrate(12);
    onTap?.();
  };
  el.addEventListener("click", tap);
  // Controls for scenes such as feeding: walk to a spot on the farm, then eat.
  el._pet = {
    get x() { return x; },
    hold(on) { busy = on; },
    walkTo(nx, done) {
      const room = half ? Math.max(0, (farm.clientWidth / 2 - el.clientWidth) / 2 - 6) : Math.max(0, (farm.clientWidth - el.clientWidth) / 2 - 6);
      nx = Math.max(-room, Math.min(room, nx));
      walk(nx, 0, () => { setView("front"); done?.(); }, false);
    },
    view(v, flip) { setView(v, flip); },
    eat(bites = 3, onBite) {
      body.classList.remove("a-eat"); void body.offsetWidth; body.classList.add("a-eat");
      for (let i = 0; i < bites; i++) setTimeout(() => { if (!alive) return; rig?.poke(0.35); sfx("chirp", (VOICE[el.dataset.art] || 1) * 1.15); onBite?.(i); }, 180 + i * 430);
      setTimeout(() => body.classList.remove("a-eat"), 180 + bites * 430);
    },
    /** Simple commands from the buttons under the farm. Returns false when the monster refuses. */
    cmd(name, trait) {
      if (busy) return true;
      const refuse = (trait === "lazy" && name !== "sleep" && Math.random() < 0.35) || (trait === "proud" && Math.random() < 0.2) || (mood === "sad" && Math.random() < 0.4);
      if (refuse) { act("a-look", 1200); face(trait === "lazy" ? "sleepy" : mood === "sad" ? "sad" : "angry", 1600); emote("💢"); say(pick(trait === "lazy" ? ["ไม่เอาอ่ะ~ ขี้เกียจ", "เดี๋ยวก่อนน้า…"] : trait === "proud" ? ["ไม่อยากทำอ่ะ", "ชั้นไม่ใช่ลูกน้องนะ!"] : ["ไม่มีอารมณ์เลย…", "หิว…"])); sfx("boop"); return false; }
      busy = true; const free = (ms) => setTimeout(() => { busy = false; }, ms);
      if (name === "sleep") { el.classList.add("mood-sleep", "cmd-sleep"); for (let i = 0; i < 3; i++) setTimeout(() => emote("z", 3, "emote zzz"), i * 2000); setTimeout(() => el.classList.remove("mood-sleep", "cmd-sleep"), 6000); free(6200); }
      else if (name === "sit") { act("a-sit", 3000); emote("💭"); free(3100); }
      else if (name === "dance") {
        // step left, hop, step right, hop, twirl, pose
        const x0 = x, y0 = y; emote("♪", 4); sfx("happy"); face("happy", 4200);
        walk(x0 - 26, y0, () => { act("a-hop", 700);
          setTimeout(() => walk(x0 + 26, y0, () => { act("a-hop", 700);
            setTimeout(() => walk(x0, y0, () => spinTurn(1, 110, () => { act("a-happy", 1000); face("star", 1500); emote("✨"); }), false, 2.2), 650);
          }, false, 2.2), 650);
        }, false, 2.2);
        free(4400);
      }
      else if (name === "jump") { face("happy", 2100); act("a-hop"); setTimeout(() => act("a-hop"), 650); setTimeout(() => act("a-hop"), 1300); setTimeout(() => rig?.poke(0.8), 500); free(2000); }
      else if (name === "spin") { act("a-hop", 900); spinTurn(2, 105, () => { face("dizzy", 1500); act("a-wiggle", 900); emote("💫"); }); free(2600); }
      else if (name === "walk") { const room = Math.max(0, (farm.clientWidth - el.clientWidth) / 2 - 12) * (half ? 0.5 : 1); const d = walk((Math.random() * 2 - 1) * room, -Math.random() * depth()); free(d * 1000 + 300); }
      else if (name === "turn") { setView("back", Math.random() < 0.5); emote("👀"); setTimeout(() => { setView("front"); }, 2200); free(2500); }
      else if (name === "roll") { act("a-roll", 1100); face("surprised", 1000); setTimeout(() => { face("dizzy", 1700); act("a-wiggle", 900); emote("💫"); say(pick(["หัวหมุน~", "โลกหมุน…", "อีกรอบ!"])); }, 1050); free(2700); }
      else if (name === "stretch") { act("a-stretch", 1600); face("sleepy", 900); setTimeout(() => face("happy", 700), 900); free(1700); }
      else if (name === "shy") { act("a-squish", 900); face("happy", 1500, true); emote("😳"); say(pick(["เขินนะ~", "อย่ามองสิ…", "ฮิฮิ"])); free(1300); }
      else if (name === "sing") { face("happy", 1900); act("a-wiggle", 900); setTimeout(() => act("a-wiggle", 900), 900); emote("♪", 5); sfx("happy"); say(pick(["ลาลาลา~", "ฮัมเพลง~", "♪ ♫ ♪"])); free(2000); }
      else if (name === "love") { face("heart", 2200, true); hearts(7, "💖"); act("a-happy", 1000); say(pick(["รักนะ!", "ชอบที่สุด~"])); free(1200); }
      else if (name === "yawn") { face("sleepy", 1800); act("a-yawn", 1800); emote("💤"); free(1900); }
      else if (name === "bow") { face("happy", 1300); act("a-bow", 1300); say(pick(["ขอบคุณค่ะ~", "สวัสดีครับ!"])); free(1400); }
      else if (name === "come") { this.walkTo(0, () => { act("a-happy", 900); face("happy", 900); hearts(3); }); free(2200); }
      else if (name === "hi") { face("wink", 1200); act("a-wiggle"); rig?.poke(1); say(pick(["หวัดดี~", "ว่าไง!", "ฮัลโหล!"])); emote("👋"); free(1500); }
      sfx("chirp", (VOICE[el.dataset.art] || 1)); return true;
    },
    face(dir) { el.classList.toggle("face-left", dir < 0); },
    expr: face,
    /** Screen x of the monster's middle. */
    centerX() { const r = el.getBoundingClientRect(); return r.left + r.width / 2; },
    get busy() { return busy; },
    /** Something else moves it (the hub): show the walk toward (dx, dy) or stop and face front. */
    march(dx, dy = 0, on = true) {
      if (!alive) return;
      if (on) {
        busy = true;
        const goSide = !(Math.abs(dy) * 1.6 > Math.abs(dx) * 1.1);
        if (!goSide) setView(dy < 0 ? "back" : "front", dx < 0); else setView("side", dx > 0);
        body.classList.add("walking"); rig?.walk?.(true, goSide);
        if (goSide) setTimeout(() => { if (view === "side" && body.classList.contains("walking")) startStride(); }, 150);
      } else {
        body.classList.remove("walking"); stopStride(); rig?.walk?.(false);
        if (view === "side") { img.src = sideIm.src; rig?.frame?.(sideIm); }
        setTimeout(() => { if (alive && !body.classList.contains("walking")) { setView("front", Math.random() < 0.5); busy = false; } }, 260);
      }
    },
    /** Its own walking offset, then cleared (the hub folds it into the position it keeps). */
    settle() { const o = { x, y }; x = 0; y = 0; el.style.transition = "none"; el.style.translate = "0px 0px"; el.style.scale = "1"; return o; },
    eatSnack(bites = 3) { this.eat(bites); face("happy", bites * 430 + 400); },
    /** Run to a screen x (a toy), then call done. */
    chase(sx, done) {
      if (!alive) return 0;
      if (mood === "sleep") { mood = "normal"; el.classList.remove("mood-sleep"); el.classList.add("mood-normal"); }   // a toy wakes it up
      busy = true; face("surprised", 500);
      const dx = sx - this.centerX(), fr = farm.getBoundingClientRect(), er = el.getBoundingClientRect();
      const baseL = er.left - x;                                    // where it would stand with no offset
      const nx = Math.max(fr.left + 6 - baseL, Math.min(fr.right - 6 - er.width - baseL, x + dx));
      const d = walk(nx, y, () => { busy = false; done?.(); }, false, 2.4);
      if (!d) { busy = false; done?.(); }
      return d;
    },
    /** Kick / bat the toy. */
    kick() { act("a-hop", 700); rig?.poke(0.9); face("happy", 900); sfx("pop"); },
    /** Hug the toy at the end. */
    hugToy() { act("a-happy", 1000); face("star", 1600, true); hearts(5, "💛"); say(pick(["สนุกจัง!", "อีก! อีก!", "ชอบของเล่นนี้~"])); },
    emote,
    happy(glyph) { rig?.poke(1); face("happy", 1100, true); act("a-happy", 1000); hearts(5, glyph || (el.closest(".evil") ? "❤️" : "💙")); emote("😋"); },
    say,
  };
  if (!reduce) timer = setTimeout(loop, 1200);
  return () => { alive = false; clearTimeout(timer); stopStride(); el.removeEventListener("click", tap); rig?.stop(); };
}

const pick = (a) => a[Math.floor(Math.random() * a.length)];
