// Storage on the device only: transactions (with a small slip thumbnail) in IndexedDB,
// the game state (coins, eggs, monsters…) as one JSON object in localStorage.

const DB = "slipmon", STORE = "tx", STATE_KEY = "slipmon.state.v1";
let dbp;

function open() {
  dbp ||= new Promise((res, rej) => {
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => {
      const s = r.result.createObjectStore(STORE, { keyPath: "id" });
      s.createIndex("date", "date");
    };
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
  return dbp;
}

async function run(mode, fn) {
  const db = await open();
  return new Promise((res, rej) => {
    const t = db.transaction(STORE, mode), s = t.objectStore(STORE);
    const out = fn(s);
    t.oncomplete = () => res(out?.result ?? out);
    t.onerror = () => rej(t.error);
  });
}

export const putTx = (tx) => run("readwrite", (s) => s.put(tx));
export const delTx = (id) => run("readwrite", (s) => s.delete(id));
export const getTx = (id) => run("readonly", (s) => s.get(id));
export async function allTx() {
  const rows = await run("readonly", (s) => s.getAll());
  return rows.sort((a, b) => (b.date + (b.time || "")).localeCompare(a.date + (a.time || "")) || b.created - a.created);
}
export const clearTx = () => run("readwrite", (s) => s.clear());

export function loadState() {
  try { return JSON.parse(localStorage.getItem(STATE_KEY)); } catch { return null; }
}
export function saveState(state) {
  localStorage.setItem(STATE_KEY, JSON.stringify(state));
}
export function clearState() { localStorage.removeItem(STATE_KEY); }

/** One file with everything, for backup / moving to a new phone. Thumbnails are left out to keep it small. */
export async function exportAll(state) {
  const tx = (await allTx()).map(({ thumb, ...t }) => t);
  return JSON.stringify({ app: "slipmon", v: 1, exported: new Date().toISOString(), state, tx }, null, 1);
}
export async function importAll(text) {
  const d = JSON.parse(text);
  if (d.app !== "slipmon" || !d.state || !Array.isArray(d.tx)) throw new Error("ไม่ใช่ไฟล์สำรองของ Slipmon");
  await clearTx();
  for (const t of d.tx) await putTx(t);
  saveState(d.state);
  return d;
}
