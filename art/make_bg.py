"""Turn the AI background pictures in art/raw (slipmon_bg_<id>.png) into assets/bg/<id>.webp."""
from pathlib import Path
from PIL import Image
ROOT = Path(__file__).resolve().parent.parent
out = ROOT / "assets" / "bg"; out.mkdir(parents=True, exist_ok=True)
for f in sorted((ROOT / "art" / "raw").glob("slipmon_bg_*.png")):
    im = Image.open(f).convert("RGB"); im.thumbnail((1200, 1200), Image.LANCZOS)
    im.save(out / (f.stem.replace("slipmon_bg_", "") + ".webp"), "WEBP", quality=82, method=6)
    print(f.stem)
