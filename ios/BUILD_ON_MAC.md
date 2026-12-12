# Build Slipmon for iOS (on the Mac)

Needs: macOS + Xcode 16 or newer (free from the App Store), Node.js 20+.
Running on your own iPhone only needs a free Apple ID. Putting it on the App Store / TestFlight needs the Apple Developer Program ($99/year).

## 1. First build
```bash
cd slipmon
npm install
node scripts/build.mjs && rm -rf build/www && mkdir -p build/www && rsync -a --exclude .git dist/ build/www/
npx cap sync ios          # fills ios/App/CapApp-SPM/Package.swift with the Share + Filesystem plugins
npx cap open ios          # opens Xcode
```
In Xcode:
1. Select the **App** target → *Signing & Capabilities* → pick your Team (your Apple ID). Bundle ID: `com.slipmon.app`.
2. Add the two Swift files to the App target if Xcode doesn't show them: `App/WidgetBridgePlugin.swift`, `App/MainViewController.swift`.
3. Open `App/Base.lproj/Main.storyboard`, select the Bridge View Controller → Identity inspector → Class = **MainViewController** (Module: App).
4. Pick an iPhone simulator (or your iPhone) → ▶ Run.

## 2. Home-screen widget
1. *File → New → Target… → Widget Extension*, name **SlipmonWidget**, untick "Include Configuration App Intent" and "Live Activity".
2. Replace the generated Swift file with `ios/SlipmonWidget/SlipmonWidget.swift`.
3. Add the capability **App Groups** with `group.com.slipmon.app` to BOTH the App target and the SlipmonWidget target.
4. Set the widget target's iOS deployment target to 17.0 (it uses `containerBackground`).
5. Run the app once, then long-press the home screen → + → Slipmon.

## 3. Release
*Product → Archive* → Distribute App → App Store Connect (needs the paid developer account).

Notes
- Google Drive's direct sign-in is hidden in the app (Google blocks sign-in inside app web views). Backups use the iOS share sheet → Files / Google Drive / LINE.
- Slip OCR loads Tesseract.js from cdn.jsdelivr.net, so scanning needs internet.
