// Cute sound effects and a soft, chill BGM, all synthesized with Web Audio (no audio files).
// Audio starts after the first tap (browsers block autoplay). Settings: localStorage slipmon.sfx / slipmon.bgm ("0" = off).
let ctx = null, master = null, sfxBus = null, musicBus = null, bgmGain = null, bgmTimer = 0, bgmOn = false;
const pref = (k) => localStorage.getItem(k) !== "0";
export const sound = {
  get sfx() { return pref("slipmon.sfx"); }, set sfx(v) { localStorage.setItem("slipmon.sfx", v ? "1" : "0"); },
  get bgm() { return pref("slipmon.bgm"); }, set bgm(v) { localStorage.setItem("slipmon.bgm", v ? "1" : "0"); if (!v) stopBgm(); },
  get track() { return localStorage.getItem("slipmon.track") || "party"; },
  set track(v) { localStorage.setItem("slipmon.track", v); if (bgmOn && track !== "fun") { stopBgm(true); setTimeout(() => startBgm(v), 450); } },
};
// volumes 0..1, saved; effects start fairly quiet
const VOL_DEF = { sfx: 0.45, bgm: 0.5 };
export const getVolume = (k) => { const v = parseFloat(localStorage.getItem(`slipmon.vol.${k}`)); return Number.isFinite(v) ? v : VOL_DEF[k]; };
export function setVolume(k, v) {
  localStorage.setItem(`slipmon.vol.${k}`, String(v));
  const bus = k === "sfx" ? sfxBus : musicBus;
  if (bus && ctx) bus.gain.setTargetAtTime(v * (k === "sfx" ? 0.9 : 1), ctx.currentTime, 0.05);
}
export const TRACKS = { chill: "🌙 ชิล", fun: "🎈 สนุก", party: "🎉 ปาร์ตี้" };

function ac() {
  if (ctx) return ctx;
  const A = globalThis.AudioContext || globalThis.webkitAudioContext; if (!A) return null;
  ctx = new A(); master = ctx.createGain(); master.gain.value = 0.5; master.connect(ctx.destination);
  sfxBus = ctx.createGain(); sfxBus.gain.value = getVolume("sfx") * 0.9; sfxBus.connect(master);
  musicBus = ctx.createGain(); musicBus.gain.value = getVolume("bgm"); musicBus.connect(master);
  return ctx;
}
export function unlockAudio() { const c = ac(); if (c?.state === "suspended") c.resume(); }
if (typeof addEventListener === "function") addEventListener("pointerdown", unlockAudio, { capture: true });

// one soft "blip": sine/triangle with a pitch glide and a quick envelope
function tone(f0, f1, dur, { type = "sine", vol = 0.25, at = 0, dest } = {}) {
  const c = ac(); if (!c) return;
  const t = c.currentTime + at, o = c.createOscillator(), g = c.createGain();
  o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.015); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(dest || sfxBus); o.start(t); o.stop(t + dur + 0.05);
}
const SFX = {
  tap: () => tone(660, 990, 0.12, { type: "triangle", vol: 0.2 }),
  tick: () => tone(1250, 1500, 0.035, { type: "sine", vol: 0.07 }),                     // soft button click
  whoosh: () => { const c = ac(); if (c) noise(c, c.currentTime, 0.18, 0.05, sfxBus, 1800); tone(300, 700, 0.16, { vol: 0.05 }); },
  sparkle: () => [0, 5, 9, 14].forEach((s, i) => tone(1046 * 2 ** (s / 12), 1046 * 2 ** (s / 12), 0.09, { type: "sine", vol: 0.06, at: i * 0.05 })),
  eat: () => { tone(300, 220, 0.07, { type: "square", vol: 0.04 }); tone(260, 200, 0.07, { type: "square", vol: 0.035, at: 0.09 }); },
  boop: () => tone(520, 380, 0.14, { type: "sine", vol: 0.2 }),
  pop: () => { tone(400, 900, 0.09, { vol: 0.2 }); tone(900, 1300, 0.08, { vol: 0.12, at: 0.06 }); },
  // the monster "voice": two quick squeaks, pitch varies per call so it never sounds the same
  chirp: (p = 1) => { const b = 700 * p * (0.9 + Math.random() * 0.25); tone(b, b * 1.5, 0.09, { type: "triangle", vol: 0.22 }); tone(b * 1.2, b * 1.9, 0.1, { type: "triangle", vol: 0.18, at: 0.1 }); },
  happy: () => [0, 4, 7, 12].forEach((s, i) => tone(523 * 2 ** (s / 12), 523 * 2 ** ((s + 1) / 12), 0.12, { type: "triangle", vol: 0.16, at: i * 0.07 })),
  coin: () => { tone(988, 988, 0.06, { type: "square", vol: 0.06 }); tone(1319, 1319, 0.18, { type: "square", vol: 0.06, at: 0.06 }); },
  buy: () => [0, 7, 12].forEach((s, i) => tone(659 * 2 ** (s / 12), 659 * 2 ** (s / 12), 0.14, { type: "triangle", vol: 0.15, at: i * 0.08 })),
  crack: () => { for (let i = 0; i < 3; i++) tone(1800 - i * 300, 300, 0.05, { type: "square", vol: 0.05, at: i * 0.03 }); },
  hatch: () => [0, 4, 7, 11, 12, 16, 19, 24].forEach((s, i) => tone(392 * 2 ** (s / 12), 392 * 2 ** (s / 12) * 1.01, 0.28, { type: "triangle", vol: 0.14, at: i * 0.09 })),
  win: () => [0, 4, 7, 12, 7, 12].forEach((s, i) => tone(523 * 2 ** (s / 12), 523 * 2 ** (s / 12), 0.16, { type: "triangle", vol: 0.15, at: i * 0.1 })),
  lose: () => [7, 4, 0].forEach((s, i) => tone(392 * 2 ** (s / 12), 392 * 2 ** ((s - 1) / 12), 0.22, { type: "sine", vol: 0.15, at: i * 0.16 })),
};
export function sfx(name, arg) { if (!sound.sfx) return; try { unlockAudio(); SFX[name]?.(arg); } catch { /* audio not available */ } }

