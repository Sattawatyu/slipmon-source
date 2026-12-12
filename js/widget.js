// Keeps the Android home-screen widget up to date (native app only; does nothing on the web).
import { spriteUrl, formOf, looks } from "./pet.js";

let timer = null, lastKey = "", imgCache = { key: "", data: null };
const native = () => !!window.Capacitor?.isNativePlatform?.() && !!window.Capacitor?.Plugins?.WidgetBridge;

async function monImage(p) {
  const key = `${p.uid}:${formOf(p)}`; if (imgCache.key === key) return imgCache.data;
  const lk = looks(p), img = await new Promise((ok, bad) => { const i = new Image(); i.onload = () => ok(i); i.onerror = bad; i.src = spriteUrl(p.g.art, formOf(p)); });
  const c = document.createElement("canvas"); c.width = c.height = 192; const x = c.getContext("2d");
  x.filter = `hue-rotate(${lk.hue}deg) saturate(${lk.sat})`; x.drawImage(img, 0, 0, 192, 192);
  imgCache = { key, data: c.toDataURL("image/png") }; return imgCache.data;
}

/** info: { name, spent, sub, mood, pet } — strings already in the user's language. */
export function pushWidget(info) {
  if (!native()) return;
  clearTimeout(timer);
  timer = setTimeout(async () => {
    const key = JSON.stringify([info.name, info.spent, info.sub, info.mood, info.pet?.uid, info.pet && formOf(info.pet)]);
    if (key === lastKey) return; lastKey = key;
    let image = null; try { if (info.pet) image = await monImage(info.pet); } catch {}
    window.Capacitor.Plugins.WidgetBridge.update({ name: info.name, spent: info.spent, sub: info.sub, mood: info.mood, image }).catch(() => {});
  }, 1200);
}
