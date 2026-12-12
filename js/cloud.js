// Backup without a server: shareBackup() hands the backup file to the phone's share sheet
// (save to Files, LINE Keep, email…) or downloads it on desktop.
const LAST = "slipmon.cloud.last";

export const lastBackup = () => Number(localStorage.getItem(LAST)) || 0;
const mark = () => localStorage.setItem(LAST, String(Date.now()));

// Inside the Android/iOS app (Capacitor) the web share API and blob downloads don't work, so use the native plugins.
export const isNative = () => !!window.Capacitor?.isNativePlatform?.();
async function nativeShare(json, name) {
  const { Filesystem, Share } = window.Capacitor.Plugins;
  const { uri } = await Filesystem.writeFile({ path: name, data: json, directory: "CACHE", encoding: "utf8" });
  try { await Share.share({ title: "Slipmon backup", files: [uri], dialogTitle: "สำรองข้อมูล Slipmon" }); mark(); return "shared"; }
  catch (e) { if (/cancel/i.test(String(e?.message || e))) return "cancelled"; throw e; }
}
export async function shareBackup(json, name) {
  if (isNative()) return nativeShare(json, name);
  const file = new File([json], name, { type: "application/json" });
  if (navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file], title: "Slipmon backup" }); mark(); return "shared"; }
    catch (e) { if (e.name === "AbortError") return "cancelled"; }
  }
  const a = document.createElement("a"); a.href = URL.createObjectURL(file); a.download = name; a.click(); mark();
  return "downloaded";
}