// ---------------------------------------------------------------- BGM: slow lo-fi loop (pad + soft arpeggio)
const CHORDS = [[57, 60, 64, 67], [53, 57, 60, 64], [48, 52, 55, 59], [55, 59, 62, 65]];   // Am7 Fmaj7 Cmaj7 G7
const midi = (n) => 440 * 2 ** ((n - 69) / 12);
// Two looping tracks, synthesized: "chill" (farm) and "fun" (monsters / eggs page).
const FUN = [[60, 64, 67], [57, 60, 64], [65, 69, 72], [67, 71, 74]];           // C  Am  F  G, bright and bouncy
const MELODY = [72, 74, 76, 79, 76, 74, 72, null, 69, 72, 74, 72, 69, 67, null, null,
                65, 69, 72, 74, 72, 69, 65, null, 67, 71, 74, 76, 74, 71, 67, null];
let track = null;
const PARTY = [[60, 64, 67], [55, 59, 62], [57, 60, 64], [53, 57, 60]];         // C G Am F
const HOOK = [76, null, 76, 79, 76, 74, 72, null, 74, null, 74, 76, 74, 71, 67, null,
              72, null, 72, 76, 72, 69, 72, 74, 72, null, 69, 72, 77, 76, 74, null,
              76, 79, 81, 79, 76, null, 74, 76, 74, 71, 74, 79, 74, null, 71, 74,
              72, 76, 79, 76, 72, null, 69, 72, 77, null, 76, 74, 72, null, null, null];
