<p align="center"><img src="docs/banner.webp" alt="Slipmon · Scan slips, raise monsters" width="100%"></p>
<h1 align="center">Slipmon · Scan slips, raise monsters</h1>
<p align="center"><b>English</b> · <a href="README.th.md">ภาษาไทย</a></p>
<p align="center">A money diary that reads your bank-transfer slips, with a cute monster to raise.<br>
Look after your money and it evolves into a bright blue "good" form · blow your budget too often and it turns dark red.</p>

<p align="center">
<img src="docs/home.webp" width="200"> <img src="docs/scan.webp" width="200"> <img src="docs/hatch.webp" width="200"> <img src="docs/evolve.webp" width="200">
</p>

## Install on your phone (free, no App Store / Play Store)

| Phone | How |
|---|---|
| 🤖 **Android** | Open [**Releases**](../../releases/latest) → download `Slipmon.apk` → open it to install (the first time, allow your browser to "install unknown apps") |
| 🍎 **iPhone / iPad** | Open the [**web app**](https://sattawatyu.github.io/slipmon-source/) in **Safari** → Share → **"Add to Home Screen"**. It gets an icon and opens full-screen like an app |
| 🤖 Android (other way) | Open the web app in Chrome → ⋮ → **"Install app"** |

GitHub Actions builds the APK on every tag like `v1.0.0` (`.github/workflows/android-apk.yml`)
and publishes the web app to GitHub Pages on every push to `main` (`.github/workflows/pages.yml`).

## Features

**Money**
- 🧾 **Scan transfer slips**, several at once: amount, date, time, payee/payer and reference number are read for you (Thai OCR runs on the device; images never leave it)
- 🏷️ **Auto categories** (food, travel, shopping, bills…) that learn from your corrections
- 🔁 **Duplicate-slip guard** using the slip's QR code or reference number
- 📊 Monthly summary, spending donut, 7-day chart, monthly and daily budget
- 📝 **Monthly report**: your monster grades you A–E on consistency, savings and days within budget
- 📅 **Calendar** of income and spending: darker days spent more, red dot = over budget, tap a day for its list
- 🐷 **Savings jars** with goals: every deposit gives good energy, a full jar gives coins + an egg
- 🧾 **Monthly bills** (rent, internet, subscriptions) with reminders from your monster and an on-time bonus
- 🙅 Spots **transfers to your own account** and warns they are not real spending
- 🔔 Reminder when you haven't logged anything today
- 🌐 **Thai / English** switch in Settings
- 💾 Backup and restore as a JSON file. Everything stays on your device: no server, no account

**Game**
- 🥚 **9 kinds of eggs** that hatch by *time + slips + days logged* (not by amount, so spending more never hatches faster)
- 🎲 Every hatch is a **unique monster**: 6 species × 5 forms, each with its own colour, accessories and rarity (Common / Rare / Epic / Legendary)
- 💙❤️‍🔥 **Good / evil energy**: income and days within budget give good energy, spending and over-budget days give evil energy; the stronger one decides the next form
- ✨ **2.5D motion**: ears flap, wings beat, tails wag, it breathes, follows your finger, bounces when poked, wanders the farm and talks about your real money ("2,100 left in the budget, that's 95 a day")
- 🏪 **Shop**: food, farm decor, 6 backgrounds, effects (sakura, snow, autumn leaves, fireflies, bubbles, shooting stars) and wearables (glasses, hats, crowns, scarves…)
- 🎮 Minigames: Monster Land (a property-trading board game vs bots or friends on the same phone) · race · coin catch · XO · bingo · memory match · price guess. Adding a game is easy (`js/games/registry.js`)
- 📜 Weekly quests and a 7-day logging streak bonus

<p align="center">
<img src="docs/shop-bg.webp" width="200"> <img src="docs/dressup.webp" width="200"> <img src="docs/stats.webp" width="200"> <img src="docs/dark.webp" width="200">
</p>

## Anti coin-farming rules

| Rule | Why |
|---|---|
| Same coins per entry whatever the amount (scan 12 · manual 4) | Typing a huge amount earns nothing extra |
| Rewards for up to 6 slips + 3 manual entries a day | You can log as much as you like; rewards are capped |
| Duplicate slips or slips older than 7 days are saved without rewards | No rescanning the same picture |
| Deleting an entry takes back everything it gave (coins, EXP, energy, egg progress) | No add-then-delete loops |
| Energy grows with the square root of the amount, with a daily cap | One odd huge amount can't flip the path |
| Minigame coins max 25/day · mystery egg once a week | |

All covered by tests in `tests/game.test.mjs`.

## Monsters

<p align="center"><img src="docs/monsters.webp" width="520"></p>

All characters are original, made with AI (ChatGPT) from our own descriptions and cut into sprites with `art/cut_sheets.py`.
Motion uses a WebGL mesh (`js/rig.js`) that bends a single picture so ears, wings and tail move on their own.

<p align="center"><img src="docs/rig-frames.webp" width="640"><br><sub>Frames from the rig: ear flap, wing beat, head turn and a poke</sub></p>

## Run it yourself

It is a plain web app (PWA), no build step needed. Serve the folder with any web server:

```bash
python -m http.server 8000
# open http://localhost:8000, then "Add to Home Screen" on your phone
```

The first scan downloads the Thai model for Tesseract.js (~10 MB); after that it works offline.

```bash
node --test tests/*.test.mjs     # game rules, slip reader and categories
node scripts/build.mjs           # minified build into dist/ (what GitHub Pages serves)
```

**Test mode (admin):** Settings → 🛠️ open the admin panel to spawn coins, eggs and shop items, skip time (+1 h to +7 days), make an egg ready to hatch or your partner ready to evolve. "Real time" goes back to normal. The built app (`dist/`) has no admin panel.

## Project layout

```
index.html  css/app.css          UI (liquid glass, light/dark), title screen
js/app.js                        all screens, slip scanning, hatch/evolve scenes
js/title.js                      tap-to-start title screen
js/game.js                       all game rules (pure functions + tests)
js/slip.js  js/categorize.js     slip reader + categories
js/pet.js  js/rig.js  js/props.js  monsters, 2.5D motion, wearables
js/insights.js                   what the monster says, from your real data
js/i18n.js  js/i18n_en.js        Thai/English switch
js/clock.js                      clock that test mode can fast-forward
js/games/                        minigames
art/                             scripts that cut AI art into sprites/backgrounds
android/  ios/                   Capacitor projects
```

## Notes

- Sample slips in `tests/` are made up; they do not copy any real bank's slip design.
- No top-up or membership (that would need a real server and payments).
- This version has no online features (the Firebase play rooms) and no Google Drive sync: it is fully offline.
- The APK is signed with the public key in `android/signing/`; to use your own private key, see the README in that folder.

## License

MIT
