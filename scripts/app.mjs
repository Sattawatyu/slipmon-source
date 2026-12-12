// Build the store web bundle, copy it into build/www (without dist's .git), and sync it into the Android project.
// Usage: node scripts/app.mjs            -> build + sync
//        node scripts/app.mjs apk        -> also assemble a debug APK
import { execSync } from "node:child_process";
import { cpSync, rmSync, mkdirSync, existsSync } from "node:fs";

const run = (c) => execSync(c, { stdio: "inherit", env: { ...process.env } });
run("node scripts/build.mjs");
rmSync("build/www", { recursive: true, force: true }); mkdirSync("build/www", { recursive: true });
cpSync("dist", "build/www", { recursive: true, filter: (p) => !/[\\/]\.git([\\/]|$)/.test(p) });
if (!existsSync("android")) run("npx cap add android");
run("npx cap sync android");
if (process.argv[2] === "apk") {
  const gw = process.platform === "win32" ? `"${process.cwd()}\\android\\gradlew.bat"` : "./gradlew";
  execSync(`${gw} assembleDebug`, { cwd: "android", stdio: "inherit" });
  console.log("APK: android/app/build/outputs/apk/debug/app-debug.apk");
}
