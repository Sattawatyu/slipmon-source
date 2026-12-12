// Language switch. The UI is written in Thai; in English mode a MutationObserver translates every Thai
// run of text on screen (and placeholders / labels) from the EN dictionary, so new screens need no extra code.
import { EN, NAME_SYL } from "./i18n_en.js";

const KEY = "slipmon.lang";
export const lang = () => localStorage.getItem(KEY) === "en" ? "en" : "th";
export function setLang(l) { localStorage.setItem(KEY, l); location.reload(); }

const RUN = /[฀-๿][฀-๿\s.,!?()\-~…/·:=0-9]*[฀-๿.!?…~)]|[฀-๿]/g;
const PIECE = /[฀-๿][฀-๿\s.,!?()\-~…/·:=]*[฀-๿.!?…~)]|[฀-๿]/g;
const LONG = Object.keys(EN).filter((k) => k.length >= 4).sort((a, b) => b.length - a.length);
const SYL_KEYS = Object.keys(NAME_SYL).sort((a, b) => b.length - a.length).join("|");
const SYL = new RegExp(`^(?:${SYL_KEYS})+$`);
const cache = new Map();

function run(t) {
  const k = t.trim();
  if (k in EN) return EN[k];
  if (cache.has(k)) return cache.get(k);
  let out;
  if (/[0-9]/.test(k)) {                               // whole sentence unknown: translate the parts between numbers
    out = k.replace(PIECE, (m) => { const r = run(m); return (m.startsWith(" ") ? " " : "") + r + (m.endsWith(" ") ? " " : ""); });
    cache.set(k, out);
    return out;
  }
  if (SYL.test(k)) {                                   // random monster name, e.g. ฟูฟู → Fufu
    out = k.replace(new RegExp(SYL_KEYS, "g"), (m) => NAME_SYL[m].toLowerCase());
    out = out[0].toUpperCase() + out.slice(1);
  } else {                                             // phrase glued to user text: translate the known parts
    out = k;
    for (const key of LONG) if (out.includes(key)) out = out.split(key).join(` ${EN[key]} `);
    out = out.replace(/\s{2,}/g, " ").trim();
  }
  cache.set(k, out);
  return out;
}

export function tr(s) {
  if (!s || !/[฀-๿]/.test(s)) return s;
  return s.replace(RUN, (m) => { const r = run(m); return r ? (m.startsWith(" ") ? " " : "") + r + (m.endsWith(" ") ? " " : "") : ""; })
    .replace(/ {2,}/g, " ").replace(/ ([!?.,:)])/g, "$1").replace(/\( /g, "(");
}

const ATTRS = ["placeholder", "aria-label", "title", "alt"];
function walk(root) {
  if (root.nodeType === 3) { const v = root.nodeValue; const t = tr(v); if (t !== v) root.nodeValue = t; return; }
  if (root.nodeType !== 1 || root.tagName === "SCRIPT" || root.tagName === "STYLE") return;
  for (const a of ATTRS) { const v = root.getAttribute?.(a); if (v && /[฀-๿]/.test(v)) { const t = tr(v); if (t !== v) root.setAttribute(a, t); } }
  for (const c of root.childNodes) walk(c);
}

export function initLang() {
  const l = lang();
  document.documentElement.lang = l;
  if (l !== "en") return;
  document.title = tr(document.title);
  walk(document.body);
  // the observer stops watching while it translates, so its own edits never wake it up again (no loops)
  const opts = { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTRS };
  const mo = new MutationObserver((list) => {
    mo.disconnect();
    try {
      for (const m of list) {
        if (m.type === "childList") m.addedNodes.forEach(walk);
        else walk(m.target);
      }
    } finally { mo.takeRecords(); mo.observe(document.body, opts); }
  });
  mo.observe(document.body, opts);
  const c = window.confirm.bind(window);
  window.confirm = (msg) => c(tr(String(msg)));
}
