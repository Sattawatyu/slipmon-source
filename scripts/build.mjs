// Store build: bundles + minifies the app into dist/ (no source files, no tests, no admin panel).
//   node scripts/build.mjs
import { build } from "esbuild";
import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const OUT = path.join(ROOT, "dist");
const rel = (p) => path.relative(OUT, p).split(path.sep).join("/");

if (fs.existsSync(OUT)) for (const f of fs.readdirSync(OUT)) if (f !== ".git") fs.rmSync(path.join(OUT, f), { recursive: true, force: true });
fs.mkdirSync(OUT, { recursive: true });

const js = await build({
  entryPoints: [path.join(ROOT, "js/app.js")], bundle: true, minify: true, format: "esm", splitting: true,
  outdir: path.join(OUT, "a"), entryNames: "[hash]", chunkNames: "[hash]", target: "es2020",
  define: { __DEV__: "false" }, legalComments: "none", metafile: true, mangleProps: undefined,
});
const css = await build({
  entryPoints: [path.join(ROOT, "css/app.css")], bundle: true, minify: true, outdir: path.join(OUT, "a"),
  entryNames: "[hash]", legalComments: "none", metafile: true, external: ["*.webp", "*.png"],
});
const outs = (m) => Object.keys(m.metafile.outputs).map((p) => path.resolve(ROOT, p));
const jsFiles = outs(js), cssFile = outs(css)[0];
const entry = jsFiles.find((f) => js.metafile.outputs[path.relative(ROOT, f).split(path.sep).join("/")]?.entryPoint);

// static files
const copy = (src) => {
  const from = path.join(ROOT, src), to = path.join(OUT, src);
  fs.cpSync(from, to, { recursive: true, filter: (f) => !/\.(md|py|psd)$/i.test(f) });
};
["assets", "icons", "vendor", "manifest.webmanifest", "privacy.html"].forEach(copy);

let html = fs.readFileSync(path.join(ROOT, "index.html"), "utf8")
  .replace('href="css/app.css"', `href="${rel(cssFile)}"`)
  .replace('src="js/app.js"', `src="${rel(entry)}"`);
fs.writeFileSync(path.join(OUT, "index.html"), html);

// service worker with the built file list
const list = (dir) => fs.readdirSync(dir, { withFileTypes: true }).filter((d) => d.name !== ".git").flatMap((d) => d.isDirectory() ? list(path.join(dir, d.name)) : [path.join(dir, d.name)]);
const core = ["./", "index.html", "manifest.webmanifest", ...list(path.join(OUT, "a")).map(rel), "icons/icon-192.png"];
const ver = createHash("sha1").update(core.join()).update(html).digest("hex").slice(0, 10);
let sw = fs.readFileSync(path.join(ROOT, "sw.js"), "utf8")
  .replace(/const V = "[^"]*";/, `const V = "slipmon-${ver}";`)
  .replace(/const CORE = \[[\s\S]*?\];/, `const CORE = ${JSON.stringify(core)};`);
const swMin = await build({ stdin: { contents: sw, loader: "js" }, write: false, minify: true, legalComments: "none" });
fs.writeFileSync(path.join(OUT, "sw.js"), swMin.outputFiles[0].text);

fs.writeFileSync(path.join(OUT, ".nojekyll"), "");
for (const f of ["README.md", "LICENSE"]) {
  const src = path.join(ROOT, "store", f);
  if (fs.existsSync(src)) fs.copyFileSync(src, path.join(OUT, f));
}
fs.mkdirSync(path.join(OUT, "screens"), { recursive: true });
for (const f of fs.readdirSync(path.join(ROOT, "store"))) if (f.endsWith(".webp")) fs.copyFileSync(path.join(ROOT, "store", f), path.join(OUT, "screens", f));
const size = list(OUT).reduce((a, f) => a + fs.statSync(f).size, 0);
console.log(`built dist/ · ${list(OUT).length} files · ${(size / 1024 / 1024).toFixed(1)} MB · cache ${ver}`);
