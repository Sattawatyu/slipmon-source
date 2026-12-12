// Offline cache: app files cache-first, everything else network-first with cache fallback.
const V = "slipmon-v2";
const CORE = ["./", "index.html", "css/app.css", "manifest.webmanifest", "icons/icon-192.png",
  "js/app.js", "js/game.js", "js/db.js", "js/slip.js", "js/categorize.js", "js/monster.js", "js/pet.js", "js/rig.js", "js/clock.js", "js/i18n.js", "js/i18n_en.js", "js/sound.js", "js/games/xo.js", "js/games/bingo.js", "js/games/race.js", "js/games/match.js", "js/games/guess.js", "js/traits.js", "js/games/board.js", "js/games/boardlogic.js", "js/limited.js", "js/saving.js", "js/cloud.js", "js/store.js", "js/sharecard.js", "js/widget.js", "js/props.js", "js/insights.js", "js/toy.js", "js/extras.js",
  "js/games/registry.js", "js/games/catch.js", "js/dex.js", "js/challenges.js", "js/title.js", "assets/title.webp"];
self.addEventListener("install", (e) => { e.waitUntil(caches.open(V).then((c) => c.addAll(CORE)).then(() => self.skipWaiting())); });
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== V).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET" || new URL(e.request.url).origin !== self.location.origin) return;   // never cache Firebase or other sites
  // the page itself: network first (so a new version is never stuck behind an old cached page), cache when offline
  if (e.request.mode === "navigate") {
    e.respondWith((async () => {
      const c = await caches.open(V);
      try { const r = await fetch(e.request); if (r.ok) c.put("index.html", r.clone()); return r; }
      catch { return (await c.match(e.request)) || (await c.match("index.html")) || Response.error(); }
    })());
    return;
  }
  e.respondWith((async () => {
    const c = await caches.open(V);
    const hit = await c.match(e.request);
    const net = fetch(e.request).then((r) => { if (r.ok && (r.type === "basic" || r.type === "cors")) c.put(e.request, r.clone()); return r; }).catch(() => hit);
    return hit || net;
  })());
});
self.addEventListener("notificationclick", (e) => { e.notification.close(); e.waitUntil(self.clients.matchAll({ type: "window" }).then((cs) => cs[0] ? cs[0].focus() : self.clients.openWindow("./"))); });
