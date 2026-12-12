"""Make Android launcher icons + splash from icons/icon-512.png (run from the project root)."""
from PIL import Image, ImageDraw
import os, re

src = Image.open("icons/icon-512.png").convert("RGBA")
bg = src.getpixel((6, 6))  # corner colour = icon background
res = "android/app/src/main/res"
sizes = {"mdpi": 48, "hdpi": 72, "xhdpi": 96, "xxhdpi": 144, "xxxhdpi": 192}
for d, s in sizes.items():
    folder = f"{res}/mipmap-{d}"
    src.resize((s, s), Image.LANCZOS).save(f"{folder}/ic_launcher.png")
    m = Image.new("L", (s, s), 0); ImageDraw.Draw(m).ellipse((0, 0, s - 1, s - 1), fill=255)
    r = src.resize((s, s), Image.LANCZOS); r.putalpha(m); r.save(f"{folder}/ic_launcher_round.png")
    f = int(s * 108 / 48); fg = Image.new("RGBA", (f, f), (0, 0, 0, 0))
    inner = int(f * 0.66); fg.alpha_composite(src.resize((inner, inner), Image.LANCZOS), ((f - inner) // 2, (f - inner) // 2))
    fg.save(f"{folder}/ic_launcher_foreground.png")
hexbg = "#%02X%02X%02X" % bg[:3]
p = f"{res}/values/ic_launcher_background.xml"
os.makedirs(os.path.dirname(p), exist_ok=True)
open(p, "w").write(f'<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="ic_launcher_background">{hexbg}</color>\n</resources>\n')
# splash: soft lavender with the icon in the middle
for d in os.listdir(res):
    if d.startswith("drawable") and os.path.exists(f"{res}/{d}/splash.png"):
        w, h = Image.open(f"{res}/{d}/splash.png").size
        sp = Image.new("RGBA", (w, h), (243, 238, 255, 255)); k = int(min(w, h) * 0.32)
        sp.alpha_composite(src.resize((k, k), Image.LANCZOS), ((w - k) // 2, (h - k) // 2)); sp.convert("RGB").save(f"{res}/{d}/splash.png")
print("icons ok", hexbg)