function noise(c, at, dur, vol, dest, hp = 6000) {                               // tiny hi-hat / shaker
  const b = c.createBuffer(1, Math.floor(c.sampleRate * dur), c.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
  const src = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
  src.buffer = b; f.type = "highpass"; f.frequency.value = hp; g.gain.value = vol;
  src.connect(f).connect(g).connect(dest); src.start(at);
}
function kick(c, at, dest) {
  const o = c.createOscillator(), g = c.createGain();
  o.frequency.setValueAtTime(150, at); o.frequency.exponentialRampToValueAtTime(45, at + 0.12);
  g.gain.setValueAtTime(0.22, at); g.gain.exponentialRampToValueAtTime(0.0001, at + 0.18);
  o.connect(g).connect(dest); o.start(at); o.stop(at + 0.2);
}
export function startBgm(kind = "chill") {
  if (!sound.bgm) return;
  if (bgmOn && track === kind) return;
  if (bgmOn) stopBgm(true);
  const c = ac(); if (!c) return;
  bgmOn = true; track = kind;
  const myGain = bgmGain = c.createGain(); myGain.gain.value = 0.0001; myGain.connect(musicBus);
  myGain.gain.exponentialRampToValueAtTime(kind === "chill" ? 0.32 : 0.3, c.currentTime + (kind === "chill" ? 2.5 : 1.2));
  const lp = c.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = kind === "chill" ? 1400 : kind === "party" ? 4200 : 3200; lp.connect(myGain);
  const BAR = kind === "fun" ? 1.9 : kind === "party" ? 1.85 : 3.2; let bar = 0, next = c.currentTime + 0.1;
  const schedule = () => {
    if (!bgmOn || bgmGain !== myGain) return;
    while (next < c.currentTime + 1.5) {
      const at = next - c.currentTime;
      if (kind === "party") {
        // upbeat pop loop: I-V-vi-IV, four-on-the-floor, claps on 2 and 4, plucky bass and a hooky lead
        const ch = PARTY[bar % 4], step = BAR / 8;
        for (let k = 0; k < 8; k++) {
          const t = next + k * step, a = at + k * step;
          if (k % 2 === 0) kick(c, t, lp);
          if (k === 2 || k === 6) { noise(c, t, 0.09, 0.07, lp, 1500); noise(c, t + 0.012, 0.07, 0.05, lp, 2500); }   // clap
          noise(c, t + step / 2, 0.03, 0.03, lp, 8000);                                                                 // offbeat hat
          tone(midi(ch[0] - 24 + (k % 2 ? 12 : 0)), midi(ch[0] - 24 + (k % 2 ? 12 : 0)), step * 0.7, { type: "triangle", vol: 0.1, at: a, dest: lp });   // octave bass
          if (k % 2 === 1) ch.forEach((n) => tone(midi(n), midi(n), step * 0.6, { type: "square", vol: 0.014, at: a, dest: lp }));
          const m = HOOK[(bar % 8) * 8 + k];
          if (m) { tone(midi(m), midi(m), step * 0.9, { type: "triangle", vol: 0.07, at: a, dest: lp }); tone(midi(m + 12), midi(m + 12), step * 0.5, { type: "sine", vol: 0.02, at: a, dest: lp }); }
        }
      } else if (kind === "fun") {
        const ch = FUN[bar % 4], step = BAR / 8;
        tone(midi(ch[0] - 24), midi(ch[0] - 24), step * 1.6, { type: "triangle", vol: 0.12, at, dest: lp });       // bass on 1 and 3
        tone(midi(ch[0] - 12), midi(ch[0] - 12), step * 1.4, { type: "triangle", vol: 0.08, at: at + step * 4, dest: lp });
        for (let k = 0; k < 8; k++) {
          if (k % 4 === 0) kick(c, next + k * step, lp);
          if (k % 2 === 1) noise(c, next + k * step, 0.05, 0.05, lp);
          if (k === 2 || k === 6) ch.forEach((n) => tone(midi(n), midi(n), step * 0.9, { type: "square", vol: 0.018, at: at + k * step, dest: lp }));   // offbeat chord stab
          const m = MELODY[(bar % 4) * 8 + k];
          if (m) tone(midi(m), midi(m), step * 0.85, { type: "triangle", vol: 0.06, at: at + k * step, dest: lp });
        }
      } else {
        const ch = CHORDS[bar % 4];
        for (const n of ch) {                                   // warm pad
          const o = c.createOscillator(), g = c.createGain(); o.type = "sine"; o.frequency.value = midi(n);
          g.gain.setValueAtTime(0.0001, next); g.gain.exponentialRampToValueAtTime(0.05, next + 0.8); g.gain.exponentialRampToValueAtTime(0.0001, next + BAR + 0.4);
          o.connect(g).connect(lp); o.start(next); o.stop(next + BAR + 0.5);
        }
        const arp = [0, 2, 1, 3, 2, 1, 3, 0];                   // gentle music-box arpeggio, an octave up
        arp.forEach((k, i) => { if (Math.random() < 0.82) tone(midi(ch[k] + 12), midi(ch[k] + 12), 0.5, { type: "triangle", vol: 0.045, at: at + i * BAR / 8, dest: lp }); });
      }
      next += BAR; bar++;
    }
    bgmTimer = setTimeout(schedule, 400);
  };
  schedule();
}
export function stopBgm(quick = false) {
  if (!bgmOn) return; bgmOn = false; track = null; clearTimeout(bgmTimer);
  const g = bgmGain, c = ctx; if (g && c) { g.gain.cancelScheduledValues(c.currentTime); g.gain.setValueAtTime(Math.max(g.gain.value, 0.0001), c.currentTime); g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + (quick ? 0.4 : 1.2)); setTimeout(() => g.disconnect(), quick ? 600 : 1400); }
}
