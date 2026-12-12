// Story-size share card (1080x1920 PNG): your monster, its best hat, a few stats. Drawn on a canvas, nothing uploaded.
import { spriteUrl, formOf, formTitle, looks } from "./pet.js";
import { prop, headFit } from "./props.js";
import { limSVG, auraHTML, fxOf, HATS, TIERS } from "./limited.js";
import { RARITY } from "./monster.js";

const img = (src) => new Promise((ok, bad) => { const i = new Image(); i.onload = () => ok(i); i.onerror = bad; i.src = src; });
const svgImg = (inner, vb) => img("data:image/svg+xml;charset=utf-8," + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb}" overflow="visible">${inner}</svg>`));

export async function makeCard(p, { name = "Slipmon", stats = [] } = {}) {
  const W = 1080, H = 1920, c = document.createElement("canvas"); c.width = W; c.height = H;
  const x = c.getContext("2d"), lk = looks(p), rar = RARITY.find((r) => r.id === p.g.rarity) || RARITY[0];
  const good = (p.good || 0) >= (p.evil || 0);
  const g = x.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, good ? "#bfe3ff" : "#ffc2d6"); g.addColorStop(0.55, good ? "#e7dcff" : "#e9d6ff"); g.addColorStop(1, "#fff4fb");
  x.fillStyle = g; x.fillRect(0, 0, W, H);
  for (let i = 0; i < 40; i++) { x.fillStyle = `rgba(255,255,255,${0.25 + Math.random() * 0.4})`; x.beginPath(); x.arc(Math.random() * W, Math.random() * H * 0.8, 3 + Math.random() * 9, 0, 7); x.fill(); }
  // glass card
  x.fillStyle = "rgba(255,255,255,.55)"; x.strokeStyle = "rgba(255,255,255,.9)"; x.lineWidth = 4;
  x.beginPath(); x.roundRect(90, 300, W - 180, 1250, 70); x.fill(); x.stroke();
  // halo by rarity
  const hg = x.createRadialGradient(W / 2, 880, 40, W / 2, 880, 420); hg.addColorStop(0, rar.color + "88"); hg.addColorStop(1, rar.color + "00");
  x.fillStyle = hg; x.beginPath(); x.arc(W / 2, 880, 420, 0, 7); x.fill();
  // monster
  const size = 620, mx = (W - size) / 2, my = 560;
  try { const s = await img(spriteUrl(p.g.art, formOf(p))); x.filter = `hue-rotate(${lk.hue}deg) saturate(${lk.sat})`; x.drawImage(s, mx, my, size, size); x.filter = "none"; } catch {}
  // hat: limited hat first, else the head prop
  const f = headFit(p), dy = !p.limHead && p.wear?.head ? (prop(p.wear.head)?.dy || 0) : 0;
  const hw = size * f.hw, hx = mx + (f.fx - f.hw / 2) * size, hy = my + (f.fy + dy) * size;
  try {
    if (p.limHead && HATS[p.limHead.base]) x.drawImage(await svgImg(limSVG(p.limHead, "card"), "-6 -24 112 92"), hx - hw * 0.06, hy - hw * 0.24, hw * 1.12, hw * 0.92);
    else if (p.wear?.head && prop(p.wear.head)) x.drawImage(await svgImg(prop(p.wear.head).svg, "0 -4 100 70"), hx, hy - hw * 0.04, hw, hw * 0.7);
  } catch {}
  // text
  x.textAlign = "center"; x.fillStyle = "#3a2a4a";
  x.font = "800 92px 'Itim','Mali',system-ui,sans-serif"; x.fillText(p.name, W / 2, 470);
  x.font = "600 46px 'Itim','Mali',system-ui,sans-serif"; x.fillStyle = rar.color; x.fillText(`${rar.name} · ${formTitle(p)}`, W / 2, 1290);
  if (p.limHead && HATS[p.limHead.base]) { const h = HATS[p.limHead.base], fx = fxOf(p.limHead);
    x.fillStyle = TIERS[h.tier].color; x.font = "700 40px 'Itim','Mali',system-ui,sans-serif";
    x.fillText(`🎩 ${h.name} · float ${p.limHead.float.toFixed(4)}${fx ? " · " + fx.name : ""}`, W / 2, 1360); }
  x.fillStyle = "#5b4a70"; x.font = "500 40px 'Itim','Mali',system-ui,sans-serif";
  stats.slice(0, 3).forEach((s, i) => x.fillText(s, W / 2, 1440 + i * 56));
  x.fillStyle = "#3a2a4a"; x.font = "800 64px 'Itim','Mali',system-ui,sans-serif"; x.fillText(name, W / 2, 1720);
  x.fillStyle = "#7a6a90"; x.font = "500 38px system-ui,sans-serif"; x.fillText("sattawatyu.github.io/slipmon", W / 2, 1785);
  return c;
}

/** Share a canvas as a PNG (native share sheet in the app, Web Share or download on the web). */
export async function shareCanvas(c, file = "slipmon-card.png") {
  const native = !!window.Capacitor?.isNativePlatform?.();
  if (native) {
    const { Filesystem, Share } = window.Capacitor.Plugins;
    const { uri } = await Filesystem.writeFile({ path: file, data: c.toDataURL("image/png").split(",")[1], directory: "CACHE" });
    await Share.share({ files: [uri], title: "Slipmon" }).catch(() => {}); return "shared";
  }
  const blob = await new Promise((ok) => c.toBlob(ok, "image/png")), f = new File([blob], file, { type: "image/png" });
  if (navigator.canShare?.({ files: [f] })) { try { await navigator.share({ files: [f], title: "Slipmon" }); return "shared"; } catch (e) { if (e.name === "AbortError") return "cancelled"; } }
  const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = file; a.click(); return "downloaded";
}
